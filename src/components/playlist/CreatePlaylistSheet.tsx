import { Image } from "expo-image";
import { router } from "expo-router";
import { useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { TrackPickerPanel } from "@/components/playlist/TrackPickerPanel";
import { imageSource } from "@/lib/image-map";
import { trackById } from "@/lib/music-utils";
import { UGC_COVER_OPTIONS, UGC_LIMITS, useUgcPlaylistsStore } from "@/stores/ugcPlaylists";
import type { UgcPlaylist } from "@/types/music";
import { colors, font, radius, spacing } from "@/theme";

/** 风格标签（8 个，同网站；最多选 2 个） */
const TAG_OPTIONS = ["后摇", "日系", "电子", "纯音乐", "钢琴", "氛围", "动漫OST", "流行"];

type Step = 1 | 2 | 3;

const STEP_TITLES: Record<Step, string> = {
  1: "创建歌单",
  2: "选择歌曲",
  3: "🎉 保存成功",
};

/**
 * 创建自建歌单三步面板（对齐网站 CreatePlaylistModal，UI 用底部面板风格）。
 * Step1 信息 → Step2 选歌 → Step3 成功；关闭重置全部表单。
 */
export function CreatePlaylistSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const create = useUgcPlaylistsStore((s) => s.create);

  const [step, setStep] = useState<Step>(1);
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [cover, setCover] = useState<string>(UGC_COVER_OPTIONS[0] ?? "");
  const [useFirstCover, setUseFirstCover] = useState(false);
  const [tags, setTags] = useState<string[]>([]);
  const [trackIds, setTrackIds] = useState<string[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [created, setCreated] = useState<UgcPlaylist | null>(null);

  const reset = () => {
    setStep(1);
    setName("");
    setDesc("");
    setCover(UGC_COVER_OPTIONS[0] ?? "");
    setUseFirstCover(false);
    setTags([]);
    setTrackIds([]);
    setErr(null);
    setCreated(null);
  };

  const handleClose = () => {
    onClose();
    reset();
  };

  const toggleTag = (t: string) =>
    setTags((prev) =>
      prev.includes(t) ? prev.filter((x) => x !== t) : prev.length < 2 ? [...prev, t] : prev,
    );

  const goStep2 = () => {
    if (name.trim().length < UGC_LIMITS.nameMin || name.trim().length > UGC_LIMITS.nameMax) {
      setErr(`名称需 ${UGC_LIMITS.nameMin}-${UGC_LIMITS.nameMax} 字`);
      return;
    }
    if (desc.length > UGC_LIMITS.descMax) {
      setErr(`简介最多 ${UGC_LIMITS.descMax} 字`);
      return;
    }
    setErr(null);
    setStep(2);
  };

  const save = () => {
    if (trackIds.length < UGC_LIMITS.minTracks) {
      setErr(`至少选择 ${UGC_LIMITS.minTracks} 首歌`);
      return;
    }
    try {
      const finalCover =
        useFirstCover && trackIds[0] ? trackById(trackIds[0])?.cover ?? cover : cover;
      const id = create({ name, desc, cover: finalCover, tags, trackIds });
      const ugc = useUgcPlaylistsStore.getState().playlists.find((p) => p.id === id);
      setCreated(ugc ?? null);
      setErr(null);
      setStep(3);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "创建失败，请重试");
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={handleClose}>
      <Pressable style={styles.backdrop} onPress={handleClose}>
        <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
          <View style={styles.head}>
            <Text style={styles.title}>{STEP_TITLES[step]}</Text>
            <Text style={styles.stepBadge}>{step}/3</Text>
          </View>

          {step === 1 ? (
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.step1}>
              {/* 名称 */}
              <TextInput
                style={styles.input}
                placeholder={`${UGC_LIMITS.nameMin}-${UGC_LIMITS.nameMax} 字，支持 emoji`}
                placeholderTextColor={colors.ink4}
                maxLength={UGC_LIMITS.nameMax}
                value={name}
                onChangeText={(v) => {
                  setName(v);
                  if (err) setErr(null);
                }}
              />
              <Text style={styles.counter}>
                {name.length}/{UGC_LIMITS.nameMax}
              </Text>

              {/* 简介 */}
              <TextInput
                style={styles.input}
                placeholder="选填，一句话介绍这张歌单…"
                placeholderTextColor={colors.ink4}
                maxLength={UGC_LIMITS.descMax}
                value={desc}
                onChangeText={setDesc}
              />
              <Text style={styles.counter}>
                {desc.length}/{UGC_LIMITS.descMax}
              </Text>

              {/* 封面 */}
              <Text style={styles.label}>封面</Text>
              <View style={styles.covers}>
                {UGC_COVER_OPTIONS.map((c) => (
                  <Pressable
                    key={c}
                    onPress={() => {
                      setCover(c);
                      setUseFirstCover(false);
                    }}
                    style={[styles.coverThumbWrap, cover === c && !useFirstCover && styles.coverThumbActive]}
                  >
                    <Image source={imageSource(c)} style={styles.coverThumb} contentFit="cover" />
                  </Pressable>
                ))}
              </View>
              <Pressable
                onPress={() => setUseFirstCover(true)}
                style={[styles.firstCover, useFirstCover && styles.firstCoverActive]}
              >
                <Text style={[styles.firstCoverText, useFirstCover && styles.firstCoverTextActive]}>
                  🎵 用第一首歌的封面
                </Text>
              </Pressable>

              {/* 风格标签 */}
              <Text style={styles.label}>风格标签（选填，1-2 个）</Text>
              <View style={styles.tagRow}>
                {TAG_OPTIONS.map((t) => {
                  const active = tags.includes(t);
                  return (
                    <Pressable
                      key={t}
                      onPress={() => toggleTag(t)}
                      style={[styles.tagChip, active && styles.tagChipActive]}
                    >
                      <Text style={[styles.tagChipText, active && styles.tagChipTextActive]}>{t}</Text>
                    </Pressable>
                  );
                })}
              </View>

              {err ? <Text style={styles.err}>{err}</Text> : null}
            </ScrollView>
          ) : step === 2 ? (
            <View style={styles.step2}>
              <TrackPickerPanel selected={trackIds} onChange={setTrackIds} />
              {err ? <Text style={styles.err}>{err}</Text> : null}
            </View>
          ) : created ? (
            <View style={styles.success}>
              <Text style={styles.successTitle}>恭喜，你的第一艘纸船下水了！</Text>
              <Text style={styles.successDesc}>
                《{created.name}》已保存到你的歌单，共 {created.trackIds.length} 首。
              </Text>
            </View>
          ) : null}

          {/* 底部按钮 */}
          <View style={styles.actions}>
            {step === 1 ? (
              <>
                <Pressable style={styles.btnGhost} onPress={handleClose}>
                  <Text style={styles.btnGhostText}>取消</Text>
                </Pressable>
                <Pressable style={styles.btnPrimary} onPress={goStep2}>
                  <Text style={styles.btnPrimaryText}>下一步：选择歌曲 →</Text>
                </Pressable>
              </>
            ) : step === 2 ? (
              <>
                <Pressable
                  style={styles.btnGhost}
                  onPress={() => {
                    setErr(null);
                    setStep(1);
                  }}
                >
                  <Text style={styles.btnGhostText}>← 上一步</Text>
                </Pressable>
                <Pressable
                  style={[
                    styles.btnPrimary,
                    trackIds.length < UGC_LIMITS.minTracks && styles.btnDisabled,
                  ]}
                  disabled={trackIds.length < UGC_LIMITS.minTracks}
                  onPress={save}
                >
                  <Text style={styles.btnPrimaryText}>保存歌单 →</Text>
                </Pressable>
              </>
            ) : (
              <>
                <Pressable style={styles.btnGhost} onPress={handleClose}>
                  <Text style={styles.btnGhostText}>继续逛逛</Text>
                </Pressable>
                <Pressable
                  style={styles.btnPrimary}
                  onPress={() => {
                    const id = created?.id;
                    handleClose();
                    if (id) router.push(`/playlist/${id}`);
                  }}
                >
                  <Text style={styles.btnPrimaryText}>查看歌单 →</Text>
                </Pressable>
              </>
            )}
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
    maxHeight: "88%",
    backgroundColor: colors.panel2,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.linePanel,
    padding: spacing.xl,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  head: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: {
    color: colors.ink,
    fontSize: font.lg,
    fontWeight: "600",
  },
  stepBadge: {
    color: colors.ink3,
    fontSize: font.xs,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: "rgba(255, 255, 255, 0.10)",
  },
  step1: {
    flexGrow: 0,
  },
  step2: {
    height: 420,
  },
  input: {
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    borderColor: "rgba(255, 255, 255, 0.18)",
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    color: colors.ink,
    fontSize: font.sm,
  },
  counter: {
    color: colors.ink3,
    fontSize: font.xs,
    alignSelf: "flex-end",
    marginTop: -spacing.sm - 2,
    marginBottom: spacing.sm,
  },
  label: {
    color: colors.ink2,
    fontSize: font.sm,
    marginTop: spacing.sm,
  },
  covers: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  coverThumbWrap: {
    padding: 2,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: "transparent",
  },
  coverThumbActive: {
    borderColor: colors.pink,
  },
  coverThumb: {
    width: 52,
    height: 52,
    borderRadius: radius.md,
  },
  firstCover: {
    alignSelf: "flex-start",
    marginTop: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
  },
  firstCoverActive: {
    backgroundColor: "rgba(251, 114, 153, 0.18)",
    borderColor: colors.pink,
  },
  firstCoverText: {
    color: colors.ink2,
    fontSize: font.xs,
  },
  firstCoverTextActive: {
    color: colors.pinkBright,
  },
  tagRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  tagChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: "rgba(255, 255, 255, 0.10)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.22)",
  },
  tagChipActive: {
    backgroundColor: colors.pink,
    borderColor: colors.pink,
  },
  tagChipText: {
    color: colors.ink2,
    fontSize: font.xs,
  },
  tagChipTextActive: {
    color: "#fff",
    fontWeight: "600",
  },
  err: {
    color: colors.danger,
    fontSize: font.sm,
    marginTop: spacing.sm,
  },
  success: {
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.xl,
  },
  successTitle: {
    color: colors.ink,
    fontSize: font.lg,
    fontWeight: "700",
  },
  successDesc: {
    color: colors.ink3,
    fontSize: font.sm,
    textAlign: "center",
  },
  actions: {
    flexDirection: "row",
    gap: spacing.md,
    marginTop: spacing.md,
  },
  btnGhost: {
    flex: 1,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.pill,
    backgroundColor: "rgba(255, 255, 255, 0.10)",
    alignItems: "center",
  },
  btnGhostText: {
    color: colors.ink2,
    fontSize: font.md,
    fontWeight: "600",
  },
  btnPrimary: {
    flex: 2,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.pill,
    backgroundColor: colors.pink,
    alignItems: "center",
  },
  btnPrimaryText: {
    color: "#fff",
    fontSize: font.md,
    fontWeight: "700",
  },
  btnDisabled: {
    opacity: 0.45,
  },
});