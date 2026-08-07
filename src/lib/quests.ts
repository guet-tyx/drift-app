import { getJson, setJson } from "@/lib/storage";
import { localDate } from "@/lib/time";
import type { QuestDailyData, QuestTaskId } from "@/types/social";

/** 每日漂流任务（F-05）：本地计步，键 drift_quest_daily，跨天自动重置 */
export type QuestKind = "listen" | "pick" | "reply" | "comment";

export interface QuestTaskDef {
  id: QuestTaskId;
  label: string;
  icon: string;
  desc: string;
}

export const QUEST_TASKS: QuestTaskDef[] = [
  { id: "listen_3", label: "听歌 3 首", icon: "🎵", desc: "当日累计播放 3 首不同歌曲" },
  { id: "pick_1", label: "拾 1 艘船", icon: "🏺", desc: "当日拾瓶 ≥ 1 次" },
  { id: "reply_1", label: "回 1 封信", icon: "✉️", desc: "当日回信 ≥ 1 次" },
  { id: "comment_1", label: "发 1 条感想", icon: "💬", desc: "在歌曲留言墙发布感想 ≥ 1 次" },
];

/** 全勤额外羁绊奖励 */
export const ALL_COMPLETE_BONUS = 2;
/** 14 天连续一次性羁绊奖励 */
export const STREAK_14_BONUS = 5;

export interface QuestRewardResult {
  quest: QuestDailyData;
  /** 本次获得羁绊点数（新完成任务数 + 全勤 +2） */
  reward: number;
  /** 本次解锁的连续奖励徽章（streak-7 / streak-30） */
  badgesToUnlock: string[];
  /** 本次是否触发 14 天连续羁绊 +5（一次性） */
  streak14Reward: boolean;
}

const QUEST_KEY = "drift_quest_daily";
const DAY_MS = 24 * 60 * 60 * 1000;

function defaultQuest(): QuestDailyData {
  return {
    date: localDate(),
    tasks: { listen_3: false, pick_1: false, reply_1: false, comment_1: false },
    streak: 0,
    lastActiveDate: "",
    listenTrackIds: [],
    earnedToday: 0,
    streak14Rewarded: false,
  };
}

/** 读取并处理跨天重置：日期变化时清空任务进度；连续天数与 lastActiveDate 保留 */
function syncQuest(): QuestDailyData {
  const q = getJson<QuestDailyData | null>(QUEST_KEY, null);
  const today = localDate();
  if (!q) return defaultQuest();
  if (q.date === today) return q;
  const reset = defaultQuest();
  reset.streak = q.streak;
  reset.lastActiveDate = q.lastActiveDate;
  setJson(QUEST_KEY, reset);
  return reset;
}

/** 面板预览（读后写回，触发跨天重置） */
export function readQuestPreview(): QuestDailyData {
  const q = syncQuest();
  setJson(QUEST_KEY, q);
  return q;
}

/** 上报行为并推进任务：返回本次奖励结果；无新完成时返回 null */
export function reportQuest(
  kind: QuestKind,
  trackId?: string,
): QuestRewardResult | null {
  const q = syncQuest();
  const prevTasks = { ...q.tasks };
  const tasks = { ...q.tasks };
  let changed = false;

  if (kind === "listen") {
    // listen_3：当日去重曲目集合 ≥ 3 首
    if (trackId && !q.listenTrackIds.includes(trackId)) {
      q.listenTrackIds = [...q.listenTrackIds, trackId];
    }
    if (q.listenTrackIds.length >= 3 && !tasks.listen_3) {
      tasks.listen_3 = true;
      changed = true;
    }
  } else if (kind === "pick") {
    if (!tasks.pick_1) {
      tasks.pick_1 = true;
      changed = true;
    }
  } else if (kind === "reply") {
    if (!tasks.reply_1) {
      tasks.reply_1 = true;
      changed = true;
    }
  } else if (kind === "comment") {
    if (!tasks.comment_1) {
      tasks.comment_1 = true;
      changed = true;
    }
  }

  if (!changed) {
    if (kind === "listen" && trackId) setJson(QUEST_KEY, q);
    return null;
  }

  const taskIds = Object.keys(tasks) as QuestTaskId[];
  const newlyCompleted = taskIds.filter((id) => tasks[id] && !prevTasks[id]);
  let reward = newlyCompleted.length;

  const allDone = taskIds.every((id) => tasks[id]);
  const wasAll = taskIds.every((id) => prevTasks[id]);
  if (allDone && !wasAll) reward += ALL_COMPLETE_BONUS;

  const today = localDate();
  if (q.lastActiveDate !== today) {
    const yesterday = localDate(new Date(Date.now() - DAY_MS));
    q.streak = q.lastActiveDate === yesterday ? q.streak + 1 : 1;
    q.lastActiveDate = today;
  }

  q.tasks = tasks;
  q.earnedToday += reward;
  setJson(QUEST_KEY, q);

  const badgesToUnlock: string[] = [];
  if (q.streak >= 7) badgesToUnlock.push("streak-7");
  if (q.streak >= 30) badgesToUnlock.push("streak-30");
  let streak14Reward = false;
  if (q.streak >= 14 && !q.streak14Rewarded) {
    q.streak14Rewarded = true;
    streak14Reward = true;
    setJson(QUEST_KEY, q);
  }

  return { quest: q, reward, badgesToUnlock, streak14Reward };
}