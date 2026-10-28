import { router } from "expo-router";
import { StyleSheet, View } from "react-native";
import { SvgXml } from "react-native-svg";
import { feedIcons } from "../data/feed-assets";
import { Copy } from "./common";
import { MotionPressable as Pressable } from "./motion";

export function FeedKitIcon({ name, size = 24 }: { name: keyof typeof feedIcons; size?: number }) {
  return <SvgXml xml={feedIcons[name]} width={size} height={size} />;
}

// 8201:26066. The surrounding shell supplies the real safe area (44px on web).
export function FeedHeader() {
  return <View style={styles.header}>
    <View style={styles.searchArea}><Pressable accessibilityRole="button" accessibilityLabel="뉴스 검색" onPress={() => router.push("/search")} style={styles.search}><View style={{ opacity: 0.5 }}><FeedKitIcon name="search" size={20} /></View><Copy style={{ color: "rgba(255,255,255,0.5)" }} weight={500}>둘러보기</Copy></Pressable></View>
    <View style={styles.tools}>
      <Pressable accessibilityRole="button" accessibilityLabel="읽기 설정" hitSlop={10} onPress={() => router.push("/reading-settings")} style={styles.tool}><Copy style={{ fontFamily: "Editorial500", fontSize: 20 }}>Aa</Copy></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="알림 확인" hitSlop={10} onPress={() => router.push("/notifications")} style={styles.tool}><FeedKitIcon name="bell" /></Pressable>
    </View>
  </View>;
}
const styles = StyleSheet.create({
  header: { height: 60, paddingBottom: 8, flexDirection: "row", alignItems: "center" },
  searchArea: { flex: 1, paddingHorizontal: 16, paddingVertical: 4 },
  search: { height: 44, borderRadius: 24, borderWidth: 1, borderColor: "rgba(255,255,255,0.1)", backgroundColor: "rgba(31,31,31,0.6)", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  tools: { flexDirection: "row", gap: 16, paddingRight: 16, height: 52, alignItems: "center" },
  tool: { width: 24, height: 24, alignItems: "center", justifyContent: "center" },
});
