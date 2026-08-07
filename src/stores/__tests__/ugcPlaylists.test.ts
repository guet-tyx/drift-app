/**
 * UGC store 单测：jest.mock("react-native-mmkv") 以内存 Map 隔离原生模块。
 * 持久化验证通过「setJson 写入 → 读回 + sanitize 重初始化」还原 App 冷启动恢复路径。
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

import { TRACKS } from "@/data/tracks";

const mmkv = () => require("react-native-mmkv") as { __memoryMap: Map<string, string> };
const storage = require("@/lib/storage") as {
  getJson: <T>(key: string, fallback: T) => T;
  setJson: (key: string, value: unknown) => void;
};
const ugc = require("@/stores/ugcPlaylists") as {
  UGC_KEY: string;
  UGC_LIMITS: { nameMin: number; nameMax: number; descMax: number; minTracks: number; maxTracks: number; maxPlaylists: number };
  makeUgcPlaylist: (p: Record<string, unknown>) => {
    id: string;
    name: string;
    mood: string;
    scene: string;
    official: boolean;
    meta: Record<string, string>;
    creatorId: string;
    tags: string[];
    alt: string;
    trackIds: string[];
    createdAt: number;
  };
  sanitizeLoaded: (raw: unknown) => Array<Record<string, unknown>>;
  useUgcPlaylistsStore: {
    getState: () => {
      playlists: Array<{
        id: string;
        name: string;
        trackIds: string[];
        createdAt: number;
      }>;
      create: (input: {
        name: string;
        desc?: string;
        cover?: string;
        tags?: string[];
        trackIds: string[];
        creatorId?: string;
      }) => string;
      removeById: (id: string) => void;
    };
    setState: (partial: Partial<Record<string, unknown>>) => void;
  };
};

const s = () => ugc.useUgcPlaylistsStore.getState();

/** 模拟冷启动恢复：初始 state 即 sanitizeLoaded(getJson(UGC_KEY, [])) */
const initFromStorage = () => {
  const raw = storage.getJson(ugc.UGC_KEY, []) as unknown;
  ugc.useUgcPlaylistsStore.setState({ playlists: ugc.sanitizeLoaded(raw) });
};

beforeEach(() => {
  mmkv().__memoryMap.clear();
  ugc.useUgcPlaylistsStore.setState({ playlists: [] });
});

const validTracks = ["t01", "t02", "t03"];

describe("makeUgcPlaylist / sanitizeLoaded", () => {
  it("工厂补全默认值", () => {
    const p = ugc.makeUgcPlaylist({ name: "  我的海风 ", trackIds: validTracks });
    expect(p.id).toMatch(/^ugc-/);
    expect(p.name).toBe("我的海风");
    expect(p.alt).toBe("我的海风");
    expect(p.mood).toBe("治愈");
    expect(p.scene).toBe("日常");
    expect(p.official).toBe(false);
    expect(p.meta).toEqual({ plays: "0", dms: "0", time: "刚刚" });
    expect(p.creatorId).toBe("local-guest");
    expect(p.tags).toEqual([]);
    expect(p.trackIds).toEqual(validTracks);
  });

  it("sanitizeLoaded 过滤脏数据并按 createdAt 倒序", () => {
    const out = ugc.sanitizeLoaded([
      { id: "ugc-old", name: "旧", trackIds: validTracks, createdAt: 1000 },
      "垃圾",
      { noId: true },
      { id: "ugc-new", name: "新", trackIds: validTracks, createdAt: 2000 },
    ]);
    expect(out.map((p) => p.id)).toEqual(["ugc-new", "ugc-old"]);
    expect((out[0] as unknown as { official: boolean }).official).toBe(false);
  });
});

describe("create 校验链", () => {
  it("名称过短/过长", () => {
    expect(() => s().create({ name: "a", trackIds: validTracks })).toThrow("歌单名称需 2-20 字");
    expect(() => s().create({ name: "a".repeat(21), trackIds: validTracks })).toThrow(
      "歌单名称需 2-20 字",
    );
  });

  it("简介超长", () => {
    expect(() =>
      s().create({ name: "海风", desc: "长".repeat(101), trackIds: validTracks }),
    ).toThrow("歌单简介最多 100 字");
  });

  it("曲目数不足/超标", () => {
    expect(() => s().create({ name: "海风", trackIds: ["t01", "t02"] })).toThrow("至少选择 3 首歌");
    const tooMany = TRACKS.slice(0, 51).map((t) => t.id);
    expect(() => s().create({ name: "海风", trackIds: tooMany })).toThrow("最多选择 50 首歌");
  });

  it("重复曲目被拒", () => {
    expect(() => s().create({ name: "海风", trackIds: ["t01", "t01", "t02"] })).toThrow(
      "同一首歌不能重复",
    );
  });

  it("无效曲目 id 被拒", () => {
    expect(() => s().create({ name: "海风", trackIds: ["t01", "t02", "zzz"] })).toThrow(
      "包含无效曲目",
    );
  });

  it("超过 5 个上限被拒", () => {
    for (let i = 0; i < 5; i++) {
      s().create({ name: `歌单${i}`, trackIds: validTracks });
    }
    expect(s().playlists).toHaveLength(5);
    expect(() => s().create({ name: "第六", trackIds: validTracks })).toThrow("最多创建 5 个歌单");
    expect(s().playlists).toHaveLength(5);
  });
});

describe("create 成功语义", () => {
  it("头部插入、保留顺序、标签取前 2、返回 id", () => {
    const id = s().create({
      name: "我的海风",
      desc: " 描述 ",
      tags: ["后摇", "日系", "电子"],
      trackIds: ["t05", "t01", "t03"],
    });
    expect(id).toMatch(/^ugc-/);
    expect(s().playlists[0].id).toBe(id);
    expect(s().playlists[0].trackIds).toEqual(["t05", "t01", "t03"]);
    expect(s().playlists[0]).toMatchObject({ name: "我的海风", desc: "描述" });
    const tags = (s().playlists[0] as unknown as { tags: string[] }).tags;
    expect(tags).toEqual(["后摇", "日系"]);
  });

  it("重复创建时新歌单在前", () => {
    s().create({ name: "歌单A", trackIds: validTracks });
    s().create({ name: "歌单B", trackIds: ["t10", "t11", "t12"] });
    expect(s().playlists.map((p) => p.name)).toEqual(["歌单B", "歌单A"]);
  });
});

describe("removeById", () => {
  it("存在则删除并持久化，不存在静默", () => {
    s().create({ name: "歌单A", trackIds: validTracks });
    const idA = s().playlists[0].id;
    s().create({ name: "歌单B", trackIds: ["t10", "t11", "t12"] });
    const idB = s().playlists[0].id;

    s().removeById(idB);
    expect(s().playlists.map((p) => p.id)).toEqual([idA]);

    s().removeById("not-exist");
    expect(s().playlists).toHaveLength(1);
  });
});

describe("持久化（MMKV）", () => {
  it("create 写入 storage，读回 + sanitize 可恢复（对应冷启动路径）", () => {
    const id = s().create({ name: "海风专列", trackIds: ["t01", "t02", "t03"] });

    const stored = storage.getJson(ugc.UGC_KEY, []) as Array<{ id: string; name: string; trackIds: string[] }>;
    expect(stored).toHaveLength(1);
    expect(stored[0].id).toBe(id);

    // 重新初始化（模拟新实例：同一份存储数据 → 读 getJson → sanitize）
    initFromStorage();
    expect(s().playlists).toHaveLength(1);
    expect(s().playlists[0].id).toBe(id);
    expect(s().playlists[0].name).toBe("海风专列");
  });

  it("删除后 storage 同步", () => {
    const id = s().create({ name: "临时", trackIds: validTracks });
    s().removeById(id);
    const stored = storage.getJson(ugc.UGC_KEY, []) as unknown[];
    expect(stored).toHaveLength(0);
  });

  it("storage 中脏数据冷启动被清洗并按 createdAt 倒序", () => {
    storage.setJson(ugc.UGC_KEY, [
      { id: "ugc-old", name: "旧", trackIds: validTracks, createdAt: 1000 },
      { noId: true },
      { id: "ugc-new", name: "新", trackIds: validTracks, createdAt: 2000 },
    ]);
    initFromStorage();
    expect(s().playlists.map((p) => p.name)).toEqual(["新", "旧"]);
  });
});