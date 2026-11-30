import { AppModal as Modal } from "../ui/AppModal";
import { useEffect, useMemo, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import Head from "../ui/Head";
import { Image } from "../ui/Image";
import { PanResponder, ScrollView, StyleSheet, View } from "react-native";
import { ReduceMotion } from "react-native-reanimated";
import { findPodcastEpisode, playlistEpisodes, podcastShows } from "../data/podcasts";
import { movePlaylistItem, normalizePlaylist } from "../domain/podcast-playlist";
import { usePreferences } from "../state/preferences";
import { Copy, Icon, IconButton } from "../ui/common";
import { MotionChange, MotionListItem, MotionPressable, useMotionPolicy } from "../ui/motion";
import { PodcastIcon, usePodcastConnection } from "../ui/podcast";
import { ReadingSettings } from "../ui/ReadingSettings";
import { NavigationCap } from "../ui/NavigationCap";

const key = "briefly-podcast-playlist-v2";
const initialIds = playlistEpisodes.map(episode => episode.id);
const cover = podcastShows[0].cover;
function DragHandle({ title, onMove, onMenu }: { title: string; onMove: (offset: number) => void; onMenu: () => void }) {
  const responder = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dy) > 8,
    onPanResponderRelease: (_, gesture) => { const offset = Math.round(gesture.dy / 68); if (offset) onMove(offset); },
  }), [onMove]);
  return <View {...responder.panHandlers}><MotionPressable accessibilityRole="button" accessibilityLabel={`${title} 순서 변경`} accessibilityActions={[{ name: "increment", label: "아래로 이동" }, { name: "decrement", label: "위로 이동" }]} onAccessibilityAction={event => onMove(event.nativeEvent.actionName === "increment" ? 1 : -1)} onPress={onMenu} style={styles.iconButton}><PodcastIcon name="drag" /></MotionPressable></View>;
}
export default function Playlist() {
  const [ids, setIds] = useState<string[]>(initialIds);
  const [ready, setReady] = useState(false);
  const [selected, setSelected] = useState("shakespeare");
  const [menu, setMenu] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const connection = usePodcastConnection();
  const reduceMotion = useMotionPolicy();
  const prefs = usePreferences();
  const current = findPodcastEpisode(selected);
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(key).then(raw => { if (active && raw !== null) setIds(normalizePlaylist(JSON.parse(raw), initialIds)); }).catch(() => { if (active) setStorageError(true); }).finally(() => { if (active) setReady(true); });
    return () => { active = false; };
  }, []);
  useEffect(() => { if (ready) AsyncStorage.setItem(key, JSON.stringify(ids)).catch(() => setStorageError(true)); }, [ids, ready]);
  const move = (id: string, offset: number) => {
    if (!ready) return;
    setIds(previous => { let next = previous; for (let i = 0; i < Math.abs(offset); i++) next = movePlaylistItem(next, id, offset > 0 ? 1 : -1); return next; });
  };
  return <View style={{ flex: 1 }}><Head><title>재생목록 · Briefly</title></Head>
    <View style={{ flex: 1 }}>
      <View style={styles.header}><Copy weight={600} style={{ color: "#fff", fontSize: 16, lineHeight: 24 }}>재생목록</Copy></View>
      <View style={styles.currentWrap}><MotionPressable accessibilityLabel="선택한 에피소드 열기" onPress={() => router.push(`/podcast-player?id=${selected}`)} style={styles.current}>
        <Image source={cover} style={styles.cover} /><MotionChange changeKey={selected} style={{ flex: 1 }} testID="playlist-current-title"><Copy weight={600} numberOfLines={2} style={styles.title}>{current.title}</Copy></MotionChange>
      </MotionPressable></View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 16 }}>
        {ids.map(id => { const episode = findPodcastEpisode(id); return <MotionListItem key={id} testID={`playlist-row-${id}`} style={styles.item}>
          <MotionPressable accessibilityRole="button" accessibilityLabel={`${episode.title} 선택`} disabled={!ready} onPress={() => setSelected(id)} style={{ flex: 1, flexDirection: "row", gap: 8, alignItems: "center" }}><Image source={cover} style={styles.cover} /><Copy weight={600} numberOfLines={2} style={[styles.title, { flex: 1 }]}>{episode.title}</Copy></MotionPressable>
          <MotionPressable accessibilityRole="button" accessibilityLabel={`${episode.title} 목록에서 삭제`} disabled={!ready} onPress={() => setIds(previous => previous.filter(item => item !== id))} style={[styles.iconButton, { position: "absolute", right: 32 }]}><PodcastIcon name="close" size={24} /></MotionPressable>
          <View style={{ position: "absolute", right: -8 }}><DragHandle title={episode.title} onMove={offset => move(id, offset)} onMenu={() => setMenu(id)} /></View>
        </MotionListItem>; })}
        {!ids.length && <Copy style={{ color: "#fff", textAlign: "center", padding: 32 }}>재생목록이 비어 있어요.</Copy>}
        {storageError && <Copy accessibilityLiveRegion="polite" style={{ color: "#fff", fontSize: 12 }}>목록을 저장하지 못했어요.</Copy>}
      </ScrollView>
      <View style={styles.transport}>
        <View style={styles.progressBlock}><MotionPressable accessibilityRole="button" accessibilityLabel="재생 위치 조절" onPress={connection.showError} hitSlop={8} style={{ height: 12, justifyContent: "center" }}><View style={{ height: 4, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.3)" }} /><View style={{ position: "absolute", left: -6, width: 12, height: 12, borderRadius: 6, backgroundColor: "#fff" }} /></MotionPressable><View style={{ flexDirection: "row", justifyContent: "space-between" }}><Copy weight={600} style={styles.time}>00:00</Copy><Copy weight={600} style={styles.time}>10:25</Copy></View></View>
        <View style={styles.controls}>
          <MotionPressable accessibilityRole="button" accessibilityLabel="한 곡 반복" onPress={connection.showError} style={styles.control}><PodcastIcon name="repeat" size={28} /></MotionPressable>
          <MotionPressable accessibilityRole="button" accessibilityLabel="10초 뒤로" onPress={connection.showError} style={styles.control}><PodcastIcon name="rewind" size={36} /></MotionPressable>
          <MotionPressable accessibilityRole="button" accessibilityLabel="목록 재생" onPress={connection.showError} style={{ width: 64, height: 64 }}><PodcastIcon name="play" size={64} /></MotionPressable>
          <MotionPressable accessibilityRole="button" accessibilityLabel="10초 앞으로" onPress={connection.showError} style={styles.control}><PodcastIcon name="forward" size={36} /></MotionPressable>
          <MotionPressable accessibilityRole="button" accessibilityLabel="재생목록 관리" onPress={() => setMenu("restore")} style={styles.control}><PodcastIcon name="library" size={28} /></MotionPressable>
        </View>
      </View>
    </View>
    <View style={styles.toolbar}><NavigationCap />
      <IconButton name="back" color="#fff" label="팟캐스트로 돌아가기" onPress={() => router.canGoBack() ? router.back() : router.replace("/podcasts")} />
      <View style={{ flex: 1 }} />
      <MotionPressable accessibilityRole="button" accessibilityLabel="팟캐스트 댓글" onPress={() => router.push(`/comments?issue=podcast-${selected}`)} style={styles.comment}><PodcastIcon name="comment" size={20} /><Copy style={{ color: "#fff", fontSize: 14, lineHeight: 20 }}>125</Copy></MotionPressable>
      <IconButton name="listen" color="#fff" label="전체 팟캐스트 플레이어" onPress={() => router.push(`/podcast-player?id=${selected}`)} />
      <MotionPressable accessibilityRole="button" accessibilityLabel="읽기 설정" onPress={() => setReading(true)} style={styles.control}><Copy style={{ color: "#fff", fontSize: 20 }}>Aa</Copy></MotionPressable>
      <MotionPressable accessibilityRole="button" accessibilityLabel="에피소드 저장" accessibilityState={{ selected: prefs.saved.includes(`podcast:${selected}`) }} onPress={() => prefs.toggleSaved(`podcast:${selected}`)} style={styles.control}><MotionChange changeKey={prefs.saved.includes(`podcast:${selected}`)} distance={0}><Icon name="bookmark" color={prefs.saved.includes(`podcast:${selected}`) ? "#b9d5a4" : "#fff"} /></MotionChange></MotionPressable>
    </View>
    <Modal visible={menu !== null} transparent animationType={reduceMotion === ReduceMotion.Always ? "none" : "fade"} onRequestClose={() => setMenu(null)}><View style={styles.scrim}><View style={styles.menu}>
      <Copy weight={600} style={{ color: "#fff", marginBottom: 12 }}>{menu === "restore" ? "재생목록 관리" : "순서 변경"}</Copy>
      {menu === "restore" ? <MotionPressable accessibilityRole="button" accessibilityLabel="에피소드 모두 담기" disabled={!ready} onPress={() => { setIds(initialIds); setMenu(null); }} style={styles.menuButton}><Copy style={{ color: "#fff" }}>에피소드 모두 담기</Copy></MotionPressable> : <>{([-1, 1] as const).map(direction => <MotionPressable key={direction} accessibilityRole="button" accessibilityLabel={direction === -1 ? "위로 이동" : "아래로 이동"} disabled={!ready || ids.indexOf(menu ?? "") === (direction === -1 ? 0 : ids.length - 1)} onPress={() => { move(menu!, direction); setMenu(null); }} style={styles.menuButton}><Copy style={{ color: "#fff" }}>{direction === -1 ? "위로 이동" : "아래로 이동"}</Copy></MotionPressable>)}</>}
      <MotionPressable accessibilityRole="button" onPress={() => setMenu(null)} style={styles.menuButton}><Copy style={{ color: "#fff" }}>닫기</Copy></MotionPressable>
    </View></View></Modal>
    <ReadingSettings open={reading} onClose={() => setReading(false)} />{connection.dialog}
  </View>;
}
const styles = StyleSheet.create({
  header: { height: 52, alignItems: "center", justifyContent: "center" },
  currentWrap: { height: 84, paddingLeft: 16, paddingRight: 24, paddingVertical: 8 },
  current: { height: 68, borderRadius: 16, borderWidth: 1.5, borderColor: "#ffffff33", backgroundColor: "#ffffff1a", padding: 10.5, flexDirection: "row", alignItems: "flex-start", gap: 8 },
  cover: { width: 44, height: 44, borderRadius: 4 },
  title: { color: "#fff", fontSize: 14, lineHeight: 20 },
  item: { height: 68, paddingRight: 72, flexDirection: "row", alignItems: "center", borderBottomWidth: 1, borderBottomColor: "#ffffff1a" },
  iconButton: { width: 40, height: 44, alignItems: "center", justifyContent: "center" },
  transport: { height: 133 },
  progressBlock: { height: 49, paddingHorizontal: 20, paddingVertical: 8, gap: 5 },
  time: { color: "#fff", fontSize: 12, lineHeight: 16 },
  controls: { height: 84, paddingTop: 4, paddingBottom: 16, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  control: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  toolbar: { height: 56, backgroundColor: "#000", flexDirection: "row", alignItems: "center", paddingHorizontal: 6, gap: 2 },
  comment: { height: 36, borderRadius: 24, backgroundColor: "#333", flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12 },
  scrim: { flex: 1, backgroundColor: "#0009", alignItems: "center", justifyContent: "center", padding: 24 },
  menu: { width: "100%", maxWidth: 360, padding: 24, borderRadius: 20, backgroundColor: "#262626" },
  menuButton: { minHeight: 44, justifyContent: "center" },
});


