import { type ReactNode, useCallback, useLayoutEffect, useRef, useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { ImageReady } from "./ImageReady";
import { ScreenTransition } from "./motion";

export function ScreenSwap({ screenKey, routeKey, children }: { screenKey: string; routeKey: string; children: ReactNode }) {
  const [shown, setShown] = useState({ key: screenKey, routeKey, children });
  const requested = useRef(screenKey);
  useLayoutEffect(() => { requested.current = screenKey; }, [screenKey]);
  const incoming = shown.key !== screenKey;
  if (!incoming && (shown.children !== children || shown.routeKey !== routeKey)) setShown({ key: screenKey, routeKey, children });
  const reveal = useCallback(() => {
    if (requested.current === screenKey) setShown({ key: screenKey, routeKey, children });
  }, [screenKey, routeKey, children]);
  const frames = incoming ? [shown, { key: screenKey, routeKey, children }] : [{ key: screenKey, routeKey, children }];
  // Start the motion when the prepared screen is revealed, not while the old
  // screen is still waiting for incoming images to display.
  return <ScreenTransition routeKey={shown.routeKey}><View style={styles.viewport}>
    {frames.map(frame => {
      const staged = frame.key !== shown.key;
      return <View key={frame.key} testID={staged ? "screen-staged" : "screen-shown"}
        style={[StyleSheet.absoluteFill, staged && { opacity: 0 }]}
        pointerEvents={incoming ? "none" : "auto"} aria-hidden={incoming}
        accessibilityElementsHidden={incoming} importantForAccessibility={incoming ? "no-hide-descendants" : "auto"}
        {...(Platform.OS === "web" ? { inert: incoming } : {})}>
        <ImageReady enabled={staged} onReady={reveal}>{frame.children}</ImageReady>
      </View>;
    })}
  </View></ScreenTransition>;
}

const styles = StyleSheet.create({ viewport: { flex: 1 } });
