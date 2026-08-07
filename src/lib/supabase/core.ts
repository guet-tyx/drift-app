/**
 * Supabase 匿名客户端（Phase C 社区功能，与网站共用同一项目）
 * - RN 环境适配：url-polyfill 提供 URL/URLSearchParams（纯 JS）；auth storage 用
 *   MMKV 同步接口。auth flow 保持默认 implicit 匿名登录，不经 PKCE/crypto，无需
 *   引入任何原生加密模块（旧 dev build 可直接运行）。
 * - 双门槛：env 缺失 → getSupabase() null（整站本地模拟模式）；
 *   环境会话建立失败 → 静默降级，调用方走本地分支（离线可玩）。
 */
import "react-native-url-polyfill/auto";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { storage } from "@/lib/storage";

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

let client: SupabaseClient | null = null;
/** 匿名登录结果缓存（模块级一次；失败本会话内不再重试，直接本地模式） */
let sessionReady: Promise<boolean> | null = null;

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

/** 匿名登录（网站 ensureAnonSession 移植）：成功 true；失败 false（静默降级） */
export function ensureAnonSession(): Promise<boolean> {
  if (!isSupabaseReady()) return Promise.resolve(false);
  if (!sessionReady) {
    sessionReady = (async () => {
      const sb = getSupabase();
      if (!sb) return false;
      const {
        data: { session },
      } = await sb.auth.getSession();
      if (session) return true;
      try {
        const { error } = await sb.auth.signInAnonymously();
        return !error;
      } catch {
        // 离线/网络失败：静默降级本地模拟模式
        return false;
      }
    })().catch(() => false);
  }
  return sessionReady;
}

/** 云端可用才返回 client（env + 匿名会话双门槛）；失败返回 null → 调用方走本地分支 */
export async function resolveSupabaseClient(): Promise<SupabaseClient | null> {
  if (!isSupabaseReady()) return null;
  const ok = await ensureAnonSession();
  return ok ? getSupabase() : null;
}

/** 云端网络异常时标记降级：本会话内后续调用直接走本地分支（不重复失败） */
export function degradeCloud(): void {
  sessionReady = Promise.resolve(false);
}
