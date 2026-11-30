import { useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { allFeedStories } from "../../data/feed-catalog";
import { ArticleScreen } from "../../ui/ArticleScreen";
import { Copy, Header } from "../../ui/common";
import Head from "../../ui/Head";

export function generateStaticParams() { return allFeedStories.map(story => ({ id: story.id })); }
export default function Story() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const story = allFeedStories.find(item => item.id === id);
  if (!story) return <View><Header back title="기사" /><Copy>이 기사를 찾을 수 없습니다.</Copy></View>;
  return <><Head><title>{story.title} · Briefly</title></Head><ArticleScreen article={{ id: story.id, title: story.title, publisher: story.publisher, logo: story.logo, date: story.time, image: story.image, paragraphs: story.paragraphs, audioHref: null }} /></>;
}
