import Constants from "expo-constants";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { SettingsRow, StatusBadge } from "@/components/settings/SettingsRow";
import { GlassCard } from "@/components/shared/GlassCard";
import { SectionHead } from "@/components/shared/SectionHead";
import { CHAT_PERSONAS } from "@/data/chat-personas";
import { CHAT_API_BASE } from "@/lib/config";
import { isCloudDegraded, isSupabaseReady, resolveSupabaseClient } from "@/lib/supabase/core";
import { useChatStore } from "@/stores/chat";
import { useListenStore } from "@/stores/listen";
import { usePlayerStore, type PlayMode } from "@/stores/player";
import { useTtsStore } from "@/stores/tts";
import { colors, font, radius, spacing } from "@/theme";

/** 探测状态：未探测 / 探测中 / 结果 */
type ProbeState = null | "checking" | boolean;

const PLAY_MODES: { mode: PlayMode; label: string }[] = [
  { mode: "order", label: "顺序" },
  { mode: "loop", label: "单曲" },
  { mode: "shuffle", label: "随机" },
];

/** 设置页：播放与语音 / 数据管理（危险区）/ 服务状态与调试 / 关于与版权 */
export default function SettingsScreen() {
  // 播放与语音（与播放器页同一 store 键，天然联动）
  const playMode = usePlayerStore((s) => s.playMode);
  const setPlayMode = usePlayerStore((s) => s.setPlayMode);
  const hostBubbleOn = usePlayerStore((s) => s.hostBubbleOn);
  const toggleHostBubble = usePlayerStore((s) => s.toggleHostBubble);
  const hostVoiceOn = usePlayerStore((s) => s.hostVoiceOn);
  const toggleHostVoice = usePlayerStore((s) => s.toggleHostVoice);

  // 数据管理
  const messages = useChatStore((s) => s.messages);
  const restore = useChatStore((s) => s.restore);
  const clearChat = useChatStore((s) => s.clear);
  const resetListen = useListenStore((s) => s.resetAll);
  const [ttsCount, setTtsCount] = useState(() => useTtsStore.getState().cacheCount());

  // 服务探测
  const [chatProbe, setChatProbe] = useState<ProbeState>(null);
  const [ttsProbe, setTtsProbe] = useState<ProbeState>(null);
  const [cloudProbe, setCloudProbe] = useState<ProbeState>(null);
  const [cacheResetTip, setCacheResetTip] = useState(false);

  // 聊天消息数展示需先恢复各角色持久化
  useEffect(() => {
    CHAT_PERSONAS.forEach((p) => restore(p.roleId));
  }, [restore]);

  const version = Constants.expoConfig?.version ?? "dev";
  const chatTotal = CHAT_PERSONAS.reduce(
    (n, p) => n + (messages[p.roleId]?.length ?? 0),
    0,
  );

  /** 危险操作统一二次确认 */
  const confirmDanger = (title: string, desc: string, action: () => void) => {
    Alert.alert(title, desc, [
      { text: "取消", style: "cancel" },
      { text: "确认清除", style: "destructive", onPress: action },
    ]);
  };

  const handleClearRole = (roleId: string, name: string) => {
    const count = messages[roleId]?.length ?? 0;
    if (count === 0) return;
    confirmDanger(`清除与${name}的聊天`, `将删除 ${count} 条消息与摘要记忆，不可恢复。`, () =>
      clearChat(roleId),
    );
  };

  const handleClearAllChat = () => {
    if (chatTotal === 0) return;
    confirmDanger("清除全部聊天", `将删除全部角色共 ${chatTotal} 条消息与摘要记忆，不可恢复。`, () =>
      CHAT_PERSONAS.forEach((p) => clearChat(p.roleId)),
    );
  };

  const handleClearTts = () => {
    if (ttsCount === 0) return;
    confirmDanger("清除语音缓存", `将删除 ${ttsCount} 条朗读音频缓存文件，下次朗读重新合成。`, () => {
      useTtsStore.getState().clearCache();
      setTtsCount(0);
    });
  };

  const handleResetListen = () => {
    confirmDanger(
      "重置收听统计",
      "将清零收听次数/日期分布/连续纪录，影响听歌报告与船员证羁绊，不可恢复。",
      resetListen,
    );
  };

  const probeChat = async () => {
    setChatProbe("checking");
    setChatProbe(await useChatStore.getState().probe());
  };
  const probeTts = async () => {
    setTtsProbe("checking");
    await useTtsStore.getState().probe();
    setTtsProbe(useTtsStore.getState().available === true);
  };
  const probeCloud = async () => {
    setCloudProbe("checking");
    setCloudProbe((await resolveSupabaseClient()) !== null);
  };

  const handleResetServiceCache = () => {
    useChatStore.getState().resetServiceCache();
    setCacheResetTip(true);
    setTimeout(() => setCacheResetTip(false), 2000);
  };

  const probeBadge = (state: ProbeState, okText: string, failText: string) =>
    state === null ? (
      <StatusBadge text="未探测" tone="idle" />
    ) : state === "checking" ? (
      <StatusBadge text="探测中…" tone="idle" />
    ) : state ? (
      <StatusBadge text={okText} tone="ok" />
    ) : (
      <StatusBadge text={failText} tone="warn" />
    );

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.wrap} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title}>设置</Text>
          <Text style={styles.version}>漂流 DRIFT · v{version}</Text>
        </View>

        {/* 播放与语音 */}
        <SectionHead title="播放与语音" />
        <GlassCard style={styles.card}>
          <SettingsRow
            title="播放模式"
            desc="队列播放顺序"
            right={
              <View style={styles.seg}>
                {PLAY_MODES.map((m) => (
                  <Text
                    key={m.mode}
                    onPress={() => setPlayMode(m.mode)}
                    style={[styles.segItem, playMode === m.mode && styles.segItemActive]}
                  >
                    {m.label}
                  </Text>
                ))}
              </View>
            }
          />
          <View style={styles.divider} />
          <SettingsRow
            title="主持人气泡"
            desc="切频道/切歌时的台词气泡"
            right={
              <Switch
                value={hostBubbleOn}
                onValueChange={toggleHostBubble}
                trackColor={{ false: colors.panel2, true: colors.pink }}
                thumbColor="#fff"
              />
            }
          />
          <View style={styles.divider} />
          <SettingsRow
            title="主持人语音播报"
            desc={hostBubbleOn ? "台词同步朗读（角色音色）" : "需先开启主持人气泡"}
            disabled={!hostBubbleOn}
            right={
              <Switch
                value={hostVoiceOn && hostBubbleOn}
                onValueChange={toggleHostVoice}
                disabled={!hostBubbleOn}
                trackColor={{ false: colors.panel2, true: colors.pink }}
                thumbColor="#fff"
              />
            }
          />
        </GlassCard>

        {/* 数据管理（危险区） */}
        <SectionHead title="数据管理" subtitle="清除后不可恢复" />
        <GlassCard style={styles.card}>
          {CHAT_PERSONAS.map((p, i) => (
            <View key={p.roleId}>
              {i > 0 && <View style={styles.divider} />}
              <SettingsRow
                title={`${p.name}的聊天`}
                desc={`${messages[p.roleId]?.length ?? 0} 条消息`}
                right={
                  <Text
                    style={[styles.dangerBtn, (messages[p.roleId]?.length ?? 0) === 0 && styles.dangerBtnOff]}
                    onPress={() => handleClearRole(p.roleId, p.name)}
                  >
                    清除
                  </Text>
                }
              />
            </View>
          ))}
          <View style={styles.divider} />
          <SettingsRow
            title="全部聊天"
            desc={`共 ${chatTotal} 条（含摘要记忆）`}
            right={
              <Text style={[styles.dangerBtn, chatTotal === 0 && styles.dangerBtnOff]} onPress={handleClearAllChat}>
                全部清除
              </Text>
            }
          />
          <View style={styles.divider} />
          <SettingsRow
            title="朗读语音缓存"
            desc={`${ttsCount} 条音频文件`}
            right={
              <Text style={[styles.dangerBtn, ttsCount === 0 && styles.dangerBtnOff]} onPress={handleClearTts}>
                清除
              </Text>
            }
          />
          <View style={styles.divider} />
          <SettingsRow
            title="收听统计"
            desc="影响听歌报告与船员证羁绊"
            right={
              <Text style={styles.dangerBtn} onPress={handleResetListen}>
                重置
              </Text>
            }
          />
        </GlassCard>

        {/* 服务状态与调试 */}
        <SectionHead title="服务状态" subtitle="探测均为轻量请求，不调用模型" />
        <GlassCard style={styles.card}>
          <SettingsRow
            title="AI 聊天服务"
            desc="/api/chat provider 就绪探测"
            right={
              <>
                {probeBadge(chatProbe, "就绪", "不可用")}
                <Text style={styles.probeBtn} onPress={() => void probeChat()}>
                  探测
                </Text>
              </>
            }
          />
          <View style={styles.divider} />
          <SettingsRow
            title="TTS 语音服务"
            desc="/api/chat/tts MiMo 音色探测"
            right={
              <>
                {probeBadge(ttsProbe, "可用", "无 key")}
                <Text style={styles.probeBtn} onPress={() => void probeTts()}>
                  探测
                </Text>
              </>
            }
          />
          <View style={styles.divider} />
          <SettingsRow
            title="社区云（Supabase）"
            desc={
              !isSupabaseReady()
                ? "未配置 env，漂流瓶为本地模式"
                : isCloudDegraded()
                  ? "降级冷却中，稍后自动重试"
                  : "匿名会话探测"
            }
            right={
              !isSupabaseReady() ? (
                <StatusBadge text="未配置" tone="idle" />
              ) : (
                <>
                  {probeBadge(cloudProbe, "云端可用", "本地模式")}
                  <Text style={styles.probeBtn} onPress={() => void probeCloud()}>
                    探测
                  </Text>
                </>
              )
            }
          />
          <View style={styles.divider} />
          <SettingsRow
            title="重置 AI 降级缓存"
            desc={cacheResetTip ? "已重置，下次发送重新探测" : "清除 no-key 记忆（服务端恢复 key 后用）"}
            right={
              <Text style={styles.probeBtn} onPress={handleResetServiceCache}>
                重置
              </Text>
            }
          />
          {__DEV__ && (
            <>
              <View style={styles.divider} />
              <View style={styles.devBox}>
                <Text style={styles.devText}>CHAT_API_BASE: {CHAT_API_BASE || "(空，聊天走本地池)"}</Text>
                <Text style={styles.devText}>
                  SUPABASE: {isSupabaseReady() ? "已配置" : "未配置"}
                </Text>
              </View>
            </>
          )}
        </GlassCard>

        {/* 关于与版权 */}
        <SectionHead title="关于与版权" />
        <GlassCard style={styles.card}>
          <View style={styles.aboutBox}>
            <Text style={styles.aboutText}>
              把心事折进纸船，让旋律载着它漂向深海。「漂流 DRIFT」是同名二次元音乐网站的移动端移植：
              电台播放、歌单、船员证、漂流瓶社区与 AI 角色聊天。
            </Text>
          </View>
          <View style={styles.divider} />
          <SettingsRow
            title="音乐授权清单"
            desc="Kevin MacLeod · CC BY 4.0（135 首）"
            onPress={() => router.push("/credits")}
          />
          <View style={styles.divider} />
          <SettingsRow
            title="开源许可"
            desc="MIT License"
            onPress={() => router.push("/credits?tab=license")}
          />
        </GlassCard>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  wrap: { padding: spacing.xl, paddingBottom: spacing.xxl, gap: spacing.sm },
  header: { gap: 2, marginBottom: spacing.sm },
  title: { color: colors.ink, fontSize: font.xl, fontWeight: "700" },
  version: { color: colors.ink3, fontSize: font.xs },
  card: { paddingVertical: spacing.xs },
  divider: { height: 1, backgroundColor: colors.linePanel, marginHorizontal: spacing.lg },
  seg: { flexDirection: "row", gap: spacing.xs },
  segItem: {
    color: colors.ink3,
    fontSize: font.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.panel2,
    overflow: "hidden",
  },
  segItemActive: { color: "#fff", backgroundColor: colors.pink },
  dangerBtn: {
    color: colors.pink,
    fontSize: font.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.pink,
    overflow: "hidden",
  },
  dangerBtnOff: { opacity: 0.35 },
  probeBtn: {
    color: colors.blue,
    fontSize: font.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.blue,
    overflow: "hidden",
  },
  devBox: { padding: spacing.lg, gap: 2 },
  devText: { color: colors.ink3, fontSize: font.xs },
  aboutBox: { padding: spacing.lg },
  aboutText: { color: colors.ink2, fontSize: font.sm, lineHeight: 20 },
});
