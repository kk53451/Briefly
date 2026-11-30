import { Image } from "../ui/Image";
import { ScrollView, View } from "react-native";
import { Copy } from "../ui/common";
import { CommunityHeader, EditorialTitle, KitSwitch, kit } from "../ui/CommunityParts";
import { useCommunity } from "../state/community";
import { publishers } from "../data/community";

export default function NotificationSettings() {
  const { notifications, toggleNotification, ready } = useCommunity();
  return <ScrollView contentContainerStyle={{ paddingBottom: 12 }}><CommunityHeader />
    <EditorialTitle style={{ paddingHorizontal: 16, paddingVertical: 8 }}>알림</EditorialTitle>
    <Copy style={{ paddingHorizontal: 16, paddingVertical: 8, color: kit.secondary }}>소식을 받을 언론사를 선택하세요</Copy>
    <View style={{ paddingHorizontal: 16, paddingTop: 12, gap: 8 }}>{publishers.map(p => <View key={p.id} style={{ height: 56, paddingHorizontal: 12, backgroundColor: "#000", borderRadius: 12, flexDirection: "row", alignItems: "center", gap: 8 }}><Image source={p.image} style={{ width: 32, height: 32, borderRadius: 16 }} /><Copy style={{ flex: 1 }}>{p.name}</Copy><KitSwitch label={`${p.name} 알림`} disabled={!ready} value={notifications.includes(p.id)} onChange={() => toggleNotification(p.id)} /></View>)}</View>
  </ScrollView>;
}
