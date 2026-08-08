import { createAudioPlayer, type AudioPlayer, type AudioStatus } from "expo-audio";
import * as FileSystem from "expo-file-system/legacy";
import { create } from "zustand";

import { MAX_TTS_TEXT, TTS_CACHE_MAX } from "@/lib/chat/limits";
import { CHAT_API_BASE } from "@/lib/config";
import { ttsTextOf } from "@/lib/tts/clean";
import { usePlayerStore } from "@/stores/player";

/**
 * TTS 朗读播放（D3，移植网站 src/stores/tts.ts 裁剪版）：
 * - 直连网站已部署的 /api/chat/tts（MiMo 按 roleId 取角色音色，返回 audio/wav）；
 * - expo-audio 单实例播放：全站同一时刻只允许一条朗读（聊天朗读与主持语音共用），
 *   再次 speak 自动停止前一条；
 * - 音频按「清洗后文本|roleId」内容缓存（LRU max 50，缓存文件随 app 清理即清）；
 * - ⚠️ 与网站差异：RN 无 speechSynthesis，MiMo 不可用（未配 key / 503 / 网络失败）
 *   时静默降级（available=false + 错误 3s 自动恢复），不做语音兜底；
 * - 朗读期间音乐临时降至 DUCK_VOLUME，结束/停止时恢复原音量。
 */
export interface TtsState {
  /** MiMo 可用性（null=未探测；false=不可用，入口隐藏/静默） */
  available: boolean | null;
  /** 加载中的朗读 key（聊天=消息 id；电台=host:<seq>） */
  loadingKey: string | null;
  /** 播放中的朗读 key */
  playingKey: string | null;
  /** 出错的朗读 key（3s 自动恢复） */
  errorKey: string | null;
  errorText: string | null;
  probe: () => Promise<void>;
  /** 朗读指定内容；同 key 再点 = 停止 */
  speak: (key: string, text: string, roleId: string) => Promise<void>;
  stop: () => void;
  /** 清空音频文件缓存（设置页数据管理；先 stop 再逐条删文件） */
  clearCache: () => void;
  /** 当前缓存条数（设置页展示） */
  cacheCount: () => number;
}

/** 单实例播放器（惰性创建，speak 间复用前先 release） */
let player: AudioPlayer | null = null;
/** 当前播放器的状态监听器（release 时需同名移除） */
let statusListener: ((status: AudioStatus) => void) | null = null;
/** 音频文件缓存：key=「清洗后文本|roleId」→ 本地文件 URI（LRU，Map 保序） */
const cache = new Map<string, string>();
/** 朗读请求递增序号：旧请求晚到时凭序号丢弃（同网站竞态守卫） */
let speakSeq = 0;
/** 缓存文件名序号 */
let fileSeq = 0;
/** 进行中的 TTS fetch（stop / 新 speak 时 abort） */
let activeFetch: AbortController | null = null;
/** 错误 3s 自动恢复计时器 */
let errorTimer: ReturnType<typeof setTimeout> | null = null;
/** 降混前记录的音乐音量（null=未降混），结束时恢复 */
let duckPrevVolume: number | null = null;
/** TTS fetch 首字节超时（合成偶发慢；超过视为失败走降级） */
const TTS_FETCH_TIMEOUT_MS = 30_000;
/** 朗读期间的音乐音量（降混） */
const DUCK_VOLUME = 0.25;

function scheduleErrorReset(key: string) {
  if (errorTimer) clearTimeout(errorTimer);
  errorTimer = setTimeout(() => {
    errorTimer = null;
    const s = useTtsStore.getState();
    if (s.errorKey === key) {
      useTtsStore.setState({ errorKey: null, errorText: null });
    }
  }, 3000);
}

/** 释放播放器实例（幂等） */
function releasePlayer() {
  if (player) {
    try {
      if (statusListener) player.removeListener("playbackStatusUpdate", statusListener);
      player.release();
    } catch {
      // 忽略释放失败
    }
    player = null;
    statusListener = null;
  }
}

/** 恢复降混前的音乐音量 */
function restoreVolume() {
  if (duckPrevVolume !== null) {
    usePlayerStore.getState().setVolume(duckPrevVolume);
    duckPrevVolume = null;
  }
}

/** LRU 淘汰：超出上限删最旧缓存文件 */
function evictCache() {
  while (cache.size > TTS_CACHE_MAX) {
    const oldest = cache.keys().next().value as string | undefined;
    if (!oldest) break;
    const uri = cache.get(oldest);
    cache.delete(oldest);
    if (uri) FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => undefined);
  }
}

/** blob → base64（RN 无 Buffer；FileReader dataURL 截取） */
function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => {
      const url = String(fr.result ?? "");
      resolve(url.slice(url.indexOf(",") + 1));
    };
    fr.onerror = () => reject(new Error("blob read failed"));
    fr.readAsDataURL(blob);
  });
}

export const useTtsStore = create<TtsState>()((set, get) => {
  /** 播放本地 wav 文件（expo-audio 单实例；音乐降混；播完自动收尾） */
  const playFile = async (key: string, uri: string) => {
    releasePlayer();
    try {
      player = createAudioPlayer(uri);
    } catch {
      set({ playingKey: null, errorKey: key, errorText: "语音加载失败" });
      scheduleErrorReset(key);
      return;
    }
    // 音乐降混（恢复由 finish/stop 负责）
    if (duckPrevVolume === null) {
      duckPrevVolume = usePlayerStore.getState().volume;
      usePlayerStore.getState().setVolume(DUCK_VOLUME);
    }
    const p = player;
    statusListener = (status) => {
      // 仅当前实例的结束事件生效（防旧实例回调串台）
      if (player === p && status.didJustFinish) {
        finish();
      }
    };
    p.addListener("playbackStatusUpdate", statusListener);
    set({ playingKey: key, loadingKey: null });
    try {
      p.play();
    } catch {
      finish();
      set({ errorKey: key, errorText: "语音播放失败" });
      scheduleErrorReset(key);
    }
  };

  /** 播放自然结束收尾 */
  const finish = () => {
    releasePlayer();
    restoreVolume();
    set({ playingKey: null });
  };

  return {
    available: null,
    loadingKey: null,
    playingKey: null,
    errorKey: null,
    errorText: null,

    probe: async () => {
      if (!CHAT_API_BASE) {
        set({ available: false });
        return;
      }
      try {
        const res = await fetch(`${CHAT_API_BASE}/api/chat/tts`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ probe: true }),
          signal: AbortSignal.timeout(10_000),
        });
        set({ available: res.ok });
      } catch {
        set({ available: false });
      }
    },

    speak: async (key, text, roleId) => {
      const clean = ttsTextOf(text);
      if (!clean || clean.length > MAX_TTS_TEXT) return;
      const s = get();
      // 同一条再次点击 = 停止
      if (s.playingKey === key || s.loadingKey === key) {
        get().stop();
        return;
      }
      // 一次只允许一条：停掉任何进行中的播放/请求
      get().stop();

      const seq = ++speakSeq;
      const cacheKey = `${clean}|${roleId}`;
      const cached = cache.get(cacheKey);
      if (cached) {
        // LRU：命中项提到队尾
        cache.delete(cacheKey);
        cache.set(cacheKey, cached);
        await playFile(key, cached);
        return;
      }
      if (!CHAT_API_BASE) return;

      set({ loadingKey: key, errorKey: null, errorText: null });
      const controller = new AbortController();
      activeFetch = controller;
      const timer = setTimeout(() => controller.abort(), TTS_FETCH_TIMEOUT_MS);
      try {
        const res = await fetch(`${CHAT_API_BASE}/api/chat/tts`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ roleId, text: clean }),
          signal: controller.signal,
        });
        if (seq !== speakSeq) return; // 期间已被新的 speak/stop 取代：丢弃
        if (res.status === 503) {
          // 未配 key / 全部模型失败 → 静默降级（RN 无 Web Speech 兜底）
          set({ available: false, loadingKey: null, errorKey: key, errorText: "语音功能暂不可用" });
          scheduleErrorReset(key);
          return;
        }
        if (!res.ok) {
          // 400 bad-word/too-long 等：文本本身有问题，不做兜底
          set({ loadingKey: null, errorKey: key, errorText: "语音加载失败" });
          scheduleErrorReset(key);
          return;
        }
        set({ available: true });
        const blob = await res.blob();
        if (seq !== speakSeq) return;
        const base64 = await blobToBase64(blob);
        if (seq !== speakSeq) return;
        const uri = `${FileSystem.cacheDirectory}tts-${++fileSeq}.wav`;
        await FileSystem.writeAsStringAsync(uri, base64, {
          encoding: FileSystem.EncodingType.Base64,
        });
        if (seq !== speakSeq) {
          // 已被取代：不播放，删掉刚写的文件
          FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => undefined);
          return;
        }
        cache.set(cacheKey, uri);
        evictCache();
        await playFile(key, uri);
      } catch {
        if (seq !== speakSeq) return; // 被取代后的 abort 错误：不降级不报错
        // 网络异常 / 超时 → 静默降级
        set({
          available: false,
          loadingKey: null,
          errorKey: key,
          errorText: "语音功能暂不可用",
        });
        scheduleErrorReset(key);
      } finally {
        clearTimeout(timer);
        if (activeFetch === controller) activeFetch = null;
      }
    },

    stop: () => {
      // 使所有 in-flight speak 失效并中止其 fetch（旧请求晚到不播放）
      speakSeq += 1;
      activeFetch?.abort();
      activeFetch = null;
      releasePlayer();
      restoreVolume();
      if (errorTimer) {
        clearTimeout(errorTimer);
        errorTimer = null;
      }
      set({
        playingKey: null,
        loadingKey: null,
        errorKey: null,
        errorText: null,
      });
    },

    clearCache: () => {
      get().stop();
      for (const uri of cache.values()) {
        FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => undefined);
      }
      cache.clear();
    },

    cacheCount: () => cache.size,
  };
});
