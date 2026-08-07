/**
 * Supabase 匿名客户端（Phase C 社区功能，与网站共用同一项目）
 * - RN 环境适配：url-polyfill 提供 URL/URLSearchParams（纯 JS）；auth storage 用
 *   MMKV 同步接口。auth flow 保持默认 implicit 匿名登录，不经 PKCE/crypto，无需
 *   引入任何原生加密模块（旧 dev build 可直接运行）。
 * - 双门槛：env 缺失 → getSupabase() null（整站本地模拟模式）；
 *   环境会话建立失败 → 静默降级，调用方走本地分支（离线可玩）。
 * - 降级为限期冷却（DEGRADE_TTL_MS）而非全会话永久：网络瞬时抖动（冷启动/
 *   模拟器 DNS 偶发失败）冷却结束后自动重试云端，无需重启 App。
 */
import "react-native-url-polyfill/auto";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { storage } from "@/lib/storage";

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

let client: SupabaseClient | null = null;
/** 匿名登录进行中缓存（并发共享同一 Promise）；失败不永久缓存，转限期冷却 */
let sessionReady: Promise<boolean> | null = null;
/** 降级冷却截止时间戳；0 = 未降级 */
let degradedUntil = 0;

/** 降级冷却时长：瞬时抖动后 2 分钟自动重试云端（避免重试风暴的同时不锁死全会话） */
export const DEGRADE_TTL_MS = 120_000;

/** 统一降级入口：限期冷却 + 清掉会话缓存（冷却结束重新走登录链路） */
function markDegraded(reason: string): void {
  degradedUntil = Date.now() + DEGRADE_TTL_MS;
  sessionReady = null;
  if (__DEV__) {
    console.warn(`[drift/supabase] 云端降级 ${DEGRADE_TTL_MS / 1000}s（自动恢复）：${reason}`);
  }
}

/** MMKV 同步字符串接口满足 StorageAdapter（getItem/setItem/removeItem）约定 */
const mmkvStorageAdapter = {
  getItem: (key: string) => storage.getString(key) ?? null,
  setItem: (key: string, value: string) => storage.set(key, value),
  removeItem: (key: string) => void storage.remove(key),
};

/** 懒加载单例；env 未配置返回 null（对应网站 getSupabase() 语义） */
export function getSupabase(): SupabaseClient | null {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return null;
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        storage: mmkvStorageAdapter,
        // 离线优先 App：不开常驻 token 刷新定时器（网络反复挂起时易触发 JS 定时器
        // 回调崩溃）；会话过期由 RPC 401 → withCloud 自动降级本地兜底
        autoRefreshToken: false,
        persistSession: true,
        // RN 无浏览器地址栏，禁用 URL 会话检测
        detectSessionInUrl: false,
        // 匿名登录不需要重定向/OTP，implicit 免 PKCE（避免 crypto 原生依赖）
        flowType: "implicit",
      },
    });
  }
  return client;
}

/** env 是否就绪（仅凭配置；会话是否可用另见 ensureAnonSession） */
export function isSupabaseReady(): boolean {
  return getSupabase() !== null;
}

/** 匿名登录（网站 ensureAnonSession 移植）：成功 true；失败 false（进限期冷却） */
export function ensureAnonSession(): Promise<boolean> {
  if (!isSupabaseReady()) return Promise.resolve(false);
  // 冷却期内不打登录接口（resolveSupabaseClient 已短路，此处防直调绕过）
  if (Date.now() < degradedUntil) return Promise.resolve(false);
  if (!sessionReady) {
    sessionReady = (async () => {
      const sb = getSupabase();
      if (!sb) return false;
      try {
        const {
          data: { session },
        } = await sb.auth.getSession();
        if (!session) {
          const { error } = await sb.auth.signInAnonymously();
          if (error) {
            markDegraded(`匿名登录失败: ${error.message}`);
            return false;
          }
        }
        // sailors 行是写入类 RPC 的前置（launch_bottle 从中读 anon_mark 写瓶，
        // 缺行 → 23502 not-null）；网站由 getOrCreateSailor 保证，App 移植时
        // 遗漏，此处幂等补齐（get_or_create 语义，重复调用无副作用）
        const { error: sailorErr } = await sb.rpc("get_or_create_sailor");
        if (sailorErr) {
          markDegraded(`sailor 身份建立失败: ${sailorErr.message}`);
          return false;
        }
        return true;
      } catch (e) {
        // 离线/网络失败：降级冷却，冷却结束后自动重试（不再锁死全会话）
        markDegraded(`会话建立异常: ${e instanceof Error ? e.message : String(e)}`);
        return false;
      }
    })();
  }
  return sessionReady;
}

/** 云端可用才返回 client（env + 匿名会话双门槛）；降级冷却期/失败返回 null → 调用方走本地分支 */
export async function resolveSupabaseClient(): Promise<SupabaseClient | null> {
  if (!isSupabaseReady()) return null;
  const now = Date.now();
  if (now < degradedUntil) return null;
  if (degradedUntil > 0) {
    degradedUntil = 0;
    if (__DEV__) console.warn("[drift/supabase] 冷却结束，重试云端链路");
  }
  const ok = await ensureAnonSession();
  return ok ? getSupabase() : null;
}

/** 云端网络异常时标记限期降级：冷却期内走本地分支，结束后自动重试云端 */
export function degradeCloud(reason = "RPC 网络异常"): void {
  markDegraded(reason);
}

/** 诊断用：当前是否处于降级冷却期 */
export function isCloudDegraded(): boolean {
  return Date.now() < degradedUntil;
}
