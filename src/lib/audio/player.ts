import TrackPlayer from "react-native-track-player";

import type { Track } from "@/types/music";
import { resolveAudioUrl } from "@/lib/config";
import { mapTrack, pickSourceIndex } from "./track-mapper";

/**
 * RNTP 封装层（纯函数，不 import store，避免循环依赖）。
 * 状态回写统一由 playback-service 负责；UI 只经 store 访问。
 *
 * ⚠️ 惰性 require 约定：v5 的 Capability/State/RepeatMode 等枚举在模块加载时
 * 同步读取原生模块常量（NativeModules.TrackPlayerModule），App 启动早期为 null。
 * 因此这些常量一律在 setupPlayer() 成功后再 require（原生模块已就绪）。
 */

type RntpModule = typeof import("react-native-track-player");

let rntp: RntpModule | null = null;
let setupPromise: Promise<void> | null = null;

/** 幂等初始化（根布局调用一次）；成功后缓存模块命名空间供惰性常量使用 */
export async function setupPlayer(): Promise<void> {
  if (setupPromise) return setupPromise;
  setupPromise = (async () => {
    await TrackPlayer.setupPlayer({ autoHandleInterruptions: true });
    // 原生模块已就绪，此时求值枚举不会为 null
    rntp = await import("react-native-track-player");
    const { AppKilledPlaybackBehavior, Capability } = rntp;
    await TrackPlayer.updateOptions({
      android: {
        appKilledPlaybackBehavior: AppKilledPlaybackBehavior.ContinuePlayback,
      },
      capabilities: [
        Capability.Play,
        Capability.Pause,
        Capability.SkipToNext,
        Capability.SkipToPrevious,
        Capability.SeekTo,
        Capability.Stop,
      ],
      notificationCapabilities: [Capability.Play, Capability.Pause, Capability.SkipToNext],
      progressUpdateEventInterval: 1,
    });
  })();
  return setupPromise;
}

/** 惰性取模块命名空间（须在 setupPlayer 成功后调用） */
function module(): RntpModule {
  if (!rntp) throw new Error("TrackPlayer 未初始化，请先调用 setupPlayer()");
  return rntp;
}

/** 替换队列并从 index 播放（歌单/频道共用入口） */
export async function loadQueue(tracks: Track[], index: number): Promise<void> {
  await setupPlayer();
  await TrackPlayer.reset();
  if (tracks.length === 0) return;
  srcIndexMap.clear();
  await TrackPlayer.add(tracks.map(mapTrack));
  // 记录每曲当前源下标（本地源优先），供多源降级从正确位置续试
  tracks.forEach((t) => srcIndexMap.set(t.id, pickSourceIndex(t)));
  await TrackPlayer.skip(Math.max(0, index));
  await TrackPlayer.play();
}

/**
 * 重建整个队列并在 index 处用覆盖 URL 播放（多源降级专用）。
 * 直接改已加载轨道的 url 不保证重新加载媒体源，reset 重建更可靠。
 */
export async function reloadQueueWithUrl(
  tracks: Track[],
  index: number,
  url: string,
): Promise<void> {
  await setupPlayer();
  if (tracks.length === 0) return;
  const mapped = tracks.map(mapTrack);
  mapped[index] = { ...mapped[index], url };
  await TrackPlayer.reset();
  await TrackPlayer.add(mapped);
  await TrackPlayer.skip(Math.max(0, index));
  await TrackPlayer.play();
}

export async function toggle(): Promise<void> {
  await setupPlayer();
  const { State } = module();
  const state = await TrackPlayer.getPlaybackState();
  if (state.state === State.Playing) {
    await TrackPlayer.pause();
  } else {
    await TrackPlayer.play();
  }
}

export async function pause(): Promise<void> {
  await setupPlayer();
  await TrackPlayer.pause();
}

export async function play(): Promise<void> {
  await setupPlayer();
  await TrackPlayer.play();
}

export async function skipTo(index: number): Promise<void> {
  await setupPlayer();
  await TrackPlayer.skip(index);
  await TrackPlayer.play();
}

export async function seekTo(seconds: number): Promise<void> {
  await setupPlayer();
  await TrackPlayer.seekTo(seconds);
}

export async function setVolume(volume: number): Promise<void> {
  await setupPlayer();
  await TrackPlayer.setVolume(Math.min(1, Math.max(0, volume)));
}

/** 播放模式 → RNTP RepeatMode（顺序循环→Queue，单曲→Track，随机→Off+JS 层） */
export async function setRepeatMode(
  mode: "order" | "loop" | "shuffle",
): Promise<void> {
  await setupPlayer();
  const { RepeatMode } = module();
  const r =
    mode === "loop"
      ? RepeatMode.Track
      : mode === "order"
        ? RepeatMode.Queue
        : RepeatMode.Off;
  await TrackPlayer.setRepeatMode(r);
}

/* ---------- 多源降级：记录每曲当前 src 下标 ---------- */

const srcIndexMap = new Map<string, number>();

/** 取 track 的下一个可用音频源 URL（完整 URL）；全部尝试完返回 null */
export function nextSourceFor(trackId: string, srcs: string[]): string | null {
  if (srcs.length < 2) return null;
  const current = srcIndexMap.get(trackId) ?? 0;
  const next = current + 1;
  if (next >= srcs.length) return null;
  srcIndexMap.set(trackId, next);
  const url = resolveAudioUrl(srcs[next]);
  // 无站点 base 时本地路径无法解析成可播放 URL → 直接判失败，避免空转一次错误
  if (url.startsWith("/")) return null;
  return url;
}
