import { type ReactNode, useCallback, useLayoutEffect, useRef, useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import Animated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { ImageReady } from "./ImageReady";
import { ScreenTransition, useMotionPolicy } from "./motion";
import { usePreferences } from "../state/preferences";

export function ScreenSwap({ screenKey, routeKey, children }: { screenKey: string; routeKey: string; children: ReactNode }) {
  const [shown, setShown] = useState({ key: screenKey, routeKey, children });
  const [leaving, setLeaving] = useState<typeof shown | null>(null);
  const reduceMotion = useMotionPolicy();
  const { colors } = usePreferences();
  const homeProgress = useSharedValue(1);
  useLayoutEffect(() => {
    if (!leaving) return;
    homeProgress.set(withTiming(1, { duration: 600, easing: Easing.inOut(Easing.cubic), reduceMotion }));
    const finish = setTimeout(() => setLeaving(null), reduceMotion === ReduceMotion.Always ? 0 : 600);
    return () => { clearTimeout(finish); cancelAnimation(homeProgress); };
  }, [leaving, homeProgress, reduceMotion]);
  const homeStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: reduceMotion !== ReduceMotion.Always ? 18 * (1 - homeProgress.get()) : 0 }],
  }));
  const leavingStyle = useAnimatedStyle(() => ({ opacity: 1 - homeProgress.get() }));
  const requested = useRef(screenKey);
  useLayoutEffect(() => { requested.current = screenKey; }, [screenKey]);
  const incoming = shown.key !== screenKey;
  if (!incoming && (shown.children !== children || shown.routeKey !== routeKey)) setShown({ key: screenKey, routeKey, children });
  const reveal = useCallback(() => {
    if (requested.current !== screenKey) return;
    if (["/onboarding", "/sign-in"].includes(shown.routeKey.split("?")[0]) && routeKey.split("?")[0] === "/" && reduceMotion !== ReduceMotion.Always) {
      // Initialize before the prepared home is committed, so it cannot flash at
      // the previous animation's final value before the layout effect runs.
      homeProgress.set(0);
      setLeaving(shown);
    }
    setShown({ key: screenKey, routeKey, children });
  }, [screenKey, routeKey, children, shown, homeProgress, reduceMotion]);
  const frames = incoming ? [shown, { key: screenKey, routeKey, children }] : leaving ? [{ key: screenKey, routeKey, children }, leaving] : [{ key: screenKey, routeKey, children }];
  // Start the motion when the prepared screen is revealed, not while the old
  // screen is still waiting for incoming images to display.
  return <ScreenTransition routeKey={shown.routeKey}><View style={styles.viewport}>
    {frames.map(frame => {
      const retiring = frame.key === leaving?.key;
      const staged = !retiring && frame.key !== shown.key;
      const hidden = incoming || retiring;
      return <Animated.View key={frame.key} testID={retiring ? "onboarding-home-outgoing" : leaving ? "onboarding-home-incoming" : staged ? "screen-staged" : "screen-shown"}
        style={[StyleSheet.absoluteFill, staged && { opacity: 0 }, retiring && { backgroundColor: colors.canvas }, retiring ? leavingStyle : leaving ? homeStyle : undefined]}
        pointerEvents={hidden ? "none" : "auto"} aria-hidden={hidden}
        accessibilityElementsHidden={hidden} importantForAccessibility={hidden ? "no-hide-descendants" : "auto"}
        {...(Platform.OS === "web" ? { inert: hidden } : {})}>
        <ImageReady enabled={staged} onReady={reveal}>{frame.children}</ImageReady>
      </Animated.View>;
    })}
  </View></ScreenTransition>;
}

const styles = StyleSheet.create({ viewport: { flex: 1 } });
