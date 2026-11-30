import { Link } from "expo-router";
import { View } from "react-native";
import { Copy, Header } from "../ui/common";
export default function NotFound() {
  return (
    <View>
      <Header back />
      <View style={{ padding: 24, gap: 16 }}>
        <Copy accessibilityRole="header">페이지를 찾을 수 없어요.</Copy>
        <Link href="/">오늘의 회차로 돌아가기</Link>
      </View>
    </View>
  );
}
