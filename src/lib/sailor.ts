import { randomAnonMark } from "@/data/anon-marks";
import { levelOfBond } from "@/data/collection";
import { getJson, setJson } from "@/lib/storage";
import { localDate } from "@/lib/time";
import type { Sailor } from "@/types/social";

/** MMKV 键（drift_* 命名） */
const SAILOR_KEY = "drift_sailor";
const BOND_DAILY_KEY = "drift_bond_daily";
const BOTTLE_STATS_KEY = "drift_sailor_stats";

/** 本地游客 id */
export const GUEST_ID = "local-guest";

/** 漂流瓶行为累计（徽章判定数据源；Phase C 起随瓶行为写入） */
export interface BottleStats {
  launched: number;
  picked: number;
  replied: number;
}

/** 读取瓶行为累计（缺省 0） */
export function readBottleStats(): BottleStats {
  return getJson<BottleStats>(BOTTLE_STATS_KEY, { launched: 0, picked: 0, replied: 0 });
}

/** 行为动作 → 统计字段映射（launch 动词 vs launched 名词） */
const KIND_TO_STAT: Record<"launch" | "pick" | "reply", keyof BottleStats> = {
  launch: "launched",
  pick: "picked",
  reply: "replied",
};

/** 记录一次瓶行为（launch/pick/reply），写回并返回累计 */
export function addBottleStats(kind: keyof typeof KIND_TO_STAT): BottleStats {
  const stats = readBottleStats();
  const statKey = KIND_TO_STAT[kind];
  const next = { ...stats, [statKey]: stats[statKey] + 1 };
  setJson(BOTTLE_STATS_KEY, next);
  return next;
}

/** 读取并补齐缺省字段（跨版本迁移兜底）；数据无效返回 null */
function sanitize(raw: unknown): Sailor | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.anonMark !== "string") return null;
  const bondValue = typeof r.bondValue === "number" ? r.bondValue : 0;
  return {
    id: typeof r.id === "string" ? r.id : GUEST_ID,
    anonMark: r.anonMark,
    bottleStyle: typeof r.bottleStyle === "string" ? r.bottleStyle : "paper",
    nickname: (r.nickname as string | null) ?? null,
    bondValue,
    level: typeof r.level === "number" ? r.level : levelOfBond(bondValue),
    badges: Array.isArray(r.badges)
      ? r.badges.filter((b): b is string => typeof b === "string")
      : [],
    createdAt: typeof r.createdAt === "number" ? r.createdAt : Date.now(),
  };
}

export function readSailor(): Sailor | null {
  return sanitize(getJson<unknown>(SAILOR_KEY, null));
}

export function writeSailor(sailor: Sailor): void {
  setJson(SAILOR_KEY, sailor);
}

/** 零注册首帧生成（本地游客） */
export function createDefaultSailor(): Sailor {
  return {
    id: GUEST_ID,
    anonMark: randomAnonMark(),
    bottleStyle: "paper",
    nickname: null,
    bondValue: 0,
    level: 1,
    badges: [],
    createdAt: Date.now(),
  };
}

/** 羁绊 +1（oncePerDay 按 drift_bond_daily 每日去重）；重算等级并写回；无身份返回 null */
export function earnBond(kind: string, oncePerDay = false): Sailor | null {
  const sailor = readSailor();
  if (!sailor) return null;
  if (oncePerDay) {
    const daily = getJson<Record<string, string>>(BOND_DAILY_KEY, {});
    const today = localDate();
    if (daily[kind] === today) return sailor;
    daily[kind] = today;
    setJson(BOND_DAILY_KEY, daily);
  }
  const bondValue = sailor.bondValue + 1;
  const updated = { ...sailor, bondValue, level: levelOfBond(bondValue) };
  writeSailor(updated);
  return updated;
}

/** 昵称校验（1-12 字） */
export function validateNickname(nickname: string): { ok: boolean; reason?: string } {
  const trimmed = nickname.trim();
  if (trimmed.length < 1 || trimmed.length > 12) return { ok: false, reason: "length" };
  return { ok: true };
}

/** 设置昵称 */
export function renameSailor(nickname: string): { ok: boolean; sailor?: Sailor; reason?: string } {
  const check = validateNickname(nickname);
  if (!check.ok) return check;
  const sailor = readSailor();
  if (!sailor) return { ok: false, reason: "no-sailor" };
  const updated = { ...sailor, nickname: nickname.trim() };
  writeSailor(updated);
  return { ok: true, sailor: updated };
}