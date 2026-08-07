import { ScrollView, StyleSheet, Text, View } from "react-native";

import { PlaylistCard } from "@/components/playlist/PlaylistCard";
import { PLAYLISTS } from "@/data/playlists";
import { usePlayerStore } from "@/stores/player";
import { useUgcPlaylistsStore } from "@/stores/ugcPlaylists";
import { colors, font, radius, spacing } from "@/theme";

/** 我的歌单（B1，A2 延迟项）：收藏的歌单 + 自建歌单 */
export function MyPlaylists() {
  const likedPlaylistIds = usePlayerStore((s) => s.likedPlaylistIds);
  const ugc = useUgcPlaylistsStore((s) => s.playlists);
  const liked = PLAYLISTS.filter((p) => likedPlaylistIds.includes(p.id));

  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>🎵 我的歌单</Text>
      {liked.length === 0 && ugc.length === 0 ? (
        <Text style={styles.empty}>还没有歌单，去歌单广场收藏或自建一个吧。</Text>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.list}>
          {liked.map((p) => (
            <View key={p.id} style={styles.cardWrap}>
              <PlaylistCard playlist={p} />
            </View>
          ))}
          {ugc.map((p) => (
            <View key={p.id} style={styles.cardWrap}>
              <PlaylistCard playlist={p} />
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: colors.panel,
    borderColor: colors.linePanel,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  title: {
    color: colors.ink,
    fontSize: font.md,
    fontWeight: "600",
  },
  empty: {
    color: colors.ink3,
    fontSize: font.sm,
  },
  list: {
    gap: spacing.md,
  },
  cardWrap: {
    width: 140,
  },
});