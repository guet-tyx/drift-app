import { useEffect, useState } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";

import { colors, font, radius, spacing } from "@/theme";

type Props = {
  /** 展示文案；null 时不渲染 */
  text: string | null;
  /** 自动消失时长（ms） */
  duration?: number;
  /** 消失动画完成后回调（把外部 state 置 null 用） */
  onDone?: () => void;
};

/** 顶部轻量提示（受控组件）：text 变化即重置计时，到时淡出后回调 onDone */
export function Toast({ text, duration = 2000, onDone }: Props) {
  const [opacity] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (text == null) {
      opacity.setValue(0);
      return;
    }
    Animated.timing(opacity, { toValue: 1, duration: 160, useNativeDriver: true }).start();
    const timer = setTimeout(() => {
      Animated.timing(opacity, { toValue: 0, duration: 220, useNativeDriver: true }).start(
        ({ finished }) => {
          if (finished) onDone?.();
        },
      );
    }, duration);
    return () => clearTimeout(timer);
  }, [text, duration, onDone, opacity]);

  if (text == null) return null;

  return (
    <Animated.View pointerEvents="none" style={[styles.wrap, { opacity }]}>
      <View style={styles.toast}>
        <Text style={styles.text}>{text}</Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    top: 56,
    left: 0,
    right: 0,
    alignItems: "center",
    zIndex: 999,
  },
  toast: {
    maxWidth: "84%",
    backgroundColor: "rgba(3, 6, 15, 0.92)",
    borderColor: colors.linePanel,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  text: {
    color: colors.ink,
    fontSize: font.sm,
    textAlign: "center",
  },
});