import { StyleSheet, Text, View } from "react-native";

import { GlassCard } from "@/components/shared/GlassCard";
import { colors, font, spacing } from "@/theme";

/** 占位页（二期接入船员证：代号/羁绊/皮肤/徽章） */
export default function SailorScreen() {
  return (
    <View style={styles.wrap}>
      <GlassCard style={styles.card}>
        <Text style={styles.emoji}>🛶</Text>
        <Text style={styles.title}>星尘船员证</Text>
        <Text style={styles.desc}>代号 · 羁绊 · 纸船皮肤 · 徽章（二期）</Text>
      </GlassCard>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xl,
  },
  card: {
    alignSelf: "stretch",
    alignItems: "center",
    padding: spacing.xxl,
    gap: spacing.md,
  },
  emoji: { fontSize: 40 },
  title: { color: colors.ink, fontSize: font.xl, fontWeight: "700" },
  desc: { color: colors.ink3, fontSize: font.sm },
});
