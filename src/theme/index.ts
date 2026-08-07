/**
 * 设计变量（迁移自网站 src/app/globals.css :root + STYLE_GUIDE.md §1）
 * 组件内一律引用本文件常量，禁止写死色值。
 */

/** 颜色（深海配色·玻璃卡版） */
export const colors = {
  /** 深空色系 */
  space: "#050C1E",
  space2: "#0B1020",
  /** 亮色底 */
  bg: "#0B1020",
  bgTop: "#050C1E",
  bgDeep: "#03060F",
  /** 半透明深蓝玻璃卡 */
  panel: "rgba(17, 26, 51, 0.72)",
  panel2: "rgba(13, 21, 40, 0.8)",
  /** 品牌粉（主 CTA） */
  pink: "#FB7299",
  pinkBright: "#FF9BB5",
  pinkDeep: "#F2597F",
  /** 品牌蓝（次要强调） */
  blue: "#00AEEC",
  blueBright: "#40C5F1",
  blueDeep: "#008AC5",
  /** 辅助色 */
  gold: "#C9A063",
  ice: "#7BB1FF",
  /** 页面级浅色文字 */
  ink: "#F1EDE3",
  ink2: "#B8C0CC",
  ink3: "#8E99AC",
  ink4: "rgba(241, 237, 227, 0.5)",
  /** 分隔线/描边（浅色半透明） */
  line: "rgba(123, 177, 255, 0.15)",
  line2: "rgba(123, 177, 255, 0.08)",
  linePanel: "rgba(255, 255, 255, 0.15)",
  /** 状态色 */
  success: "#6EE7B7",
  danger: "#F87171",
} as const;

/** 间距（对应网站 .section 的 96/76 节奏与卡片内距） */
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  section: 48,
  sectionLg: 64,
} as const;

/** 圆角 */
export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999,
} as const;

/** 字号 */
export const font = {
  /** 系统字体栈（网站同样不引入 Web Font） */
  family:
    "-apple-system, BlinkMacSystemFont, 'PingFang SC', 'HarmonyOS Sans SC', 'Microsoft YaHei', 'Segoe UI', sans-serif",
  xs: 11,
  sm: 12,
  base: 14,
  md: 16,
  lg: 18,
  xl: 22,
  xxl: 28,
  hero: 36,
} as const;

/** 渐变规律（品牌渐变统一粉→蓝） */
export const gradients = {
  brand: ["#FB7299", "#00AEEC"] as const,
  text: ["#FB7299", "#FF9BB5"] as const,
} as const;

/** 品牌辉光（阴影色） */
export const glow = {
  pink: "rgba(251, 114, 153, 0.35)",
  cyan: "rgba(0, 174, 236, 0.35)",
} as const;

/** 玻璃卡通用样式（深色卡内浅字） */
export const glass = {
  backgroundColor: colors.panel,
  borderColor: colors.linePanel,
  borderWidth: 1,
  borderRadius: radius.lg,
} as const;
