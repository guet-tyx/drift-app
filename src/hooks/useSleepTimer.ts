import { useEffect } from "react";
import { AppState } from "react-native";

import * as audio from "@/lib/audio/player";
import { usePlayerStore } from "@/stores/player";

/**
 * 定时关闭（对齐网站 SleepTimer 语义）
 * - after 模式：倒计时到期暂停（setTimeout + AppState 恢复时补检查，防后台挂起）
 * - track 模式：当前曲目结束暂停（由 playback-service 的 ActiveTrackChanged 处理）
 */
export function useSleepTimer() {
  const sleepMode = usePlayerStore((s) => s.sleepMode);
  const sleepDeadline = usePlayerStore((s) => s.sleepDeadline);
  const clearSleepTimer = usePlayerStore((s) => s.clearSleepTimer);

  // after：倒计时
  useEffect(() => {
    if (sleepMode !== "after" || sleepDeadline == null) return;
    const delay = sleepDeadline - Date.now();
    if (delay <= 0) {
      audio.pause().catch((e) => console.warn("[audio]", e));
      clearSleepTimer();
      return;
    }
    const timer = setTimeout(() => {
      audio.pause().catch((e) => console.warn("[audio]", e));
      clearSleepTimer();
    }, delay);
    return () => clearTimeout(timer);
  }, [sleepMode, sleepDeadline, clearSleepTimer]);

  // after：后台恢复时补检查（JS 定时器在后台可能被系统挂起）
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (
        state === "active" &&
        usePlayerStore.getState().sleepMode === "after" &&
        usePlayerStore.getState().sleepDeadline != null &&
        Date.now() >= usePlayerStore.getState().sleepDeadline!
      ) {
        audio.pause().catch((e) => console.warn("[audio]", e));
        usePlayerStore.getState().clearSleepTimer();
      }
    });
    return () => sub.remove();
  }, []);
}
