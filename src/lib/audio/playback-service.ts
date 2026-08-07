import TrackPlayer from "react-native-track-player";

import { TRACKS } from "@/data/tracks";
import { shuffle } from "@/lib/random";
import { usePlayerStore } from "@/stores/player";
import { mapTrack } from "./track-mapper";
import {
  nextSourceFor,
  pause as audioPause,
  play as audioPlay,
  playQueueFromScratch,
  reloadQueueWithUrl,
  resetFallbackFor,
  skipToNextTrack,
} from "./player";

/**
 * RNTP 播放服务（注册于根布局；在独立后台线程运行，禁止 import React）
 * 职责：
 *  1. 锁屏/耳机遥控事件（Remote*）
 *  2. 播放状态/进度/曲目变更回写 store
 *  3. 多源降级（PlaybackError → src[i+1] → 全部失败则标记 failed 跳下一首）
 *  4. 缓冲看门狗：卡 Buffering 超时（15s）按失败处理，避免「突然不能播放」
 *
 * ⚠️ Event/State 枚举须惰性 require（见 player.ts 顶部说明；服务启动时原生模块已就绪）
 */

/** 缓冲无进展超时（ms）：超过视为源不可用，进入降级/跳过流程 */
const BUFFER_STALL_MS = 15000;

export async function PlaybackService() {
  const { Event, State } = (await import("react-native-track-player")) as typeof import("react-native-track-player");

  /* ---------- 缓冲看门狗状态 ---------- */
  let bufferingSince: number | null = null;
  let bufferTimer: ReturnType<typeof setTimeout> | null = null;
  /** 已做过「全网源失败→重试主源」的曲目（避免无限重试；成功 Playing 时清空） */
  const retriedFallback = new Set<string>();

  const clearBufferWatchdog = () => {
    if (bufferTimer) {
      clearTimeout(bufferTimer);
      bufferTimer = null;
    }
    bufferingSince = null;
  };

  const armBufferWatchdog = () => {
    if (bufferingSince == null) bufferingSince = Date.now();
    if (bufferTimer) return;
    bufferTimer = setTimeout(async () => {
      bufferTimer = null;
      // 仍处于缓冲中（期间没有 Playing）且用户未暂停 → 视为源不可用
      if (bufferingSince != null && usePlayerStore.getState().isPlaying) {
        console.warn("[playback] 缓冲超时，尝试切源");
        await handlePlaybackFailure();
      }
      bufferingSince = null;
    }, BUFFER_STALL_MS);
  };

  /* ---------- 多源降级（PlaybackError 与缓冲看门狗共用） ---------- */
  async function handlePlaybackFailure(): Promise<void> {
    try {
      const active = await TrackPlayer.getActiveTrack();
      if (!active) return;
      const state = usePlayerStore.getState();
      const index = state.tracks.findIndex((t) => t.id === active.id);
      const track = index >= 0 ? state.tracks[index] : TRACKS.find((t) => t.id === active.id);
      const nextUrl = track ? nextSourceFor(track.id, track.src) : null;
      if (nextUrl == null) {
        // 网络瞬断（如 DNS 抖动）：全网源失败后，对每首曲目限次回退主源重试一次
        if (track && !retriedFallback.has(track.id)) {
          retriedFallback.add(track.id);
          console.warn("[playback] 全部源暂不可用，1.5s 后重试主源");
          await new Promise((r) => setTimeout(r, 1500));
          resetFallbackFor(track.id);
          const primary = mapTrack(track).url;
          const fresh = usePlayerStore.getState();
          if (!fresh.tracks.some((t) => t.id === track.id)) return;
          await reloadQueueWithUrl(fresh.tracks, Math.max(0, index), primary);
          return;
        }
        usePlayerStore.getState().setFailed(true);
        await skipToNextTrack();
        return;
      }
      // 以重置重建队列的方式切换源（updateMetadataForTrack 改 url 不保证重载媒体源）
      await reloadQueueWithUrl(state.tracks, Math.max(0, index), nextUrl);
    } catch (error) {
      console.warn("[playback] 多源降级失败", error);
      usePlayerStore.getState().setFailed(true);
      await skipToNextTrack();
    }
  }

  /* ---------- 遥控/锁屏事件 ---------- */
  TrackPlayer.addEventListener(Event.RemotePlay, () => {
    void audioPlay();
  });
  TrackPlayer.addEventListener(Event.RemotePause, () => {
    void audioPause();
  });
  TrackPlayer.addEventListener(Event.RemoteStop, () => {
    void audioPause();
  });
  TrackPlayer.addEventListener(Event.RemoteNext, () => {
    usePlayerStore.getState().next();
  });
  TrackPlayer.addEventListener(Event.RemotePrevious, () => {
    usePlayerStore.getState().prev();
  });
  TrackPlayer.addEventListener(Event.RemoteSeek, (e) => {
    void TrackPlayer.seekTo(e.position);
  });

  /* ---------- 播放状态回写 ---------- */
  TrackPlayer.addEventListener(Event.PlaybackState, (e) => {
    // Buffering 不改写 isPlaying：避免弱网下播放键显示「播放中」而实际未发声；
    // Playing 置 true、终态置 false，中间态交由 UI 乐观更新保持
    if (e.state === State.Playing) {
      clearBufferWatchdog();
      retriedFallback.clear();
      usePlayerStore.setState({ isPlaying: true });
    } else if (
      e.state === State.Paused ||
      e.state === State.Stopped ||
      e.state === State.Ended ||
      e.state === State.None ||
      e.state === State.Error
    ) {
      clearBufferWatchdog();
      usePlayerStore.setState({ isPlaying: false });
    } else if (e.state === State.Buffering) {
      // 卡缓冲超时仍无声 → 走降级流程
      armBufferWatchdog();
    }
  });

  TrackPlayer.addEventListener(Event.PlaybackActiveTrackChanged, (e) => {
    if (typeof e.index === "number") {
      usePlayerStore.setState({ currentIndex: e.index, failed: false });
      // 定时关闭「当前曲目结束」模式：从一首切到另一首（非初始加载）→ 暂停
      if (e.lastTrack != null && usePlayerStore.getState().sleepMode === "track") {
        void audioPause();
        usePlayerStore.getState().clearSleepTimer();
      }
    }
  });

  TrackPlayer.addEventListener(Event.PlaybackProgressUpdated, (e) => {
    usePlayerStore.getState().setProgress(e.position, e.duration);
  });

  TrackPlayer.addEventListener(Event.PlaybackQueueEnded, async () => {
    const s = usePlayerStore.getState();
    // 随机模式（RepeatMode.Off）队列自然播完 → 打乱重排续播，不停止
    if (s.playMode === "shuffle" && s.tracks.length > 0) {
      const reshuffled = shuffle(s.tracks);
      usePlayerStore.setState({ tracks: reshuffled, currentIndex: 0, isPlaying: true });
      try {
        await playQueueFromScratch(reshuffled);
      } catch (error) {
        console.warn("[playback-service] 随机模式重排续播失败", error);
        usePlayerStore.setState({ isPlaying: false });
      }
      return;
    }
    usePlayerStore.setState({ isPlaying: false });
  });

  /* ---------- 多源降级 ---------- */
  TrackPlayer.addEventListener(Event.PlaybackError, () => {
    void handlePlaybackFailure();
  });
}