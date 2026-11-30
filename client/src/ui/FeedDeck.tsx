import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import { PanResponder, Platform, Pressable as CardPressable, ScrollView, StyleSheet, View, type PointerEvent, type TextStyle, type ViewStyle } from "react-native";
import { Image } from "./Image";
import { router } from "expo-router";
import Animated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { FeedStory } from "../data/feed-catalog";
import { feedSwipeDirection, moveFeedIndex } from "../domain/feed";
import { Copy, Icon } from "./common";
import { MotionPressable as Pressable, useMotionPolicy } from "./motion";

const cardTurnAngle = 7.720601033026337;

export function FeedDeck({ stories }: { stories: FeedStory[] }) {
  const [index, setIndex] = useState(0);
  const [size, setSize] = useState({ width: 375, height: 550 });
  const [moving, setMoving] = useState(false);
  // An absolute deck position keeps both cards continuous across the React
  // selection commit. No image swap or transform reset at animation completion.
  const position = useSharedValue(0);
  const selected = useRef(0);
  const locked = useRef(false);
  const mounted = useRef(true);
  // Slightly enlarge the approved inset card while keeping room to turn.
  const cardWidth = Math.min(360, size.width * 324 / 375);
  const cardHeight = Math.min(559, Math.max(0, size.height - (size.height < 300 ? 16 : 52)));
  const reduceMotion = useMotionPolicy();
  // Park the turned card just outside the viewport, rather than leaving a
  // hidden stretch to cross before a slow previous drag becomes visible.
  const radians = reduceMotion === ReduceMotion.Always ? 0 : cardTurnAngle * Math.PI / 180;
  const travel = (size.width + cardWidth * Math.cos(radians) + cardHeight * Math.sin(radians)) / 2 + 1;
  const viewportRef = useRef<ComponentRef<typeof View>>(null);
  const nativeStartX = useRef(0);
  const pointer = useRef<{ x: number; y: number; time: number; horizontal: boolean } | null>(null);
  const suppressClick = useRef(false);
  const commit = useCallback((next: number) => {
    if (!mounted.current) return;
    selected.current = next;
    setIndex(next);
    setMoving(false);
    locked.current = false;
  }, []);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; cancelAnimation(position); };
  }, [position]);
  const move = useCallback((direction: number) => {
    if (locked.current) return;
    const next = moveFeedIndex(selected.current, direction, stories.length);
    if (reduceMotion === ReduceMotion.Always) {
      position.set(next);
      commit(next);
      return;
    }
    locked.current = true;
    setMoving(true);
    position.set(withTiming(next, { duration: next === selected.current ? 200 : 320, easing: Easing.out(Easing.cubic), reduceMotion }, finished => {
      if (finished) scheduleOnRN(commit, next);
    }));
  }, [stories.length, reduceMotion, position, commit]);
  const drag = useCallback((distance: number) => {
    if (locked.current) return;
    const current = selected.current;
    const edge = (current === 0 && distance > 0) || (current === stories.length - 1 && distance < 0);
    const offset = Math.max(-travel, Math.min(travel, distance)) * (edge ? 0.2 : 1);
    position.set(current - offset / travel);
  }, [stories.length, travel, position]);
  // PanResponder stores callbacks; it does not read their refs during render.
  // eslint-disable-next-line react-hooks/refs
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponderCapture: event => {
      nativeStartX.current = event.nativeEvent.pageX;
      return false;
    },
    onMoveShouldSetPanResponderCapture: (_, g) => !moving && Math.abs(g.dx) > 6 && Math.abs(g.dx) > Math.abs(g.dy) * 1.4,
    // RN resets gestureState.dx at grant. Keep the original touch coordinate
    // so both the first movement and the release include that initial distance.
    onPanResponderGrant: event => drag(event.nativeEvent.pageX - nativeStartX.current),
    onPanResponderMove: event => drag(event.nativeEvent.pageX - nativeStartX.current),
    onPanResponderRelease: (event, g) => move(feedSwipeDirection(event.nativeEvent.pageX - nativeStartX.current, g.vx)),
    onPanResponderTerminate: () => move(0),
  }), [drag, move, moving]);
  const webPan = {
    onPointerDown: (event: PointerEvent) => {
      if (locked.current) return;
      suppressClick.current = false;
      pointer.current = { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY, time: event.timeStamp, horizontal: false };
      if (event.nativeEvent.pointerType === "mouse" && !(event.target as unknown as HTMLElement).closest("button,a,[role=button]")) event.preventDefault();
    },
    onPointerMove: (event: PointerEvent) => {
      const start = pointer.current;
      if (!start) return;
      // A pointer can leave before horizontal capture and be released outside.
      // Hovering back into the viewport must not resume that abandoned drag.
      if (event.nativeEvent.buttons === 0) {
        pointer.current = null;
        if (start.horizontal) move(0);
        return;
      }
      const dx = event.nativeEvent.pageX - start.x;
      const dy = event.nativeEvent.pageY - start.y;
      if (!start.horizontal && Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        start.horizontal = true;
        suppressClick.current = true;
        (event.currentTarget as unknown as HTMLElement).setPointerCapture(event.nativeEvent.pointerId);
      }
      if (start.horizontal) drag(dx);
    },
    onPointerUp: (event: PointerEvent) => {
      const start = pointer.current;
      pointer.current = null;
      if (!start?.horizontal) return;
      event.preventDefault();
      const dx = event.nativeEvent.pageX - start.x;
      move(feedSwipeDirection(dx, dx / Math.max(1, event.timeStamp - start.time)));
    },
    onPointerCancel: () => {
      const horizontal = pointer.current?.horizontal;
      pointer.current = null;
      if (horizontal) move(0);
    },
  };
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const element = viewportRef.current as unknown as HTMLElement;
    // A drag starting on Read is a swipe, not a synthetic click on release.
    // Keyboard-generated clicks remain available without another pointer tap.
    const onClick = (event: MouseEvent) => {
      if (!suppressClick.current || event.detail === 0) return;
      suppressClick.current = false;
      event.preventDefault();
      event.stopPropagation();
    };
    element.addEventListener("click", onClick, true);
    return () => element.removeEventListener("click", onClick, true);
  }, []);
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const onKey = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement)?.closest("input,textarea,[contenteditable=true]")) return;
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault(); move(event.key === "ArrowLeft" ? -1 : 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [move]);
  const story = stories[index];
  if (!story) return null;
  return <View testID="feed-deck" accessibilityState={{ busy: moving }} style={styles.deck}>
    <View ref={viewportRef} {...(Platform.OS === "web" ? webPan : pan.panHandlers)} testID="feed-card-viewport" style={[styles.viewport, Platform.OS === "web" && ({ touchAction: "pan-y", userSelect: "none" } as ViewStyle)]} onLayout={event => {
      const { width, height } = event.nativeEvent.layout;
      setSize(old => old.width === width && old.height === height ? old : { width, height });
    }}>
      {stories.map((item, itemIndex) => Math.abs(itemIndex - index) <= 1 && <SlidingCard
        key={item.id} story={item} itemIndex={itemIndex} selectedIndex={index}
        moving={moving} width={cardWidth} height={cardHeight} left={(size.width - cardWidth) / 2} top={(size.height - cardHeight) / 2}
        travel={travel} position={position} reduceMotion={reduceMotion}
      />)}
    </View>
    <View testID="feed-card-controls" style={styles.controls}>
      <Pressable accessibilityRole="button" accessibilityLabel="이전 카드" disabled={moving || index === 0} onPress={() => move(-1)} style={[styles.arrow, { opacity: index === 0 ? 0.3 : 1 }]}><Icon name="back" /></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="다음 카드" disabled={moving || index === stories.length - 1} onPress={() => move(1)} style={[styles.arrow, { opacity: index === stories.length - 1 ? 0.3 : 1 }]}><View style={{ transform: [{ rotate: "180deg" }] }}><Icon name="back" /></View></Pressable>
    </View>
  </View>;
}
function SlidingCard({ story, itemIndex, selectedIndex, moving, width, height, left, top, travel, position, reduceMotion }: {
  story: FeedStory; itemIndex: number; selectedIndex: number; moving: boolean; width: number; height: number; travel: number;
  left: number; top: number; position: SharedValue<number>; reduceMotion: ReduceMotion;
}) {
  const active = itemIndex === selectedIndex;
  const animated = useAnimatedStyle(() => {
    const offset = position.get() - selectedIndex;
    const returning = offset < 0 && selectedIndex > 0;
    const previous = itemIndex === selectedIndex - 1;
    // Going back reverses the same physical turn: the previous card returns
    // from its discarded position ON TOP, while the current card stays below.
    const turning = returning ? previous : active;
    const progress = returning ? Math.max(0, 1 + offset) : Math.abs(offset);
    const revealed = returning ? previous : itemIndex === selectedIndex + 1 && offset > 0;
    const motion = reduceMotion !== ReduceMotion.Always;
    const turn = motion ? Math.min(1, progress * travel / (width * 0.5)) : 0;
    const promotion = returning ? progress : Math.min(1, progress * 2);
    return { opacity: active || revealed ? 1 : 0, transform: [
      { translateX: turning ? (returning ? -progress : -offset) * travel : previous ? -travel : 0 },
      { translateY: motion ? turning ? -8 * turn : 8 * (1 - promotion) : 0 },
      { rotate: `${turning ? -(returning ? 1 : Math.sign(offset)) * cardTurnAngle * turn : 0}deg` },
      { scale: turning || !motion ? 1 : 316 / 351 + (1 - 316 / 351) * promotion },
    ] };
  });
  return <Animated.View testID={active ? "feed-card" : `feed-card-${story.id}`}
    pointerEvents={active && !moving ? "auto" : "none"} aria-hidden={!active}
    accessibilityElementsHidden={!active} importantForAccessibility={active ? "auto" : "no-hide-descendants"}
    style={[styles.front, { width, height, left, top, zIndex: itemIndex < selectedIndex ? 3 : active ? 2 : 1 }, animated]}>
    <CardContent story={story} width={width} height={height} active={active} readDisabled={moving} />
  </Animated.View>;
}
function CardContent({ story, width, height, active, readDisabled }: { story: FeedStory; width: number; height: number; active: boolean; readDisabled: boolean }) {
  const record = story.id === "khruangbin";
  const titleHeight = record ? 80 : 104;
  // Figma 8201:25795 is 319 × 195 before its card's rotation. System bars
  // may reduce available height, but must not flatten the image's crop frame.
  const imageHeight = Math.max(0, width - 32) * 195 / 319;
  const summaryLines = Math.max(1, Math.floor((height - titleHeight - imageHeight - 84) / 24));
  // Keep one readable summary line (36 including padding) and the 72px Read
  // area. If they do not fit, scroll the content instead of shrinking assets.
  const short = height < titleHeight + imageHeight + 108;
  const content = <>
    <View style={{ height: titleHeight, paddingHorizontal: 24, paddingVertical: 16, justifyContent: "center", flexShrink: 0 }}><Copy testID={active ? "feed-card-title" : undefined} accessibilityLiveRegion={active ? "polite" : "none"} textBreakStrategy="highQuality" numberOfLines={record ? 2 : 3} style={[styles.title, Platform.OS === "web" && ({ wordBreak: "keep-all", overflowWrap: "break-word" } as TextStyle)]}>{story.title}</Copy></View>
    <Image testID={active ? "feed-card-image" : undefined} source={story.image} accessibilityLabel={active ? story.title + " 이미지" : undefined} contentFit="cover" style={{ marginHorizontal: 16, height: imageHeight, borderRadius: 16, flexShrink: 0 }} />
    <View style={[styles.summary, short && { flex: 0, minHeight: 36 }]}><Copy numberOfLines={summaryLines}>{story.summary}<Copy style={{ color: "rgba(255,255,255,0.3)" }}>{story.fadedText}</Copy></Copy></View>
    {/* Share RN's responder system with the deck so a swipe cancels the press.
        Read is enabled only on the resting card; native-button handlers can
        otherwise fire independently after the parent has taken the gesture. */}
    {active ? <CardPressable accessibilityRole="button" accessibilityLabel="이 카드의 기사 읽기" disabled={readDisabled} onPress={() => router.push(story.href)} style={({ pressed }) => [styles.read, pressed && { opacity: 0.85 }]}><Copy weight={500}>읽기</Copy></CardPressable> : <View style={styles.read}><Copy weight={500}>읽기</Copy></View>}
  </>;
  return <View testID="feed-card-surface" style={styles.card}>
    {short ? <ScrollView testID={active ? "feed-card-scroll" : undefined} nestedScrollEnabled bounces={false}>{content}</ScrollView> : content}
  </View>;
}
const styles = StyleSheet.create({
  deck: { flex: 1, minHeight: 0, paddingBottom: 8 },
  viewport: { flex: 1, minHeight: 0, overflow: "hidden" },
  front: { position: "absolute", borderRadius: 24, boxShadow: "0px 0px 2px rgba(0,0,0,0.12), 0px 8px 16px rgba(0,0,0,0.14)" },
  card: { flex: 1, borderRadius: 24, backgroundColor: "#262626", overflow: "hidden" },
  title: { fontFamily: "Editorial500", fontSize: 18, lineHeight: 24, textAlign: "center", color: "#fff" },
  summary: { flex: 1, minHeight: 0, paddingLeft: 24, paddingRight: 16, paddingTop: 12, overflow: "hidden" },
  read: { marginHorizontal: 16, marginTop: 12, marginBottom: 16, height: 44, flexShrink: 0, opacity: 1, borderRadius: 12, borderWidth: 1, borderColor: "rgba(255,255,255,0.5)", alignItems: "center", justifyContent: "center", backgroundColor: "#262626" },
  controls: { height: 64, flexShrink: 0, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 24 },
  arrow: { width: 52, height: 52, borderRadius: 26, borderWidth: 1, borderColor: "rgba(255,255,255,0.5)", backgroundColor: "#171717", alignItems: "center", justifyContent: "center" },
});
