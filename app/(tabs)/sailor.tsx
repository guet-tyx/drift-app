import { useEffect } from "react";
import { ScrollView, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { BadgeWall } from "@/components/sailor/BadgeWall";
import { MyPlaylists } from "@/components/sailor/MyPlaylists";
import { NicknameForm } from "@/components/sailor/NicknameForm";
import { QuestPanel } from "@/components/sailor/QuestPanel";
import { RecoveryCard } from "@/components/sailor/RecoveryCard";
import { SailorCard } from "@/components/sailor/SailorCard";
import { SkinPicker } from "@/components/sailor/SkinPicker";
import { SectionHead } from "@/components/shared/SectionHead";
import { useIdentityStore } from "@/stores/identity";
import { spacing } from "@/theme";

/** 星尘船员证（B1）：代号/羁绊/任务/皮肤/徽章/我的歌单 + B3 身份恢复 */
export default function SailorScreen() {
  const bootstrap = useIdentityStore((s) => s.bootstrap);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <SectionHead title="星尘船员证" subtitle="匿名，是星海的规则。" />
        <SailorCard />
        <QuestPanel />
        <NicknameForm />
        <SkinPicker />
        <BadgeWall />
        <RecoveryCard />
        <MyPlaylists />
      </ScrollView>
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
    paddingBottom: 48,
    gap: spacing.lg,
  },
});