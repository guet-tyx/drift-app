import { Image } from "expo-image";
import { router } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { PLAYLISTS } from "@/data/playlists";
import { stickerOf } from "@/data/stickers";
import { TRACKS } from "@/data/tracks";
import { imageSource } from "@/lib/image-map";
import {
  parseMarkdown,
  type MarkdownBlock,
  type MarkdownInline,
} from "@/lib/chat/markdown";
import { usePlayerStore } from "@/stores/player";
import { colors, font, radius, spacing } from "@/theme";

/**
 * AI 消息 Markdown 渲染（D2，对应网站 MessageMarkdown）：
 * 粗体/斜体/删除线/引用/列表 + [music:] chip（点击播放）+ [playlist:] 推荐卡（点击进详情）
 * + [sticker:] 兜底图（正常已在 store 层拆分为独立贴纸消息）。
 * 纯 Text 段落走单 Text 嵌套（中文换行友好）；含 token 的段落降级为行内 flex 排版。
 */

/** 歌曲名匹配 TRACKS（全等/互含，同网站 MusicChip） */
function findTrackByName(name: string) {
  return TRACKS.find((t) => t.t === name || t.t.includes(name) || name.includes(t.t));
}

/** [music: 歌名] chip：封面 + 歌名，点击播放并进播放器；未匹配回退纯文本 */
export function MusicChip({ name }: { name: string }) {
  const track = findTrackByName(name);
  const playQueue = usePlayerStore((s) => s.playQueue);
  if (!track) {
    return <Text style={styles.chipFallback}>♪ {name}</Text>;
  }
  return (
    <Pressable
      style={styles.chip}
      onPress={() => {
        playQueue([track], { type: "library" });
        router.push("/player");
      }}
    >
      <Image source={imageSource(track.cover)} style={styles.chipCover} contentFit="cover" />
      <Text style={styles.chipName} numberOfLines={1}>
        {track.t}
      </Text>
      <Text style={styles.chipPlay}>▶</Text>
    </Pressable>
  );
}

/** [playlist: id] 推荐卡：封面 + 名称 + 曲目数，点击进歌单详情；未匹配回退纯文本 */
export function PlaylistCard({ id }: { id: string }) {
  const playlist = PLAYLISTS.find((p) => p.id === id);
  if (!playlist) {
    return <Text style={styles.chipFallback}>歌单推荐：{id}</Text>;
  }
  return (
    <Pressable style={styles.plCard} onPress={() => router.push(`/playlist/${playlist.id}`)}>
      <Image source={imageSource(playlist.cover)} style={styles.plCover} contentFit="cover" />
      <View style={styles.plInfo}>
        <Text style={styles.plName} numberOfLines={1}>
          {playlist.name}
        </Text>
        <Text style={styles.plMeta}>{playlist.trackIds.length} 首 · 点击收听</Text>
      </View>
      <Text style={styles.chipPlay}>▶</Text>
    </Pressable>
  );
}

/** 贴纸 token 兜底渲染（正常已由 store 拆为独立贴纸消息） */
function StickerInline({ id }: { id: string }) {
  const st = stickerOf(id);
  const src = st ? imageSource(st.path) : undefined;
  if (!src) return <Text>{st?.name ?? id}</Text>;
  return <Image source={src} style={styles.stickerInline} contentFit="contain" />;
}

/** 行内节点 → 可嵌入 Text 的片段（token 返回 null，由上层按段处理） */
function inlineTextNodes(nodes: MarkdownInline[], keyPrefix: string): ReactNode[] {
  return nodes.map((n, i) => {
    const key = `${keyPrefix}-${i}`;
    switch (n.type) {
      case "text":
        return <Text key={key}>{n.text}</Text>;
      case "strong":
        return (
          <Text key={key} style={styles.strong}>
            {inlineTextNodes(n.children, key)}
          </Text>
        );
      case "em":
        return (
          <Text key={key} style={styles.em}>
            {inlineTextNodes(n.children, key)}
          </Text>
        );
      case "del":
        return (
          <Text key={key} style={styles.del}>
            {inlineTextNodes(n.children, key)}
          </Text>
        );
      default:
        return null;
    }
  });
}

const hasToken = (nodes: MarkdownInline[]) =>
  nodes.some((n) => n.type === "music" || n.type === "playlist" || n.type === "channel" || n.type === "sticker");

/** token 节点的独立渲染 */
function tokenNode(n: MarkdownInline, key: string): ReactNode {
  if (n.type === "music") return <MusicChip key={key} name={n.name} />;
  if (n.type === "playlist") return <PlaylistCard key={key} id={n.id} />;
  if (n.type === "sticker") return <StickerInline key={key} id={n.id} />;
  if (n.type === "channel") {
    return (
      <Text key={key} style={styles.chipFallback}>
        频道推荐：{n.id}
      </Text>
    );
  }
  return null;
}

/** 段落：无 token 单 Text（中文换行友好）；含 token 行内 flex 排版（text 分段 + chip 穿插） */
function renderParagraph(nodes: MarkdownInline[], keyPrefix: string): ReactNode {
  if (!hasToken(nodes)) {
    return <Text style={styles.para}>{inlineTextNodes(nodes, keyPrefix)}</Text>;
  }
  const out: ReactNode[] = [];
  let buf: MarkdownInline[] = [];
  const flush = (k: string) => {
    if (buf.length) {
      out.push(<Text key={k}>{inlineTextNodes(buf, k)}</Text>);
      buf = [];
    }
  };
  nodes.forEach((n, i) => {
    const key = `${keyPrefix}-s${i}`;
    if (n.type === "music" || n.type === "playlist" || n.type === "channel" || n.type === "sticker") {
      flush(`${keyPrefix}-t${i}`);
      out.push(tokenNode(n, key));
    } else {
      buf.push(n);
    }
  });
  flush(`${keyPrefix}-tail`);
  return <View style={styles.inlineRow}>{out}</View>;
}

/** 块级渲染 */
function renderBlocks(blocks: MarkdownBlock[], keyPrefix: string): ReactNode[] {
  return blocks.map((b, i) => {
    const key = `${keyPrefix}-b${i}`;
    switch (b.type) {
      case "p":
        return <View key={key}>{renderParagraph(b.children, key)}</View>;
      case "blockquote":
        return <View style={styles.quote}>{renderBlocks(b.children, key)}</View>;
      case "list":
        return (
          <View key={key} style={styles.listWrap}>
            {b.items.map((item, j) => (
              <View key={`${key}-i${j}`} style={styles.listItem}>
                <Text style={styles.listBullet}>
                  {b.ordered ? `${j + 1}.` : "•"}
                </Text>
                <View style={styles.listItemBody}>
                  {renderParagraph(item, `${key}-i${j}`)}
                </View>
              </View>
            ))}
          </View>
        );
      case "hr":
        return <View key={key} style={styles.hr} />;
    }
  });
}

/** 消息文本 → Markdown 渲染树（打字机半成品安全：未闭合标记按字面输出） */
export function MessageMarkdown({ text }: { text: string }) {
  return <View>{renderBlocks(parseMarkdown(text), "md")}</View>;
}

const styles = StyleSheet.create({
  para: { color: colors.ink, fontSize: font.base, lineHeight: 22 },
  strong: { fontWeight: "700" },
  em: { fontStyle: "italic" },
  del: { textDecorationLine: "line-through" },
  quote: {
    borderLeftWidth: 3,
    borderLeftColor: colors.linePanel,
    paddingLeft: spacing.sm,
    marginVertical: 2,
  },
  listWrap: { gap: 2, marginVertical: 2 },
  listItem: { flexDirection: "row", gap: spacing.xs },
  listBullet: { color: colors.ink2, fontSize: font.base, lineHeight: 22 },
  listItemBody: { flex: 1 },
  hr: { height: 1, backgroundColor: colors.linePanel, marginVertical: spacing.sm },
  inlineRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 4 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    backgroundColor: colors.panel2,
    borderColor: colors.linePanel,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingLeft: 3,
    paddingRight: spacing.sm,
    paddingVertical: 3,
    maxWidth: 220,
  },
  chipCover: { width: 24, height: 24, borderRadius: 12 },
  chipName: { color: colors.ink, fontSize: font.sm, flexShrink: 1 },
  chipPlay: { color: colors.pink, fontSize: font.xs },
  chipFallback: { color: colors.ink2, fontSize: font.sm },
  plCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.panel2,
    borderColor: colors.linePanel,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.xs,
    width: "100%",
    marginTop: 2,
  },
  plCover: { width: 40, height: 40, borderRadius: radius.sm },
  plInfo: { flex: 1 },
  plName: { color: colors.ink, fontSize: font.sm, fontWeight: "600" },
  plMeta: { color: colors.ink3, fontSize: font.xs, marginTop: 1 },
  stickerInline: { width: 64, height: 64 },
});
