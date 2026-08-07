import { useEffect, useRef, useState } from "react";
import { Animated, Easing, LayoutChangeEvent, StyleSheet, Text, View } from "react-native";

import { GENRES } from "@/data/marquee";
import { colors, font } from "@/theme";

/** 公告跑马灯（对应网站 MarqueeSection）：双组轨道无缝循环 */
export function Marquee() {
  // RN Animated.Value 需要在渲染期创建实例再交给 effect 使用；
  // react-hooks/refs 视 useRef(init).current 为渲染期读 ref，属既有 RN 惯用法，注释豁免
  // eslint-disable-next-line react-hooks/refs
  const translateX = useRef(new Animated.Value(0)).current;
  const [halfWidth, setHalfWidth] = useState(0);

  useEffect(() => {
    if (halfWidth <= 0) return;
    const anim = Animated.loop(
      Animated.timing(translateX, {
        toValue: -halfWidth,
        duration: halfWidth * 45, // 速度与内容宽度成比例
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    anim.start();
    return () => anim.stop();
  }, [halfWidth, translateX]);

  /** 轨道总宽度的一半 = 单组内容宽度，滚动半宽即完成一次无缝循环 */
  const onTrackLayout = (e: LayoutChangeEvent) => {
    setHalfWidth(e.nativeEvent.layout.width / 2);
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.label}>
        <Text style={styles.labelText}>航线</Text>
      </View>
      <View style={styles.viewport}>
        <Animated.View style={[styles.track, { transform: [{ translateX }] }]} onLayout={onTrackLayout}>
          {[0, 1].map((copy) => (
            <View key={copy} style={styles.group}>
              {GENRES.map((g, i) => (
                <Text key={`${copy}-${i}`} style={styles.item}>
                  {g} <Text style={styles.sep}>·</Text>
                </Text>
              ))}
            </View>
          ))}
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.panel2,
    borderColor: colors.linePanel,
    borderWidth: 1,
    borderRadius: 999,
    marginHorizontal: 24,
    paddingVertical: 6,
  },
  label: {
    backgroundColor: colors.pink,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 3,
    marginLeft: 6,
  },
  labelText: {
    color: "#fff",
    fontSize: font.sm,
    fontWeight: "700",
  },
  viewport: {
    flex: 1,
    overflow: "hidden",
  },
  track: {
    flexDirection: "row",
  },
  group: {
    flexDirection: "row",
    paddingRight: 8,
  },
  item: {
    color: colors.ink2,
    fontSize: font.sm,
    paddingHorizontal: 6,
  },
  sep: {
    color: colors.ink4,
  },
});
