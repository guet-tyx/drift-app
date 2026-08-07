import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { SnapshotTrackRow } from "@/components/bottle/SnapshotTrackRow";
import { bottleStyleName } from "@/components/bottle/DriftCard";
import { Toast } from "@/components/shared/Toast";
import { isSafeText } from "@/lib/api/moderation";
import { useBottleStore } from "@/stores/bottle";
import type { Bottle } from "@/types/social";
import { colors, font, radius, spacing } from "@/theme";

const REPLY_MIN = 10;
const REPLY_MAX = 200;

/** 拾瓶/回信：每日 3 次拾起漂向的船，拾起后可沿原航线回信 */
export function DockCard() {
  const pick = useBottleStore((s) => s.pick);
  const reply = useBottleStore((s) => s.reply);
  const limits = useBottleStore((s) => s.limits);
  const busy = useBottleStore((s) => s.busy);
  const [picked, setPicked] = useState<Bottle | null>(null);
  const [replyText, setReplyText] = useState("");
  const [toast, setToast] = useState<string | null>(null);

  const pickedToday = limits?.picked ?? 0;
  const trimmed = replyText.trim();
  const safe = isSafeText(trimmed);
  const canReply = !busy && trimmed.length >= REPLY_MIN && safe.ok;

  const onPick = async () => {
    const result = await pick();
    if (result.ok) {
      setPicked(result.bottle);
      setReplyText("");
      setToast(`拾起了一艘${bottleStyleName(result.bottle.bottleStyle)}，读读看里面写了什么`);
    } else {
      setToast(reasonText(result.reason));
    }
  };

  const onReply = async () => {
    if (!picked) return;
    const result = await reply(picked.id, replyText);
    if (result.ok) {
      setToast("回信已沿航线靠岸");
      setPicked(null);
      setReplyText("");
    } else {
      setToast(reasonText(result.reason));
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.title}>拾瓶与回信 🏺</Text>
        <Text style={styles.limit}>今日已拾 {pickedToday}/3</Text>
      </View>

      {picked ? (
        <View>
          <View style={styles.pickedBody}>
            <View style={styles.pickedHead}>
              <Text style={styles.pickedName} numberOfLines={1}>
                {picked.nickname ?? picked.anonMark}
              </Text>
              <Text style={styles.pickedStyle}>纸船 · 漂流中</Text>
            </View>
            <Text style={styles.pickedText}>{picked.text}</Text>
            <SnapshotTrackRow snap={picked.track} onPlay={() => undefined} />
          </View>
          <TextInput
            style={styles.input}
            value={replyText}
            onChangeText={setReplyText}
            placeholder="写一封回信（10-200 字），让它沿航线靠岸…"
            placeholderTextColor={colors.ink4}
            multiline
            maxLength={REPLY_MAX}
          />
          {trimmed.length > 0 && trimmed.length < REPLY_MIN ? (
            <Text style={styles.hint}>再写 {REPLY_MIN - trimmed.length} 字就可以回信</Text>
          ) : null}
          {!safe.ok ? <Text style={styles.hintDanger}>包含不合适的内容，请修改后再回</Text> : null}
          <Pressable
            onPress={() => void onReply()}
            disabled={!canReply}
            style={({ pressed }) => [styles.replyBtn, !canReply && styles.replyBtnDisabled, pressed && canReply && styles.pressed]}
          >
            <Text style={[styles.replyText, !canReply && styles.replyTextDisabled]}>
              {busy ? "发送中…" : "回 信"}
            </Text>
          </Pressable>
        </View>
      ) : (
        <Pressable
          onPress={() => void onPick()}
          disabled={busy || pickedToday >= 3}
          style={({ pressed }) => [
            styles.pickBtn,
            (busy || pickedToday >= 3) && styles.pickBtnDisabled,
            pressed && styles.pressed,
          ]}
        >
          <Text style={[styles.pickIcon, (busy || pickedToday >= 3) && styles.pickIconDisabled]}>🌊</Text>
          <Text style={[styles.pickText, (busy || pickedToday >= 3) && styles.pickTextDisabled]}>
            {busy ? "正在打捞…" : pickedToday >= 3 ? "今日已拾满啦，明天再来" : "拾一艘漂向你的船"}
          </Text>
        </Pressable>
      )}

      <Toast text={toast} onDone={() => setToast(null)} />
    </View>
  );
}

function reasonText(reason: string): string {
  switch (reason) {
    case "limit":
      return "今天已经拾满 3 艘啦，明天再来";
    case "empty":
      return "此刻没有漂向你的船，晚点再来试试";
    case "too-short":
      return "再写一点吧，至少 10 个字";
    case "too-long":
      return "内容太长啦，200 字以内";
    case "bad-word":
      return "包含不合适的内容，请修改后再回";
    case "forbidden":
      return "只有拾瓶人可以回信哦";
    default:
      return "操作失败，请稍后再试";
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
  header: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: spacing.md,
  },
  title: { color: colors.ink, fontSize: font.lg, fontWeight: "700" },
  limit: { color: colors.ink3, fontSize: font.sm },
  pickedBody: {
    backgroundColor: colors.panel2,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  pickedHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  pickedName: { color: colors.ink, fontSize: font.base, fontWeight: "600", flex: 1 },
  pickedStyle: { color: colors.ink4, fontSize: font.xs, marginLeft: spacing.sm },
  pickedText: { color: colors.ink2, fontSize: font.base, lineHeight: 20, marginTop: spacing.sm },
  input: {
    backgroundColor: colors.space2,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: radius.md,
    color: colors.ink,
    fontSize: font.base,
    minHeight: 76,
    padding: spacing.md,
    marginTop: spacing.md,
    textAlignVertical: "top",
  },
  hint: { color: colors.ink3, fontSize: font.xs, marginTop: spacing.xs },
  hintDanger: { color: colors.danger, fontSize: font.xs, marginTop: spacing.xs },
  replyBtn: {
    backgroundColor: colors.blue,
    borderRadius: radius.pill,
    paddingVertical: spacing.sm + 2,
    alignItems: "center",
    marginTop: spacing.md,
  },
  replyBtnDisabled: { backgroundColor: colors.line2 },
  replyText: { color: "#0B1020", fontSize: font.base, fontWeight: "700" },
  replyTextDisabled: { color: colors.ink4 },
  pickBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    backgroundColor: colors.blue,
    borderRadius: radius.md,
    paddingVertical: spacing.lg,
  },
  pickBtnDisabled: { backgroundColor: colors.line2 },
  pickIcon: { fontSize: font.lg },
  pickText: { color: "#0B1020", fontSize: font.md, fontWeight: "700" },
  pickIconDisabled: { opacity: 0.6 },
  pickTextDisabled: { color: colors.ink4 },
  pressed: { opacity: 0.7 },
});