/**
 * 本地聊天回复池（Phase D）：话题关键词命中 / 兜底台词 / 未知角色兜底汐。
 */
import { localReply } from "@/lib/chat/local";

describe("localReply", () => {
  it("晚安话题命中 sio 晚安台词池", () => {
    const r = localReply("sio", "今晚睡不着怎么办");
    expect([
      "晚安。船会靠岸，夜也会。在那之前，让这首歌陪你。",
      "睡不着的话，耳机别停——停了我怕你听见自己的心事。",
    ]).toContain(r);
  });

  it("推荐话题命中 lumen 音乐台词池", () => {
    const r = localReply("lumen", "有什么好听的歌吗");
    expect([
      "我把今天的星图译成了旋律，是你现在需要的那种光。",
      "沿着光走，下一首就在灯塔能照到的地方。",
    ]).toContain(r);
  });

  it("无关键词命中 → 角色兜底台词", () => {
    const r = localReply("soku", "qwertyuiop");
    expect([
      "耳机戴好，这波节奏我带你飞！",
      "我的歌单永远混着风浪声，因为好歌都漂在风里。",
      "别急着切歌，副歌总是在下一小节等你。",
    ]).toContain(r);
  });

  it("未知角色 → 兜底汐的首条台词", () => {
    expect(localReply("no-such-role", "你好")).toBe("嗯……星海这么大，总有一首歌懂你。要听听看吗？");
  });

  it("四角色兜底池均非空且可命中", () => {
    for (const role of ["sio", "lumen", "soku", "yoe"]) {
      expect(localReply(role, "你是谁")).toBeTruthy();
    }
  });
});
