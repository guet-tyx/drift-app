import { Image } from "expo-image";
import { StyleSheet, Text, View } from "react-native";

import { BADGES } from "@/data/collection";
import { imageSource } from "@/lib/image-map";
import { useIdentityStore } from "@/stores/identity";
import { colors, font, radius, spacing } from "@/theme";

/** 徽章墙：全量展示，已解锁高亮（streak-7/30 图源缺失 → 文字占位） */
export function BadgeWall() {
  const sailor = useIdentityStore((s) => s.sailor);
  if (!sailor) return null;

  return (
    <View style={styles.card}>
      <Text style={styles.title}>🏅 徽章墙</Text>
      <View style={styles.grid}>
        {BADGES.map((b) => {
          const unlocked = sailor.badges.includes(b.id);
          const img = imageSource(b.image);
          return (
            <View key={b.id} style={[styles.badge, !unlocked && styles.badgeLocked]}>
              {img ? (
                <Image source={img} style={styles.badgeImg} contentFit="cover" />
              ) : (
                <View style={[styles.badgeFallback, !unlocked && styles.badgeFallbackLocked]}>
                  <Text style={styles.badgeFallbackText}>{b.name.slice(0, 2)}</Text>
                </View>
              )}
              <Text style={[styles.badgeName, !unlocked && styles.badgeNameLocked]}>{b.name}</Text>
              <Text style={styles.badgeDesc} numberOfLines={2}>
                {b.desc}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.panel,
    borderColor: colors.linePanel,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  title: {
    color: colors.ink,
    fontSize: font.md,
    fontWeight: "600",
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.md,
  },
  badge: {
    width: "30%",
    alignItems: "center",
    gap: 3,
  },
  badgeLocked: {
    opacity: 0.5,
  },
  badgeImg: {
    width: 48,
    height: 48,
    borderRadius: radius.sm,
  },
  badgeFallback: {
    width: 48,
    height: 48,
    borderRadius: radius.sm,
    backgroundColor: colors.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeFallbackLocked: {
    backgroundColor: colors.ink4,
  },
  badgeFallbackText: {
    color: "#fff",
    fontSize: font.xs,
    fontWeight: "700",
  },
  badgeName: {
    color: colors.ink2,
    fontSize: font.sm,
  },
  badgeNameLocked: {
    color: colors.ink3,
  },
  badgeDesc: {
    color: colors.ink3,
    fontSize: font.xs,
    textAlign: "center",
  },
});