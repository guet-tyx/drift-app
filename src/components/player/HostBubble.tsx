import { Image } from "expo-image";
import { useEffect } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { CHARACTERS } from "@/data/character";
import { CHANNELS } from "@/data/channels";
import { useBondTracker } from "@/hooks/useBondTracker";
import { useHostTrigger } from "@/hooks/useHostTrigger";
import { imageSource } from "@/lib/image-map";
import { usePlayerStore } from "@/stores/player";
import { colors, font, glow, radius, spacing } from "@/theme";

/** 气泡自动消失时长（对齐网站 HOST_BUBBLE_MS） */
const HOST_BUBBLE_MS = 6000;

/**
 * 主持人台词气泡（对齐网站 HostBubble，App 特化）：
 * - 随根布局常驻，绝对定位于底部（MiniPlayer 之上），全路由可见
 * - 内部常驻 useHostTrigger（触发）+ useBondTracker（收听计数，与气泡显示解耦）
 * - bubbleKey 变化重挂载，6s 后自动关闭；✕ 手动关闭
 * - 头像点击暂空（D1 聊天页接入后跳 /chat/roleId）
 */
export function HostBubble() {
  const channelId = usePlayerStore((s) => s.channelId);
  const { text, trigger, bubbleKey, visible, close } = useHostTrigger();
  useBondTracker();

  // 气泡停留约 6s 后自动关闭（bubbleKey 变化即重置计时）
  useEffect(() => {
    if (!visible) return;
    const t = setTimeout(close, HOST_BUBBLE_MS);
    return () => clearTimeout(t);
  }, [bubbleKey, visible, close]);

  if (!visible || !text || !channelId) return null;

  const channel = CHANNELS.find((c) => c.id === channelId);
  const host = channel?.host ? CHARACTERS.find((c) => c.id === channel.host) : null;
  if (!host) return null;

  const triggerMeta =
    trigger === "per3" ? " · 换曲介绍" : trigger === "idle" ? " · 陪伴" : "";

  return (
    <View style={styles.wrap} pointerEvents="box-none">
      <View style={styles.bubble} key={bubbleKey}>
        <Image source={imageSource(host.avatar)} style={styles.avatar} contentFit="cover" />
        <View style={styles.speech}>
          <Text style={styles.text}>{text}</Text>
          <Text style={styles.meta}>
            ── {host.name} · {channel?.name}
            {triggerMeta}
          </Text>
        </View>
        <Pressable onPress={close} hitSlop={10} style={styles.closeBtn}>
          <Text style={styles.closeText}>✕</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 120,
    zIndex: 900,
    paddingHorizontal: spacing.xl,
  },
  bubble: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    alignSelf: "flex-start",
    maxWidth: "88%",
    backgroundColor: colors.panel2,
    borderColor: colors.linePanel,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.md,
    shadowColor: glow.pink,
    shadowOpacity: 0.28,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 0 },
    elevation: 6,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.linePanel,
  },
  speech: {
    flex: 1,
    gap: 2,
  },
  text: {
    color: colors.ink,
    fontSize: font.sm,
    lineHeight: 18,
  },
  meta: {
    color: colors.ink3,
    fontSize: font.xs,
  },
  closeBtn: {
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  closeText: {
    color: colors.ink3,
    fontSize: font.sm,
  },
});