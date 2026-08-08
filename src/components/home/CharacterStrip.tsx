import { Image } from "expo-image";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { SectionHead } from "@/components/shared/SectionHead";
import { CHARACTERS } from "@/data/character";
import { CHARACTER_LINES, type ShioSlot } from "@/data/shio-lines";
import { imageSource } from "@/lib/image-map";
import { colors, font, radius, spacing } from "@/theme";

/** 时段规则（对应网站 shio-lines.ts：深夜 22-06 治愈 / 清晨 06-12 元气 / 日常） */
function currentSlot(): ShioSlot {
  const h = new Date().getHours();
  if (h >= 22 || h < 6) return "night";
  if (h < 12) return "morning";
  return "day";
}

/** 角色条：4 位星海守望者头像（点击进 AI 聊天）+ 当前角色每日一句 */
export function CharacterStrip() {
  const slot = currentSlot();
  const lines = CHARACTER_LINES["sio"]?.[slot] ?? CHARACTER_LINES["sio"]?.day;
  const line = lines?.[0];

  return (
    <View style={styles.wrap}>
      <SectionHead title="星海守望者" subtitle="点头像和她们聊天 · 每晚九点电台见" />
      <View style={styles.avatarRow}>
        {CHARACTERS.map((c) => (
          <Pressable
            key={c.id}
            onPress={() => router.push(`/chat/${c.id}`)}
            style={({ pressed }) => [styles.avatarWrap, pressed && styles.pressed]}
          >
            <View style={styles.avatarRing}>
              <Image source={imageSource(c.avatar)} style={styles.avatar} contentFit="cover" />
            </View>
            <Text style={styles.avatarName}>{c.name}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.quote}>
        <Text style={styles.quoteLabel}>汐 · 每日一句</Text>
        <Text style={styles.quoteText}>{line?.text ?? "夜深了，让我陪你听一首歌吧。"}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: spacing.xl,
    marginTop: spacing.section,
  },
  avatarRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: spacing.lg,
  },
  avatarWrap: {
    alignItems: "center",
    gap: spacing.xs,
  },
  pressed: { opacity: 0.7 },
  avatarRing: {
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: colors.linePanel,
    backgroundColor: colors.panel,
    padding: 3,
  },
  avatar: {
    width: "100%",
    height: "100%",
    borderRadius: radius.pill,
  },
  avatarName: {
    color: colors.ink2,
    fontSize: font.sm,
  },
  quote: {
    backgroundColor: colors.panel,
    borderColor: colors.linePanel,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  quoteLabel: {
    color: colors.pink,
    fontSize: font.sm,
    fontWeight: "600",
    marginBottom: spacing.xs,
  },
  quoteText: {
    color: colors.ink,
    fontSize: font.md,
    lineHeight: 24,
  },
});
