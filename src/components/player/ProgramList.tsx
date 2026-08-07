import { Image } from "expo-image";
import { StyleSheet, Text, View } from "react-native";

import { TRACKS } from "@/data/tracks";
import { imageSource } from "@/lib/image-map";
import { usePlayerStore } from "@/stores/player";
import { colors, font, radius, spacing } from "@/theme";

/**
 * 节目单：当前播放 + 接下来数首（对应网站 ChannelPlaylist）
 * 私人 FM 模式显示「已了解你 X/52 首」进度
 * 注：列表内静态 duration 为数据源近似值，当前曲目优先显示播放器实时时长
 */
export function ProgramList() {
  const tracks = usePlayerStore((s) => s.tracks);
  const currentIndex = usePlayerStore((s) => s.currentIndex);
  const channelId = usePlayerStore((s) => s.channelId);
  const duration = usePlayerStore((s) => s.duration);
  const isFM = channelId === "ch-fm";

  const upcoming = tracks.slice(currentIndex, currentIndex + 6);
  if (upcoming.length === 0) return null;

  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <Text style={styles.title}>{isFM ? "私人 FM · 为你推荐" : "节目单"}</Text>
        {isFM ? (
          <Text style={styles.fmProgress}>
            已了解你 {Math.min(TRACKS.length, currentIndex + 1)}/{TRACKS.length} 首
          </Text>
        ) : (
          <Text style={styles.fmProgress}>{currentIndex + 1}/{tracks.length} 站</Text>
        )}
      </View>

      {upcoming.map((t, i) => {
        const isCurrent = i === 0;
        return (
          <View key={`${t.id}-${currentIndex + i}`} style={[styles.item, isCurrent && styles.itemCurrent]}>
            <Image source={imageSource(t.cover)} style={styles.cover} contentFit="cover" />
            <View style={styles.info}>
              <Text style={[styles.name, isCurrent && styles.nameCurrent]} numberOfLines={1}>
                {isCurrent ? "▶ " : ""}
                {t.t}
              </Text>
              <Text style={styles.sub} numberOfLines={1}>
                {t.s}
              </Text>
            </View>
            {isCurrent ? (
              <Text style={styles.eq}>{duration > 0 ? fmt(duration) : "♪"}</Text>
            ) : (
              <Text style={styles.dur}>{fmt(t.duration)}</Text>
            )}
          </View>
        );
      })}
    </View>
  );
}

function fmt(sec?: number): string {
  if (!sec) return "--:--";
  const m = Math.floor(sec / 60);
  const s = String(Math.floor(sec % 60)).padStart(2, "0");
  return `${m}:${s}`;
}

const styles = StyleSheet.create({
  wrap: {
    marginTop: spacing.lg,
    paddingHorizontal: spacing.xl,
  },
  head: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.sm,
  },
  title: {
    color: colors.ink,
    fontSize: font.md,
    fontWeight: "600",
  },
  fmProgress: {
    color: colors.ink3,
    fontSize: font.xs,
  },
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: 6,
  },
  itemCurrent: {
    backgroundColor: colors.panel,
    borderColor: colors.linePanel,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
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
    fontWeight: "500",
  },
  sub: {
    color: colors.ink3,
    fontSize: font.xs,
  },
  eq: {
    fontSize: 14,
  },
  dur: {
    color: colors.ink3,
    fontSize: font.xs,
    fontVariant: ["tabular-nums"],
  },
});
