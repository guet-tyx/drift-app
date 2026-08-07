import { Image } from "expo-image";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { SectionHead } from "@/components/shared/SectionHead";
import { imageSource } from "@/lib/image-map";
import { computeReport } from "@/lib/report";
import { useListenStore } from "@/stores/listen";
import { colors, font, radius, spacing } from "@/theme";

type Period = "week" | "month";

/** 听歌报告（B2）：周/月报 —— 听歌数 / 热门航线 top3 / 收听星图 */
export default function ReportScreen() {
  const listen = useListenStore();
  const [period, setPeriod] = useState<Period>("week");

  const report = useMemo(
    () => computeReport(listen.listenByDay, listen.trackCounts, period === "week" ? 7 : 30),
    [listen.listenByDay, listen.trackCounts, period],
  );

  const maxDay = Math.max(1, ...report.listenDays.map((d) => d.count));
  const isWeek = period === "week";

  return (
    <SafeAreaView style={styles.safe} edges={["bottom"]}>
      <View style={styles.topbar}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.backBtn}>
          <Text style={styles.backText}>⌄</Text>
        </Pressable>
        <Text style={styles.topbarTitle}>听歌报告</Text>
        <View style={styles.seg}>
          {(["week", "month"] as Period[]).map((p) => (
            <Pressable
              key={p}
              onPress={() => setPeriod(p)}
              style={[styles.segBtn, period === p && styles.segBtnActive]}
            >
              <Text style={[styles.segText, period === p && styles.segTextActive]}>
                {p === "week" ? "周报" : "月报"}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <SectionHead title={isWeek ? "本周航行小结" : "本月航行小结"} accent={colors.blueBright} />
        <View style={styles.summary}>
          <View style={styles.sumItem}>
            <Text style={styles.sumNum}>{report.listens}</Text>
            <Text style={styles.sumLabel}>听歌（首）</Text>
          </View>
        </View>

        <SectionHead title="热门航线" accent={colors.gold} />
        {report.topTracks.length === 0 ? (
          <Text style={styles.empty}>还没有听歌记录，先去听几首吧。</Text>
        ) : (
          <View style={styles.topList}>
            {report.topTracks.map((t, i) => (
              <View key={t.track.id} style={styles.topRow}>
                <Text style={styles.topRank}>TOP {i + 1}</Text>
                <Image source={imageSource(t.track.cover)} style={styles.topCover} contentFit="cover" />
                <View style={styles.topInfo}>
                  <Text style={styles.topName} numberOfLines={1}>
                    {t.track.t}
                  </Text>
                  <Text style={styles.topSub} numberOfLines={1}>
                    {t.track.s}
                  </Text>
                </View>
                <Text style={styles.topCount}>{t.count} 次</Text>
              </View>
            ))}
          </View>
        )}

        <SectionHead title="收听星图" accent={colors.pink} />
        {report.listens === 0 ? (
          <Text style={styles.empty}>{isWeek ? "本周" : "本月"}还没有收听记录。</Text>
        ) : (
          <View style={styles.chart}>
            {report.listenDays.map((d) => (
              <View key={d.date} style={styles.barCol}>
                <View style={styles.barTrack}>
                  <View
                    style={[
                      styles.bar,
                      { height: Math.max(3, Math.round((d.count / maxDay) * 72)) },
                    ]}
                  />
                </View>
                <Text style={styles.barLabel}>{d.date.slice(8)}</Text>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "transparent",
  },
  topbar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },
  backBtn: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  backText: {
    color: colors.ink2,
    fontSize: 28,
    lineHeight: 30,
  },
  topbarTitle: {
    color: colors.ink2,
    fontSize: font.md,
    letterSpacing: 2,
  },
  seg: {
    flexDirection: "row",
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    borderRadius: radius.pill,
    padding: 3,
  },
  segBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  segBtnActive: {
    backgroundColor: colors.pink,
  },
  segText: {
    color: colors.ink3,
    fontSize: font.sm,
  },
  segTextActive: {
    color: "#fff",
    fontWeight: "600",
  },
  scroll: {
    paddingHorizontal: spacing.xl,
    paddingBottom: 48,
  },
  summary: {
    flexDirection: "row",
    backgroundColor: colors.panel,
    borderColor: colors.linePanel,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.xl,
    marginBottom: spacing.lg,
  },
  sumItem: {
    alignItems: "center",
    gap: 4,
  },
  sumNum: {
    color: colors.pinkBright,
    fontSize: 32,
    fontWeight: "700",
  },
  sumLabel: {
    color: colors.ink3,
    fontSize: font.xs,
  },
  topList: {
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.panel,
    borderColor: colors.linePanel,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.sm,
  },
  topRank: {
    color: colors.gold,
    fontSize: font.xs,
    fontWeight: "700",
    width: 44,
  },
  topCover: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
  },
  topInfo: {
    flex: 1,
  },
  topName: {
    color: colors.ink,
    fontSize: font.sm,
  },
  topSub: {
    color: colors.ink3,
    fontSize: font.xs,
  },
  topCount: {
    color: colors.ink3,
    fontSize: font.xs,
    fontVariant: ["tabular-nums"],
  },
  chart: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 3,
    backgroundColor: colors.panel,
    borderColor: colors.linePanel,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  barCol: {
    flex: 1,
    alignItems: "center",
    gap: 3,
  },
  barTrack: {
    height: 76,
    justifyContent: "flex-end",
    width: "100%",
  },
  bar: {
    width: "100%",
    borderRadius: 2,
    backgroundColor: colors.blue,
  },
  barLabel: {
    color: colors.ink3,
    fontSize: 8,
  },
  empty: {
    color: colors.ink3,
    fontSize: font.sm,
    marginBottom: spacing.lg,
  },
});