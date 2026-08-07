/**
 * 漂流瓶 → 身份成长联动单测（Phase C）：
 * noteBottleEffects 累计瓶统计并解锁徽章；reportQuest("pick"/"reply") 完成后经
 * quest store 落库（面板 pick_1/reply_1 首次可被完成）。
 */
jest.mock("react-native-mmkv", () => {
  const memory = new Map<string, string>();
  return {
    createMMKV: () => ({
      getString: (key: string) => (memory.has(key) ? memory.get(key) : undefined),
      set: (key: string, value: string | number | boolean) => {
        memory.set(key, String(value));
      },
    }),
    __memoryMap: memory,
  };
});

import { reportQuest } from "@/lib/quests";
import { readBottleStats } from "@/lib/sailor";
import { useIdentityStore } from "@/stores/identity";
import { useQuestStore } from "@/stores/quests";

const storage = require("@/lib/storage") as {
  setJson: (key: string, value: unknown) => void;
};

function seedSailor() {
  storage.setJson("drift_sailor", {
    id: "local-guest",
    anonMark: "晚风船客·TEST",
    bottleStyle: "paper",
    nickname: null,
    bondValue: 0,
    level: 1,
    badges: [],
    createdAt: 1,
  });
}

beforeEach(() => {
  require("react-native-mmkv").__memoryMap.clear();
  seedSailor();
  useIdentityStore.getState().bootstrap();
});

describe("noteBottleEffects 身份联动", () => {
  it("启航：launched+1 → 解锁「第一艘船」徽章 + 羁绊 +1", () => {
    const before = useIdentityStore.getState().sailor;
    expect(before?.badges).not.toContain("first-launch");
    useIdentityStore.getState().noteBottleEffects("launch");

    expect(readBottleStats().launched).toBe(1);
    const sailor = useIdentityStore.getState().sailor;
    expect(sailor?.badges).toContain("first-launch");
    expect(sailor?.bondValue).toBe(1);
  });

  it("回信：replied+1 → 解锁「有船靠岸」徽章", () => {
    useIdentityStore.getState().noteBottleEffects("reply");
    expect(readBottleStats().replied).toBe(1);
    expect(useIdentityStore.getState().sailor?.badges).toContain("first-reply");
  });

  it("拾瓶累计补 launch 判定（2 次拾瓶 + 1 次启航后 stats 合并）", () => {
    useIdentityStore.getState().noteBottleEffects("pick");
    useIdentityStore.getState().noteBottleEffects("pick");
    useIdentityStore.getState().noteBottleEffects("launch");
    const stats = readBottleStats();
    expect(stats).toEqual({ launched: 1, picked: 2, replied: 0 });
  });
});

describe("每日任务 pick_1 / reply_1 首次可完成", () => {
  it("reportQuest('pick') → 奖励落库 + quest store 同步", () => {
    const r = reportQuest("pick");
    expect(r).not.toBeNull();
    expect(r!.reward).toBe(1);
    expect(r!.quest.tasks.pick_1).toBe(true);

    useQuestStore.getState().applyResult(r!);
    expect(useQuestStore.getState().quest?.tasks.pick_1).toBe(true);
  });

  it("reportQuest('reply') → reply_1 完成；同类型重复上报无新奖励", () => {
    const first = reportQuest("reply");
    expect(first?.quest.tasks.reply_1).toBe(true);
    const again = reportQuest("reply");
    expect(again).toBeNull();
  });

  it("全勤（listen+pick+reply+comment 全部完成）额外 +2 羁绊", () => {
    // 三个 listen 不同曲目完成 listen_3
    reportQuest("listen", "t01");
    reportQuest("listen", "t02");
    const r = reportQuest("listen", "t03");
    expect(r).not.toBeNull();
    reportQuest("pick");
    reportQuest("reply");
    const last = reportQuest("comment");
    // 最后一任务完成时触发全勤 +2
    expect(last?.reward).toBe(3); // comment + 全勤 2
  });
});