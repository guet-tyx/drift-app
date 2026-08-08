/** 聊天消息/文本上限（移植网站 src/lib/chat/limits.ts 相关项，与 route 约定一致） */

/** 发送给模型的历史条数上限（约 12 轮对话，配合摘要防失忆） */
export const MAX_HISTORY = 24;
/** 单条用户文本长度上限 */
export const MAX_TEXT = 200;
/**
 * 单条消息发送给模型前的截断上限：历史里的 AI 回复可能超过 200 字（persona 允许推荐达 200+），
 * 超限截断而非拒绝，避免一条长回复导致后续请求持续异常、永久降级本地池。
 */
export const MAX_MODEL_TEXT = 500;
/** 聊天消息 MMKV 存储上限（防无限增长；裁剪最旧消息，最旧通常已被摘要覆盖） */
export const MAX_STORED_MESSAGES = 300;
/** 单次 /api/chat 请求首字节超时（模型池慢响应兜底；超时即降级本地回复池） */
export const FETCH_TIMEOUT_MS = 45_000;
/** 对话自动总结（D2）：首次触发所需总消息数（约 10 轮） */
export const MIN_SUMMARY_MSGS = 20;
/** 对话自动总结（D2）：每次提取的消息块大小 */
export const SUMMARY_CHUNK = 10;
/** TTS 朗读（D3）：单条文本长度上限（超长不朗读，体验差） */
export const MAX_TTS_TEXT = 500;
/** TTS 朗读（D3）：音频文件缓存条数上限（LRU 淘汰） */
export const TTS_CACHE_MAX = 50;
