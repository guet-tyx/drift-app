import { router, useLocalSearchParams } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { CREDITS_MD } from "@/data/credits";
import { LICENSE_TEXT } from "@/data/license";
import { colors, font, spacing } from "@/theme";

/** 音乐授权清单 / 开源许可 展示页（设置 → 关于与版权进入；tab=license 显示 LICENSE） */
export default function CreditsScreen() {
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  const isLicense = tab === "license";
  const content = isLicense ? LICENSE_TEXT : CREDITS_MD;

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <View style={styles.topbar}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.backBtn}>
          <Text style={styles.backText}>‹</Text>
        </Pressable>
        <Text style={styles.topbarTitle}>{isLicense ? "开源许可" : "音乐授权清单"}</Text>
        <View style={styles.backBtn} />
      </View>
      <ScrollView contentContainerStyle={styles.wrap} showsVerticalScrollIndicator={false}>
        {isLicense ? (
          <Text style={styles.license}>{content}</Text>
        ) : (
          <Text style={styles.credits}>{content}</Text>
        )}
        <Text style={styles.note}>
          {isLicense
            ? "App 代码以 MIT 许可开源。"
            : "演示音频均为 Kevin MacLeod 作品（incompetech.com），依 CC BY 4.0 授权使用，仅作原型演示。"}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topbar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  backBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  backText: { color: colors.ink2, fontSize: 30, lineHeight: 32 },
  topbarTitle: { flex: 1, color: colors.ink, fontSize: font.md, fontWeight: "700", textAlign: "center" },
  wrap: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxl },
  credits: { color: colors.ink2, fontSize: font.xs, lineHeight: 18 },
  license: { color: colors.ink2, fontSize: font.sm, lineHeight: 22 },
  note: { color: colors.ink3, fontSize: font.xs, marginTop: spacing.lg, lineHeight: 18 },
});
