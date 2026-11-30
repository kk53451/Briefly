import { router } from "expo-router";
import { View } from "react-native";
import Home from "./index";
import { ReadingSettings } from "../ui/ReadingSettings";

export default function ReadingPreferences() {
  return <View style={{ flex: 1 }}><Home /><ReadingSettings open onClose={() => router.canGoBack() ? router.back() : router.replace("/")} /></View>;
}
