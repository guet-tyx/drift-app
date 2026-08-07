import { StyleSheet, Text, View } from "react-native";

import { GlassCard } from "@/components/shared/GlassCard";
import { colors, font, spacing } from "@/theme";

/** 占位页（P4 接入歌单广场） */
export default function PlaylistScreen() {
  return (
    <View style={styles.wrap}>
      <GlassCard style={styles.card}>
        <Text style={styles.emoji}>🎵</Text>
        <Text style={styles.title}>歌单广场</Text>
        <Text style={styles.desc}>风格 × 场景 × 情绪筛选，P4 接入</Text>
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
