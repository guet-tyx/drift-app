/**
 * postinstall 补丁：修复 react-native-track-player 4.1.2 与 New Architecture 的
 * TurboModule 注解解析不兼容。
 *
 * 根因：MusicModule.kt 大量 `fun xxx(...) = scope.launch { }` 是表达式体，
 * 推断返回 Job（非 Unit）。新架构 interop 解析器要求 @ReactMethod 方法返回 void，
 * 导致运行时 "Unable to parse @ReactMethod annotations" → TrackPlayerModule 加载失败。
 *
 * 修复：表达式体改为块体 `fun xxx(...) { scope.launch { ... } }`（返回 Unit）。
 * 幂等：`= scope.launch` 全部消失即视为已补丁。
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

if (!fs.existsSync(TARGET)) {
  console.log("[patch-rntp-newarch] 目标文件不存在，跳过");
  process.exit(0);
}

let content = fs.readFileSync(TARGET, "utf8");

// 1) 若之前打过错误的 ": Unit" 补丁，先回退
content = content.replace(/fun (\w+\([^)]*\)): Unit = scope\.launch/g, "fun $1 = scope.launch");

// 2) 块体转换，处理两种表达式体写法：
//    a) fun name(params) = scope.launch { ... }
//    b) fun name(params) =<newline>    scope.launch { ... }
const exprPattern = /= ?(?:\r?\n\s*)?scope\.launch \{/g;
const before = (content.match(exprPattern) || []).length;
if (before === 0) {
  console.log("[patch-rntp-newarch] 无表达式体 scope.launch 方法（已补丁或版本已变），跳过");
  process.exit(0);
}

// 写法 a：同行（函数体在 8 空格，launch 收尾在 4 空格）
content = content.replace(
  /fun (\w+\([^)]*\)) = scope\.launch \{([\s\S]*?)^    \}/gm,
  "fun $1 {\n        scope.launch {$2\n    }\n    }",
);
// 写法 b：换行（scope.launch 缩进为 $2，其块收尾缩进与 $2 一致，用回引用 \2 精确匹配）
content = content.replace(
  /fun (\w+\([^)]*\)) =\n(\s+)scope\.launch \{([\s\S]*?)^\2\}/gm,
  "fun $1 {\n$2scope.launch {$3\n$2}\n    }",
);

const after = (content.match(exprPattern) || []).length;
if (after > 0) {
  console.error(`[patch-rntp-newarch] ⚠️ 仍有 ${after} 处未转换，请检查库版本`);
  process.exit(1);
}

fs.writeFileSync(TARGET, content, "utf8");
console.log(`[patch-rntp-newarch] ✅ 已把 ${before} 个 scope.launch 表达式体转为块体（返回 Unit）`);
