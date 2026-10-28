import { type ComponentPropsWithRef, useContext, useLayoutEffect, useRef } from "react";
import { Image as ExpoImage } from "expo-image";
import { ImageReadiness } from "./ImageReady";

export type { ImageProps } from "expo-image";

export function Image(props: ComponentPropsWithRef<typeof ExpoImage>) {
  const readiness = useContext(ImageReadiness);
  const displayed = useRef<ComponentPropsWithRef<typeof ExpoImage>["source"]>(undefined);
  const finish = useRef<(() => void) | undefined>(undefined);
  useLayoutEffect(() => {
    finish.current = displayed.current === props.source ? undefined : readiness?.register();
    return () => { finish.current?.(); finish.current = undefined; };
  }, [readiness, props.source]);
  return <ExpoImage cachePolicy="memory-disk" {...props}
    loading={readiness ? "eager" : props.loading}
    onDisplay={() => { displayed.current = props.source; finish.current?.(); props.onDisplay?.(); }}
    onError={event => { displayed.current = props.source; finish.current?.(); props.onError?.(event); }} />;
}
