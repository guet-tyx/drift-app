import { createMMKV } from "react-native-mmkv";

/** 全局 MMKV 实例（对应网站 localStorage 的 drift-* 键，App 前缀一致） */
export const storage = createMMKV({ id: "drift-app" });

/** JSON 安全读写（MMKV 原生只存 string/number/bool） */
export function getJson<T>(key: string, fallback: T): T {
  const raw = storage.getString(key);
  if (raw == null) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function setJson(key: string, value: unknown): void {
  storage.set(key, JSON.stringify(value));
}
