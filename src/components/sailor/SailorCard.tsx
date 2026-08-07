import { router } from "expo-router";
import { Pressable, Share, StyleSheet, Text, View } from "react-native";

import { nextLevelBond, titleOf } from "@/data/collection";
import { buildRecoveryPayload } from "@/lib/recovery";
import { computeReport } from "@/lib/report";
import { useIdentityStore } from "@/stores/identity";
import { useListenStore } from "@/stores/listen";
import { colors, font, glow, radius, spacing } from "@/theme";

/** 船员证卡：等级/称号/代号/羁绊进度/本周小结/导出身份 */
export function SailorCard() {
  const sailor = useIdentityStore((s) => s.sailor);
  const listen = useListenStore();
  if (!sailor) return null;

  const next = nextLevelBond(sailor.bondValue);
  const weekListens = computeReport(listen.listenByDay, listen.trackCounts, 7).listens;
  const max = next ?? sailor.bondValue;
  const pct = Math.min(100, Math.round((sailor.bondValue / max) * 100));

  const onExport = () => {
    try {
      const payload = buildRecoveryPayload();
      Share.share({
        message: `漂流 DRIFT 身份恢复口令（请妥善保管）：\n${payload}`,
      }).catch((e) => console.warn("[share]", e));
    } catch (e) {
      console.warn("[recovery]", e);
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.headRow}>
        <View style={styles.levelBadge}>
          <Text style={styles.levelText}>Lv.{sailor.level}</Text>
        </View>
        <View style={styles.headText}>
          <Text style={styles.title}>{sailor.nickname ?? "未命名船客"}</Text>
          <Text style={styles.titleSub}>{titleOf(sailor.level)}</Text>
        </View>
        <Pressable onPress={onExport} style={styles.exportBtn}>
          <Text style={styles.exportText}>导出</Text>
        </Pressable>
      </View>
      <Text style={styles.anonMark}>{sailor.anonMark}</Text>
      <Text style={styles.slogan}>匿名 · 不采集任何身份信息</Text>

      {/* 羁绊进度 */}
      <View style={styles.bondRow}>
        <Text style={styles.bondLabel}>羁绊 {sailor.bondValue}</Text>
        <Text style={styles.bondLabel}>
          {next == null ? "已是灯塔守望者" : `距 Lv.${sailor.level + 1} 还需 ${next - sailor.bondValue}`}
        </Text>
      </View>
      <View style={styles.bondTrack}>
        <View style={[styles.bondFill, { width: `${pct}%` }]} />
      </View>

      {/* 本周小结 → 周报页 */}
      <Pressable onPress={() => router.push("/report")} style={styles.weekRow}>
        <Text style={styles.weekText}>最近航行 · 本周听歌 {weekListens} 首</Text>
        <Text style={styles.weekMore}>查看周/月报 →</Text>
      </Pressable>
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
    gap: spacing.sm,
    shadowColor: glow.pink,
    shadowOpacity: 0.2,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 0 },
    elevation: 5,
  },
  headRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  levelBadge: {
    backgroundColor: colors.pink,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  levelText: {
    color: "#fff",
    fontSize: font.sm,
    fontWeight: "700",
  },
  headText: {
    flex: 1,
  },
  title: {
    color: colors.ink,
    fontSize: font.lg,
    fontWeight: "700",
  },
  titleSub: {
    color: colors.ink3,
    fontSize: font.xs,
    marginTop: 1,
  },
  exportBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: "rgba(255, 255, 255, 0.10)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.22)",
  },
  exportText: {
    color: colors.ink2,
    fontSize: font.xs,
  },
  anonMark: {
    color: colors.pinkBright,
    fontSize: font.md,
    fontWeight: "600",
  },
  slogan: {
    color: colors.ink3,
    fontSize: font.xs,
  },
  bondRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: spacing.sm,
  },
  bondLabel: {
    color: colors.ink3,
    fontSize: font.xs,
  },
  bondTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.line2,
    overflow: "hidden",
  },
  bondFill: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.pink,
  },
  weekRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.linePanel,
  },
  weekText: {
    color: colors.ink2,
    fontSize: font.sm,
  },
  weekMore: {
    color: colors.blueBright,
    fontSize: font.xs,
  },
});