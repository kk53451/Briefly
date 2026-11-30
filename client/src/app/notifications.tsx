import { router } from "expo-router";
import { View } from "react-native";
import { SvgXml } from "react-native-svg";
import { Copy } from "../ui/common";
import { CommunityHeader, kit } from "../ui/CommunityParts";
import { MotionPressable } from "../ui/motion";
import { notificationsDark } from "../data/community-art";

export default function Notifications() {
  return <View style={{ flex: 1 }}><CommunityHeader title="활동" right={<Copy style={{ paddingRight: 8, color: "#FFFFFF4D", fontSize: 14, lineHeight: 20 }}>모두 읽기</Copy>} />
    <View style={{ position: "absolute", top: 165, alignSelf: "center" }}><SvgXml xml={notificationsDark} width={236} height={230} /></View>
    <View style={{ position: "absolute", top: 424, alignSelf: "center", alignItems: "center", gap: 12 }}><Copy style={{ fontSize: 14, lineHeight: 20 }}>아직 알림이 없습니다</Copy><MotionPressable accessibilityRole="button" onPress={() => router.push("/notification-settings")} style={{ height: 40, paddingHorizontal: 16, borderRadius: 24, borderWidth: 1, borderColor: kit.border, backgroundColor: "#FFFFFF05", justifyContent: "center" }}><Copy weight={500}>알림 관리</Copy></MotionPressable></View>
  </View>;
}
