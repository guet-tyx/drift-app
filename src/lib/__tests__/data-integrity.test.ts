import { TRACKS } from "@/data/tracks";
import { CHANNELS } from "@/data/channels";
import { PLAYLISTS } from "@/data/playlists";
import { HOST_LINES, hostLinesOf } from "@/data/host-lines";
import { GREETING_POOLS, greetingPoolOf } from "@/data/greetings";
import { IMAGE_MAP } from "@/lib/image-map";
import { createEmptyFmState, recommendBatch } from "@/lib/recommend/fmEngine";

describe("数据一致性门禁", () => {
  it("曲库：52 首、id 唯一、必填字段完整", () => {
    expect(TRACKS).toHaveLength(52);
    expect(new Set(TRACKS.map((t) => t.id)).size).toBe(TRACKS.length);
    for (const t of TRACKS) {
      expect(t.t).toBeTruthy();
      expect(t.src.length).toBeGreaterThan(0);
      expect(t.duration).toBeGreaterThan(0);
    }
  });

  it("频道：trackIds 全部存在且不重复", () => {
    const ids = new Set(TRACKS.map((t) => t.id));
    for (const ch of CHANNELS) {
      for (const id of ch.trackIds) expect(ids.has(id)).toBe(true);
      expect(new Set(ch.trackIds).size).toBe(ch.trackIds.length);
    }
  });

  it("歌单：trackIds 全部存在且不重复", () => {
    const ids = new Set(TRACKS.map((t) => t.id));
    for (const pl of PLAYLISTS) {
      for (const id of pl.trackIds) expect(ids.has(id)).toBe(true);
      expect(new Set(pl.trackIds).size).toBe(pl.trackIds.length);
    }
  });

  it("封面：曲目与歌单封面在 IMAGE_MAP 中均可映射", () => {
    for (const t of TRACKS) expect(IMAGE_MAP[t.cover]).toBeDefined();
    for (const pl of PLAYLISTS) expect(IMAGE_MAP[pl.cover]).toBeDefined();
  });

  it("FM：初始批 10 首不重复", () => {
    const { tracks } = recommendBatch(createEmptyFmState(), TRACKS, 10);
    expect(tracks).toHaveLength(10);
    expect(new Set(tracks.map((t) => t.id)).size).toBe(10);
  });

  it("主持人台词库：4 位主持人、三类池均非空，频道互斥", () => {
    expect(HOST_LINES).toHaveLength(4);
    for (const h of HOST_LINES) {
      expect(h.lines.enter.length).toBeGreaterThan(0);
      expect(h.lines.per3.length).toBeGreaterThan(0);
      expect(h.lines.idle.length).toBeGreaterThan(0);
      // 每个主持人都对应一个真实频道且私人 FM 无台词
      expect(h.channelId).not.toBe("ch-fm");
    }
    expect(new Set(HOST_LINES.map((h) => h.channelId)).size).toBe(4);
    expect(hostLinesOf("ch-fm")).toBeUndefined();
  });

  it("开场白库：4 角色、default 池 ≥3 句、时段/频道/久别重逢池齐备", () => {
    expect(GREETING_POOLS).toHaveLength(4);
    for (const p of GREETING_POOLS) {
      expect(p.default.length).toBeGreaterThanOrEqual(3);
      expect(p.night.length + p.morning.length + p.day.length + p.evening.length).toBeGreaterThan(0);
      expect(p.returning.length).toBeGreaterThan(0);
    }
    expect(greetingPoolOf("unknown")).toBeUndefined();
  });
});