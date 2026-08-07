import type { SupabaseClient } from "@supabase/supabase-js";

import { degradeCloud, resolveSupabaseClient } from "@/lib/supabase/core";

/**
 * 云端执行包装（Phase C）：env+匿名会话就绪走 RPC；否则走本地分支。
 * 网络异常（离线/域名不可达等 fetch 抛错）时自动降级本地分支，
 * 进入限期冷却（degradeCloud，见 supabase/core.ts），冷却结束后自动重试云端，
 * 保证离线可玩且不锁死全会话。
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
  } catch (e) {
    // 网络层异常：限期降级走本地，冷却结束后自动重试（避免每次等待超时）
    degradeCloud(`RPC 抛错: ${e instanceof Error ? e.message : String(e)}`);
    return local();
  }
}
