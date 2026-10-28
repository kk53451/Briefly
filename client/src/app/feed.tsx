import { router, useLocalSearchParams } from "expo-router";
import { StyleSheet, View } from "react-native";
import Head from "../ui/Head";
import { Copy } from "../ui/common";
import { FeedKitIcon } from "../ui/FeedHeader";
import { MotionChange, MotionPressable as Pressable } from "../ui/motion";
import { FeedDeck } from "../ui/FeedDeck";
import { followingStories, recommendedStories } from "../data/feed-catalog";

export default function Feed() {
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  const following = tab === "following";
  return <View style={styles.page}>
    <Head><title>{following ? "팔로잉" : "추천"} 피드 · Briefly</title></Head>
    <View style={styles.header}>
      <View style={{ width: 40 }} />
      <View style={styles.tabs}>{[true, false].map(value => <Pressable key={String(value)} accessibilityRole="tab" accessibilityLabel={value ? "팔로잉" : "추천"} aria-selected={value === following} accessibilityState={{ selected: value === following }} onPress={() => router.setParams({ tab: value ? "following" : "for-you" })} style={styles.tab}><Copy weight={500} style={{ opacity: value === following ? 1 : 0.5 }}>{value ? "팔로잉" : "추천"}</Copy></Pressable>)}</View>
      <Pressable accessibilityRole="button" accessibilityLabel="알림 확인" onPress={() => router.push("/notifications")} style={styles.bell}><FeedKitIcon name="bell" /></Pressable>
    </View>
    <MotionChange changeKey={following} distance={0} style={{ flex: 1, minHeight: 0 }} testID="feed-content-motion">
      <FeedDeck key={following ? "following" : "for-you"} stories={following ? followingStories : recommendedStories} />
    </MotionChange>
  </View>;
}
const styles = StyleSheet.create({
  page: { flex: 1, minHeight: 0, backgroundColor: "#171717", overflow: "hidden" },
  header: { height: 52, flexShrink: 0, flexDirection: "row", backgroundColor: "#171717" },
  tabs: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 24 },
  tab: { minHeight: 44, minWidth: 57, alignItems: "center", justifyContent: "center" },
  bell: { width: 40, height: 52, justifyContent: "center" },
});
