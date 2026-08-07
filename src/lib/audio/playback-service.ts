import TrackPlayer from "react-native-track-player";

import { TRACKS } from "@/data/tracks";
import { shuffle } from "@/lib/random";
import { usePlayerStore } from "@/stores/player";
import { mapTrack } from "./track-mapper";
import { nextSourceFor, reloadQueueWithUrl } from "./player";

/**
 * RNTP 播放服务（注册于根布局；在独立后台线程运行，禁止 import React）
 * 职责：
 *  1. 锁屏/耳机遥控事件（Remote*）
 *  2. 播放状态/进度/曲目变更回写 store
 *  3. 多源降级（PlaybackError → src[i+1] → 全部失败则标记 failed 跳下一首）
 *
 * ⚠️ Event/State 枚举须惰性 require（见 player.ts 顶部说明；服务启动时原生模块已就绪）
 */
export async function PlaybackService() {
  const { Event, State } = (await import("react-native-track-player")) as typeof import("react-native-track-player");

  /* ---------- 遥控/锁屏事件 ---------- */
  TrackPlayer.addEventListener(Event.RemotePlay, () => {
    void TrackPlayer.play();
  });
  TrackPlayer.addEventListener(Event.RemotePause, () => {
    void TrackPlayer.pause();
  });
  TrackPlayer.addEventListener(Event.RemoteStop, () => {
    void TrackPlayer.pause();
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
      usePlayerStore.setState({ isPlaying: true });
    } else if (
      e.state === State.Paused ||
      e.state === State.Stopped ||
      e.state === State.Ended ||
      e.state === State.None ||
      e.state === State.Error
    ) {
      usePlayerStore.setState({ isPlaying: false });
    }
  });

  TrackPlayer.addEventListener(Event.PlaybackActiveTrackChanged, (e) => {
    if (typeof e.index === "number") {
      usePlayerStore.setState({ currentIndex: e.index, failed: false });
      // 定时关闭「当前曲目结束」模式：从一首切到另一首（非初始加载）→ 暂停
      if (e.lastTrack != null && usePlayerStore.getState().sleepMode === "track") {
        void TrackPlayer.pause();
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
        await TrackPlayer.reset();
        await TrackPlayer.add(reshuffled.map(mapTrack));
        await TrackPlayer.play();
      } catch (error) {
        console.warn("[playback-service] 随机模式重排续播失败", error);
        usePlayerStore.setState({ isPlaying: false });
      }
      return;
    }
    usePlayerStore.setState({ isPlaying: false });
  });

  /* ---------- 多源降级 ---------- */
  TrackPlayer.addEventListener(Event.PlaybackError, async () => {
    try {
      const active = await TrackPlayer.getActiveTrack();
      if (!active) return;
      const state = usePlayerStore.getState();
      const index = state.tracks.findIndex((t) => t.id === active.id);
      const track = index >= 0 ? state.tracks[index] : TRACKS.find((t) => t.id === active.id);
      const nextUrl = track ? nextSourceFor(track.id, track.src) : null;
      if (nextUrl == null) {
        usePlayerStore.getState().setFailed(true);
        await TrackPlayer.skipToNext();
        return;
      }
      // 以重置重建队列的方式切换源（updateMetadataForTrack 改 url 不保证重载媒体源）
      await reloadQueueWithUrl(state.tracks, Math.max(0, index), nextUrl);
    } catch (error) {
      console.warn("[playback] 多源降级失败", error);
      usePlayerStore.getState().setFailed(true);
      await TrackPlayer.skipToNext();
    }
  });
}
