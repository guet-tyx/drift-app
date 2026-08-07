/** 内容审核过滤单测（同步的 synced 纯逻辑） */
import { isSafeText } from "@/lib/api/moderation";

describe("isSafeText 客户端前置过滤", () => {
  it("命中词库 → 拦截并回显词", () => {
    const r = isSafeText("你真是个傻逼");
    expect(r.ok).toBe(false);
    expect(r.word).toBe("傻逼");
  });

  it("安全文本放行", () => {
    const r = isSafeText("今晚的星海很安静，适合放一首后摇。");
    expect(r).toEqual({ ok: true });
  });

  it("空串视为安全（长度校验在调用方）", () => {
    expect(isSafeText("").ok).toBe(true);
  });
});