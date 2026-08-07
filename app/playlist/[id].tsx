import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { PlaylistRecommend } from "@/components/playlist/PlaylistRecommend";
import { PlaylistTrackList } from "@/components/playlist/PlaylistTrackList";
import { Toast } from "@/components/shared/Toast";
import { PLAYLISTS } from "@/data/playlists";
import { imageSource } from "@/lib/image-map";
import {
  formatMinutes,
  playlistTotalDuration,
  playlistTracks,
} from "@/lib/music-utils";
import { usePlayerStore } from "@/stores/player";
import { useUgcPlaylistsStore } from "@/stores/ugcPlaylists";
import { colors, font, glow, radius, spacing } from "@/theme";

/** 歌单详情（对应网站 PlaylistDetailPage）：头部 + 操作行 + 曲目列表 + 同风格推荐；支持官方/UGC */
export default function PlaylistDetailScreen() {
  const { id: idParam } = useLocalSearchParams<{ id: string }>();
  const id = Array.isArray(idParam) ? idParam[0] : idParam;
  const ugcPlaylists = useUgcPlaylistsStore((s) => s.playlists);
  const playlist =
    PLAYLISTS.find((p) => p.id === id) ?? ugcPlaylists.find((p) => p.id === id) ?? null;

  const playQueue = usePlayerStore((s) => s.playQueue);
  const playQueueAt = usePlayerStore((s) => s.playQueueAt);
  const liked = usePlayerStore((s) =>
    playlist != null ? s.likedPlaylistIds.includes(playlist.id) : false,
  );
  const togglePlaylistLike = usePlayerStore((s) => s.togglePlaylistLike);
  const [toast, setToast] = useState<string | null>(null);

  if (playlist == null) {
    return (
      <SafeAreaView style={styles.safe} edges={["bottom"]}>
        <View style={styles.empty}>
          <Text style={styles.emptyArt}>⛵</Text>
          <Text style={styles.emptyTitle}>歌单不存在</Text>
          <Text style={styles.emptyDesc}>这片航线可能已经消失了，回去看看别的歌单吧。</Text>
          <Pressable style={({ pressed }) => [styles.emptyBtn, pressed && styles.pressed]} onPress={() => router.back()}>
            <Text style={styles.emptyBtnText}>返回上一页</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const tracks = playlistTracks(playlist);
  const hasTracks = tracks.length > 0;
  const totalSec = playlistTotalDuration(playlist);

  const onPlayAll = () => {
    if (!hasTracks) return;
    playQueue(tracks, { type: "playlist", id: playlist.id });
    router.push("/player");
  };

  const onPlayAt = (index: number) => {
    if (!hasTracks) return;
    playQueueAt(tracks, { type: "playlist", id: playlist.id }, index);
    router.push("/player");
  };

  const onToggleFavorite = () => {
    togglePlaylistLike(playlist.id);
    setToast(liked ? `已取消收藏《${playlist.name}》` : `已收藏《${playlist.name}》`);
  };

  const onShare = () => {
    Share.share({
      message: `给你推荐一个歌单《${playlist.name}》：${tracks.length} 首 · ${formatMinutes(
        totalSec,
      )}\ndrift://playlist/${playlist.id}`,
    }).catch((e) => console.warn("[share]", e));
  };

  return (
    <SafeAreaView style={styles.safe} edges={["bottom"]}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* 头部 */}
        <View style={styles.header}>
          <View style={styles.coverWrap}>
            <Image
              source={imageSource(playlist.cover)}
              style={styles.cover}
              contentFit="cover"
              transition={200}
            />
            {playlist.ribbon ? (
              <View style={[styles.ribbon, playlist.ribbon.gold && styles.ribbonGold]}>
                <Text style={styles.ribbonText}>{playlist.ribbon.label}</Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.kicker}>PLAYLIST · {playlist.scene}</Text>
          <Text style={styles.name}>{playlist.name}</Text>
          <Text style={styles.desc}>{playlist.desc}</Text>
          <Text style={styles.stats}>
            {playlist.meta.plays}播放 · {playlist.meta.dms}弹幕 · {playlist.meta.time} ·{" "}
            {tracks.length} 首 / {formatMinutes(totalSec)}
          </Text>
        </View>

        {/* 操作行 */}
        <View style={styles.actions}>
          <Pressable
            onPress={onPlayAll}
            disabled={!hasTracks}
            style={({ pressed }) => [
              styles.playAll,
              !hasTracks && styles.disabled,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.playAllText}>▶ 播放全部</Text>
          </Pressable>
          <Pressable
            onPress={onToggleFavorite}
            style={({ pressed }) => [styles.actionBtn, pressed && styles.pressed]}
          >
            <Text style={[styles.actionBtnText, liked && styles.actionBtnTextLiked]}>
              {liked ? "★ 已收藏" : "☆ 收藏"}
            </Text>
          </Pressable>
          <Pressable
            onPress={onShare}
            style={({ pressed }) => [styles.actionBtn, pressed && styles.pressed]}
          >
            <Text style={styles.actionBtnText}>↗ 分享</Text>
          </Pressable>
        </View>

        {hasTracks ? (
          <View style={styles.trackList}>
            <PlaylistTrackList playlist={playlist} onPlayAt={onPlayAt} />
          </View>
        ) : (
          <View style={styles.empty}>
            <Text style={styles.emptyArt}>⛵</Text>
            <Text style={styles.emptyTitle}>歌单还在筹备中</Text>
            <Text style={styles.emptyDesc}>这片航线刚画了一半，先去听听别的歌吧。</Text>
            <Pressable style={({ pressed }) => [styles.emptyBtn, pressed && styles.pressed]} onPress={() => router.back()}>
              <Text style={styles.emptyBtnText}>返回上一页</Text>
            </Pressable>
          </View>
        )}

        {hasTracks ? <PlaylistRecommend currentId={playlist.id} /> : null}
      </ScrollView>
      <Toast text={toast} onDone={() => setToast(null)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "transparent",
  },
  scroll: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.sectionLg,
  },
  header: {
    alignItems: "flex-start",
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  coverWrap: {
    position: "relative",
    alignSelf: "center",
    marginBottom: spacing.md,
  },
  cover: {
    width: 180,
    height: 180,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.linePanel,
    shadowColor: glow.pink,
    shadowOpacity: 0.45,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 0 },
    elevation: 10,
  },
  ribbon: {
    position: "absolute",
    top: 10,
    left: 10,
    backgroundColor: colors.pink,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  ribbonGold: {
    backgroundColor: colors.gold,
  },
  ribbonText: {
    color: "#fff",
    fontSize: font.xs,
    fontWeight: "700",
  },
  kicker: {
    color: colors.ink3,
    fontSize: font.xs,
    letterSpacing: 2,
    textAlign: "center",
    alignSelf: "center",
  },
  name: {
    color: colors.ink,
    fontSize: font.xxl,
    fontWeight: "700",
    textAlign: "center",
  },
  desc: {
    color: colors.ink3,
    fontSize: font.sm,
    lineHeight: 20,
    textAlign: "center",
  },
  stats: {
    color: colors.ink2,
    fontSize: font.sm,
    textAlign: "center",
    marginTop: spacing.sm,
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
    marginVertical: spacing.lg,
  },
  playAll: {
    backgroundColor: colors.pink,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    shadowColor: glow.pink,
    shadowOpacity: 0.45,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 0 },
    elevation: 6,
  },
  playAllText: {
    color: "#fff",
    fontSize: font.md,
    fontWeight: "700",
  },
  actionBtn: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: "rgba(255, 255, 255, 0.10)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.22)",
  },
  actionBtnText: {
    color: colors.ink2,
    fontSize: font.sm,
    fontWeight: "600",
  },
  actionBtnTextLiked: {
    color: colors.gold,
  },
  disabled: {
    opacity: 0.45,
  },
  pressed: { opacity: 0.85 },
  trackList: {
    marginTop: spacing.sm,
  },
  empty: {
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
    paddingVertical: spacing.section,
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
  emptyBtn: {
    marginTop: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.pink,
  },
  emptyBtnText: {
    color: "#fff",
    fontSize: font.md,
    fontWeight: "600",
  },
});