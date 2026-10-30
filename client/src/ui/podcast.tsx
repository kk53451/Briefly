import { AppModal as Modal } from "./AppModal";
import { PropsWithChildren, useState } from "react";
import { Link, router } from "expo-router";
import { Image } from "./Image";
import { Platform, StyleSheet, View, ViewStyle } from "react-native";
import { SvgXml } from "react-native-svg";
import { SafeAreaView } from "react-native-safe-area-context";
import { ReduceMotion } from "react-native-reanimated";
import { PodcastEpisode, PodcastShow, podcastEpisodeCatalog } from "../data/podcasts";
import { usePreferences } from "../state/preferences";
import { Copy, IconButton } from "./common";
import { MotionPressable, useMotionPolicy } from "./motion";
import icons from "../../assets/design/podcasts/icons.json";

export function PodcastIcon({ name, size = 24, color = "#fff" }: { name: keyof typeof icons; size?: number; color?: string }) {
  return <SvgXml xml={icons[name]} width={size} height={size} color={color} />;
}
export function usePodcastConnection() {
  const [message, setMessage] = useState("");
  const reduceMotion = useMotionPolicy();
  const showError = () => setMessage("이 에피소드에 연결된 음원이 없습니다. 재생할 수 없어요.");
  const dialog = <Modal visible={!!message} transparent animationType={reduceMotion === ReduceMotion.Always ? "none" : "fade"} onRequestClose={() => setMessage("")}>
    <View style={styles.scrim}><View style={styles.dialog} accessibilityViewIsModal>
      <Copy weight={600} style={{ color: "#fff" }}>음원 연결을 확인해 주세요</Copy>
      <Copy style={{ color: "#ccc", fontSize: 14, lineHeight: 20, marginTop: 12 }}>{message}</Copy>
      <MotionPressable accessibilityRole="button" onPress={() => setMessage("")} style={styles.dialogButton}><Copy style={{ color: "#fff" }}>확인</Copy></MotionPressable>
    </View></View>
  </Modal>;
  return { showError, dialog };
}
// Header geometry excludes the reference's 44px iOS status bar.
export function PodcastHeader({ title, earth = false }: { title: string; earth?: boolean }) {
  return <View style={styles.header}>
    <IconButton name="back" label="이전 화면" onPress={() => router.canGoBack() ? router.back() : router.replace("/podcasts")} />
    <View style={styles.headerTitle}>{earth && <Image source={require("../../assets/design/podcasts/earth.png")} style={{ width: 16, height: 16 }} />}<Copy weight={600} numberOfLines={1} style={{ fontSize: 16, lineHeight: 24 }}>{title}</Copy></View>
    <View style={{ width: 44 }} />
  </View>;
}
export function PodcastBackdrop({ show, source, children, style }: PropsWithChildren<{ show?: PodcastShow; source?: number; style?: ViewStyle }>) {
  return <View style={[{ overflow: "hidden" }, style]}>
    <Image source={source ?? show?.cover} blurRadius={50} contentFit="cover" style={StyleSheet.absoluteFill} />
    <View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(0,0,0,0.2)" }]} />
    {children}
  </View>;
}
export function PodcastSection({ children, onPress, label }: PropsWithChildren<{ onPress?: () => void; label?: string }>) {
  const { colors } = usePreferences();
  const content = <><Copy weight={600} style={{ flex: 1, color: colors.secondary, fontSize: 14, lineHeight: 20 }}>{children}</Copy>{onPress && <View style={{ width: 24, alignItems: "center" }}><PodcastIcon name="chevron" /></View>}</>;
  return onPress ? <MotionPressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={8} style={styles.section}>{content}</MotionPressable> : <View style={styles.section}>{content}</View>;
}
export function EpisodeRow({ episode, featured = false }: { episode: PodcastEpisode; featured?: boolean }) {
  const { colors } = usePreferences();
  const connection = usePodcastConnection();
  const foreground = featured ? "#fff" : colors.text;
  const content = <View testID={`episode-${episode.id}`} style={[styles.episode, { height: featured ? 204 : 212, paddingTop: featured ? 12 : 16, paddingBottom: featured ? 12 : 16, borderBottomColor: "rgba(255,255,255,0.1)" }]}>
    <View style={styles.publisher}><View style={{ flexDirection: "row", gap: 8, alignItems: "center", flex: 1 }}><Image source={require("../../assets/design/podcasts/wall-street-journal.png")} style={{ width: 20, height: 20, borderRadius: 10 }} /><Copy numberOfLines={1} style={{ color: foreground, fontSize: 12, lineHeight: 16 }}>{episode.publisher}</Copy></View><Copy style={{ color: foreground, fontSize: 12, lineHeight: 16 }}>{episode.date}</Copy></View>
    <Link href={`/podcast-player?id=${episode.id}`} asChild><MotionPressable accessibilityLabel={episode.title} style={styles.episodeBody}>
      <View style={{ flex: 1 }}><Copy weight={600} numberOfLines={2} style={{ color: foreground, fontSize: 16, lineHeight: 24 }}>{episode.title}</Copy><Copy numberOfLines={3} style={{ color: featured ? "rgba(255,255,255,0.5)" : colors.secondary, fontSize: 14, lineHeight: 20, marginTop: 4, height: 60 }}>{episode.summary}</Copy></View>
      <Image source={episode.cover} style={{ width: 72, height: 72, borderRadius: 8 }} />
    </MotionPressable></Link>
    <View style={styles.actions}><MotionPressable accessibilityRole="button" accessibilityLabel={`${episode.title} 재생`} onPress={connection.showError} hitSlop={8} style={styles.listen}><PodcastIcon name="play" size={16} color={foreground} /><Copy weight={500} style={{ color: foreground, fontSize: 12, lineHeight: 16 }}>21분</Copy></MotionPressable><MotionPressable accessibilityRole="button" accessibilityLabel={`${episode.title} 댓글 ${episode.comments}개`} onPress={() => router.push(`/comments?issue=podcast-${episode.id}`)} hitSlop={8} style={{ flexDirection: "row", alignItems: "center", gap: 8, height: 28 }}><PodcastIcon name="comment" size={20} color={foreground} /><Copy weight={500} style={{ color: foreground, fontSize: 12, lineHeight: 16 }}>댓글 ({episode.comments})</Copy></MotionPressable></View>
    {connection.dialog}
  </View>;
  return featured ? <PodcastBackdrop source={episode.cover} style={{ borderRadius: 16, marginHorizontal: 16 }}>{content}</PodcastBackdrop> : content;
}
export function PodcastMiniPlayer() {
  const episode = podcastEpisodeCatalog[2];
  const connection = usePodcastConnection();
  return <PodcastBackdrop source={episode.cover} style={{ borderTopLeftRadius: 24, borderTopRightRadius: 24 }}>
    <SvgXml xml={'<svg xmlns="http://www.w3.org/2000/svg" width="266" height="94" viewBox="0 0 266 94" preserveAspectRatio="none"><defs><linearGradient id="mini-progress" x1="0" y1="0" x2="1" y2="0"><stop stop-color="white" stop-opacity="0"/><stop offset="1" stop-color="white" stop-opacity=".4"/></linearGradient></defs><rect width="266" height="94" fill="url(#mini-progress)"/></svg>'} width="71%" height="100%" style={{ position: "absolute", top: 0, left: 0 }} pointerEvents="none" />
    <SafeAreaView edges={Platform.OS === "web" ? [] : ["bottom"]} style={Platform.OS === "web" ? { paddingBottom: 34 } : undefined}>
    <View style={{ height: 60, flexDirection: "row", paddingHorizontal: 12, paddingTop: 12, paddingBottom: 4, alignItems: "center", gap: 8 }}>
      <Link href="/podcast-player?id=shakespeare" asChild><MotionPressable accessibilityLabel="팟캐스트 플레이어 열기" style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 8 }}><Image source={episode.cover} style={{ width: 44, height: 44, borderRadius: 4 }} /><Copy weight={600} numberOfLines={2} style={{ flex: 1, fontSize: 14, lineHeight: 20, color: "#fff" }}>{episode.title}</Copy></MotionPressable></Link>
      <MotionPressable accessibilityRole="button" accessibilityLabel="팟캐스트 10초 뒤로" onPress={connection.showError} style={styles.miniControl}><PodcastIcon name="rewind" size={24} /></MotionPressable>
      <MotionPressable accessibilityRole="button" accessibilityLabel="팟캐스트 재생" onPress={connection.showError} style={[styles.miniControl, { width: 40, marginLeft: 4 }]}><PodcastIcon name="play" size={40} /></MotionPressable>
    </View></SafeAreaView>{connection.dialog}
  </PodcastBackdrop>;
}
const styles = StyleSheet.create({
  header: { height: 60, paddingBottom: 8, paddingHorizontal: 6, flexDirection: "row", alignItems: "center" },
  headerTitle: { flex: 1, flexDirection: "row", gap: 8, justifyContent: "center", alignItems: "center" },
  section: { height: 28, paddingVertical: 4, paddingHorizontal: 16, flexDirection: "row", alignItems: "center" },
  episode: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 16, borderBottomWidth: 1 },
  publisher: { height: 20, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  episodeBody: { marginTop: 8, flexDirection: "row", alignItems: "flex-start", gap: 16, height: 112 },
  actions: { marginTop: 12, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  listen: { borderWidth: 1, borderColor: "rgba(255,255,255,0.2)", borderRadius: 16, paddingLeft: 8, paddingRight: 12, height: 28, flexDirection: "row", gap: 2, alignItems: "center" },
  miniControl: { width: 24, height: 44, justifyContent: "center", alignItems: "center" },
  scrim: { flex: 1, backgroundColor: "#0009", alignItems: "center", justifyContent: "center", padding: 24 },
  dialog: { width: "100%", maxWidth: 360, padding: 24, borderRadius: 20, backgroundColor: "#262626" },
  dialogButton: { minHeight: 44, alignSelf: "flex-end", justifyContent: "center", paddingHorizontal: 16, marginTop: 16 },
});


