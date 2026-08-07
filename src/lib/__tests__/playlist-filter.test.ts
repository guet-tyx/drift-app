import { PLAYLISTS } from "@/data/playlists";
import {
  ALL,
  filterAndSort,
  isRecommended,
  playsToNumber,
  recommendOthers,
  type FilterState,
} from "@/lib/playlist-filter";
import {
  formatDuration,
  formatMinutes,
  playlistTotalDuration,
  playlistTrackCount,
} from "@/lib/music-utils";

const ALL_STATE: FilterState = { tag: ALL, scene: ALL, mood: ALL, sort: "recommend" };

describe("playsToNumber", () => {
  it("解析「X万」文案", () => {
    expect(playsToNumber("128.4万")).toBe(1284000);
    expect(playsToNumber("3.2万")).toBe(32000);
    expect(playsToNumber("21.5万")).toBe(215000);
  });

  it("纯数字 / 异常值", () => {
    expect(playsToNumber("9876")).toBe(9876);
    expect(playsToNumber("abc")).toBe(0);
    expect(playsToNumber("")).toBe(0);
  });
});

describe("filterAndSort：AND 筛选", () => {
  it("全「全部」+ 推荐排序：返回全部 6 张，推荐角标置顶", () => {
    const out = filterAndSort(PLAYLISTS, ALL_STATE);
    expect(out).toHaveLength(6);
    expect(out[0].ribbon?.label).toBe("推荐");
    expect(out[0].id).toBe("pl-night-postrock");
  });

  it("单维度 tag 筛选", () => {
    const out = filterAndSort(PLAYLISTS, { ...ALL_STATE, tag: "日系" });
    expect(out.length).toBeGreaterThan(0);
    expect(out.every((p) => p.tags.includes("日系"))).toBe(true);
  });

  it("多维组合（tag+scene+mood）AND 语义", () => {
    const out = filterAndSort(PLAYLISTS, {
      ...ALL_STATE,
      tag: "钢琴",
      scene: "雨天",
      mood: "伤感",
    });
    // 雨の日 · 钢琴物语
    expect(out.map((p) => p.id)).toEqual(["pl-rain-piano"]);
  });

  it("零命中返回空数组", () => {
    const out = filterAndSort(PLAYLISTS, { ...ALL_STATE, tag: "不存在" });
    expect(out).toHaveLength(0);
  });

  it("筛选结果同样执行推荐置顶", () => {
    const out = filterAndSort(PLAYLISTS, { ...ALL_STATE, tag: "日系" });
    const recced = out.filter(isRecommended);
    expect(recced).toHaveLength(0); // 日系歌单无「推荐」角标
    expect(out[0].id).toBe("pl-jp-breeze"); // order=2 靠前
  });
});

describe("filterAndSort：排序", () => {
  it("最多播放：按 playsToNumber 降序", () => {
    const out = filterAndSort(PLAYLISTS, { ...ALL_STATE, sort: "plays" });
    const nums = out.map((p) => playsToNumber(p.meta.plays));
    for (let i = 1; i < nums.length; i++) expect(nums[i - 1]).toBeGreaterThanOrEqual(nums[i]);
    // 128.4万 最大，且带「推荐」置顶
    expect(out[0].id).toBe("pl-night-postrock");
  });

  it("最新发布：保持数据源顺序", () => {
    const out = filterAndSort(PLAYLISTS, { ...ALL_STATE, sort: "newest" });
    expect(out.map((p) => p.id)).toEqual(PLAYLISTS.map((p) => p.id));
  });

  it("推荐排序：其余按 order 升序", () => {
    const out = filterAndSort(
      PLAYLISTS.filter((p) => p.id !== "pl-night-postrock"),
      ALL_STATE,
    );
    expect(out[0].order).toBe(2);
    expect(out[out.length - 1].order).toBe(6);
  });
});

describe("recommendOthers", () => {
  it("取 4 张且不含自身", () => {
    const out = recommendOthers("pl-night-postrock");
    expect(out).toHaveLength(4);
    expect(out.every((p) => p.id !== "pl-night-postrock")).toBe(true);
  });

  it("同风格评分：动漫 OST ↔ 日系 breeze（共享 tag + 同 mood）最高分第一", () => {
    const out = recommendOthers("pl-anime-ost");
    expect(out[0].id).toBe("pl-jp-breeze");
  });

  it("零匹配时按 order 兜底取前 4", () => {
    const out = recommendOthers("pl-night-postrock");
    expect(out.map((p) => p.order)).toEqual([2, 3, 4, 5]);
  });

  it("无效 id 仍按 order 返回 4 张", () => {
    const out = recommendOthers("whatever");
    expect(out).toHaveLength(4);
  });
});

describe("music-utils 移植函数", () => {
  const night = PLAYLISTS[0]; // pl-night-postrock（10 首）
  it("playlistTrackCount / playlistTotalDuration", () => {
    expect(playlistTrackCount(night)).toBe(10);
    expect(playlistTotalDuration(night)).toBeGreaterThan(0);
  });
  it("formatDuration 补零 / formatMinutes 四舍五入", () => {
    expect(formatDuration(332)).toBe("5:32");
    expect(formatDuration(65)).toBe("1:05");
    expect(formatMinutes(2600)).toBe("约 43 分钟");
    expect(formatDuration(-1)).toBe("0:00");
    expect(formatMinutes(0)).toBe("0 分钟");
  });
  it("isRecommended 只认「推荐」角标", () => {
    expect(isRecommended(PLAYLISTS[0])).toBe(true);
    expect(PLAYLISTS.filter(isRecommended)).toHaveLength(1);
  });
});