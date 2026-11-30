import { useCallback } from "react";
import { useFocusEffect } from "expo-router";
import Animated, { cancelAnimation, Easing, ReduceMotion, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { useMotionPolicy } from "./motion";

const AnimatedPath = Animated.createAnimatedComponent(Path);

export function CompletionMark({ size = 80, testID }: { size?: number; testID?: string }) {
  const reduceMotion = useMotionPolicy();
  const progress = useSharedValue(0);
  useFocusEffect(useCallback(() => {
    progress.set(0);
    progress.set(withDelay(180, withTiming(1, { duration: 480, easing: Easing.out(Easing.cubic), reduceMotion }), reduceMotion));
    return () => cancelAnimation(progress);
  }, [progress, reduceMotion]));
  const style = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ scale: reduceMotion === ReduceMotion.Always ? 1 : 0.82 + 0.18 * progress.get() }],
  }));
  const check = useAnimatedProps(() => ({ strokeDashoffset: 60 * (1 - progress.get()) }));
  return <Animated.View testID={testID} style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: "#FFFFFF0D", borderWidth: 1, borderColor: "#FFFFFF26", alignItems: "center", justifyContent: "center" }, style]}>
    <Svg width={size * 0.8} height={size * 0.8} viewBox="0 0 64 64"><AnimatedPath d="M18 32 L28 42 L47 22" fill="none" stroke="#fff" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" strokeDasharray="60 60" animatedProps={check} /></Svg>
  </Animated.View>;
}
