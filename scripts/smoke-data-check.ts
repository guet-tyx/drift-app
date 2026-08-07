/* P0 临时数据断言脚本（用后即删） */
import { TRACKS } from "@/data/tracks";
import { PLAYLISTS } from "@/data/playlists";
import { CHANNELS } from "@/data/channels";
import { CHARACTERS } from "@/data/character";
import { CHARACTER_LINES } from "@/data/shio-lines";
import { recommendBatch, createEmptyFmState } from "@/lib/recommend/fmEngine";

const err: string[] = [];
if (TRACKS.length !== 52) err.push(`TRACKS=${TRACKS.length}`);
if (PLAYLISTS.length !== 6) err.push(`PLAYLISTS=${PLAYLISTS.length}`);
if (CHANNELS.length !== 5) err.push(`CHANNELS=${CHANNELS.length}`);
if (CHARACTERS.length !== 4) err.push(`CHARACTERS=${CHARACTERS.length}`);
if (Object.keys(CHARACTER_LINES).length !== 4) err.push("CHARACTER_LINES 角色数异常");
for (const t of TRACKS) {
  if (!t.id || !t.t || !t.src?.length) err.push(`曲目缺字段: ${t.id ?? "?"}`);
  if (!t.cover) err.push(`曲目无封面: ${t.id}`);
}
for (const p of PLAYLISTS) if (!p.cover) err.push(`歌单无封面: ${p.id}`);
const fm = recommendBatch(createEmptyFmState(), TRACKS, 10);
if (fm.tracks.length !== 10) err.push(`FM批=${fm.tracks.length}`);
if (new Set(fm.tracks.map((t) => t.id)).size !== 10) err.push("FM批重复");
const totalDur = TRACKS.reduce((a, t) => a + (t.duration ?? 0), 0);
const line = err.length
  ? `❌ ${err.join(" | ")}`
  : `✅ SMOKE OK — ${TRACKS.length}曲 ${PLAYLISTS.length}歌单 ${CHANNELS.length}频道 ${CHARACTERS.length}角色 总时长${Math.round(totalDur / 3600)}h FM批10首不重复`;
console.log(line);
process.exit(err.length ? 1 : 0);
