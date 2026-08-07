import { StyleSheet, Text, View } from "react-native";

import { colors, font, spacing } from "@/theme";

type Props = {
  title: string;
  subtitle?: string;
  /** 强调色（默认品牌粉） */
  accent?: string;
};

/** 区块标题：品牌色短标 + 标题 + 副标题（对应网站 SectionHead） */
export function SectionHead({ title, subtitle, accent = colors.pink }: Props) {
  return (
    <View style={styles.wrap}>
      <View style={[styles.bar, { backgroundColor: accent }]} />
      <View style={styles.textCol}>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: spacing.lg,
    gap: spacing.md,
  },
  bar: {
    width: 4,
    height: 26,
    borderRadius: 2,
  },
  textCol: {
    flex: 1,
  },
  title: {
    color: colors.ink,
    fontSize: font.xl,
    fontWeight: "700",
    letterSpacing: 1,
  },
  subtitle: {
    color: colors.ink3,
    fontSize: font.sm,
    marginTop: 2,
  },
});
