import { useEffect, useRef } from "react";

import { reportQuest } from "@/lib/quests";
import { useIdentityStore } from "@/stores/identity";
import { useListenStore } from "@/stores/listen";
import { usePlayerStore } from "@/stores/player";
import { useQuestStore } from "@/stores/quests";

/**
 * 收听行为追踪（简化移植网站 useBondTracker）：
 * 播放中切歌 → listenStore.noteListen + 任务计步 reportQuest("listen") +
 * 连续 3 首羁绊/徽章判定（identity.noteListenEffects）；暂停 → resetStreak()。
 * 随 HostBubble 常驻根布局单例挂载。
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
      if (trackId) {
        noteListen(trackId);
        // 每日任务计步（listen_3 当日去重 ≥3 首）
        const r = reportQuest("listen", trackId);
        if (r) {
          useIdentityStore.getState().applyQuestReward(r);
          useQuestStore.getState().applyResult(r);
        }
        // 连续 3 首羁绊 + 徽章判定
        useIdentityStore.getState().noteListenEffects();
      }
    }
    prevRef.current = currentIndex;
  }, [currentIndex, isPlaying, tracks, noteListen, resetStreak]);
}