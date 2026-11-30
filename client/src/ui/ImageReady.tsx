import { createContext, type PropsWithChildren, useContext, useEffect, useLayoutEffect, useMemo, useRef } from "react";

export const ImageReadiness = createContext<{ register: () => () => void } | null>(null);

// Keep the current screen visible until the staged screen's images have displayed.
// Failed or removed images also settle the transition.
export function ImageReady({ enabled, onReady, children }: PropsWithChildren<{
  enabled: boolean;
  onReady: () => void;
}>) {
  const parent = useContext(ImageReadiness);
  const mounted = useRef(false);
  const readyCallback = useRef(onReady);
  useEffect(() => { readyCallback.current = onReady; }, [onReady]);
  const readiness = useMemo(() => {
    const pending = new Set<object>();
    const check = () => queueMicrotask(() => {
      if (mounted.current && pending.size === 0) readyCallback.current();
    });
    return {
      register() {
        const request = {};
        pending.add(request);
        return () => { pending.delete(request); check(); };
      },
      mount() { mounted.current = true; check(); },
      unmount() { mounted.current = false; },
    };
  }, []);
  // Disable callbacks before descendant image layout cleanups remove requests.
  useLayoutEffect(() => () => readiness.unmount(), [enabled, readiness]);
  useEffect(() => {
    if (!enabled) return;
    readiness.mount();
    return () => readiness.unmount();
  }, [enabled, readiness]);
  return <ImageReadiness.Provider value={enabled ? readiness : parent}>{children}</ImageReadiness.Provider>;
}

