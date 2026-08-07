import { Pressable, ScrollView, StyleSheet, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { CharacterStrip } from "@/components/home/CharacterStrip";
import { Hero } from "@/components/home/Hero";
import { Marquee } from "@/components/home/Marquee";
import { PlaylistRail } from "@/components/home/PlaylistRail";
import { usePlayerStore } from "@/stores/player";
import { colors, font, radius, spacing } from "@/theme";

/** 首页（对应网站 page.tsx：Hero → Marquee → Character → Playlist；Player 在 P2 接入） */
export default function HomeScreen() {
  const initError = usePlayerStore((s) => s.initError);
  const retryInit = usePlayerStore((s) => s.retryInit);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "transparent" }} edges={["top"]}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 48 }}
        showsVerticalScrollIndicator={false}
      >
        {initError ? (
          <Pressable style={styles.retry} onPress={() => retryInit()}>
            <Text style={styles.retryText} numberOfLines={2}>
              ⚠️ 音频引擎初始化失败，点按重试{initError ? `（${initError}）` : ""}
            </Text>
          </Pressable>
        ) : null}
        <Hero />
        <Marquee />
        <CharacterStrip />
        <PlaylistRail />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  retry: {
    marginHorizontal: spacing.xl,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    backgroundColor: "rgba(248, 113, 113, 0.15)",
    borderWidth: 1,
    borderColor: "rgba(248, 113, 113, 0.4)",
    borderRadius: radius.md,
  },
  retryText: {
    color: colors.danger,
    fontSize: font.sm,
    textAlign: "center",
  },
});