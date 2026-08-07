import { pickRandom, shuffle } from "../random";

describe("shuffle", () => {
  it("返回相同元素集合的排列，且不原地修改原数组", () => {
    const src = [1, 2, 3, 4, 5, 6, 7, 8];
    const out = shuffle(src);
    expect(out).toHaveLength(src.length);
    expect([...out].sort()).toEqual([...src].sort());
    expect(out).not.toBe(src);
    expect(src).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it("空数组与单元素数组原样返回", () => {
    expect(shuffle([])).toEqual([]);
    expect(shuffle([42])).toEqual([42]);
  });
});

describe("pickRandom", () => {
  it("空数组返回 null", () => {
    expect(pickRandom([])).toBeNull();
  });

  it("未提供排除时在候选中取一条", () => {
    expect([1, 2, 3]).toContain(pickRandom([1, 2, 3]));
  });

  it("排除集合生效：不返回被排除项", () => {
    const items = [{ k: "a" }, { k: "b" }, { k: "c" }];
    for (let i = 0; i < 20; i++) {
      const out = pickRandom(items, { keyOf: (x) => x.k, exclude: ["a"] });
      expect(["b", "c"]).toContain(out?.k);
    }
  });

  it("全部被排除时退回全量（允许重复，保持现状语义）", () => {
    const out = pickRandom([{ k: "a" }], { keyOf: (x) => x.k, exclude: ["a"] });
    expect(out?.k).toBe("a");
  });
});