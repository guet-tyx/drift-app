import { useEffect, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { usePlayerStore } from "@/stores/player";
import { colors, font, radius, spacing } from "@/theme";

const PRESETS = [15, 30, 60];

/** 定时关闭面板（对齐网站 SleepTimer）：15/30/60/自定义分钟 / 当前曲目结束 / 取消 */
export function SleepTimerSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const sleepMode = usePlayerStore((s) => s.sleepMode);
  const sleepDeadline = usePlayerStore((s) => s.sleepDeadline);
  const setSleepTimer = usePlayerStore((s) => s.setSleepTimer);
  const clearSleepTimer = usePlayerStore((s) => s.clearSleepTimer);
  const [custom, setCustom] = useState("");

  // 倒计时显示：now 初始为 0，剩余时长由 sleepDeadline - now 得出，定时器每秒刷新（渲染期保持纯函数）
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!visible || sleepMode !== "after" || sleepDeadline == null) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [visible, sleepMode, sleepDeadline]);

  const remaining = sleepMode === "after" && sleepDeadline != null ? Math.max(0, sleepDeadline - now) : 0;

  const apply = (minutes: number) => {
    setSleepTimer("after", minutes);
    onClose();
  };

  const applyCustom = () => {
    const m = parseInt(custom, 10);
    if (!Number.isNaN(m) && m >= 1 && m <= 120) {
      setSleepTimer("after", m);
      onClose();
    }
  };

  const applyTrackEnd = () => {
    setSleepTimer("track");
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
          <Text style={styles.title}>定时关闭</Text>

          {sleepMode != null ? (
            <View style={styles.activeBox}>
              <Text style={styles.activeText}>
                {sleepMode === "after"
                  ? `将在 ${Math.floor(remaining / 60000)}:${String(Math.floor((remaining % 60000) / 1000)).padStart(2, "0")} 后暂停`
                  : "当前曲目结束后暂停"}
              </Text>
              <Pressable
                onPress={() => {
                  clearSleepTimer();
                  onClose();
                }}
                style={styles.cancelBtn}
              >
                <Text style={styles.cancelText}>取消定时</Text>
              </Pressable>
            </View>
          ) : null}

          <View style={styles.presets}>
            {PRESETS.map((m) => (
              <Pressable key={m} onPress={() => apply(m)} style={styles.presetBtn}>
                <Text style={styles.presetText}>{m} 分钟</Text>
              </Pressable>
            ))}
          </View>

          <Pressable onPress={applyTrackEnd} style={styles.trackEndBtn}>
            <Text style={styles.presetText}>当前曲目结束</Text>
          </Pressable>

          <View style={styles.customRow}>
            <TextInput
              style={styles.input}
              placeholder="自定义 1-120 分钟"
              placeholderTextColor={colors.ink4}
              keyboardType="number-pad"
              value={custom}
              onChangeText={setCustom}
            />
            <Pressable onPress={applyCustom} style={styles.customGo}>
              <Text style={styles.customGoText}>开始</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(3, 6, 15, 0.6)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: colors.panel2,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.linePanel,
    padding: spacing.xl,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  title: {
    color: colors.ink,
    fontSize: font.lg,
    fontWeight: "600",
    marginBottom: spacing.sm,
  },
  activeBox: {
    backgroundColor: colors.panel,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
  activeText: {
    color: colors.pinkBright,
    fontSize: font.sm,
  },
  cancelBtn: {
    alignSelf: "flex-start",
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.linePanel,
  },
  cancelText: {
    color: colors.ink2,
    fontSize: font.sm,
  },
  presets: {
    flexDirection: "row",
    gap: spacing.md,
  },
  presetBtn: {
    flex: 1,
    alignItems: "center",
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.linePanel,
  },
  presetText: {
    color: colors.ink,
    fontSize: font.md,
  },
  trackEndBtn: {
    alignItems: "center",
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.linePanel,
  },
  customRow: {
    flexDirection: "row",
    gap: spacing.md,
  },
  input: {
    flex: 1,
    color: colors.ink,
    fontSize: font.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.linePanel,
  },
  customGo: {
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.pink,
  },
  customGoText: {
    color: "#fff",
    fontSize: font.md,
    fontWeight: "600",
  },
});
