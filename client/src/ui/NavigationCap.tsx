import { StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";

// Approved kit cap: I8201_25549_6203_48866.svg (375 × 52).
// Keep each 52px edge at its original size as the navigation grows wider.
// The black corners wrap the content above the bar, so this is not a radius
// applied to the bar itself. The original SVG clips the path at y=52.
const edge = "M51.2 52.2C33.2783 52.2 24.3175 52.2 17.4723 48.7122C11.4511 45.6443 6.55574 40.7489 3.48779 34.7277C0 27.8825 0 18.9217 0 1V52.2H51.2Z";

export function NavigationCap() {
  return (
    <View pointerEvents="none" accessible={false} style={styles.cap}>
      <Svg width={52} height={52} viewBox="0 0 52 52">
        <Path d={edge} fill="#000" />
      </Svg>
      <Svg width={52} height={52} viewBox="0 0 52 52" style={styles.right}>
        <Path d={edge} fill="#000" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  cap: {
    position: "absolute",
    top: -52,
    left: 0,
    right: 0,
    height: 52,
    flexDirection: "row",
    justifyContent: "space-between",
    overflow: "hidden",
  },
  right: { transform: [{ scaleX: -1 }] },
});
