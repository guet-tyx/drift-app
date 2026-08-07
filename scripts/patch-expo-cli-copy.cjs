/**
 * postinstall 补丁：修复 @expo/cli 在 Node >=22 + Windows 上复制到
 * 含非 ASCII（如中文）路径时 fs.cpSync 静默失败的问题（prebuild 会因此报
 * 'MainApplication does not exist'）。
 *
 * 幂等：已补丁则跳过。重装依赖后 npm install 会自动重新应用。
 * 参考：https://github.com/nodejs/node/issues/ (cpSync non-ASCII dest on Windows)
 */
const fs = require("node:fs");
const path = require("node:path");

const TARGET = path.join(
  __dirname,
  "..",
  "node_modules",
  "expo",
  "node_modules",
  "@expo",
  "cli",
  "build",
  "src",
  "utils",
  "dir.js",
);

const MARKER = "copyRecursiveSync"; // 已补丁标志

const PATCH = `const copySync = (src, dest)=>{
    const destParent = _path().default.dirname(dest);
    if (!_fs().default.existsSync(destParent)) ensureDirectory(destParent);
    try {
        _fs().default.cpSync(src, dest, {
            recursive: true,
            force: true
        });
    } catch (error) {
        copyRecursiveSync(src, dest);
        return;
    }
    // Node >=22 on Windows silently no-ops fs.cpSync when dest path contains
    // non-ASCII chars (e.g. Chinese). Fall back to a manual recursive copy.
    if (!_fs().default.existsSync(dest)) {
        copyRecursiveSync(src, dest);
    }
};
const copyAsync = async (src, dest)=>{
    const destParent = _path().default.dirname(dest);
    if (!_fs().default.existsSync(destParent)) {
        await _fs().default.promises.mkdir(destParent, {
            recursive: true
        });
    }
    try {
        await _fs().default.promises.cp(src, dest, {
            recursive: true,
            force: true
        });
    } catch (error) {
        copyRecursiveSync(src, dest);
        return;
    }
    if (!_fs().default.existsSync(dest)) {
        copyRecursiveSync(src, dest);
    }
};
const copyRecursiveSync = (src, dest)=>{
    const stat = _fs().default.statSync(src);
    if (stat.isDirectory()) {
        _fs().default.mkdirSync(dest, {
            recursive: true
        });
        for (const entry of _fs().default.readdirSync(src)) {
            copyRecursiveSync(_path().default.join(src, entry), _path().default.join(dest, entry));
        }
    } else {
        _fs().default.mkdirSync(_path().default.dirname(dest), {
            recursive: true
        });
        _fs().default.copyFileSync(src, dest);
    }
};`;

const ORIGINAL = `const copySync = (src, dest)=>{
    const destParent = _path().default.dirname(dest);
    if (!_fs().default.existsSync(destParent)) ensureDirectory(destParent);
    _fs().default.cpSync(src, dest, {
        recursive: true,
        force: true
    });
};
const copyAsync = async (src, dest)=>{
    const destParent = _path().default.dirname(dest);
    if (!_fs().default.existsSync(destParent)) {
        await _fs().default.promises.mkdir(destParent, {
            recursive: true
        });
    }
    await _fs().default.promises.cp(src, dest, {
        recursive: true,
        force: true
    });
};`;

if (!fs.existsSync(TARGET)) {
  console.log("[patch] 目标文件不存在，跳过（expo 未安装？）");
  process.exit(0);
}

const content = fs.readFileSync(TARGET, "utf8");
if (content.includes(MARKER)) {
  console.log("[patch] @expo/cli dir.js 已打过补丁，跳过");
  process.exit(0);
}

if (!content.includes(ORIGINAL.trim())) {
  console.error("[patch] ⚠️ 未匹配到原始代码，跳过（expo 版本可能已升级，请检查）");
  process.exit(0);
}

fs.writeFileSync(TARGET, content.replace(ORIGINAL, PATCH), "utf8");
console.log("[patch] ✅ 已修复 @expo/cli dir.js 的 cpSync 非 ASCII 路径静默失败问题");
