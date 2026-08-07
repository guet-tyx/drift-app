import { Asset } from "expo-asset";

import type { Track } from "@/types/music";
import { imageSource } from "@/lib/image-map";
import { hasLocalAudioBase, localAudioBaseOk, resolveAudioUrl } from "@/lib/config";

/** RNTP Track 形状（react-native-track-player 的 Track 类型） */
export interface RntpTrack {
  id: string;
  url: string;
  title: string;
  artist: string;
  artwork?: string;
  duration?: number;
}

/**
 * 选取播放源：
 * - 有站点 base（dev 联调 / release 已接入远程站点）→ 优先本地路径（SITE_BASE 同源）；
 * - 无 base（release 未配置站点）→ 直接选首个完整 URL（CDN/SoundHelix 直链），
 *   跳过会解析成坏链的本地路径，保证 release 包开箱即可播放。
 * 返回选中源在 src[] 中的下标（供降级起点记录）。
 */
export function pickSourceIndex(track: Track): number {
  if (hasLocalAudioBase() && localAudioBaseOk()) {
    const localIdx = track.src.findIndex((s) => s.startsWith("/"));
    if (localIdx >= 0) return localIdx;
  }
  const absoluteIdx = track.src.findIndex((s) => /^https?:\/\//i.test(s));
  return absoluteIdx >= 0 ? absoluteIdx : 0;
}

/** 封面资源模块 → 可被 RNTP 使用的 file:// URI（锁屏/通知 artwork） */
export function artworkUri(webPath: string | undefined): string | undefined {
  if (!webPath) return undefined;
  const mod = imageSource(webPath);
  if (mod == null) return undefined;
  try {
    return Asset.fromModule(mod).uri;
  } catch {
    return undefined;
  }
}

/** 网站 Track → RNTP Track（本地源优先，多源降级由 playback-service 轮询） */
export function mapTrack(track: Track): RntpTrack {
  return {
    id: track.id,
    url: resolveAudioUrl(track.src[pickSourceIndex(track)]),
    title: track.t,
    artist: track.s,
    artwork: artworkUri(track.cover),
    duration: track.duration,
  };
}
