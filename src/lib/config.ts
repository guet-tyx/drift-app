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

/**
 * AI 角色聊天的 LLM 代理站点根（Phase D）：App 直连网站已部署的 /api/chat
 * （密钥不出服务端；RN 用 stream:false 非流式模式）。默认线上站点，
 * 局域网 dev server 联调时用 EXPO_PUBLIC_CHAT_API_BASE 覆盖。
 */
export const CHAT_API_BASE =
  process.env.EXPO_PUBLIC_CHAT_API_BASE ?? "https://www.tyx66612.xin";

/** 是否有可用的站点前缀来解析本地路径（有 → 源选择优先 /music|/audio 本地源） */
export function hasLocalAudioBase(): boolean {
  return SITE_BASE.length > 0;
}

/** 解析音频 URL：完整 URL 直接用；本地路径加站点前缀；无前缀时原样返回（避免拼出半截坏链） */
export function resolveAudioUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return SITE_BASE ? `${SITE_BASE}${path}` : path;
}

/* ---------- 本地音频站点可达性探测 ---------- */

let localBaseProbe: boolean | null = null;
let probing: Promise<boolean> | null = null;

/**
 * 用 XHR（timeout 在网络层强制执行，RN fetch 的 AbortController 对挂起连接可能不中断）
 * 探测本地音频站点是否可达，结果缓存到会话。
 * dev 联调时若网站 dev server 未开，每首歌先打本地源会浪费 10s+ 网络超时；
 * 探测不可达后 pickSourceIndex 会直接改用 CDN/远程源，切歌/起播不再卡顿。
 */
function probeOnce(timeoutMs: number): Promise<boolean> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    let done = false;
    const finish = (ok: boolean) => {
      if (done) return;
      done = true;
      try {
        xhr.abort();
      } catch {
        // 忽略 abort 异常
      }
      resolve(ok);
    };
    xhr.timeout = timeoutMs;
    xhr.ontimeout = () => finish(false);
    xhr.onerror = () => finish(false);
    xhr.onreadystatechange = () => {
      if (xhr.readyState >= 2) {
        // HEADERS_RECEIVED：拿到状态码即判定可达
        finish(xhr.status >= 200 && xhr.status < 300);
      }
    };
    xhr.open("GET", `${SITE_BASE}/audio/zen.mp3`);
    xhr.send();
  });
}

export function probeLocalAudioBase(timeoutMs = 1500): Promise<boolean> {
  if (localBaseProbe != null) return Promise.resolve(localBaseProbe);
  if (probing) return probing;
  probing = probeOnce(timeoutMs).then((ok) => {
    localBaseProbe = ok;
    probing = null;
    if (__DEV__) console.log("[audio] 本地音频站点探测:", ok ? "可达" : "不可达（走 CDN/远程源）");
    return ok;
  });
  return probing;
}

/** 本地站点是否可用（未探测前视为可用，保持原有本地优先行为） */
export function localAudioBaseOk(): boolean {
  return localBaseProbe !== false;
}
