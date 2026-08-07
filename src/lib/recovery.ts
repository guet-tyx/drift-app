import { readSailor, writeSailor } from "@/lib/sailor";
import { getJson, setJson } from "@/lib/storage";
import { useListenStore } from "@/stores/listen";
import type { QuestDailyData, Sailor } from "@/types/social";

/**
 * 身份恢复口令（B3）：sailor + 收听统计 + 每日任务快照 → URL 编码 JSON。
 * 使用 encodeURIComponent（Hermes 无 unescape/escape，避免 base64 中文坑）。
 */

const QUEST_KEY = "drift_quest_daily";

interface ListenSnapshot {
  trackCounts: Record<string, number>;
  listenByDay: Record<string, number>;
  streak: number;
  maxListenStreak: number;
}

interface RecoveryPayload {
  v: number;
  sailor: Sailor;
  listen: ListenSnapshot;
  quest: QuestDailyData | null;
}

function encode(payload: RecoveryPayload): string {
  return encodeURIComponent(JSON.stringify(payload));
}

function decode(text: string): RecoveryPayload {
  return JSON.parse(decodeURIComponent(text.trim())) as RecoveryPayload;
}

/** 生成恢复口令 */
export function buildRecoveryPayload(): string {
  const listen = useListenStore.getState();
  const sailor = readSailor();
  if (!sailor) throw new Error("尚未初始化身份");
  return encode({
    v: 1,
    sailor,
    listen: {
      trackCounts: listen.trackCounts,
      listenByDay: listen.listenByDay,
      streak: listen.streak,
      maxListenStreak: listen.maxListenStreak,
    },
    quest: getJson<QuestDailyData | null>(QUEST_KEY, null),
  });
}

/** 校验并恢复口令；失败返回 reason */
export function claimRecovery(payload: string): { ok: boolean; reason?: string } {
  try {
    const data = decode(payload);
    if (!data.sailor || typeof data.sailor.anonMark !== "string") {
      return { ok: false, reason: "bad" };
    }
    writeSailor(data.sailor);
    useListenStore.setState({
      trackCounts: data.listen?.trackCounts ?? {},
      listenByDay: data.listen?.listenByDay ?? {},
      streak: data.listen?.streak ?? 0,
      maxListenStreak: data.listen?.maxListenStreak ?? 0,
    });
    if (data.quest) setJson(QUEST_KEY, data.quest);
    return { ok: true };
  } catch {
    return { ok: false, reason: "bad" };
  }
}