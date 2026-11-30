import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import { View } from "react-native";
import Animated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { CommunityHeader, EditorialTitle } from "./CommunityParts";
import { FeedBuildingPlaceholder } from "./FeedBuildingPlaceholder";
import { MotionReveal, useMotionPolicy } from "./motion";
import { CompletionMark } from "./CompletionMark";

export function FeedBuildingScreen({ ready, preview, onComplete }: { ready: boolean; preview?: string; onComplete: () => void }) {
  const [phase, setPhase] = useState<"loading" | "transition" | "ready">("loading");
  const reduceMotion = useMotionPolicy();
  const handoff = useSharedValue(0);
  useFocusEffect(useCallback(() => {
    setPhase("loading");
    handoff.set(0);
    if (!ready || preview === "true") return;
    const start = setTimeout(() => {
      setPhase("transition");
      handoff.set(withTiming(1, { duration: 720, easing: Easing.inOut(Easing.cubic), reduceMotion }));
    }, 1800);
    const finish = setTimeout(() => setPhase("ready"), reduceMotion === ReduceMotion.Always ? 1800 : 2520);
    const complete = preview === "complete" ? undefined : setTimeout(onComplete, reduceMotion === ReduceMotion.Always ? 2700 : 3420);
    return () => { clearTimeout(start); clearTimeout(finish); clearTimeout(complete); cancelAnimation(handoff); };
  }, [ready, preview, handoff, reduceMotion, onComplete]));
  const outgoing = useAnimatedStyle(() => ({
    opacity: Math.max(0, 1 - handoff.get() / 0.45),
    transform: [{ translateY: reduceMotion === ReduceMotion.Always ? 0 : -18 * handoff.get() }, { scale: 1 - 0.04 * handoff.get() }],
  }));
  const incoming = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, (handoff.get() - 0.25) / 0.5)),
    transform: [{ translateY: reduceMotion === ReduceMotion.Always ? 0 : 14 * (1 - handoff.get()) }],
  }));

  return <MotionReveal style={{ flex: 1 }}>
    <CommunityHeader />
    {phase !== "ready" && <Animated.View testID="feed-loading-outgoing" pointerEvents="none" style={[{ position: "absolute", inset: 0 }, outgoing]}>
      <EditorialTitle style={{ position: "absolute", top: 164, left: 16, right: 16, textAlign: "center" }}>피드를 만들고 있어요...</EditorialTitle>
      <FeedBuildingPlaceholder />
    </Animated.View>}
    {phase !== "loading" && <>
      <Animated.View testID="feed-ready-incoming" style={[{ position: "absolute", top: 164, left: 16, right: 16 }, incoming]}>
        <View accessibilityLiveRegion="polite"><EditorialTitle style={{ textAlign: "center" }}>피드가 준비됐어요</EditorialTitle></View>
      </Animated.View>
      <Animated.View style={[{ position: "absolute", top: 326, width: 228, height: 184, alignSelf: "center", alignItems: "center", justifyContent: "center" }, incoming]}><CompletionMark testID="feed-ready-mark" /></Animated.View>
    </>}
  </MotionReveal>;
}
