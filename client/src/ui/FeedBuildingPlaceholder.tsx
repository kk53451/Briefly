import { useCallback } from "react";
import { useFocusEffect } from "expo-router";
import { View } from "react-native";
import Animated, { cancelAnimation, Easing, ReduceMotion, type SharedValue, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { publishers } from "../data/community";
import { Image } from "./Image";
import { useMotionPolicy } from "./motion";

function ShimmerBar({ id, width, color, progress, phase, reduced }: {
  id: string; width: number; color: string; progress: SharedValue<number>; phase: number; reduced: boolean;
}) {
  const highlight = useAnimatedStyle(() => ({
    opacity: reduced ? 0 : 1,
    transform: [{ translateX: ((progress.get() - phase + 1) % 1) * (width + 64) - 64 }],
  }));
  return <View style={{ height: 12, width, borderRadius: 6, overflow: "hidden", backgroundColor: color }}>
    <Animated.View testID={`feed-shimmer-${id}`} pointerEvents="none" style={[{ position: "absolute", top: 0, left: 0, width: 64, height: 12 }, highlight]}>
      <Svg width={64} height={12}>
        <Defs><LinearGradient id={`${id}-shine`} x1="0%" y1="0%" x2="100%" y2="0%">
          <Stop offset="0%" stopColor="#fff" stopOpacity={0} />
          <Stop offset="50%" stopColor="#fff" stopOpacity={0.24} />
          <Stop offset="100%" stopColor="#fff" stopOpacity={0} />
        </LinearGradient></Defs>
        <Rect width={64} height={12} fill={`url(#${id}-shine)`} />
      </Svg>
    </Animated.View>
  </View>;
}

export function FeedBuildingPlaceholder() {
  const reduceMotion = useMotionPolicy();
  const progress = useSharedValue(0);
  useFocusEffect(useCallback(() => {
    progress.set(0);
    if (reduceMotion !== ReduceMotion.Always) {
      progress.set(withRepeat(withTiming(1, {
        duration: 1200, easing: Easing.linear, reduceMotion,
      }), -1, false, undefined, reduceMotion));
    }
    return () => cancelAnimation(progress);
  }, [progress, reduceMotion]));

  return <View style={{ position: "absolute", top: 326, width: 228, alignSelf: "center", gap: 20 }}>
    {["cnn", "cnbc", "cbs"].map((id, index) => <View key={id} style={{ flexDirection: "row", alignItems: "center", gap: 24 }}>
      <Image source={publishers.find(p => p.id === id)!.image} style={{ width: 48, height: 48, borderRadius: 8 }} />
      <View testID={`feed-building-bars-${id}`} style={{ gap: 12 }}>
        <ShimmerBar id={`${id}-long`} width={156} color="#FFFFFF26" progress={progress} phase={index * 0.15} reduced={reduceMotion === ReduceMotion.Always} />
        <ShimmerBar id={`${id}-short`} width={109} color="#FFFFFF0D" progress={progress} phase={index * 0.15} reduced={reduceMotion === ReduceMotion.Always} />
      </View>
    </View>)}
  </View>;
}
