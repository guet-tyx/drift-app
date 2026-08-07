/**
 * 云端网络异常 → 自动降级本地分支（Phase C 修复项）：
 * mock core 返回「准备好但 RPC 抛网络错误」的 client，验证 withCloud 兜底到本地。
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

const mockDegrade = jest.fn();

jest.mock("@/lib/supabase/core", () => ({
  isSupabaseReady: () => true,
  // 匿名会话就绪但 RPC 调用抛网络异常
  resolveSupabaseClient: async () => ({
    rpc: async () => {
      throw new Error("Network request failed (dns)");
    },
  }),
  getSupabase: () => ({}),
  ensureAnonSession: async () => true,
  degradeCloud: () => mockDegrade(),
}));

import { localDate } from "@/lib/time";

const storage = require("@/lib/storage") as {
  getJson: <T>(key: string, fallback: T) => T;
  setJson: (key: string, value: unknown) => void;
};
const api = require("@/lib/api/bottles") as {
  readPool: () => Array<Record<string, unknown>>;
  launchBottle: (
    text: string,
    track: { t: string; tag: string; s: string; cover: string },
    style?: string,
    isPublic?: boolean,
  ) => Promise<{ ok: boolean; reason?: string; bottle?: Record<string, unknown> }>;
  getDailyLimits: () => Promise<{ date: string; launched: number; picked: number }>;
  fetchPublicBottles: () => Promise<Array<Record<string, unknown>>>;
  toggleBottleLike: (bottleId: string) => Promise<{ ok: boolean; liked: boolean }>;
};

const SNAP = { t: "信风", tag: "后摇", s: "后摇", cover: "/images/cover-anime-1.png" };

beforeEach(() => {
  require("react-native-mmkv").__memoryMap.clear();
  mockDegrade.mockClear();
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
});

describe("RPC 网络异常自动降级本地", () => {
  it("launchBottle 云端抛错 → 写入本地池 + 限额本地 + degradeCloud 标记", async () => {
    const r = await api.launchBottle("今晚的星海很安静，适合放一首后摇。", SNAP, "paper", true);
    expect(r.ok).toBe(true);
    // 走本地池（readPool 植入系统瓶 + 新瓶）
    const pool = api.readPool();
    expect(pool).toHaveLength(7);
    expect(pool[6]).toMatchObject({ authorId: "local-guest", isPublic: true });
    // 限额在本地生效
    const limits = await api.getDailyLimits();
    expect(limits).toEqual({ date: localDate(), launched: 1, picked: 0 });
    // 标记降级已调用
    expect(mockDegrade).toHaveBeenCalled();
  });

  it("fetchPublicBottles 抛错 → 返回本地公开瓶（系统瓶）", async () => {
    const list = await api.fetchPublicBottles();
    expect(list.length).toBeGreaterThan(0);
    expect(list[0]).toMatchObject({ isPublic: true, isSystem: true });
  });

  it("toggleBottleLike 抛错 → 本地池点赞", async () => {
    const res = await api.toggleBottleLike("sys-1");
    expect(res).toEqual({ ok: true, liked: true });
    const pool = api.readPool();
    const liked = (pool.find((b) => b.id === "sys-1") as { likedBy: string[] }).likedBy;
    expect(liked).toContain("晚风船客·TEST");
  });
});