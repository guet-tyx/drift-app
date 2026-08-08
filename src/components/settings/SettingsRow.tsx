import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, font, spacing } from "@/theme";

type Props = {
  title: string;
  desc?: string;
  /** 右侧插槽：Switch / 分段 / 徽章 / 按钮 */
  right?: ReactNode;
  /** 传则整行可点（出现箭头） */
  onPress?: () => void;
  disabled?: boolean;
};

/** 设置页通用行：标题 + 描述 + 右侧控制（对齐全站玻璃卡内排版） */
export function SettingsRow({ title, desc, right, onPress, disabled }: Props) {
  const body = (
    <View style={[styles.row, disabled && styles.disabled]}>
      <View style={styles.texts}>
        <Text style={styles.title}>{title}</Text>
        {desc ? <Text style={styles.desc}>{desc}</Text> : null}
      </View>
      <View style={styles.right}>
        {right}
        {onPress ? <Text style={styles.chevron}>›</Text> : null}
      </View>
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable onPress={onPress} disabled={disabled} style={({ pressed }) => pressed && styles.pressed}>
      {body}
    </Pressable>
  );
}

/** 状态徽章（服务探测结果等） */
export function StatusBadge({ text, tone }: { text: string; tone: "ok" | "warn" | "idle" }) {
  return (
    <Text
      style={[
        styles.badge,
        tone === "ok" && styles.badgeOk,
        tone === "warn" && styles.badgeWarn,
        tone === "idle" && styles.badgeIdle,
      ]}
    >
      {text}
    </Text>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  texts: { flex: 1, gap: 2 },
  title: { color: colors.ink, fontSize: font.base },
  desc: { color: colors.ink3, fontSize: font.xs },
  right: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  chevron: { color: colors.ink3, fontSize: 22, lineHeight: 24 },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.4 },
  badge: {
    fontSize: font.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: 999,
    overflow: "hidden",
  },
  badgeOk: { color: "#fff", backgroundColor: "rgba(0, 174, 236, 0.55)" },
  badgeWarn: { color: "#fff", backgroundColor: "rgba(251, 114, 153, 0.55)" },
  badgeIdle: { color: colors.ink3, backgroundColor: "rgba(142, 153, 172, 0.2)" },
});
