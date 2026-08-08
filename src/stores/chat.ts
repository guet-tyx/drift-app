import { create } from "zustand";

import { isSafeText } from "@/lib/api/moderation";
import { stickerOf } from "@/data/stickers";
import { localReply } from "@/lib/chat/local";
import {
  FETCH_TIMEOUT_MS,
  MAX_HISTORY,
  MAX_MODEL_TEXT,
  MAX_STORED_MESSAGES,
  MAX_TEXT,
} from "@/lib/chat/limits";
import { splitStickerMessages, stickerToModelText } from "@/lib/chat/split";
import {
  formatSummaryChunk,
  nextSummaryChunk,
  splitSummaryOutput,
} from "@/lib/chat/summarize";
import { sleep, thinkDelayFor, typewriter } from "@/lib/chat/typing";
import { CHAT_API_BASE } from "@/lib/config";
import { getJson, setJson } from "@/lib/storage";
import type { ChatMessage, ChatStatus, ChatSummary } from "@/types/chat";

/** 摘要/记忆存储键（沿用网站 chatSummaryKey / memoriesKey 语义，App 前缀 drift_） */
function summaryKey(roleId: string): string {
  return `drift_chat_summary_${roleId}`;
}
function memoriesKey(roleId: string): string {
  return `drift_chat_memories_${roleId}`;
}

/** 无摘要的初始态（只读共享引用，更新时总是创建新对象） */
const EMPTY_SUMMARY: ChatSummary = { text: "", covered: 0 };

/** 摘要记录字段校验（缺任一字段视为损坏，回退无摘要） */
const isChatSummary = (v: unknown): boolean => {
  const s = v as Partial<ChatSummary>;
  return !!s && typeof s.text === "string" && typeof s.covered === "number";
};

function chatKey(roleId: string): string {
  return `drift_chat_${roleId}`;
}

function genId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

/** 存储上限裁剪：只保留最近 MAX_STORED_MESSAGES 条（最旧的通常已被摘要覆盖） */
function capMessages(msgs: ChatMessage[]): ChatMessage[] {
  return msgs.length > MAX_STORED_MESSAGES ? msgs.slice(-MAX_STORED_MESSAGES) : msgs;
}

/** 记忆合并去重：按行去重后追加，避免多块摘要重复提取同一记忆 */
function mergeMemories(prev: string, gained: string): string {
  if (!prev) return gained;
  const existing = new Set(prev.split("\n").map((s) => s.trim()).filter(Boolean));
  const fresh = gained
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean)
    .filter((s) => !existing.has(s));
  return fresh.length ? [...existing, ...fresh].join("\n") : prev;
}

/**
 * 角色 AI 聊天（Phase D 核心对话 + D2 贴纸/摘要记忆，网站 stores/chat.ts 裁剪移植）：
 * - 直连网站已部署的 /api/chat（stream:false 非流式，RN fetch 不消费 SSE）；
 * - 站点未配置（CHAT_API_BASE 为空）/ 503 no-key / 网络异常 / 超时 → 本地回复池降级；
 * - 回复中的 [sticker: id] 由 splitStickerMessages 拆为独立贴纸消息（D2）；
 * - 长对话自动总结（/api/chat/summarize）+ 关键记忆注入，修复「失忆」（D2）；
 * - 每角色独立消息历史 + MMKV 持久化（drift_chat_<roleId> 等键）。
 * 二期扩展位：情绪 / 主动反问 / 社区上下文 / TTS / 消息编辑（网站同款按需在 state 增补）。
 */
export interface ChatState {
  messages: Record<string, ChatMessage[]>;
  status: Record<string, ChatStatus>;
  /** 对话自动总结：每角色的累积摘要（随聊天持久化，清空时重置） */
  summaries: Record<string, ChatSummary>;
  /** 角色记得的关于用户的关键记忆（跨会话持久，drift_chat_memories_<roleId>） */
  memories: Record<string, string>;
  /** 挂载时按需从 MMKV 恢复某角色（页内只跑一次） */
  restore: (roleId: string) => void;
  /** 发送消息；degraded 表示 AI 已降级为本地回复池（供错误横幅提示） */
  send: (
    roleId: string,
    text: string,
  ) => Promise<
    | { ok: true; degraded?: boolean }
    | { ok: false; reason: "bad-word" | "too-long" | "empty" }
  >;
  /** D2: 发送独立贴纸消息（表情与文字分开）；非法 sticker id 返回 ok:false */
  sendSticker: (roleId: string, stickerId: string) => Promise<{ ok: boolean; degraded?: boolean }>;
  /** 重试 AI 回复：删除该条（含同 at 贴纸拆分组），用其前文上下文重新生成并插回原位 */
  retryMessage: (roleId: string, msgId: string) => Promise<{ ok: boolean; degraded?: boolean }>;
  /** 删除任意消息（含同 at 贴纸拆分组） */
  deleteMessage: (roleId: string, msgId: string) => void;
  /** 轻量探测 AI 连通性（服务端仅检查 provider key，不调用模型） */
  probe: () => Promise<boolean>;
  /** 重置服务端就绪缓存（设置页调试：清除 no-key 记忆，下次发送重新探测） */
  resetServiceCache: () => void;
  /** 清空某角色会话（同时重置摘要与记忆） */
  clear: (roleId: string) => void;
}

/** 服务端 key 就绪缓存：首次 503 no-key 后记忆，避免每次空请求（网站同款） */
let apiReadyCache: boolean | null = null;

/** AI 回合防重入：每个角色同时只允许一个进行中的回合 */
const busyRoles = new Set<string>();

/** 对话自动总结防并发：每个角色同时只允许一个 in-flight 提取请求（fire-and-forget） */
const summarizingRoles = new Set<string>();

/** 带超时的 fetch（AbortController + setTimeout；RN fetch 支持 signal） */
async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export const useChatStore = create<ChatState>()((set, get) => {
  /** 更新某角色消息列表并持久化 */
  const commitMessages = (roleId: string, msgs: ChatMessage[]) => {
    const capped = capMessages(msgs);
    set((s) => ({ messages: { ...s.messages, [roleId]: capped } }));
    setJson(chatKey(roleId), capped);
  };

  /** 更新某角色摘要并持久化 */
  const commitSummary = (roleId: string, summary: ChatSummary) => {
    set((s) => ({ summaries: { ...s.summaries, [roleId]: summary } }));
    setJson(summaryKey(roleId), summary);
  };

  /**
   * 对话自动总结：达到阈值后异步提取新的一块早期对话并增量追加进摘要。
   * fire-and-forget 不阻塞消息发送；失败（503 no-key / 网络）不推进 covered，
   * 下次发送自动重试；提取为空仅推进 covered（不发空摘要）。静默失败，不影响聊天本身。
   */
  const maybeSummarize = async (roleId: string) => {
    if (!CHAT_API_BASE || apiReadyCache === false) return;
    if (summarizingRoles.has(roleId)) return;
    const msgs = get().messages[roleId] ?? [];
    const summary = get().summaries[roleId] ?? EMPTY_SUMMARY;
    const chunk = nextSummaryChunk(msgs, summary.covered);
    if (!chunk) return;

    summarizingRoles.add(roleId);
    try {
      const block = msgs.slice(chunk.start, chunk.end);
      // 整块无文本（纯贴纸）：无可提取内容，仅推进计数
      const chunkText = formatSummaryChunk(block);
      const advanced = { ...summary, covered: chunk.end };
      if (!chunkText) {
        commitSummary(roleId, advanced);
        return;
      }
      const res = await fetchWithTimeout(
        `${CHAT_API_BASE}/api/chat/summarize`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            roleId,
            messages: block.map((m) => ({
              role: m.role,
              text: m.text.length > MAX_MODEL_TEXT ? m.text.slice(0, MAX_MODEL_TEXT) : m.text,
            })),
          }),
        },
        30_000,
      );
      if (!res.ok) return; // 失败不推进，静默等下次
      const data = (await res.json().catch(() => null)) as
        | { ok?: boolean; summary?: string; memories?: string }
        | null;
      // 竞态守卫：提取期间对话被清空/再总结过（covered 已推进）则放弃本次提交
      const current = get().summaries[roleId] ?? EMPTY_SUMMARY;
      if (current.covered !== summary.covered) return;
      const { summary: gainedSummary, memories: gainedMemories } = splitSummaryOutput(
        data?.summary ?? "",
      );
      const text = gainedSummary
        ? summary.text
          ? `${summary.text}\n${gainedSummary}`
          : gainedSummary
        : summary.text;
      commitSummary(roleId, { text, covered: chunk.end });
      // 新发现的关键记忆单独累积（去重后持久化，注入「你记得的关于用户的事」）
      if (gainedMemories) {
        const merged = mergeMemories(get().memories[roleId] ?? "", gainedMemories);
        set((s) => ({ memories: { ...s.memories, [roleId]: merged } }));
        setJson(memoriesKey(roleId), merged);
      }
    } catch {
      // 网络异常：静默，不推进
    } finally {
      summarizingRoles.delete(roleId);
    }
  };

  /** 创建 AI 回复空消息（draft）；draftIndex 指定插入位置（retry 插回原位） */
  const appendDraft = (roleId: string, msgId: string, draftIndex?: number) => {
    const msgs = get().messages[roleId] ?? [];
    const draft: ChatMessage = { id: msgId, role: "assistant", text: "", at: Date.now() };
    const insert = draftIndex !== undefined && draftIndex >= 0 && draftIndex <= msgs.length;
    const next = insert
      ? [...msgs.slice(0, draftIndex), draft, ...msgs.slice(draftIndex)]
      : [...msgs, draft];
    commitMessages(roleId, next);
  };

  /** 逐字更新 draft 文本（打字机回调） */
  const setDraftText = (roleId: string, msgId: string, text: string) => {
    set((s) => ({
      messages: {
        ...s.messages,
        [roleId]: (s.messages[roleId] ?? []).map((m) => (m.id === msgId ? { ...m, text } : m)),
      },
    }));
  };

  /**
   * 收敛 AI 回复：把单条 draft 替换为「文字 + 贴纸」拆分后的消息序列（D2）。
   * 首段沿用原 msgId 与 at（引用稳定），后续段同 at（供组重试/删除识别整组）。
   */
  const finalizeReply = (roleId: string, msgId: string, full: string) => {
    const msgs = get().messages[roleId] ?? [];
    const draft = msgs.find((m) => m.id === msgId);
    if (!draft) return;
    const parts = splitStickerMessages(full || draft.text);
    const replaced: ChatMessage[] = parts.map((p, i) =>
      i === 0
        ? { ...draft, text: p.text ?? "", ...(p.sticker ? { sticker: p.sticker } : {}) }
        : {
            id: genId(),
            role: "assistant",
            text: p.text ?? "",
            at: draft.at,
            ...(p.sticker ? { sticker: p.sticker } : {}),
          },
    );
    const next = capMessages(
      (get().messages[roleId] ?? []).flatMap((m) => (m.id === msgId ? replaced : [m])),
    );
    set((s) => ({
      messages: { ...s.messages, [roleId]: next },
      status: { ...s.status, [roleId]: "idle" },
    }));
    setJson(chatKey(roleId), next);
  };

  /** 真实 LLM：POST /api/chat（stream:false）；返回是否完成（false 需降级） */
  const replyFromApi = async (
    roleId: string,
    history: ChatMessage[],
    draftIndex?: number,
  ): Promise<boolean> => {
    // 贴纸消息序列化为文本标记（route 校验 text 必填；与 AI 输出 token 同格式）
    const messages = history.slice(-MAX_HISTORY).map((m) => ({
      role: m.role,
      text: m.sticker
        ? stickerToModelText(m.sticker)
        : m.text.length > MAX_MODEL_TEXT
          ? m.text.slice(0, MAX_MODEL_TEXT)
          : m.text,
    }));
    // 非空摘要/记忆随请求携带，由服务端注入 system（retry 路径同样生效）
    const summaryText = get().summaries[roleId]?.text ?? "";
    const memoriesText = get().memories[roleId] ?? "";
    const res = await fetchWithTimeout(
      `${CHAT_API_BASE}/api/chat`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roleId,
          messages,
          stream: false,
          ...(summaryText ? { summary: summaryText } : {}),
          ...(memoriesText ? { memories: memoriesText } : {}),
        }),
      },
      FETCH_TIMEOUT_MS,
    );
    if (res.status === 503) {
      // no-key / 全部模型失败：no-key 记忆化，后续直接本地
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (data?.error === "no-key") apiReadyCache = false;
      return false;
    }
    if (!res.ok) return false;
    apiReadyCache = true;
    const data = (await res.json().catch(() => null)) as { ok?: boolean; content?: string } | null;
    const raw = data?.ok ? (data.content ?? "").trim() : "";
    // 空回复视为失败（模型池间歇空响应），降级本地，避免「发了没反应」
    if (!raw) return false;
    const msgId = genId();
    appendDraft(roleId, msgId, draftIndex);
    set((s) => ({ status: { ...s.status, [roleId]: "streaming" } }));
    // 打字机展示去贴纸标记的文本（避免 token 闪过），收敛时拆分为文字+贴纸消息
    const display = raw.replace(/\[sticker:\s*[^\]\n]{0,40}\]/g, "");
    await typewriter(display, 2, (chunk) => setDraftText(roleId, msgId, chunk));
    finalizeReply(roleId, msgId, raw);
    return true;
  };

  /** 本地降级：延迟思考 + 逐字打字机 + 贴纸拆分收敛（保证离线可聊） */
  const replyFromLocal = async (roleId: string, prompt: string, draftIndex?: number) => {
    const reply = localReply(roleId, prompt);
    await sleep(thinkDelayFor(reply));
    const msgId = genId();
    appendDraft(roleId, msgId, draftIndex);
    set((s) => ({ status: { ...s.status, [roleId]: "streaming" } }));
    const display = reply.replace(/\[sticker:\s*[^\]\n]{0,40}\]/g, "");
    await typewriter(display, 2, (chunk) => setDraftText(roleId, msgId, chunk));
    finalizeReply(roleId, msgId, reply);
  };

  /**
   * AI 回合统一入口（send / sendSticker / retryMessage 共用）：
   * thinking → 真实 LLM → 失败降级本地回复池；返回是否降级。
   */
  const startReply = async (
    roleId: string,
    history: ChatMessage[],
    draftIndex?: number,
  ): Promise<boolean> => {
    if (busyRoles.has(roleId)) return false;
    busyRoles.add(roleId);
    try {
      set((s) => ({ status: { ...s.status, [roleId]: "thinking" } }));
      const prompt = [...history].reverse().find((m) => m.role === "user")?.text ?? "";
      const degrade = async () => {
        await replyFromLocal(roleId, prompt, draftIndex);
        return true;
      };
      // 站点未配置（置空）或记忆过 no-key：直接本地
      if (!CHAT_API_BASE || apiReadyCache === false) return degrade();
      try {
        const done = await replyFromApi(roleId, history, draftIndex);
        if (!done) return degrade();
        return false;
      } catch {
        // 网络异常 / 超时 / abort：降级本地
        return degrade();
      }
    } finally {
      busyRoles.delete(roleId);
    }
  };

  return {
    messages: {},
    status: {},
    summaries: {},
    memories: {},

    restore: (roleId) => {
      if (!(roleId in get().messages)) {
        set((s) => ({
          messages: { ...s.messages, [roleId]: getJson<ChatMessage[]>(chatKey(roleId), []) },
        }));
      }
      if (!(roleId in get().summaries)) {
        const raw = getJson<ChatSummary>(summaryKey(roleId), EMPTY_SUMMARY);
        set((s) => ({
          summaries: {
            ...s.summaries,
            // 损坏记录回退无摘要（字段校验）
            [roleId]: isChatSummary(raw) ? raw : EMPTY_SUMMARY,
          },
        }));
      }
      if (!(roleId in get().memories)) {
        set((s) => ({
          memories: { ...s.memories, [roleId]: getJson<string>(memoriesKey(roleId), "") },
        }));
      }
    },

    probe: async () => {
      if (!CHAT_API_BASE) return false;
      try {
        const res = await fetchWithTimeout(
          `${CHAT_API_BASE}/api/chat`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ messages: [], probe: true }),
          },
          10_000,
        );
        if (res.ok) {
          apiReadyCache = true;
          return true;
        }
        if (res.status === 503) {
          const data = (await res.json().catch(() => null)) as { error?: string } | null;
          if (data?.error === "no-key") apiReadyCache = false;
        }
        return false;
      } catch {
        return false;
      }
    },

    send: async (roleId, text) => {
      const trimmed = text.trim();
      if (!trimmed) return { ok: false, reason: "empty" };
      if (trimmed.length > MAX_TEXT) return { ok: false, reason: "too-long" };
      if (!isSafeText(trimmed).ok) return { ok: false, reason: "bad-word" };

      const userMsg: ChatMessage = { id: genId(), role: "user", text: trimmed, at: Date.now() };
      commitMessages(roleId, [...(get().messages[roleId] ?? []), userMsg]);
      // 后台触发对话总结（fire-and-forget，不阻塞本轮回复）
      void maybeSummarize(roleId);
      const degraded = await startReply(roleId, [...(get().messages[roleId] ?? [])]);
      return { ok: true, degraded };
    },

    sendSticker: async (roleId, stickerId) => {
      // 防御：picker 只传合法 id；未知 id 静默拒绝（同网站 stickerOf 校验）
      if (!stickerOf(stickerId)) return { ok: false };
      const userMsg: ChatMessage = {
        id: genId(),
        role: "user",
        text: "",
        at: Date.now(),
        sticker: stickerId,
      };
      commitMessages(roleId, [...(get().messages[roleId] ?? []), userMsg]);
      void maybeSummarize(roleId);
      const degraded = await startReply(roleId, [...(get().messages[roleId] ?? [])]);
      return { ok: true, degraded };
    },

    retryMessage: async (roleId, msgId) => {
      const msgs = get().messages[roleId] ?? [];
      const idx = msgs.findIndex((m) => m.id === msgId);
      // 仅 AI 消息可重试
      if (idx < 0 || msgs[idx].role !== "assistant") return { ok: false };
      // 拆分组：目标所在同 at 连续 assistant 消息段（前后双向扩展，任一组员触发整组）
      let start = idx;
      while (start - 1 >= 0 && msgs[start - 1].role === "assistant" && msgs[start - 1].at === msgs[idx].at) {
        start -= 1;
      }
      let end = idx;
      while (
        end + 1 < msgs.length &&
        msgs[end + 1].role === "assistant" &&
        msgs[end + 1].at === msgs[idx].at
      ) {
        end += 1;
      }
      // 整组删除（重试不改变用户输入，后续上下文仍有效），新回复插回组头位置
      commitMessages(roleId, [...msgs.slice(0, start), ...msgs.slice(end + 1)]);
      const degraded = await startReply(roleId, msgs.slice(0, start), start);
      return { ok: true, degraded };
    },

    resetServiceCache: () => {
      apiReadyCache = null;
    },

    deleteMessage: (roleId, msgId) => {
      const msgs = get().messages[roleId] ?? [];
      const idx = msgs.findIndex((m) => m.id === msgId);
      if (idx < 0) return;
      const target = msgs[idx];
      // AI 贴纸拆分组：同 at 连续 assistant 消息整组删除（前后双向；用户消息单删）
      let start = idx;
      let end = idx;
      if (target.role === "assistant") {
        while (start - 1 >= 0 && msgs[start - 1].role === "assistant" && msgs[start - 1].at === target.at) {
          start -= 1;
        }
        while (
          end + 1 < msgs.length &&
          msgs[end + 1].role === "assistant" &&
          msgs[end + 1].at === target.at
        ) {
          end += 1;
        }
      }
      const next = [...msgs.slice(0, start), ...msgs.slice(end + 1)];
      if (next.length === msgs.length) return;
      commitMessages(roleId, next);
    },

    clear: (roleId) => {
      commitMessages(roleId, []);
      // 清空对话同时清除摘要并重置记忆（全新开始）
      commitSummary(roleId, EMPTY_SUMMARY);
      set((s) => ({
        status: { ...s.status, [roleId]: "idle" },
        memories: { ...s.memories, [roleId]: "" },
      }));
      setJson(memoriesKey(roleId), "");
    },
  };
});
