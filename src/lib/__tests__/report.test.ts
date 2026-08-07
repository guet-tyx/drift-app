import { computeReport } from "@/lib/report";
import { localDate } from "@/lib/time";

const DAY = 24 * 60 * 60 * 1000;
const today = () => localDate();
const daysAgo = (n: number) => localDate(new Date(Date.now() - n * DAY));

describe("computeReport 周报（近 7 天）", () => {
  it("listens 汇总窗口内按日计数，缺日补 0", () => {
    const listenByDay = {
      [today()]: 2,
      [daysAgo(1)]: 3,
      [daysAgo(6)]: 1,
    };
    const r = computeReport(listenByDay, {}, 7);
    expect(r.listenDays).toHaveLength(7);
    expect(r.listenDays[6]).toEqual({ date: today(), count: 2 });
    expect(r.listenDays[0]).toEqual({ date: daysAgo(6), count: 1 });
    expect(r.listenDays[3].count).toBe(0);
    expect(r.listens).toBe(6);
  });

  it("热门航线 top3 按累计次数排序，跳过无效曲目 id", () => {
    const trackCounts = { t01: 5, t05: 3, t07: 2, t08: 1, nope: 99 };
    const r = computeReport({}, trackCounts, 7);
    expect(r.topTracks.map((t) => t.track.id)).toEqual(["t01", "t05", "t07"]);
    expect(r.topTracks[0].count).toBe(5);
    expect(r.topTracks.length).toBe(3);
  });
});

describe("computeReport 月报（近 30 天）", () => {
  it("窗口 30 天，listens 为窗口内总和", () => {
    const listenByDay = { [today()]: 1, [daysAgo(29)]: 2 };
    const r = computeReport(listenByDay, {}, 30);
    expect(r.listenDays).toHaveLength(30);
    expect(r.listens).toBe(3);
  });

  it("无数据时 listens=0、topTracks 空", () => {
    const r = computeReport({}, {}, 7);
    expect(r.listens).toBe(0);
    expect(r.topTracks).toHaveLength(0);
    expect(r.listenDays.every((d) => d.count === 0)).toBe(true);
  });
});