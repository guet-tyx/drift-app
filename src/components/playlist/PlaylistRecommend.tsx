import { Image } from "expo-image";
import { router } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { SectionHead } from "@/components/shared/SectionHead";
import { imageSource } from "@/lib/image-map";
import { recommendOthers } from "@/lib/playlist-filter";
import { colors, font, glow, radius, spacing } from "@/theme";

/** 同风格推荐（详情页底部）：横滑 4 张，点击跳另一详情 */
export function PlaylistRecommend({ currentId }: { currentId: string }) {
  const list = recommendOthers(currentId);
  if (list.length === 0) return null;

  return (
    <View style={styles.wrap}>
      <SectionHead title="同风格推荐" subtitle="也许你也会喜欢" accent={colors.blueBright} />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.list}
      >
        {list.map((p) => (
          <Pressable
            key={p.id}
            onPress={() => router.push(`/playlist/${p.id}`)}
            style={({ pressed }) => [styles.card, pressed && styles.pressed]}
          >
            <Image source={imageSource(p.cover)} style={styles.cover} contentFit="cover" transition={200} />
            <Text style={styles.name} numberOfLines={1}>
              {p.name.replace(/^\S+\s/, "")}
            </Text>
            <Text style={styles.sub} numberOfLines={1}>
              {p.mood} · {p.scene}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginTop: spacing.section,
  },
  list: {
    paddingRight: spacing.xl,
    gap: spacing.lg,
  },
  card: {
    width: 140,
    backgroundColor: colors.panel,
    borderColor: colors.linePanel,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.sm,
    shadowColor: glow.cyan,
    shadowOpacity: 0.15,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 0 },
    elevation: 4,
  },
  pressed: { opacity: 0.8 },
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
  sub: {
    color: colors.ink3,
    fontSize: font.xs,
  },
});