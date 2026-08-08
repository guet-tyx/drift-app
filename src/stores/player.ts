import { create } from "zustand";

import { TRACKS } from "@/data/tracks";
import { FM_POOL_SIZE } from "@/data/channels";
import { recommendBatch, type FmState } from "@/lib/recommend/fmEngine";
import type { Track } from "@/types/music";
import * as audio from "@/lib/audio/player";
import { getJson, setJson } from "@/lib/storage";

/** 播放模式：顺序循环（默认）/ 单曲循环 / 随机播放 */
export type PlayMode = "order" | "loop" | "shuffle";

/** 当前队列来源（决定上下文语义与返回行为） */
export type PlaySource =
  | { type: "library" }
  | { type: "playlist"; id: string }
  | { type: "channel"; id: string };

const K = {
  likedIds: "drift_liked_ids",
  likedPlaylistIds: "drift_liked_playlists",
  volume: "drift_volume",
  muted: "drift_muted",
  playMode: "drift_play_mode",
  fmPlayed: "drift_fm_played",
  fmRecommended: "drift_fm_recommended",
  hostBubbleOn: "drift_host_bubble_on",
  hostVoiceOn: "drift_host_voice_on",
} as const;

/**
 * 播放器状态中枢（对齐网站 stores/player.ts 语义）
 * - UI 层只读（仅调用 actions）
 * - 音频驱动经 RNTP（lib/audio/player.ts），状态回写由 playback-service 负责
 * - isPlaying/currentIndex 乐观更新 + 事件校正，保证 UI 即时响应
 */
interface PlayerState {
  /** 当前播放队列 */
  tracks: Track[];
  /** 当前曲目下标 */
  currentIndex: number;
  /** 播放中 */
  isPlaying: boolean;
  /** 已收藏曲目 id 集合 */
  likedIds: string[];
  /** 已收藏歌单 id 集合 */
  likedPlaylistIds: string[];
  /** 当前队列来源 */
  source: PlaySource;
  /** 当前频道 id（source.type === "channel" 时有值） */
  channelId: string | null;
  /** FM 已听曲目 id（听完/跳过都算，推荐引擎输入） */
  fmPlayedIds: string[];
  /** FM 已推荐曲目 id（避免重复推荐） */
  fmRecommendedIds: string[];
  /** 定时关闭到期时间戳（ms；null=未设置） */
  sleepDeadline: number | null;
  /** 定时关闭模式：after=倒计时结束 / track=当前曲目结束 */
  sleepMode: "after" | "track" | null;
  /** 播放模式 */
  playMode: PlayMode;
  /** 音量 0-1 */
  volume: number;
  /** 静音 */
  muted: boolean;
  /** 主持人台词气泡开关（持久化，默认开） */
  hostBubbleOn: boolean;
  /** 主持人台词语音播报开关（D3，持久化，默认关；依赖 hostBubbleOn 语境） */
  hostVoiceOn: boolean;
  /** 当前播放进度（秒） */
  currentTime: number;
  /** 当前曲目总时长（秒） */
  duration: number;
  /** 进度百分比 0-100 */
  progress: number;
  /** 全部音频源加载失败（UI 播放键显示 !） */
  failed: boolean;
  /** RNTP 是否就绪 */
  ready: boolean;
  /** RNTP 初始化失败原因（null=正常；UI 据此显示重试入口） */
  initError: string | null;

  /** 初始化 RNTP + 恢复音量/模式（根布局调用一次） */
  init: () => Promise<void>;
  /** 初始化失败后的重试入口 */
  retryInit: () => Promise<void>;
  /** 替换队列并从第 0 首播放 */
  playQueue: (tracks: Track[], source: PlaySource) => void;
  /** 替换队列并从指定下标播放 */
  playQueueAt: (tracks: Track[], source: PlaySource, index: number) => void;
  /** 跳转并播放队列内指定下标（取模） */
  playIndex: (index: number) => void;
  /** 切换频道（私人 FM 由调用方传入 buildFmQueue 结果） */
  switchChannel: (channelId: string, tracks: Track[]) => void;
  /** 播放/暂停切换 */
  toggle: () => void;
  /** 下一首（FM 末尾自动追加推荐；随机模式下随机换一首） */
  next: () => void;
  /** 上一首 */
  prev: () => void;
  /** 进度条拖动跳转 */
  seekTo: (seconds: number) => void;
  /** 音量设置 0-1 */
  setVolume: (volume: number) => void;
  /** 静音切换 */
  toggleMute: () => void;
  /** 主持人气泡开关切换（持久化） */
  toggleHostBubble: () => void;
  /** 主持人语音播报开关切换（D3，持久化） */
  toggleHostVoice: () => void;
  /** 播放模式循环切换：顺序 → 单曲 → 随机 → 顺序 */
  cyclePlayMode: () => void;
  /** 播放模式直选（设置页分段选择） */
  setPlayMode: (mode: PlayMode) => void;
  /** 收藏切换（按曲目 id） */
  toggleLike: (id: string) => void;
  /** 歌单收藏切换 */
  togglePlaylistLike: (id: string) => void;
  /** 设置定时关闭：after=倒计时分钟 / track=当前曲目结束 */
  setSleepTimer: (mode: "after" | "track", minutes?: number) => void;
  /** 取消定时关闭 */
  clearSleepTimer: () => void;
  /** 由 playback-service 回写进度 */
  setProgress: (currentTime: number, duration: number) => void;
  /** 多源加载失败标记 */
  setFailed: (failed: boolean) => void;
}

/** 随机下标（不与当前重复） */
function randomIndex(length: number, current: number): number {
  let idx = Math.floor(Math.random() * length);
  if (length > 1 && idx === current) idx = (idx + 1) % length;
  return idx;
}

/** 音频调用兜底：失败仅告警，避免 unhandled rejection 中断运行 */
function guard(promise: Promise<void>): void {
  promise.catch((e) => console.warn("[audio]", e));
}

/** 基于当前 FM 状态生成一批推荐（切频道 / next 末尾追加 / fmAppend 共用） */
function buildFmBatch(state: {
  fmPlayedIds: string[];
  fmRecommendedIds: string[];
  likedIds: string[];
}): { tracks: Track[]; next: FmState } {
  const fmState: FmState = {
    recommendedIds: state.fmRecommendedIds,
    likedIds: state.likedIds,
    recentIds: [],
    playedIds: state.fmPlayedIds,
  };
  return recommendBatch(fmState, TRACKS, FM_POOL_SIZE);
}

/**
 * 私人 FM 初始队列：由推荐引擎生成（未听过优先/同 tag 加权），
 * 生成结果回写 fmRecommendedIds 避免后续批次重复。
 */
export function buildFmQueue(): Track[] {
  const s = usePlayerStore.getState();
  const { tracks, next } = buildFmBatch(s);
  usePlayerStore.setState({ fmRecommendedIds: next.recommendedIds });
  persistFmState();
  return tracks;
}

export const usePlayerStore = create<PlayerState>()((set, get) => ({
  tracks: TRACKS,
  currentIndex: 0,
  isPlaying: false,
  likedIds: getJson<string[]>(K.likedIds, []),
  likedPlaylistIds: getJson<string[]>(K.likedPlaylistIds, []),
  source: { type: "library" },
  channelId: null,
  fmPlayedIds: getJson<string[]>(K.fmPlayed, []),
  fmRecommendedIds: getJson<string[]>(K.fmRecommended, []),
  sleepDeadline: null,
  sleepMode: null,
  playMode: getJson<PlayMode>(K.playMode, "order"),
  volume: getJson<number>(K.volume, 1),
  muted: getJson<boolean>(K.muted, false),
  hostBubbleOn: getJson<boolean>(K.hostBubbleOn, true),
  hostVoiceOn: getJson<boolean>(K.hostVoiceOn, false),
  currentTime: 0,
  duration: 0,
  progress: 0,
  failed: false,
  ready: false,
  initError: null,

  init: async () => {
    try {
      await audio.setupPlayer();
      await audio.setVolume(get().muted ? 0 : get().volume);
      await audio.setRepeatMode(get().playMode);
      set({ ready: true, initError: null });
    } catch (error) {
      // 初始化失败不崩溃：记录原因，UI 显示重试入口
      console.warn("[player] RNTP 初始化失败", error);
      set({ ready: false, initError: error instanceof Error ? error.message : String(error) });
    }
  },

  retryInit: async () => {
    set({ initError: null });
    await get().init();
  },

  playQueue: (tracks, source) => {
    set({
      tracks,
      source,
      channelId: source.type === "channel" ? source.id : null,
      currentIndex: 0,
      isPlaying: true,
      playMode: "order",
      failed: false,
    });
    guard(audio.loadQueue(tracks, 0));
  },

  playQueueAt: (tracks, source, index) => {
    if (tracks.length === 0) return;
    const i = ((index % tracks.length) + tracks.length) % tracks.length;
    set({
      tracks,
      source,
      channelId: source.type === "channel" ? source.id : null,
      currentIndex: i,
      isPlaying: true,
      playMode: "order",
      failed: false,
    });
    guard(audio.loadQueue(tracks, i));
  },

  playIndex: (index) => {
    const { tracks } = get();
    if (tracks.length === 0) return;
    const i = ((index % tracks.length) + tracks.length) % tracks.length;
    set({ currentIndex: i, isPlaying: true });
    guard(audio.skipTo(i));
  },

  switchChannel: (channelId, tracks) => {
    set({
      tracks,
      source: { type: "channel", id: channelId },
      channelId,
      currentIndex: 0,
      isPlaying: true,
      playMode: "order",
      failed: false,
    });
    guard(audio.loadQueue(tracks, 0));
  },

  toggle: () => {
    // 乐观更新保证 UI 即时；playback-service 的 PlaybackState 事件校正
    set((s) => ({ isPlaying: !s.isPlaying }));
    guard(audio.toggle());
  },

  next: () => {
    const s = get();
    const { length } = s.tracks;
    if (length === 0) return;

    // 私人 FM 播到队列末尾 → 追加一批推荐（不绕回），已听曲目计入引擎
    if (s.channelId === "ch-fm" && s.currentIndex >= length - 1) {
      let appended = buildFmBatch(get());
      // 曲库全部推荐过（空批次）→ 清空已推荐重新洗牌，避免 FM 一轮耗尽后永久哑火
      if (appended.tracks.length === 0) {
        appended = buildFmBatch({ ...get(), fmRecommendedIds: [] });
      }
      // 重洗后仍为空（曲库为空，理论不可达）→ 停止兜底，避免越界
      if (appended.tracks.length === 0) {
        set({
          fmPlayedIds: [...s.fmPlayedIds, s.tracks[s.currentIndex].id],
          isPlaying: false,
        });
        persistFmState();
        return;
      }
      const nextTracks = [...s.tracks, ...appended.tracks];
      const nextIndex = s.currentIndex + 1;
      set({
        tracks: nextTracks,
        fmPlayedIds: [...s.fmPlayedIds, s.tracks[s.currentIndex].id],
        fmRecommendedIds: appended.next.recommendedIds,
        currentIndex: nextIndex,
        isPlaying: true,
      });
      persistFmState();
      // RNTP 队列需重建（追加了新曲目）
      guard(audio.loadQueue(nextTracks, nextIndex));
      return;
    }

    const idx =
      s.playMode === "shuffle"
        ? randomIndex(length, s.currentIndex)
        : (s.currentIndex + 1) % length;
    set({ currentIndex: idx, isPlaying: true });
    guard(audio.skipTo(idx));
  },

  prev: () => {
    const { tracks, currentIndex } = get();
    if (tracks.length === 0) return;
    const idx = (currentIndex - 1 + tracks.length) % tracks.length;
    set({ currentIndex: idx, isPlaying: true });
    guard(audio.skipTo(idx));
  },

  seekTo: (seconds) => {
    set((s) => ({
      currentTime: seconds,
      progress: s.duration > 0 ? (seconds / s.duration) * 100 : 0,
    }));
    guard(audio.seekTo(seconds));
  },

  setVolume: (volume) => {
    const v = Math.min(1, Math.max(0, volume));
    set({ volume: v });
    setJson(K.volume, v);
    guard(audio.setVolume(get().muted ? 0 : v));
  },

  toggleMute: () => {
    const muted = !get().muted;
    set({ muted });
    setJson(K.muted, muted);
    guard(audio.setVolume(muted ? 0 : get().volume));
  },

  toggleHostBubble: () => {
    const v = !get().hostBubbleOn;
    set({ hostBubbleOn: v });
    setJson(K.hostBubbleOn, v);
  },

  toggleHostVoice: () => {
    const v = !get().hostVoiceOn;
    set({ hostVoiceOn: v });
    setJson(K.hostVoiceOn, v);
  },

  cyclePlayMode: () => {
    const nextMode =
      get().playMode === "order" ? "loop" : get().playMode === "loop" ? "shuffle" : "order";
    set({ playMode: nextMode });
    setJson(K.playMode, nextMode);
    guard(audio.setRepeatMode(nextMode));
  },

  setPlayMode: (mode) => {
    if (get().playMode === mode) return;
    set({ playMode: mode });
    setJson(K.playMode, mode);
    guard(audio.setRepeatMode(mode));
  },

  toggleLike: (id) => {
    const likedIds = get().likedIds.includes(id)
      ? get().likedIds.filter((x) => x !== id)
      : [...get().likedIds, id];
    set({ likedIds });
    setJson(K.likedIds, likedIds);
  },

  togglePlaylistLike: (id) => {
    const likedPlaylistIds = get().likedPlaylistIds.includes(id)
      ? get().likedPlaylistIds.filter((x) => x !== id)
      : [...get().likedPlaylistIds, id];
    set({ likedPlaylistIds });
    setJson(K.likedPlaylistIds, likedPlaylistIds);
  },

  setSleepTimer: (mode, minutes) => {
    if (mode === "after") {
      const m = Math.min(120, Math.max(1, minutes ?? 30));
      set({ sleepMode: "after", sleepDeadline: Date.now() + m * 60 * 1000 });
    } else {
      set({ sleepMode: "track", sleepDeadline: null });
    }
  },

  clearSleepTimer: () => set({ sleepMode: null, sleepDeadline: null }),

  setProgress: (currentTime, duration) =>
    set({
      currentTime,
      duration,
      progress: duration > 0 ? (currentTime / duration) * 100 : 0,
    }),

  setFailed: (failed) => set({ failed }),
}));

/** FM 已听/已推荐持久化（在 next/切频道后由调用方保存，或在此集中处理） */
export function persistFmState(): void {
  const s = usePlayerStore.getState();
  setJson(K.fmPlayed, s.fmPlayedIds);
  setJson(K.fmRecommended, s.fmRecommendedIds);
}
