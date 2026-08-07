import { useEffect } from "react";
import { Alert, FlatList, Modal, Pressable, StyleSheet, Text, View } from "react-native";

import { useBottleStore } from "@/stores/bottle";
import { timeAgo } from "@/lib/time";
import { colors, font, radius, spacing } from "@/theme";

const REPLY_REASONS = ["广告推销", "辱骂攻击", "不合适内容"];

/** 星海来讯：本人投瓶收到回信的瓶子列表；打开即已读；每条回信可举报 */
export function InboxModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const inbox = useBottleStore((s) => s.inbox);
  const markRead = useBottleStore((s) => s.markRead);
  const report = useBottleStore((s) => s.report);
  const refreshInbox = useBottleStore((s) => s.refreshInbox);

  // 打开时刷新并逐瓶置已读
  useEffect(() => {
    if (!visible) return;
    void refreshInbox().then(() => {
      const unread = inbox.filter((i) => i.bottle.readAt === null);
      for (const item of unread) void markRead(item.bottle.id);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>星海来讯 ✉︎</Text>
            <Pressable onPress={onClose} hitSlop={10} style={styles.closeBtn}>
              <Text style={styles.closeText}>关闭</Text>
            </Pressable>
          </View>

          <FlatList
            data={inbox}
            keyExtractor={(item) => item.bottle.id}
            contentContainerStyle={styles.list}
            ListEmptyComponent={
              <Text style={styles.empty}>还没有靠岸的回信。拾起一艘船，写一封回信试试。</Text>
            }
            renderItem={({ item }) => (
              <View style={styles.item}>
                <Text style={styles.bottleText}>{item.bottle.text}</Text>
                <Text style={styles.bottleMeta}>
                  {item.bottle.nickname ?? item.bottle.anonMark} · {timeAgo(item.bottle.createdAt)}
                </Text>
                <View style={styles.replies}>
                  {item.replies.map((r) => (
                    <View key={r.id} style={styles.reply}>
                      <View style={styles.replyHead}>
                        <Text style={styles.replyName}>{r.anonMark}</Text>
                        <Pressable
                          onPress={() =>
                            Alert.alert("举报这条回信", "理由：", [
                              ...REPLY_REASONS.map((reason) => ({
                                text: reason,
                                onPress: () => void report(r.id, reason, "reply"),
                              })),
                              { text: "取消", style: "cancel" as const },
                            ])
                          }
                          hitSlop={8}
                        >
                          <Text style={styles.reportIcon}>⚑</Text>
                        </Pressable>
                      </View>
                      <Text style={styles.replyText}>{r.text}</Text>
                      <Text style={styles.replyTime}>{timeAgo(r.createdAt)}</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(3, 6, 15, 0.6)",
    justifyContent: "flex-end",
  },
  sheet: {
    maxHeight: "80%",
    backgroundColor: colors.panel2,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderColor: colors.linePanel,
    borderWidth: 1,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.xl,
    marginBottom: spacing.sm,
  },
  title: { color: colors.ink, fontSize: font.lg, fontWeight: "700" },
  closeBtn: {
    backgroundColor: colors.line2,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  closeText: { color: colors.ink2, fontSize: font.sm },
  list: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xl },
  empty: { color: colors.ink3, fontSize: font.sm, textAlign: "center", marginTop: spacing.xl },
  item: {
    backgroundColor: colors.panel,
    borderColor: colors.linePanel,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  bottleText: { color: colors.ink, fontSize: font.base, lineHeight: 20 },
  bottleMeta: { color: colors.ink4, fontSize: font.xs, marginTop: spacing.xs },
  replies: { marginTop: spacing.sm, gap: spacing.sm },
  reply: {
    backgroundColor: colors.panel2,
    borderRadius: radius.md,
    padding: spacing.sm,
  },
  replyHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  replyName: { color: colors.blueBright, fontSize: font.sm, fontWeight: "600" },
  reportIcon: { color: colors.ink4, fontSize: font.md, paddingHorizontal: 6 },
  replyText: { color: colors.ink2, fontSize: font.sm, lineHeight: 18, marginTop: 2 },
  replyTime: { color: colors.ink4, fontSize: font.xs, marginTop: 2 },
});