# 漂流 DRIFT · 星海版移动端 App

把心事折进纸船，让旋律载着它漂向深海。

「漂流 DRIFT」是一个二次元风格的音乐电台 App，将同名 Web 网站（Next.js 版）的核心体验移植为 **Android / iOS 双端原生 App**：核心播放链路 + 5 频道电台 + 歌单广场/UGC + 船员证身份成长 + 漂流瓶社区（Supabase）+ AI 角色聊天（直连网站 LLM 代理，含表情包/推荐卡/摘要记忆/TTS 朗读）。

## ✨ 功能

- **首页**：星海背景 + 品牌大标题 + 5 频道快捷入口，频道点击即播放该频道曲目并进入全屏播放器
  - 5 频道：深夜（后摇）/ 日系 / 学习 / 雨天 / 私人 FM（动态推荐引擎）
  - 公告跑马灯「航线」、角色区「星海守望者」每日一句、歌单横滑推荐
  - **AI 聊天入口在首页角色区**：点击汐 / 流明 / 朔空 / 悠 任意头像即进入对应角色的 AI 聊天页（不是独立按钮）
- **播放器**（全屏 Modal）：曲目列表 / 进度拖动 / 三种播放模式（顺序、单曲、随机）/ 收藏 / 定时关闭（15/30/60/自定义）；主持人台词气泡（💬）+ 可选语音播报（D3，「语音」开关，网站 /api/chat/tts MiMo 角色音色，无 key 时静默降级仅文字）
- **歌单广场**：风格 × 场景 × 情绪筛选 + 排序，歌单详情可播放全部 / 收藏
- **漂流（社区）**：投瓶（绑定当前播放歌曲）→ 拾瓶 → 回信，漂流广场（最新/热门）点赞、今日热榜、星海来讯收件箱、敏感词前置审核 + 举报；行为联动船员证（羁绊/徽章/每日任务）
- **AI 角色聊天**（Phase D 核心对话 + D2 贴纸/推荐卡/摘要记忆 + D3 TTS 朗读）：4 角色（汐/流明/朔空/悠）persona 与网站同源；首页角色卡点入全屏聊天，App 直连网站 `/api/chat`（`stream:false` 非流式，密钥不出服务端），回复打字机动效；表情包收发（4 角色 × 8 张，回复中 `[sticker:]` 自动拆分为独立贴纸消息）、`[music:]`/`[playlist:]` 推荐卡（点击直接播放/进歌单）、长对话自动总结 + 关键记忆注入（`/api/chat/summarize`，防失忆）、AI 回复 TTS 朗读（角色音色，音乐自动降混）；站点不可达/503 no-key/超时自动降级本地回复池（离线可聊），横幅提示 + 重试探测
- **底部导航**：首页 / 歌单 / 船员证 / 漂流 / 设置
- **设置**：播放模式直选与主持人气泡/语音开关（与播放器联动）、数据管理（按角色清聊天/清朗读缓存/重置收听统计，二次确认）、服务状态探测（AI 聊天/TTS/社区云徽章 + 降级缓存重置）、关于与版权（版本号、Kevin MacLeod CC BY 4.0 授权清单、MIT 许可）
- **Mini Player**：底部常驻播放条，全局切歌

## 🛠 技术栈

| 层 | 选型 |
|---|---|
| 框架 | React Native 0.86 + TypeScript + Expo SDK 57（Development Build） |
| 路由 | expo-router（Stack + Tabs） |
| 状态 | Zustand（player store，语义与网站对齐） |
| 音频 | react-native-track-player（后台播放 / 锁屏控制）+ expo-audio（TTS 朗读并行声道，D3） |
| 动效 | react-native-reanimated（跑马灯 / 进度条，只动 transform/opacity） |
| 图标 | react-native-svg 纯矢量频道图标（规避模拟器 emoji 渲染异常） |
| 存储 | react-native-mmkv |
| 社区后端 | @supabase/supabase-js（匿名客户端，与网站共用同一项目；未配置时自动降级本地模拟模式） |

## 📁 目录结构

```
app/                      # expo-router 页面
  (tabs)/                 # 底部 Tab：首页 / 歌单 / 船员证 / 漂流 / 设置
  player/                 # 全屏播放器（Modal）
  chat/                   # AI 角色聊天页（动态段 [roleId]）
  credits.tsx             # 音乐授权清单 / 开源许可展示页
src/
  components/
    home/                 # Hero / Marquee / CharacterStrip / PlaylistRail / ChannelIcon
    bottle/               # LaunchCard / DockCard / DriftCard / DriftSquare / HotTodayPanel / InboxModal
    chat/                 # MessageMarkdown（气泡排版 + 歌曲/歌单推荐卡）
    settings/             # SettingsRow（设置页通用行 + 状态徽章）
    player/               # MiniPlayer / ChannelTabs / ProgramList / ProgressSlider / SleepTimerSheet
    shared/               # GlassCard / SectionHead / StarSeaBg（全站玻璃卡 + 星海背景）
  data/                   # 从网站同步的静态数据：曲库 / 歌单 / 频道 / 角色 / 每日一句 / 敏感词
  lib/
    api/                  # 漂流瓶 / 热榜 查询层（cloud.ts 云端执行 + 网络异常自动降级本地）
    supabase/             # 匿名客户端（url-polyfill + MMKV auth storage）
    audio/                # RNTP 播放服务与封装
    chat/                 # 打字机 / 本地回复池 / 贴纸拆分 / Markdown 解析 / 对话总结（纯逻辑可测）
    recommend/fmEngine.ts # 私人 FM 推荐引擎（纯 TS）
  stores/                 # player / listen / identity / quests / ugcPlaylists / bottle / chat（Zustand）
  theme/                  # 设计变量（深空蓝玻璃卡配色）
  types/                  # 数据模型（与网站同源）
scripts/                  # 数据同步 / smoke 检查 / 依赖补丁
```

## 🚀 快速开始

```bash
# 1. 安装依赖（postinstall 会自动应用本地依赖补丁）
npm install --legacy-peer-deps
#   注：react/react-dom 存在 pre-existing peer 冲突（见「已知风险」），安装需该参数

# 2. 启动 Metro
npm start

# 3. 构建并运行到 Android 模拟器
npm run android
```

> 说明：本项目需要 **Development Build**（含原生模块：track-player / mmkv / reanimated / svg），`npm run android` 会触发原生编译；`npx expo start` 首次运行时需选择开发客户端。

### ❓ 常见问题

- **模拟器上歌曲不播放 / 一直加载**：新建的 Android 模拟器默认 **WiFi 未连接**，音频走远程 URL 需要联网。在模拟器内打开设置连 WiFi，或宿主执行：
  ```
  adb shell cmd wifi connect-network AndroidWifi open
  ```
  联网后重启 App 即可（音频源不可达时会自动探测并切 CDN/远程源，见 `src/lib/config.ts`）。真机无此问题。
- **找不到 AI 聊天入口**：首页中部「星海守望者」区块，点击 4 个角色**头像**任意一个即进入聊天页（汐/流明/朔空/悠）；没有独立的「AI 聊天」按钮。
- **安装依赖失败**：react/react-dom 存在 pre-existing peer 冲突，必须用 `npm install --legacy-peer-deps`（见「已知风险」）。

### 其他脚本

```bash
npm run ios              # 运行到 iOS
npm run web              # Web 预览
npm run sync:data        # 从网站仓库同步静态数据（曲库/歌单/频道/角色）
npm run check:data       # 数据完整性 smoke 检查
npm run typecheck        # TypeScript 类型检查
npm run lint             # ESLint（eslint-config-expo，零告警门禁）
npm run test             # jest-expo 单测（fmEngine/random/数据一致性）
npm run check            # 门禁：typecheck + test
```

## 🔌 音频源与部署

音频 URL 分两层解析（`src/lib/config.ts` + `src/lib/audio/track-mapper.ts`）：

- **dev（`__DEV__`）**：走局域网 dev server（默认地址见 `src/lib/config.ts`）；本地 `/music|/audio` 路径优先。真机/模拟器换 IP 时用 `.env` / `.env.local` 的 `EXPO_PUBLIC_DEV_SITE_BASE` 覆盖，不用改代码。
- **release**：读 `EXPO_PUBLIC_SITE_BASE`（⚠️ 必须 https——Android release 包在 API 9+ 默认拦截明文 HTTP；未配置则 `SITE_BASE` 为空，源选择自动跳过本地路径、直接使用 `tracks.ts` 里的远程完整 URL（CDN / SoundHelix 直链），release 包开箱即可通过 https 播放）。

> 💡 **dev 无网站服务器时的本地音频**：App 启动会探测 `SITE_BASE` 是否可达；不可达则自动改走 CDN/远程源，不再每首等网络超时（见 `src/lib/config.ts`）。想让本地源（`/audio|/music`）直出且内容正确，在网站仓库的 `public/` 目录起一个静态文件服务即可：
> ```
> cd <网站仓库>/public && python -m http.server 3000 --bind 0.0.0.0
> ```
> 音频走宿主局域网 IP 不依赖模拟器 DNS；比自行连 Next.js dev server 更稳。

配置项与 release 签名见 `.env.example`。

### AI 角色聊天（Phase D）

App 直连网站已部署的 `/api/chat`（LLM 密钥留在网站服务端，App 不带 key）：

- 传输用 route 内置的**非流式模式**（请求体 `stream: false`，整段 JSON 返回），规避 RN fetch 不支持 SSE 流式读取；回复到达后客户端做打字机动效（`src/lib/chat/typing.ts`，与网站同款）。
- 站点根由 `EXPO_PUBLIC_CHAT_API_BASE` 配置（`src/lib/config.ts`），默认 `https://www.tyx66612.xin`；局域网 dev server 联调时覆盖，**置空则聊天整体走本地回复池**（离线可聊）。
- 降级对齐项目惯例：未配置 / 探测 503 no-key（记忆化）/ 请求失败 / 45s 超时 → 本地关键词回复池（`src/lib/chat/local.ts`），聊天页横幅提示 + 重试探测。
- 会话按角色隔离并持久化 MMKV（`drift_chat_<roleId>`）；D2 已补：表情包（`assets/stickers/` 32 张，sync 脚本同步）、Markdown 排版 + 推荐卡（`src/lib/chat/markdown.ts`）、对话自动总结与关键记忆（`src/lib/chat/summarize.ts`，`drift_chat_summary_*` / `drift_chat_memories_*` 持久化）；D3 已补：TTS 朗读（`src/stores/tts.ts`，直连 `/api/chat/tts`，expo-audio 单实例播放 + LRU 50 条文件缓存 + 朗读期音乐降混 25%，MiMo 无 key 时静默降级）；情绪 / 主动反问 / 社区上下文二期。

## 🌊 社区功能（漂流瓶 / 热榜 / 审核）

漂流瓶走 **双分支** 架构（`src/lib/supabase/core.ts` + `src/lib/api/cloud.ts`）：

- **云端模式**：`.env.local` 配置 `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_ANON_KEY`（与网站**共用同一 Supabase 项目**，anon key 为 publishable key，可安全发布）→ 匿名登录后调 RPC（launch_bottle / pick_bottle / reply_bottle / fetch_drift_feed / toggle_like / fetch_leaderboard …），数据与网站共用。
- **本地模拟模式**：未配置 env，或网络不可达 / 匿名登录失败 / RPC 网络异常时，**自动降级**为 MMKV 本地模拟池（`drift_bottles_pool` 等键，冷启动植入 6 艘「星海信使」系统瓶），全流程离线可玩；降级为**限期冷却**（`DEGRADE_TTL_MS`，默认 2 分钟），冷却期内不重复打网络，结束后自动重试云端（无需重启 App）；`__DEV__` 下控制台会打印降级/恢复原因，便于定位。
- **审核**：客户端 `isSafeText`（`src/data/bad-words.ts` 敏感词表，与网站同步）为第一道防线，服务端 `has_bad_word()` RPC 为权威校验；另有举报入口（瓶子/回信）。
- **身份联动**：启航 / 拾瓶 / 回信写入 `drift_sailor_stats` 并解锁 first-launch / first-reply / pick-10 徽章、触发羁绊与每日任务（pick_1 / reply_1），船员证面板实时可查。
- 配置说明：`autoRefreshToken: false`（离线优先，不驻留 token 刷新定时器；会话过期由 RPC 401 → 自动降级本地兜底）；auth storage 复用 MMKV，未引入 `expo-secure-store` 等额外原生依赖。会话就绪后会幂等调用 `get_or_create_sailor` 补齐 sailors 行（写入类 RPC 从中读 `anon_mark`，缺行会 23502，见 `supabase/core.ts`）。

> 💡 模拟器 DNS 偶发无法解析 supabase 域名时，漂流瓶自动走本地模式，功能不受影响；网络恢复后等待冷却期（≤2 分钟）结束即自动切回云端，无需重启。

### release 签名

`/android` 由 `expo prebuild` 生成且不入库，因此 release 签名固化在 config plugin `plugins/with-release-signing.js`：prebuild 时从 `DRIFT_RELEASE_*` 环境变量读取证书路径/口令，注入 `android/app/build.gradle` 的 release signingConfig（不再用 debug.keystore）。仓库根目录已有 dev 专用 `release.keystore`（gitignored，口令 `drift-release`，见插件默认值）。**上架前必须替换为正式证书并重跑 `npx expo prebuild`。**

## ⚠️ 已知风险

| 项 | 结论 |
|---|---|
| **react-native-track-player = 5.0.0-alpha0**（精确锁定） | 音频核心链路压在 alpha + 3 个 postinstall 字符串补丁上。v5 是当前唯一适配 RN 0.86 新架构（TurboModule）的版本线；v4 稳定版为旧架构，回退需重写 API 与补丁且兼容性存疑，**不降级**。已去掉 `^` 防意外升级，升级前需同步核对 3 个补丁脚本与 MusicModule.kt 的匹配。 |
| **react 19.2.3 / react-dom 19.2.8 冲突** | pre-existing peer 冲突（react-dom 要求 react@^19.2.8），安装须用 `npm install --legacy-peer-deps`。 |

## 🗺 路线图

| 阶段 | 内容 |
|---|---|
| ✅ MVP（当前） | 首页、播放器、5 频道电台、歌单广场 / 详情、收藏、播放模式、定时关闭、身份与成长体系、UGC 歌单、主持人气泡 |
| ✅ 社区（Phase C） | 漂流瓶（投/拾/回信）、漂流广场、今日热榜、星海来讯、敏感词审核 + 举报、Supabase 匿名客户端（离线自动降级） |
| ✅ AI 角色聊天（Phase D + D2/D3） | 4 角色直连网站 `/api/chat`（非流式 + 打字机动效）、表情包收发、`[music:]`/`[playlist:]` 推荐卡、长对话摘要记忆注入、TTS 角色音色朗读（主持播报 + 聊天朗读）、本地回复池降级、会话持久化；情绪系统二期再补 |
| 🚧 二期 | 星海周榜 / 金句集、同船弹幕、关注、留言墙、共听 |

详见 [`APP_DEV_PLAN.md`](./APP_DEV_PLAN.md)。

## 📜 版权

- 音频：Kevin MacLeod 作品（CC BY 4.0），仅作原型演示
- 代码：MIT License
