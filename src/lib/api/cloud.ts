import type { SupabaseClient } from "@supabase/supabase-js";

import { degradeCloud, resolveSupabaseClient } from "@/lib/supabase/core";

/**
 * 云端执行包装（Phase C）：env+匿名会话就绪走 RPC；否则走本地分支。
 * 网络异常（离线/域名不可达等 fetch 抛错）时自动降级本地分支，
 * 并标记本会话内不再尝试云端（degradeCloud），保证离线可玩。
 * 服务端返回的业务 error 仍以服务端为准（不降级，避免数据分叉）。
 */
export async function withCloud<T>(
  fn: (sb: SupabaseClient) => Promise<T>,
  local: () => T | Promise<T>,
): Promise<T> {
  const sb = await resolveSupabaseClient();
  if (!sb) return local();
  try {
    return await fn(sb);
  } catch {
    // 网络层异常：降级本地，后续调用直接本地（避免每次等待超时）
    degradeCloud();
    return local();
  }
}
