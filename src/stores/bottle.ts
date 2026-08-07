import { create } from "zustand";

import * as api from "@/lib/api/bottles";
import { fetchHotToday, type HotTodayEntry } from "@/lib/api/leaderboard";
import { reportQuest } from "@/lib/quests";
import { readSailor } from "@/lib/sailor";
import { useIdentityStore } from "@/stores/identity";
import { useQuestStore } from "@/stores/quests";
import type {
  Bottle,
  DailyLimits,
  DriftPost,
  LaunchResult,
  PickResult,
  Reply,
  ReplyResult,
  TrackSnapshot,
} from "@/types/social";

export interface InboxItem {
  bottle: Bottle;
  replies: Reply[];
}

/** 漂流广场分段：最新 / 热门 */
export type FeedTab = "latest" | "hot";

/** 本地热门分（对齐网站 hotScore）：赞×0.7 + 回×0.3，按 24h 半衰衰减 */
export function hotScore(
  p: { likeCount: number; replyCount: number; bottle: { createdAt: number } },
  now: number = Date.now(),
): number {
  const ageHours = Math.max(0, (now - p.bottle.createdAt) / 3_600_000);
  return (p.likeCount * 0.7 + p.replyCount * 0.3) * Math.pow(0.5, ageHours / 24);
}

/** 公开瓶流 → DriftPost（点赞态按当前 anonMark 注入） */
function buildPosts(bottles: Bottle[]): DriftPost[] {
  const mark = readSailor()?.anonMark ?? "";
  const replyCounts = api.countRepliesMap();
  return bottles.map((bottle) => ({
    bottle,
    liked: mark ? bottle.likedBy.includes(mark) : false,
    likeCount: bottle.likedBy.length,
    replyCount: replyCounts[bottle.id] ?? 0,
  }));
}

/** 任务计步 + 奖励落库（listen 由 useBondTracker 管，此处只管 pick/reply） */
function applyQuest(kind: "pick" | "reply"): void {
  const r = reportQuest(kind);
  if (r) {
    useIdentityStore.getState().applyQuestReward(r);
    useQuestStore.getState().applyResult(r);
  }
}

/**
 * 纸船漂流状态中枢（Phase C，移植网站 stores/bottle.ts）：
 * inbox/unread + 限额提示 + 各动作提交 + 漂流广场 + 今日热榜。
 * 成功动作联动身份成长（noteBottleEffects）与每日任务（applyQuest）。
 */
interface BottleState {
  inbox: InboxItem[];
  unreadCount: number;
  /** 今日限额（UI 提示「今日可投 1 / 可拾 3」） */
  limits: DailyLimits | null;
  /** 漂流广场公开瓶流（最新顺序；热门排序由 UI 用 hotScore） */
  posts: DriftPost[];
  /** 今日热榜 Top10 */
  hotToday: HotTodayEntry[];
  feedTab: FeedTab;
  /** 提交中（防连点） */
  busy: boolean;

  bootstrap: () => Promise<void>;
  refreshLimits: () => Promise<void>;
  refreshInbox: () => Promise<void>;
  refreshFeed: () => Promise<void>;
  refreshHotToday: () => Promise<void>;
  setFeedTab: (tab: FeedTab) => void;
  markRead: (bottleId: string) => Promise<void>;
  launch: (
    text: string,
    track: TrackSnapshot,
    style?: string,
    isPublic?: boolean,
  ) => Promise<LaunchResult>;
  pick: () => Promise<PickResult>;
  reply: (bottleId: string, text: string) => Promise<ReplyResult>;
  toggleLike: (bottleId: string) => Promise<void>;
  report: (targetId: string, reason: string, targetType?: "bottle" | "reply") => Promise<boolean>;
}

export const useBottleStore = create<BottleState>()((set, get) => ({
  inbox: [],
  unreadCount: 0,
  limits: null,
  posts: [],
  hotToday: [],
  feedTab: "latest",
  busy: false,

  bootstrap: async () => {
    await Promise.all([
      get().refreshLimits(),
      get().refreshInbox(),
      get().refreshFeed(),
      get().refreshHotToday(),
    ]);
  },

  refreshLimits: async () => {
    set({ limits: await api.getDailyLimits() });
  },

  refreshInbox: async () => {
    const items = await api.fetchInbox();
    set({
      inbox: items,
      unreadCount: items.filter((i) => i.bottle.readAt === null).length,
    });
  },

  refreshFeed: async () => {
    const bottles = await api.fetchPublicBottles();
    set({ posts: buildPosts(bottles) });
  },

  refreshHotToday: async () => {
    set({ hotToday: await fetchHotToday() });
  },

  setFeedTab: (tab) => set({ feedTab: tab }),

  markRead: async (bottleId) => {
    await api.markInboxRead(bottleId);
    set((s) => ({
      inbox: s.inbox.map((i) =>
        i.bottle.id === bottleId ? { ...i, bottle: { ...i.bottle, readAt: Date.now() } } : i,
      ),
      unreadCount: Math.max(0, s.unreadCount - 1),
    }));
  },

  launch: async (text, track, style, isPublic) => {
    if (get().busy) return { ok: false, reason: "limit" } as LaunchResult;
    set({ busy: true });
    try {
      const result = await api.launchBottle(text, track, style, isPublic);
      if (result.ok) {
        // 身份成长：瓶数累计 + 羁绊 + 徽章判定
        useIdentityStore.getState().noteBottleEffects("launch");
        // 广场与限额即刻刷新（公开投瓶应出现在广场最新一栏）
        await Promise.all([get().refreshFeed(), get().refreshLimits()]);
      } else {
        set({ limits: await api.getDailyLimits() });
      }
      return result;
    } finally {
      set({ busy: false });
    }
  },

  pick: async () => {
    if (get().busy) return { ok: false, reason: "limit" } as PickResult;
    set({ busy: true });
    try {
      const result = await api.pickBottle();
      if (result.ok) {
        useIdentityStore.getState().noteBottleEffects("pick");
        applyQuest("pick");
      }
      set({ limits: await api.getDailyLimits() });
      return result;
    } finally {
      set({ busy: false });
    }
  },

  reply: async (bottleId, text) => {
    if (get().busy) return { ok: false, reason: "limit" } as ReplyResult;
    set({ busy: true });
    try {
      const result = await api.replyBottle(bottleId, text);
      if (result.ok) {
        useIdentityStore.getState().noteBottleEffects("reply");
        applyQuest("reply");
        await get().refreshInbox();
      }
      return result;
    } finally {
      set({ busy: false });
    }
  },

  toggleLike: async (bottleId) => {
    const result = await api.toggleBottleLike(bottleId);
    if (!result.ok) return;
    // 乐观更新：点赞态/计数就地修正（下次 refresh 以池/服务端为准）
    set((s) => ({
      posts: s.posts.map((p) =>
        p.bottle.id === bottleId
          ? {
              ...p,
              liked: result.liked,
              likeCount: Math.max(0, p.likeCount + (result.liked ? 1 : -1)),
            }
          : p,
      ),
      hotToday: s.hotToday.map((e) =>
        e.bottle.id === bottleId
          ? { ...e, likes: Math.max(0, e.likes + (result.liked ? 1 : -1)) }
          : e,
      ),
    }));
  },

  report: (targetId, reason, targetType = "bottle") =>
    api.reportBottle(targetId, reason, targetType),
}));