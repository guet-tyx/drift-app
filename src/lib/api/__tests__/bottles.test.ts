/**
 * 漂流瓶 API 单测（本地分支）：mock react-native-mmkv 内存 Map + mock supabase core
 * 返回 null → 全部走本地模拟池路径（云端 RPC 分支不依赖网络，不做单测）。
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

jest.mock("@/lib/time", () => ({
  localDate: jest.fn(() => "2026-08-07"),
}));

import { localDate } from "@/lib/time";

const mmkv = () => require("react-native-mmkv") as { __memoryMap: Map<string, string> };
const storage = require("@/lib/storage") as {
  getJson: <T>(key: string, fallback: T) => T;
  setJson: (key: string, value: unknown) => void;
};
const api = require("@/lib/api/bottles") as {
  readPool: () => Array<Record<string, unknown>>;
  getDailyLimits: () => Promise<{ date: string; launched: number; picked: number }>;
  launchBottle: (
    text: string,
    track: { t: string; tag: string; s: string; cover: string },
    style?: string,
    isPublic?: boolean,
  ) => Promise<{ ok: boolean; reason?: string; bottle?: Record<string, unknown> }>;
  pickBottle: () => Promise<{ ok: boolean; reason?: string; bottle?: Record<string, unknown> }>;
  replyBottle: (
    bottleId: string,
    text: string,
  ) => Promise<{ ok: boolean; reason?: string; reply?: Record<string, unknown> }>;
  fetchInbox: () => Promise<{ bottle: Record<string, unknown>; replies: unknown[] }[]>;
  markInboxRead: (bottleId: string) => Promise<void>;
  fetchPublicBottles: () => Promise<Array<Record<string, unknown>>>;
  fetchMyBottles: () => Promise<Array<Record<string, unknown>>>;
  toggleBottleLike: (bottleId: string) => Promise<{ ok: boolean; liked: boolean }>;
  reportBottle: (targetId: string, reason: string, targetType?: string) => Promise<boolean>;
  mapBottleRow: (row: unknown) => Record<string, unknown>;
};

const SNAP = { t: "信风", tag: "后摇", s: "一支你没听过的乐队 · 后摇", cover: "/images/cover-anime-1.png" };

/** 预置一个本地游客（匿名代号「晚风船客·TEST」） */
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
  mmkv().__memoryMap.clear();
});

describe("readPool 冷启动种子", () => {
  it("首次读取植入 6 艘系统预热瓶并持久化", () => {
    const pool = api.readPool();
    expect(pool).toHaveLength(6);
    expect(pool[0]).toMatchObject({
      id: "sys-1",
      authorId: "system",
      anonMark: "星海信使·SEED",
      isSystem: true,
      isPublic: true,
      status: "drifting",
    });
    // 已持久化：二次读取不重新种子
    const again = api.readPool();
    expect(again).toHaveLength(6);
  });
});

describe("launchBottle 校验链", () => {
  it("过短 / 过长 / 敏感词", async () => {
    seedSailor();
    const short = await api.launchBottle("太短", SNAP);
    expect(short).toEqual({ ok: false, reason: "too-short" });
    const long = await api.launchBottle("长".repeat(201), SNAP);
    expect(long).toEqual({ ok: false, reason: "too-long" });
    const bad = await api.launchBottle("这是一段包含傻逼的文案", SNAP);
    expect(bad).toEqual({ ok: false, reason: "bad-word" });
  });

  it("成功投瓶：写真实匿名代号 + 入池 + 今日限额 +1", async () => {
    seedSailor();
    const r = await api.launchBottle("今晚的星海很安静，适合放一首后摇。", SNAP, "paper", true);
    expect(r.ok).toBe(true);
    const bottle = r.bottle as Record<string, unknown>;
    expect(bottle).toMatchObject({
      authorId: "local-guest",
      anonMark: "晚风船客·TEST",
      isPublic: true,
      status: "drifting",
      likedBy: [],
    });
    expect(bottle.track).toEqual(SNAP);
    const limits = await api.getDailyLimits();
    expect(limits.launched).toBe(1);
    expect(api.readPool()).toHaveLength(7);
  });

  it("每日 1 瓶：再投返回 limit；跨天可再投", async () => {
    seedSailor();
    await api.launchBottle("第一艘船，飘向深夜的星海。", SNAP, undefined, false);
    const second = await api.launchBottle("第二艘船，应该会被拦住吧。", SNAP, undefined, false);
    expect(second).toEqual({ ok: false, reason: "limit" });

    (localDate as jest.Mock).mockReturnValue("2026-08-08");
    const nextDay = await api.launchBottle("新的一天，新的航线。", SNAP, undefined, false);
    expect(nextDay.ok).toBe(true);
  });
});

describe("pickBottle 拾瓶", () => {
  it("拾起漂向的船：status=picked、pickedBy=本人、限额 +1", async () => {
    seedSailor();
    api.readPool(); // 种子 6 艘系统瓶
    const r = await api.pickBottle();
    expect(r.ok).toBe(true);
    const bottle = r.bottle as Record<string, unknown>;
    expect(bottle.status).toBe("picked");
    expect(bottle.pickedBy).toBe("local-guest");
    const limits = await api.getDailyLimits();
    expect(limits.picked).toBe(1);
  });

  it("每日 3 次上限", async () => {
    seedSailor();
    api.readPool();
    for (let i = 0; i < 3; i++) {
      const r = await api.pickBottle();
      expect(r.ok).toBe(true);
    }
    const fourth = await api.pickBottle();
    expect(fourth).toEqual({ ok: false, reason: "limit" });
  });

  it("池中只剩自己的瓶 → empty", async () => {
    seedSailor();
    // 直接构造只有自己瓶子的池
    storage.setJson("drift_bottles_pool", [
      { id: "b1", authorId: "local-guest", text: "自己的瓶子", track: SNAP, bottleStyle: "paper", anonMark: "晚风船客·TEST", nickname: null, status: "drifting", pickedBy: null, isSystem: false, isPublic: false, likedBy: [], createdAt: Date.now(), repliedAt: null, readAt: null },
    ]);
    const r = await api.pickBottle();
    expect(r).toEqual({ ok: false, reason: "empty" });
  });
});

describe("replyBottle 回信", () => {
  it("校验：过短 / 敏感词", async () => {
    seedSailor();
    const short = await api.replyBottle("sys-1", "太短");
    expect(short).toEqual({ ok: false, reason: "too-short" });
    const bad = await api.replyBottle("sys-1", "这是一段包含傻逼的回信");
    expect(bad).toEqual({ ok: false, reason: "bad-word" });
  });

  it("未拾起的瓶子 → forbidden", async () => {
    seedSailor();
    api.readPool();
    const r = await api.replyBottle("sys-1", "这艘船还没有被我拾起，不能回信。");
    expect(r).toEqual({ ok: false, reason: "forbidden" });
  });

  it("拾起后回信成功：status=replied，重复回信 → limit", async () => {
    seedSailor();
    api.readPool();
    const picked = await api.pickBottle();
    const bottle = picked.bottle as { id: string };
    const r = await api.replyBottle(bottle.id, "收到你的心事，愿你今晚好梦。");
    expect(r.ok).toBe(true);
    const again = await api.replyBottle(bottle.id, "再回一次试试看能不能成功。");
    expect(again).toEqual({ ok: false, reason: "limit" });
    // 池内已标记回信
    const inPool = api.readPool().find((b) => b.id === bottle.id) as Record<string, unknown>;
    expect(inPool.status).toBe("replied");
    expect(typeof inPool.repliedAt).toBe("number");
  });
});

describe("fetchInbox / markInboxRead", () => {
  it("返回本人已回信的瓶子 + 回信列表；markRead 置已读", async () => {
    seedSailor();
    storage.setJson("drift_bottles_pool", [
      { id: "mine-1", authorId: "local-guest", text: "我的瓶子，收到回信", track: SNAP, bottleStyle: "paper", anonMark: "晚风船客·TEST", nickname: null, status: "replied", pickedBy: "other", isSystem: false, isPublic: false, likedBy: [], createdAt: 1000, repliedAt: 2000, readAt: null },
      { id: "mine-2", authorId: "local-guest", text: "还没回信", track: SNAP, bottleStyle: "paper", anonMark: "晚风船客·TEST", nickname: null, status: "drifting", pickedBy: null, isSystem: false, isPublic: false, likedBy: [], createdAt: 1000, repliedAt: null, readAt: null },
    ]);
    storage.setJson("drift_bottle_replies", [
      { id: "r1", bottleId: "mine-1", anonMark: "拾贝者·BEEF", text: "收到你的心事，愿你今晚好梦。", createdAt: 2001 },
    ]);

    const inbox = await api.fetchInbox();
    expect(inbox).toHaveLength(1);
    expect(inbox[0].bottle.id).toBe("mine-1");
    expect(inbox[0].replies).toHaveLength(1);

    await api.markInboxRead("mine-1");
    const after = await api.fetchInbox();
    expect(after[0].bottle.readAt).not.toBeNull();
  });
});

describe("toggleBottleLike 点赞去重", () => {
  it("按 anonMark 一票：点 → liked，再点 → 取消", async () => {
    seedSailor();
    api.readPool();
    const bottleId = "sys-1";
    const first = await api.toggleBottleLike(bottleId);
    expect(first).toEqual({ ok: true, liked: true });
    const pool = api.readPool();
    expect((pool.find((b) => b.id === bottleId) as { likedBy: string[] }).likedBy).toEqual([
      "晚风船客·TEST",
    ]);
    const second = await api.toggleBottleLike(bottleId);
    expect(second).toEqual({ ok: true, liked: false });
    const pool2 = api.readPool();
    expect((pool2.find((b) => b.id === bottleId) as { likedBy: string[] }).likedBy).toEqual([]);
  });

  it("不存在的瓶 → ok false", async () => {
    const r = await api.toggleBottleLike("not-exist");
    expect(r).toEqual({ ok: false, liked: false });
  });
});

describe("reportBottle 举报", () => {
  it("本地记录写入 drift_bottle_reports", async () => {
    const ok = await api.reportBottle("sys-1", "广告推销", "bottle");
    expect(ok).toBe(true);
    const reports = storage.getJson<unknown[]>("drift_bottle_reports", []);
    expect(reports).toHaveLength(1);
    expect(reports[0]).toMatchObject({ targetId: "sys-1", reason: "广告推销" });
  });
});

describe("mapBottleRow 字段映射", () => {
  it("snake_case 行 → camelCase 模型", () => {
    const row = {
      id: "u1",
      author_id: "u1",
      text: "云端的一艘船",
      track_snapshot: { t: "夜航", tag: "氛围", s: "氛围电台", cover: "/images/cover-anime-3.png" },
      bottle_style: "crane",
      anon_mark: "云端船客·CAFE",
      nickname: "夜航人",
      status: "picked",
      picked_by: "u2",
      is_system: false,
      is_public: true,
      likes: ["A", "B"],
      created_at: "2026-08-07T12:00:00+08:00",
      replied_at: null,
      read_at: null,
    };
    const b = api.mapBottleRow(row);
    expect(b).toMatchObject({
      id: "u1",
      authorId: "u1",
      bottleStyle: "crane",
      anonMark: "云端船客·CAFE",
      nickname: "夜航人",
      isPublic: true,
      likedBy: ["A", "B"],
      pickedBy: "u2",
      repliedAt: null,
    });
    expect(b.track).toEqual({ t: "夜航", tag: "氛围", s: "氛围电台", cover: "/images/cover-anime-3.png" });
    expect(typeof b.createdAt).toBe("number");
  });
});
