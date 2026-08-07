import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { claimRecovery } from "@/lib/recovery";
import { useIdentityStore } from "@/stores/identity";
import { useQuestStore } from "@/stores/quests";
import { colors, font, radius, spacing } from "@/theme";

/** 身份恢复（B3）：粘贴恢复口令 → 恢复 sailor/收听统计/每日任务 */
export function RecoveryCard() {
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const onClaim = () => {
    const r = claimRecovery(code);
    if (r.ok) {
      // 恢复后重载身份与任务面板
      useIdentityStore.getState().bootstrap();
      useQuestStore.getState().refresh();
      setMsg("✅ 身份已恢复");
      setCode("");
    } else {
      setMsg("❌ 口令无效，请检查后重试");
    }
  };

  return (
    <View style={styles.card}>
      <Text style={styles.title}>🔐 身份恢复</Text>
      <Text style={styles.desc}>在「导出」处生成的恢复口令粘贴到这里，即可恢复船员证与收听记录。</Text>
      <TextInput
        style={styles.input}
        placeholder="粘贴恢复口令…"
        placeholderTextColor={colors.ink4}
        multiline
        numberOfLines={3}
        value={code}
        onChangeText={(v) => {
          setCode(v);
          if (msg) setMsg(null);
        }}
      />
      <Pressable onPress={onClaim} style={styles.btn}>
        <Text style={styles.btnText}>恢复身份</Text>
      </Pressable>
      {msg ? <Text style={styles.msg}>{msg}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.panel,
    borderColor: colors.linePanel,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  title: {
    color: colors.ink,
    fontSize: font.md,
    fontWeight: "600",
  },
  desc: {
    color: colors.ink3,
    fontSize: font.xs,
    lineHeight: 16,
  },
  input: {
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    borderColor: "rgba(255, 255, 255, 0.18)",
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    color: colors.ink,
    fontSize: font.xs,
    minHeight: 64,
    textAlignVertical: "top",
  },
  btn: {
    alignSelf: "flex-start",
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.blue,
  },
  btnText: {
    color: "#fff",
    fontSize: font.sm,
    fontWeight: "600",
  },
  msg: {
    color: colors.ink2,
    fontSize: font.sm,
  },
});