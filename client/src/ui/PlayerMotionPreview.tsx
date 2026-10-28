import { ComponentRef, useCallback, useEffect, useRef, useState } from "react";
import { BackHandler, Platform, ScrollView, StyleSheet, View } from "react-native";
import { Image } from "./Image";
import { GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import { usePlayback } from "../state/playback";
import { usePreferences } from "../state/preferences";
import { audio, cover, edition, photos } from "../data/catalog";
import { formatTime } from "../domain/edition";
import { Button, Copy, Header, IconButton } from "./common";
import { MotionPressable } from "./motion";
import Timeline from "./Timeline";
import PlaybackIcon from "./PlaybackIcon";

import { playerMiniHeight as miniHeight, usePlayerMotion } from "./usePlayerMotion";

export function PlayerMotionPreview() {
  const player = usePlayback();
  const { colors } = usePreferences();
  const [size, setSize] = useState({ width: 375, height: 640 });
  const [expanded, setExpanded] = useState(false);
  const targetRef = useRef(false);
  const expandButton = useRef<ComponentRef<typeof MotionPressable>>(null);
  const previousExpanded = useRef(false);
  const moveTo = useCallback((next: boolean) => {
    targetRef.current = next;
    setExpanded(next);
  }, []);
  const { position, limit, pan } = usePlayerMotion({ ...size, expanded, visible: true, navigationKey: "preview", onChange: moveTo });

  useEffect(() => {
    if (Platform.OS === "web" && previousExpanded.current !== expanded) {
      expandButton.current?.focus();
    }
    previousExpanded.current = expanded;
  }, [expanded]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!targetRef.current) return false;
      moveTo(false);
      return true;
    });
    if (Platform.OS !== "web") return () => subscription.remove();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && targetRef.current) { event.preventDefault(); moveTo(false); }
    };
    window.addEventListener("keydown", onKey);
    return () => { subscription.remove(); window.removeEventListener("keydown", onKey); };
  }, [moveTo]);

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: position.get() }] }));
  const compact = size.height < 480;
  const coverSize = compact ? 44 : Math.min(152, Math.max(80, size.height * 0.23));
  const titleTop = compact ? 43 : coverSize + 72;
  const coverStyle = useAnimatedStyle(() => {
    const p = Math.max(0, Math.min(1, 1 - position.get() / limit.get()));
    return { transform: [
      { translateX: compact ? 0 : (size.width / 2 - 38) * p },
      { translateY: compact ? 0 : (60 + coverSize / 2 - 66) * p },
      { scale: 1 + (coverSize / 44 - 1) * p },
    ] };
  });
  const titleStyle = useAnimatedStyle(() => {
    const p = Math.max(0, Math.min(1, 1 - position.get() / limit.get()));
    return { left: compact ? 76 : 76 - 52 * p, top: 43 + (titleTop - 43) * p, width: size.width - 144 + (compact ? 0 : 96 * p) };
  });
  const bodyStyle = useAnimatedStyle(() => {
    const p = Math.max(0, Math.min(1, 1 - position.get() / limit.get()));
    return { opacity: Math.max(0, (p - 0.3) / 0.7), transform: [{ translateY: 10 * (1 - p) }] };
  });

  return (
    <GestureHandlerRootView style={styles.root}>
      <View style={styles.root} testID="motion-preview" onLayout={(event) => {
        const { width, height } = event.nativeEvent.layout;
        setSize((current) => current.width === width && current.height === height ? current : { width, height });
      }}>
        <View style={styles.root} pointerEvents={expanded ? "none" : "auto"} aria-hidden={expanded} accessibilityElementsHidden={expanded} importantForAccessibility={expanded ? "no-hide-descendants" : "auto"}>
          <Header back title="플레이어 모션 시안" />
          <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: miniHeight + 32, gap: 20 }}>
            <Copy muted style={styles.eyebrow}>읽기와 듣기 사이</Copy>
            <Copy style={styles.articleTitle}>{player.issue.title}</Copy>
            <Copy>{player.issue.summary}</Copy>
            <Image source={photos[player.issue.id]} style={{ width: "100%", aspectRatio: 1.8, borderRadius: 12 }} />
            <Copy muted>아래 플레이어를 펼치거나, 손잡이를 위로 끌어 보세요. 움직이는 중에도 다시 잡을 수 있어요.</Copy>
            <Button label="시안에서 이 구간 듣기" disabled={!player.loaded} onPress={() => {
              void player.playIssue(player.issue.id);
              moveTo(true);
            }}>이 구간 듣기</Button>
            {player.issue.paragraphs.map((paragraph) => <Copy key={paragraph} style={{ lineHeight: 28 }}>{paragraph}</Copy>)}
          </ScrollView>
        </View>

        <Animated.View testID="preview-sheet" style={[styles.sheet, { height: size.height, backgroundColor: "#17363d" }, sheetStyle]}>
          <GestureDetector gesture={pan}>
            <Animated.View testID="preview-handle" style={styles.handle} accessibilityLabel="플레이어 드래그 손잡이" accessible={false}>
              <View style={styles.grip} />
              <Copy style={styles.handleHint}>{expanded ? "아래로 끌어 읽기로" : "위로 끌어 펼치기"}</Copy>
            </Animated.View>
          </GestureDetector>
          <MotionPressable ref={expandButton} accessibilityRole="button" accessibilityLabel={expanded ? "플레이어 접기" : "플레이어 펼치기"} accessibilityState={{ expanded }} onPress={() => moveTo(!targetRef.current)} style={styles.expand}>
            <Copy style={{ color: "#fff", fontSize: 22 }}>{expanded ? "⌄" : "⌃"}</Copy>
          </MotionPressable>

          <Animated.View pointerEvents="none" style={[styles.cover, coverStyle]}><Image source={cover} style={styles.coverImage} /></Animated.View>
          <Animated.View style={[styles.sheetTitle, titleStyle]} pointerEvents="none">
            <Copy numberOfLines={1} weight={500} style={{ color: "#fff", fontSize: 16 }} testID="preview-issue-title">{player.issue.short}</Copy>
            <Copy style={styles.lightMeta}>024회 · {formatTime(player.time)} / {formatTime(player.duration)}</Copy>
          </Animated.View>
          {!expanded && <MotionPressable accessibilityRole="button" accessibilityLabel="미니 플레이어 펼치기" onPress={() => moveTo(true)} style={{ position: "absolute", top: 36, left: 0, right: 64, height: 68 }} />}
          <MotionPressable accessibilityRole="button" accessibilityLabel={player.playing ? "시안 일시정지" : "시안 재생"} disabled={!player.loaded} onPress={player.toggle} style={styles.play} pressScale={0.92}>
            <PlaybackIcon playing={player.playing} color="#fff" />
          </MotionPressable>

          <Animated.View style={[styles.body, { top: titleTop + 56 }, bodyStyle]} pointerEvents={expanded ? "auto" : "none"} aria-hidden={!expanded} accessibilityElementsHidden={!expanded} importantForAccessibility={expanded ? "auto" : "no-hide-descendants"}>
            <ScrollView nestedScrollEnabled contentContainerStyle={{ flexGrow: 1 }}>
            <Timeline value={player.time} max={player.duration} onSeek={player.seek} />
            <View style={styles.transport}>
              <IconButton name="rewind" color="#fff" label="시안 10초 뒤로" onPress={() => void player.seek(player.time - 10)} />
              <Copy style={styles.lightMeta}>{player.buffering ? "오디오를 불러오고 있어요" : "같은 이야기를 듣고 있어요"}</Copy>
              <IconButton name="forward" color="#fff" label="시안 10초 앞으로" onPress={() => void player.seek(player.time + 10)} />
            </View>
            {player.error && <Copy accessibilityRole="alert" style={styles.lightMeta}>{player.error}</Copy>}
            <ScrollView nestedScrollEnabled testID="preview-transcript" key={player.issue.id} style={[styles.transcript, { height: Math.max(96, size.height - titleTop - 218) }]} contentContainerStyle={{ padding: 16, gap: 20 }} accessibilityLabel="시안 이슈 대본">
              <Copy weight={500} style={{ color: "#fff", lineHeight: 26 }}>{player.issue.summary}</Copy>
              {player.issue.paragraphs.map((paragraph) => <Copy key={paragraph} style={{ color: "#e2e8e9", lineHeight: 26 }}>{paragraph}</Copy>)}
              {edition.issues.map((issue, index) => <MotionPressable key={issue.id} accessibilityRole="button" accessibilityLabel={`시안 ${issue.short} 구간`} accessibilityState={{ selected: issue.id === player.issue.id }} disabled={!player.loaded} onPress={() => void player.playIssue(issue.id)} style={{ paddingVertical: 12, borderTopWidth: 1, borderColor: "#ffffff22" }}>
                <Copy style={{ color: "#fff", fontSize: 14 }}>{formatTime(audio.segments[index].start)} · {issue.short}</Copy>
              </MotionPressable>)}
            </ScrollView>
            <MotionPressable accessibilityRole="button" accessibilityLabel="시안에서 읽기로 돌아가기" onPress={() => moveTo(false)} style={[styles.return, { borderColor: colors.border }]}>
              <Copy style={{ color: "#fff", fontSize: 14 }}>읽기로 돌아가기</Copy>
            </MotionPressable>
            </ScrollView>
          </Animated.View>
        </Animated.View>
      </View>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: "hidden" },
  eyebrow: { fontSize: 12 },
  articleTitle: { fontFamily: "Editorial500", fontSize: 26, lineHeight: 36 },
  sheet: { position: "absolute", top: 0, left: 0, right: 0, borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: "hidden" },
  handle: { height: 36, marginHorizontal: 52, alignItems: "center", justifyContent: "center", gap: 1 },
  grip: { width: 32, height: 3, backgroundColor: "#ffffff77", borderRadius: 2 },
  handleHint: { color: "#c2d1d4", fontSize: 10, lineHeight: 16 },
  expand: { position: "absolute", top: 0, right: 4, width: 48, height: 40, alignItems: "center", justifyContent: "center" },
  cover: { position: "absolute", left: 16, top: 44, width: 44, height: 44 },
  coverImage: { width: "100%", height: "100%", borderRadius: 4 },
  sheetTitle: { position: "absolute" },
  lightMeta: { color: "#c2d1d4", fontSize: 12, lineHeight: 18 },
  play: { position: "absolute", top: 40, right: 12, width: 48, height: 48, alignItems: "center", justifyContent: "center" },
  body: { position: "absolute", left: 20, right: 20, bottom: 12 },
  transport: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  transcript: { flexGrow: 0, borderRadius: 16, backgroundColor: "#ffffff0d" },
  return: { minHeight: 44, marginTop: 10, borderWidth: 1, borderRadius: 24, alignItems: "center", justifyContent: "center" },
});
