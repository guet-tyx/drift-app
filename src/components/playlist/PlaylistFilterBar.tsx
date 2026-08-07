import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import {
  ALL,
  MOOD_OPTIONS,
  SCENE_OPTIONS,
  SORT_OPTIONS,
  TAG_OPTIONS,
  type SortKey,
} from "@/lib/playlist-filter";
import { colors, font, radius, spacing } from "@/theme";

type Props = {
  tag: string;
  scene: string;
  mood: string;
  sort: SortKey;
  onChangeTag: (v: string) => void;
  onChangeScene: (v: string) => void;
  onChangeMood: (v: string) => void;
  onChangeSort: (v: SortKey) => void;
};

interface ChipRow {
  label: string;
  options: { value: string; label?: string }[];
  selected: string;
  onSelect: (value: string) => void;
}

/** 歌单广场筛选条：风格/场景/情绪/排序 4 行 chip（每行首项固定「全部」） */
export function PlaylistFilterBar({
  tag,
  scene,
  mood,
  sort,
  onChangeTag,
  onChangeScene,
  onChangeMood,
  onChangeSort,
}: Props) {
  const rows: ChipRow[] = [
    {
      label: "风格",
      options: [ALL, ...TAG_OPTIONS].map((v) => ({ value: v })),
      selected: tag,
      onSelect: onChangeTag,
    },
    {
      label: "场景",
      options: [ALL, ...SCENE_OPTIONS].map((v) => ({ value: v })),
      selected: scene,
      onSelect: onChangeScene,
    },
    {
      label: "情绪",
      options: [ALL, ...MOOD_OPTIONS].map((v) => ({ value: v })),
      selected: mood,
      onSelect: onChangeMood,
    },
    {
      label: "排序",
      options: SORT_OPTIONS.map((o) => ({ value: o.key, label: o.label })),
      selected: sort,
      onSelect: (v) => onChangeSort(v as SortKey),
    },
  ];

  return (
    <View style={styles.wrap}>
      {rows.map((row) => (
        <View key={row.label} style={styles.row}>
          <Text style={styles.rowLabel}>{row.label}</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chips}
          >
            {row.options.map((opt) => {
              const active = row.selected === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  onPress={() => row.onSelect(opt.value)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {opt.label ?? opt.value}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
  },
  rowLabel: {
    color: colors.ink3,
    fontSize: font.xs,
    width: 32,
  },
  chips: {
    gap: spacing.sm,
    paddingRight: spacing.xl,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: "rgba(255, 255, 255, 0.10)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.22)",
  },
  chipActive: {
    backgroundColor: colors.pink,
    borderColor: colors.pink,
  },
  chipText: {
    color: colors.ink2,
    fontSize: font.sm,
  },
  chipTextActive: {
    color: "#fff",
    fontWeight: "600",
  },
});