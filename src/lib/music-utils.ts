import { TRACKS } from "@/data/tracks";
import type { Track } from "@/types/music";

/** 按 id 顺序解析曲目（歌单/频道共用；缺失 id 安全跳过） */
export function tracksByIds(ids: string[]): Track[] {
  return ids
    .map((id) => TRACKS.find((t) => t.id === id))
    .filter((t): t is Track => t != null);
}
