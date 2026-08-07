import { Image } from "expo-image";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { imageSource } from "@/lib/image-map";
import type { TrackSnapshot } from "@/types/social";
import { colors, font, radius, spacing } from "@/theme";

type Props = {
  snap: TrackSnapshot;
  onPlay: () => void;
};

/** 曲目快照行（漂流卡片/热榜共用）：小封面 + 曲名/来源行 + 标签 + 播放键 */
export function SnapshotTrackRow({ snap, onPlay }: Props) {
  const src = imageSource(snap.cover);
  return (
    <View style={styles.row}>
      {src ? (
        <Image source={src} style={styles.cover} contentFit="cover" transition={150} />
      ) : (
        <View style={[styles.cover, styles.coverFallback]}>
          <Text style={styles.fallbackIcon}>🎵</Text>
        </View>
      )}
      <View style={styles.info}>
        <Text style={styles.t} numberOfLines={1}>
          {snap.t}
        </Text>
        <Text style={styles.s} numberOfLines={1}>
          {snap.s}
        </Text>
      </View>
      <View style={styles.tagWrap}>
        <Text style={styles.tag} numberOfLines={1}>
          {snap.tag}
        </Text>
      </View>
      <Pressable
        onPress={onPlay}
        hitSlop={10}
        style={({ pressed }) => [styles.playBtn, pressed && styles.pressed]}
      >
        <Text style={styles.playIcon}>▶</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.panel2,
    borderRadius: radius.md,
    padding: spacing.sm,
    marginTop: spacing.sm,
  },
  cover: {
    width: 40,
    height: 40,
    borderRadius: radius.sm,
    backgroundColor: colors.space,
  },
  coverFallback: {
    alignItems: "center",
    justifyContent: "center",
    borderColor: colors.line,
    borderWidth: 1,
  },
  fallbackIcon: { fontSize: font.md },
  info: { flex: 1 },
  t: { color: colors.ink, fontSize: font.base, fontWeight: "600" },
  s: { color: colors.ink3, fontSize: font.xs, marginTop: 1 },
  tagWrap: {
    backgroundColor: colors.line2,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    maxWidth: 72,
  },
  tag: { color: colors.ice, fontSize: font.xs },
  playBtn: {
    width: 28,
    height: 28,
    borderRadius: radius.pill,
    backgroundColor: colors.pink,
    alignItems: "center",
    justifyContent: "center",
  },
  playIcon: { color: "#0B1020", fontSize: font.xs, fontWeight: "800", marginLeft: 1 },
  pressed: { opacity: 0.7 },
});
