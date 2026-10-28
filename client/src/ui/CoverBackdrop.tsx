import { Image } from "./Image";
import { StyleSheet, View } from "react-native";
import { cover } from "../data/catalog";
export default function CoverBackdrop() {
  return (
    <View
      style={[
        StyleSheet.absoluteFill,
        { overflow: "hidden", backgroundColor: "#17363D" },
      ]}
      pointerEvents="none"
    >
      <Image
        source={cover}
        contentFit="cover"
        blurRadius={50}
        style={{
          position: "absolute",
          top: -70,
          left: -70,
          right: -70,
          bottom: -70,
        }}
      />
      <View
        style={[StyleSheet.absoluteFill, { backgroundColor: "#00000033" }]}
      />
    </View>
  );
}
