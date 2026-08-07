import { useEffect, useRef, useState } from "react";

import { hostLinesOf, pickLine, type HostTrigger } from "@/data/host-lines";
import { usePlayerStore } from "@/stores/player";

/** 每 3 首曲目触发一次介绍 */
const PER3_COUNT = 3;
/** 60 秒无操作触发 idle */
const IDLE_MS = 60_000;

interface HostBubbleState {
  text: string | null;
  trigger: HostTrigger | null;
  bubbleKey: number;
}

/**
 * 主持人台词气泡触发（对齐网站 useHostTrigger，删去 TTS 分支）：
 * - enter：频道切换（非首次挂载）
 * - per3：连续播放满 3 首
 * - idle：暂停 60s 无操作触发一次
 * hostBubbleOn 关闭时全部短路。
 * ⚠️ TTS 语音播报（hostVoiceOn）依赖 D2，接入时在 showLine 尾部添加 speak 调用。
 */
export function useHostTrigger() {
  const channelId = usePlayerStore((s) => s.channelId);
  const currentIndex = usePlayerStore((s) => s.currentIndex);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const hostBubbleOn = usePlayerStore((s) => s.hostBubbleOn);

  const [state, setState] = useState<HostBubbleState>({
    text: null,
    trigger: null,
    bubbleKey: 0,
  });

  // 触发核心（供各时机复用）：取台词并显示
  const showLine = (channelId: string, trigger: HostTrigger) => {
    const host = hostLinesOf(channelId);
    if (!host) return;
    const line = pickLine(host.lines[trigger]);
    if (!line) return;
    setState((s) => ({
      text: line,
      trigger,
      bubbleKey: s.bubbleKey + 1,
    }));
  };

  // enter：频道切换
  const prevChannelRef = useRef<string | null>(channelId);
  useEffect(() => {
    if (!hostBubbleOn) return;
    if (channelId && channelId !== prevChannelRef.current) {
      showLine(channelId, "enter");
    }
    prevChannelRef.current = channelId;
  }, [channelId, hostBubbleOn]);

  // per3：连续曲目计数（频道变化/暂停/关开关均清零）
  const prevIndexRef = useRef(currentIndex);
  const per3ChannelRef = useRef<string | null>(channelId);
  const trackCountRef = useRef(0);
  useEffect(() => {
    if (!hostBubbleOn || !isPlaying) {
      trackCountRef.current = 0;
      prevIndexRef.current = currentIndex;
      return;
    }
    if (channelId !== per3ChannelRef.current) {
      // 换频道：连续计数清零，且本次 index 变化不计入
      trackCountRef.current = 0;
      per3ChannelRef.current = channelId;
      prevIndexRef.current = currentIndex;
      return;
    }
    if (currentIndex !== prevIndexRef.current) {
      trackCountRef.current += 1;
      if (trackCountRef.current >= PER3_COUNT && channelId) {
        showLine(channelId, "per3");
        trackCountRef.current = 0;
      }
    }
    prevIndexRef.current = currentIndex;
  }, [currentIndex, isPlaying, channelId, hostBubbleOn]);

  // idle：60s 无操作（isPlaying 静止）触发一次
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!hostBubbleOn || isPlaying) {
      if (idleTimerRef.current !== null) clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
      return;
    }
    if (idleTimerRef.current !== null) return;
    if (!channelId) return;
    idleTimerRef.current = setTimeout(() => {
      showLine(channelId, "idle");
      idleTimerRef.current = null;
    }, IDLE_MS);
    return () => {
      if (idleTimerRef.current !== null) clearTimeout(idleTimerRef.current);
    };
  }, [isPlaying, channelId, hostBubbleOn]);

  // 清理计时器（卸载）
  useEffect(() => {
    return () => {
      if (idleTimerRef.current !== null) clearTimeout(idleTimerRef.current);
    };
  }, []);

  return {
    ...state,
    visible: hostBubbleOn && state.text !== null,
    close: () => setState((s) => ({ ...s, text: null })),
  };
}