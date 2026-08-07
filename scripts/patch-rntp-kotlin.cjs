/**
 * postinstall 补丁：修复 react-native-track-player 4.1.2 与 React Native 0.86+ 的
 * Kotlin 编译不兼容（Arguments.fromBundle 要求非空 Bundle，而 originalItem 为可空）。
 *
 * 幂等：已补丁则跳过；重装依赖后 npm install 会自动重新应用。
 */
const fs = require("node:fs");
const path = require("node:path");

const TARGET = path.join(
  __dirname,
  "..",
  "node_modules",
  "react-native-track-player",
  "android",
  "src",
  "main",
  "java",
  "com",
  "doublesymmetry",
  "trackplayer",
  "module",
  "MusicModule.kt",
);

// 原代码 → 修复后代码（成对替换，幂等由 MARKER 保证）
const FIXES = [
  {
    marker: "originalItem?.let { Arguments.fromBundle(it) }",
    from: "callback.resolve(Arguments.fromBundle(musicService.tracks[index].originalItem))",
    to: "callback.resolve(musicService.tracks[index].originalItem?.let { Arguments.fromBundle(it) })",
  },
  {
    marker: "getCurrentTrackIndex()].originalItem?.let",
    from:
      "else Arguments.fromBundle(\n" +
      "                musicService.tracks[musicService.getCurrentTrackIndex()].originalItem\n" +
      "            )",
    to:
      "else musicService.tracks[musicService.getCurrentTrackIndex()].originalItem?.let {\n" +
      "                Arguments.fromBundle(it)\n" +
      "            }",
  },
];

if (!fs.existsSync(TARGET)) {
  console.log("[patch-rntp] 目标文件不存在，跳过（react-native-track-player 未安装？）");
  process.exit(0);
}

let content = fs.readFileSync(TARGET, "utf8");
const alreadyPatched = FIXES.every((f) => content.includes(f.marker));

if (alreadyPatched) {
  console.log("[patch-rntp] MusicModule.kt 已打过补丁，跳过");
  process.exit(0);
}

for (const fix of FIXES) {
  if (!content.includes(fix.from)) {
    console.error(`[patch-rntp] ⚠️ 未匹配到原始代码段，跳过该处（库版本可能已变）：${fix.marker.slice(0, 40)}…`);
    continue;
  }
  content = content.replace(fix.from, fix.to);
}

fs.writeFileSync(TARGET, content, "utf8");
console.log("[patch-rntp] ✅ 已修复 MusicModule.kt 的 Bundle 可空性编译错误");
