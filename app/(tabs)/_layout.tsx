import { Tabs } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import { MiniPlayer } from "@/components/player/MiniPlayer";
import { colors } from "@/theme";

/** Tab 图标：emoji 文本（与网站频道 emoji 风格一致，不引入图标库） */
const TAB_ICONS: Record<string, string> = {
  index: "🏠",
  playlist: "🎵",
  sailor: "🛶",
  settings: "⚙️",
  bottle: "🌊",
};

function TabIcon({ name, focused }: { name: string; focused: boolean }) {
  const icon = TAB_ICONS[name] ?? "•";
  return <Text style={[styles.icon, !focused && styles.iconDim]}>{icon}</Text>;
}

export default function TabLayout() {
  return (
    <View style={styles.container}>
      <Tabs
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: "transparent" },
          tabBarActiveTintColor: colors.pink,
          tabBarInactiveTintColor: colors.ink3,
          tabBarStyle: {
            backgroundColor: colors.panel2,
            borderTopColor: colors.linePanel,
            borderTopWidth: StyleSheet.hairlineWidth,
          },
          tabBarLabelStyle: styles.label,
        }}
      >
        <Tabs.Screen
          name="index"
          options={{ title: "首页", tabBarIcon: ({ focused }) => <TabIcon name="index" focused={focused} /> }}
        />
        <Tabs.Screen
          name="playlist"
          options={{ title: "歌单", tabBarIcon: ({ focused }) => <TabIcon name="playlist" focused={focused} /> }}
        />
        <Tabs.Screen
          name="sailor"
          options={{ title: "船员证", tabBarIcon: ({ focused }) => <TabIcon name="sailor" focused={focused} /> }}
        />
        <Tabs.Screen
          name="bottle"
          options={{ title: "漂流", tabBarIcon: ({ focused }) => <TabIcon name="bottle" focused={focused} /> }}
        />
        <Tabs.Screen
          name="settings"
          options={{ title: "设置", tabBarIcon: ({ focused }) => <TabIcon name="settings" focused={focused} /> }}
        />
      </Tabs>
      <MiniPlayer />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  icon: { fontSize: 20, lineHeight: 24 },
  iconDim: { opacity: 0.55 },
  label: { fontSize: 10, fontWeight: "600" },
});
