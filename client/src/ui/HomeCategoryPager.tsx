import { type ReactNode, useCallback, useLayoutEffect, useRef, useState } from "react";
import { Platform, ScrollView, StyleSheet, View } from "react-native";
import Animated, { cancelAnimation, Easing, ReduceMotion, type SharedValue, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useMotionPolicy } from "./motion";
import { ImageReady } from "./ImageReady";

type PageState = { current: string; previous?: string; order: number; direction: number; serial: number };

// Keep the outgoing page until the incoming one reaches it. Repeated tab taps
// finish this short transition, then go directly to the latest requested tab.
// The shared header stays outside the pager; each page owns its reading scroll.
export function HomeCategoryPager({ pageKey, order, featuredLayout, renderPage }: {
  pageKey: string;
  order: number;
  featuredLayout: boolean;
  renderPage: (key: string) => ReactNode;
}) {
  const [page, setPage] = useState<PageState>({ current: pageKey, order, direction: 1, serial: 0 });
  const [width, setWidth] = useState(0);
  const [readyStep, setReadyStep] = useState(0);
  const previousWidth = useRef(width);
  const reduceMotion = useMotionPolicy();
  // Absolute completed step: a newly mounted pane starts offscreen even before
  // the layout effect reaches the UI thread. Resetting 1→0 flashes both pages
  // at the origin for a frame on native.
  const progress = useSharedValue(0);
  const moving = page.previous !== undefined;
  const ready = useCallback(() => setReadyStep(page.serial), [page.serial]);
  const finish = useCallback((serial: number) => {
    setPage(value => value.serial === serial ? { ...value, previous: undefined } : value);
  }, []);

  // Reconcile a new requested page before commit, avoiding a frame that would
  // replace the old content before the slide has been initialized.
  if (!moving && pageKey !== page.current) {
    setPage({ current: pageKey,
      previous: reduceMotion === ReduceMotion.Always || width === 0 ? undefined : page.current, order,
      direction: order >= page.order ? 1 : -1, serial: page.serial + 1 });
  }

  useLayoutEffect(() => {
    const resized = previousWidth.current !== width;
    previousWidth.current = width;
    if (!moving) {
      progress.set(page.serial);
      return;
    }
    if (reduceMotion === ReduceMotion.Always || resized || width === 0) {
      progress.set(page.serial);
      finish(page.serial);
      return;
    }
    if (readyStep !== page.serial) return;
    progress.set(withTiming(page.serial, { duration: 300, easing: Easing.inOut(Easing.cubic), reduceMotion }, finished => {
      if (finished) scheduleOnRN(finish, page.serial);
    }));
    return () => cancelAnimation(progress);
  }, [finish, moving, page.serial, progress, readyStep, reduceMotion, width]);

  return <View testID="home-category-viewport" style={styles.viewport}
    onLayout={event => setWidth(event.nativeEvent.layout.width)}>
    {[page.previous, page.current].filter((key): key is string => key !== undefined).map(key => (
      <CategoryPage key={key} pageKey={key} current={key === page.current} moving={moving}
        direction={page.direction} step={page.serial} width={width} progress={progress} featuredLayout={key === "hot" && featuredLayout}>
        <ImageReady enabled={key === page.current && moving} onReady={ready}>{renderPage(key)}</ImageReady>
      </CategoryPage>
    ))}
  </View>;
}

function CategoryPage({ pageKey, current, moving, direction, step, width, progress, featuredLayout, children }: {
  pageKey: string; current: boolean; moving: boolean; direction: number; step: number;
  featuredLayout: boolean;
  width: number; progress: SharedValue<number>; children: ReactNode;
}) {
  const hidden = !current || moving;
  const animated = useAnimatedStyle(() => ({
    transform: [{ translateX: moving ? (step - (current ? 0 : 1) - progress.get()) * direction * width : 0 }],
  }));
  return <Animated.View testID={`home-category-page-${pageKey}`} collapsable={false}
    {...(Platform.OS === "web" ? { inert: hidden } : {})}
    pointerEvents={hidden ? "none" : "auto"} aria-hidden={hidden}
    accessibilityElementsHidden={hidden} importantForAccessibility={hidden ? "no-hide-descendants" : "auto"}
    style={[StyleSheet.absoluteFill, animated]}>
    <ScrollView testID={`home-category-scroll-${pageKey}`} contentContainerStyle={[styles.content, featuredLayout && { paddingBottom: 8 }]}
      showsVerticalScrollIndicator={false}>
      {children}
    </ScrollView>
  </Animated.View>;
}

const styles = StyleSheet.create({
  viewport: { flex: 1, minHeight: 0, overflow: "hidden" },
  content: { paddingBottom: 24 },
});
