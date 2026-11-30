import { PropsWithChildren, useState } from "react";
import { router } from "expo-router";
import { Image } from "../ui/Image";
import { ScrollView, StyleSheet, View, ViewStyle } from "react-native";
import { SvgXml } from "react-native-svg";
import { Copy } from "../ui/common";
import { KitIcon, ServiceMessage, kit } from "../ui/CommunityParts";
import { MotionPressable, SlidingSelection } from "../ui/motion";
import { usePreferences } from "../state/preferences";
import { avatars } from "../data/community";
import { googleLogo } from "../data/community-art";
import { communityVectors } from "../data/community-vectors";
import { edition } from "../data/catalog";

export default function Settings() {
  const { mode, setMode, ready, saved } = usePreferences();
  const [message, setMessage] = useState("");
  const row = (label: string, icon: keyof typeof communityVectors, onPress: () => void, line = false) => <MotionPressable key={label} accessibilityRole="button" onPress={onPress} style={{ height: 56, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", gap: 8, borderBottomWidth: line ? 1 : 0, borderColor: kit.border }}><KitIcon name={icon} /><Copy style={{ flex: 1 }}>{label}</Copy><KitIcon name="chevron" /></MotionPressable>;
  return <ScrollView contentContainerStyle={{ paddingBottom: 18 }}>
    {/* 8201:29538: original greeting, source date and weather preview. */}
    <View style={{ height: 80, paddingHorizontal: 16, paddingTop: 12, flexDirection: "row", justifyContent: "space-between" }}><View><Copy weight={500} style={{ fontSize: 20, lineHeight: 32 }}>좋은 아침이에요</Copy><Copy style={{ fontSize: 14, lineHeight: 20, color: kit.secondary }}>2월 28일 화요일</Copy></View><View style={{ marginTop: 4, width: 109, height: 44, borderRadius: 24, borderWidth: 1, borderColor: kit.border, paddingHorizontal: 15, flexDirection: "row", alignItems: "center", gap: 8 }}><Copy weight={600} style={{ width: 41 }}>36°C</Copy><Copy style={{ width: 28, height: 28, fontSize: 16, lineHeight: 28 }}>⛅️</Copy></View></View>
    <MotionPressable accessibilityRole="button" accessibilityLabel="시안 프로필 Trung" onPress={() => setMessage("시안에 표시된 프로필입니다. 실제 계정은 연결되어 있지 않습니다.")} style={{ marginTop: 16, height: 88, paddingHorizontal: 16, paddingVertical: 12, flexDirection: "row", alignItems: "center", gap: 8 }}><Image source={avatars.trung} style={{ width: 64, height: 64 }} /><View style={{ gap: 4 }}><Copy weight={500} style={{ fontSize: 20, lineHeight: 32 }}>Trung</Copy><View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><SvgXml xml={googleLogo} width={16} height={16} /><Copy style={{ fontSize: 14, lineHeight: 20 }}>info.trungluu@gmail.com</Copy></View></View></MotionPressable>
    <Copy style={sectionLabel}>일반</Copy>
    <View style={{ padding: 16, paddingTop: 8, gap: 8 }}>
      <Card>{row("저장한 세션", "bookmark", () => { if (saved.includes("chatgpt")) { router.push("/article"); return; } if (saved.includes("bitcoin")) { router.push("/stories/bitcoin"); return; } const issues = edition.issues.filter(issue => saved.includes(`${edition.id}:${issue.id}`)); if (issues.length) router.push(`/issues/${issues[0].id}`); else setMessage("저장한 세션이 없습니다."); })}</Card>
      <Card>{row("활동", "bell", () => router.push("/notifications"))}</Card>
      <Card style={{ height: 104, padding: 16, gap: 12 }}><View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><KitIcon name="palette" /><Copy>화면 모드</Copy></View><SlidingSelection index={["light", "dark", "system"].indexOf(mode)} count={3} color={kit.surface} inset={4} indicatorStyle={{ backgroundColor: kit.surface, borderWidth: 0, borderRadius: 6 }} style={{ height: 36, flexDirection: "row", padding: 4, borderWidth: 1, borderColor: kit.border, backgroundColor: "#FFFFFF1A", borderRadius: 8 }}>{(["light", "dark", "system"] as const).map((value, i) => <MotionPressable key={value} accessibilityRole="button" aria-pressed={mode === value} accessibilityState={{ selected: mode === value, disabled: !ready }} disabled={!ready} onPress={() => setMode(value)} style={{ flex: 1, justifyContent: "center", alignItems: "center", borderRadius: 6, backgroundColor: "transparent" }}><Copy style={{ fontSize: 14, lineHeight: 20, color: mode === value ? "#fff" : kit.secondary }}>{["라이트", "다크", "시스템"][i]}</Copy></MotionPressable>)}</SlidingSelection></Card>
    </View>
    <Copy style={[sectionLabel, { marginTop: 4 }]}>설정</Copy>
    <Card style={{ marginHorizontal: 16, marginTop: 8 }}>{row("이용 방법", "question", () => router.push("/welcome"), true)}{row("문의하기", "headphones", () => setMessage("문의 서비스가 아직 연결되지 않았습니다."), true)}{row("개인정보 및 안전", "shield", () => setMessage("현재 선택한 주제와 읽기 설정은 이 기기에 저장됩니다. 실제 계정·인증·푸시 서비스는 연결되어 있지 않습니다."))}</Card>
    <ServiceMessage message={message} onClose={() => setMessage("")} />
  </ScrollView>;
}
function Card({ children, style }: PropsWithChildren<{ style?: ViewStyle }>) { return <View style={[{ borderRadius: 16, overflow: "hidden", backgroundColor: kit.surface }, style]}>{children}<View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderWidth: 1, borderColor: kit.border, borderRadius: 16 }]} /></View>; }
const sectionLabel = { marginTop: 12, paddingVertical: 4, paddingHorizontal: 16, fontSize: 14, lineHeight: 20, color: kit.secondary };
