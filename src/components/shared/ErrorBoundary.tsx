import { Component, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, font, radius, spacing } from "@/theme";

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

/**
 * 全局错误边界：渲染异常时兜底展示，避免整屏白屏。
 * 仅捕获子树渲染期错误（异步/事件回调错误请配合 store 的 guard 处理）。
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.warn("[ErrorBoundary]", error);
  }

  reset = () => this.setState({ error: null });

  render() {
    if (this.state.error) {
      return (
        <View style={styles.wrap}>
          <Text style={styles.title}>⛔ 航行途中遇到风浪</Text>
          <Text style={styles.desc} numberOfLines={4}>
            页面渲染出现异常{this.state.error.message ? `：${this.state.error.message}` : ""}
          </Text>
          <Pressable
            style={({ pressed }) => [styles.btn, pressed && styles.btnPressed]}
            onPress={this.reset}
          >
            <Text style={styles.btnText}>重新载入</Text>
          </Pressable>
        </View>
      );
    }
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    backgroundColor: colors.bgDeep,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.xxl,
    gap: spacing.md,
  },
  title: {
    color: colors.ink,
    fontSize: font.lg,
    fontWeight: "600",
    textAlign: "center",
  },
  desc: {
    color: colors.ink3,
    fontSize: font.sm,
    textAlign: "center",
  },
  btn: {
    marginTop: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.pink,
  },
  btnPressed: { opacity: 0.85 },
  btnText: {
    color: "#fff",
    fontSize: font.md,
    fontWeight: "600",
  },
});