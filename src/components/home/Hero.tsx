import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { ChannelIcon } from "@/components/home/ChannelIcon";
import { GlassCard } from "@/components/shared/GlassCard";
import { CHANNELS, type Channel } from "@/data/channels";
import { tracksByIds } from "@/lib/music-utils";
import { usePlayerStore } from "@/stores/player";
import { colors, font, glow, radius, spacing } from "@/theme";

/** 频道图标配色（SVG 矢量，规避模拟器 emoji/字体图标渲染异常） */
const CHANNEL_COLORS: Record<string, string> = {
  "ch-night": colors.gold,
  "ch-jp": colors.pinkBright,
  "ch-study": colors.ice,
  "ch-rain": colors.blueBright,
  "ch-fm": colors.pink,
};

/**
 * 首屏 Hero（网站 Hero 简化版）：标题 + 标语 + 5 频道快捷入口
 * 频道卡片点击 → 播放该频道曲目 + 打开全屏播放器
 */
export function Hero() {
  const playQueue = usePlayerStore((s) => s.playQueue);

  const onChannel = (ch: Channel) => {
    playQueue(tracksByIds(ch.trackIds), { type: "channel", id: ch.id });
    router.push("/player");
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.titleBlock}>
        <Text style={styles.eyebrow}>星海版 · 二次元音乐电台</Text>
        <Text style={styles.title}>
          <Text style={styles.titlePink}>漂流</Text>
          <Text style={styles.titleBlue}> DRIFT</Text>
        </Text>
        <Text style={styles.slogan}>把心事折进纸船，让旋律载着它漂向深海</Text>
      </View>

      <View style={styles.channelGrid}>
        {CHANNELS.map((ch) => (
          <Pressable
            key={ch.id}
            onPress={() => onChannel(ch)}
            style={({ pressed }) => [styles.channelWrap, pressed && styles.pressed]}
          >
            <GlassCard style={styles.channelCard} glowColor={glow.pink}>
              <ChannelIcon channelId={ch.id} color={CHANNEL_COLORS[ch.id] ?? colors.ink2} size={34} />
              <Text style={styles.channelName}>{ch.name.replace("频道", "")}</Text>
            </GlassCard>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: spacing.xl,
    paddingTop: 64,
    paddingBottom: spacing.xl,
  },
  titleBlock: {
    marginBottom: spacing.xxl,
  },
  eyebrow: {
    color: colors.ink3,
    fontSize: font.sm,
    letterSpacing: 4,
    marginBottom: spacing.sm,
  },
  title: {
    fontSize: 44,
    fontWeight: "800",
    letterSpacing: 2,
    lineHeight: 54,
  },
  titlePink: { color: colors.pink },
  titleBlue: { color: colors.blueBright },
  slogan: {
    color: colors.ink2,
    fontSize: font.md,
    marginTop: spacing.sm,
  },
  channelGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.md,
  },
  channelWrap: {
    width: "30.5%",
  },
  channelCard: {
    width: "100%",
    paddingVertical: spacing.lg,
    alignItems: "center",
    gap: spacing.sm,
    borderRadius: radius.lg,
  },
  pressed: { opacity: 0.75 },
  channelName: {
    color: colors.ink,
    fontSize: font.sm,
    // ⚠️ 勿用 fontWeight: "600"：Android 系统中文字体无该字重会渲染异常
  },
});
