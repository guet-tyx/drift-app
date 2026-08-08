import { Image } from "expo-image";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ChannelTabs } from "@/components/player/ChannelTabs";
import { ProgramList } from "@/components/player/ProgramList";
import { ProgressSlider } from "@/components/player/ProgressSlider";
import { SleepTimerSheet } from "@/components/player/SleepTimerSheet";
import { imageSource } from "@/lib/image-map";
import { usePlayerStore, type PlayMode } from "@/stores/player";
import { colors, font, glow, radius, spacing } from "@/theme";

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

const MODE_LABEL: Record<PlayMode, string> = {
  order: "🔁",
  loop: "🔂",
  shuffle: "🔀",
};

/** 全屏播放器（app/player，Modal 呈现） */
export default function PlayerScreen() {
  const track = usePlayerStore((s) => s.tracks[s.currentIndex]);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const progress = usePlayerStore((s) => s.progress);
  const currentTime = usePlayerStore((s) => s.currentTime);
  const duration = usePlayerStore((s) => s.duration);
  const volume = usePlayerStore((s) => s.volume);
  const muted = usePlayerStore((s) => s.muted);
  const playMode = usePlayerStore((s) => s.playMode);
  const failed = usePlayerStore((s) => s.failed);
  const sleepMode = usePlayerStore((s) => s.sleepMode);
  const hostBubbleOn = usePlayerStore((s) => s.hostBubbleOn);
  const hostVoiceOn = usePlayerStore((s) => s.hostVoiceOn);
  const liked = usePlayerStore((s) => (track ? s.likedIds.includes(track.id) : false));
  const { toggle, next, prev, seekTo, cyclePlayMode, toggleLike, toggleMute, setVolume, toggleHostBubble, toggleHostVoice } =
    usePlayerStore.getState();
  const [sleepSheetVisible, setSleepSheetVisible] = useState(false);

  if (!track) return null;

  return (
    <SafeAreaView style={styles.safe}>
      {/* 顶栏 */}
      <View style={styles.topbar}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.closeBtn}>
          <Text style={styles.closeText}>⌄</Text>
        </Pressable>
        <Text style={styles.topbarTitle}>星海电台</Text>
        <View style={styles.topRight}>
          <Pressable onPress={toggleHostBubble} hitSlop={8} style={styles.sleepBtn}>
            <Text style={[styles.sleepText, hostBubbleOn && styles.sleepTextActive]}>💬</Text>
          </Pressable>
          <Pressable
            onPress={toggleHostVoice}
            hitSlop={8}
            style={styles.sleepBtn}
            // 主持语音依赖气泡开启（同网站语境）；关闭时置灰
            disabled={!hostBubbleOn}
          >
            <Text
              style={[
                styles.sleepText,
                hostVoiceOn && hostBubbleOn && styles.sleepTextActive,
                !hostBubbleOn && styles.sleepTextDisabled,
              ]}
            >
              语音
            </Text>
          </Pressable>
          <Pressable onPress={() => setSleepSheetVisible(true)} hitSlop={8} style={styles.sleepBtn}>
            <Text style={[styles.sleepText, sleepMode != null && styles.sleepTextActive]}>定时</Text>
          </Pressable>
        </View>
      </View>

      {/* 频道切换 */}
      <ChannelTabs />

      {/* 封面 */}
      <View style={styles.artWrap}>
        <Image source={imageSource(track.cover)} style={styles.art} contentFit="cover" transition={300} />
      </View>

      {/* 曲目信息 */}
      <View style={styles.info}>
        <Text style={styles.title} numberOfLines={1}>
          {track.t}
        </Text>
        <Text style={styles.sub} numberOfLines={1}>
          {track.s}
        </Text>
        {failed ? <Text style={styles.failed}>⚠ 音频源加载失败，已尝试全部源</Text> : null}
      </View>

      {/* 进度 */}
      <View style={styles.progressArea}>
        <ProgressSlider progress={progress} duration={duration} onSeek={seekTo} />
        <View style={styles.timeRow}>
          <Text style={styles.time}>{formatTime(currentTime)}</Text>
          <Text style={styles.time}>{formatTime(duration)}</Text>
        </View>
      </View>

      {/* 主控制 */}
      <View style={styles.controls}>
        <Pressable onPress={cyclePlayMode} hitSlop={8} style={styles.sideBtn}>
          <Text style={styles.sideText}>{MODE_LABEL[playMode]}</Text>
        </Pressable>
        <Pressable onPress={prev} hitSlop={8} style={styles.sideBtn}>
          <Text style={styles.skipText}>⏮</Text>
        </Pressable>
        <Pressable onPress={toggle} style={styles.playBtn}>
          <Text style={styles.playText}>{isPlaying ? "⏸" : "▶"}</Text>
        </Pressable>
        <Pressable onPress={next} hitSlop={8} style={styles.sideBtn}>
          <Text style={styles.skipText}>⏭</Text>
        </Pressable>
        <Pressable onPress={() => toggleLike(track.id)} hitSlop={8} style={styles.sideBtn}>
          <Text style={[styles.sideText, liked && styles.liked]}>{liked ? "❤️" : "🤍"}</Text>
        </Pressable>
      </View>

      {/* 音量 */}
      <View style={styles.volumeRow}>
        <Pressable onPress={toggleMute} hitSlop={8}>
          <Text style={styles.volText}>{muted || volume === 0 ? "🔇" : "🔊"}</Text>
        </Pressable>
        <View style={styles.volBar}>
          <View style={[styles.volFill, { width: `${(muted ? 0 : volume) * 100}%` }]} />
        </View>
        <View style={styles.volBtns}>
          <Pressable onPress={() => setVolume(Math.max(0, volume - 0.1))} hitSlop={8}>
            <Text style={styles.volText}>−</Text>
          </Pressable>
          <Pressable onPress={() => setVolume(Math.min(1, volume + 0.1))} hitSlop={8}>
            <Text style={styles.volText}>＋</Text>
          </Pressable>
        </View>
      </View>

      {/* 节目单（当前 + 未来数首 / FM 进度） */}
      <ProgramList />

      {/* 定时关闭面板 */}
      <SleepTimerSheet visible={sleepSheetVisible} onClose={() => setSleepSheetVisible(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "rgba(3, 6, 15, 0.88)",
    paddingHorizontal: spacing.xl,
  },
  topbar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: spacing.md,
  },
  topRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  closeBtn: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  sleepBtn: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  sleepText: {
    color: colors.ink3,
    fontSize: font.sm,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  sleepTextActive: {
    color: "#fff",
    backgroundColor: colors.pink,
  },
  sleepTextDisabled: {
    opacity: 0.35,
  },
  closeText: {
    color: colors.ink2,
    fontSize: 28,
    lineHeight: 30,
  },
  topbarTitle: {
    color: colors.ink2,
    fontSize: font.sm,
    letterSpacing: 4,
  },
  artWrap: {
    alignItems: "center",
    marginTop: spacing.xl,
  },
  art: {
    width: 300,
    height: 300,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.linePanel,
    shadowColor: glow.pink,
    shadowOpacity: 0.4,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: 0 },
    elevation: 12,
  },
  info: {
    marginTop: spacing.xxl,
    alignItems: "center",
    gap: spacing.xs,
  },
  title: {
    color: colors.ink,
    fontSize: font.xl,
    fontWeight: "700",
    textAlign: "center",
  },
  sub: {
    color: colors.ink3,
    fontSize: font.sm,
    textAlign: "center",
  },
  failed: {
    color: colors.danger,
    fontSize: font.xs,
    marginTop: spacing.xs,
  },
  progressArea: {
    marginTop: spacing.xl,
  },
  timeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  time: {
    color: colors.ink3,
    fontSize: font.xs,
    fontVariant: ["tabular-nums"],
  },
  controls: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: spacing.xl,
  },
  sideBtn: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  sideText: {
    color: colors.ink2,
    fontSize: 22,
  },
  liked: {
    color: colors.pink,
  },
  skipText: {
    color: colors.ink,
    fontSize: 26,
  },
  playBtn: {
    width: 72,
    height: 72,
    borderRadius: radius.pill,
    backgroundColor: colors.pink,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: glow.pink,
    shadowOpacity: 0.5,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 0 },
    elevation: 8,
  },
  playText: {
    color: "#fff",
    fontSize: 32,
    marginLeft: 2,
  },
  volumeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    marginTop: spacing.xxl,
  },
  volText: {
    color: colors.ink2,
    fontSize: 18,
    width: 24,
    textAlign: "center",
  },
  volBar: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.line2,
    overflow: "hidden",
  },
  volFill: {
    height: 4,
    backgroundColor: colors.blue,
  },
  volBtns: {
    flexDirection: "row",
    gap: spacing.md,
  },
});
