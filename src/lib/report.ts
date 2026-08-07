import { TRACKS } from "@/data/tracks";
import { localDate } from "@/lib/time";
import type { Track } from "@/types/music";

/** 听歌报告（周/月）：基于 listen store 的按日分桶 + 累计曲目计数 */
export interface ReportResult {
  /** 窗口内收听首数 */
  listens: number;
  /** 热门航线 top3（累计播放次数排序） */
  topTracks: { track: Track; count: number }[];
  /** 窗口内每日收听（缺日补 0） */
  listenDays: { date: string; count: number }[];
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** 计算近 days 天（含今天）的听歌报告 */
export function computeReport(
  listenByDay: Record<string, number>,
  trackCounts: Record<string, number>,
  days: number,
): ReportResult {
  const dates: string[] = [];
  const now = new Date();
  for (let i = days - 1; i >= 0; i--) {
    dates.push(localDate(new Date(now.getTime() - i * DAY_MS)));
  }

  const listens = dates.reduce((sum, date) => sum + (listenByDay[date] ?? 0), 0);
  const topTracks = Object.entries(trackCounts)
    .map(([trackId, count]) => ({ track: TRACKS.find((t) => t.id === trackId), count }))
    .filter((x): x is { track: Track; count: number } => x.track != null)
    .sort((a, b) => b.count - a.count)
    .slice(0, 3);
  const listenDays = dates.map((date) => ({ date, count: listenByDay[date] ?? 0 }));

  return { listens, topTracks, listenDays };
}