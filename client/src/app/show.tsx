import { router, useLocalSearchParams } from "expo-router";
import Head from "../ui/Head";
import { Image } from "../ui/Image";
import { ScrollView, View } from "react-native";
import { findPodcastShow, podcastEpisodes } from "../data/podcasts";
import { Copy, IconButton } from "../ui/common";
import { MotionPressable } from "../ui/motion";
import { EpisodeRow, PodcastIcon, PodcastSection, usePodcastConnection } from "../ui/podcast";


export default function Show() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const show = findPodcastShow(id);
  const connection = usePodcastConnection();
  return <ScrollView contentContainerStyle={{ paddingBottom: 8 }}><Head><title>{show.title} · Briefly</title></Head>
    <View style={{ height: 436 }}>
      <View style={{ position: "absolute", top: 4, left: 6, zIndex: 1 }}><IconButton name="back" label="프로그램 목록" color="#0f0f10" onPress={() => router.canGoBack() ? router.back() : router.replace("/shows")} /></View>
      <Image source={show.cover} style={{ alignSelf: "center", width: 180, height: 180, borderRadius: 12, marginTop: 32 }} />
      <Copy style={{ fontSize: 12, lineHeight: 16, marginTop: 24, color: "#fff", textAlign: "center" }}>{show.publisher}</Copy>
      <Copy weight={600} numberOfLines={1} style={{ fontSize: 24, lineHeight: 32, textAlign: "center", color: "#fff", marginTop: 4, marginHorizontal: 16 }}>{show.title}</Copy>
      <MotionPressable accessibilityRole="button" accessibilityLabel="최신 에피소드 재생" onPress={connection.showError} style={{ backgroundColor: "#000", borderWidth: 1, borderColor: "#ffffff33", borderRadius: 16, width: 295, maxWidth: "90%", height: 48, marginTop: 18, alignSelf: "center", justifyContent: "center", alignItems: "center", flexDirection: "row", gap: 8 }}><PodcastIcon name="triangle" size={20} /><Copy weight={500} style={{ color: "#fff", fontSize: 16, lineHeight: 24 }}>최신 에피소드</Copy></MotionPressable>
      <Copy numberOfLines={2} style={{ color: "#fff", fontSize: 14, lineHeight: 20, textAlign: "center", marginTop: 18, marginHorizontal: 26 }}>샴페인, 사탄주의, 스톤월 항쟁, 혼돈 이론이 궁금했던 적이 있다면</Copy>
    </View>
    <View style={{ paddingTop: 8, backgroundColor: "#171717" }}><MotionPressable accessibilityRole="button" accessibilityLabel="에피소드 전체 보기" hitSlop={8} onPress={() => router.push(`/episodes?show=${show.id}`)}><PodcastSection>에피소드</PodcastSection></MotionPressable>{podcastEpisodes.map(episode => <EpisodeRow key={episode.id} episode={episode} />)}</View>
    {connection.dialog}
  </ScrollView>;
}

