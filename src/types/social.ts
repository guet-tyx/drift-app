/**
 * 身份与成长体系数据模型（对齐网站 types/social.ts，App 本地模式；不含 Supabase 相关类型）
 */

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

/** 行为统计（徽章判定与羁绊数据源；漂流瓶相关字段 App 暂为 0，保持锁定） */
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