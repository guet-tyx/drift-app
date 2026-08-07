import TrackPlayer from "react-native-track-player";

import type { Track } from "@/types/music";
import { localAudioBaseOk, probeLocalAudioBase, resolveAudioUrl } from "@/lib/config";
import { mapTrack, pickSourceIndex } from "./track-mapper";

/**
 * RNTP 封装层（纯函数，不 import store，避免循环依赖）。
 * 状态回写统一由 playback-service 负责；UI 只经 store 访问。
 *
 * ⚠️ 惰性 require 约定：v5 的 Capability/State/RepeatMode 等枚举在模块加载时
 * 同步读取原生模块常量（NativeModules.TrackPlayerModule），App 启动早期为 null。
 * 因此这些常量一律在 setupPlayer() 成功后再 require（原生模块已就绪）。
 *
 * ⚠️ 串行化约定：所有变更 TrackPlayer 队列/状态的操作（reset/add/skip/play/seek/音量/模式）
 * 一律经 enqueue() 排队执行——并发 reset 会破坏 RNTP 内部时间线（曾出现 buffered position
 * 变为 INT64_MIN 的卡死）。只读查询（getPlaybackState/getActiveTrack 等）可并行。
 */

type RntpModule = typeof import("react-native-track-player");

let rntp: RntpModule | null = null;
let setupPromise: Promise<void> | null = null;

/** 串行执行 TrackPlayer 变更操作（排队，失败不中断后续） */
let opChain: Promise<unknown> = Promise.resolve();
function enqueue<T>(op: () => Promise<T>): Promise<T> {
  const next = opChain.then(op, op);
  opChain = next.catch(() => undefined);
  return next;
}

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
    // 探测本地音频站点是否可达：不可达时源选择直接走 CDN/远程，避免每首歌先卡一次网络超时
    await probeLocalAudioBase();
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
  return enqueue(async () => {
    await setupPlayer();
    await TrackPlayer.reset();
    if (tracks.length === 0) return;
    srcIndexMap.clear();
    srcFallbackCount.clear();
    await TrackPlayer.add(tracks.map(mapTrack));
    // 记录每曲初始源下标（本地源优先），供多源降级从正确位置续试
    tracks.forEach((t) => srcIndexMap.set(t.id, pickSourceIndex(t)));
    await TrackPlayer.skip(Math.max(0, index));
    await TrackPlayer.play();
  });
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
  return enqueue(async () => {
    await setupPlayer();
    if (tracks.length === 0) return;
    const mapped = tracks.map(mapTrack);
    mapped[index] = { ...mapped[index], url };
    await TrackPlayer.reset();
    await TrackPlayer.add(mapped);
    await TrackPlayer.skip(Math.max(0, index));
    await TrackPlayer.play();
  });
}

/** 从零重建队列并播放（shuffle 播完重排等场景） */
export async function playQueueFromScratch(tracks: Track[]): Promise<void> {
  return enqueue(async () => {
    await setupPlayer();
    if (tracks.length === 0) return;
    await TrackPlayer.reset();
    await TrackPlayer.add(tracks.map(mapTrack));
    await TrackPlayer.play();
  });
}

export async function toggle(): Promise<void> {
  return enqueue(async () => {
    await setupPlayer();
    const { State } = module();
    const state = await TrackPlayer.getPlaybackState();
    if (state.state === State.Playing) {
      await TrackPlayer.pause();
    } else {
      await TrackPlayer.play();
    }
  });
}

export async function pause(): Promise<void> {
  return enqueue(async () => {
    await setupPlayer();
    await TrackPlayer.pause();
  });
}

export async function play(): Promise<void> {
  return enqueue(async () => {
    await setupPlayer();
    await TrackPlayer.play();
  });
}

export async function skipTo(index: number): Promise<void> {
  return enqueue(async () => {
    await setupPlayer();
    await TrackPlayer.skip(Math.max(0, index));
    await TrackPlayer.play();
  });
}

/** 让 RNTP 跳到下一首（多源失败后的兜底；同样串行化） */
export async function skipToNextTrack(): Promise<void> {
  return enqueue(async () => {
    await setupPlayer();
    await TrackPlayer.skipToNext();
  });
}

export async function seekTo(seconds: number): Promise<void> {
  return enqueue(async () => {
    await setupPlayer();
    await TrackPlayer.seekTo(seconds);
  });
}

export async function setVolume(volume: number): Promise<void> {
  return enqueue(async () => {
    await setupPlayer();
    await TrackPlayer.setVolume(Math.min(1, Math.max(0, volume)));
  });
}

/** 播放模式 → RNTP RepeatMode（顺序循环→Queue，单曲→Track，随机→Off+JS 层） */
export async function setRepeatMode(
  mode: "order" | "loop" | "shuffle",
): Promise<void> {
  return enqueue(async () => {
    await setupPlayer();
    const { RepeatMode } = module();
    const r =
      mode === "loop"
        ? RepeatMode.Track
        : mode === "order"
          ? RepeatMode.Queue
          : RepeatMode.Off;
    await TrackPlayer.setRepeatMode(r);
  });
}

/* ---------- 多源降级：记录每曲初始源 + 降级尝试次数 ---------- */

const srcIndexMap = new Map<string, number>();
/** 每曲已降级尝试次数（相对初始源；环绕计数，保证覆盖初始源之外的全部源） */
const srcFallbackCount = new Map<string, number>();

/**
 * 取 track 的下一个可用音频源 URL（完整 URL）；全部尝试完返回 null。
 * 从初始选中源（srcIndexMap，dev 下通常是本地路径）之后按环绕顺序尝试其余源，
 * 避免「本地源排在 CDN 后面时 CDN 永远轮不到」的问题。
 */
export function nextSourceFor(trackId: string, srcs: string[]): string | null {
  if (srcs.length < 2) return null;
  const start = srcIndexMap.get(trackId) ?? 0;
  let used = srcFallbackCount.get(trackId) ?? 0;
  // 最多尝试初始源之外的 srcs.length-1 个候选
  while (used < srcs.length - 1) {
    used += 1;
    srcFallbackCount.set(trackId, used);
    const idx = (start + used) % srcs.length;
    // 本地路径仅当本地站点探测可达时才尝试，避免在已知不可达的源站上浪费连接超时
    if (srcs[idx].startsWith("/") && !localAudioBaseOk()) continue;
    const url = resolveAudioUrl(srcs[idx]);
    // 无站点 base 时本地路径无法解析成可播放 URL → 跳过，继续下一候选
    if (!url.startsWith("/")) return url;
  }
  return null;
}

/** 重置某曲的降级进度（网络瞬断后重试主源用） */
export function resetFallbackFor(trackId: string): void {
  srcFallbackCount.delete(trackId);
}