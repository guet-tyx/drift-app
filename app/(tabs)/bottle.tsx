import { useEffect, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { DockCard } from "@/components/bottle/DockCard";
import { DriftSquare } from "@/components/bottle/DriftSquare";
import { HotTodayPanel } from "@/components/bottle/HotTodayPanel";
import { InboxModal } from "@/components/bottle/InboxModal";
import { LaunchCard } from "@/components/bottle/LaunchCard";
import { SectionHead } from "@/components/shared/SectionHead";
import { useBottleStore } from "@/stores/bottle";
import { colors, font, radius, spacing } from "@/theme";

/** 漂流（Phase C 社区）：启航/拾瓶/来讯/今日热榜/漂流广场 */
export default function BottleScreen() {
  const bootstrap = useBottleStore((s) => s.bootstrap);
  const unreadCount = useBottleStore((s) => s.unreadCount);
  const [refreshing, setRefreshing] = useState(false);
  const [inboxOpen, setInboxOpen] = useState(false);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await bootstrap();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "transparent" }} edges={["top"]}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 48 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.ink3}
            titleColor={colors.ink3}
          />
        }
      >
        <View style={styles.section}>
          <SectionHead title="启航" subtitle="绑定正在播放的歌曲，投下一艘船（每日 1 艘）" accent={colors.pink} />
          <LaunchCard />
        </View>

        <View style={styles.section}>
          <SectionHead title="拾瓶与回信" subtitle="捞起漂向你的船，回信沿航线靠岸（每日 3 艘）" accent={colors.blue} />
          <DockCard />
        </View>

        <Pressable
          onPress={() => setInboxOpen(true)}
          style={({ pressed }) => [styles.inboxRow, pressed && styles.pressed]}
        >
          <Text style={styles.inboxIcon}>📬</Text>
          <Text style={styles.inboxTitle}>星海来讯</Text>
          {unreadCount > 0 ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{unreadCount}</Text>
            </View>
          ) : null}
          <View style={styles.flex} />
          <Text style={styles.inboxArrow}>›</Text>
        </Pressable>

        <View style={styles.section}>
          <SectionHead title="今日热榜" subtitle="24 小时内最亮的瓶子" accent={colors.gold} />
          <HotTodayPanel />
        </View>

        <View style={styles.section}>
          <SectionHead title="漂流广场" subtitle="公开漂流的瓶子都在这里" accent={colors.ice} />
          <DriftSquare />
        </View>
      </ScrollView>

      <InboxModal visible={inboxOpen} onClose={() => setInboxOpen(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  section: {
    paddingHorizontal: spacing.xl,
    marginBottom: spacing.section,
  },
  inboxRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginHorizontal: spacing.xl,
    marginBottom: spacing.section,
    backgroundColor: colors.panel,
    borderColor: colors.linePanel,
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  inboxIcon: { fontSize: font.md },
  inboxTitle: { color: colors.ink, fontSize: font.md, fontWeight: "600" },
  badge: {
    backgroundColor: colors.pink,
    borderRadius: radius.pill,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { color: "#0B1020", fontSize: font.xs, fontWeight: "800" },
  flex: { flex: 1 },
  inboxArrow: { color: colors.ink4, fontSize: font.lg },
  pressed: { opacity: 0.8 },
});