import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { View } from "react-native";
import Animated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { publishers } from "../data/community";
import { kit } from "./CommunityParts";
import { Image } from "./Image";
import { useMotionPolicy } from "./motion";

const rows = [["cbs", "nyt", "cnn", "guardian"], ["wsj", "cnbc", "post"]]
  .map(ids => ids.map(id => publishers.find(publisher => publisher.id === id)!));
const tileSize = 120;
const gap = 16;
const speed = 18; // dp per second, shared by both rows.

function LogoRow({ logos, direction, width }: { logos: (typeof publishers)[number][]; direction: -1 | 1; width: number }) {
  const reduceMotion = useMotionPolicy();
  const displayed = useRef(new Set<string>());
  const [ready, setReady] = useState(false);
  const travel = useSharedValue(0);
  const period = logos.length * (tileSize + gap);
  const centered = (width - (period - gap)) / 2;
  // Keep a full neighboring copy on either side of the centered original row.
  const origin = centered - Math.ceil(centered / period) * period - period;
  const copies = Math.ceil(width / period) + 3;

  useFocusEffect(useCallback(() => {
    travel.set(0);
    if (ready && width > 0 && reduceMotion !== ReduceMotion.Always) {
      travel.set(withRepeat(withTiming(period, {
        duration: period / speed * 1000, easing: Easing.linear, reduceMotion,
      }), -1, false, undefined, reduceMotion));
    }
    return () => cancelAnimation(travel);
  }, [period, ready, reduceMotion, travel, width]));

  const animated = useAnimatedStyle(() => ({ transform: [{ translateX: origin + direction * travel.get() }] }));
  return <View testID={`welcome-logos-${direction === -1 ? "top" : "bottom"}-viewport`} style={{ height: tileSize, overflow: "hidden" }}>
    <Animated.View testID={`welcome-logos-${direction === -1 ? "top" : "bottom"}`} style={[{ flexDirection: "row", gap, width: copies * period - gap }, animated]}>
      {Array.from({ length: copies }, (_, copy) => logos.map(logo => <Image key={`${copy}-${logo.id}`} source={logo.image} transition={0}
        onDisplay={() => {
          if (displayed.current.has(logo.id)) return;
          displayed.current.add(logo.id);
          if (displayed.current.size === logos.length) setReady(true);
        }}
        style={{ width: tileSize, height: tileSize, flexShrink: 0, borderWidth: 1, borderColor: kit.border }} />))}
    </Animated.View>
  </View>;
}

export function WelcomeLogos() {
  const [width, setWidth] = useState(0);
  return <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden
    onLayout={event => setWidth(event.nativeEvent.layout.width)}
    style={{ position: "absolute", top: 119, left: 0, right: 0, gap, overflow: "hidden" }}>
    {rows.map((logos, index) => <LogoRow key={index} logos={logos} width={width} direction={index === 0 ? -1 : 1} />)}
  </View>;
}
