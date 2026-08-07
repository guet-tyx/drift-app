import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { playTrackSnapshot } from "@/components/bottle/snapshot-utils";
import { useBottleStore } from "@/stores/bottle";
import { colors, font, radius, spacing } from "@/theme";

const MEDAL: Record<number, string> = { 1: "🥇", 2: "🥈", 3: "🥉" };

/** 今日热榜：24h 内公开瓶按点赞 Top10（紧凑行：位次 + 文案 + ♥ + 播放） */
export function HotTodayPanel() {
  const entries = useBottleStore((s) => s.hotToday);

  if (entries.length === 0) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyText}>今晚还没有热船，快去给喜欢的瓶子点个赞吧</Text>
      </View>
    );
  }

  return (
    <View style={styles.list}>
      {entries.map((e) => (
        <View key={e.bottle.id} style={styles.row}>
          <Text style={styles.rank}>{MEDAL[e.rank] ?? e.rank}</Text>
          <View style={styles.body}>
            <View style={styles.nameRow}>
              <Text style={styles.name} numberOfLines={1}>
                {e.bottle.nickname ?? e.bottle.anonMark}
              </Text>
              <Text style={styles.likes}>♡ {e.likes}</Text>
            </View>
            <Text style={styles.text} numberOfLines={1}>
              {e.bottle.text}
            </Text>
          </View>
          <Pressable
            onPress={() => {
              if (playTrackSnapshot(e.bottle.track)) router.push("/player");
            }}
            hitSlop={8}
            style={({ pressed }) => [styles.playBtn, pressed && styles.pressed]}
          >
            <Text style={styles.playIcon}>▶</Text>
          </Pressable>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.panel2,
    borderRadius: radius.md,
    padding: spacing.sm + 2,
  },
  rank: {
    width: 26,
    color: colors.gold,
    fontSize: font.lg,
    fontWeight: "800",
    textAlign: "center",
  },
  body: { flex: 1 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  name: { color: colors.ink, fontSize: font.base, fontWeight: "600", flexShrink: 1 },
  likes: { color: colors.pink, fontSize: font.sm },
  text: { color: colors.ink3, fontSize: font.sm, marginTop: 1 },
  playBtn: {
    width: 28,
    height: 28,
    borderRadius: radius.pill,
    backgroundColor: colors.line2,
    alignItems: "center",
    justifyContent: "center",
  },
  playIcon: { color: colors.ink2, fontSize: font.xs },
  pressed: { opacity: 0.7 },
  empty: {
    backgroundColor: colors.panel2,
    borderRadius: radius.md,
    padding: spacing.lg,
  },
  emptyText: { color: colors.ink3, fontSize: font.sm, textAlign: "center" },
});
