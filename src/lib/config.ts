/**
 * 站点/资源配置（见 .env.example）
 * - dev（__DEV__）：走局域网 dev server，默认 http://10.0.122.184:3000；
 *   真机/模拟器换 IP 时用 EXPO_PUBLIC_DEV_SITE_BASE 覆盖，无需改代码
 * - release：走 EXPO_PUBLIC_SITE_BASE 配置的远程站点；未配置则 SITE_BASE 为空，
 *   音频源层会跳过 /music|/audio 本地路径，直接使用 tracks.ts 里的远程完整 URL（CDN 直链）
 * - ⚠️ release 必须配 https：Android release 包在 9+ 默认拦截明文 HTTP（cleartext）
 */
const DEV_SITE_BASE = process.env.EXPO_PUBLIC_DEV_SITE_BASE ?? "http://10.0.122.184:3000";
const PROD_SITE_BASE = process.env.EXPO_PUBLIC_SITE_BASE ?? "";

/** 当前生效的站点根（release 未配置远程站点时为空串） */
export const SITE_BASE = __DEV__ ? DEV_SITE_BASE : PROD_SITE_BASE;

/** 是否有可用的站点前缀来解析本地路径（有 → 源选择优先 /music|/audio 本地源） */
export function hasLocalAudioBase(): boolean {
  return SITE_BASE.length > 0;
}

/** 解析音频 URL：完整 URL 直接用；本地路径加站点前缀；无前缀时原样返回（避免拼出半截坏链） */
export function resolveAudioUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return SITE_BASE ? `${SITE_BASE}${path}` : path;
}
