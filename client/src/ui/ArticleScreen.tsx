import { useRef, useState, type ComponentRef } from "react";
import { Alert, ScrollView, StyleSheet, View } from "react-native";
import { Image, type ImageProps } from "./Image";
import { router } from "expo-router";
import { Copy, Icon } from "./common";
import { MotionChange, MotionPressable } from "./motion";
import { NavigationCap } from "./NavigationCap";
import { ReadingSettings } from "./ReadingSettings";
import { usePreferences } from "../state/preferences";

type ArticleAudioRoute = "/article-player" | "/podcast-player" | `/podcast-player?id=${string}`;
export type DesignArticle = { id?: string; title: string; publisher: string; date: string; image: ImageProps["source"]; logo?: ImageProps["source"]; paragraphs: string[]; caption?: string; audioHref?: ArticleAudioRoute | null };

// Geometry: 8201:25514, 8201:25665. The OS status bar belongs to the shell.
export function ArticleToolbar({ onReading, audioHref = null, issue = "chatgpt" }: { onReading: () => void; audioHref?: ArticleAudioRoute | null; issue?: string }) {
  const prefs = usePreferences();
  const saved = prefs.saved.includes(issue);
  return <View style={styles.toolbar}>
    <NavigationCap />
    <MotionPressable accessibilityRole="button" accessibilityLabel="이전 화면" onPress={() => router.canGoBack() ? router.back() : router.replace("/")} hitSlop={10}><Icon name="back" color="#fff" /></MotionPressable>
    <View style={styles.tools}>
      <MotionPressable accessibilityRole="button" accessibilityLabel="댓글 125개" onPress={() => router.push(`/comments?issue=${issue}`)} style={styles.comments}><Image source={require("../../assets/figma-article/comments.svg")} style={{ width: 20, height: 20 }} /><Copy style={{ fontSize: 14, lineHeight: 20, color: "#fff" }}>125</Copy></MotionPressable>
      <MotionPressable accessibilityRole="button" accessibilityLabel="기사 듣기" onPress={() => audioHref ? router.push(audioHref) : Alert.alert("오디오 없음", "이 기사의 오디오가 아직 연결되어 있지 않습니다.")} hitSlop={10}><Icon name="listen" color="#fff" /></MotionPressable>
      <MotionPressable accessibilityRole="button" accessibilityLabel="읽기 설정 열기" onPress={onReading} hitSlop={10}><Copy style={{ fontFamily: "Editorial500", fontSize: 20, lineHeight: 25, color: "#fff" }}>Aa</Copy></MotionPressable>
      <MotionPressable accessibilityRole="button" accessibilityLabel={saved ? "기사 저장 해제" : "기사 저장"} accessibilityState={{ selected: saved }} aria-pressed={saved} onPress={() => prefs.toggleSaved(issue)} hitSlop={10}><MotionChange changeKey={saved} distance={0}><Icon name="bookmark" color={saved ? "#597EF7" : "#fff"} /></MotionChange></MotionPressable>
    </View>
  </View>;
}

export function ArticleScreen({ article, related = [], scrollToRelated = false }: { article: DesignArticle; related?: (DesignArticle & { href: string | null })[]; scrollToRelated?: boolean }) {
  const prefs = usePreferences();
  const [reading, setReading] = useState(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const positioned = useRef(false);
  const body = { fontSize: prefs.fontSize, lineHeight: prefs.fontSize * prefs.lineSpacing, color: prefs.colors.text, fontFamily: prefs.serif ? "Editorial500" : prefs.bold ? "Pretendard600" : "Pretendard400", fontWeight: prefs.serif && prefs.bold ? "700" as const : "400" as const, textAlign: prefs.align };
  return <View style={{ flex: 1, backgroundColor: prefs.colors.canvas }}>
    <ScrollView ref={scroll} testID="design-article-scroll" onContentSizeChange={() => { if (scrollToRelated && !positioned.current) { positioned.current = true; scroll.current?.scrollToEnd({ animated: false }); } }}>
      <View style={styles.articleHeader}>{article.logo && <Image source={article.logo} style={{ width: 20, height: 20, borderRadius: 10 }} />}<Copy weight={600} style={{ fontSize: 16 }}>{article.publisher}</Copy></View>
      <View style={styles.titleBlock}><Copy muted style={{ fontSize: 14, lineHeight: 20 }}>{article.date}</Copy><Copy accessibilityRole="header" style={[styles.title, { fontSize: prefs.defaultTitleSize ? 24 : prefs.titleSize, lineHeight: prefs.defaultTitleSize ? 32 : prefs.titleSize * prefs.titleLineSpacing }]}>{prefs.uppercase ? article.title.toUpperCase() : article.title}</Copy></View>
      <View style={styles.lead}><Copy style={body}>{article.paragraphs[0]}</Copy></View>
      <Image source={article.image} contentFit="cover" style={{ width: "100%", height: 217 }} />
      {article.caption && <View style={styles.caption}><Copy style={{ fontSize: 12, lineHeight: 16, color: "#ffffff80" }}>{article.caption}</Copy></View>}
      {article.paragraphs.slice(1).map((text, i) => <View key={i} style={[styles.paragraph, scrollToRelated && i === 0 && { minHeight: 216 }]}><Copy style={body}>{text}</Copy></View>)}
      {!!related.length && <View style={styles.related}><View style={{ backgroundColor: prefs.colors.surface, borderRadius: 16, overflow: "hidden" }}>{related.map((item, i) => <MotionPressable key={item.title} accessibilityRole="link" onPress={() => item.href ? router.push(item.href as "/article") : Alert.alert("기사 없음", "이 기사의 본문은 아직 제공되지 않습니다.")} style={[styles.relatedRow, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: prefs.colors.border }]}><View style={{ flex: 1 }}><Copy weight={600} numberOfLines={3} style={{ fontSize: 16, lineHeight: 24 }}>{item.title}</Copy></View><Image source={item.image} style={{ width: 72, height: 72, borderRadius: 4 }} /></MotionPressable>)}</View></View>}
    </ScrollView>
    <ArticleToolbar onReading={() => setReading(true)} issue={article.id} audioHref={article.audioHref} />
    <ReadingSettings open={reading} onClose={() => setReading(false)} />
  </View>;
}

const styles = StyleSheet.create({
  articleHeader: { height: 60, paddingBottom: 8, flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 8 },
  titleBlock: { paddingHorizontal: 24, paddingVertical: 16, gap: 8, alignItems: "center" },
  title: { width: "100%", minHeight: 96, fontFamily: "Editorial500", fontSize: 24, lineHeight: 32, textAlign: "center" },
  lead: { paddingLeft: 24, paddingRight: 40, paddingVertical: 12, minHeight: 120 },
  paragraph: { paddingLeft: 24, paddingRight: 40, paddingVertical: 12 },
  caption: { paddingLeft: 24, paddingRight: 40, paddingVertical: 8, minHeight: 64 },
  related: { padding: 16 }, relatedRow: { flexDirection: "row", padding: 12, height: 96, gap: 16 },
  toolbar: { height: 56, backgroundColor: "#000", paddingTop: 12, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  tools: { flexDirection: "row", alignItems: "center", gap: 20 },
  comments: { height: 36, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 34, backgroundColor: "#ffffff1a", flexDirection: "row", alignItems: "center", gap: 8 },
});
