import { Image } from "expo-image";
import { useMemo, useState } from "react";
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { TRACKS } from "@/data/tracks";
import { imageSource } from "@/lib/image-map";
import { formatDuration, trackById } from "@/lib/music-utils";
import { UGC_LIMITS } from "@/stores/ugcPlaylists";
import { colors, font, radius, spacing } from "@/theme";

type Props = {
  /** 已选曲目 id（有序，决定播放顺序） */
  selected: string[];
  onChange: (ids: string[]) => void;
};

/**
 * 选歌器（对齐网站 TrackPicker，App 只保留搜索 + 勾选 + ↑↓ 排序，无 HTML5 拖拽）。
 */
export function TrackPickerPanel({ selected, onChange }: Props) {
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState(true);

  const q = query.trim().toLowerCase();
  const filtered = useMemo(
    () => (q ? TRACKS.filter((t) => `${t.t}${t.s}${t.tag}`.toLowerCase().includes(q)) : TRACKS),
    [q],
  );
  const selectedSet = useMemo(() => new Set(selected), [selected]);

  const toggle = (id: string) => {
    onChange(selectedSet.has(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  };

  const toggleAll = () => {
    onChange(selected.length === filtered.length ? [] : filtered.map((t) => t.id));
  };

  const move = (from: number, to: number) => {
    if (from < 0 || to < 0 || from >= selected.length || to >= selected.length) return;
    const next = [...selected];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange(next);
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.searchRow}>
        <TextInput
          style={styles.search}
          placeholder="🔍 搜索歌曲名 / 艺术家…"
          placeholderTextColor={colors.ink4}
          value={query}
          onChangeText={setQuery}
        />
        <Pressable onPress={toggleAll} style={styles.selectAll}>
          <Text style={styles.selectAllText}>{selected.length === TRACKS.length ? "取消全选" : "全选"}</Text>
        </Pressable>
      </View>

      <FlatList
        style={styles.pool}
        data={filtered}
        keyExtractor={(t) => t.id}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={<Text style={styles.empty}>没有找到匹配的歌曲</Text>}
        renderItem={({ item }) => {
          const checked = selectedSet.has(item.id);
          return (
            <Pressable onPress={() => toggle(item.id)} style={[styles.row, checked && styles.rowPicked]}>
              <Image source={imageSource(item.cover)} style={styles.cover} contentFit="cover" />
              <View style={styles.info}>
                <Text style={[styles.name, checked && styles.namePicked]} numberOfLines={1}>
                  {item.t} <Text style={styles.tag}>{item.tag}</Text>
                </Text>
                <Text style={styles.sub} numberOfLines={1}>
                  {item.s}
                </Text>
              </View>
              <Text style={styles.time}>{formatDuration(item.duration)}</Text>
              <Text style={styles.check}>{checked ? "☑" : "☐"}</Text>
            </Pressable>
          );
        }}
      />

      {/* 已选栏（可折叠）：计数 + 有序 ↑↓ 排序 */}
      <View style={styles.selectedWrap}>
        <Pressable style={styles.selectedHead} onPress={() => setExpanded((v) => !v)}>
          <Text style={styles.selectedHeadText}>
            已选 <Text style={styles.selectedCount}>{selected.length}</Text> 首（
            {UGC_LIMITS.minTracks}-{UGC_LIMITS.maxTracks} 首） {expanded ? "▾" : "▴"}
          </Text>
        </Pressable>
        {expanded ? (
          selected.length === 0 ? (
            <Text style={styles.emptySmall}>从上面挑几首吧</Text>
          ) : (
            <ScrollView style={styles.selectedList} keyboardShouldPersistTaps="handled">
              {selected.map((id, i) => {
                const t = trackById(id);
                if (!t) return null;
                return (
                  <View key={id} style={styles.selectedItem}>
                    <Text style={styles.selectedIdx}>{String(i + 1).padStart(2, "0")}</Text>
                    <Text style={styles.selectedName} numberOfLines={1}>
                      {t.t}
                    </Text>
                    <Pressable
                      disabled={i === 0}
                      onPress={() => move(i, i - 1)}
                      style={[styles.moveBtn, i === 0 && styles.moveBtnDisabled]}
                    >
                      <Text style={styles.moveText}>↑</Text>
                    </Pressable>
                    <Pressable
                      disabled={i === selected.length - 1}
                      onPress={() => move(i, i + 1)}
                      style={[styles.moveBtn, i === selected.length - 1 && styles.moveBtnDisabled]}
                    >
                      <Text style={styles.moveText}>↓</Text>
                    </Pressable>
                  </View>
                );
              })}
            </ScrollView>
          )
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  search: {
    flex: 1,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    borderColor: "rgba(255, 255, 255, 0.18)",
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    color: colors.ink,
    fontSize: font.sm,
  },
  selectAll: {
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: "rgba(255, 255, 255, 0.10)",
  },
  selectAllText: {
    color: colors.ink2,
    fontSize: font.sm,
  },
  pool: {
    flex: 1,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: 7,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
  },
  rowPicked: {
    backgroundColor: "rgba(251, 114, 153, 0.12)",
  },
  cover: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
  },
  info: {
    flex: 1,
  },
  name: {
    color: colors.ink2,
    fontSize: font.sm,
  },
  namePicked: {
    color: colors.ink,
    fontWeight: "600",
  },
  tag: {
    color: colors.pinkBright,
    fontSize: font.xs,
  },
  sub: {
    color: colors.ink3,
    fontSize: font.xs,
    marginTop: 1,
  },
  time: {
    color: colors.ink3,
    fontSize: font.xs,
    fontVariant: ["tabular-nums"],
  },
  check: {
    color: colors.pinkBright,
    fontSize: font.md,
    width: 20,
    textAlign: "center",
  },
  empty: {
    color: colors.ink3,
    fontSize: font.sm,
    textAlign: "center",
    paddingVertical: spacing.xl,
  },
  selectedWrap: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.linePanel,
    marginTop: spacing.xs,
    paddingTop: spacing.xs,
    maxHeight: 168,
  },
  selectedHead: {
    paddingVertical: spacing.xs,
  },
  selectedHeadText: {
    color: colors.ink2,
    fontSize: font.sm,
  },
  selectedCount: {
    color: colors.pinkBright,
    fontWeight: "700",
  },
  selectedList: {
    flexGrow: 0,
  },
  selectedItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: 4,
  },
  selectedIdx: {
    color: colors.ink3,
    fontSize: font.xs,
    width: 22,
    fontVariant: ["tabular-nums"],
  },
  selectedName: {
    color: colors.ink,
    fontSize: font.sm,
    flex: 1,
  },
  moveBtn: {
    width: 28,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.sm,
    backgroundColor: "rgba(255, 255, 255, 0.10)",
  },
  moveBtnDisabled: {
    opacity: 0.25,
  },
  moveText: {
    color: colors.ink2,
    fontSize: font.sm,
  },
  emptySmall: {
    color: colors.ink3,
    fontSize: font.xs,
    paddingVertical: spacing.sm,
  },
});