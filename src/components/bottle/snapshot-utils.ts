import { trackById } from "@/lib/music-utils";
import { usePlayerStore } from "@/stores/player";
import type { TrackSnapshot } from "@/types/social";

/**
 * 播放曲目快照（漂流瓶点播）：本地曲库命中（snapshot.id）则单曲点播，
 * 未命中返回 false（调用方提示「曲库中暂无此曲」）。
 */
export function playTrackSnapshot(snap: TrackSnapshot): boolean {
  const track = trackById(snap.id ?? "");
  if (!track) return false;
  usePlayerStore.getState().playQueueAt([track], { type: "library" }, 0);
  return true;
}
