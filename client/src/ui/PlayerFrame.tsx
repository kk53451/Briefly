import { ComponentRef, PropsWithChildren, useCallback, useEffect, useRef, useState } from "react";
import { BackHandler, Platform, ScrollView, StyleSheet, View } from "react-native";
import { Link, router } from "expo-router";
import { Image } from "./Image";
import { GestureDetector } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useDerivedValue } from "react-native-reanimated";
import { usePlaybackClock, usePlaybackSession } from "../state/playback";
import { usePreferences } from "../state/preferences";
import { audio, cover, edition } from "../data/catalog";
import { formatTime } from "../domain/edition";
import { Copy, IconButton } from "./common";
import { MotionPressable, MotionProgress } from "./motion";
import { playerMiniHeight, usePlayerMotion } from "./usePlayerMotion";
import CoverBackdrop from "./CoverBackdrop";
import Timeline from "./Timeline";
import PlaybackIcon from "./PlaybackIcon";

// Keep the 250 ms clock subscription at the controls that display it. The
// sheet's gestures, cover and transcript do not need to render on every tick.
function PlayerTime() {
  const { time } = usePlaybackClock();
  return <Animated.Text testID="player-time">{formatTime(time)}</Animated.Text>;
}

function PlayerMiniProgress({ color }: { color: string }) {
  const { time, duration } = usePlaybackClock();
  return <MotionProgress value={time} max={duration} color={color} />;
}

function PlayerPositionControls() {
  const { time, duration } = usePlaybackClock();
  const player = usePlaybackSession();
  return <>
    <Timeline value={time} max={duration} onSeek={player.seek} />
    <View style={styles.transport}>
      <IconButton name="rewind" color="#fff" label="10초 뒤로" onPress={() => void player.seek(time - 10)} />
      <Copy style={styles.lightMeta}>{!player.loaded || player.buffering ? "오디오를 불러오고 있어요" : `이슈 ${edition.issues.indexOf(player.issue) + 1} / ${edition.issues.length}`}</Copy>
      <IconButton name="forward" color="#fff" label="10초 앞으로" onPress={() => void player.seek(time + 10)} />
    </View>
  </>;
}

export function PlayerFrame({ children, expanded, disabled, navigationKey, onCollapse }: PropsWithChildren<{
  expanded: boolean; disabled: boolean; navigationKey: string; onCollapse: () => void;
}>) {
  const player = usePlaybackSession();
  const { colors } = usePreferences();
  const [presented, setPresented] = useState(expanded);
  if (expanded && !presented) setPresented(true);
  const [size, setSize] = useState({ width: 375, height: 640 });
  const visible = !disabled && (expanded || player.started || presented);
  const toggleRef = useRef<ComponentRef<typeof MotionPressable>>(null);
  const previousExpanded = useRef(expanded);
  const change = useCallback((next: boolean) => {
    if (next === expanded) return;
    if (next) router.navigate("/player");
    else onCollapse();
  }, [expanded, onCollapse]);
  const { position, limit, pan } = usePlayerMotion({ ...size, expanded, visible, navigationKey, onChange: change });
  const rasterized = Platform.OS === "android" && visible;

  useEffect(() => {
    if (Platform.OS === "web" && previousExpanded.current !== expanded) toggleRef.current?.focus();
    previousExpanded.current = expanded;
  }, [expanded]);
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!expanded) return false;
      onCollapse(); return true;
    });
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && expanded) { event.preventDefault(); onCollapse(); }
    };
    if (Platform.OS === "web") window.addEventListener("keydown", escape);
    return () => { sub.remove(); if (Platform.OS === "web") window.removeEventListener("keydown", escape); };
  }, [expanded, onCollapse]);

  const compact = size.height < 480;
  const coverSize = compact ? 44 : Math.min(152, Math.max(80, size.height * 0.23));
  const titleTop = compact ? 43 : coverSize + 72;
  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: position.get() }] }));
  // Keep the full cover opaque; only the small mini surface needs a crossfade.
  // Fading a full-screen blurred image adds a large offscreen alpha layer.
  const miniSurfaceStyle = useAnimatedStyle(() => {
    const p = Math.max(0, Math.min(1, 1 - position.get() / limit.get()));
    // Clear the mini surface before the cover grows beyond it. A long crossfade
    // leaves a hard horizontal band across the artwork during a held drag.
    return { opacity: Math.max(0, 1 - p / 0.04) };
  });
  const miniProgressStyle = useAnimatedStyle(() => {
    const p = Math.max(0, Math.min(1, 1 - position.get() / limit.get()));
    // The mini timeline must disappear before the growing cover crosses it.
    return { opacity: Math.max(0, 1 - p / 0.04) };
  });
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
    return {
      transform: [{ translateX: compact ? 0 : -52 * p }, { translateY: (titleTop - 43) * p }],
      // A shared label crosses the cover's path. Fade through that crossing,
      // then reveal below the cover; never draw text over the artwork.
      opacity: compact ? 1 : p < 0.04 ? 1 - p / 0.04 : Math.max(0, (p - 0.8) / 0.2),
    };
  });
  // Text color is outside Android's synchronous prop path. Publishing it every
  // frame forces a Fabric commit even when all movement uses transforms. Switch
  // once while the shared title is invisible, and retain continuous motion.
  const textColor = useDerivedValue(() => position.get() < limit.get() * 0.96 ? "#fff" : colors.text);
  const textStyle = useAnimatedStyle(() => ({ color: textColor.get() }));
  const bodyStyle = useAnimatedStyle(() => {
    const p = Math.max(0, Math.min(1, 1 - position.get() / limit.get()));
    return { opacity: Math.max(0, (p - 0.3) / 0.7), transform: [{ translateY: 10 * (1 - p) }] };
  });

  return <View testID="player-frame" style={styles.root} onLayout={(event) => {
    const { width, height } = event.nativeEvent.layout;
    setSize((old) => old.width === width && old.height === height ? old : { width, height });
  }}>
    <View testID="player-background" style={[styles.root, { marginBottom: visible ? playerMiniHeight : 0 }]}
      pointerEvents={expanded ? "none" : "auto"} aria-hidden={expanded}
      accessibilityElementsHidden={expanded} importantForAccessibility={expanded ? "no-hide-descendants" : "auto"}>
      {children}
    </View>
    <Animated.View testID="player-sheet" style={[styles.sheet, { height: size.height, opacity: visible ? 1 : 0 }, sheetStyle]}
      pointerEvents={visible ? "auto" : "none"} aria-hidden={!visible}
      accessibilityElementsHidden={!visible} importantForAccessibility={visible ? "auto" : "no-hide-descendants"}>
      <View pointerEvents="none" renderToHardwareTextureAndroid={rasterized} style={StyleSheet.absoluteFill}><CoverBackdrop /></View>
      <Animated.View pointerEvents="none" style={[styles.miniSurface, { backgroundColor: colors.surface }, miniSurfaceStyle]} />
      <GestureDetector gesture={pan}>
        <Animated.View testID="player-handle" style={styles.handle} accessible={false}>
          <View style={styles.grip} />
          <Animated.Text style={[styles.hint, textStyle]}>{expanded ? "아래로 끌어 접기" : "위로 끌어 펼치기"}</Animated.Text>
        </Animated.View>
      </GestureDetector>
      <MotionPressable ref={toggleRef} accessibilityRole="button" accessibilityLabel={expanded ? "플레이어 접기" : "플레이어 펼치기"}
        accessibilityState={{ expanded }} onPress={() => change(!expanded)} style={styles.expand}>
        <Animated.Text style={[{ fontSize: 22 }, textStyle]}>{expanded ? "⌄" : "⌃"}</Animated.Text>
      </MotionPressable>
      <Animated.View testID="player-cover" pointerEvents="none" style={[styles.cover, coverStyle]}><Image source={cover} style={styles.coverImage} /></Animated.View>
      <Animated.View testID="player-title" style={[styles.title, { left: 76, top: 43, width: size.width - (expanded && !compact ? 48 : 144) }, titleStyle]} pointerEvents="none">
        <Animated.Text numberOfLines={1} testID="player-issue-title" style={[styles.titleText, textStyle]}>{player.issue.short}</Animated.Text>
        <Animated.Text style={[styles.meta, textStyle]}>024회 · <PlayerTime /> / {formatTime(player.duration)}</Animated.Text>
      </Animated.View>
      {!expanded && visible && <Link href="/player" asChild>
        <MotionPressable testID="mini-player" accessibilityLabel="전체 플레이어 열기" style={styles.miniLink} />
      </Link>}
      <Animated.View testID="player-mini-progress" pointerEvents="none" style={[{ position: "absolute", top: playerMiniHeight - 2, left: 0, right: 0 }, miniProgressStyle]}>
        <PlayerMiniProgress color={colors.text} />
      </Animated.View>
      <MotionPressable accessibilityRole="button" accessibilityLabel={expanded ? (player.playing ? "일시정지" : "재생") : (player.playing ? "미니 플레이어 일시정지" : "미니 플레이어 재생")}
        disabled={!player.loaded} onPress={player.toggle} style={styles.play} pressScale={0.92}>
        <PlaybackIcon playing={player.playing} color="#17363d" />
      </MotionPressable>
      <Animated.View renderToHardwareTextureAndroid={rasterized} style={[styles.body, { top: titleTop + 56 }, bodyStyle]} pointerEvents={expanded ? "auto" : "none"}
        aria-hidden={!expanded} accessibilityElementsHidden={!expanded} importantForAccessibility={expanded ? "auto" : "no-hide-descendants"}>
        <ScrollView nestedScrollEnabled contentContainerStyle={{ flexGrow: 1 }}>
          <PlayerPositionControls />
          {player.error && <Copy accessibilityRole="alert" style={styles.lightMeta}>{player.error}</Copy>}
          <ScrollView nestedScrollEnabled key={player.issue.id} testID="player-transcript" accessibilityLabel="이슈 대본"
            style={[styles.transcript, { height: Math.max(96, size.height - titleTop - 218) }]} contentContainerStyle={{ padding: 16, gap: 20 }}>
            <Copy weight={500} style={styles.paragraph}>{player.issue.summary}</Copy>
            {player.issue.paragraphs.map((paragraph) => <Copy key={paragraph} style={styles.paragraph}>{paragraph}</Copy>)}
            {edition.issues.map((issue, index) => <MotionPressable key={issue.id} accessibilityRole="button"
              accessibilityLabel={`${issue.short} 구간 재생`} accessibilityState={{ selected: issue.id === player.issue.id }} disabled={!player.loaded}
              onPress={() => void player.playIssue(issue.id)} style={[styles.chapter, issue.id === player.issue.id && { backgroundColor: "#ffffff1a" }]}>
              <Copy style={{ color: "#fff", fontSize: 14 }}>{formatTime(audio.segments[index].start)} · {issue.short}</Copy>
            </MotionPressable>)}
            <Copy style={styles.lightMeta}>{edition.audioNotice}</Copy>
          </ScrollView>
          <Link href={`/issues/${player.issue.id}`} dismissTo asChild>
            <MotionPressable style={styles.read}><Copy style={{ color: "#fff", fontSize: 14 }}>같은 이슈 읽기</Copy></MotionPressable>
          </Link>
        </ScrollView>
      </Animated.View>
    </Animated.View>
  </View>;
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: "hidden" },
  sheet: { position: "absolute", top: 0, left: 0, right: 0, borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: "hidden" },
  miniSurface: { position: "absolute", top: 0, left: 0, right: 0, height: playerMiniHeight },
  handle: { height: 36, marginHorizontal: 52, alignItems: "center", justifyContent: "center", gap: 1 },
  grip: { width: 32, height: 3, backgroundColor: "#888", borderRadius: 2 },
  hint: { fontFamily: "Pretendard400", fontSize: 10, lineHeight: 16, opacity: 0.75 },
  expand: { position: "absolute", top: 0, right: 4, width: 48, height: 44, alignItems: "center", justifyContent: "center" },
  cover: { position: "absolute", left: 16, top: 44, width: 44, height: 44 },
  coverImage: { width: "100%", height: "100%", borderRadius: 4 },
  title: { position: "absolute" },
  titleText: { fontFamily: "Pretendard500", fontSize: 16, lineHeight: 24 },
  meta: { fontFamily: "Pretendard400", fontSize: 12, lineHeight: 18, opacity: 0.75 },
  lightMeta: { color: "#e2e8e9", fontSize: 12, lineHeight: 18 },
  miniLink: { position: "absolute", top: 36, left: 0, right: 64, height: 68 },
  play: { position: "absolute", top: 40, right: 12, width: 48, height: 48, borderRadius: 24, backgroundColor: "#fff", alignItems: "center", justifyContent: "center" },
  body: { position: "absolute", left: 20, right: 20, bottom: 12 },
  transport: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  transcript: { flexGrow: 0, borderRadius: 16, backgroundColor: "#ffffff1a", borderWidth: 1, borderColor: "#ffffff22" },
  paragraph: { color: "#fff", lineHeight: 26 },
  chapter: { paddingVertical: 12, borderTopWidth: 1, borderColor: "#ffffff22", borderRadius: 8 },
  read: { minHeight: 44, marginTop: 10, borderWidth: 1, borderColor: "#ffffff88", borderRadius: 24, alignItems: "center", justifyContent: "center" },
});
