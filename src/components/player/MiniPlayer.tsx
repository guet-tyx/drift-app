import { Image } from "expo-image";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { imageSource } from "@/lib/image-map";
import { usePlayerStore } from "@/stores/player";
import { colors, font, glow, radius, spacing } from "@/theme";

/**
 * 底部迷你播放条（常驻 Tab 上方）：封面 + 曲名 + 进度细线 + 播放/暂停
 * 点击进入全屏播放器
 */
export function MiniPlayer() {
  const track = usePlayerStore((s) => s.tracks[s.currentIndex]);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const progress = usePlayerStore((s) => s.progress);
  const toggle = usePlayerStore((s) => s.toggle);

  if (!track) return null;

  return (
    <Pressable style={({ pressed }) => [styles.wrap, pressed && styles.pressed]} onPress={() => router.push("/player")}>
      <Image source={imageSource(track.cover)} style={styles.cover} contentFit="cover" />
      <View style={styles.info}>
        <Text style={styles.title} numberOfLines={1}>
          {track.t}
        </Text>
        <Text style={styles.sub} numberOfLines={1}>
          {track.s}
        </Text>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${progress}%` }]} />
        </View>
      </View>
      <Pressable onPress={toggle} hitSlop={12} style={styles.btn}>
        <Text style={styles.btnText}>{isPlaying ? "⏸" : "▶"}</Text>
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    marginHorizontal: spacing.md,
    marginBottom: spacing.sm,
    padding: spacing.sm,
    backgroundColor: colors.panel,
    borderColor: colors.linePanel,
    borderWidth: 1,
    borderRadius: radius.lg,
    shadowColor: glow.pink,
    shadowOpacity: 0.15,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 0 },
    elevation: 5,
  },
  pressed: { opacity: 0.85 },
  cover: {
    width: 44,
    height: 44,
    borderRadius: radius.sm,
  },
  info: {
    flex: 1,
    gap: 2,
  },
  title: {
    color: colors.ink,
    fontSize: font.md,
    fontWeight: "600",
  },
  sub: {
    color: colors.ink3,
    fontSize: font.xs,
  },
  progressTrack: {
    height: 2,
    borderRadius: 1,
    backgroundColor: colors.line2,
    marginTop: 2,
    overflow: "hidden",
  },
  progressFill: {
    height: 2,
    backgroundColor: colors.pink,
  },
  btn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  btnText: {
    color: colors.pinkBright,
    fontSize: 22,
  },
});
