import { Pressable, StyleSheet, Text, View } from "react-native";

import { DriftCard } from "@/components/bottle/DriftCard";
import { hotScore, useBottleStore } from "@/stores/bottle";
import { colors, font, radius, spacing } from "@/theme";

/** 漂流广场：最新 / 热门分段 + 瓶子卡片流 */
export function DriftSquare() {
  const posts = useBottleStore((s) => s.posts);
  const feedTab = useBottleStore((s) => s.feedTab);
  const setFeedTab = useBottleStore((s) => s.setFeedTab);

  const list =
    feedTab === "hot"
      ? [...posts].sort((a, b) => hotScore(b) - hotScore(a))
      : [...posts].sort((a, b) => b.bottle.createdAt - a.bottle.createdAt);

  return (
    <View>
      <View style={styles.tabs}>
        {(["latest", "hot"] as const).map((tab) => (
          <Pressable
            key={tab}
            onPress={() => setFeedTab(tab)}
            style={({ pressed }) => [
              styles.tab,
              feedTab === tab && styles.tabActive,
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.tabText, feedTab === tab && styles.tabTextActive]}>
              {tab === "latest" ? "最新" : "热门"}
            </Text>
          </Pressable>
        ))}
      </View>

      {list.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>星海还很安静，投出第一艘船试试</Text>
        </View>
      ) : (
        list.map((post) => <DriftCard key={post.bottle.id} post={post} />)
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tabs: {
    flexDirection: "row",
    backgroundColor: colors.panel2,
    borderRadius: radius.pill,
    padding: 3,
    marginBottom: spacing.md,
    alignSelf: "flex-start",
    gap: 2,
  },
  tab: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.pill,
  },
  tabActive: { backgroundColor: colors.pink },
  tabText: { color: colors.ink3, fontSize: font.sm, fontWeight: "600" },
  tabTextActive: { color: "#0B1020" },
  pressed: { opacity: 0.8 },
  empty: {
    backgroundColor: colors.panel2,
    borderRadius: radius.md,
    padding: spacing.xl,
  },
  emptyText: { color: colors.ink3, fontSize: font.sm, textAlign: "center" },
});
