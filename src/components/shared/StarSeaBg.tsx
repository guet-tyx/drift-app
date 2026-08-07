import { Image } from "expo-image";
import { StyleSheet, View } from "react-native";

import { imageSource } from "@/lib/image-map";
import { colors } from "@/theme";

/**
 * 全站固定背景层：AI 生成星海氛围图 + 深色蒙版压暗（对应网站 StarSeaBg）
 * pointerEvents=none 不拦截触摸；置于所有路由内容之下
 */
export function StarSeaBg() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Image
        source={imageSource("/images/star-sea-bg.webp")}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        transition={300}
      />
      <View style={styles.overlay} />
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(3, 6, 15, 0.55)",
  },
});

/** 星海背景的底色（供根布局作为 backgroundColor，避免背景图未加载时闪白） */
export const STAR_SEA_BG_COLOR = colors.bg;
