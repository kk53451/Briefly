import { router } from "expo-router";
import { ScrollView, View } from "react-native";
import { Copy } from "../ui/common";
import { EditorialTitle, KitButton, KitIcon, kit } from "../ui/CommunityParts";
import { WelcomeLogos } from "../ui/WelcomeLogos";

export default function Welcome() {
  return <ScrollView contentContainerStyle={{ flexGrow: 1, minHeight: 734, backgroundColor: kit.canvas }}>
    {/* 8201:26310 / 26312: title y99, logo rows y163 and y299. */}
    <EditorialTitle style={{ position: "absolute", top: 55, left: 0, right: 0, fontSize: 24, lineHeight: 32, textAlign: "center" }}>좋은 아침이에요!</EditorialTitle>
    <WelcomeLogos />
    <View style={{ position: "absolute", top: 455, alignSelf: "center", width: 291, gap: 12 }}>
      <EditorialTitle style={{ fontSize: 24, lineHeight: 32, fontWeight: "700", textAlign: "center" }}>손끝에서 만나는{"\n"}세상의 모든 소식.</EditorialTitle>
      <Copy style={{ textAlign: "center", color: kit.secondary }}>수백 개의 매거진과{"\n"}주요 언론사의 이야기를 만나보세요.</Copy>
    </View>
    <KitButton style={{ position: "absolute", top: 635, left: 20, right: 20, height: 56, borderRadius: 16 }} onPress={() => router.push("/onboarding?step=interests")}><Copy style={{ color: "#0F0F10" }}>시작하기</Copy><KitIcon name="arrowRight" color="#0F0F10" /></KitButton>
  </ScrollView>;
}
