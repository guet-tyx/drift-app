import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

import { PlaylistCard } from "@/components/playlist/PlaylistCard";
import { SectionHead } from "@/components/shared/SectionHead";
import { useUgcPlaylistsStore } from "@/stores/ugcPlaylists";
import { colors, font, radius, spacing } from "@/theme";

/** 船客自建专区（对齐网站 PlaylistSquare.UgcZone）：创建入口 + UGC 网格 + 删除确认 */
export function UgcZone({ onCreate }: { onCreate: () => void }) {
  const playlists = useUgcPlaylistsStore((s) => s.playlists);
  const removeById = useUgcPlaylistsStore((s) => s.removeById);

  const onRemove = (id: string, name: string) => {
    Alert.alert("删除自建歌单", `删除自建歌单《${name}》？此操作不可恢复。`, [
      { text: "取消", style: "cancel" },
      { text: "删除", style: "destructive", onPress: () => removeById(id) },
    ]);
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <SectionHead title="🚢 船客自建" accent={colors.gold} />
        <Pressable onPress={onCreate} style={({ pressed }) => [styles.createBtn, pressed && styles.pressed]}>
          <Text style={styles.createBtnText}>+ 创建你的歌单</Text>
        </Pressable>
      </View>

      {playlists.length === 0 ? (
        <Text style={styles.empty}>还没有自建歌单。从 52 首星海旋律里挑几首，折成你自己的航线。</Text>
      ) : (
        <View style={styles.grid}>
          {playlists.map((p) => (
            <View key={p.id} style={styles.cardWrap}>
              <PlaylistCard playlist={p} />
              <Pressable
                onPress={() => onRemove(p.id, p.name)}
                hitSlop={8}
                style={({ pressed }) => [styles.remove, pressed && styles.pressed]}
              >
                <Text style={styles.removeText}>✕</Text>
              </Pressable>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginTop: spacing.section,
  },
  head: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.lg,
  },
  createBtn: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.gold,
  },
  createBtnText: {
    color: "#fff",
    fontSize: font.sm,
    fontWeight: "600",
  },
  empty: {
    color: colors.ink3,
    fontSize: font.sm,
    lineHeight: 20,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.lg,
  },
  cardWrap: {
    position: "relative",
    width: "48%",
  },
  remove: {
    position: "absolute",
    top: -6,
    right: -6,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: "rgba(3, 6, 15, 0.85)",
    borderWidth: 1,
    borderColor: colors.danger,
    alignItems: "center",
    justifyContent: "center",
  },
  removeText: {
    color: colors.danger,
    fontSize: font.sm,
    lineHeight: 18,
  },
  pressed: { opacity: 0.8 },
});