/**
 * postinstall 补丁：修复 react-native-track-player 5.0.0-alpha0 的模块命名不一致 bug。
 *
 * 根因：原生 TurboModule 注册名为 "TrackPlayer"，但 lib 层 TrackPlayerModule.js
 * 用 NativeModules.TrackPlayerModule（不存在的旧名）取模块 → 恒为 null →
 * Capability/RepeatMode/RatingType 等常量在模块求值时读 null 崩溃
 * "Cannot read property 'CAPABILITY_PLAY' of null"。
 *
 * 修复：TrackPlayerModule.js 改为 TurboModuleRegistry.getEnforcing('TrackPlayer')
 * （新架构下 TurboModule 常量会作为模块属性暴露，各常量枚举即可正常取值）。
 * 幂等：内容已含 getEnforcing 则跳过。
 */
const fs = require("node:fs");
const path = require("node:path");

const PKG = path.join(__dirname, "..", "node_modules", "react-native-track-player", "lib", "src");

/** 修复 TrackPlayerModule.js 的模块获取方式 */
function patchTrackPlayerModule() {
  const target = path.join(PKG, "TrackPlayerModule.js");
  if (!fs.existsSync(target)) {
    console.log("[patch-rntp-v5] TrackPlayerModule.js 不存在，跳过");
    return false;
  }
  let content = fs.readFileSync(target, "utf8");
  if (content.includes("TurboModuleRegistry.getEnforcing('TrackPlayer')")) {
    console.log("[patch-rntp-v5] TrackPlayerModule.js 已补丁，跳过");
    return true;
  }
  const NEW =
    "import { TurboModuleRegistry } from 'react-native';\n" +
    "// [patch-rntp-v5] alpha0 用 NativeModules.TrackPlayerModule（旧名，恒为 null）；\n" +
    "// 原生模块注册名为 'TrackPlayer'，改用 TurboModuleRegistry 正确获取\n" +
    "export default TurboModuleRegistry.getEnforcing('TrackPlayer');\n";
  fs.writeFileSync(target, NEW, "utf8");
  console.log("[patch-rntp-v5] ✅ TrackPlayerModule.js 已改用 TurboModuleRegistry");
  return true;
}

/** 把常量文件里指向 NativeTrackPlayer 的 import 回退为 TrackPlayerModule（已修复） */
function revertConstantImports() {
  for (const file of ["Capability.js", "RepeatMode.js"]) {
    const target = path.join(PKG, "constants", file);
    if (!fs.existsSync(target)) continue;
    let content = fs.readFileSync(target, "utf8");
    if (content.includes("'../TrackPlayerModule'")) continue;
    content = content.replace(
      "import TrackPlayer from '../NativeTrackPlayer';",
      "import TrackPlayer from '../TrackPlayerModule';",
    );
    fs.writeFileSync(target, content, "utf8");
    console.log(`[patch-rntp-v5] ↪ ${file} 已回退为读取 TrackPlayerModule`);
  }
}

patchTrackPlayerModule();
revertConstantImports();
console.log("[patch-rntp-v5] 完成");
