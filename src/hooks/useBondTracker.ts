import { useEffect, useRef } from "react";

import { useListenStore } from "@/stores/listen";
import { usePlayerStore } from "@/stores/player";

/**
 * 收听行为追踪（简化移植网站 useBondTracker）：
 * 订阅播放状态，播放中切歌 → listenStore.noteListen(trackId)；暂停 → resetStreak()。
 * 不触发任何羁绊/回应（B1 消费 listen store）。随 HostBubble 常驻根布局单例挂载。
 */
export function useBondTracker() {
  const currentIndex = usePlayerStore((s) => s.currentIndex);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const tracks = usePlayerStore((s) => s.tracks);
  const noteListen = useListenStore((s) => s.noteListen);
  const resetStreak = useListenStore((s) => s.resetStreak);
  const prevRef = useRef(currentIndex);

  useEffect(() => {
    if (!isPlaying) {
      resetStreak();
      prevRef.current = currentIndex;
      return;
    }
    if (currentIndex !== prevRef.current) {
      const trackId = tracks[currentIndex]?.id;
      if (trackId) noteListen(trackId);
    }
    prevRef.current = currentIndex;
  }, [currentIndex, isPlaying, tracks, noteListen, resetStreak]);
}