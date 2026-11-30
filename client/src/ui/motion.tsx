import {
  ComponentRef, createContext, forwardRef, PropsWithChildren, useContext, useEffect, useMemo, useRef, useState,
} from "react";
import {
  AccessibilityInfo, Platform, StyleProp,
  StyleSheet, View, ViewProps, ViewStyle,
} from "react-native";
import { Pressable, type PressableProps } from "./PlatformPressable";
import { usePathname } from "expo-router";
import Animated, {
  Easing, FadeOut, LinearTransition, ReduceMotion, useAnimatedStyle, useReducedMotion,
  useSharedValue, withSpring, withTiming,
} from "react-native-reanimated";

const MotionContext = createContext(false);
const settle = { damping: 24, stiffness: 360, mass: 0.7, overshootClamping: true };
const ease = Easing.out(Easing.cubic);

// Listen as well as reading the launch preference: settings can change while open.
export function MotionProvider({ children }: PropsWithChildren) {
  const initial = useReducedMotion();
  const [reduced, setReduced] = useState(initial);
  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (active) setReduced(value);
    });
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduced);
    return () => { active = false; subscription.remove(); };
  }, []);
  return <MotionContext.Provider value={reduced}>{children}</MotionContext.Provider>;
}

export function useMotionPolicy() {
  return useContext(MotionContext) ? ReduceMotion.Always : ReduceMotion.Never;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
type MotionPressableProps = Omit<PressableProps, "style" | "children"> & {
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
  pressScale?: number;
};

// Native hit testing follows the transformed platform view, including when
// Reanimated's Android synchronous prop path bypasses the Fabric shadow tree.
// Keep the ref and Link handlers intact (including keyboard use on web).
export const MotionPressable = forwardRef<ComponentRef<typeof Pressable>, MotionPressableProps>(function MotionPressable({
  style, children, pressScale = 0.975, disabled,
  onPressIn, onPressOut, onHoverIn, onHoverOut, onFocus, onBlur, ...props
}, ref) {
  const reduceMotion = useMotionPolicy();
  const pressed = useSharedValue(0);
  const hovered = useSharedValue(0);
  const [focused, setFocused] = useState(false);
  const baseOpacity = StyleSheet.flatten(style)?.opacity ?? (disabled ? 0.45 : 1);
  useEffect(() => {
    if (disabled || reduceMotion === ReduceMotion.Always) {
      pressed.set(0);
      hovered.set(0);
    }
  }, [disabled, reduceMotion, pressed, hovered]);
  const animated = useAnimatedStyle(() => ({
    transform: [{ scale: reduceMotion === ReduceMotion.Always ? 1 : 1 - (1 - pressScale) * pressed.get() }],
    opacity: baseOpacity * (1 - 0.12 * pressed.get() - 0.06 * hovered.get()),
  }));
  return (
    <AnimatedPressable
      {...props}
      ref={ref}
      disabled={disabled}
      onPressIn={(event) => {
        pressed.set(withTiming(1, { duration: 90, reduceMotion }));
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        pressed.set(withSpring(0, { ...settle, reduceMotion }));
        onPressOut?.(event);
      }}
      onHoverIn={(event) => {
        if (!disabled) hovered.set(withTiming(1, { duration: 140, reduceMotion }));
        onHoverIn?.(event);
      }}
      onHoverOut={(event) => {
        hovered.set(withTiming(0, { duration: 160, reduceMotion }));
        onHoverOut?.(event);
      }}
      onFocus={(event) => { setFocused(true); onFocus?.(event); }}
      onBlur={(event) => {
        setFocused(false);
        pressed.set(withTiming(0, { duration: 100, reduceMotion }));
        onBlur?.(event);
      }}
      style={[
        style, animated,
        Platform.OS === "web" && focused && {
          outlineColor: "#888", outlineStyle: "solid", outlineWidth: 2, outlineOffset: 3,
        },
      ]}
    >
      {children}
    </AnimatedPressable>
  );
});

const tabOrder = ["/", "/issues", "/feed", "/edition", "/settings"];
function section(path: string) {
  if (["/player", "/podcasts", "/shows", "/show", "/episodes", "/playlist"].some(route => path.split("?")[0] === route)) return 3;
  return Math.max(0, tabOrder.indexOf(path.startsWith("/issues") || path.startsWith("/stories") ? "/issues" : path));
}

// The Slot and playback provider never remount. Static HTML starts fully visible.
export function ScreenTransition({ children, routeKey }: PropsWithChildren<{ routeKey?: string }>) {
  const pathname = usePathname();
  // Query changes belong to the screen's local content transition. Moving the
  // entire route as well would animate controls while the user is using them.
  const path = (routeKey ?? pathname).split("?")[0];
  const previous = useRef(path);
  const reduceMotion = useMotionPolicy();
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  useEffect(() => {
    const from = previous.current;
    previous.current = path;
    // Completion flows own their image-ready home crossfade; do not add a tab slide.
    if (path === from || (["/onboarding", "/sign-in"].includes(from) && path === "/") || reduceMotion === ReduceMotion.Always) {
      x.set(0); y.set(0);
      return;
    }
    const vertical = path === "/player" || from === "/player";
    x.set(vertical ? 0 : (section(path) >= section(from) ? 8 : -8));
    y.set(vertical ? (path === "/player" ? 12 : -6) : 0);
    x.set(withTiming(0, { duration: 180, easing: ease, reduceMotion }));
    y.set(withTiming(0, { duration: 220, easing: ease, reduceMotion }));
  }, [path, reduceMotion, x, y]);
  const animated = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() }, { translateY: y.get() }],
  }));
  // Translate the opaque screen directly. A full-screen alpha layer and a
  // React timer that allocates/releases its texture add work to every tab switch.
  return <View style={styles.viewport}><Animated.View testID="screen-transition" style={[styles.fill, animated]}>{children}</Animated.View></View>;
}

// Key only this small presentation subtree, never the audio engine or route.
export function MotionReveal({ children, style, ...props }: ViewProps) {
  const reduceMotion = useMotionPolicy();
  const progress = useSharedValue(1);
  useEffect(() => {
    progress.set(reduceMotion === ReduceMotion.Always ? 1 : 0);
    progress.set(withTiming(1, { duration: 220, easing: ease, reduceMotion }));
  }, [progress, reduceMotion]);
  const animated = useAnimatedStyle(() => ({
    opacity: 0.65 + 0.35 * progress.get(),
    transform: [{ translateY: 6 * (1 - progress.get()) }],
  }));
  return <Animated.View {...props} style={[style, animated]}>{children}</Animated.View>;
}

// Preserve the subtree, input focus and scroll position. Only an explicit
// semantic change animates; hydration, playback ticks and initial paint do not.
export function MotionChange({ changeKey, distance = 4, children, style, ...props }: ViewProps & {
  changeKey: string | number | boolean;
  distance?: number;
}) {
  const reduceMotion = useMotionPolicy();
  const previous = useRef(changeKey);
  const progress = useSharedValue(1);
  useEffect(() => {
    const changed = previous.current !== changeKey;
    previous.current = changeKey;
    if (reduceMotion === ReduceMotion.Always) {
      progress.set(1);
    } else if (changed) {
      progress.set(0);
      progress.set(withTiming(1, { duration: 200, easing: ease, reduceMotion }));
    }
  }, [changeKey, progress, reduceMotion]);
  const animated = useAnimatedStyle(() => ({
    opacity: 0.65 + 0.35 * progress.get(),
    transform: [{ translateY: distance * (1 - progress.get()) }],
  }));
  return <Animated.View {...props} style={[style, animated]}>{children}</Animated.View>;
}

// Stable React keys let neighboring rows move into their new positions without
// replaying an entrance for the entire list or recreating its controls.
export function MotionListItem({ children, ...props }: ViewProps) {
  const reduceMotion = useMotionPolicy();
  const layout = useMemo(() => LinearTransition.duration(220).easing(ease).reduceMotion(reduceMotion), [reduceMotion]);
  const exiting = useMemo(() => FadeOut.duration(120).reduceMotion(reduceMotion), [reduceMotion]);
  return <Animated.View {...props} layout={layout} exiting={exiting}>{children}</Animated.View>;
}

export function SelectionMotion({ active, children, style }: PropsWithChildren<{ active: boolean; style?: StyleProp<ViewStyle> }>) {
  const reduceMotion = useMotionPolicy();
  const selected = useSharedValue(active ? 1 : 0);
  useEffect(() => {
    selected.set(withTiming(active ? 1 : 0, { duration: 180, easing: ease, reduceMotion }));
  }, [active, reduceMotion, selected]);
  const animated = useAnimatedStyle(() => ({
    opacity: 0.5 + 0.5 * selected.get(),
    transform: [{ translateY: reduceMotion === ReduceMotion.Always ? 0 : -1.5 * selected.get() }],
  }));
  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
}

export function MotionDock({ visible, children }: PropsWithChildren<{ visible: boolean }>) {
  const reduceMotion = useMotionPolicy();
  const [measured, setMeasured] = useState(66);
  const height = useSharedValue(visible ? 66 : 0);
  useEffect(() => {
    height.set(withTiming(visible ? measured : 0, { duration: 220, easing: ease, reduceMotion }));
  }, [visible, measured, height, reduceMotion]);
  const animated = useAnimatedStyle(() => ({ height: height.get() }));
  return <Animated.View style={[styles.clip, animated]} pointerEvents={visible ? "auto" : "none"} accessibilityElementsHidden={!visible} importantForAccessibility={visible ? "auto" : "no-hide-descendants"}>
    {visible ? (
      <View
        collapsable={false}
        style={{ position: "absolute", top: 0, width: "100%" }}
        onLayout={(event) => {
          // Yoga reports fractional pixels on Android; round once to avoid a
          // measure → resize → fractional remeasure loop while the dock settles.
          setMeasured(Math.max(66, Math.ceil(event.nativeEvent.layout.height)));
        }}
      >
        {children}
      </View>
    ) : null}
  </Animated.View>;
}

export function MotionProgress({ value, max, color }: { value: number; max: number; color: string }) {
  const reduceMotion = useMotionPolicy();
  const [width, setWidth] = useState(0);
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.set(withTiming(max > 0 ? Math.max(0, Math.min(1, value / max)) : 0, { duration: 250, easing: Easing.linear, reduceMotion }));
  }, [value, max, reduceMotion, progress]);
  const animated = useAnimatedStyle(() => ({ transform: [{ translateX: (progress.get() - 1) * width }] }));
  return <View style={styles.progress} onLayout={(event) => setWidth(event.nativeEvent.layout.width)} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Animated.View style={[styles.fill, { backgroundColor: color }, animated]} />
  </View>;
}

export function MotionDisclosure({ open, children }: PropsWithChildren<{ open: boolean }>) {
  const reduceMotion = useMotionPolicy();
  const [measured, setMeasured] = useState(0);
  const height = useSharedValue(0);
  useEffect(() => {
    height.set(withTiming(open ? measured : 0, { duration: 220, easing: ease, reduceMotion }));
  }, [open, measured, reduceMotion, height]);
  const animated = useAnimatedStyle(() => ({ height: height.get() }));
  return <Animated.View {...(Platform.OS === "web" ? { inert: !open } : {})} style={[styles.clip, animated]} pointerEvents={open ? "auto" : "none"} aria-hidden={!open} accessibilityElementsHidden={!open} importantForAccessibility={open ? "auto" : "no-hide-descendants"}>
    <View style={{ position: "absolute", top: 0, width: "100%" }} onLayout={(event) => setMeasured(event.nativeEvent.layout.height)}>{children}</View>
  </Animated.View>;
}

export function SlidingSelection({ index, count, color, children, style, inset = 4, indicatorStyle }: PropsWithChildren<{ index: number; count: number; color: string; style?: StyleProp<ViewStyle>; inset?: number; indicatorStyle?: StyleProp<ViewStyle> }>) {
  const reduceMotion = useMotionPolicy();
  const [width, setWidth] = useState(0);
  const frame = StyleSheet.flatten(style);
  const borders = (frame?.borderLeftWidth ?? frame?.borderWidth ?? 0) + (frame?.borderRightWidth ?? frame?.borderWidth ?? 0);
  const cell = Math.max(0, (width - borders - inset * 2) / Math.max(1, count));
  const x = useSharedValue(0);
  useEffect(() => {
    x.set(withTiming(index * cell, { duration: 220, easing: ease, reduceMotion }));
  }, [index, cell, reduceMotion, x]);
  const animated = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  return <View style={style} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
    <Animated.View pointerEvents="none" style={[{ position: "absolute", top: inset, bottom: inset, left: inset, width: cell, borderWidth: 1, borderColor: color, borderRadius: 12 }, indicatorStyle, animated]} />
    {children}
  </View>;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  viewport: { flex: 1, overflow: "hidden" },
  clip: { overflow: "hidden" },
  progress: { height: 2, overflow: "hidden" },
});
