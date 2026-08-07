import { PLAYLISTS } from "@/data/playlists";
import type { Playlist, TrackMood, TrackScene } from "@/types/music";

/**
 * 歌单广场筛选/排序/同风格推荐（对齐网站 PlaylistSquare / PlaylistRecommend 内联逻辑，
 * App 按纯函数层纪律抽出，无 React 依赖，可单测）。
 */

/** 排序方式 */
export type SortKey = "recommend" | "plays" | "newest";

/** 排序选项文案 */
export const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: "recommend", label: "推荐排序" },
  { key: "plays", label: "最多播放" },
  { key: "newest", label: "最新发布" },
];

/** 筛选维度「未选」哨兵（与网站一致，用字符串而非 null） */
export const ALL = "全部";

/** 风格选项：由歌单数据驱动（去重 + 字典序） */
export const TAG_OPTIONS: string[] = Array.from(
  new Set(PLAYLISTS.flatMap((p) => p.tags)),
).sort();

/** 场景/情绪选项：types/music.ts 合法枚举全集（网站同款写死，非数据驱动） */
export const SCENE_OPTIONS: TrackScene[] = [
  "深夜",
  "学习",
  "通勤",
  "雨天",
  "冥想",
  "运动",
  "日常",
];
export const MOOD_OPTIONS: TrackMood[] = ["治愈", "燃", "伤感", "平静", "空灵", "温暖"];

/** 筛选 + 排序状态 */
export interface FilterState {
  tag: string;
  scene: string;
  mood: string;
  sort: SortKey;
}

/** 「推荐」角标判定 */
export function isRecommended(p: Playlist): boolean {
  return p.ribbon?.label === "推荐";
}

/** 任意筛选维度非「全部」即视为激活（决定推荐区/空态语义） */
export function isFilterActive({ tag, scene, mood }: Pick<FilterState, "tag" | "scene" | "mood">): boolean {
  return tag !== ALL || scene !== ALL || mood !== ALL;
}

/** 把展示文案 "128.4万" 解析为数值（排序用；解析失败返回 0） */
export function playsToNumber(text: string): number {
  const m = text.match(/^([\d.]+)万$/);
  if (m) return Math.round(parseFloat(m[1]) * 10000);
  const n = Number(text.replace(/[^\d.]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

/** 按 sortKey 排序（不改变原数组） */
function sortPlaylists(list: Playlist[], sort: SortKey): Playlist[] {
  const copy = [...list];
  switch (sort) {
    case "plays":
      return copy.sort((a, b) => playsToNumber(b.meta.plays) - playsToNumber(a.meta.plays));
    case "newest":
      return copy;
    default:
      return copy.sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
  }
}

/**
 * AND 筛选 → 排序 → 「推荐」角标置顶。
 * 「最新发布」不重排（数据源按发布时间倒序维护）。
 */
export function filterAndSort(
  list: Playlist[],
  { tag, scene, mood, sort }: FilterState,
): Playlist[] {
  const matched = list.filter(
    (p) =>
      (tag === ALL || p.tags.includes(tag)) &&
      (scene === ALL || p.scene === scene) &&
      (mood === ALL || p.mood === mood),
  );
  const sorted = sortPlaylists(matched, sort);
  return [
    ...sorted.filter(isRecommended),
    ...sorted.filter((p) => !isRecommended(p)),
  ];
}

/**
 * 同风格推荐（详情页底部）：排除自身，sharedTags×2 + 同 scene+1 + 同 mood+1，
 * 同分按 order（??99）升序，取前 4；currentId 无效时按 order 排序取 4。
 */
export function recommendOthers(currentId: string): Playlist[] {
  const current = PLAYLISTS.find((p) => p.id === currentId);
  const others = PLAYLISTS.filter((p) => p.id !== currentId);
  const scored = others.map((p) => {
    let score = 0;
    if (current) {
      const sharedTags = p.tags.filter((t) => current.tags.includes(t)).length;
      score += sharedTags * 2;
      if (p.scene === current.scene) score += 1;
      if (p.mood === current.mood) score += 1;
    }
    return { p, score };
  });
  return scored
    .sort((a, b) => b.score - a.score || (a.p.order ?? 99) - (b.p.order ?? 99))
    .slice(0, 4)
    .map((x) => x.p);
}