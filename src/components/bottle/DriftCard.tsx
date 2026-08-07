import { router } from "expo-router";
import { useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

import { SnapshotTrackRow } from "@/components/bottle/SnapshotTrackRow";
import { Toast } from "@/components/shared/Toast";
import { playTrackSnapshot } from "@/components/bottle/snapshot-utils";
import { useBottleStore } from "@/stores/bottle";
import type { DriftPost } from "@/types/social";
import { colors, font, radius, spacing } from "@/theme";

type Props = {
  post: DriftPost;
  /** 排行榜位次（今日热榜；1-3 渲染奖牌） */
  rank?: number;
};

const REPORT_REASONS = ["广告推销", "辱骂攻击", "不合适内容"];

const MEDAL: Record<number, string> = { 1: "🥇", 2: "🥈", 3: "🥉" };

/** 漂流广场瓶子卡片：身份 + 文字 + 曲目行 + 点赞/举报/回信数 */
export function DriftCard({ post, rank }: Props) {
  const toggleLike = useBottleStore((s) => s.toggleLike);
  const report = useBottleStore((s) => s.report);
  const [toast, setToast] = useState<string | null>(null);
  const b = post.bottle;
  const displayName = b.nickname ?? b.anonMark;

  const onPlay = () => {
    if (playTrackSnapshot(b.track)) {
      router.push("/player");
    } else {
      setToast("曲库中暂无此曲");
    }
  };

  const onReport = () => {
    Alert.alert("举报这艘船", "理由：", [
      ...REPORT_REASONS.map((reason) => ({
        text: reason,
        onPress: () => {
          void report(b.id, reason, "bottle").then((ok) =>
            setToast(ok ? "已提交举报，感谢反馈" : "举报失败，请稍后再试"),
          );
        },
      })),
      { text: "取消", style: "cancel" as const },
    ]);
  };

  return (
    <View style={[styles.card, rank != null && styles.cardRanked]}>
      <View style={styles.head}>
        {rank != null ? <Text style={styles.medal}>{MEDAL[rank] ?? rank}</Text> : null}
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{b.isSystem ? "📮" : displayName.slice(0, 1)}</Text>
        </View>
        <View style={styles.headText}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>
              {displayName}
            </Text>
            {b.isSystem ? <Text style={styles.systemChip}>星海信使</Text> : null}
          </View>
          <Text style={styles.time}>{bottleStyleName(b.bottleStyle)}</Text>
        </View>
      </View>

      <Text style={styles.text}>{b.text}</Text>

      <SnapshotTrackRow snap={b.track} onPlay={onPlay} />

      <View style={styles.actions}>
        <Pressable
          onPress={() => void toggleLike(b.id)}
          hitSlop={8}
          style={({ pressed }) => [styles.actionBtn, pressed && styles.pressed]}
        >
          <Text style={[styles.actionIcon, post.liked && styles.actionIconOn]}>
            {post.liked ? "💗" : "♡"}
          </Text>
          <Text style={[styles.actionText, post.liked && styles.actionTextOn]}>{post.likeCount}</Text>
        </Pressable>
        <View style={styles.actionBtn}>
          <Text style={styles.actionIcon}>💬</Text>
          <Text style={styles.actionText}>{post.replyCount}</Text>
        </View>
        <Pressable
          onPress={onReport}
          hitSlop={8}
          style={({ pressed }) => [styles.actionBtn, pressed && styles.pressed]}
        >
          <Text style={styles.actionIcon}>⚑</Text>
        </Pressable>
        <View style={styles.flex} />
        <View style={styles.pickedTag}>
          <Text style={styles.pickedTagText}>{b.pickedBy ? "已靠岸" : "漂流中"}</Text>
        </View>
      </View>

      <Toast text={toast} onDone={() => setToast(null)} />
    </View>
  );
}

/** 瓶面样式名（瓶身皮肤文案） */
export function bottleStyleName(style: string): string {
  switch (style) {
    case "crane":
      return "千纸鹤";
    case "star":
      return "星船";
    case "moon":
      return "月船";
    default:
      return "纸船";
  }
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.panel,
    borderColor: colors.linePanel,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  cardRanked: {
    paddingTop: spacing.sm,
  },
  head: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  medal: {
    color: colors.gold,
    fontSize: font.lg,
    fontWeight: "800",
    width: 24,
    textAlign: "center",
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: radius.pill,
    backgroundColor: colors.panel2,
    alignItems: "center",
    justifyContent: "center",
    borderColor: colors.line,
    borderWidth: 1,
  },
  avatarText: { color: colors.ink, fontSize: font.base },
  headText: { flex: 1 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  name: { color: colors.ink, fontSize: font.base, fontWeight: "600", flexShrink: 1 },
  systemChip: {
    color: colors.ice,
    fontSize: font.xs,
    fontWeight: "500",
    backgroundColor: colors.line2,
    borderRadius: radius.sm,
    paddingHorizontal: 4,
    overflow: "hidden",
  },
  time: { color: colors.ink4, fontSize: font.xs, marginTop: 1 },
  text: {
    color: colors.ink2,
    fontSize: font.base,
    lineHeight: 20,
    marginTop: spacing.sm,
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.lg,
    marginTop: spacing.sm,
  },
  actionBtn: { flexDirection: "row", alignItems: "center", gap: 4 },
  actionIcon: { color: colors.ink3, fontSize: font.md },
  actionIconOn: { color: colors.pink },
  actionText: { color: colors.ink3, fontSize: font.sm },
  actionTextOn: { color: colors.pink, fontWeight: "700" },
  flex: { flex: 1 },
  pickedTag: {
    backgroundColor: colors.line2,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  pickedTagText: { color: colors.ink3, fontSize: font.xs },
  pressed: { opacity: 0.7 },
});