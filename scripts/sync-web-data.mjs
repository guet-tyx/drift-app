#!/usr/bin/env node
/**
 * 同步「漂流 DRIFT」网站静态资产 → App（单一数据源，勿手改目标文件）
 *
 * 源    : D:\agent开发\前端demo\二次元音乐网站
 * 目标  : 本工程 src/（data / types / lib）+ assets/
 *
 * 一、同步纯 TS 无浏览器依赖的数据文件（不包含 localStorage / document / window）
 * 二、同步封面 / 角色立绘等图片资源到 assets/
 * 三、生成 src/lib/image-map.ts —— web 路径（如 /images/covers/cover-t05.webp）
 *     → require() 资源模块的静态映射，供 Image / RNTP artwork 使用
 *
 * 用法  : node scripts/sync-web-data.mjs [--verify]
 *         --verify 同步后运行 tsc --noEmit 校验类型闭合
 */
import { mkdirSync, copyFileSync, existsSync, readdirSync, writeFileSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";

const __dirname = dirname(fileURLToPath(import.meta.url));
const APP_ROOT = resolve(__dirname, "..");
/** 网站仓库根目录：可用环境变量 DRIFT_WEB_ROOT 覆盖（默认 D:\agent开发\前端demo\二次元音乐网站） */
const WEB_ROOT = resolve(
  process.env.DRIFT_WEB_ROOT ?? "D:\\agent开发\\前端demo\\二次元音乐网站",
);

/** 源文件（相对 WEB_ROOT）→ 目标文件（相对 APP_ROOT） */
const FILES = [
  // 共享类型
  ["src/types/music.ts", "src/types/music.ts"],
  // 静态内容数据
  ["src/data/tracks.ts", "src/data/tracks.ts"],
  ["src/data/playlists.ts", "src/data/playlists.ts"],
  ["src/data/channels.ts", "src/data/channels.ts"],
  ["src/data/character.ts", "src/data/character.ts"],
  ["src/data/shio-lines.ts", "src/data/shio-lines.ts"],
  ["src/data/host-lines.ts", "src/data/host-lines.ts"],
  ["src/data/greetings.ts", "src/data/greetings.ts"],
  ["src/data/marquee.ts", "src/data/marquee.ts"],
  ["src/data/stickers.ts", "src/data/stickers.ts"],
  // 纯逻辑（无浏览器依赖）
  // 注：random.ts 不在白名单——App 端是其超集（含 shuffle），同步会被网站版覆盖丢失
  ["src/lib/recommend/fmEngine.ts", "src/lib/recommend/fmEngine.ts"],
  // 社区内容审核：敏感词表 + 客户端前置过滤（服务端 RPC 为权威校验）
  ["src/data/bad-words.ts", "src/data/bad-words.ts"],
  ["src/lib/api/moderation.ts", "src/lib/api/moderation.ts"],
];

/** 角色立绘（public/images 根目录） */
const CHARACTER_FILES = new Set([
  "avatar-sio.png", "avatar-lumen.png", "avatar-soku.png", "avatar-yoe.png",
  "character-main.webp", "lumen-main.webp", "soku-main.webp", "yoe-main.webp",
]);

/**
 * 图片资源目录：web 目录 → assets 目录 → include 过滤 → web 路径。
 * 每个拷贝的文件都会记入 IMAGE_MAP（key = 网站 web 路径，value = 资源相对路径）
 */
const IMAGE_DIRS = [
  {
    webDir: "public/images/covers",
    assetsDir: "assets/covers",
    include: () => true,
    webPathOf: (f) => `/images/covers/${f}`,
  },
  {
    webDir: "public/images/playlist-covers",
    assetsDir: "assets/playlist-covers",
    include: () => true,
    webPathOf: (f) => `/images/playlist-covers/${f}`,
  },
  {
    // t01-t04 引用的 /images/cover-anime-*.png
    webDir: "public/images",
    assetsDir: "assets/covers/anime",
    include: (f) => /^cover-anime-\d+\.png$/.test(f),
    webPathOf: (f) => `/images/${f}`,
  },
  {
    webDir: "public/images",
    assetsDir: "assets/characters",
    include: (f) => CHARACTER_FILES.has(f),
    webPathOf: (f) => `/images/${f}`,
  },
  {
    // 纸船皮肤场景插画（moon 图源缺失，App 端文字降级）
    webDir: "public/images",
    assetsDir: "assets/skins",
    include: (f) => /^boat-(paper|crane|star)\.png$/.test(f),
    webPathOf: (f) => `/images/${f}`,
  },
  {
    // 徽章插画（streak-7/30 图源缺失，App 端文字降级）
    webDir: "public/images",
    assetsDir: "assets/badges",
    include: (f) => /^badge-(first-launch|first-reply|pick-10|listen-3)\.png$/.test(f),
    webPathOf: (f) => `/images/${f}`,
  },
  {
    // 星海氛围背景图（StarSeaBg 固定层）
    webDir: "public/images",
    assetsDir: "assets/backgrounds",
    include: (f) => f === "star-sea-bg.webp",
    webPathOf: (f) => `/images/${f}`,
  },
  {
    // 角色聊天表情包（D2，4 角色 × 8 张 Q 版贴纸）
    webDir: "public/images",
    assetsDir: "assets/stickers",
    include: (f) => /^\w+-sticker-\d{2}\.webp$/.test(f),
    webPathOf: (f) => `/images/${f}`,
  },
];

const BANNER = `/**
 * ⚠️ 本文件由 scripts/sync-web-data.mjs 自动生成，勿手改。
 * 源：${WEB_ROOT}
 * 如需修改请改源仓库后重新执行同步脚本。
 */
`;

if (!existsSync(WEB_ROOT)) {
  console.error(`[sync] 源仓库不存在：${WEB_ROOT}`);
  process.exit(1);
}

console.log(`[sync] 源仓库：${WEB_ROOT}`);

// ---------- 1. TS 数据文件 ----------
let copied = 0;
for (const [src, dest] of FILES) {
  const srcPath = resolve(WEB_ROOT, src);
  const destPath = resolve(APP_ROOT, dest);
  if (!existsSync(srcPath)) {
    console.warn(`[sync] ⚠️ 跳过（源缺失）：${src}`);
    continue;
  }
  mkdirSync(dirname(destPath), { recursive: true });
  copyFileSync(srcPath, destPath);
  copied++;
  console.log(`[sync]   ✓ ${src}`);
}
console.log(`[sync] 数据文件：${copied}/${FILES.length}`);

// ---------- 1.5 原始文本资产（版权清单/许可证 → TS 常量，设置页展示） ----------
/** 文本 → TS 常量文件（JSON.stringify 形式，避免 md 内反引号破坏模板字符串） */
function writeTextTs(destRel, exportName, text, source) {
  const destPath = resolve(APP_ROOT, destRel);
  const banner = `/**
 * ⚠️ 本文件由 scripts/sync-web-data.mjs 自动生成，勿手改。
 * 源：${source}
 */
`;
  writeFileSync(destPath, `${banner}export const ${exportName} = ${JSON.stringify(text)};\n`);
  console.log(`[sync]   ✓ ${destRel}（${text.length} 字符）`);
}

const creditsSrc = resolve(WEB_ROOT, "public/music/CREDITS.md");
if (existsSync(creditsSrc)) {
  writeTextTs("src/data/credits.ts", "CREDITS_MD", readFileSync(creditsSrc, "utf8"), creditsSrc);
} else {
  console.warn("[sync] ⚠️ 跳过（源缺失）：public/music/CREDITS.md");
}
const licenseSrc = resolve(APP_ROOT, "LICENSE");
if (existsSync(licenseSrc)) {
  writeTextTs("src/data/license.ts", "LICENSE_TEXT", readFileSync(licenseSrc, "utf8"), licenseSrc);
} else {
  console.warn("[sync] ⚠️ 跳过（源缺失）：LICENSE");
}

// ---------- 2. 图片资源 + 映射表 ----------
const imageMap = {}; // web 路径 → require 相对路径（相对 src/lib/）
const libDir = resolve(APP_ROOT, "src/lib");

for (const { webDir, assetsDir, include, webPathOf } of IMAGE_DIRS) {
  const srcDir = resolve(WEB_ROOT, webDir);
  if (!existsSync(srcDir)) continue;
  for (const file of readdirSync(srcDir)) {
    if (!include(file)) continue;
    if (!/\.(png|webp|jpg|jpeg)$/i.test(file)) continue;

    const srcPath = join(srcDir, file);
    const destPath = resolve(APP_ROOT, assetsDir, file);
    mkdirSync(dirname(destPath), { recursive: true });
    copyFileSync(srcPath, destPath);
    imageMap[webPathOf(file)] = relative(libDir, destPath).replaceAll("\\", "/");
    console.log(`[sync]   🖼 ${webPathOf(file)}`);
  }
}
console.log(`[sync] 图片资源：${Object.keys(imageMap).length} 张`);

// ---------- 3. 生成 image-map.ts ----------
const mapLines = Object.entries(imageMap)
  .sort(([a], [b]) => (a < b ? -1 : 1))
  .map(([webPath, relPath]) => `  ${JSON.stringify(webPath)}: require(${JSON.stringify(relPath)}),`);

const code = `${BANNER}
/** web 路径 → RN 资源模块 的静态映射（动态 require 无法运行，故构建期生成） */
declare const require: (path: string) => number;

export const IMAGE_MAP: Record<string, number> = {
${mapLines.join("\n")}
};

/** 取 web 路径对应的图片资源（未命中返回 undefined） */
export function imageSource(webPath: string | undefined): number | undefined {
  return webPath ? IMAGE_MAP[webPath] : undefined;
}
`;

writeFileSync(resolve(libDir, "image-map.ts"), code);
console.log(`[sync] 已生成 src/lib/image-map.ts（${mapLines.length} 项）`);

// ---------- 4. 可选类型校验 ----------
if (process.argv.includes("--verify")) {
  console.log("[sync] 运行 tsc --noEmit 校验类型闭合…");
  try {
    execSync("npx tsc --noEmit", { cwd: APP_ROOT, stdio: "inherit" });
    console.log("[sync] ✅ tsc 校验通过");
  } catch {
    console.error("[sync] ❌ tsc 校验失败，请修复后重试");
    process.exit(1);
  }
}

console.log("[sync] 全部完成 ✅");
