import TrackPlayer from "react-native-track-player";

import { TRACKS } from "@/data/tracks";
import { usePlayerStore } from "@/stores/player";
import { nextSourceFor } from "./player";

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
    usePlayerStore.setState({
      isPlaying: e.state === State.Playing || e.state === State.Buffering,
    });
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

  TrackPlayer.addEventListener(Event.PlaybackQueueEnded, () => {
    usePlayerStore.setState({ isPlaying: false });
  });

  /* ---------- 多源降级 ---------- */
  TrackPlayer.addEventListener(Event.PlaybackError, async () => {
    const active = await TrackPlayer.getActiveTrack();
    if (!active) return;
    const track = TRACKS.find((t) => t.id === active.id);
    if (track && track.src.length > 1) {
      const nextUrl = nextSourceFor(track.id, track.src);
      if (nextUrl) {
        await TrackPlayer.updateMetadataForTrack(active.id, {
          url: nextUrl,
        } as Parameters<typeof TrackPlayer.updateMetadataForTrack>[1]);
        await TrackPlayer.play();
        return;
      }
    }
    usePlayerStore.getState().setFailed(true);
    await TrackPlayer.skipToNext();
  });
}
