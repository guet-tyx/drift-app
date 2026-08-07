import { ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { CharacterStrip } from "@/components/home/CharacterStrip";
import { Hero } from "@/components/home/Hero";
import { Marquee } from "@/components/home/Marquee";
import { PlaylistRail } from "@/components/home/PlaylistRail";
import { colors } from "@/theme";

/** 首页（对应网站 page.tsx：Hero → Marquee → Character → Playlist；Player 在 P2 接入） */
export default function HomeScreen() {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "transparent" }} edges={["top"]}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 48 }}
        showsVerticalScrollIndicator={false}
      >
        <Hero />
        <Marquee />
        <CharacterStrip />
        <PlaylistRail />
      </ScrollView>
    </SafeAreaView>
  );
}
