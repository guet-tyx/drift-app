import { Image } from "expo-image";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { imageSource } from "@/lib/image-map";
import { playlistTracks } from "@/lib/music-utils";
import { usePlayerStore } from "@/stores/player";
import type { Playlist } from "@/types/music";
import { colors, font, glow, radius, spacing } from "@/theme";

type Props = {
  playlist: Playlist;
  /** 推荐区大卡变体（封面下带「▶ 播放」条） */
  featured?: boolean;
};

/** 歌单卡片（网格/推荐横滑共用）：封面 + 角标 + 名称 + 统计 + 快速播放 */
export function PlaylistCard({ playlist, featured = false }: Props) {
  const playQueue = usePlayerStore((s) => s.playQueue);
  const count = playlistTracks(playlist).length;

  const onOpen = () => router.push(`/playlist/${playlist.id}`);
  const onPlay = () => {
    playQueue(playlistTracks(playlist), { type: "playlist", id: playlist.id });
    router.push("/player");
  };

  return (
    <Pressable
      onPress={onOpen}
      style={({ pressed }) => [
        styles.card,
        featured && styles.cardFeatured,
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.coverWrap}>
        <Image
          source={imageSource(playlist.cover)}
          style={styles.cover}
          contentFit="cover"
          transition={200}
        />
        {playlist.ribbon ? (
          <View style={[styles.ribbon, playlist.ribbon.gold && styles.ribbonGold]}>
            <Text style={styles.ribbonText}>{playlist.ribbon.label}</Text>
          </View>
        ) : null}
        {featured ? (
          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              onPlay();
            }}
            style={({ pressed }) => [styles.featuredPlay, pressed && styles.pressed]}
          >
            <Text style={styles.featuredPlayText}>▶ 播放</Text>
          </Pressable>
        ) : (
          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              onPlay();
            }}
            hitSlop={10}
            style={({ pressed }) => [styles.playBtn, pressed && styles.pressed]}
          >
            <Text style={styles.playIcon}>▶</Text>
          </Pressable>
        )}
      </View>
      <Text style={styles.name} numberOfLines={1}>
        {playlist.name.replace(/^\S+\s/, "")}
      </Text>
      <Text style={styles.meta} numberOfLines={1}>
        {count} 首 · {playlist.meta.plays}播放
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: colors.panel,
    borderColor: colors.linePanel,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.sm,
    shadowColor: glow.cyan,
    shadowOpacity: 0.18,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 0 },
    elevation: 4,
  },
  cardFeatured: {
    width: 200,
    flex: 0,
  },
  pressed: { opacity: 0.8 },
  coverWrap: {
    position: "relative",
    marginBottom: spacing.sm,
  },
  cover: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: radius.md,
  },
  ribbon: {
    position: "absolute",
    top: 6,
    left: 6,
    backgroundColor: colors.pink,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  ribbonGold: {
    backgroundColor: colors.gold,
  },
  ribbonText: {
    color: "#fff",
    fontSize: font.xs,
    fontWeight: "700",
  },
  playBtn: {
    position: "absolute",
    right: 8,
    bottom: 8,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.pink,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: glow.pink,
    shadowOpacity: 0.5,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 0 },
    elevation: 5,
  },
  playIcon: {
    color: "#fff",
    fontSize: 14,
    marginLeft: 1,
  },
  featuredPlay: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingVertical: 6,
    backgroundColor: "rgba(251, 114, 153, 0.9)",
    alignItems: "center",
  },
  featuredPlayText: {
    color: "#fff",
    fontSize: font.sm,
    fontWeight: "700",
  },
  name: {
    color: colors.ink,
    fontSize: font.sm,
    fontWeight: "600",
    marginBottom: 2,
  },
  meta: {
    color: colors.ink3,
    fontSize: font.xs,
  },
});