import { useCallback, useEffect, useRef } from "react";
import { usePanGesture } from "react-native-gesture-handler";
import { cancelAnimation, ReduceMotion, useSharedValue, withSpring } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { logicalPosition, resistPosition, screenVelocity, shouldExpand } from "../domain/player-motion";
import { useMotionPolicy } from "./motion";

export const playerMiniHeight = 104;
const snap = { damping: 32, stiffness: 300, mass: 0.85, overshootClamping: true };

// Shared presentation state. Navigation happens at release, never in a spring
// completion callback, so an interrupted transition cannot resurrect a route.
export function usePlayerMotion({ width, height, expanded, visible, navigationKey, onChange }: {
  width: number; height: number; expanded: boolean; visible: boolean;
  navigationKey: string; onChange: (expanded: boolean) => void;
}) {
  const reduceMotion = useMotionPolicy();
  const report = useRef(onChange);
  const desired = useRef({ expanded, visible });
  const mounted = useRef(true);
  const generation = useRef(0);
  useEffect(() => { report.current = onChange; desired.current = { expanded, visible }; });
  const limit = useSharedValue(Math.max(1, height - playerMiniHeight));
  const position = useSharedValue(expanded ? 0 : visible ? height - playerMiniHeight : height);
  const target = useSharedValue(expanded);
  const dragging = useSharedValue(false);
  const shown = useSharedValue(visible);
  const origin = useSharedValue(0);
  const pointerStart = useSharedValue(0);
  const raw = useSharedValue(0);
  const lastVelocity = useSharedValue(0);
  const lastMoveAt = useSharedValue(0);
  const epoch = useSharedValue(0);
  const gestureEpoch = useSharedValue(0);
  const policy = useSharedValue(reduceMotion);
  const commit = useCallback((next: boolean, version: number) => {
    if (mounted.current && version === generation.current) report.current(next);
  }, []);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; cancelAnimation(position); };
  }, [position]);

  useEffect(() => {
    generation.current += 1;
    epoch.set(generation.current);
    limit.set(Math.max(1, height - playerMiniHeight));
    policy.set(reduceMotion);
    cancelAnimation(position);
    dragging.set(false);
    const next = desired.current;
    target.set(next.expanded);
    shown.set(next.visible);
    position.set(next.expanded ? 0 : next.visible ? Math.max(1, height - playerMiniHeight) : height);
  }, [width, height, reduceMotion, dragging, epoch, limit, policy, position, shown, target]);

  useEffect(() => {
    generation.current += 1;
    epoch.set(generation.current);
    // Keep a gesture's existing spring and its release velocity when the URL
    // catches up. A different route/target retargets the current position.
    if (target.get() === expanded && shown.get() === visible && !dragging.get()) return;
    dragging.set(false);
    target.set(expanded);
    shown.set(visible);
    position.set(withSpring(expanded ? 0 : visible ? limit.get() : height, { ...snap, reduceMotion }));
  }, [expanded, visible, navigationKey, height, reduceMotion, dragging, epoch, limit, position, shown, target]);

  const pan = usePanGesture({
    enabled: visible, activeOffsetY: [-5, 5], failOffsetX: [-28, 28], maxPointers: 1,
    onBegin: (event) => {
      "worklet";
      cancelAnimation(position);
      dragging.set(true);
      gestureEpoch.set(epoch.get());
      origin.set(logicalPosition(position.get(), limit.get()));
      raw.set(origin.get());
      lastVelocity.set(0);
      pointerStart.set(event.absoluteY);
    },
    onUpdate: (event) => {
      "worklet";
      if (gestureEpoch.get() !== epoch.get()) return;
      raw.set(origin.get() + event.absoluteY - pointerStart.get());
      lastVelocity.set(event.velocityY);
      lastMoveAt.set(performance.now());
      position.set(policy.get() === ReduceMotion.Always
        ? Math.max(0, Math.min(limit.get(), raw.get())) : resistPosition(raw.get(), limit.get()));
    },
    onFinalize: (event) => {
      "worklet";
      if (gestureEpoch.get() !== epoch.get()) return;
      dragging.set(false);
      const fingerVelocity = performance.now() - lastMoveAt.get() > 120 ? 0 : lastVelocity.get();
      const velocity = event.canceled ? 0 : screenVelocity(raw.get(), fingerVelocity, limit.get());
      const next = event.canceled ? target.get() : shouldExpand(position.get(), velocity, limit.get());
      target.set(next);
      position.set(withSpring(next ? 0 : limit.get(), { ...snap, velocity, reduceMotion: policy.get() }));
      scheduleOnRN(commit, next, epoch.get());
    },
  });
  return { position, limit, pan };
}
