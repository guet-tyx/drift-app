/** AI 角色聊天（Phase D，移植网站 src/types/chat.ts 裁剪版：去贴纸字段） */

export interface ChatMessage {
  /** 稳定 id（列表 key / 重试定位用） */
  id: string;
  role: "user" | "assistant";
  text: string;
  at: number;
  /** D2：贴纸消息（与 text 互斥；同一次回复拆出的消息共享 at，供组重试识别） */
  sticker?: string;
}

/** 聊天会话状态 */
export type ChatStatus = "idle" | "thinking" | "streaming" | "error";

/** 对话自动总结（D2，移植网站 ChatSummary）：累积摘要文本 + 已覆盖消息数 */
export interface ChatSummary {
  text: string;
  covered: number;
}
