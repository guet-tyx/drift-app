import { randomAnonMark } from "@/data/anon-marks";
import {
  BADGES,
  levelOfBond,
  nextLevelBond,
  pendingBadges,
  SKINS,
  titleOf,
} from "@/data/collection";

describe("levelOfBond / titleOf", () => {
  it("羁绊阈值：Lv.N 需累计 ≥ N(N+1)/2", () => {
    expect(levelOfBond(0)).toBe(1);
    expect(levelOfBond(1)).toBe(2);
    expect(levelOfBond(3)).toBe(3);
    expect(levelOfBond(10)).toBe(5);
    expect(levelOfBond(100)).toBe(10); // 满级
  });

  it("nextLevelBond：下一级需求 / 满级 null", () => {
    expect(nextLevelBond(0)).toBe(3); // Lv1→2 需累计 3
    expect(nextLevelBond(3)).toBe(10); // Lv3→4 需累计 10
    expect(nextLevelBond(100)).toBeNull();
  });

  it("titleOf 等级称号", () => {
    expect(titleOf(1)).toBe("见习船客");
    expect(titleOf(4)).toBe("常驻船客");
    expect(titleOf(7)).toBe("星海领航员");
    expect(titleOf(10)).toBe("灯塔守望者");
  });
});

describe("randomAnonMark", () => {
  it("格式：形容词+名词+·+4位大写字母数字", () => {
    for (let i = 0; i < 10; i++) {
      expect(randomAnonMark()).toMatch(/^[\u4e00-\u9fa5]{2,3}[\u4e00-\u9fa5]{2,4}·[A-Z0-9]{4}$/);
    }
  });
});

describe("SKINS / BADGES", () => {
  it("皮肤 4 款、id 唯一", () => {
    expect(SKINS.map((s) => s.id)).toEqual(["paper", "crane", "star", "moon"]);
    expect(new Set(SKINS.map((s) => s.id)).size).toBe(4);
  });

  it("徽章 6 枚；listen-3 由 maxListenStreak 达成，漂流瓶类统计保持锁定", () => {
    expect(BADGES).toHaveLength(6);
    const pending = pendingBadges(
      { launched: 0, picked: 0, replied: 0, listenStreak: 0, maxListenStreak: 3 },
      [],
    );
    expect(pending.map((b) => b.id)).toEqual(["listen-3"]);
    const launch = pendingBadges(
      { launched: 5, picked: 0, replied: 0, listenStreak: 0, maxListenStreak: 0 },
      [],
    );
    expect(launch.map((b) => b.id)).toEqual(["first-launch"]);
    // 已解锁的不再出现
    expect(
      pendingBadges(
        { launched: 5, picked: 0, replied: 0, listenStreak: 0, maxListenStreak: 0 },
        ["first-launch"],
      ),
    ).toHaveLength(0);
  });
});