import { Link } from "expo-router";
import Head from "../ui/Head";
import { Image } from "../ui/Image";
import { ScrollView, View, useWindowDimensions } from "react-native";
import { suggestedShows } from "../data/podcasts";
import { Copy } from "../ui/common";
import { MotionPressable } from "../ui/motion";
import { PodcastHeader, PodcastSection } from "../ui/podcast";

export default function Shows() {
  const { width } = useWindowDimensions();
  const cardWidth = (Math.min(width || 375, 960) - 47) / 2;
  return <View style={{ flex: 1 }}><Head><title>새 프로그램과 시즌 · Briefly</title></Head><PodcastHeader title="새 프로그램과 시즌" /><ScrollView contentContainerStyle={{ paddingBottom: 8 }}>
    <PodcastSection>추천</PodcastSection>
    <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 15, rowGap: 12, paddingHorizontal: 16, paddingVertical: 8 }}>
      {suggestedShows.map(show => <Link key={show.id} href={`/show?id=${show.id}`} asChild><MotionPressable accessibilityLabel={show.title} style={{ width: cardWidth }}>
        <Image source={show.cover} style={{ width: "100%", aspectRatio: 1, borderRadius: 12 }} />
        <Copy weight={600} numberOfLines={1} style={{ fontSize: 16, lineHeight: 24, marginTop: 4 }}>{show.title}</Copy>
      </MotionPressable></Link>)}
    </View>
  </ScrollView></View>;
}

