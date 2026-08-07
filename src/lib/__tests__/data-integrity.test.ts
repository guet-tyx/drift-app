import { TRACKS } from "@/data/tracks";
import { CHANNELS } from "@/data/channels";
import { PLAYLISTS } from "@/data/playlists";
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
});