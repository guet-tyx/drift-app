import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { SnapshotTrackRow } from "@/components/bottle/SnapshotTrackRow";
import { Toast } from "@/components/shared/Toast";
import { isSafeText } from "@/lib/api/moderation";
import { useBottleStore } from "@/stores/bottle";
import { usePlayerStore } from "@/stores/player";
import { colors, font, radius, spacing } from "@/theme";

const TEXT_MIN = 10;
const TEXT_MAX = 200;

/** 投瓶卡：绑定当前播放曲目 + 10-200 字文案 + 公开开关（进入漂流广场） */
export function LaunchCard() {
  const launch = useBottleStore((s) => s.launch);
  const limits = useBottleStore((s) => s.limits);
  const busy = useBottleStore((s) => s.busy);
  const current = usePlayerStore((s) => s.tracks[s.currentIndex]);
  const [text, setText] = useState("");
  const [isPublic, setIsPublic] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  const trimmed = text.trim();
  const safe = isSafeText(trimmed);
  const launchedToday = (limits?.launched ?? 0) >= 1;
  const canLaunch = !busy && !launchedToday && trimmed.length >= TEXT_MIN && safe.ok;

  const onLaunch = async () => {
    if (!current) return;
    const snap = {
      id: current.id,
      t: current.t,
      tag: current.tag,
      s: current.s,
      cover: current.cover,
    };
    const result = await launch(text, snap, undefined, isPublic);
    if (result.ok) {
      setText("");
      setToast(isPublic ? "已启航，公开漂流向星海广场" : "已启航，匿名漂向随机拾取池");
    } else {
      setToast(reasonText(result.reason));
    }
  };

  return (
    <View style={styles.card}>
      <Text style={styles.title}>启航一艘船 🚢</Text>
      <Text style={styles.subtitle}>
        绑定当前播放的歌曲，写一段 10-200 字的话（{trimmed.length}/{TEXT_MAX}）
      </Text>

      {current ? (
        <SnapshotTrackRow
          snap={{ id: current.id, t: current.t, tag: current.tag, s: current.s, cover: current.cover }}
          onPlay={() => undefined}
        />
      ) : (
        <View style={styles.noTrack}>
          <Text style={styles.noTrackText}>去首页点一首歌，再回来投瓶</Text>
        </View>
      )}

      <TextInput
        style={styles.input}
        value={text}
        onChangeText={setText}
        placeholder="今晚的心事，想漂去哪首歌…"
        placeholderTextColor={colors.ink4}
        multiline
        maxLength={TEXT_MAX}
      />
      {trimmed.length > 0 && trimmed.length < TEXT_MIN ? (
        <Text style={styles.hint}>再写 {TEXT_MIN - trimmed.length} 字就可以启航</Text>
      ) : null}
      {!safe.ok ? <Text style={styles.hintDanger}>包含不合适的内容，请修改后再投</Text> : null}

      <View style={styles.controls}>
        <Pressable
          onPress={() => setIsPublic((v) => !v)}
          style={({ pressed }) => [styles.publicBtn, pressed && styles.pressed]}
        >
          <Text style={styles.publicIcon}>{isPublic ? "🌊" : "🔒"}</Text>
          <Text style={styles.publicText}>{isPublic ? "公开漂向广场" : "匿名仅可拾取"}</Text>
        </Pressable>
        <View style={styles.flex} />
        <Pressable
          onPress={() => void onLaunch()}
          disabled={!canLaunch}
          style={({ pressed }) => [styles.launchBtn, (!canLaunch) && styles.launchBtnDisabled, pressed && canLaunch && styles.pressed]}
        >
          <Text style={[styles.launchText, !canLaunch && styles.launchTextDisabled]}>
            {launchedToday ? "今日已投 1/1" : busy ? "启航中…" : "投 瓶"}
          </Text>
        </Pressable>
      </View>

      <Toast text={toast} onDone={() => setToast(null)} />
    </View>
  );
}

function reasonText(reason: string): string {
  switch (reason) {
    case "too-short":
      return "再写一点吧，至少 10 个字";
    case "too-long":
      return "内容太长啦，200 字以内";
    case "bad-word":
      return "包含不合适的内容，请修改后再投";
    case "limit":
      return "今天已经投过啦，明天再来";
    default:
      return "投瓶失败，请稍后再试";
  }
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.panel,
    borderColor: colors.linePanel,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  title: { color: colors.ink, fontSize: font.lg, fontWeight: "700" },
  subtitle: { color: colors.ink3, fontSize: font.sm, marginTop: 2, marginBottom: spacing.md },
  noTrack: {
    backgroundColor: colors.panel2,
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.sm,
  },
  noTrackText: { color: colors.ink3, fontSize: font.sm, textAlign: "center" },
  input: {
    backgroundColor: colors.space2,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: radius.md,
    color: colors.ink,
    fontSize: font.base,
    minHeight: 88,
    padding: spacing.md,
    marginTop: spacing.md,
    textAlignVertical: "top",
  },
  hint: { color: colors.ink3, fontSize: font.xs, marginTop: spacing.xs },
  hintDanger: { color: colors.danger, fontSize: font.xs, marginTop: spacing.xs },
  controls: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: spacing.md,
  },
  publicBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.line2,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  publicIcon: { fontSize: font.base },
  publicText: { color: colors.ink2, fontSize: font.sm },
  flex: { flex: 1 },
  launchBtn: {
    backgroundColor: colors.pink,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm + 2,
  },
  launchBtnDisabled: { backgroundColor: colors.line2 },
  launchText: { color: "#0B1020", fontSize: font.base, fontWeight: "700" },
  launchTextDisabled: { color: colors.ink4 },
  pressed: { opacity: 0.7 },
});
