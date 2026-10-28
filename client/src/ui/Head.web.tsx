import { PropsWithChildren } from "react";
import { useIsFocused } from "expo-router";
// React's metadata hoisting also works during Expo's static render.
export default function Head({ children }: PropsWithChildren) {
  const focused = useIsFocused();
  return focused ? <>{children}</> : null;
}
