# 漂流 DRIFT · 星海版移动端 App

把心事折进纸船，让旋律载着它漂向深海。

「漂流 DRIFT」是一个二次元风格的音乐电台 App，将同名 Web 网站（Next.js 版）的核心听歌体验移植为 **Android / iOS 双端原生 App**。当前为 **MVP 首期**：核心播放体验 + 5 频道电台 + 歌单广场。

## ✨ 功能

- **首页**：星海背景 + 品牌大标题 + 5 频道快捷入口，频道点击即播放该频道曲目并进入全屏播放器
  - 5 频道：深夜（后摇）/ 日系 / 学习 / 雨天 / 私人 FM（动态推荐引擎）
  - 公告跑马灯「航线」、角色区「星海守望者」每日一句、歌单横滑推荐
- **播放器**（全屏 Modal）：曲目列表 / 进度拖动 / 三种播放模式（顺序、单曲、随机）/ 收藏 / 定时关闭（15/30/60/自定义）
- **歌单广场**：风格 × 场景 × 情绪筛选 + 排序，歌单详情可播放全部 / 收藏
- **底部导航**：首页 / 歌单 / 船员证 / 设置
- **Mini Player**：底部常驻播放条，全局切歌

## 🛠 技术栈

| 层 | 选型 |
|---|---|
| 框架 | React Native 0.86 + TypeScript + Expo SDK 57（Development Build） |
| 路由 | expo-router（Stack + Tabs） |
| 状态 | Zustand（player store，语义与网站对齐） |
| 音频 | react-native-track-player（后台播放 / 锁屏控制） |
| 动效 | react-native-reanimated（跑马灯 / 进度条，只动 transform/opacity） |
| 图标 | react-native-svg 纯矢量频道图标（规避模拟器 emoji 渲染异常） |
| 存储 | react-native-mmkv |

## 📁 目录结构

```
app/                      # expo-router 页面
  (tabs)/                 # 底部 Tab：首页 / 歌单 / 船员证 / 设置
  player/                 # 全屏播放器（Modal）
src/
  components/
    home/                 # Hero / Marquee / CharacterStrip / PlaylistRail / ChannelIcon
    player/               # MiniPlayer / ChannelTabs / ProgramList / ProgressSlider / SleepTimerSheet
    shared/               # GlassCard / SectionHead / StarSeaBg（全站玻璃卡 + 星海背景）
  data/                   # 从网站同步的静态数据：曲库 / 歌单 / 频道 / 角色 / 每日一句
  lib/
    audio/                # RNTP 播放服务与封装
    recommend/fmEngine.ts # 私人 FM 推荐引擎（纯 TS）
  stores/player.ts        # 播放状态（Zustand）
  theme/                  # 设计变量（深空蓝玻璃卡配色）
  types/                  # 数据模型（与网站同源）
scripts/                  # 数据同步 / smoke 检查 / 依赖补丁
```

## 🚀 快速开始

```bash
# 1. 安装依赖（postinstall 会自动应用本地依赖补丁）
npm install

# 2. 启动 Metro
npm start

# 3. 构建并运行到 Android 模拟器
npm run android
```

> 说明：本项目需要 **Development Build**（含原生模块：track-player / mmkv / reanimated / svg），`npm run android` 会触发原生编译；`npx expo start` 首次运行时需选择开发客户端。

### 其他脚本

```bash
npm run ios              # 运行到 iOS
npm run web              # Web 预览
npm run sync:data        # 从网站仓库同步静态数据（曲库/歌单/频道/角色）
npm run check:data       # 数据完整性 smoke 检查
npm run typecheck        # TypeScript 类型检查
```

## 🗺 路线图

| 阶段 | 内容 |
|---|---|
| ✅ MVP（当前） | 首页、播放器、5 频道电台、歌单广场 / 详情、收藏、播放模式、定时关闭 |
| 🚧 二期 | AI 角色聊天、漂流瓶、船员证、星海周报、同船弹幕、UGC 歌单 |

详见 [`APP_DEV_PLAN.md`](./APP_DEV_PLAN.md)。

## 📜 版权

- 音频：Kevin MacLeod 作品（CC BY 4.0），仅作原型演示
- 代码：MIT License
