/**
 * 每日任务纯函数单测：mock react-native-mmkv 与 @/lib/time（可控时钟，支持带参 Date 计算 yesterday）。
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

jest.mock("@/lib/time", () => {
  const state = { now: new Date("2026-08-07T10:00:00") };
  return {
    __setNow: (iso: string) => {
      state.now = new Date(iso);
    },
    __getNow: () => state.now.getTime(),
    localDate: (d?: Date) => {
      const t = d ?? state.now;
      const y = t.getFullYear();
      const m = String(t.getMonth() + 1).padStart(2, "0");
      const dd = String(t.getDate()).padStart(2, "0");
      return `${y}-${m}-${dd}`;
    },
  };
});

const mmkv = () => require("react-native-mmkv") as { __memoryMap: Map<string, string> };
const time = require("@/lib/time") as {
  __setNow: (iso: string) => void;
  __getNow: () => number;
  localDate: (d?: Date) => string;
};
const quests = require("@/lib/quests") as {
  reportQuest: (kind: string, trackId?: string) => {
    quest: import("@/types/social").QuestDailyData;
    reward: number;
    badgesToUnlock: string[];
    streak14Reward: boolean;
  } | null;
  readQuestPreview: () => import("@/types/social").QuestDailyData;
};

const setDay = (iso: string) => time.__setNow(iso);

beforeEach(() => {
  mmkv().__memoryMap.clear();
  setDay("2026-08-07T10:00:00");
  // quests 内部用 Date.now() 计算「昨天」，一并控制（每次实时读取当前 mock 时刻）
  jest.spyOn(Date, "now").mockImplementation(() => time.__getNow());
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("listen_3 任务（当日去重）", () => {
  it("3 首不同曲目完成，重复曲目不计", () => {
    expect(quests.reportQuest("listen", "t01")).toBeNull();
    expect(quests.reportQuest("listen", "t02")).toBeNull();
    // 重复 t01 不再计数
    expect(quests.reportQuest("listen", "t01")).toBeNull();
    const r = quests.reportQuest("listen", "t03");
    expect(r).not.toBeNull();
    expect(r!.quest.tasks.listen_3).toBe(true);
    expect(r!.reward).toBe(1);
    expect(r!.badgesToUnlock).toEqual([]);
    expect(r!.streak14Reward).toBe(false);
  });
});

describe("跨天重置与连续天数", () => {
  it("日期变化清空任务进度与去重集合；完成后按昨天续接连续天数", () => {
    quests.reportQuest("listen", "t01");
    quests.reportQuest("listen", "t02");
    quests.reportQuest("listen", "t03"); // 完成 listen_3，streak=1，lastActive=08-07
    setDay("2026-08-08T10:00:00");
    // 跨天后未完成任何任务：任务重置，但 lastActive/streak 保持
    const preview = quests.readQuestPreview();
    expect(preview.tasks.listen_3).toBe(false);
    expect(preview.listenTrackIds).toEqual([]);
    expect(preview.lastActiveDate).toBe("2026-08-07");
    expect(preview.streak).toBe(1);
    // 次日完成一次任务：连续天数续接 +1
    quests.reportQuest("comment");
    expect(quests.readQuestPreview().streak).toBe(2);
    expect(quests.readQuestPreview().lastActiveDate).toBe("2026-08-08");
  });

  it("间隔一天未完成则连续天数重置为 1", () => {
    quests.reportQuest("comment");
    setDay("2026-08-10T10:00:00"); // 跳过 08-09
    quests.reportQuest("comment");
    expect(quests.readQuestPreview().streak).toBe(1);
  });
});

describe("全勤与连续奖励", () => {
  it("全部完成额外 +2，连续 7 天解锁 streak-7，14 天一次性 +5", () => {
    // 第 1 天：完成全部 4 个任务 → reward = 4 + 2 = 6
    quests.reportQuest("listen", "t01");
    quests.reportQuest("listen", "t02");
    quests.reportQuest("listen", "t03");
    quests.reportQuest("pick");
    quests.reportQuest("reply");
    const r1 = quests.reportQuest("comment");
    // 本次（最后一次）新完成 1 项 + 全勤 +2
    expect(r1!.reward).toBe(3);
    expect(r1!.quest.earnedToday).toBe(6); // 累计 1+1+1+3
    expect(r1!.quest.tasks).toEqual({ listen_3: true, pick_1: true, reply_1: true, comment_1: true });
    expect(r1!.quest.streak).toBe(1);

    // 连续 7 天（第 1 天 08-07，随后每天完成 comment 保持活跃）→ streak-7
    let badges: string[] = [];
    for (let day = 8; day <= 13; day++) {
      setDay(`2026-08-${String(day).padStart(2, "0")}T10:00:00`);
      const r = quests.reportQuest("comment");
      expect(r).not.toBeNull();
      if (r!.badgesToUnlock.length > 0) badges = r!.badgesToUnlock;
    }
    expect(badges).toContain("streak-7");
    expect(quests.readQuestPreview().streak).toBe(7);

    // 第 14 天（继续到 08-20）：一次性 +5
    let streak14 = false;
    for (let day = 14; day <= 20; day++) {
      setDay(`2026-08-${String(day).padStart(2, "0")}T10:00:00`);
      const r = quests.reportQuest("comment");
      if (r?.streak14Reward) streak14 = true;
    }
    expect(streak14).toBe(true);
    expect(quests.readQuestPreview().streak).toBe(14);
  });
});