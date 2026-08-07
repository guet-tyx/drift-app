import { Image } from "expo-image";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { imageSource } from "@/lib/image-map";
import { formatDuration, playlistTracks } from "@/lib/music-utils";
import { usePlayerStore } from "@/stores/player";
import type { Playlist } from "@/types/music";
import { colors, font, radius, spacing } from "@/theme";

type Props = {
  playlist: Playlist;
  /** 行点击（i 为歌单内下标） */
  onPlayAt: (index: number) => void;
};

/** 歌单曲目列表（对齐网站 PlaylistTrackList）：序号 + 封面 + 歌名/tag + 艺术家 + 时长 + 收藏 */
export function PlaylistTrackList({ playlist, onPlayAt }: Props) {
  const tracks = playlistTracks(playlist);
  const source = usePlayerStore((s) => s.source);
  const currentIndex = usePlayerStore((s) => s.currentIndex);
  const likedIds = usePlayerStore((s) => s.likedIds);
  const toggleLike = usePlayerStore((s) => s.toggleLike);

  return (
    <View style={styles.list}>
      {tracks.map((t, i) => {
        const isCurrent =
          source.type === "playlist" && source.id === playlist.id && i === currentIndex;
        const liked = likedIds.includes(t.id);
        const unplayable = t.src.length === 0;
        return (
          <Pressable
            key={t.id}
            onPress={() => onPlayAt(i)}
            disabled={unplayable}
            style={[styles.row, isCurrent && styles.rowCurrent, unplayable && styles.rowDisabled]}
          >
            <Text style={[styles.index, isCurrent && styles.indexCurrent]}>
              {isCurrent ? "♪" : String(i + 1).padStart(2, "0")}
            </Text>
            <Image source={imageSource(t.cover)} style={styles.cover} contentFit="cover" />
            <View style={styles.info}>
              <Text style={[styles.name, isCurrent && styles.nameCurrent]} numberOfLines={1}>
                {t.t}
              </Text>
              <Text style={styles.sub} numberOfLines={1}>
                {t.tag} · {t.s.split("·")[0].trim()}
              </Text>
            </View>
            {unplayable ? (
              <Text style={styles.unplayable}>无法播放</Text>
            ) : (
              <Text style={styles.dur}>{formatDuration(t.duration)}</Text>
            )}
            <Pressable
              onPress={(e) => {
                e.stopPropagation();
                toggleLike(t.id);
              }}
              hitSlop={10}
              style={styles.likeBtn}
            >
              <Text style={styles.likeText}>{liked ? "❤️" : "🤍"}</Text>
            </Pressable>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 2,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: 8,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
  },
  rowCurrent: {
    backgroundColor: colors.panel,
    borderColor: colors.linePanel,
    borderWidth: 1,
  },
  rowDisabled: {
    opacity: 0.45,
  },
  index: {
    width: 26,
    color: colors.ink3,
    fontSize: font.sm,
    fontVariant: ["tabular-nums"],
    textAlign: "center",
  },
  indexCurrent: {
    color: colors.pinkBright,
    fontWeight: "700",
  },
  cover: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
  },
  info: {
    flex: 1,
  },
  name: {
    color: colors.ink2,
    fontSize: font.sm,
  },
  nameCurrent: {
    color: colors.ink,
    fontWeight: "600",
  },
  sub: {
    color: colors.ink3,
    fontSize: font.xs,
    marginTop: 1,
  },
  unplayable: {
    color: colors.ink3,
    fontSize: font.xs,
  },
  dur: {
    color: colors.ink3,
    fontSize: font.xs,
    fontVariant: ["tabular-nums"],
  },
  likeBtn: {
    width: 28,
    alignItems: "center",
  },
  likeText: {
    fontSize: font.md,
  },
});