import { create } from "zustand";

import { getJson, setJson } from "@/lib/storage";
import { localDate } from "@/lib/time";

/**
 * 收听行为计数底座（对齐网站 identity store 的 pushListen 语义，App 特化、仅本地）。
 * 作为 B1 船员证羁绊值的输入：本 store 只计数/持久化，不触发任何羁绊/徽章逻辑。
 */

/** MMKV 键（与 drift_* 命名一致） */
const LISTEN_KEY = "drift_listen_stats";

interface ListenStats {
  /** 每曲收听次数 */
  trackCounts: Record<string, number>;
  /** 按日收听首数（YYYY-MM-DD → N） */
  listenByDay: Record<string, number>;
  /** 连续切歌计数（暂停时清零） */
  streak: number;
  /** 历史最高连续切歌数（徽章 listen-3 判定源） */
  maxListenStreak: number;
}

interface ListenStore extends ListenStats {
  /** 记录一次收听（播放中切歌触发）：三计数 +1，跨日自动开新桶 */
  noteListen: (trackId: string) => void;
  /** 暂停时清零连续计数（对齐网站 resetListenStreak 语义） */
  resetStreak: () => void;
  /** 重置全部收听统计（设置页危险区；影响听歌报告/羁绊/徽章判定源，持久化由订阅写回） */
  resetAll: () => void;
}

const DEFAULT_STATS: ListenStats = {
  trackCounts: {},
  listenByDay: {},
  streak: 0,
  maxListenStreak: 0,
};

export const useListenStore = create<ListenStore>()((set, get) => ({
  ...({ ...DEFAULT_STATS, ...getJson<ListenStats>(LISTEN_KEY, DEFAULT_STATS) }),

  noteListen: (trackId) => {
    const s = get();
    const today = localDate();
    // listenByDay 按本地日期分桶（跨日自动落入新桶）；streak 为连续切歌数，暂停时清零
    const todayStartCount = s.listenByDay[today] ?? 0;
    set({
      trackCounts: { ...s.trackCounts, [trackId]: (s.trackCounts[trackId] ?? 0) + 1 },
      listenByDay: { ...s.listenByDay, [today]: todayStartCount + 1 },
      streak: s.streak + 1,
      maxListenStreak: Math.max(s.maxListenStreak, s.streak + 1),
    });
  },

  resetStreak: () => {
    const s = get();
    if (s.streak === 0) return;
    set({ streak: 0 });
  },

  resetAll: () => {
    set({ ...DEFAULT_STATS });
  },
}));

/** 订阅持久化：noteListen/resetStreak 后写回（对齐 player 的 JSON 存储纪律） */
useListenStore.subscribe((s) => {
  setJson(LISTEN_KEY, {
    trackCounts: s.trackCounts,
    listenByDay: s.listenByDay,
    streak: s.streak,
    maxListenStreak: s.maxListenStreak,
  });
});

/** 测试/日志辅助：返回当前计数快照 */
export function listenStatsOf(): ListenStats {
  const s = useListenStore.getState();
  return {
    trackCounts: s.trackCounts,
    listenByDay: s.listenByDay,
    streak: s.streak,
    maxListenStreak: s.maxListenStreak,
  };
}