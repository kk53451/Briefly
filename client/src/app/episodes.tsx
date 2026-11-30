import { useLocalSearchParams } from "expo-router";
import Head from "../ui/Head";
import { ScrollView, View } from "react-native";
import { findPodcastShow, podcastEpisodes } from "../data/podcasts";
import { EpisodeRow, PodcastHeader, PodcastSection } from "../ui/podcast";
export default function Episodes() {
  const { show: id } = useLocalSearchParams<{ show?: string }>();
  const show = findPodcastShow(id ?? "curiosity");
  return <View style={{ flex: 1 }}><Head><title>에피소드 · {show.title}</title></Head><PodcastHeader title={show.title} earth /><ScrollView contentContainerStyle={{ paddingBottom: 8 }}><PodcastSection>에피소드</PodcastSection>{podcastEpisodes.map(episode => <EpisodeRow key={episode.id} episode={episode} />)}</ScrollView></View>;
}
