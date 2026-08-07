import { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";

import { ALL_COMPLETE_BONUS, QUEST_TASKS } from "@/lib/quests";
import { useQuestStore } from "@/stores/quests";
import { colors, font, radius, spacing } from "@/theme";

/** 每日漂流任务面板（本地计步，跨天自动重置） */
export function QuestPanel() {
  const quest = useQuestStore((s) => s.quest);
  const refresh = useQuestStore((s) => s.refresh);

  useEffect(() => {
    refresh();
  }, [refresh]);

  if (!quest) return null;

  const allDone = QUEST_TASKS.every((t) => quest.tasks[t.id]);

  return (
    <View style={styles.card}>
      <View style={styles.headRow}>
        <Text style={styles.title}>📜 每日漂流任务</Text>
        <Text style={styles.streak}>🔥 连续 {quest.streak} 天</Text>
      </View>

      {QUEST_TASKS.map((t) => {
        const done = quest.tasks[t.id];
        const progress =
          t.id === "listen_3"
            ? `${Math.min(quest.listenTrackIds.length, 3)}/3`
            : done
              ? "1/1"
              : "0/1";
        return (
          <View key={t.id} style={styles.taskRow}>
            <Text style={styles.taskIcon}>{done ? "✅" : t.icon}</Text>
            <View style={styles.taskInfo}>
              <Text style={styles.taskLabel}>{t.label}</Text>
              <Text style={styles.taskDesc}>{t.desc}</Text>
            </View>
            <Text style={[styles.taskProgress, done && styles.taskProgressDone]}>{progress}</Text>
          </View>
        );
      })}

      <Text style={styles.foot}>
        今日已获得羁绊 {quest.earnedToday}/{QUEST_TASKS.length}
        {!allDone ? ` · 全部完成可额外 +${ALL_COMPLETE_BONUS}` : " · 全勤已达成 🎉"}
      </Text>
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
  headRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  title: {
    color: colors.ink,
    fontSize: font.md,
    fontWeight: "600",
  },
  streak: {
    color: colors.gold,
    fontSize: font.sm,
  },
  taskRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  taskIcon: {
    fontSize: font.md,
    width: 26,
    textAlign: "center",
  },
  taskInfo: {
    flex: 1,
  },
  taskLabel: {
    color: colors.ink2,
    fontSize: font.sm,
  },
  taskDesc: {
    color: colors.ink3,
    fontSize: font.xs,
  },
  taskProgress: {
    color: colors.ink3,
    fontSize: font.xs,
    fontVariant: ["tabular-nums"],
  },
  taskProgressDone: {
    color: colors.success,
  },
  foot: {
    color: colors.ink3,
    fontSize: font.xs,
    marginTop: spacing.xs,
  },
});