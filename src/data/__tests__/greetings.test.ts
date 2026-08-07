import {
  GREETING_POOLS,
  greetingPoolOf,
  hourCategoryOf,
  pickGreeting,
} from "@/data/greetings";

const DAY = 24 * 60 * 60 * 1000;

describe("hourCategoryOf 时段边界", () => {
  it("0-5 night / 6-8 morning / 9-17 day / 18-19 evening / 20+ default", () => {
    expect(hourCategoryOf(0)).toBe("night");
    expect(hourCategoryOf(5)).toBe("night");
    expect(hourCategoryOf(6)).toBe("morning");
    expect(hourCategoryOf(8)).toBe("morning");
    expect(hourCategoryOf(9)).toBe("day");
    expect(hourCategoryOf(17)).toBe("day");
    expect(hourCategoryOf(18)).toBe("evening");
    expect(hourCategoryOf(19)).toBe("evening");
    expect(hourCategoryOf(20)).toBe("default");
    expect(hourCategoryOf(23)).toBe("default");
  });
});

describe("pickGreeting 优先级", () => {
  const sio = greetingPoolOf("sio");

  it("久别重逢 > 频道 > 时段 > 默认", () => {
    // 久别重逢（超 3 天）优先于一切
    const returning = pickGreeting(sio, {
      hour: 10,
      channelId: "ch-jp",
      lastVisitAt: Date.now() - (3 * DAY + 1000),
    });
    expect(returning.key).toBe("sio:returning:0");

    // 频道联动（无久别重逢时）
    const channel = pickGreeting(sio, { hour: 10, channelId: "ch-jp" });
    expect(channel.key).toBe("sio:channel:ch-jp:0");

    // 时段（无频道）
    const night = pickGreeting(sio, { hour: 2 });
    expect(night.key.startsWith("sio:night:")).toBe(true);

    // 默认池（20 点回落）
    const def = pickGreeting(sio, { hour: 20 });
    expect(def.key.startsWith("sio:default:")).toBe(true);
  });

  it("久别重逢最近访问不触发", () => {
    const out = pickGreeting(sio, { hour: 10, lastVisitAt: Date.now() - DAY });
    expect(out.key.startsWith("sio:returning:")).toBe(false);
  });

  it("空池逐级回退（流明 evening 为空）", () => {
    const lumen = greetingPoolOf("lumen");
    const out = pickGreeting(lumen, { hour: 18 });
    // evening 池为空 → 回落到默认池
    expect(out.key.startsWith("lumen:default:")).toBe(true);
  });

  it("未知角色返回通用兜底", () => {
    const out = pickGreeting(undefined, { hour: 10 });
    expect(out).toEqual({ text: "嗨，你来了。", key: "fallback" });
  });

  it("excludeKeys 排除最近用过的句子", () => {
    const def = pickGreeting(sio, { hour: 20 });
    expect(def.key.startsWith("sio:default:")).toBe(true);
    // 排除掉刚抽到的 key，应抽到另一句
    const next = pickGreeting(sio, { hour: 20 }, [def.key]);
    expect(next.key).not.toBe(def.key);
    expect(next.key.startsWith("sio:default:")).toBe(true);
  });

  it("各角色数据池形状完整", () => {
    expect(GREETING_POOLS.map((p) => p.roleId)).toEqual(["sio", "lumen", "soku", "yoe"]);
    for (const p of GREETING_POOLS) {
      expect(p.default.length).toBeGreaterThanOrEqual(3);
      expect(p.returning.length).toBeGreaterThan(0);
    }
  });
});