import { withCloud } from "@/lib/api/cloud";
import { getJson } from "@/lib/storage";
import type { Bottle, TrackSnapshot } from "@/types/social";

/**
 * 漂流排行榜查询层（Phase C，移植网站 src/lib/api/leaderboard.ts 精简）：
 * 仅「今日热榜」（24h 公开瓶按点赞 Top10）；星海周榜/金句集本轮不做。
 * 云端模式走 fetch_leaderboard RPC；本地模式按池内点赞数聚合。
 */

export interface HotTodayEntry {
  rank: number;
  bottle: Bottle;
  likes: number;
}

const TOP_N = 10;
const HOUR = 3_600_000;
/** 旧版本地数据占位符（聚合层过滤，防脏数据上榜） */
const PLACEHOLDER_MARKS = new Set(["你的纸船", "回信的船客"]);

/** 今日热榜：24 小时内公开瓶按点赞降序（同赞先达到者在前），Top10 */
export async function fetchHotToday(): Promise<HotTodayEntry[]> {
  return withCloud(
    async (sb) => {
      const { data } = await sb.rpc("fetch_leaderboard", { p_kind: "hot_today" });
      return Array.isArray(data)
        ? data.map((r, i) => ({ rank: i + 1, bottle: mapLbBottle(r), likes: likeCount(r) }))
        : [];
    },
    () => {
      const pool = getJson<Bottle[]>("drift_bottles_pool", []);
      const cutoff = Date.now() - 24 * HOUR;
      const list = pool
        .filter((b) => b.isPublic && b.createdAt >= cutoff && !PLACEHOLDER_MARKS.has(b.anonMark))
        .map((b) => ({ bottle: b, likes: b.likedBy.length }))
        .sort((a, b) => b.likes - a.likes || a.bottle.createdAt - b.bottle.createdAt)
        .slice(0, TOP_N);
      return list.map((e, i) => ({ rank: i + 1, ...e }));
    },
  );
}

function likeCount(r: unknown): number {
  const likes = (r as Record<string, unknown>)?.likes;
  return Array.isArray(likes) ? likes.length : 0;
}

/** leaderboard RPC 返回的扁平行 → Bottle（缺失字段兜底） */
function mapLbBottle(row: unknown): Bottle {
  const r = (row ?? {}) as Record<string, unknown>;
  const track = (r.track ?? {}) as TrackSnapshot;
  return {
    id: typeof r.id === "string" ? r.id : "",
    authorId: "",
    text: typeof r.text === "string" ? r.text : "",
    track: {
      t: typeof track.t === "string" ? track.t : "",
      tag: typeof track.tag === "string" ? track.tag : "",
      s: typeof track.s === "string" ? track.s : "",
      cover: typeof track.cover === "string" ? track.cover : "",
    },
    bottleStyle: "paper",
    anonMark: typeof r.anon_mark === "string" ? r.anon_mark : "匿名船客",
    nickname: null,
    status: "drifting",
    pickedBy: null,
    isSystem: false,
    isPublic: true,
    likedBy: Array.isArray(r.likes)
      ? (r.likes as unknown[]).filter((x): x is string => typeof x === "string")
      : [],
    createdAt: typeof r.created_at === "string" ? Date.parse(r.created_at) : Date.now(),
    repliedAt: null,
    readAt: null,
  };
}
