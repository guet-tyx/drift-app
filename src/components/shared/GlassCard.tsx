import { StyleSheet, View, type ViewProps } from "react-native";

import { glass } from "@/theme";

type Props = ViewProps & {
  /** 品牌辉光阴影色（传则开启辉光，如 theme.glow.pink / glow.cyan） */
  glowColor?: string;
};

/**
 * 半透明深蓝玻璃卡（对应网站 --panel + --line-panel 描边 + 辉光阴影）
 * 全站卡片统一用本组件，禁止手写 panel 底色
 */
export function GlassCard({ style, glowColor, ...props }: Props) {
  return (
    <View
      style={[
        styles.card,
        glowColor
          ? {
              shadowColor: glowColor,
              shadowOpacity: 0.28,
              shadowRadius: 14,
              shadowOffset: { width: 0, height: 0 },
              elevation: 6,
            }
          : null,
        style,
      ]}
      {...props}
    />
  );
}

const styles = StyleSheet.create({
  card: {
    ...glass,
  },
});
