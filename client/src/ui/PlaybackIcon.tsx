import Svg, { Path } from "react-native-svg";
import { MotionChange } from "./motion";

// Fixed drawing bounds avoid font baseline/padding differences. The play
// triangle's visual mass and both pause bars are centered at (12, 12).
export default function PlaybackIcon({ playing, color }: { playing: boolean; color: string }) {
  return <MotionChange changeKey={playing} distance={0} style={{ width: 24, height: 24 }} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden><Svg width={24} height={24} viewBox="0 0 24 24" fill={color}
    pointerEvents="none" accessible={false} aria-hidden focusable={false}>
    <Path d={playing ? "M6 3H10V21H6ZM14 3H18V21H14Z" : "M7 3L22 12L7 21Z"} />
  </Svg></MotionChange>;
}
