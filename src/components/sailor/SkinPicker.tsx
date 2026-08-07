import { Image } from "expo-image";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { SKINS } from "@/data/collection";
import { imageSource } from "@/lib/image-map";
import { useIdentityStore } from "@/stores/identity";
import { colors, font, radius, spacing } from "@/theme";

/** 纸船皮肤选择（随等级/徽章解锁；moon 图源缺失用文字占位） */
export function SkinPicker() {
  const sailor = useIdentityStore((s) => s.sailor);
  const switchSkin = useIdentityStore((s) => s.switchSkin);
  if (!sailor) return null;

  return (
    <View style={styles.card}>
      <Text style={styles.title}>🛶 纸船皮肤</Text>
      <View style={styles.row}>
        {SKINS.map((skin) => {
          const img = imageSource(skin.image);
          const locked =
            sailor.level < skin.unlockLevel ||
            (skin.unlockBadge != null && !sailor.badges.includes(skin.unlockBadge));
          const active = !locked && sailor.bottleStyle === skin.id;
          return (
            <Pressable
              key={skin.id}
              onPress={() => switchSkin(skin.id)}
              style={[styles.skin, active && styles.skinActive, locked && styles.skinLocked]}
            >
              {img ? (
                <Image source={img} style={styles.skinImg} contentFit="cover" />
              ) : (
                <View style={styles.skinImgFallback}>
                  <Text style={styles.skinFallbackText}>{skin.name}</Text>
                </View>
              )}
              <Text style={styles.skinName}>{skin.name}</Text>
              <Text style={styles.skinLock}>{locked ? (skin.unlockBadge ? `需徽章 ${skin.unlockBadge}` : `Lv.${skin.unlockLevel} 解锁`) : "可用"}</Text>
            </Pressable>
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
  row: {
    flexDirection: "row",
    gap: spacing.md,
  },
  skin: {
    flex: 1,
    alignItems: "center",
    gap: 4,
    padding: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: "transparent",
  },
  skinActive: {
    borderColor: colors.pink,
    backgroundColor: "rgba(251, 114, 153, 0.12)",
  },
  skinLocked: {
    opacity: 0.5,
  },
  skinImg: {
    width: 56,
    height: 56,
    borderRadius: radius.md,
  },
  skinImgFallback: {
    width: 56,
    height: 56,
    borderRadius: radius.md,
    backgroundColor: colors.blueDeep,
    alignItems: "center",
    justifyContent: "center",
  },
  skinFallbackText: {
    color: "#fff",
    fontSize: font.xs,
    fontWeight: "700",
  },
  skinName: {
    color: colors.ink2,
    fontSize: font.sm,
  },
  skinLock: {
    color: colors.ink3,
    fontSize: font.xs,
  },
});