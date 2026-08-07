import { useMemo, useState } from "react";
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { CreatePlaylistSheet } from "@/components/playlist/CreatePlaylistSheet";
import { PlaylistCard } from "@/components/playlist/PlaylistCard";
import { PlaylistFilterBar } from "@/components/playlist/PlaylistFilterBar";
import { UgcZone } from "@/components/playlist/UgcZone";
import { SectionHead } from "@/components/shared/SectionHead";
import { PLAYLISTS } from "@/data/playlists";
import {
  ALL,
  filterAndSort,
  isFilterActive,
  isRecommended,
  type SortKey,
} from "@/lib/playlist-filter";
import { colors, font, radius, spacing } from "@/theme";

/** 歌单广场（对应网站 PlaylistSquare）：三维筛选 + 排序 + 推荐置顶 + 双列网格 + 空态 + 船客自建 */
export default function PlaylistScreen() {
  const [tag, setTag] = useState(ALL);
  const [scene, setScene] = useState(ALL);
  const [mood, setMood] = useState(ALL);
  const [sort, setSort] = useState<SortKey>("recommend");
  const [createOpen, setCreateOpen] = useState(false);

  const filtered = useMemo(
    () => filterAndSort(PLAYLISTS, { tag, scene, mood, sort }),
    [tag, scene, mood, sort],
  );
  // 推荐区：筛选结果中带「推荐」角标的（对齐网站 slice(0,4) 语义）
  const featured = filtered.filter(isRecommended).slice(0, 4);
  // 无筛选时展示「船客自建」专区（对齐网站 !filterActive 语义，忽略排序）
  const showUgcZone = !isFilterActive({ tag, scene, mood });

  const resetFilters = () => {
    setTag(ALL);
    setScene(ALL);
    setMood(ALL);
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <SectionHead title="歌单广场" subtitle="风格 × 场景 × 情绪，52 首全覆盖" />
      </View>
      <PlaylistFilterBar
        tag={tag}
        scene={scene}
        mood={mood}
        sort={sort}
        onChangeTag={setTag}
        onChangeScene={setScene}
        onChangeMood={setMood}
        onChangeSort={setSort}
      />

      {filtered.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyArt}>🌊</Text>
          <Text style={styles.emptyTitle}>没有找到匹配的歌单</Text>
          <Text style={styles.emptyDesc}>试试换一组筛选条件，星海很大，航线很多。</Text>
          <Pressable style={({ pressed }) => [styles.resetBtn, pressed && styles.pressed]} onPress={resetFilters}>
            <Text style={styles.resetText}>重置筛选</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(p) => p.id}
          numColumns={2}
          columnWrapperStyle={styles.row}
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={
            featured.length > 0 ? (
              <View style={styles.featured}>
                <SectionHead title="编辑推荐" accent={colors.blueBright} />
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.featuredList}
                >
                  {featured.map((p) => (
                    <PlaylistCard key={p.id} playlist={p} featured />
                  ))}
                </ScrollView>
              </View>
            ) : null
          }
          ListFooterComponent={showUgcZone ? <UgcZone onCreate={() => setCreateOpen(true)} /> : null}
          renderItem={({ item }) => <PlaylistCard playlist={item} />}
        />
      )}

      <CreatePlaylistSheet visible={createOpen} onClose={() => setCreateOpen(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "transparent",
  },
  header: {
    paddingHorizontal: spacing.xl,
  },
  row: {
    gap: spacing.lg,
    marginBottom: spacing.lg,
  },
  listContent: {
    paddingHorizontal: spacing.xl,
    paddingBottom: 48,
  },
  featured: {
    marginBottom: spacing.section,
  },
  featuredList: {
    gap: spacing.lg,
    paddingRight: spacing.xl,
  },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.xxl,
  },
  emptyArt: {
    fontSize: 40,
  },
  emptyTitle: {
    color: colors.ink,
    fontSize: font.lg,
    fontWeight: "600",
  },
  emptyDesc: {
    color: colors.ink3,
    fontSize: font.sm,
    textAlign: "center",
  },
  resetBtn: {
    marginTop: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.pink,
  },
  resetText: {
    color: "#fff",
    fontSize: font.md,
    fontWeight: "600",
  },
  pressed: { opacity: 0.85 },
});