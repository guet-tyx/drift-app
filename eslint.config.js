// ESLint flat 配置（Expo 官方：eslint-config-expo/flat）
// yarn lint / npm run lint 基于本文件运行
const { defineConfig } = require("eslint/config");
const expoConfig = require("eslint-config-expo/flat");

module.exports = defineConfig([
  expoConfig,
  {
    ignores: [
      // CJS 补丁脚本 / prebuild 插件与 lint 目标无关
      "scripts/**",
      "plugins/**",
      // 单测文件由 jest 校验，不套 app 侧 RN 规则
      "**/__tests__/**",
    ],
  },
]);