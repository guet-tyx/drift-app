/**
 * AI 角色聊天 store 单测（Phase D 核心对话 + D2 贴纸/摘要记忆）：
 * jest.mock("react-native-mmkv") 以内存 Map 隔离原生模块，global.fetch 打桩。
 * 用例顺序有意排列：成功路径 / 消息操作 / 摘要先跑（apiReadyCache 就绪），
 * 本地降级块内做 no-key 记忆化，probe 用例收尾复位。
 */
jest.mock("react-native-mmkv", () => {
  const memory = new Map<string, string>();
  return {
    createMMKV: () => ({
      getString: (key: string) => (memory.has(key) ? memory.get(key) : undefined),
      set: (key: string, value: string | number | boolean) => {
        memory.set(key, String(value));
      },
    }),
    __memoryMap: memory,
  };
});

import type { ChatMessage, ChatSummary } from "@/types/chat";

const mmkv = () => require("react-native-mmkv") as { __memoryMap: Map<string, string> };
const chat = require("@/stores/chat") as {
  useChatStore: {
    getState: () => {
      messages: Record<string, ChatMessage[]>;
      status: Record<string, string>;
      summaries: Record<string, ChatSummary>;
      memories: Record<string, string>;
      send: (
        roleId: string,
        text: string,
      ) => Promise<
        | { ok: true; degraded?: boolean }
        | { ok: false; reason: "bad-word" | "too-long" | "empty" }
      >;
      sendSticker: (roleId: string, stickerId: string) => Promise<{ ok: boolean; degraded?: boolean }>;
      retryMessage: (roleId: string, msgId: string) => Promise<{ ok: boolean; degraded?: boolean }>;
      deleteMessage: (roleId: string, msgId: string) => void;
      clear: (roleId: string) => void;
      restore: (roleId: string) => void;
      probe: () => Promise<boolean>;
      resetServiceCache: () => void;
    };
    setState: (partial: Record<string, unknown>) => void;
  };
};

/** 最小 Response 桩（store 只用 status / ok / json） */
const mockRes = (status: number, body?: unknown) => ({
  status,
  ok: status >= 200 && status < 300,
  json: async () => body ?? null,
});

/** 读回 MMKV 中某角色的持久化消息 */
const stored = (roleId: string): ChatMessage[] => {
  const raw = mmkv().__memoryMap.get(`drift_chat_${roleId}`);
  return raw ? (JSON.parse(raw) as ChatMessage[]) : [];
};

const flush = (ms = 0) => new Promise((r) => setTimeout(r, ms));

/** 构造 n 条交替的用户/AI 历史（摘要触发用） */
function seedMessages(roleId: string, n: number) {
  const msgs: ChatMessage[] = Array.from({ length: n }, (_, i) => ({
    id: `seed-${i}`,
    role: i % 2 === 0 ? "user" : "assistant",
    text: i % 2 === 0 ? `用户第 ${i + 1} 句` : `角色第 ${i + 1} 句`,
    at: Date.now() + i,
  }));
  chat.useChatStore.setState({
    messages: { ...chat.useChatStore.getState().messages, [roleId]: msgs },
  });
  return msgs;
}

let fetchSpy: jest.SpyInstance;

beforeEach(() => {
  chat.useChatStore.setState({ messages: {}, status: {}, summaries: {}, memories: {} });
  mmkv().__memoryMap.clear();
  fetchSpy = jest.spyOn(globalThis, "fetch");
});

afterEach(() => {
  fetchSpy.mockRestore();
});

describe("send 校验", () => {
  it("空文本 → empty 且不落库", async () => {
    const r = await chat.useChatStore.getState().send("sio", "   ");
    expect(r).toEqual({ ok: false, reason: "empty" });
    expect(chat.useChatStore.getState().messages.sio ?? []).toHaveLength(0);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("超过 200 字 → too-long 且不落库", async () => {
    const r = await chat.useChatStore.getState().send("sio", "字".repeat(201));
    expect(r).toEqual({ ok: false, reason: "too-long" });
    expect(chat.useChatStore.getState().messages.sio ?? []).toHaveLength(0);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("命中敏感词 → bad-word 且不落库", async () => {
    const r = await chat.useChatStore.getState().send("sio", "你是白痴吗");
    expect(r).toEqual({ ok: false, reason: "bad-word" });
    expect(chat.useChatStore.getState().messages.sio ?? []).toHaveLength(0);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe("成功路径", () => {
  it("API 返回 { ok, content } → 打字机完成后文本一致并落库", async () => {
    const content = "说吧，我在听。灯塔的光一直亮着。";
    fetchSpy.mockResolvedValue(mockRes(200, { ok: true, content }) as unknown as Response);
    const r = await chat.useChatStore.getState().send("lumen", "在吗");
    expect(r).toEqual({ ok: true, degraded: false });
    // 请求体：stream:false 非流式 + roleId + 历史
    const [url, init] = fetchSpy.mock.calls[0] as unknown as [string, { body: string }];
    expect(url).toContain("/api/chat");
    const body = JSON.parse(init.body) as Record<string, unknown>;
    expect(body).toMatchObject({
      roleId: "lumen",
      stream: false,
      messages: [{ role: "user", text: "在吗" }],
    });
    const msgs = chat.useChatStore.getState().messages.lumen;
    expect(msgs).toHaveLength(2);
    expect(msgs[1].role).toBe("assistant");
    expect(msgs[1].text).toBe(content); // 打字机收敛为全文
    expect(stored("lumen")).toEqual(msgs);
    expect(chat.useChatStore.getState().status.lumen).toBe("idle");
  });

  it("回复含 [sticker:] → 拆为文字 + 贴纸消息（同 at，贴纸标记不落库）", async () => {
    fetchSpy.mockResolvedValue(
      mockRes(200, { ok: true, content: "说说话吧～[sticker: sio-01]" }) as unknown as Response,
    );
    const r = await chat.useChatStore.getState().send("sio", "在吗");
    expect(r).toEqual({ ok: true, degraded: false });
    const msgs = chat.useChatStore.getState().messages.sio;
    expect(msgs).toHaveLength(3);
    expect(msgs[1]).toMatchObject({ role: "assistant", text: "说说话吧～" });
    expect(msgs[1].sticker).toBeUndefined();
    expect(msgs[2]).toMatchObject({ role: "assistant", text: "", sticker: "sio-01" });
    expect(msgs[2].at).toBe(msgs[1].at); // 同组标记
    expect(JSON.stringify(stored("sio"))).not.toContain("[sticker");
  });

  it("API 空回复视为失败 → 降级本地", async () => {
    fetchSpy.mockResolvedValue(mockRes(200, { ok: true, content: "  " }) as unknown as Response);
    const r = await chat.useChatStore.getState().send("yoe", "你好");
    expect(r).toEqual({ ok: true, degraded: true });
    const msgs = chat.useChatStore.getState().messages.yoe;
    expect(msgs).toHaveLength(2);
    expect(msgs[1].text.length).toBeGreaterThan(0);
  });

  it("非空摘要与记忆随请求携带（服务端注入 system）", async () => {
    chat.useChatStore.setState({
      summaries: { sio: { text: "用户信息：用户叫小明", covered: 10 } },
      memories: { sio: "用户叫小明" },
    });
    fetchSpy.mockResolvedValue(mockRes(200, { ok: true, content: "小明你好" }) as unknown as Response);
    await chat.useChatStore.getState().send("sio", "在吗");
    const body = JSON.parse((fetchSpy.mock.calls[0][1] as { body: string }).body) as Record<
      string,
      unknown
    >;
    expect(body.summary).toBe("用户信息：用户叫小明");
    expect(body.memories).toBe("用户叫小明");
  });
});

describe("sendSticker", () => {
  it("贴纸消息落库且发给模型时序列化为 [sticker: id] 文本", async () => {
    fetchSpy.mockResolvedValue(mockRes(200, { ok: true, content: "收到你的表情～" }) as unknown as Response);
    const r = await chat.useChatStore.getState().sendSticker("sio", "sio-02");
    expect(r).toEqual({ ok: true, degraded: false });
    const msgs = chat.useChatStore.getState().messages.sio;
    expect(msgs[0]).toMatchObject({ role: "user", text: "", sticker: "sio-02" });
    const body = JSON.parse((fetchSpy.mock.calls[0][1] as { body: string }).body) as {
      messages: Array<{ role: string; text: string }>;
    };
    expect(body.messages[0]).toEqual({ role: "user", text: "[sticker: sio-02]" });
  });

  it("非法 sticker id 静默拒绝", async () => {
    const r = await chat.useChatStore.getState().sendSticker("sio", "无效 id!");
    expect(r).toEqual({ ok: false });
    expect(chat.useChatStore.getState().messages.sio ?? []).toHaveLength(0);
  });

  it("网络失败 → 贴纸保留 + 本地降级回复", async () => {
    fetchSpy.mockRejectedValue(new TypeError("net down"));
    const r = await chat.useChatStore.getState().sendSticker("sio", "sio-04");
    expect(r).toEqual({ ok: true, degraded: true });
    const msgs = chat.useChatStore.getState().messages.sio;
    expect(msgs[0].sticker).toBe("sio-04");
    expect(msgs[1].role).toBe("assistant");
    expect(msgs[1].text.length).toBeGreaterThan(0);
  });
});

describe("消息操作", () => {
  it("retryMessage 原位重生成（占位同位置替换）", async () => {
    fetchSpy.mockResolvedValue(mockRes(200, { ok: true, content: "第一次回复" }) as unknown as Response);
    await chat.useChatStore.getState().send("soku", "你好");
    const firstAi = chat.useChatStore.getState().messages.soku[1];
    expect(firstAi.text).toBe("第一次回复");

    fetchSpy.mockResolvedValue(mockRes(200, { ok: true, content: "第二次回复" }) as unknown as Response);
    const r = await chat.useChatStore.getState().retryMessage("soku", firstAi.id);
    expect(r).toEqual({ ok: true, degraded: false });
    const msgs = chat.useChatStore.getState().messages.soku;
    expect(msgs).toHaveLength(2);
    expect(msgs[0].role).toBe("user");
    expect(msgs[1].role).toBe("assistant");
    expect(msgs[1].text).toBe("第二次回复"); // 原位替换而非追加
    expect(stored("soku")).toEqual(msgs);
  });

  it("retryMessage 对贴纸拆分组整组重试", async () => {
    fetchSpy.mockResolvedValue(
      mockRes(200, { ok: true, content: "旧回复[sticker: sio-03]" }) as unknown as Response,
    );
    await chat.useChatStore.getState().send("sio", "你好");
    const msgs0 = chat.useChatStore.getState().messages.sio;
    expect(msgs0).toHaveLength(3); // user + 文字 + 贴纸

    fetchSpy.mockResolvedValue(mockRes(200, { ok: true, content: "新回复" }) as unknown as Response);
    const r = await chat.useChatStore.getState().retryMessage("sio", msgs0[1].id);
    expect(r).toEqual({ ok: true, degraded: false });
    const msgs = chat.useChatStore.getState().messages.sio;
    expect(msgs).toHaveLength(2); // 整组删除后仅新回复
    expect(msgs[1].text).toBe("新回复");
    expect(msgs[1].sticker).toBeUndefined();
  });

  it("deleteMessage 对贴纸拆分组整组删除", async () => {
    fetchSpy.mockResolvedValue(
      mockRes(200, { ok: true, content: "回复[sticker: sio-05]" }) as unknown as Response,
    );
    await chat.useChatStore.getState().send("sio", "你好");
    const msgs0 = chat.useChatStore.getState().messages.sio;
    // 删贴纸段 → 同 at 文字段一并删除
    chat.useChatStore.getState().deleteMessage("sio", msgs0[2].id);
    const msgs = chat.useChatStore.getState().messages.sio;
    expect(msgs).toHaveLength(1);
    expect(msgs[0].role).toBe("user");
    expect(stored("sio")).toEqual(msgs);
  });

  it("retryMessage 对用户消息无效", async () => {
    fetchSpy.mockRejectedValue(new TypeError("net down"));
    await chat.useChatStore.getState().send("sio", "你好呀");
    const userMsg = chat.useChatStore.getState().messages.sio[0];
    const r = await chat.useChatStore.getState().retryMessage("sio", userMsg.id);
    expect(r).toEqual({ ok: false });
  });

  it("clear 清会话 + 清存储 + 重置摘要与记忆", async () => {
    fetchSpy.mockRejectedValue(new TypeError("net down"));
    await chat.useChatStore.getState().send("sio", "你好呀");
    chat.useChatStore.setState({
      summaries: { sio: { text: "用户信息：x", covered: 10 } },
      memories: { sio: "记忆一条" },
    });
    expect(stored("sio")).toHaveLength(2);
    chat.useChatStore.getState().clear("sio");
    expect(chat.useChatStore.getState().messages.sio).toEqual([]);
    expect(stored("sio")).toEqual([]);
    expect(chat.useChatStore.getState().summaries.sio).toEqual({ text: "", covered: 0 });
    expect(chat.useChatStore.getState().memories.sio).toBe("");
    expect(chat.useChatStore.getState().status.sio).toBe("idle");
  });
});

describe("对话自动总结（Summarize）", () => {
  it("达到阈值后触发：推进 covered、摘要与记忆落库", async () => {
    seedMessages("sio", 19);
    fetchSpy.mockImplementation(async (input: unknown) => {
      const url = String(input);
      if (url.includes("/api/chat/summarize")) {
        return mockRes(200, {
          ok: true,
          summary: "用户信息：用户叫小明\n关键记忆：用户叫小明；喜欢后摇",
          memories: "",
        }) as unknown as Response;
      }
      return mockRes(200, { ok: true, content: "好呀" }) as unknown as Response;
    });
    const r = await chat.useChatStore.getState().send("sio", "第 20 句");
    expect(r).toEqual({ ok: true, degraded: false });
    await flush(50); // 等 fire-and-forget 的总结收尾
    const summary = chat.useChatStore.getState().summaries.sio;
    expect(summary.covered).toBe(10); // SUMMARY_CHUNK
    expect(summary.text).toBe("用户信息：用户叫小明"); // 关键记忆行被分离
    expect(chat.useChatStore.getState().memories.sio).toBe("用户叫小明；喜欢后摇");
    // 持久化
    expect(JSON.parse(mmkv().__memoryMap.get("drift_chat_summary_sio") ?? "{}")).toMatchObject({
      covered: 10,
    });
    expect(mmkv().__memoryMap.get("drift_chat_memories_sio")).toBe(
      JSON.stringify("用户叫小明；喜欢后摇"),
    );
    // 总结请求体：roleId + 前 10 条消息块
    const sumCall = fetchSpy.mock.calls.find((c) => String(c[0]).includes("/summarize"));
    expect(sumCall).toBeTruthy();
    const sumBody = JSON.parse((sumCall![1] as { body: string }).body) as {
      roleId: string;
      messages: unknown[];
    };
    expect(sumBody.roleId).toBe("sio");
    expect(sumBody.messages).toHaveLength(10);
  });

  it("记忆合并去重：重复记忆不重复累积", async () => {
    chat.useChatStore.setState({ memories: { sio: "用户叫小明" } });
    seedMessages("sio", 19);
    fetchSpy.mockImplementation(async (input: unknown) => {
      const url = String(input);
      if (url.includes("/api/chat/summarize")) {
        return mockRes(200, {
          ok: true,
          summary: "关键记忆：用户叫小明\n关键记忆：养了一只猫",
        }) as unknown as Response;
      }
      return mockRes(200, { ok: true, content: "好呀" }) as unknown as Response;
    });
    await chat.useChatStore.getState().send("sio", "第 20 句");
    await flush(50);
    expect(chat.useChatStore.getState().memories.sio).toBe("用户叫小明\n养了一只猫");
  });

  it("总结失败不推进 covered（下次发送自动重试）", async () => {
    seedMessages("sio", 19);
    fetchSpy.mockImplementation(async (input: unknown) => {
      const url = String(input);
      if (url.includes("/api/chat/summarize")) {
        return mockRes(503, { error: "no-key" }) as unknown as Response;
      }
      return mockRes(200, { ok: true, content: "好呀" }) as unknown as Response;
    });
    await chat.useChatStore.getState().send("sio", "第 20 句");
    await flush(50);
    const summary = chat.useChatStore.getState().summaries.sio;
    expect(summary?.covered ?? 0).toBe(0);
    expect(summary?.text ?? "").toBe("");
  });

  it("未达阈值不触发总结请求", async () => {
    seedMessages("sio", 5);
    fetchSpy.mockResolvedValue(mockRes(200, { ok: true, content: "好呀" }) as unknown as Response);
    await chat.useChatStore.getState().send("sio", "闲聊一句");
    await flush(20);
    const sumCall = fetchSpy.mock.calls.find((c) => String(c[0]).includes("/summarize"));
    expect(sumCall).toBeUndefined();
  });
});

describe("本地降级", () => {
  it("fetch 抛错 → 本地回复池 + degraded=true + 持久化", async () => {
    fetchSpy.mockRejectedValue(new TypeError("Network request failed"));
    const r = await chat.useChatStore.getState().send("sio", "今晚睡不着");
    expect(r).toEqual({ ok: true, degraded: true });
    const msgs = chat.useChatStore.getState().messages.sio;
    expect(msgs).toHaveLength(2);
    expect(msgs[0].role).toBe("user");
    expect(msgs[0].text).toBe("今晚睡不着");
    expect(msgs[1].role).toBe("assistant");
    // 晚安话题命中本地台词池（而非模型回复）
    expect([
      "晚安。船会靠岸，夜也会。在那之前，让这首歌陪你。",
      "睡不着的话，耳机别停——停了我怕你听见自己的心事。",
    ]).toContain(msgs[1].text);
    // MMKV 持久化（drift_chat_<roleId>）
    expect(stored("sio")).toEqual(msgs);
    expect(chat.useChatStore.getState().status.sio).toBe("idle");
  });

  it("503 no-key → 降级本地并记忆化，下一条不再发请求", async () => {
    fetchSpy.mockResolvedValue(mockRes(503, { error: "no-key" }) as unknown as Response);
    const r1 = await chat.useChatStore.getState().send("lumen", "你好呀");
    expect(r1).toEqual({ ok: true, degraded: true });
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // apiReadyCache === false：同会话内直接走本地，不再打 API
    const r2 = await chat.useChatStore.getState().send("lumen", "再聊一句");
    expect(r2).toEqual({ ok: true, degraded: true });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const msgs = chat.useChatStore.getState().messages.lumen;
    expect(msgs).toHaveLength(4);
    expect(msgs.every((m) => m.text.length > 0)).toBe(true);
    expect(stored("lumen")).toEqual(msgs);
  });
});

describe("probe 探测", () => {
  it("no-key 记忆后 probe 恢复可复位就绪缓存", async () => {
    // 前置：承接上文 no-key 记忆化（apiReadyCache === false）
    fetchSpy.mockRejectedValue(new TypeError("net down"));
    const r0 = await chat.useChatStore.getState().send("soku", "嗨");
    expect(r0).toEqual({ ok: true, degraded: true });
    expect(fetchSpy).not.toHaveBeenCalled(); // 记忆期内直接本地

    fetchSpy.mockResolvedValue(mockRes(200, { ok: true }) as unknown as Response);
    await expect(chat.useChatStore.getState().probe()).resolves.toBe(true);
    const probeBody = JSON.parse(
      (fetchSpy.mock.calls[0][1] as { body: string }).body,
    ) as Record<string, unknown>;
    expect(probeBody.probe).toBe(true);

    // 复位后重新走 API
    fetchSpy.mockResolvedValue(mockRes(200, { ok: true, content: "恢复了" }) as unknown as Response);
    const r2 = await chat.useChatStore.getState().send("soku", "再试");
    expect(r2).toEqual({ ok: true, degraded: false });
    expect(chat.useChatStore.getState().messages.soku.at(-1)?.text).toBe("恢复了");
  });
});

describe("resetServiceCache（设置页调试）", () => {
  it("清除 no-key 记忆后重新发起请求", async () => {
    // 先构造 no-key 记忆
    fetchSpy.mockResolvedValue(mockRes(503, { error: "no-key" }) as unknown as Response);
    const r1 = await chat.useChatStore.getState().send("yoe", "降级记忆构造句");
    expect(r1).toEqual({ ok: true, degraded: true });

    // 记忆期内直接本地，不打 API
    fetchSpy.mockClear();
    const r2 = await chat.useChatStore.getState().send("yoe", "记忆期内一句");
    expect(r2).toEqual({ ok: true, degraded: true });
    expect(fetchSpy).not.toHaveBeenCalled();

    // 重置后重新走 API
    chat.useChatStore.getState().resetServiceCache();
    fetchSpy.mockResolvedValue(mockRes(200, { ok: true, content: "恢复后的回复" }) as unknown as Response);
    const r3 = await chat.useChatStore.getState().send("yoe", "重置后再试");
    expect(r3).toEqual({ ok: true, degraded: false });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });
});

describe("并发防重入", () => {
  it("同一角色同时只有一个进行中回合（busy 期间 send 不产生 AI 回复）", async () => {
    fetchSpy.mockResolvedValue(mockRes(200, { ok: true, content: "慢慢回你" }) as unknown as Response);
    const s = chat.useChatStore.getState();
    const p1 = s.send("sio", "第一句");
    await flush(); // p1 已进入回合（status: thinking/streaming）
    const p2 = s.send("sio", "第二句");
    await Promise.all([p1, p2]);
    const msgs = chat.useChatStore.getState().messages.sio;
    // 2 条用户消息 + 仅 1 条 AI 回复（第二回合被 busyRoles 拦下）
    expect(msgs.filter((m) => m.role === "user")).toHaveLength(2);
    expect(msgs.filter((m) => m.role === "assistant")).toHaveLength(1);
  });
});

describe("restore", () => {
  it("冷启动从 MMKV 恢复历史与摘要", async () => {
    fetchSpy.mockRejectedValue(new TypeError("net down"));
    await chat.useChatStore.getState().send("yoe", "睡不着");
    const before = chat.useChatStore.getState().messages.yoe;
    // 模拟持久化过的摘要/记忆（setJson 格式），随后清空内存态模拟冷启动
    mmkv().__memoryMap.set(
      "drift_chat_summary_yoe",
      JSON.stringify({ text: "用户信息：y", covered: 10 }),
    );
    mmkv().__memoryMap.set("drift_chat_memories_yoe", JSON.stringify("记忆"));

    // 模拟冷启动：内存清空，仅 MMKV 留档
    chat.useChatStore.setState({ messages: {}, status: {}, summaries: {}, memories: {} });
    expect(chat.useChatStore.getState().messages.yoe).toBeUndefined();
    chat.useChatStore.getState().restore("yoe");
    expect(chat.useChatStore.getState().messages.yoe).toEqual(before);
    expect(chat.useChatStore.getState().summaries.yoe).toEqual({
      text: "用户信息：y",
      covered: 10,
    });
    expect(chat.useChatStore.getState().memories.yoe).toBe("记忆");
  });

  it("损坏的摘要记录回退无摘要", async () => {
    mmkv().__memoryMap.set("drift_chat_summary_sio", JSON.stringify({ broken: true }));
    chat.useChatStore.getState().restore("sio");
    expect(chat.useChatStore.getState().summaries.sio).toEqual({ text: "", covered: 0 });
  });
});
