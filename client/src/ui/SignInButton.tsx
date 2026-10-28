import { useCallback } from "react";
import { useFocusEffect } from "expo-router";
import { Platform, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import Animated, { cancelAnimation, Easing, interpolateColor, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from "react-native-reanimated";
import { Copy } from "./common";
import { CompletionMark } from "./CompletionMark";
import { MotionPressable, useMotionPolicy } from "./motion";
import { kit } from "./CommunityParts";

export type SignInPhase = "idle" | "loading" | "success";

// Controlled by the request owner: a real auth response can drive these same states.
export function SignInButton({ phase, onPress }: { phase: SignInPhase; onPress: () => void }) {
  const reduceMotion = useMotionPolicy();
  const width = useSharedValue(0);
  const morph = useSharedValue(phase === "success" ? 1 : 0);
  const loading = useSharedValue(phase === "loading" ? 1 : 0);
  const loadingWidth = useSharedValue(20);
  const completionPress = useSharedValue(0);
  const rotation = useSharedValue(0);
  useFocusEffect(useCallback(() => {
    morph.set(withTiming(phase === "success" ? 1 : 0, { duration: 320, easing: Easing.out(Easing.cubic), reduceMotion }));
    loading.set(withTiming(phase === "loading" ? 1 : 0, { duration: 360, easing: Easing.out(Easing.cubic), reduceMotion }));
    completionPress.set(phase === "success" ? withDelay(600, withSequence(
      withTiming(1, { duration: 120, easing: Easing.out(Easing.cubic), reduceMotion }),
      withSpring(0, { damping: 24, stiffness: 360, mass: 0.7, overshootClamping: true, reduceMotion }),
    ), reduceMotion) : 0);
    rotation.set(0);
    if (phase === "loading" && reduceMotion !== ReduceMotion.Always) rotation.set(withRepeat(withTiming(360, { duration: 900, easing: Easing.linear, reduceMotion }), -1));
    return () => { cancelAnimation(morph); cancelAnimation(loading); cancelAnimation(completionPress); cancelAnimation(rotation); };
  }, [phase, morph, loading, completionPress, rotation, reduceMotion]));
  const surface = useAnimatedStyle(() => ({
    width: width.get() > 0 ? width.get() + (48 - width.get()) * morph.get() : "100%",
    borderRadius: 12 + 12 * morph.get(),
    backgroundColor: interpolateColor(morph.get(), [0, 1], ["#fff", kit.canvas]),
  }));
  const spinner = useAnimatedStyle(() => ({ transform: [{ rotate: `${rotation.get()}deg` }] }));
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: (loadingWidth.get() - 20) / 2 * (1 - loading.get()) }] }));
  const idleStyle = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, loading.get() * 3) }));
  const loadingStyle = useAnimatedStyle(() => ({ opacity: loading.get() }));
  const loadingLabel = useAnimatedStyle(() => ({
    opacity: Math.max(0, (loading.get() - 0.15) / 0.85),
    transform: [{ translateX: -14 * (1 - loading.get()) }],
  }));
  const completionStyle = useAnimatedStyle(() => ({
    opacity: 1 - 0.12 * completionPress.get(),
    transform: [{ scale: 1 - 0.1 * completionPress.get() }],
  }));
  const label = phase === "idle" ? "로그인" : phase === "loading" ? "로그인 중" : "로그인 완료";
  return <MotionPressable testID="sign-in-button" accessibilityRole="button" accessibilityLabel={label}
    accessibilityState={{ disabled: phase !== "idle", busy: phase === "loading" }}
    // Native input is blocked without cancelling the press-out spring. Web's
    // Pressable derives aria-disabled from its disabled prop.
    disabled={Platform.OS === "web" && phase !== "idle"}
    pointerEvents={phase === "idle" ? "auto" : "none"} onPress={() => { if (phase === "idle") onPress(); }}
    onLayout={event => width.set(event.nativeEvent.layout.width)} style={{ height: 48, alignItems: "center", justifyContent: "center", opacity: 1 }}>
    <Animated.View testID="sign-in-button-surface" style={[{ height: 48, alignItems: "center", justifyContent: "center" }, surface]}>
      {phase === "success" ? <Animated.View testID="sign-in-completion-press" style={completionStyle}><CompletionMark size={48} testID="sign-in-ready-mark" /></Animated.View> : <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={{ alignSelf: "stretch", height: 48, alignItems: "center", justifyContent: "center" }}>
        <Animated.View style={idleStyle}><Copy weight={500} style={{ color: "#0F0F10" }}>로그인</Copy></Animated.View>
        <Animated.View testID="sign-in-loading" style={[{ position: "absolute", inset: 0, alignItems: "center", justifyContent: "center" }, loadingStyle]}>
          <View onLayout={event => loadingWidth.set(event.nativeEvent.layout.width)} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Animated.View testID="sign-in-spinner-slide" style={slide}><Animated.View testID="sign-in-spinner" style={spinner}><Svg width={20} height={20} viewBox="0 0 20 20"><Circle cx={10} cy={10} r={8} fill="none" stroke="#0F0F10" strokeWidth={2} strokeLinecap="round" strokeDasharray="36 14" /></Svg></Animated.View></Animated.View>
            <Animated.View style={loadingLabel}><Copy weight={500} style={{ color: "#0F0F10" }}>로그인 중</Copy></Animated.View>
          </View>
        </Animated.View>
      </View>}
    </Animated.View>
  </MotionPressable>;
}
