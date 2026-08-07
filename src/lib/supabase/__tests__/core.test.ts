/**
 * Supabase 匿名客户端降级链路（限期冷却 + 自动恢复）：
 * - 会话建立失败 → 冷却期内 resolve 返回 null，不重复打网络
 * - 冷却结束 → 自动重试云端（无需重启 App）
 * - degradeCloud（RPC 网络异常）→ 同上限期冷却语义
 */
jest.mock("react-native-mmkv", () => {
  const memory = new Map<string, string>();
  return {
    createMMKV: () => ({
      getString: (key: string) => (memory.has(key) ? memory.get(key) : undefined),
      set: (key: string, value: string | number | boolean) => {
        memory.set(key, String(value));
      },
      remove: (key: string) => {
        memory.delete(key);
      },
    }),
  };
});

jest.mock("react-native-url-polyfill/auto", () => ({}));

const mockAuth = {
  getSession: jest.fn(),
  signInAnonymously: jest.fn(),
};
/** get_or_create_sailor 等会话链路 RPC（默认成功） */
const mockRpc = jest.fn();

jest.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ auth: mockAuth, rpc: mockRpc }),
}));

// env 门槛就绪（babel inline 缺失时兜底；须在 require core 之前）
process.env.EXPO_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = "sb_publishable_test";

import { DEGRADE_TTL_MS } from "@/lib/supabase/core";

type Core = {
  resolveSupabaseClient: () => Promise<unknown>;
  ensureAnonSession: () => Promise<boolean>;
  degradeCloud: (reason?: string) => void;
  isCloudDegraded: () => boolean;
  isSupabaseReady: () => boolean;
};

let core: Core;

const FAKE_SESSION = { access_token: "t", user: { id: "u" } };

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(1_000_000);
  // 模块级状态（client 单例/冷却时间戳/会话缓存）逐用例隔离
  jest.resetModules();
  core = require("@/lib/supabase/core") as Core;
  mockAuth.getSession.mockReset();
  mockAuth.signInAnonymously.mockReset();
  mockRpc.mockReset();
  mockRpc.mockResolvedValue({ data: { id: "u" }, error: null });
});

afterEach(() => {
  jest.useRealTimers();
});

describe("限期降级与自动恢复", () => {
  it("会话建立失败 → 冷却期内不重试网络", async () => {
    mockAuth.getSession.mockRejectedValue(new Error("Network request failed"));
    expect(await core.resolveSupabaseClient()).toBeNull();
    expect(mockAuth.getSession).toHaveBeenCalledTimes(1);
    expect(core.isCloudDegraded()).toBe(true);

    // 冷却期内直接短路，不再发起任何网络调用
    expect(await core.resolveSupabaseClient()).toBeNull();
    expect(mockAuth.getSession).toHaveBeenCalledTimes(1);
  });

  it("冷却结束 → 自动重试云端（无需重启）", async () => {
    mockAuth.getSession.mockRejectedValueOnce(new Error("Network request failed"));
    expect(await core.resolveSupabaseClient()).toBeNull();

    jest.setSystemTime(Date.now() + DEGRADE_TTL_MS + 1);
    mockAuth.getSession.mockResolvedValueOnce({ data: { session: FAKE_SESSION } });
    expect(await core.resolveSupabaseClient()).not.toBeNull();
    expect(core.isCloudDegraded()).toBe(false);
    expect(mockAuth.getSession).toHaveBeenCalledTimes(2);
  });

  it("degradeCloud（RPC 抛错）→ 限期冷却，结束后重走会话链路恢复", async () => {
    // 先成功建立会话（无缓存 → signInAnonymously，模拟首启）
    mockAuth.getSession.mockResolvedValueOnce({ data: { session: null } });
    mockAuth.signInAnonymously.mockResolvedValueOnce({
      data: { session: FAKE_SESSION },
      error: null,
    });
    expect(await core.resolveSupabaseClient()).not.toBeNull();

    // RPC 网络异常 → withCloud 调 degradeCloud
    core.degradeCloud("RPC 抛错: Network request failed");
    expect(core.isCloudDegraded()).toBe(true);
    expect(await core.resolveSupabaseClient()).toBeNull();

    // 冷却结束 → 凭已持久化会话直接恢复（不再重复登录）
    jest.setSystemTime(Date.now() + DEGRADE_TTL_MS + 1);
    mockAuth.getSession.mockResolvedValueOnce({ data: { session: FAKE_SESSION } });
    expect(await core.resolveSupabaseClient()).not.toBeNull();
    expect(mockAuth.signInAnonymously).toHaveBeenCalledTimes(1);
  });

  it("signInAnonymously 返回业务 error → 同样进限期冷却", async () => {
    mockAuth.getSession.mockResolvedValue({ data: { session: null } });
    mockAuth.signInAnonymously.mockResolvedValue({
      data: { user: null, session: null },
      error: { message: "rate limited" },
    });
    expect(await core.ensureAnonSession()).toBe(false);
    expect(core.isCloudDegraded()).toBe(true);
    // 冷却期内不会再次调用登录接口
    expect(await core.ensureAnonSession()).toBe(false);
    expect(mockAuth.signInAnonymously).toHaveBeenCalledTimes(1);
  });

  it("会话就绪后 resolve 复用缓存，不重复登录，sailor 补齐也只走一次", async () => {
    mockAuth.getSession.mockResolvedValue({ data: { session: FAKE_SESSION } });
    expect(await core.resolveSupabaseClient()).not.toBeNull();
    expect(await core.resolveSupabaseClient()).not.toBeNull();
    expect(mockAuth.getSession).toHaveBeenCalledTimes(1);
    expect(mockAuth.signInAnonymously).not.toHaveBeenCalled();
    expect(mockRpc).toHaveBeenCalledTimes(1);
    expect(mockRpc).toHaveBeenCalledWith("get_or_create_sailor");
  });

  it("get_or_create_sailor 失败 → 会话不就绪，进限期冷却（写入类 RPC 缺 sailors 行会 23502）", async () => {
    mockAuth.getSession.mockResolvedValue({ data: { session: FAKE_SESSION } });
    mockRpc.mockResolvedValue({ data: null, error: { message: "rpc broken" } });
    expect(await core.resolveSupabaseClient()).toBeNull();
    expect(core.isCloudDegraded()).toBe(true);
    // 冷却期内不再重试
    expect(await core.resolveSupabaseClient()).toBeNull();
    expect(mockRpc).toHaveBeenCalledTimes(1);

    // 冷却结束后重试，RPC 恢复 → 云端可用
    jest.setSystemTime(Date.now() + DEGRADE_TTL_MS + 1);
    mockRpc.mockResolvedValue({ data: { id: "u" }, error: null });
    expect(await core.resolveSupabaseClient()).not.toBeNull();
    expect(mockRpc).toHaveBeenCalledTimes(2);
  });
});
