import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import TrackPlayer from "react-native-track-player";

import { ErrorBoundary } from "@/components/shared/ErrorBoundary";
import { StarSeaBg, STAR_SEA_BG_COLOR } from "@/components/shared/StarSeaBg";
import { HostBubble } from "@/components/player/HostBubble";
import { useSleepTimer } from "@/hooks/useSleepTimer";
import { PlaybackService } from "@/lib/audio/playback-service";
import { usePlayerStore } from "@/stores/player";

/** 注册 RNTP 播放服务（后台线程处理锁屏遥控/状态回写；须在任意 TrackPlayer 调用前） */
TrackPlayer.registerPlaybackService(() => PlaybackService);

/** 根布局：GestureHandlerRootView（进度条手势必需）+ 星海背景 + Stack 路由 */
export default function RootLayout() {
  const init = usePlayerStore((s) => s.init);

  // 定时关闭常驻根布局：倒计时 timer 不随全屏播放器（Modal）卸载销毁
  useSleepTimer();

  useEffect(() => {
    void init();
  }, [init]);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ErrorBoundary>
        <View style={{ flex: 1, backgroundColor: STAR_SEA_BG_COLOR }}>
          <StarSeaBg />
          <StatusBar style="light" />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: "transparent" },
              animation: "fade",
            }}
          >
            <Stack.Screen name="(tabs)" />
            <Stack.Screen
              name="player"
              options={{ presentation: "fullScreenModal", animation: "slide_from_bottom" }}
            />
          </Stack>
          {/* 主持人台词气泡：常驻根布局（不挂在播放器 Modal 内，避免收起后计时失效） */}
          <HostBubble />
        </View>
      </ErrorBoundary>
    </GestureHandlerRootView>
  );
}
