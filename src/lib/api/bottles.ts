import { isSafeText } from "./moderation";
import { withCloud } from "@/lib/api/cloud";
import { GUEST_ID, readSailor } from "@/lib/sailor";
import { getJson, setJson } from "@/lib/storage";
import { localDate } from "@/lib/time";
import { pickRandom } from "@/lib/random";
import type {
  Bottle,
  DailyLimits,
  LaunchResult,
  PickResult,
  Reply,
  ReplyResult,
  TrackSnapshot,
} from "@/types/social";

/**
 * 纸船漂流查询层（Phase C，移植网站 src/lib/api/bottles.ts 去 localStorage）：
 * 统一接口，withCloud 分支
 * - 云端模式：调用 Supabase RPC（launch_bottle / pick_bottle / reply_bottle / fetch_inbox …）
 * - 本地模拟：MMKV 模拟池（冷启动预热瓶 + 限额 + 回信），全流程离线可玩
 * 网络异常自动降级本地分支（见 api/cloud.ts）；行为契约（限额/防重复拾取/
 * 回信可见性）与网站 ARCHITECTURE.md §5 一致。
 */

/** 系统预热瓶署名 id（区别于本地游客 GUEST_ID） */
const SYSTEM_ID = "system";

/** 瓶身文案长度下限（字） */
const BOTTLE_TEXT_MIN = 10;
/** 瓶身文案长度上限（字） */
const BOTTLE_TEXT_MAX = 200;
/** 投瓶上限（每日 1 个） */
const LAUNCH_LIMIT = 1;
/** 本地拾瓶上限（每日 3 个） */
const PICK_LIMIT = 3;
/** 漂流瓶池存储上限（本地模拟；保留最近 N 艘，防 MMKV 无限增长） */
const BOTTLE_POOL_MAX = 300;
/** 回信存储上限 */
const REPLIES_MAX = 200;
/** 举报记录存储上限 */
const REPORTS_MAX = 200;

/** MMKV 键（drift_* 命名，对应网站 localStorage drift-* 键） */
const K = {
  pool: "drift_bottles_pool",
  replies: "drift_bottle_replies",
  limits: "drift_bottle_limits",
  reports: "drift_bottle_reports",
} as const;

/** 系统预热瓶（冷启动内容投放，署名「星海信使」；与网站 supabase/seed.sql 文案一致） */
const SYSTEM_BOTTLES: Omit<
  Bottle,
  "id" | "createdAt" | "pickedBy" | "repliedAt" | "readAt" | "status" | "isPublic" | "likedBy"
>[] = [
  {
    authorId: SYSTEM_ID,
    text: "今晚的风很适合漂流。耳机里放一首没听过的歌，把心事交给星海。",
    track: { t: "信风", tag: "后摇", s: "一支你没听过的乐队 · 后摇", cover: "/images/cover-anime-1.png" },
    bottleStyle: "paper",
    anonMark: "星海信使·SEED",
    isSystem: true,
  },
  {
    authorId: SYSTEM_ID,
    text: "第 1001 个失眠的夜晚。歌单翻到底，还是回到了第一首。有人和我一样吗。",
    track: { t: "凌晨三点半的港", tag: "爵士嘻哈", s: "爵士嘻哈 · 失眠人士精选", cover: "/images/cover-anime-2.png" },
    bottleStyle: "paper",
    anonMark: "星海信使·SEED",
    isSystem: true,
  },
  {
    authorId: SYSTEM_ID,
    text: "刚下夜班。这座城市睡了一半，醒着一半。我把耳机调大声了一点。",
    track: { t: "晚风告别式", tag: "环境电子", s: "环境电子 · 深夜电台", cover: "/images/cover-anime-4.png" },
    bottleStyle: "paper",
    anonMark: "星海信使·SEED",
    isSystem: true,
  },
  {
    authorId: SYSTEM_ID,
    text: "和朋友走散了。约好在这里放一艘纸船，她说看到就会明白。",
    track: { t: "雨季漂流记", tag: "氛围", s: "氛围 · 下雨天限定", cover: "/images/cover-anime-3.png" },
    bottleStyle: "paper",
    anonMark: "星海信使·SEED",
    isSystem: true,
  },
  {
    authorId: SYSTEM_ID,
    text: "把暗恋藏进一首歌里。如果三年后还记得，我就回来捡这艘船。",
    track: { t: "信风", tag: "后摇", s: "一支你没听过的乐队 · 后摇", cover: "/images/cover-anime-1.png" },
    bottleStyle: "paper",
    anonMark: "星海信使·SEED",
    isSystem: true,
  },
  {
    authorId: SYSTEM_ID,
    text: "考试周第四天。凌晨三点，窗外有鸟在叫。今晚的歌很轻，刚好盖过焦虑。",
    track: { t: "凌晨三点半的港", tag: "爵士嘻哈", s: "爵士嘻哈 · 失眠人士精选", cover: "/images/cover-anime-2.png" },
    bottleStyle: "paper",
    anonMark: "星海信使·SEED",
    isSystem: true,
  },
];

/* ---------- 本地模拟存储 ---------- */

function genId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `b-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/** 旧数据兜底补齐（旧池无 isPublic/likedBy 字段） */
function sanitizeBottle(b: Bottle): Bottle {
  return { ...b, isPublic: b.isPublic === true, likedBy: Array.isArray(b.likedBy) ? b.likedBy : [] };
}

export function readPool(): Bottle[] {
  const pool = getJson<Bottle[]>(K.pool, []);
  if (pool.length > 0) return pool.map(sanitizeBottle);
  // 首次：植入系统预热瓶（默认公开进广场，广场初始即有内容）
  const now = Date.now();
  const seeded: Bottle[] = SYSTEM_BOTTLES.map((b, i) => ({
    ...b,
    id: `sys-${i + 1}`,
    status: "drifting",
    pickedBy: null,
    repliedAt: null,
    readAt: null,
    isPublic: true,
    likedBy: [],
    createdAt: now - i * 60_000, // 错峰投递时间
  }));
  setJson(K.pool, seeded);
  return seeded;
}

function writePool(pool: Bottle[]) {
  // 存储上限：保留最近 N 艘（最旧系统预热瓶可被裁剪）
  setJson(K.pool, pool.length > BOTTLE_POOL_MAX ? pool.slice(-BOTTLE_POOL_MAX) : pool);
}

function readLimits(): DailyLimits {
  const today = localDate();
  const l = getJson<DailyLimits>(K.limits, { date: today, launched: 0, picked: 0 });
  return l.date === today ? l : { date: today, launched: 0, picked: 0 };
}

function writeLimits(l: DailyLimits) {
  setJson(K.limits, l);
}

function readReplies(): Reply[] {
  return getJson<Reply[]>(K.replies, []);
}

/** 当前身份（匿名代号/昵称）；无身份时兜底「匿名船客」（正常启动后恒有） */
function currentMark(): { anonMark: string; nickname: string | null } {
  const sailor = readSailor();
  return { anonMark: sailor?.anonMark ?? "匿名船客", nickname: sailor?.nickname ?? null };
}

/** 今日限额快照（UI 提示「今日可投 1 / 可拾 3」；云端模式由服务端 RPC 权威统计） */
export async function getDailyLimits(): Promise<DailyLimits> {
  return withCloud(
    async (sb) => {
      const { data } = await sb.rpc("get_daily_limits");
      const r = (data ?? {}) as Record<string, unknown>;
      return {
        date: localDate(),
        launched: typeof r.launched === "number" ? r.launched : 0,
        picked: typeof r.picked === "number" ? r.picked : 0,
      };
    },
    () => readLimits(),
  );
}

/* ---------- 公开接口 ---------- */

/** 投瓶：限每日 1 个；内容 10-200 字 + 绑定当前播放歌曲快照；style 为瓶面样式；isPublic 决定是否进入漂流广场（默认匿名仅入随机拾取池）；topic/watchedBy 为网站 P1/P3 预留参数（本轮 UI 不传） */
export async function launchBottle(
  text: string,
  track: TrackSnapshot,
  style?: string,
  isPublic = false,
  topic?: string,
  watchedBy?: string,
): Promise<LaunchResult> {
  const trimmed = text.trim();
  if (trimmed.length < BOTTLE_TEXT_MIN) return { ok: false, reason: "too-short" };
  if (trimmed.length > BOTTLE_TEXT_MAX) return { ok: false, reason: "too-long" };
  if (!isSafeText(trimmed).ok) return { ok: false, reason: "bad-word" };

  return withCloud(
    async (sb) => {
      const { data, error } = await sb.rpc("launch_bottle", {
        p_text: trimmed,
        p_track: track,
        p_style: style ?? "paper",
        p_is_public: isPublic,
        p_topic: topic ?? null,
        p_nickname: currentMark().nickname,
      });
      if (error || !data) {
        return { ok: false, reason: reasonOf(error, "offline") } as LaunchResult;
      }
      return { ok: true, bottle: mapBottleRow(data) };
    },
    async () => {
      const limits = readLimits();
      if (limits.launched >= LAUNCH_LIMIT) return { ok: false, reason: "limit" };
      // 写真实匿名代号（排行榜/点赞按 anonMark 聚合的前提）
      const mark = currentMark();
      const bottle: Bottle = {
        id: genId(),
        authorId: GUEST_ID,
        text: trimmed,
        track,
        bottleStyle: style ?? "paper",
        anonMark: mark.anonMark,
        nickname: mark.nickname,
        status: "drifting",
        pickedBy: null,
        isSystem: false,
        createdAt: Date.now(),
        repliedAt: null,
        readAt: null,
        isPublic,
        likedBy: [],
        topic: isPublic ? topic : undefined,
        watchedBy: isPublic && watchedBy ? watchedBy : undefined,
      };
      const pool = readPool();
      pool.push(bottle);
      writePool(pool);
      writeLimits({ ...limits, launched: limits.launched + 1 });
      return { ok: true, bottle };
    },
  );
}

/** 拾瓶：限每日 3 个；随机漂向的瓶子，原子 claim 防重复拾取（云端由服务端 FOR UPDATE SKIP LOCKED 保证） */
export async function pickBottle(): Promise<PickResult> {
  return withCloud(
    async (sb) => {
      const { data, error } = await sb.rpc("pick_bottle");
      if (error) return { ok: false, reason: reasonOf(error, "offline") } as PickResult;
      if (!data) return { ok: false, reason: "empty" };
      return { ok: true, bottle: mapBottleRow(data) };
    },
    async () => {
      const limits = readLimits();
      if (limits.picked >= PICK_LIMIT) return { ok: false, reason: "limit" };
      const pool = readPool();
      const candidates = pool.filter((b) => b.status === "drifting" && b.authorId !== GUEST_ID);
      if (candidates.length === 0) return { ok: false, reason: "empty" };
      const picked = pickRandom(candidates) ?? candidates[0];
      picked.status = "picked";
      picked.pickedBy = GUEST_ID;
      writePool(pool);
      writeLimits({ ...limits, picked: limits.picked + 1 });
      return { ok: true, bottle: picked };
    },
  );
}

/** 回信：仅拾瓶人可回；沿原航线靠岸，仅原投瓶人可见 */
export async function replyBottle(bottleId: string, text: string): Promise<ReplyResult> {
  const trimmed = text.trim();
  if (trimmed.length < BOTTLE_TEXT_MIN) return { ok: false, reason: "too-short" };
  if (trimmed.length > BOTTLE_TEXT_MAX) return { ok: false, reason: "too-long" };
  if (!isSafeText(trimmed).ok) return { ok: false, reason: "bad-word" };

  return withCloud(
    async (sb) => {
      const { data, error } = await sb.rpc("reply_bottle", { p_bottle_id: bottleId, p_text: trimmed });
      if (error) return { ok: false, reason: reasonOf(error, "offline") } as ReplyResult;
      // 远程回信默认靠岸（repliedAt 服务端写；本地模型仅需展示用 reply）
      return { ok: true, reply: mapReplyRow(data) };
    },
    async () => {
      const pool = readPool();
      const bottle = pool.find((b) => b.id === bottleId);
      if (!bottle || bottle.pickedBy !== GUEST_ID) return { ok: false, reason: "forbidden" };
      if (bottle.repliedAt !== null) return { ok: false, reason: "limit" };
      // 回信写真实匿名代号（周报/回信积分按 anonMark 归属的前提）
      const reply: Reply = {
        id: genId(),
        bottleId,
        anonMark: currentMark().anonMark,
        text: trimmed,
        createdAt: Date.now(),
      };
      const replies = readReplies();
      replies.push(reply);
      // 存储上限：保留最近 N 封回信
      setJson(K.replies, replies.length > REPLIES_MAX ? replies.slice(-REPLIES_MAX) : replies);
      bottle.status = "replied";
      bottle.repliedAt = Date.now();
      writePool(pool);
      return { ok: true, reply };
    },
  );
}

/** 收件箱（星海来讯）：本人发起且已有回信的瓶子 + 回信列表 */
export async function fetchInbox(): Promise<{ bottle: Bottle; replies: Reply[] }[]> {
  return withCloud(
    async (sb) => {
      const { data, error } = await sb.rpc("fetch_inbox");
      if (error || !data) return [];
      return (data as { bottle: unknown; replies: unknown[] }[]).map((row) => ({
        bottle: mapBottleRow(row.bottle),
        replies: (row.replies as unknown[]).map(mapReplyRow),
      }));
    },
    () => {
      const pool = readPool();
      const replies = readReplies();
      return pool
        .filter((b) => b.authorId === GUEST_ID && b.repliedAt !== null)
        .map((bottle) => ({
          bottle,
          replies: replies.filter((r) => r.bottleId === bottle.id),
        }));
    },
  );
}

/** 星海来讯已读 */
export async function markInboxRead(bottleId: string): Promise<void> {
  return withCloud(
    async (sb) => {
      await sb.rpc("mark_inbox_read", { p_bottle_id: bottleId });
    },
    () => {
      const pool = readPool();
      const bottle = pool.find((b) => b.id === bottleId);
      if (bottle) {
        bottle.readAt = Date.now();
        writePool(pool);
      }
    },
  );
}

/* ---------- 漂流广场 ---------- */

/** 漂流广场公开瓶子流（热门/最新排序由 UI 层处理） */
export async function fetchPublicBottles(): Promise<Bottle[]> {
  return withCloud(
    async (sb) => {
      const { data } = await sb.rpc("fetch_drift_feed", { p_sort: "latest" });
      return Array.isArray(data) ? data.map(mapBottleRow) : [];
    },
    () => readPool().filter((b) => b.isPublic),
  );
}

/** 本地回信计数（bottleId → 回信数；热门排序因子；云端模式回落空表由 SQL 排序兜底） */
export function countRepliesMap(): Record<string, number> {
  const replies = getJson<Reply[]>(K.replies, []);
  const map: Record<string, number> = {};
  for (const r of replies) {
    if (r.bottleId) map[r.bottleId] = (map[r.bottleId] ?? 0) + 1;
  }
  return map;
}

/** 我投过的瓶子（本地按 authorId 过滤，云端走 RPC） */
export async function fetchMyBottles(): Promise<Bottle[]> {
  return withCloud(
    async (sb) => {
      const { data } = await sb.rpc("get_my_bottles");
      return Array.isArray(data) ? data.map(mapBottleRow) : [];
    },
    () => readPool().filter((b) => b.authorId === GUEST_ID),
  );
}

/** 点赞/取消点赞：按当前用户 anonMark 去重，同一人对同一瓶一票 */
export async function toggleBottleLike(
  bottleId: string,
): Promise<{ ok: boolean; liked: boolean }> {
  return withCloud(
    async (sb) => {
      const { data, error } = await sb.rpc("toggle_like", { p_bottle_id: bottleId });
      const r = (data ?? {}) as { liked?: boolean };
      if (error) return { ok: false, liked: false };
      return { ok: true, liked: r.liked === true };
    },
    () => {
      const mark = currentMark().anonMark;
      const pool = readPool();
      const bottle = pool.find((b) => b.id === bottleId);
      if (!bottle) return { ok: false, liked: false };
      const has = bottle.likedBy.includes(mark);
      bottle.likedBy = has
        ? bottle.likedBy.filter((m) => m !== mark)
        : [...bottle.likedBy, mark];
      writePool(pool);
      return { ok: true, liked: !has };
    },
  );
}

/** 举报（治理入口）：支持瓶子 / 回信 / 船客三类目标；远端 RPC 为权威记录 */
export async function reportBottle(
  targetId: string,
  reason: string,
  targetType: "bottle" | "reply" | "sailor" = "bottle",
): Promise<boolean> {
  return withCloud(
    async (sb) => {
      // 船客以匿名代号标识（reports.target_id 为 uuid 列，走专用 RPC + target_mark 列）
      const { error } =
        targetType === "sailor"
          ? await sb.rpc("report_sailor", { p_mark: targetId, p_reason: reason })
          : await sb.rpc("report_content", {
              p_target_type: targetType,
              p_target_id: targetId,
              p_reason: reason,
            });
      return !error;
    },
    () => {
      const reports = getJson<
        { id: string; targetType: string; targetId: string; reason: string; at: number }[]
      >(K.reports, []);
      reports.push({ id: genId(), targetType, targetId, reason, at: Date.now() });
      // 存储上限：保留最近 N 条举报记录
      setJson(K.reports, reports.length > REPORTS_MAX ? reports.slice(-REPORTS_MAX) : reports);
      return true;
    },
  );
}

/* ---------- 行映射 / 错误映射 ---------- */

/** RPC 业务错误 message → 业务 reason（服务端 raise 文案见 001/002 迁移） */
type FailReason =
  | "limit"
  | "bad-word"
  | "too-short"
  | "too-long"
  | "forbidden"
  | "empty"
  | "offline";

function reasonOf(error: { message?: string } | null, fallback: FailReason): FailReason {
  const m = error?.message ?? "";
  if (m.includes("limit reached")) return "limit";
  if (m.includes("bad word")) return "bad-word";
  if (m.includes("forbidden")) return "forbidden";
  if (m.includes("already replied")) return "limit";
  if (m.includes("text length")) return "too-short";
  return fallback;
}

/** Supabase 回信行（snake_case）→ 本地模型（camelCase） */
function mapReplyRow(row: unknown): Reply {
  const r = (row ?? {}) as Record<string, unknown>;
  const parseTs = (v: unknown): number | null =>
    typeof v === "string" ? Date.parse(v) : null;
  return {
    id: typeof r.id === "string" ? r.id : "",
    bottleId: typeof r.bottle_id === "string" ? r.bottle_id : "",
    anonMark: typeof r.anon_mark === "string" ? r.anon_mark : "匿名船客",
    text: typeof r.text === "string" ? r.text : "",
    createdAt: parseTs(r.created_at) ?? Date.now(),
  };
}

/** Supabase 行（snake_case）→ 本地模型（camelCase）；RPC 返回类型宽，逐字段安全转换 */
export function mapBottleRow(row: unknown): Bottle {
  const r = (row ?? {}) as Record<string, unknown>;
  const track = (r.track_snapshot ?? {}) as TrackSnapshot;
  const parseTs = (v: unknown): number | null =>
    typeof v === "string" ? Date.parse(v) : null;
  return {
    id: typeof r.id === "string" ? r.id : "",
    authorId: typeof r.author_id === "string" ? r.author_id : "",
    text: typeof r.text === "string" ? r.text : "",
    track: {
      t: typeof track.t === "string" ? track.t : "",
      tag: typeof track.tag === "string" ? track.tag : "",
      s: typeof track.s === "string" ? track.s : "",
      cover: typeof track.cover === "string" ? track.cover : "",
    },
    bottleStyle: typeof r.bottle_style === "string" ? r.bottle_style : "paper",
    anonMark: typeof r.anon_mark === "string" ? r.anon_mark : "匿名船客",
    nickname: typeof r.nickname === "string" ? r.nickname : null,
    status: (r.status as Bottle["status"]) ?? "drifting",
    pickedBy: typeof r.picked_by === "string" ? r.picked_by : null,
    isSystem: r.is_system === true,
    isPublic: r.is_public === true,
    likedBy: Array.isArray(r.likes) ? (r.likes as unknown[]).filter((x): x is string => typeof x === "string") : [],
    createdAt: parseTs(r.created_at) ?? Date.now(),
    repliedAt: parseTs(r.replied_at),
    readAt: parseTs(r.read_at),
  };
}