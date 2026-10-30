import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useState, useSyncExternalStore } from "react";
import { useFonts } from "expo-font";
import { Image } from "../ui/Image";
import { StatusBar } from "expo-status-bar";
import { Platform, StyleSheet, View } from "react-native";
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { PreferencesProvider, usePreferences } from "../state/preferences";
import { PlaybackProvider } from "../state/playback";
import { Copy, Navigation } from "../ui/common";
import { MotionProvider, useMotionPolicy } from "../ui/motion";
import Animated, { FadeIn } from "react-native-reanimated";
import { PlayerNavigator } from "../ui/PlayerNavigator";
import { CommunityProvider } from "../state/community";
import { usePathname, useGlobalSearchParams } from "expo-router";
import { PodcastMiniPlayer } from "../ui/podcast";
import { findPodcastShow, findPodcastEpisode, podcastShows } from "../data/podcasts";

const subscribeToHydration = () => () => {};

function Shell() {
  const { colors, theme } = usePreferences();
  const pathname = usePathname();
  const [entry, setEntry] = useState({ path: pathname, fromOnboarding: false });
  if (entry.path !== pathname) setEntry({ path: pathname, fromOnboarding: pathname === "/" && ["/onboarding", "/sign-in"].includes(entry.path) });
  const reduceMotion = useMotionPolicy();
  const { mini, id } = useGlobalSearchParams<{ mini?: string; id?: string }>();
  const insets = useSafeAreaInsets();
  const mounted = useSyncExternalStore(subscribeToHydration, () => true, () => false);
  const miniVisible = mounted && pathname === "/podcasts" && mini === "1";
  const backdrop = pathname === "/article-player" ? require("../../assets/figma-article/chatgpt.webp")
    : pathname === "/podcast-player" ? findPodcastEpisode(mounted ? id : undefined).cover
    : pathname === "/playlist" ? podcastShows[0].cover
    : pathname === "/show" ? findPodcastShow(mounted ? id : undefined).cover : null;
  const navigation = ["/", "/search", "/feed", "/podcasts", "/shows", "/show", "/episodes", "/settings", "/topics", "/edition", "/issues"].includes(pathname);
  return (
    <View style={[styles.outer, { backgroundColor: colors.canvas }]}>
    {backdrop && <View pointerEvents="none" style={[StyleSheet.absoluteFill, pathname === "/show" && { bottom: undefined, height: 436 + (Platform.OS === "web" ? 44 : insets.top) }]}><Image source={backdrop} contentFit="cover" blurRadius={pathname === "/podcast-player" && Platform.OS === "android" ? 12 : 50} style={StyleSheet.absoluteFill} /><View style={[StyleSheet.absoluteFill, { backgroundColor: "#00000033" }]} /></View>}
    <SafeAreaView
      style={[styles.outer, Platform.OS === "web" && { paddingTop: 44 }]}
      edges={["top", "left", "right"]}
    >
      <StatusBar style={theme === "dark" ? "light" : "dark"} />
      <View
        testID="app-shell"
        style={[styles.shell, { backgroundColor: backdrop ? "transparent" : colors.canvas }]}
      >
        <PlayerNavigator activityEnabled={false} />
        {navigation && <Animated.View entering={entry.fromOnboarding ? FadeIn.duration(600).reduceMotion(reduceMotion) : undefined}><Navigation /></Animated.View>}
        {miniVisible && <View style={{ paddingTop: 6, backgroundColor: "#000" }}><PodcastMiniPlayer /></View>}
        {!miniVisible && <SafeAreaView edges={["bottom"]} style={{ backgroundColor: "#000", ...(Platform.OS === "web" ? { height: 34 } : {}) }} />}
      </View>
    </SafeAreaView>
    </View>
  );
}
export default function RootLayout() {
  const [loaded, error] = useFonts({
    Pretendard400: require("../../assets/fonts/Pretendard-400.ttf"),
    Pretendard500: require("../../assets/fonts/Pretendard-500.ttf"),
    Pretendard600: require("../../assets/fonts/Pretendard-600.ttf"),
    Editorial500: require("../../assets/fonts/Editorial-500.ttf"),
  });
  return (
    <GestureHandlerRootView style={{ flex: 1 }}><SafeAreaProvider>
      <MotionProvider><PreferencesProvider>
        {!loaded && !error && Platform.OS !== "web" ? (
          <Copy>Briefly를 준비하고 있어요.</Copy>
        ) : (
          <CommunityProvider><PlaybackProvider>
            <Shell />
          </PlaybackProvider></CommunityProvider>
        )}
      </PreferencesProvider></MotionProvider>
    </SafeAreaProvider></GestureHandlerRootView>
  );
}
const styles = StyleSheet.create({
  outer: { flex: 1 },
  shell: { flex: 1, width: "100%", maxWidth: 960, alignSelf: "center" },
});
