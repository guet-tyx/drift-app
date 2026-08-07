/**
 * 身份与成长体系数据模型（对齐网站 types/social.ts，App 本地模式）
 * Phase C 起含漂流瓶/回信/每日限额等社区模型（漂流的 Bottle 字段与网站
 * Supabase bottles 表 snake_case 行结构在查询层转换，见 lib/api/bottles.ts）。
 */

/** 漂流瓶状态机：漂流 → 被拾 → 已回信 / 沉没 */
type BottleStatus = "drifting" | "picked" | "replied" | "sunk";

/** 曲目快照：投瓶时冻结歌曲信息，防曲库变更后展示失真 */
export interface TrackSnapshot {
  /** 曲目 id（Phase C 起写入，用于收瓶播放跳转；旧数据/远程数据可能缺失） */
  id?: string;
  /** 曲名 */
  t: string;
  /** 流派标签 */
  tag: string;
  /** 电台站次/艺术家行 */
  s: string;
  /** 封面图片路径 */
  cover: string;
}

/** 漂流瓶（本地模拟池或 Supabase bottles 表行） */
export interface Bottle {
  id: string;
  /** 投瓶人（本地模拟 GUEST_ID / 系统 "system" / 远程写作者 uid） */
  authorId: string;
  /** 瓶内文字 10-200 字 */
  text: string;
  /** 绑定的歌曲快照 */
  track: TrackSnapshot;
  /** 纸船样式（paper/crane/star/moon） */
  bottleStyle: string;
  /** 匿名代号（「纸船·A7F3」风格） */
  anonMark: string;
  /** 投瓶人自定义昵称（优先展示，旧瓶/未设置兜底 anonMark） */
  nickname?: string | null;
  status: BottleStatus;
  /** 拾取人 id，未拾取为 null */
  pickedBy: string | null;
  /** 冷启动预热瓶（系统投放，署名「星海信使」） */
  isSystem: boolean;
  /** 是否公开漂流（进入漂流广场；默认匿名仅随机拾取可见） */
  isPublic: boolean;
  /** 点赞者匿名代号集合（按 anonMark 去重，点赞数 = 集合长度） */
  likedBy: string[];
  /** 创建时间戳（本地 ms；远程为 timestamptz 解析所得） */
  createdAt: number;
  /** 已回信时间，未回信为 null */
  repliedAt: number | null;
  /** 投瓶人已读（星海来讯），未读为 null */
  readAt: number | null;
  /** 话题标签（公开漂流可选；本轮 App 不实现筛选 UI，仅随数据保留） */
  topic?: string;
  /** 角色关注（勾选「让角色看看」时写本地瓶池；Supabase RPC 未扩展，真实模式忽略） */
  watchedBy?: string;
}

/** 回信（对应 Supabase replies 表行） */
export interface Reply {
  id: string;
  bottleId: string;
  /** 回信人匿名代号 */
  anonMark: string;
  /** 回信文字 10-200 字 */
  text: string;
  createdAt: number;
}

/** 每日限额（本地模拟按客户端日期；真实模式以服务端 Asia/Shanghai 为准） */
export interface DailyLimits {
  /** 本地日期 YYYY-MM-DD */
  date: string;
  /** 今日已投瓶数（上限 1） */
  launched: number;
  /** 今日已拾瓶数（上限 3） */
  picked: number;
}

/** 投瓶结果 */
export type LaunchResult =
  | { ok: true; bottle: Bottle }
  | { ok: false; reason: "limit" | "bad-word" | "too-short" | "too-long" | "offline" };

/** 拾瓶结果 */
export type PickResult =
  | { ok: true; bottle: Bottle }
  | { ok: false; reason: "limit" | "empty" | "offline" };

/** 回信结果 */
export type ReplyResult =
  | { ok: true; reply: Reply }
  | { ok: false; reason: "limit" | "bad-word" | "too-short" | "too-long" | "forbidden" | "offline" };

/** 漂流广场条目（瓶子 + 当前用户交互态 + 派生计数） */
export interface DriftPost {
  bottle: Bottle;
  /** 当前用户是否已点赞 */
  liked: boolean;
  /** 去重后的点赞数 */
  likeCount: number;
  /** 回信数（热门排序因子） */
  replyCount: number;
}

/** 星尘船员证（V1.2 激活昵称/羁绊/等级/皮肤/徽章） */
export interface Sailor {
  /** 本地游客 id */
  id: string;
  /** 匿名代号（零注册自动生成，如「晚风船客·A7F3」） */
  anonMark: string;
  /** 当前纸船皮肤 id（paper/crane/star/moon） */
  bottleStyle: string;
  /** 自定义昵称（1-12 字；未设置为 null） */
  nickname: string | null;
  /** 羁绊值（行为累积） */
  bondValue: number;
  /** 星尘等级（由羁绊值推导） */
  level: number;
  /** 已解锁徽章 id 集合 */
  badges: string[];
  createdAt: number;
}

/** 行为统计（徽章判定与羁绊数据源；漂流瓶相关字段 Phase C 起随瓶行为累计） */
export interface SailorStats {
  launched: number;
  picked: number;
  replied: number;
  listenStreak: number;
  maxListenStreak: number;
}

/** 每日漂流任务数据（F-05） */
export interface QuestDailyData {
  /** 当前日期 YYYY-MM-DD */
  date: string;
  /** 4 个任务完成状态 */
  tasks: {
    listen_3: boolean;
    pick_1: boolean;
    reply_1: boolean;
    comment_1: boolean;
  };
  /** 连续完成天数 */
  streak: number;
  /** 最后一次有任务完成的日期 */
  lastActiveDate: string;
  /** 当日去重的已听曲目（listen_3 判定源） */
  listenTrackIds: string[];
  /** 今日已获得的任务羁绊数 */
  earnedToday: number;
  /** 已发放的连续奖励标记（14 天羁绊 +5 一次性） */
  streak14Rewarded: boolean;
}

export type QuestTaskId = keyof QuestDailyData["tasks"];