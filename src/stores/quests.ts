import { create } from "zustand";

import { readQuestPreview, type QuestRewardResult } from "@/lib/quests";
import type { QuestDailyData } from "@/types/social";

/** 每日任务面板订阅（业务逻辑在 lib/quests 纯函数） */
interface QuestState {
  quest: QuestDailyData | null;
  refresh: () => void;
  applyResult: (r: QuestRewardResult) => void;
}

export const useQuestStore = create<QuestState>()((set) => ({
  quest: null,
  refresh: () => set({ quest: readQuestPreview() }),
  applyResult: (r) => set({ quest: r.quest }),
}));