import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { useIdentityStore } from "@/stores/identity";
import { colors, font, radius, spacing } from "@/theme";

/** 昵称编辑（B3，1-12 字） */
export function NicknameForm() {
  const sailor = useIdentityStore((s) => s.sailor);
  const rename = useIdentityStore((s) => s.rename);
  const [value, setValue] = useState("");
  const [err, setErr] = useState<string | null>(null);

  const onSave = () => {
    const r = rename(value);
    if (r.ok) {
      setErr(null);
      setValue("");
    } else {
      setErr(r.reason === "length" ? "昵称需 1-12 字" : "保存失败，请重试");
    }
  };

  return (
    <View style={styles.card}>
      <Text style={styles.title}>✏️ 昵称</Text>
      <View style={styles.row}>
        <TextInput
          style={styles.input}
          placeholder={sailor?.nickname ?? "1-12 字，给自己起个名字"}
          placeholderTextColor={colors.ink4}
          maxLength={12}
          value={value}
          onChangeText={(v) => {
            setValue(v);
            if (err) setErr(null);
          }}
        />
        <Pressable onPress={onSave} style={styles.btn}>
          <Text style={styles.btnText}>保存</Text>
        </Pressable>
      </View>
      {err ? <Text style={styles.err}>{err}</Text> : null}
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
  row: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  input: {
    flex: 1,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    borderColor: "rgba(255, 255, 255, 0.18)",
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    color: colors.ink,
    fontSize: font.sm,
  },
  btn: {
    paddingHorizontal: spacing.lg,
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: colors.pink,
  },
  btnText: {
    color: "#fff",
    fontSize: font.sm,
    fontWeight: "600",
  },
  err: {
    color: colors.danger,
    fontSize: font.xs,
  },
});