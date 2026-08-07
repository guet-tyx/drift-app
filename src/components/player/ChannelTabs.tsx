import { Pressable, StyleSheet, Text, View } from "react-native";

import { ChannelIcon } from "@/components/home/ChannelIcon";
import { CHANNELS } from "@/data/channels";
import { tracksByIds } from "@/lib/music-utils";
import { buildFmQueue, usePlayerStore } from "@/stores/player";
import { colors, font, radius, spacing } from "@/theme";

/** 频道配色（与首页一致） */
const CHANNEL_COLORS: Record<string, string> = {
  "ch-night": colors.gold,
  "ch-jp": colors.pinkBright,
  "ch-study": colors.ice,
  "ch-rain": colors.blueBright,
  "ch-fm": colors.pink,
};

/** 播放器内频道切换条：点按切换频道（私人 FM 走推荐引擎生成队列） */
export function ChannelTabs() {
  const channelId = usePlayerStore((s) => s.channelId);
  const switchChannel = usePlayerStore((s) => s.switchChannel);

  const onSelect = (id: string) => {
    if (id === channelId) return;
    if (id === "ch-fm") {
      switchChannel("ch-fm", buildFmQueue());
    } else {
      const ch = CHANNELS.find((c) => c.id === id);
      if (ch) switchChannel(id, tracksByIds(ch.trackIds));
    }
  };

  return (
    <View style={styles.row}>
      {CHANNELS.map((ch) => {
        const active = ch.id === channelId;
        return (
          <Pressable
            key={ch.id}
            onPress={() => onSelect(ch.id)}
            style={[styles.tab, active && styles.tabActive]}
          >
            <ChannelIcon channelId={ch.id} color={active ? "#fff" : (CHANNEL_COLORS[ch.id] ?? colors.ink3)} size={14} />
            <Text style={[styles.tabText, active && styles.tabTextActive]}>
              {ch.name.replace("频道", "")}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
  },
  tab: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: "rgba(255, 255, 255, 0.10)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.22)",
  },
  tabActive: {
    backgroundColor: colors.pink,
    borderColor: colors.pink,
  },
  tabText: {
    color: colors.ink,
    fontSize: font.sm,
    fontWeight: "500",
  },
  tabTextActive: {
    color: "#fff",
    fontWeight: "600",
  },
});
