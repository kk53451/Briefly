import { type Ref, useCallback, useImperativeHandle, useRef, useState } from "react";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { Keyboard, KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from "react-native";
import { SvgXml } from "react-native-svg";
import { Copy } from "../ui/common";
import { EditorialTitle, ServiceMessage, kit } from "../ui/CommunityParts";
import { MotionPressable } from "../ui/motion";
import { appleLogo, facebookLogo, googleLogo } from "../data/community-art";
import { SignInButton, type SignInPhase } from "../ui/SignInButton";

export default function SignIn() {
  const { preview } = useLocalSearchParams<{ preview?: string }>();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const action = useRef<{ submit: () => void }>(null);
  const unavailable = () => setError("인증 서비스가 연결되어 있지 않아 로그인할 수 없습니다. 입력한 정보는 저장하거나 전송하지 않았습니다.");
  function submit() {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setError("이메일 주소를 확인해 주세요."); return; }
    if (!password) { setError("비밀번호를 입력해 주세요."); return; }
    unavailable();
  }
  return <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ minHeight: 734, flexGrow: 1 }}>
      {/* 8201:27520, 27523: source y minus the shell's 44px status inset. */}
      <View style={{ marginTop: 60, paddingHorizontal: 16, gap: 8 }}><EditorialTitle>안녕하세요!</EditorialTitle><Copy style={{ color: kit.secondary }}>뉴스 계정으로 로그인하세요.</Copy></View>
      <View style={{ marginTop: 48, paddingHorizontal: 20, paddingVertical: 16, gap: 12 }}>
        {[{ name: "Facebook", logo: facebookLogo.replace(/fill="(?:black|#000000|#000)"/g, 'fill="white"'), background: kit.blue, color: "#fff" }, { name: "Apple", logo: appleLogo, background: "#fff", color: "#0F0F10" }, { name: "Google", logo: googleLogo, background: kit.surface, color: "#fff" }].map(provider => <MotionPressable key={provider.name} accessibilityRole="button" accessibilityLabel={`${provider.name}로 계속`} onPress={unavailable} style={{ height: 48, borderRadius: 12, borderWidth: 1, borderColor: kit.border, backgroundColor: provider.background, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 }}><SvgXml xml={provider.logo} width={24} height={24} /><Copy weight={500} style={{ color: provider.color }}>{provider.name}로 계속</Copy></MotionPressable>)}
      </View>
      <View style={{ marginTop: 12, marginHorizontal: 20, flexDirection: "row", alignItems: "center", gap: 12, height: 20 }}><View style={{ height: 1, flex: 1, backgroundColor: "#FFFFFF33" }} /><Copy style={{ color: "#FFFFFF4D", fontSize: 14, lineHeight: 20 }}>또는</Copy><View style={{ height: 1, flex: 1, backgroundColor: "#FFFFFF33" }} /></View>
      <View style={{ marginTop: 12, paddingHorizontal: 20, gap: 8, paddingVertical: 4 }}>
        <TextInput accessibilityLabel="이메일" placeholder="이메일" placeholderTextColor={kit.secondary} value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" style={inputStyle} />
        <TextInput accessibilityLabel="비밀번호" placeholder="비밀번호" placeholderTextColor={kit.secondary} value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" returnKeyType="done" onSubmitEditing={() => action.current?.submit()} style={inputStyle} />
      </View>
      <View style={{ padding: 16, paddingHorizontal: 20, gap: 16, alignItems: "stretch" }}><SignInAction ref={action} preview={preview} onSubmit={submit} /><MotionPressable accessibilityRole="button" onPress={() => setError("비밀번호 재설정 서비스가 아직 연결되지 않았습니다.")} style={{ alignSelf: "center" }}><Copy style={{ fontSize: 14, lineHeight: 20, color: kit.secondary }}>비밀번호 찾기</Copy></MotionPressable></View>
      <View style={{ marginTop: "auto", minHeight: 44, backgroundColor: "#000", borderTopWidth: 1, borderColor: kit.border, paddingTop: 12, flexDirection: "row", gap: 12, justifyContent: "center" }}><Copy style={{ color: kit.secondary, fontSize: 14, lineHeight: 20 }}>아직 계정이 없으신가요?</Copy><MotionPressable accessibilityRole="button" onPress={() => setError("회원가입 서비스가 아직 연결되지 않았습니다.")}><Copy weight={600} style={{ color: kit.blue, fontSize: 14, lineHeight: 20 }}>회원가입</Copy></MotionPressable></View>
    </ScrollView>
    <ServiceMessage message={error} onClose={() => setError("")} />
  </KeyboardAvoidingView>;
}

// Keep request state local so starting the button cannot render the whole form.
function SignInAction({ preview, onSubmit, ref }: { preview?: string; onSubmit: () => void; ref: Ref<{ submit: () => void }> }) {
  const [phase, setPhase] = useState<SignInPhase>(preview === "complete" ? "success" : "idle");
  // Only the explicit visual preview simulates a response. Real authentication
  // can drive these same phases when it is connected.
  useFocusEffect(useCallback(() => {
    if (preview !== "motion") return;
    if (phase === "loading") {
      const response = setTimeout(() => setPhase("success"), 1100);
      return () => clearTimeout(response);
    }
    if (phase === "success") {
      const complete = setTimeout(() => router.replace("/"), 1100);
      return () => clearTimeout(complete);
    }
  }, [phase, preview]));
  const submit = useCallback(() => {
    if (phase !== "idle") return;
    if (preview === "motion") { Keyboard.dismiss(); setPhase("loading"); }
    else onSubmit();
  }, [phase, preview, onSubmit]);
  useImperativeHandle(ref, () => ({ submit }), [submit]);
  return <SignInButton phase={phase} onPress={submit} />;
}
const inputStyle = { height: 48, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: kit.border, backgroundColor: kit.surface, color: "#fff", fontFamily: "Pretendard400", fontSize: 16, lineHeight: 24 };
