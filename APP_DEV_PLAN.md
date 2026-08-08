# 「漂流 DRIFT」移动端 App 开发规划

> 依据：`D:\agent开发\前端demo\二次元音乐网站`（Next.js 16 + TS + Zustand + Supabase 的 Web 重构版，V2.9）
> 目标：将网站核心听歌体验移植为 **Android + iOS 双端原生 App**
> 技术路线（已确认）：**Expo 托管工作流（Development Build）** + **复用网站现有后端** + **首期核心播放体验 MVP**

---

## 1. 项目概述

### 1.1 目标

| 项目 | 内容 |
|---|---|
| App 名称 | 漂流 DRIFT（与网站同名，星海版风格） |
| 平台 | Android 8+ / iOS 15+ |
| 技术栈 | React Native + TypeScript + Expo SDK 54+ |
| 首期范围 | 核心播放体验：首页、播放器、5 频道电台、歌单广场/详情、收藏、播放模式、定时关闭 |
| 二期范围 | 漂流瓶、船员证、星海周报、同船弹幕、UGC 歌单、AI 角色聊天（贴纸 / TTS 二期；核心对话已完成，见 §12） |

### 1.2 设计原则

1. **数据同源**：静态数据（曲库/歌单/频道/角色）从网站仓库同步，不手抄第二份
2. **状态对齐**：Zustand store 语义与网站一致（player/identity/favorites），迁移心智成本最低
3. **后端复用**：Supabase 直连同一项目（用户数据互通），AI 聊天走网站已部署的 Next.js 服务端代理（key 永不进客户端）
4. **体验对齐**：深空蓝玻璃卡视觉 + 克制的动效，只动 transform/opacity

---

## 2. 网站资产盘点（App 迁移来源）

### 2.1 数据资产（可直接迁移/同步）

| 数据 | 文件 | 说明 | App 迁移方式 |
|---|---|---|---|
| 曲库 52 首 | `src/data/tracks.ts` | Track：id/t/s/tag/cover/src[]/mood/scene/duration | 同步脚本拷贝（纯 TS 无 DOM） |
| 歌单 | `src/data/playlists.ts` | Playlist：id/name/tags/trackIds/official/order/meta | 同上 |
| 电台频道 5 个 | `src/data/channels.ts` | Channel：深夜/日系/学习/雨天/私人 FM | 同上 |
| 角色 4 位 | `src/data/character.ts` | 汐/流明/朔空/悠 立绘与档案 | 同上（MVP 仅展示用） |
| 每日一句 | `src/data/shio-lines.ts` / `greetings.ts` | 4 角色 × 3 时段 | 同上 |
| FM 推荐引擎 | `src/lib/recommend/fmEngine.ts` | 纯 TS 无浏览器依赖 | 直接拷贝 |
| 类型定义 | `src/types/music.ts` / `social.ts` | Track/Playlist/Channel/Bottle/Sailor | 拷贝所需部分 |
| 封面 58 张 | `public/images/cover-*.webp`（300×300） | 6 歌单 + 52 曲目 | 压缩后打包进 App（≈1-2MB） |
| 音频 | `public/audio/*.mp3` + `public/music/*.mp3` | 52 首 Kevin MacLeod CC BY 4.0 + 4 首原型 | **远程 URL 流式**（打包体积不可行） |

### 2.2 功能资产（MVP 范围判定）

| 网站区块 | 功能 | MVP | 说明 |
|---|---|---|---|
| Hero | 星空 canvas + 弹幕层 + 视频背景 | 🟡 简化 | 静态星海背景图 + 标题 + 频道入口（不做视频/弹幕） |
| Marquee | 公告跑马灯 | 🟢 做 | reanimated 实现 |
| Character | 角色立绘切换 + 每日一句 + AI 聊天 | 🟢 已做（核心对话） | 立绘 + 每日一句；角色卡点入 AI 聊天（Phase D 核心对话已完成，见 §12） |
| 播放器 | 队列/进度拖动/音量/三种模式/收藏 | 🟢 做 | 核心，见 §5 |
| 多频道电台 | 5 频道 + 节目单 + 插队 | 🟢 做 | 核心 |
| 私人 FM | 推荐引擎 + 进度 | 🟢 做 | 直接迁移 fmEngine |
| 定时关闭 | 15/30/60/自定义 | 🟢 做 | JS 定时器实现 |
| 主持人气泡/语音 TTS | HostBubble/VoiceToggle | 🔴 二期 | TTS 依赖代理，二期 |
| 歌单广场 | 风格×场景×情绪筛选 + 排序 | 🟢 做 | 核心 |
| 歌单详情 | 播放全部/收藏/曲目列表 | 🟢 做 | 核心 |
| UGC 自建歌单 | 三步创建弹窗 | 🔴 二期 | 依赖更多交互复杂度 |
| 漂流瓶 | 投/拾/回信/来讯/分享图 | 🔴 二期 | 依赖 Supabase + view-shot |
| AI 聊天 | 4 角色 persona + 非流式对话 + TTS | 🟢 核心对话已做 | 直连网站 `/api/chat`（`stream:false` + 打字机动效 + 本地降级），见 §12；TTS/贴纸二期 |
| 船员证 | 代号/羁绊/皮肤/徽章 | 🔴 二期 | |
| 星海周报 | 收听追踪/分享图 | 🔴 二期 | |
| 同船弹幕/共听 | Realtime presence | 🔴 二期 | |
| 下载区 | 下载引导 | ⛔ 移除 | App 即下载物 |

### 2.3 后端资产

- **Supabase 项目**：migrations 001~006（sailors/bottles/replies/listeners 表 + RPC + RLS），匿名登录
- **LLM 代理**：网站 `src/app/api/chat/route.ts`（多 Provider 池 + SSE + fallback），部署在 Vercel
- **TTS 代理**：`src/app/api/chat/tts/route.ts`（MiMo TTS）

---

## 3. 技术选型

### 3.1 基础框架

| 类别 | 选型 | 理由 |
|---|---|---|
| 框架 | **Expo SDK 54+**（Development Build） | 官方推荐路线，RN 新架构（Fabric/TurboModules）默认开启 |
| 语言 | TypeScript（strict） | 与网站一致 |
| 路由 | **Expo Router**（文件路由） | 对齐网站 Next.js App Router 心智，`app/` 目录 |
| 状态 | **Zustand**（v5） | 与网站完全一致，store 可直接迁移 |
| 构建 | **EAS Build** | 云构建 Android APK + iOS，免本机 Xcode |
| 更新 | **EAS Update**（OTA） | JS 层热更新，不动原生 |

### 3.2 原生能力库（均支持 config plugin）

| 能力 | 库 | 说明 |
|---|---|---|
| 后台播放/锁屏控制 | **react-native-track-player v4.x** | 音乐 App 标准方案；队列、播放模式、进度、媒体通知、耳机控制 |
| 图片加载缓存 | expo-image | 封面图 disk cache + 占位 |
| 动效 | react-native-reanimated + gesture-handler | 滚动浮现、跑马灯、播放器过渡 |
| 粒子/装饰 | react-native-svg | 移植网站 ParticleRails 点线粒子 |
| 持久化 | react-native-mmkv（或 AsyncStorage） | 替代网站 localStorage 的 `drift-*` 键 |
| 触感 | expo-haptics | 播放/收藏轻反馈（可选） |
| 启动屏/图标 | expo-splash-screen + adaptive-icon | 星海风格启动图 |

> ⚠️ **关键约束**：RNTP 含原生代码，**不能用 Expo Go 调试**，必须走 Development Build（`npx expo run:android` 或 EAS dev build）。开发链路需在 Phase 0 先行打通。

### 3.3 明确不用的方案

| 方案 | 不采用原因 |
|---|---|
| expo-av / expo-audio | 后台播放/锁屏控制能力弱于 RNTP，二次开发成本高 |
| NativeWind/Tailwind | 网站是 CSS Modules 手作风格，直接迁移主题常量更贴切 |
| react-native-sound | 不支持后台/队列/媒体通知，功能缺失 |
| 音频打包进 App | 52 首 × 平均 5MB ≈ 250MB+，包体积不可接受，必须远程流式 |

---

## 4. 工程目录结构（对齐网站心智）

```
漂流app/  (D:\agent开发\漂流app)
├─ app/                        # Expo Router 页面路由
│  ├─ _layout.tsx              # 根布局：星海背景层 + MiniPlayer + 主题 Provider
│  ├─ (tabs)/                  # 底部 Tab 导航
│  │  ├─ _layout.tsx           # TabBar（首页/歌单/船员证/设置）
│  │  ├─ index.tsx             # 首页：频道入口 → 跑马灯 → 角色 → 歌单横滑
│  │  ├─ playlist.tsx          # 歌单广场（筛选 + 排序）
│  │  ├─ sailor.tsx            # 船员证（二期占位页）
│  │  └─ settings.tsx          # 设置（播放偏好/关于/版权）
│  ├─ playlist/[id].tsx        # 歌单详情（动态路由，对应 /playlist/[id]）
│  └─ player/index.tsx         # 全屏播放器（Modal 呈现，覆盖 Tab）
├─ src/
│  ├─ data/                    # ★ 与网站同步的静态数据（由脚本维护，勿手改）
│  │  ├─ tracks.ts / playlists.ts / channels.ts / character.ts …
│  ├─ stores/                  # Zustand
│  │  ├─ player.ts             # 播放器状态（对齐网站 player store）
│  │  ├─ identity.ts           # 匿名身份/收藏
│  │  └─ settings.ts           # 播放偏好（播放模式/音量/弹幕开关等）
│  ├─ lib/
│  │  ├─ audio/                # RNTP 封装
│  │  │  ├─ player.ts          # setupPlayer / 队列管理 / 播放模式映射
│  │  │  ├─ playback-service.ts# 播放服务（remote events + 多源降级 + 定时关闭）
│  │  │  └─ track-mapper.ts    # Track → RNTP Track 映射
│  │  ├─ recommend/fmEngine.ts # ★ 从网站拷贝（纯 TS）
│  │  ├─ storage/              # MMKV 封装（对应网站 localStorage 键语义）
│  │  ├─ supabase/client.ts    # MVP 仅预留（二期启用）
│  │  └─ config.ts             # 站点域名常量 / 音频 base URL
│  ├─ hooks/                   # useAudioPlayer / useAutoCycle / useSleepTimer …
│  ├─ theme/                   # 设计变量（colors/spacing/radius/typography/keyframes）
│  ├─ components/              # 组件（与网站 components/ 一一对应）
│  │  ├─ shared/               # GlassCard / Reveal / Modal / SectionHead …
│  │  ├─ player/               # PlayerBar / ProgressSlider / ChannelTabs …
│  │  ├─ playlist/             # PlaylistCard / FilterBar / TrackList …
│  │  └─ home/                 # Hero / Marquee / CharacterStrip …
│  └─ types/                   # ★ 从网站拷贝 music.ts（Track/Playlist/Channel）
├─ scripts/
│  └─ sync-web-data.mjs        # 从网站仓库同步数据 → src/data
├─ assets/                     # 图标 / 启动屏 / 星海背景 / 封面（压缩）
├─ app.json                    # Expo 配置（权限/图标/后台模式）
├─ eas.json                    # EAS Build 配置
└─ package.json
```

---

## 5. 播放架构（MVP 核心难点）

### 5.1 RNTP 接入三层

```
┌─ UI 层 ── player store（Zustand）── 读队列/模式/进度，发指令
└─ 指令层 ── lib/audio/player.ts（setupPlayer / reset+add / skip / seek / repeat）
└─ 事件层 ── playback-service.ts（原生 remote events → store 回写，后台运行）
```

### 5.2 Track 映射

```ts
// 网站 Track → RNTP Track
{
  id,                        // 稳定主键
  url: pickSource(track),    // src[0]（失败降级见下）
  title: track.t,            // 曲名
  artist: track.s,           // 站次/艺术家行
  artwork: coverUri(track.cover), // 打包封面 → expo-asset 解析为 file:// 或 https
  duration: track.duration,  // 已知时长，进度条即时可用
}
```

### 5.3 多源降级（网站 src[] → RNTP）

RNTP 不支持同 track 多 url 自动 fallback，需在 playback-service 监听 `PlaybackError`：

```ts
// 伪代码：失败 → 尝试该曲 src[i+1] → 全部失败 → 标记 failed 并跳到下一首
if (event.type === Event.PlaybackError) {
  const track = await TrackPlayer.getActiveTrack();
  const nextSrc = getNextSource(track.id, currentFailIndex);
  nextSrc
    ? await TrackPlayer.updateMetadataForTrack(track.id, { url: nextSrc })
    : await TrackPlayer.skipToNext();
}
```

### 5.4 功能映射表

| 网站能力 | RNTP 实现 | 备注 |
|---|---|---|
| 队列（歌单/频道/全部） | `reset()` + `add(tracks)` + `skip(index)` | playQueueAt 对齐 |
| 顺序/单曲/随机模式 | `RepeatMode.Off / Track / Queue` + shuffle 队列 | player store 语义保留 |
| 进度条拖动 | `seekTo(sec)` + `useProgress` | 拖动瞬态目标对齐网站 seekTarget |
| 音量/静音 | `setVolume()` | |
| 收藏 | store 层 likedIds + MMKV 持久化 | 与网站 `drift-liked` 同语义 |
| 定时关闭 | **JS 定时器 + AppState 感知**（到期 pause） | 不比网站弱，简单可控 |
| 后台播放 | Android 前台服务（RNTP 自动）+ iOS `UIBackgroundModes: audio` | app.json 配置 |
| 锁屏/耳机控制 | capabilities: play/pause/skip/seek + artwork | 自动 |
| 频道切换 | 换队列 + 记录 channelId | 对齐 switchChannel |
| 私人 FM | 队列末尾 `fmAppend()` 动态追加 | 拷贝 fmEngine |

### 5.5 音频资源策略（重要决策）

| 资源 | 策略 | 理由 |
|---|---|---|
| 52 首音频 | **远程 URL 流式**：`{SITE_BASE}/audio|music/xxx.mp3` | 打包体积不可行；Kevin MacLeod 文件平均 3-6MB |
| 58 张封面 | **打包进 App**（压缩 webp） | 总量 ≈1-2MB，离线可见，锁屏 artwork 即时 |
| 星海背景图 | 打包 | 24KB 原图 |

- `src/lib/config.ts` 放 `SITE_BASE` 常量：本地联调用 `http://localhost:3000`（模拟器可达），上线后换成网站部署域名
- 网站当前音频在 `public/audio/`（4 首原型）+ `public/music/`（48 首），路径需与同步脚本核对后固化

---

## 6. 数据层设计

### 6.1 静态数据同步（单一数据源）

`scripts/sync-web-data.mjs` 从 `D:\agent开发\前端demo\二次元音乐网站` 拷贝：

```
src/data/tracks.ts / playlists.ts / channels.ts / character.ts / shio-lines.ts
src/types/music.ts
src/lib/recommend/fmEngine.ts
```

- 只拷贝**纯 TS 无浏览器依赖**的文件（`channels.ts` 导出 FM_POOL_SIZE 等常量也要带全）
- 过滤掉含 `localStorage` / `document` 的文件（如 stores/*、hooks/* 需重写）
- 生成时跑 `npx tsc --noEmit` 验证类型闭合

### 6.2 用户数据持久化（MVP 本地优先）

| 数据 | 网站（localStorage 键） | App（MMKV） | 备注 |
|---|---|---|---|
| 收藏曲目 | `drift-liked` | `drift_liked` | MVP 本地，二期云同步到 Supabase |
| 播放模式 | player store persist | `drift_player_settings` | 音量/模式/弹幕开关等 |
| FM 状态 | `drift-fm-state` | `drift_fm_state` | fmPlayedIds/fmRecommendedIds |

### 6.3 Supabase（MVP 预留，二期启用）

- `src/lib/supabase/client.ts` 预留 `createClient(url, anonKey)`，从 `.env.example` 读
- 匿名登录、sailors/bottles 数据流全部二期接（网站 SQL 迁移已就绪，无需改后端）

---

## 7. 主题与 UI 还原

### 7.1 设计变量迁移（globals.css :root → theme）

```ts
// src/theme/index.ts
export const colors = {
  space: '#050b1c', pink: '...', blue: '...', gold: '...', ice: '...',
  panel: 'rgba(17,26,51,0.72)', panelBorder: 'rgba(255,255,255,0.15)',
  ink: {...},            // 浅色文字分级
  glowPink: '...', glowCyan: '...',   // 品牌辉光
};
export const spacing = { ... };
export const radius = { ... };
```

### 7.2 视觉元素移植清单

| 网站 | App 实现 |
|---|---|
| 深空蓝渐变 body + 星海背景图 + 深色蒙版 | 根 Layout：`expo-image` 背景 + 渐变蒙版 + LinearGradient |
| 半透明玻璃卡（panel + 浅描边 + 辉光阴影） | `GlassCard` 组件：rgba 底 + border + shadow（iOS/Android 双平台 shadow） |
| ParticleRails 点线粒子 | `react-native-svg` 画 6 线 × 4 点 + reanimated 位移动画，reduced-motion 尊重 |
| Reveal 滚动浮现 | reanimated `useAnimatedScrollHandler` + `withTiming`（只动 transform/opacity） |
| sweepGold 文字扫金 | 二期打磨（可做） |
| 系统字体栈 | 系统字体（网站同样不引入 Web Font） |

---

## 8. 开发阶段计划（单人全栈，约 4-6 周）

| 阶段 | 内容 | 工作量 | 里程碑 |
|---|---|---|---|
| **P0 环境与脚手架** | `create-expo-app`（TS 模板）、EAS 配置、**Development Build 链路打通**（`expo run:android` 首跑）、同步脚本 + 数据/类型拷贝、app.json（图标/权限/后台模式） | 2-3 天 | 模拟器能启动空壳 App |
| **P1 主题与骨架** | theme 变量、Tab 布局、星海背景 + GlassCard 组件、首页静态骨架（频道入口/角色条/歌单横滑） | 3-4 天 | 首页视觉对齐网站风格 |
| **P2 播放核心（最难）** | RNTP setup + playback-service + 后台/锁屏、player store（队列/模式/收藏/进度）、全屏播放器 UI + MiniPlayer、进度拖动/音量、多源降级 | 5-7 天 | **M1：后台播放第一首歌 + 锁屏控制** |
| **P3 频道与 FM** | 5 频道切换 + 节目单、私人 FM（拷贝 fmEngine + 状态持久化）、定时关闭 | 3-4 天 | M2：完整电台听歌流程 |
| **P4 歌单广场** | 筛选（风格×场景×情绪）、排序、歌单详情页、收藏闭环、空态/错误态 | 3-4 天 | M3：歌单全链路 |
| **P5 打磨与构建** | 动效打磨、启动屏/图标、EAS 出 Android APK、iOS（需 Mac + Apple Developer）、版权页 | 4-5 天 | M4：可安装 APK 产出 |

> 合计约 **21-27 个工作日**。若砍 P5 的 iOS 签名流程，Android APK 可提前产出。

---

## 9. 工程配置要点

### 9.1 app.json 关键配置

```jsonc
{
  "expo": {
    "name": "漂流 DRIFT",
    "slug": "drift-app",
    "android": {
      "package": "com.drift.music",
      "adaptiveIcon": { ... }
    },
    "ios": {
      "bundleIdentifier": "com.drift.music",
      "infoPlist": {
        "UIBackgroundModes": ["audio"],   // iOS 后台播放必需
        "NSAppTransportSecurity": { "NSAllowsArbitraryLoads": false }  // 音频需 https
      }
    },
    "plugins": ["expo-splash-screen", "expo-haptics", "react-native-track-player"]
  }
}
```

### 9.2 原生依赖清单

```
react-native-track-player   # 核心（v4.x）
expo-image, expo-splash-screen, expo-haptics
react-native-reanimated, react-native-gesture-handler
react-native-svg, react-native-mmkv (或 async-storage)
zustand, @supabase/supabase-js（二期）
```

### 9.3 开发调试链路

- **日常开发**：`npx expo start` + Development Build（`npx expo run:android` 装到模拟器/真机）
- **音频联调**：本地起网站 dev server（`npm run dev`，localhost:3000）→ App 的 SITE_BASE 指向局域网 IP 或 localhost
- **发布构建**：`npx eas build -p android`（云构建，无需本机 Android Studio）

---

## 10. 风险与注意事项

| 风险 | 等级 | 应对 |
|---|---|---|
| RNTP 不能用 Expo Go，须 Development Build | 高 | P0 先打通，写进验收门禁 |
| 音频远程 URL 依赖网站部署可用 | 中 | SITE_BASE 可配置；本地 dev server 联调；上线前确认网站域名/路径稳定 |
| 多源降级需自研（RNTP 不支持自动 fallback） | 中 | playback-service 里实现 src[] 轮询（§5.3） |
| 播放模式与 RNTP RepeatMode 语义差异 | 低 | player store 层保持网站语义，仅底部映射 |
| iOS 构建需 Mac + Apple Developer（$99/年） | 中 | 先出 Android；iOS 走 EAS 云构建仍需 Apple 账号签名 |
| 国内 Android 分发需各市场资质/软著 | 中 | 首发可用 APK 直装/内部渠道；上架前准备资质材料 |
| CC BY 4.0 版权署名 | 低 | App「设置 → 关于」页展示 CREDITS（拷贝自 public/music/CREDITS.md） |
| 弹幕/实时功能在 RN 的兼容性 | 低 | Supabase Realtime JS SDK 无 DOM 依赖，二期可直用 |
| New Architecture 兼容性 | 低 | RNTP v4.1+ 已适配新架构；Expo SDK 54 默认开启 |

---

## 11. MVP 验收标准

- **M1**：Android（模拟器/真机）后台播放一首歌不中断，锁屏可暂停/切歌/看封面
- **M2**：5 个电台频道可完整走「进频道 → 节目单 → 播放 → 切频道」流程；私人 FM 可生成不重复队列
- **M3**：歌单广场筛选（风格×场景×情绪）、歌单详情播放全部、收藏/取消收藏闭环、定时关闭生效
- **M4**：产出可安装的 Android APK；iOS 工程可在 Mac 上 EAS 构建

---

## 12. 二期路线（后置）

| 模块 | 关键依赖 | 说明 |
|---|---|---|
| AI 角色聊天 | 网站 LLM 代理 | ✅ 核心对话 + D2/D3 已完成：App 直连 `/api/chat`（`stream:false` 非流式）+ 打字机动效；表情包收发（贴纸拆分为独立消息）、Markdown + `[music:]`/`[playlist:]` 推荐卡、`/api/chat/summarize` 长对话摘要与关键记忆注入、`/api/chat/tts` TTS 角色音色朗读（`src/stores/tts.ts`，expo-audio 单实例 + LRU 缓存 + 音乐降混，本地回复池降级（`src/stores/chat.ts` + `src/lib/chat/*` + `app/chat/[roleId].tsx`）；情绪 / 主动反问 / 社区上下文待二期 |
| TTS 语音 | 网站 tts 代理 + expo-audio 播放 | ✅ 已完成（D3）：主持人台词播报（`useHostTrigger` + 播放器「语音」开关，hostVoiceOn 持久化）+ 聊天 AI 回复朗读（气泡朗读按钮/长按菜单）；直连 `/api/chat/tts`（MiMo 角色音色），无 key 静默降级 |
| 漂流瓶 | Supabase RPC + `react-native-view-shot` 分享图 | 投/拾/回信/星海来讯全流程 |
| 船员证 + 周报 | Supabase RPC 直连 | 羁绊/徽章/皮肤；canvas 分享图改为 view-shot 截图 |
| 同船弹幕/共听 | Supabase Realtime | broadcast + presence |
| UGC 歌单 | 本地 MMKV → 二期云同步 | 三步创建弹窗移植 |
| 推送 | expo-notifications | 回信到达/周报提醒（需服务端发信） |

---

## 13. P0 实际执行记录（2026-08-06，已完成 ✅）

> **重要：工程已迁移**，本文档随工程位于 `D:\agentdev\drift-app`（原 `D:\agent开发\漂流app` 仅留说明）。

### 13.1 已落地的环境

| 项 | 值 |
|---|---|
| 工程路径 | `D:\agentdev\drift-app`（**必须 ASCII 路径**，见 13.2） |
| Expo SDK | 57.0.10 / RN 0.86.2 / TS 6.0 / New Architecture |
| JDK | Temurin 17.0.20 @ `D:\Program Files\Java\jdk-17`（`JAVA_HOME` 已持久化） |
| Android SDK | `C:\Users\tyx\AppData\Local\Android\Sdk`（ANDROID_HOME 已持久化；platform 37 / build-tools 36 / NDK 27.1 / CMake 3.22 自动装） |
| 模拟器 | AVD `drift_dev`（Pixel 7, android-36 google_apis x86_64） |
| 数据同步 | `npm run sync:data`（源：`D:\agent开发\前端demo\二次元音乐网站`，可用 `DRIFT_WEB_ROOT` 覆盖）+ `npm run check:data` |

### 13.2 踩过的坑（已解决，勿回退）

1. **中文路径是硬伤**：Node ≥22 的 `fs.cpSync` 在目标路径含中文时**静默失败**（无报错不复制）→ prebuild 报 `MainApplication does not exist`；Gradle 对中文路径编码损坏（乱码）→ 找不到 `@react-native/gradle-plugin`。**结论：RN 工程必须放纯 ASCII 路径**。本工程从 `D:\agent开发\漂流app` 迁移到 `D:\agentdev\drift-app`。
2. **services.gradle.org 超时**（国内网络）→ `android/gradle/wrapper/gradle-wrapper.properties` 的 distributionUrl 已改为腾讯镜像 `mirrors.cloud.tencent.com/gradle/...`，networkTimeout 提到 60s。
3. **RNTP 4.1.2 与 RN 0.86 Kotlin 不兼容**：`Arguments.fromBundle(originalItem)` 中 `originalItem` 为可空 `Bundle` → `MusicModule.kt` 两处已修（`?.let`）。
4. **expo-haptics 无 config plugin**：不要写进 app.json plugins（Node 24 会因 TS 类型剥离报错）。

### 13.3 永久补丁（postinstall 自动重放，勿删）

- `scripts/patch-expo-cli-copy.cjs` — 修 @expo/cli 的 cpSync 中文路径静默失败
- `scripts/patch-rntp-kotlin.cjs` — 修 RNTP Kotlin 编译
- package.json `postinstall` 串联两者；`npm install` 后自动生效

### 13.4 构建状态

- `npx expo run:android`（首次全量约 22min，增量 4min）→ **BUILD SUCCESSFUL**
- APK：`android/app/build/outputs/apk/debug/app-debug.apk`
- Metro：`npx expo start`（App 通过 adb reverse 8081 连接，bundle 707 modules 加载成功）
- 截图验证：`gui-test-screenshots/p0-boot.png`（App 正常渲染模板首页，非红屏）

### 13.5 日常开发命令（在新路径下）

```bash
cd D:\agentdev\drift-app
npx expo start          # 起 Metro（模拟器已配 adb reverse）
npx expo run:android    # 有原生改动时重新构建安装
npm run sync:data       # 重同步网站数据
npm run check:data      # 数据完整性断言
```

---

## 14. 立即可以开始的第一步

```bash
# 1. 在当前目录初始化 Expo 工程（TS 模板）
npx create-expo-app@latest . --template blank-typescript

# 2. 安装核心依赖
npx expo install expo-image expo-splash-screen expo-haptics react-native-svg react-native-mmkv
npm i react-native-track-player zustand

# 3. 写同步脚本，把网站静态数据拷进 src/data
# 4. 跑通 Development Build
npx expo run:android
```

---

## 15. P2 播放核心执行记录（2026-08-06，已完成 ✅）

### 15.1 交付

- `src/lib/audio/`：`track-mapper.ts`（Track→RNTP + 本地源优先）、`player.ts`（RNTP 封装，惰性常量）、`playback-service.ts`（遥控/状态回写/多源降级）
- `src/stores/player.ts`：对齐网站语义（队列/模式/收藏/音量/进度，MMKV 持久化）
- UI：`MiniPlayer` + 全屏播放器 `app/player/index.tsx`（进度条自绘可拖/音量/收藏/播放模式/定时关闭入口）
- 首页频道卡片/歌单卡片点击 → 播放 + 打开播放器

### 15.2 验收（模拟器实测）

| 项 | 结果 |
|---|---|
| 点击频道 → 播放（本地源） | ✅ PLAYING，position 持续前进 |
| 全屏播放器 | ✅ 封面/曲名/时间 0:09→4:02/控制/音量 |
| 后台播放 | ✅ Home 后持续播放，媒体通知 + 前台服务 |
| 锁屏/通知栏控制 | ✅ MEDIA_PAUSE / MEDIA_NEXT 生效（PLAY_PAUSE 模拟器 quirk） |
| 多源降级 | 代码就绪（PlaybackError → src[i+1]） |

### 15.3 关键经验（勿踩）

1. **RNTP 必须用 5.0.0-alpha0**：4.1.2 与新架构不兼容（①`= scope.launch` 返回 Job 致注解解析失败 ②MusicService 用 HeadlessJsTaskService 被禁 ③`Bundle?` 可空性），已升级并用 `patch-rntp-newarch/kotlin` 修复 4.x 时代的残留，**最终方案 = v5 + 保留 v5 命名补丁**。
2. **v5 alpha 模块命名 bug**：原生注册名 `TrackPlayer`，但 lib 层用 `NativeModules.TrackPlayerModule`（旧名）→ 恒 null → `CAPABILITY_PLAY of null`。`scripts/patch-rntp-v5-name.cjs` 改为 `TurboModuleRegistry.getEnforcing('TrackPlayer')`。
3. **音频源优先本地路径**：曲库 src[0] 多为腾讯 COS CDN 公网 URL（网站优化），App 需优先取本地 `/music|audio/*`（`pickSourceIndex`），CDN 作降级。联调走 `SITE_BASE = http://<宿主LAN-IP>:3000`（10.0.122.184）。
4. **模拟器网络坑**：蜂窝 NAT 无公网、DNS 坏（域名全挂）；WiFi（`cmd wifi connect-network AndroidWifi open`）可用。**必须用 IP 不用域名**（Media3 绑网络解析）；`127.0.0.1`+adb reverse 对 Media3 无效（回环不能绑网络），用宿主 LAN IP。
5. **GestureDetector 需 `GestureHandlerRootView`** 包裹根布局（进度条用 gesture-handler）。

### 15.4 遗留/下一阶段

- P3：5 频道切换 UI + 私人 FM（fmEngine 已同步）+ 定时关闭
- 生产环境 SITE_BASE 换网站部署域名；音频源策略上线时复核（本地文件随网站部署同源）

---

## 16. P3 频道与 FM 执行记录（2026-08-06，已完成 ✅）

### 16.1 交付

- **store**：FM 状态（fmPlayedIds/fmRecommendedIds + MMKV 持久化）、switchChannel、next 末尾 FM 追加、setSleepTimer/clearSleepTimer（对齐网站语义）
- **ChannelTabs**（播放器频道切换条）：5 频道标签 + SVG 图标 + 当前频道粉色高亮；私人 FM 走 `buildFmQueue()` 推荐引擎
- **ProgramList**（节目单）：当前 + 未来曲目；FM 模式显示「已了解你 X/52 首」
- **SleepTimerSheet**（定时关闭面板）：15/30/60/自定义 1-120/当前曲目结束 + 倒计时显示 + 取消
- **useSleepTimer**：after 模式 setTimeout + AppState 恢复补检查；track 模式由 playback-service 的 ActiveTrackChanged 处理

### 16.2 验收（模拟器实测）

| 项 | 结果 |
|---|---|
| 频道切换（点「雨天」标签） | ✅ BUFFERING → 播放雨天频道曲目 |
| 私人 FM | ✅ 「私人FM」高亮 + 「已了解你 0/52 首」+ 推荐曲「久别重逢」播放 |
| 定时面板 | ✅ 15/30/60/当前曲目结束/自定义 全部渲染 |
| 定时设置 | ✅ 选 15 分钟后顶栏「定时」按钮粉色高亮 |
| 节目单 | ✅ 当前曲 + 时长 + FM 进度 |

### 16.3 关键经验（勿踩）

1. **播放器 Modal 里 ScrollView horizontal 渲染异常**（内容不可见但占位存在）→ ChannelTabs 改用普通 `View + flexWrap` 解决。
2. **App 进程网络缓存**：模拟器上若播放报 `UnknownHostException (no network)`，先确认 WiFi 为默认网络且 VALIDATED，**重启 App** 让 Media3 使用当前网络（旧进程可能缓存坏网络）。
3. 频道标签 emoji 同样异常 → 复用 ChannelIcon（SVG）。

### 16.4 下一阶段

- P4：歌单广场 Tab（筛选/排序）+ 歌单详情页 + 收藏闭环
- P5：动效打磨 + EAS 出包
