import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";

import { colors, glow, radius } from "@/theme";

// reanimated 的 useSharedValue 返回的是可变共享值（设计上即就地更新），
// react-hooks/immutability 按普通 ref 规则误判手势/布局回调内的赋值，整体免除
/* eslint-disable react-hooks/immutability */

type Props = {
  /** 当前进度 0-100 */
  progress: number;
  /** 曲目总时长（秒） */
  duration: number;
  /** 拖动完成时回调（秒） */
  onSeek: (seconds: number) => void;
};

/**
 * 可拖进度条（自绘：gesture-handler Pan + reanimated，不引入原生 Slider）
 * 拖动中只更新 UI 位置，松手才回调 onSeek（对应网站 seekTarget 机制，播放不中断）
 */
export function ProgressSlider({ progress, duration, onSeek }: Props) {
  const barWidth = useSharedValue(0);
  const thumbX = useSharedValue(0);
  const dragging = useSharedValue(false);

  // 非拖动时：进度 → thumb 位置
  useEffect(() => {
    if (!dragging.value) {
      thumbX.value = (progress / 100) * barWidth.value;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progress]);

  const pan = Gesture.Pan()
    .onBegin((e) => {
      dragging.value = true;
      thumbX.value = Math.min(Math.max(e.x, 0), barWidth.value);
    })
    .onUpdate((e) => {
      thumbX.value = Math.min(Math.max(e.x, 0), barWidth.value);
    })
    .onEnd(() => {
      dragging.value = false;
      const pct = barWidth.value > 0 ? thumbX.value / barWidth.value : 0;
      runOnJS(onSeek)(pct * duration);
    });

  const fillStyle = useAnimatedStyle(() => ({ width: thumbX.value }));
  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: thumbX.value - 8 }],
  }));

  return (
    <View
      style={styles.container}
      onLayout={(e) => {
        barWidth.value = e.nativeEvent.layout.width;
        thumbX.value = (progress / 100) * e.nativeEvent.layout.width;
      }}
    >
      <GestureDetector gesture={pan}>
        <View style={styles.touchArea}>
          <View style={styles.track}>
            <Animated.View style={[styles.fill, fillStyle]} />
          </View>
          <Animated.View style={[styles.thumb, thumbStyle]} />
        </View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 32,
    justifyContent: "center",
  },
  touchArea: {
    height: 32,
    justifyContent: "center",
    position: "relative",
  },
  track: {
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.line2,
    overflow: "hidden",
  },
  fill: {
    position: "absolute",
    left: 0,
    top: 0,
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.pink,
  },
  thumb: {
    position: "absolute",
    top: 8,
    left: 0,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.pinkBright,
    shadowColor: glow.pink,
    shadowOpacity: 0.6,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 0 },
    elevation: 4,
  },
});
