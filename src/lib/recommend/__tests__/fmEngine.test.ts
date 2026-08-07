import { TRACKS } from "@/data/tracks";
import { createEmptyFmState, recommendBatch, recommendNext } from "../fmEngine";

describe("recommendBatch", () => {
  it("空状态首批得到 10 首且批内不重复", () => {
    const { tracks, next } = recommendBatch(createEmptyFmState(), TRACKS, 10);
    expect(tracks).toHaveLength(10);
    expect(new Set(tracks.map((t) => t.id)).size).toBe(10);
    expect(new Set(next.recommendedIds).size).toBe(10);
    expect(next.recentIds).toHaveLength(10);
  });

  it("已推荐集合增量累计，可连续出批不重复", () => {
    const first = recommendBatch(createEmptyFmState(), TRACKS, 10);
    const second = recommendBatch(first.next, TRACKS, 10);
    const all = [...first.tracks, ...second.tracks];
    expect(new Set(all.map((t) => t.id)).size).toBe(20);
  });

  it("全部推荐过后返回空批次（一轮耗尽语义）", () => {
    const exhausted = {
      ...createEmptyFmState(),
      recommendedIds: TRACKS.map((t) => t.id),
    };
    const { tracks } = recommendBatch(exhausted, TRACKS, 10);
    expect(tracks).toHaveLength(0);
  });

  it("清空 recommendedIds 后可重新洗出整批（store 重置逻辑的回归保护）", () => {
    const exhausted = {
      ...createEmptyFmState(),
      recommendedIds: TRACKS.map((t) => t.id),
    };
    expect(recommendBatch(exhausted, TRACKS, 10).tracks).toHaveLength(0);
    const reset = recommendBatch({ ...exhausted, recommendedIds: [] }, TRACKS, 10);
    expect(reset.tracks).toHaveLength(10);
    expect(new Set(reset.tracks.map((t) => t.id)).size).toBe(10);
  });

  it("曲库为空时优雅返回空", () => {
    expect(recommendBatch(createEmptyFmState(), [], 10).tracks).toHaveLength(0);
  });
});

describe("recommendNext", () => {
  it("顺序推荐可无重复覆盖全部曲库", () => {
    let state = createEmptyFmState();
    const seen = new Set<string>();
    for (let i = 0; i < TRACKS.length; i++) {
      const { track, next } = recommendNext(state, TRACKS);
      expect(track).not.toBeNull();
      expect(seen.has(track!.id)).toBe(false);
      seen.add(track!.id);
      state = next;
    }
    expect(seen.size).toBe(TRACKS.length);
  });
});