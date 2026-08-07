/**
 * prebuild：Android 权限收敛（幂等）。
 *
 * 纯流媒体播放 App 用不到的权限从生成的 AndroidManifest 中移除：
 * - READ/WRITE_EXTERNAL_STORAGE：无本地文件读写需求
 * - SYSTEM_ALERT_WINDOW：悬浮窗仅 debug 构建需要（debug 变体的 src/debug/AndroidManifest.xml 会另行加回，
 *   因此 release 包不再携带该权限，同时不影响 RN dev overlay）
 * - VIBRATE：无振动反馈调用（expo-haptics 依赖已移除）
 *
 * 依赖 /android 由 prebuild 生成，因此必须固化在 config plugin 中。
 * 注意：config-plugins 解析 XML 时属性键带命名空间前缀（$["android:name"]）。
 */
const { withAndroidManifest } = require("@expo/config-plugins");

const BLOCKED_PERMISSIONS = new Set([
  "android.permission.READ_EXTERNAL_STORAGE",
  "android.permission.WRITE_EXTERNAL_STORAGE",
  "android.permission.SYSTEM_ALERT_WINDOW",
  "android.permission.VIBRATE",
]);

module.exports = function withPermissionConvergence(config) {
  return withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest;
    const perms = manifest["uses-permission"];
    if (!Array.isArray(perms)) return cfg;

    const kept = perms.filter(
      (p) => !p.$?.["android:name"] || !BLOCKED_PERMISSIONS.has(p.$["android:name"]),
    );
    if (kept.length !== perms.length) {
      manifest["uses-permission"] = kept;
    }
    return cfg;
  });
};