/**
 * 恢复口令往返单测：mock react-native-mmkv（隔离存储）。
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

const mmkv = () => require("react-native-mmkv") as { __memoryMap: Map<string, string> };
const recovery = require("@/lib/recovery") as {
  buildRecoveryPayload: () => string;
  claimRecovery: (payload: string) => { ok: boolean; reason?: string };
};
const listen = require("@/stores/listen") as {
  useListenStore: {
    getState: () => {
      trackCounts: Record<string, number>;
      listenByDay: Record<string, number>;
      streak: number;
      maxListenStreak: number;
      noteListen: (id: string) => void;
    };
    setState: (partial: Record<string, unknown>) => void;
  };
};
const sailor = require("@/lib/sailor") as {
  writeSailor: (s: Record<string, unknown>) => void;
  readSailor: () => Record<string, unknown> | null;
};

beforeEach(() => {
  mmkv().__memoryMap.clear();
  listen.useListenStore.setState({ trackCounts: {}, listenByDay: {}, streak: 0, maxListenStreak: 0 });
});

describe("恢复口令往返", () => {
  it("build → claim 恢复 sailor/收听统计/任务", () => {
    // 造一份身份与收听数据
    sailor.writeSailor({
      id: "local-guest",
      anonMark: "晚风船客·A7F3",
      bottleStyle: "crane",
      nickname: null,
      bondValue: 5,
      level: 3,
      badges: ["listen-3"],
      createdAt: 123456,
    });
    listen.useListenStore.setState({
      trackCounts: { t01: 3, t05: 2 },
      listenByDay: { "2026-08-07": 5 },
      streak: 2,
      maxListenStreak: 4,
    });

    const payload = recovery.buildRecoveryPayload();
    expect(typeof payload).toBe("string");
    expect(payload.length).toBeGreaterThan(50);

    // 模拟换机：清空
    mmkv().__memoryMap.clear();
    listen.useListenStore.setState({ trackCounts: {}, listenByDay: {}, streak: 0, maxListenStreak: 0 });

    const r = recovery.claimRecovery(payload);
    expect(r.ok).toBe(true);

    const s = sailor.readSailor() as Record<string, unknown>;
    expect(s.anonMark).toBe("晚风船客·A7F3");
    expect(s.bottleStyle).toBe("crane");
    expect(s.bondValue).toBe(5);

    const ls = listen.useListenStore.getState();
    expect(ls.trackCounts).toEqual({ t01: 3, t05: 2 });
    expect(ls.listenByDay).toEqual({ "2026-08-07": 5 });
    expect(ls.maxListenStreak).toBe(4);
  });

  it("无效口令返回 ok:false", () => {
    expect(recovery.claimRecovery("not-a-payload").ok).toBe(false);
    expect(recovery.claimRecovery(encodeURIComponent(JSON.stringify({ v: 1 }))).ok).toBe(false);
  });
});