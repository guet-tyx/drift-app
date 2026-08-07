import { Image } from "expo-image";
import { router } from "expo-router";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";

import { SectionHead } from "@/components/shared/SectionHead";
import { PLAYLISTS } from "@/data/playlists";
import { imageSource } from "@/lib/image-map";
import { tracksByIds } from "@/lib/music-utils";
import { usePlayerStore } from "@/stores/player";
import { colors, font, glow, radius, spacing } from "@/theme";

/** 首页歌单横滑（点击 → 播放该歌单 + 打开全屏播放器） */
export function PlaylistRail() {
  const playQueue = usePlayerStore((s) => s.playQueue);

  const onPlay = (id: string) => {
    const pl = PLAYLISTS.find((p) => p.id === id);
    if (!pl) return;
    playQueue(tracksByIds(pl.trackIds), { type: "playlist", id: pl.id });
    router.push("/player");
  };

  return (
    <View style={styles.wrap}>
      <SectionHead title="星海歌单" subtitle="深夜 / 日系 / 学习 / 雨天，52 首全覆盖" />
      <FlatList
        data={PLAYLISTS}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.list}
        keyExtractor={(p) => p.id}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => onPlay(item.id)}
            style={({ pressed }) => [styles.card, pressed && styles.pressed]}
          >
            <Image source={imageSource(item.cover)} style={styles.cover} contentFit="cover" transition={200} />
            <Text style={styles.name} numberOfLines={1}>
              {item.name.replace(/^\S+\s/, "")}
            </Text>
            <Text style={styles.meta} numberOfLines={1}>
              {item.meta.plays}
            </Text>
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginTop: spacing.section,
  },
  list: {
    paddingHorizontal: spacing.xl,
    gap: spacing.lg,
  },
  card: {
    width: 150,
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
  pressed: { opacity: 0.75 },
  cover: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: radius.md,
    marginBottom: spacing.sm,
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
