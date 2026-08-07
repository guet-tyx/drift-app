/**
 * 今日热榜单测（本地分支）：mock mmkv 内存池 + supabase core null → 走池内点赞聚合。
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

jest.mock("@/lib/supabase/core", () => ({
  isSupabaseReady: () => false,
  resolveSupabaseClient: async () => null,
  getSupabase: () => null,
  ensureAnonSession: async () => false,
  degradeCloud: () => undefined,
}));

const storage = require("@/lib/storage") as {
  setJson: (key: string, value: unknown) => void;
};
const lb = require("@/lib/api/leaderboard") as {
  fetchHotToday: () => Promise<
    { rank: number; bottle: { id: string; anonMark: string; likedBy: string[]; createdAt: number } }[]
  >;
};

const SNAP = { t: "信风", tag: "后摇", s: "后摇", cover: "/images/cover-anime-1.png" };

function bottle(id: string, likes: string[], createdAt: number, isPublic = true) {
  return {
    id,
    authorId: "u" + id,
    text: `第 ${id} 艘船`,
    track: SNAP,
    bottleStyle: "paper",
    anonMark: `船客·${id}`,
    nickname: null,
    status: "drifting",
    pickedBy: null,
    isSystem: false,
    isPublic,
    likedBy: likes,
    createdAt,
    repliedAt: null,
    readAt: null,
  };
}

beforeEach(() => {
  require("react-native-mmkv").__memoryMap.clear();
});

describe("fetchHotToday 本地聚合", () => {
  it("仅公开瓶、按点赞降序、Top10、排除占位符", async () => {
    const now = Date.now();
    storage.setJson("drift_bottles_pool", [
      bottle("a", ["a", "b", "c"], now - 1000), // 3 赞
      bottle("b", ["x", "y"], now - 2000), // 2 赞
      bottle("c", ["m", "n", "o", "p"], now - 3000), // 4 赞 → 第一
      bottle("d", ["u", "v"], now - 25 * 3_600_000), // 2 赞但 25h 前 → 排除
      bottle("e", [], now - 5000, false), // 非公开 → 排除
    ]);
    const list = await lb.fetchHotToday();
    expect(list.map((e) => e.bottle.id)).toEqual(["c", "a", "b"]);
    expect(list[0].rank).toBe(1);
    // likes 数量 = likedBy.length
    expect(list[0].bottle.likedBy).toHaveLength(4);
  });

  it("同赞先达到者在前（createdAt 升序）", async () => {
    const now = Date.now();
    storage.setJson("drift_bottles_pool", [
      bottle("old", ["a"], now - 2_000_000),
      bottle("new", ["a"], now - 1_000_000),
    ]);
    const list = await lb.fetchHotToday();
    expect(list[0].bottle.id).toBe("old");
  });

  it("空池 → 空榜", async () => {
    const list = await lb.fetchHotToday();
    expect(list).toEqual([]);
  });
});