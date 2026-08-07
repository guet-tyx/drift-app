/**
 * 站点/资源配置
 * - 音频走网站 dev server（本地联调）；上线后换成网站部署域名
 * - 模拟器经 adb reverse tcp:3000 tcp:3000 用 localhost 访问宿主机（最稳）；
 *   真机 USB 同样适用 reverse；真机局域网联调改局域网 IP（如 http://10.0.122.184:3000）
 */
export const SITE_BASE = "http://10.0.122.184:3000";

/** 解析音频 URL：本地路径（/audio|music/...）加前缀，完整 URL 直接用 */
export function resolveAudioUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${SITE_BASE}${path}`;
}
