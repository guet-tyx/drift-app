/**
 * 收听计数底座单测：mock react-native-mmkv（内存 Map）与 @/lib/time.localDate（可控日期）。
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

jest.mock("@/lib/time", () => ({
  localDate: jest.fn(() => "2026-08-07"),
}));

const mmkv = () => require("react-native-mmkv") as { __memoryMap: Map<string, string> };
const time = require("@/lib/time") as { localDate: jest.Mock };
const storage = require("@/lib/storage") as {
  getJson: <T>(key: string, fallback: T) => T;
};
const listen = require("@/stores/listen") as {
  useListenStore: {
    getState: () => {
      trackCounts: Record<string, number>;
      listenByDay: Record<string, number>;
      streak: number;
      maxListenStreak: number;
      noteListen: (id: string) => void;
      resetStreak: () => void;
      resetAll: () => void;
    };
    setState: (partial: {
      trackCounts?: Record<string, number>;
      listenByDay?: Record<string, number>;
      streak?: number;
      maxListenStreak?: number;
    }) => void;
  };
};

const s = () => listen.useListenStore.getState();

beforeEach(() => {
  mmkv().__memoryMap.clear();
  time.localDate.mockReturnValue("2026-08-07");
  listen.useListenStore.setState({
    trackCounts: {},
    listenByDay: {},
    streak: 0,
    maxListenStreak: 0,
  });
});

describe("noteListen 三计数", () => {
  it("同一曲目累加、不同曲目分开，按日分桶 + streak 递增", () => {
    s().noteListen("t01");
    s().noteListen("t01");
    s().noteListen("t02");
    expect(s().trackCounts).toEqual({ t01: 2, t02: 1 });
    expect(s().listenByDay["2026-08-07"]).toBe(3);
    expect(s().streak).toBe(3);
    expect(Object.keys(s().listenByDay)).toHaveLength(1);
  });
});

describe("跨日开新桶", () => {
  it("下一天 noteListen 落到新日期桶，streak 延续", () => {
    s().noteListen("t01");
    s().noteListen("t02");
    // 跨日
    time.localDate.mockReturnValue("2026-08-08");
    s().noteListen("t01");
    expect(s().listenByDay["2026-08-07"]).toBe(2);
    expect(s().listenByDay["2026-08-08"]).toBe(1);
    expect(s().trackCounts.t01).toBe(2);
    expect(s().streak).toBe(3);
  });
});

describe("resetStreak", () => {
  it("暂停清零连续计数，不触碰曲目/按日统计", () => {
    s().noteListen("t01");
    s().noteListen("t02");
    s().resetStreak();
    expect(s().streak).toBe(0);
    expect(s().trackCounts.t01).toBe(1);
    expect(s().listenByDay["2026-08-07"]).toBe(2);
  });
});

describe("resetAll（设置页危险区）", () => {
  it("清零全部统计并持久化覆盖（含 maxListenStreak）", () => {
    s().noteListen("t01");
    s().noteListen("t01");
    s().noteListen("t02");
    expect(s().maxListenStreak).toBe(3);

    s().resetAll();
    expect(s().trackCounts).toEqual({});
    expect(s().listenByDay).toEqual({});
    expect(s().streak).toBe(0);
    expect(s().maxListenStreak).toBe(0);

    // 持久化同步清零（订阅写回）
    const stored = storage.getJson<{
      trackCounts: Record<string, number>;
      listenByDay: Record<string, number>;
      streak: number;
      maxListenStreak: number;
    }>("drift_listen_stats", {
      trackCounts: {},
      listenByDay: {},
      streak: 0,
      maxListenStreak: 0,
    });
    expect(stored.trackCounts).toEqual({});
    expect(stored.listenByDay).toEqual({});
    expect(stored.maxListenStreak).toBe(0);
  });
});

describe("持久化（MMKV）", () => {
  it("写入 drift_listen_stats，读回可恢复", () => {
    s().noteListen("t01");
    s().noteListen("t02");
    s().resetStreak();

    const stored = storage.getJson<{
      trackCounts: Record<string, number>;
      listenByDay: Record<string, number>;
      streak: number;
      maxListenStreak: number;
    }>("drift_listen_stats", {
      trackCounts: {},
      listenByDay: {},
      streak: 0,
      maxListenStreak: 0,
    });
    expect(stored).toEqual({
      trackCounts: { t01: 1, t02: 1 },
      listenByDay: { "2026-08-07": 2 },
      streak: 0,
      maxListenStreak: 2, // 连续到 2 后 reset
    });

    // 模拟冷启动恢复：把读回的统计灌回 state
    listen.useListenStore.setState(stored);
    expect(s().trackCounts).toEqual({ t01: 1, t02: 1 });
    expect(s().listenByDay).toEqual({ "2026-08-07": 2 });
    expect(s().streak).toBe(0);
  });
});