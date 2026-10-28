import { useState } from "react";
import { Link, router, useLocalSearchParams } from "expo-router";
import Head from "../ui/Head";
import { Image } from "../ui/Image";
import { ScrollView, StyleSheet, TextInput, View } from "react-native";
import { forYouShows, podcastEpisodeCatalog } from "../data/podcasts";
import { usePreferences } from "../state/preferences";
import { Copy, Icon } from "../ui/common";
import { MotionChange, MotionPressable } from "../ui/motion";
import { EpisodeRow, PodcastIcon, PodcastSection } from "../ui/podcast";

export default function Podcasts() {
  const { colors } = usePreferences();
  const { mini } = useLocalSearchParams<{ mini?: string }>();
  const [query, setQuery] = useState("");
  const shows = forYouShows.filter(show => show.title.includes(query.trim()));
  const episodes = podcastEpisodeCatalog.filter(episode => `${episode.title} ${episode.summary}`.includes(query.trim()));
  const resultMode = !query ? "trends" : shows.length || episodes.length ? "results" : "empty";
  return <ScrollView testID="podcast-home" contentContainerStyle={{ paddingBottom: 8 }}>
    <Head><title>팟캐스트 · Briefly</title></Head>
    <View style={styles.top}>
      <View style={[styles.search, { borderColor: "rgba(255,255,255,0.1)", backgroundColor: "rgba(31,31,31,0.6)" }]}><Icon name="search" size={20} color={colors.secondary} /><TextInput accessibilityLabel="프로그램·에피소드 검색" placeholder="프로그램, 에피소드 등" placeholderTextColor={colors.secondary} value={query} onChangeText={setQuery} style={[styles.input, { color: colors.text }]} /></View>
      <MotionPressable accessibilityRole="button" accessibilityLabel="알림" onPress={() => router.push("/notifications")} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}><PodcastIcon name="bell" /></MotionPressable>
    </View>
    <MotionChange changeKey={resultMode} distance={0} testID="podcast-results">
    <View style={{ marginTop: 12 }}><PodcastSection label="프로그램 전체 보기" onPress={() => router.push("/shows")}>{query ? "프로그램 검색 결과" : "추천 프로그램"}</PodcastSection>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.covers}>
        {shows.map(show => <Link key={show.id} href={`/show?id=${show.id}`} asChild><MotionPressable accessibilityLabel={show.title}><Image source={show.cover} style={{ width: 72, height: 72, borderRadius: 12, borderWidth: 1, borderColor: "rgba(255,255,255,0.1)" }} /></MotionPressable></Link>)}
      </ScrollView>
      {!shows.length && <Copy muted style={{ paddingHorizontal: 16 }}>일치하는 프로그램이 없어요.</Copy>}
    </View>
    {!query && <View style={{ marginTop: 12 }}><PodcastSection>계속 듣기</PodcastSection><View style={{ paddingVertical: 8 }}><EpisodeRow episode={podcastEpisodeCatalog[mini === "1" ? 7 : 0]} featured /></View></View>}
    <View style={{ marginTop: 12 }}><PodcastSection>{query ? "에피소드 검색 결과" : "새 에피소드"}</PodcastSection>{(query ? episodes : [podcastEpisodeCatalog[3]]).map(episode => <EpisodeRow key={episode.id} episode={episode} />)}{!episodes.length && <Copy muted style={{ padding: 16 }}>검색 결과가 없어요.</Copy>}</View>
    </MotionChange>
  </ScrollView>;
}
const styles = StyleSheet.create({
  top: { height: 60, paddingBottom: 8, paddingLeft: 16, paddingRight: 6, flexDirection: "row", gap: 6, alignItems: "center" },
  search: { flex: 1, height: 44, borderWidth: 1, borderRadius: 24, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  input: { minWidth: 0, maxWidth: 230, fontFamily: "Pretendard500", fontSize: 16, lineHeight: 24, height: 44, flex: 1, paddingVertical: 0 },
  covers: { paddingHorizontal: 16, paddingVertical: 8, gap: 12 },
});

