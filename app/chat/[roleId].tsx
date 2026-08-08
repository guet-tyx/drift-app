import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { MessageMarkdown } from "@/components/chat/MessageMarkdown";
import { imageSource } from "@/lib/image-map";
import { plainTextOf } from "@/lib/chat/markdown";
import { personaOf } from "@/data/chat-personas";
import { stickerOf, stickersOfRole } from "@/data/stickers";
import { useChatStore } from "@/stores/chat";
import { useTtsStore } from "@/stores/tts";
import type { ChatMessage } from "@/types/chat";
import { colors, font, radius, spacing } from "@/theme";

/** 错误/降级横幅（5s 自动消失；degraded 时提供重试探测） */
interface Banner {
  text: string;
  retryable?: boolean;
}

/** 选择器稳定空值（避免 useSyncExternalStore getSnapshot 每次返回新引用告警） */
const EMPTY_MESSAGES: ChatMessage[] = [];
const IDLE_STATUS = "idle" as const;

/**
 * AI 角色聊天页（Phase D 核心对话，对应网站 chat/[roleId]）：
 * 顶栏（返回 + 头像 + 名字 + 状态）/ 消息列表（气泡）/ 输入栏；
 * 空态显示半身立绘 + 开场白；LLM 降级本地时横幅提示 + 重试。
 */
export default function ChatScreen() {
  const { roleId: rawId } = useLocalSearchParams<{ roleId: string }>();
  const roleId = rawId ?? "sio";
  const persona = personaOf(roleId);

  const messages = useChatStore((s) => s.messages[roleId] ?? EMPTY_MESSAGES);
  const status = useChatStore((s) => s.status[roleId] ?? IDLE_STATUS);
  const restore = useChatStore((s) => s.restore);
  const send = useChatStore((s) => s.send);
  const sendSticker = useChatStore((s) => s.sendSticker);
  const retryMessage = useChatStore((s) => s.retryMessage);
  const deleteMessage = useChatStore((s) => s.deleteMessage);
  const probe = useChatStore((s) => s.probe);

  const [draft, setDraft] = useState("");
  const [banner, setBanner] = useState<Banner | null>(null);
  const [retrying, setRetrying] = useState(false);
  /** D2：贴纸选择条开关 */
  const [trayOpen, setTrayOpen] = useState(false);
  const bannerTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const listRef = useRef<FlatList<ChatMessage>>(null);

  // D3：TTS 可用性探测（惰性一次；MiMo 未配 key 时隐藏朗读入口）
  const ttsAvailable = useTtsStore((s) => s.available);
  const ttsLoadingKey = useTtsStore((s) => s.loadingKey);
  const ttsPlayingKey = useTtsStore((s) => s.playingKey);
  const ttsErrorKey = useTtsStore((s) => s.errorKey);
  const speak = useTtsStore((s) => s.speak);

  useEffect(() => {
    restore(roleId);
    if (useTtsStore.getState().available === null) void useTtsStore.getState().probe();
  }, [roleId, restore]);

  useEffect(() => () => {
    if (bannerTimer.current) clearTimeout(bannerTimer.current);
  }, []);

  /** 显示横幅（5s 自动消失，新横幅覆盖旧计时） */
  const showBanner = (b: Banner) => {
    if (bannerTimer.current) clearTimeout(bannerTimer.current);
    setBanner(b);
    bannerTimer.current = setTimeout(() => setBanner(null), 5_000);
  };

  const busy = status === "thinking" || status === "streaming";

  const handleSend = async () => {
    const text = draft.trim();
    if (!text || busy) return;
    setDraft("");
    const result = await send(roleId, text);
    if (!result.ok) {
      showBanner({
        text:
          result.reason === "bad-word"
            ? "这句话好像不太合适，换一种说法吧。"
            : result.reason === "too-long"
              ? "太长了，最多 200 字。"
              : "先写点什么再发送吧。",
      });
      return;
    }
    if (result.degraded) {
      showBanner({ text: "星海信号不稳，暂时用本地台词陪你聊。", retryable: true });
    }
  };

  /** 横幅重试：探测连通性，成功则提示恢复 */
  const handleProbe = async () => {
    if (retrying) return;
    setRetrying(true);
    const ok = await probe();
    setRetrying(false);
    showBanner({ text: ok ? "信号恢复了，继续聊吧。" : "星海还是没通，先用本地台词陪你。" });
  };

  /** 长按消息：AI 消息可重试/朗读，任意消息可删除（贴纸拆分组整组处理） */
  const handleMessagePress = (msg: ChatMessage) => {
    if (busy) return;
    const options = [
      ...(msg.role === "assistant" ? [{ text: "重新回答", onPress: () => void retryMessage(roleId, msg.id) }] : []),
      ...(msg.role === "assistant" && msg.text && ttsAvailable !== false
        ? [{ text: "朗读", onPress: () => void speak(msg.id, msg.text, roleId) }]
        : []),
      { text: "删除", onPress: () => deleteMessage(roleId, msg.id) },
      { text: "取消", style: "cancel" as const },
    ];
    const preview = msg.sticker ? stickerOf(msg.sticker)?.name ?? "表情包" : plainTextOf(msg.text);
    Alert.alert("", preview.slice(0, 40) || "…", options);
  };

  /** D3：朗读 AI 回复（同 key 再点 = 停止，store 内处理） */
  const handleSpeak = (msg: ChatMessage) => {
    void speak(msg.id, msg.text, roleId);
  };

  /** D2：发送贴纸（表情与文字分开；降级时同样弹横幅） */
  const handleSendSticker = async (stickerId: string) => {
    if (busy) return;
    setTrayOpen(false);
    const result = await sendSticker(roleId, stickerId);
    if (result.ok && result.degraded) {
      showBanner({ text: "星海信号不稳，暂时用本地台词陪你聊。", retryable: true });
    }
  };

  const renderMessage = ({ item }: { item: ChatMessage }) => {
    const mine = item.role === "user";
    // 贴纸消息：无气泡图片（用户右 / 角色左 + 头像）
    if (item.sticker) {
      const src = imageSource(stickerOf(item.sticker)?.path);
      return (
        <View style={[styles.msgRow, mine ? styles.msgRowMine : styles.msgRowRole]}>
          {!mine && (
            <Image source={imageSource(persona.avatar)} style={styles.msgAvatar} contentFit="cover" />
          )}
          <Pressable onLongPress={() => handleMessagePress(item)} delayLongPress={350}>
            {src ? (
              <Image source={src} style={styles.stickerImg} contentFit="contain" />
            ) : (
              <Text style={styles.stickerFallback}>{stickerOf(item.sticker)?.name ?? item.sticker}</Text>
            )}
          </Pressable>
        </View>
      );
    }
    return (
      <View style={[styles.msgRow, mine ? styles.msgRowMine : styles.msgRowRole]}>
        {!mine && (
          <Image source={imageSource(persona.avatar)} style={styles.msgAvatar} contentFit="cover" />
        )}
        <View style={styles.msgCol}>
          <Pressable
            onLongPress={() => handleMessagePress(item)}
            delayLongPress={350}
            style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleRole]}
          >
            {item.text ? (
              <MessageMarkdown text={item.text} />
            ) : (
              <Text style={styles.bubbleText}>{status !== "idle" ? "…" : ""}</Text>
            )}
          </Pressable>
          {/* D3：AI 文字消息朗读按钮（MiMo 不可用时隐藏；加载/播放/错误三态） */}
          {!mine && item.text && ttsAvailable !== false && (
            <Pressable onPress={() => handleSpeak(item)} hitSlop={8} style={styles.speakBtn}>
              <Text style={styles.speakBtnText}>
                {ttsPlayingKey === item.id
                  ? "停止播放"
                  : ttsLoadingKey === item.id
                    ? "合成中…"
                    : ttsErrorKey === item.id
                      ? "语音不可用"
                      : "朗读"}
              </Text>
            </Pressable>
          )}
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {/* 顶栏 */}
        <View style={styles.topbar}>
          <Pressable onPress={() => router.back()} hitSlop={12} style={styles.backBtn}>
            <Text style={styles.backText}>‹</Text>
          </Pressable>
          <Image source={imageSource(persona.avatar)} style={styles.headerAvatar} contentFit="cover" />
          <View style={styles.headerInfo}>
            <Text style={styles.headerName}>{persona.name}</Text>
            <Text style={styles.headerStatus}>
              {status === "thinking"
                ? "思考中…"
                : status === "streaming"
                  ? "正在输入…"
                  : "在线 · 星海电台"}
            </Text>
          </View>
        </View>

        {/* 消息区 */}
        {messages.length === 0 ? (
          <View style={styles.empty}>
            <Image
              source={imageSource(persona.image)}
              style={styles.emptyImage}
              contentFit="contain"
            />
            <Text style={styles.emptyGreeting}>{persona.greeting}</Text>
            <Text style={styles.emptySignature}>{persona.signature}</Text>
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(m) => m.id}
            renderItem={renderMessage}
            contentContainerStyle={styles.list}
            showsVerticalScrollIndicator={false}
            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
          />
        )}

        {/* 降级/错误横幅 */}
        {banner && (
          <View style={styles.banner}>
            <Text style={styles.bannerText}>{banner.text}</Text>
            {banner.retryable && (
              <Pressable onPress={() => void handleProbe()} style={styles.bannerRetry}>
                <Text style={styles.bannerRetryText}>{retrying ? "探测中…" : "重试"}</Text>
              </Pressable>
            )}
          </View>
        )}

        {/* 贴纸选择条（D2：当前角色 8 张，点击即发） */}
        {trayOpen && (
          <View style={styles.tray}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.trayRow}>
              {stickersOfRole(roleId).map((s) => (
                <Pressable
                  key={s.id}
                  disabled={busy}
                  onPress={() => void handleSendSticker(s.id)}
                  style={[styles.trayItem, busy && styles.sendBtnDisabled]}
                >
                  <Image source={imageSource(s.path)} style={styles.trayImg} contentFit="contain" />
                  <Text style={styles.trayName} numberOfLines={1}>
                    {s.name}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        )}

        {/* 输入栏 */}
        <View style={styles.inputBar}>
          <Pressable
            onPress={() => setTrayOpen((v) => !v)}
            disabled={busy}
            style={[styles.stickerBtn, trayOpen && styles.stickerBtnActive, busy && styles.sendBtnDisabled]}
          >
            <Text style={styles.stickerBtnText}>表情</Text>
          </Pressable>
          <TextInput
            style={styles.input}
            value={draft}
            onChangeText={setDraft}
            placeholder="今晚想聊点什么…"
            placeholderTextColor={colors.ink3}
            multiline
            maxLength={200}
          />
          <Pressable
            onPress={() => void handleSend()}
            disabled={busy || !draft.trim()}
            style={[styles.sendBtn, (busy || !draft.trim()) && styles.sendBtnDisabled]}
          >
            <Text style={styles.sendText}>{busy ? "…" : "发送"}</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  topbar: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  backText: { color: colors.ink2, fontSize: 30, lineHeight: 32 },
  headerAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderColor: colors.linePanel,
    borderWidth: 1,
  },
  headerInfo: { flex: 1 },
  headerName: { color: colors.ink, fontSize: font.md, fontWeight: "700" },
  headerStatus: { color: colors.ink3, fontSize: font.xs, marginTop: 2 },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.xxl,
    gap: spacing.md,
  },
  emptyImage: { width: 220, height: 280 },
  emptyGreeting: {
    color: colors.ink,
    fontSize: font.md,
    textAlign: "center",
    lineHeight: 24,
  },
  emptySignature: { color: colors.ink3, fontSize: font.sm },
  list: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
    gap: spacing.md,
  },
  msgRow: { flexDirection: "row", alignItems: "flex-end", gap: spacing.sm },
  msgCol: { maxWidth: "78%", gap: 2 },
  speakBtn: { alignSelf: "flex-start", paddingHorizontal: spacing.xs, paddingVertical: 2 },
  speakBtnText: { color: colors.ink3, fontSize: font.xs },
  msgRowRole: { justifyContent: "flex-start" },
  msgRowMine: { justifyContent: "flex-end" },
  msgAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderColor: colors.linePanel,
    borderWidth: 1,
  },
  bubble: {
    backgroundColor: colors.panel,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  bubbleRole: {
    backgroundColor: colors.panel,
    borderColor: colors.linePanel,
    borderWidth: 1,
    borderBottomLeftRadius: radius.sm,
  },
  bubbleMine: {
    backgroundColor: colors.pink,
    borderBottomRightRadius: radius.sm,
  },
  bubbleText: { color: colors.ink, fontSize: font.base, lineHeight: 22 },
  bubbleTextMine: { color: "#fff" },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.panel2,
    borderColor: colors.linePanel,
    borderWidth: 1,
    borderRadius: radius.md,
  },
  bannerText: { flex: 1, color: colors.ink2, fontSize: font.sm },
  bannerRetry: {
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.blue,
  },
  bannerRetryText: { color: "#fff", fontSize: font.sm, fontWeight: "600" },
  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    backgroundColor: colors.panel,
    borderColor: colors.linePanel,
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    color: colors.ink,
    fontSize: font.base,
  },
  sendBtn: {
    height: 44,
    paddingHorizontal: spacing.xl,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: colors.pink,
  },
  sendBtnDisabled: { opacity: 0.4 },
  sendText: { color: "#fff", fontSize: font.base, fontWeight: "600" },
  stickerImg: { width: 96, height: 96 },
  stickerFallback: { color: colors.ink2, fontSize: font.sm },
  stickerBtn: {
    height: 44,
    paddingHorizontal: spacing.md,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: colors.panel,
    borderColor: colors.linePanel,
    borderWidth: 1,
  },
  stickerBtnActive: { borderColor: colors.pink },
  stickerBtnText: { color: colors.ink2, fontSize: font.sm },
  tray: {
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
    backgroundColor: colors.panel,
    borderColor: colors.linePanel,
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingVertical: spacing.sm,
  },
  trayRow: { paddingHorizontal: spacing.md, gap: spacing.md },
  trayItem: { alignItems: "center", width: 72, gap: 2 },
  trayImg: { width: 64, height: 64 },
  trayName: { color: colors.ink3, fontSize: font.xs },
});
