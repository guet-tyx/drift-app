import { create } from "zustand";

import { pendingBadges, SKINS } from "@/data/collection";
import {
  addBottleStats,
  createDefaultSailor,
  earnBond as earnBondLocal,
  readBottleStats,
  readSailor,
  renameSailor,
  writeSailor,
} from "@/lib/sailor";
import type { QuestRewardResult } from "@/lib/quests";
import { useListenStore } from "@/stores/listen";
import type { Sailor, SailorStats } from "@/types/social";

/** 徽章判定用的合并统计：收听比赛数据 + 漂流瓶行为累计（Phase C 解锁） */
function mergedSailorStats(listen: { streak: number; maxListenStreak: number }): SailorStats {
  const bottles = readBottleStats();
  return {
    launched: bottles.launched,
    picked: bottles.picked,
    replied: bottles.replied,
    listenStreak: listen.streak,
    maxListenStreak: listen.maxListenStreak,
  };
}

/** 徽章判定并解锁（依赖当前 listen + 瓶统计） */
function checkBadges(get: () => IdentityState): void {
  const listen = useListenStore.getState();
  const sailor = get().sailor;
  if (!sailor) return;
  for (const b of pendingBadges(mergedSailorStats(listen), sailor.badges)) {
    get().unlockBadge(b.id);
  }
}

/**
 * 星尘船员证 store（本地优先，对齐网站 identity store 去 Supabase）：
 * sailor 持久化于 drift_sailor；羁绊/等级/皮肤/徽章/任务奖励在本 store 收敛。
 */
interface IdentityState {
  sailor: Sailor | null;
  /** 首帧初始化：读本地，无则生成默认并写回 */
  bootstrap: () => void;
  /** 羁绊 +1（oncePerDay 每日去重） */
  earnBond: (kind: string, oncePerDay?: boolean) => void;
  /** 切换皮肤（等级/徽章校验，失败返回 false） */
  switchSkin: (skinId: string) => boolean;
  unlockBadge: (badgeId: string) => void;
  rename: (nickname: string) => { ok: boolean; reason?: string };
  /** 应用任务奖励（羁绊 + 连续徽章 + 14 天一次性） */
  applyQuestReward: (r: QuestRewardResult) => void;
  /** 收听行为副作用：连续 3 首羁绊 + 徽章判定（由 useBondTracker 在切歌时调用） */
  noteListenEffects: () => void;
  /** 漂流瓶行为副作用（Phase C）：瓶统计累计 + 羁绊 + 徽章判定（由 bottle store 在成功动作后调用） */
  noteBottleEffects: (kind: "launch" | "pick" | "reply") => void;
}

export const useIdentityStore = create<IdentityState>()((set, get) => ({
  sailor: null,

  bootstrap: () => {
    const existing = readSailor();
    if (existing) {
      set({ sailor: existing });
      return;
    }
    const sailor = createDefaultSailor();
    writeSailor(sailor);
    set({ sailor });
  },

  earnBond: (kind, oncePerDay = false) => {
    const updated = earnBondLocal(kind, oncePerDay);
    if (updated) set({ sailor: updated });
  },

  switchSkin: (skinId) => {
    const sailor = get().sailor;
    if (!sailor) return false;
    const skin = SKINS.find((s) => s.id === skinId);
    if (!skin || sailor.level < skin.unlockLevel) return false;
    if (skin.unlockBadge && !sailor.badges.includes(skin.unlockBadge)) return false;
    const updated = { ...sailor, bottleStyle: skinId };
    writeSailor(updated);
    set({ sailor: updated });
    return true;
  },

  unlockBadge: (badgeId) => {
    const sailor = get().sailor;
    if (!sailor || sailor.badges.includes(badgeId)) return;
    const updated = { ...sailor, badges: [...sailor.badges, badgeId] };
    writeSailor(updated);
    set({ sailor: updated });
  },

  rename: (nickname) => {
    const result = renameSailor(nickname);
    if (result.ok && result.sailor) set({ sailor: result.sailor });
    return result.ok ? { ok: true } : { ok: false, reason: result.reason };
  },

  applyQuestReward: (r) => {
    for (let i = 0; i < r.reward; i++) get().earnBond("quest");
    for (const badgeId of r.badgesToUnlock) get().unlockBadge(badgeId);
    if (r.streak14Reward) {
      for (let i = 0; i < 5; i++) get().earnBond("quest");
    }
  },

  noteListenEffects: () => {
    const listen = useListenStore.getState();
    // 每连续 3 首：羁绊 + 重置连续计数
    if (listen.streak >= 3) {
      get().earnBond("listen", true);
      useListenStore.getState().resetStreak();
    }
    // 徽章判定（listen-3 由 maxListenStreak 达成；瓶统计见 noteBottleEffects）
    checkBadges(get);
  },

  noteBottleEffects: (kind) => {
    // 瓶行为累计（launch/pick/reply 均有天然每日限额，无需 oncePerDay 去重）
    addBottleStats(kind);
    get().earnBond(kind);
    checkBadges(get);
  },
}));