import { useEffect, useRef, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { Image } from "../ui/Image";
import { ScrollView, StyleSheet, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import Head from "../ui/Head";
import { Copy } from "../ui/common";
import { FeedHeader, FeedKitIcon } from "../ui/FeedHeader";
import { MotionChange, MotionPressable as Pressable, useMotionPolicy } from "../ui/motion";
import { usePreferences } from "../state/preferences";
import { HomeCategoryPager } from "../ui/HomeCategoryPager";
import { feedImages as image } from "../data/feed-assets";
import { categoryStories, FeedStory, headlineTitles, news } from "../data/feed-catalog";

const topics = [
  { value: "hot", label: "인기" },
  { value: "recent", label: "최신" },
  { value: "world", label: "세계" },
  { value: "sports", label: "스포츠" },
  { value: "science", label: "과학" },
  { value: "health", label: "건강" },
];
const categoryOrder = ["hot", "recent", "business", "world", "culture", "sports", "science", "health"];
export default function Home() {
  const { view } = useLocalSearchParams<{ view?: string }>();
  const selected = view === "grid" ? "hot" : view && (topics.some(t => t.value === view) || view === "business" || view === "culture") ? view : "hot";
  const tabWidths = [55, 55, 46, 44, 63, 51];
  const { colors } = usePreferences();
  const reduceMotion = useMotionPolicy();
  const [topicCenters, setTopicCenters] = useState<Record<string, number>>({});
  const selectedCenter = topicCenters[selected];
  const indicatorX = useSharedValue(0);
  const indicatorReady = useRef(false);
  useEffect(() => {
    if (selectedCenter === undefined) return;
    const x = selectedCenter - 12;
    indicatorX.set(indicatorReady.current ? withTiming(x, { duration: 200, easing: Easing.out(Easing.cubic), reduceMotion }) : x);
    indicatorReady.current = true;
  }, [selectedCenter, indicatorX, reduceMotion]);
  const indicatorStyle = useAnimatedStyle(() => ({ transform: [{ translateX: indicatorX.get() }] }));
  const grid = view === "grid";
  const lastHotGrid = useRef(grid);
  useEffect(() => { if (selected === "hot") lastHotGrid.current = grid; }, [grid, selected]);
  const hotGrid = selected === "hot" ? grid : lastHotGrid.current;
  return <View style={styles.page}>
    <Head><title>홈 · Briefly</title></Head>
    <FeedHeader />
    <View style={styles.topicRow}>
      <Pressable accessibilityRole="button" accessibilityLabel={grid ? "대표 카드로 보기" : "그리드로 보기"} onPress={() => router.setParams({ view: grid ? "hot" : "grid" })} style={styles.layoutButton}><FeedKitIcon name="list" /></Pressable>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.topics}>
        {topics.map((tab, index) => <Pressable key={tab.value} accessibilityRole="tab" accessibilityLabel={tab.label + " 뉴스"} aria-selected={selected === tab.value} accessibilityState={{ selected: selected === tab.value }} onPress={() => router.setParams({ view: tab.value })} onLayout={({ nativeEvent: { layout } }) => {
          const key = tab.value, center = layout.x + layout.width / 2;
          setTopicCenters(current => current[key] === center ? current : { ...current, [key]: center });
        }} style={[styles.topic, { minWidth: tabWidths[index] }]}>
          <Copy weight={selected === tab.value ? 600 : 500} style={{ opacity: selected === tab.value ? 1 : 0.68 }}>{tab.label}</Copy>
        </Pressable>)}
        <Animated.View testID="home-topic-indicator" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.topicIndicator, { backgroundColor: colors.text, opacity: selectedCenter === undefined ? 0 : 1 }, indicatorStyle]} />
      </ScrollView>
    </View>
    <HomeCategoryPager pageKey={selected ?? "hot"} order={categoryOrder.indexOf(selected ?? "hot")}
      featuredLayout={selected === "hot" && !grid}
      renderPage={category => <CategoryContent selected={category} grid={category === "hot" && hotGrid} />} />
  </View>;
}
function CategoryContent({ selected, grid }: { selected: string; grid: boolean }) {
  return <MotionChange changeKey={grid} testID="home-content-motion">
      {selected === "hot" && (grid ? <GridNews /> : <FeaturedNews />)}
      {selected === "recent" && <RecentNews />}
      {selected === "world" && <WorldNews />}
      {selected === "sports" && <SportsNews />}
      {!["hot", "recent", "world", "sports"].includes(selected) && categoryStories[selected] && <View style={{ padding: 16, gap: 12 }}>{categoryStories[selected].map(story => <CompactCard key={story.id} story={story} />)}</View>}
      </MotionChange>
  ;
}
function Publisher({ story }: { story: FeedStory }) {
  return <View style={styles.publisher}><Image source={story.logo} style={styles.logo} /><Copy weight={500} style={styles.publisherName}>{story.publisher}</Copy><Copy weight={500} style={styles.meta}>{story.time}</Copy></View>;
}
function FeaturedNews() {
  return <>
    <View style={styles.greeting}><View><Copy weight={600} style={{ fontSize: 20, lineHeight: 32 }}>좋은 아침이에요</Copy><Copy weight={500} style={{ fontSize: 14, lineHeight: 20, opacity: 0.5 }}>2월 28일 화요일</Copy></View><View style={styles.weather}><Copy weight={600}>36°C</Copy><Copy style={{ fontSize: 24, lineHeight: 28 }}>⛅️</Copy></View></View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.heroTrack}>
      {[news.seats, { ...news.housing, image: image.desertHouse, publisher: "COINDESK", logo: image.coindesk, time: "5:02" }].map(story => <Pressable key={story.id} accessibilityRole="link" accessibilityLabel={`${story.title} 읽기`} onPress={() => router.push(story.href)} style={styles.heroCard}>
        <Image source={story.image} contentFit="cover" style={styles.heroImage} />
        <Publisher story={story} />
        <Copy weight={600} numberOfLines={2} style={{ height: 48, marginTop: 8 }}>{story.title}</Copy>
        <Copy numberOfLines={3} style={styles.heroSummary}>{story.summary}</Copy>
      </Pressable>)}
    </ScrollView>
    <View style={{ paddingHorizontal: 16, paddingVertical: 8, gap: 12 }}><CompactCard story={news.dementia} />{categoryStories.hot.filter(story => ![news.seats.id, news.housing.id, news.dementia.id].includes(story.id)).map(story => <CompactCard key={story.id} story={story} />)}</View>
  </>;
}
function CompactCard({ story, tall = false }: { story: FeedStory; tall?: boolean }) {
  return <Pressable accessibilityRole="link" accessibilityLabel={`${story.title} 읽기`} onPress={() => router.push(story.href)} style={[styles.compact, { height: tall ? 152 : 128 }]}>
    <Publisher story={story} />
    <View style={styles.compactContent}><Copy weight={600} style={{ flex: 1 }} numberOfLines={tall ? 4 : 3}>{story.title}</Copy><Image source={story.image} contentFit="cover" style={styles.thumbnail} /></View>
  </Pressable>;
}
function GridNews() {
  return <View style={styles.grid}>
    <CompactCard story={news.housing} />
    <View style={styles.gridRow}>{[news.arts, news.electric].map(story => <Pressable key={story.id} accessibilityRole="link" accessibilityLabel={`${story.title} 읽기`} onPress={() => router.push(story.href)} style={styles.gridCard}>
      <Publisher story={story} /><Image source={story.image} contentFit="cover" style={styles.gridImage} /><Copy weight={600}>{story.title}</Copy>
    </Pressable>)}</View>
    <CompactCard story={news.travel} tall />
    {categoryStories.hot.filter(story => ![news.housing.id, news.arts.id, news.electric.id, news.travel.id].includes(story.id)).map(story => <CompactCard key={story.id} story={story} />)}
  </View>;
}
function RecentNews() {
  const rows = categoryStories.recent;
  return <View style={styles.timeline}>
    {rows.map((story, i) => <View key={story.id} style={[styles.timelineItem, { height: [160, 178, 180][i] ?? 160 }]}>
      <View style={styles.timelineDot} />
      <Pressable accessibilityRole="link" accessibilityLabel={`${story.title} 읽기`} onPress={() => router.push(story.href)} style={{ paddingHorizontal: 16 }}><Publisher story={story} /><Copy weight={600} style={{ marginTop: 4, height: 48 }} numberOfLines={2}>{story.title}</Copy></Pressable>
      {i === 1 ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.eclipseImages}>{[image.planeMoon, image.airlinePassengers, image.statueOfLiberty, image.planeWindow, image.airlineCabin].map((source, index) => <Image key={index} source={source} style={{ width: 64, height: 64, borderRadius: 8 }} />)}</ScrollView> : <Copy numberOfLines={i === 0 ? 3 : 4} style={styles.timelineSummary}>{story.summary}</Copy>}
    </View>)}
  </View>;
}
function WorldNews() {
  return <View style={{ paddingTop: 11 }}>
    <Pressable accessibilityRole="link" accessibilityLabel={`${news.tesla.title} 읽기`} onPress={() => router.push(news.tesla.href)} style={styles.worldLead}>
      <Publisher story={news.tesla} /><Image source={news.tesla.image} contentFit="cover" style={styles.worldImage} /><Copy weight={600} style={{ height: 48 }} numberOfLines={2}>{news.tesla.title}</Copy><Copy numberOfLines={3} style={styles.worldSummary}>{news.tesla.summary}</Copy>
    </Pressable>
    <View style={{ marginTop: 12 }}><Copy weight={600} style={styles.sectionTitle}>주요 뉴스</Copy><View style={styles.headlines}>{headlineTitles.map((title, index) => <View key={title} style={[styles.headline, index > 0 && styles.divider]}><Copy style={{ marginRight: 7 }}>•</Copy><Copy weight={600} style={{ flex: 1 }}>{title}</Copy></View>)}</View></View>
    <View style={{ padding: 16, gap: 12 }}>{categoryStories.world.slice(1).map(story => <CompactCard key={story.id} story={story} />)}</View>
  </View>;
}
function SportsNews() {
  const [league, setLeague] = useState("EPL");
  const leagues = [{ name: "EPL", logo: image.premierLeague }, { name: "MLS", logo: image.mls }, { name: "MLB", logo: image.mlb }, { name: "NYM", logo: image.bundesliga }];
  const matches = [[{ name: "뉴캐슬", logo: image.newcastle }, { name: "토트넘", logo: image.tottenham }], [{ name: "맨시티", logo: image.manCity }, { name: "루턴", logo: image.lutonTown }], [{ name: "번리", logo: image.burnley }, { name: "브라이턴", logo: image.brighton }]];
  return <>
    <View style={styles.leagues}><Pressable accessibilityRole="button" accessibilityLabel="관심 스포츠 편집" onPress={() => router.push("/topics")} style={styles.league}><View style={styles.tuning}><FeedKitIcon name="tuning" /></View><Copy weight={500} style={styles.leagueLabel}>편집</Copy></Pressable>{leagues.map(item => <Pressable key={item.name} accessibilityRole="tab" aria-selected={league === item.name} accessibilityState={{ selected: league === item.name }} onPress={() => setLeague(item.name)} style={[styles.league, league === item.name && { backgroundColor: "#000" }]}><Image source={item.logo} style={{ width: 44, height: 44, borderRadius: 30 }} /><Copy weight={500} style={styles.leagueLabel}>{item.name}</Copy></Pressable>)}</View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.matchTrack}>{league === "EPL" ? matches.map((match, index) => <View key={index} style={styles.match}><Copy weight={500} style={styles.meta}>오늘</Copy>{match.map(team => <View key={team.name} style={styles.team}><Image source={team.logo} style={{ width: 16, height: 16 }} /><Copy weight={600} style={{ fontSize: 14, lineHeight: 20 }}>{team.name}</Copy></View>)}</View>) : <Copy style={{ paddingVertical: 30, color: "rgba(255,255,255,0.5)" }}>등록된 경기가 없습니다.</Copy>}</ScrollView>
    <View style={{ marginTop: 16 }}><Copy weight={600} style={styles.sectionTitle}>하이라이트</Copy><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.highlights}>{[news.padel, news.mercedes].map(story => <Pressable key={story.id} accessibilityRole="link" accessibilityLabel={`${story.title} 읽기`} onPress={() => router.push(story.href)} style={styles.highlight}><Image source={story.image} contentFit="cover" style={styles.highlightImage} /><Copy weight={600} style={{ marginTop: 12 }}>{story.title}</Copy></Pressable>)}</ScrollView></View>
    <View style={{ padding: 16, gap: 12 }}>{categoryStories.sports.filter(story => ![news.padel.id, news.mercedes.id].includes(story.id)).map(story => <CompactCard key={story.id} story={story} />)}</View>
  </>;
}
const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#171717" },
  topicRow: { flexDirection: "row", height: 48 }, layoutButton: { width: 56, height: 48, justifyContent: "center", alignItems: "center" },
  topics: { gap: 20, alignItems: "center", paddingRight: 16 }, topic: { minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  topicIndicator: { position: "absolute", left: 0, bottom: 6, width: 24, height: 2, borderRadius: 1 },
  greeting: { height: 64, paddingHorizontal: 16, paddingTop: 4, paddingBottom: 8, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  weather: { height: 44, paddingHorizontal: 16, borderRadius: 44, borderWidth: 1, borderColor: "rgba(255,255,255,0.1)", flexDirection: "row", alignItems: "center", gap: 8 },
  heroTrack: { gap: 12, paddingHorizontal: 16, paddingVertical: 8, marginTop: 4 },
  heroCard: { width: 319, height: 336, padding: 12, borderRadius: 16, backgroundColor: "#262626" },
  heroImage: { width: "100%", height: 156, borderRadius: 8, marginBottom: 12 },
  publisher: { height: 20, flexDirection: "row", alignItems: "center", gap: 8 }, logo: { width: 20, height: 20, borderRadius: 12 },
  publisherName: { fontSize: 12, lineHeight: 16, flex: 1 }, meta: { fontSize: 12, lineHeight: 16 },
  heroSummary: { fontSize: 14, lineHeight: 20, color: "rgba(255,255,255,0.7)", height: 64, marginTop: 4 },
  compact: { padding: 12, borderRadius: 16, backgroundColor: "#262626", gap: 12 }, compactContent: { flexDirection: "row", gap: 12, alignItems: "flex-start" }, thumbnail: { width: 72, height: 72, borderRadius: 8 },
  grid: { paddingTop: 12, paddingHorizontal: 16, gap: 12 }, gridRow: { flexDirection: "row", gap: 12 }, gridCard: { width: 164, flexShrink: 1, height: 270, backgroundColor: "#262626", borderRadius: 16, padding: 12, gap: 12 }, gridImage: { width: "100%", height: 106, borderRadius: 8 },
  timeline: { marginLeft: 23, borderLeftWidth: 1, borderLeftColor: "rgba(255,255,255,0.1)", paddingBottom: 16, gap: 16 },
  timelineItem: { paddingTop: 16 }, timelineDot: { position: "absolute", left: -5, top: 22, width: 8, height: 8, borderRadius: 4, backgroundColor: "#73D13D" },
  timelineSummary: { fontSize: 14, lineHeight: 20, marginHorizontal: 16, marginTop: 4 }, eclipseImages: { gap: 8, paddingLeft: 16, marginTop: 12 },
  worldLead: { height: 324, paddingHorizontal: 16, paddingVertical: 8, gap: 8 }, worldImage: { width: "100%", height: 156, borderRadius: 8 }, worldSummary: { height: 60, fontSize: 14, lineHeight: 20, color: "rgba(255,255,255,0.5)" },
  sectionTitle: { height: 28, paddingHorizontal: 16, paddingVertical: 4, fontSize: 14, lineHeight: 20, color: "rgba(255,255,255,0.5)" },
  headlines: { marginHorizontal: 16, marginTop: 8, borderRadius: 16, backgroundColor: "#262626", overflow: "hidden" }, headline: { padding: 8, paddingLeft: 16, flexDirection: "row", minHeight: 64 }, divider: { borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.1)" },
  leagues: { height: 116, flexDirection: "row", paddingVertical: 8 }, league: { flex: 1, height: 100, borderRadius: 16, alignItems: "center", paddingTop: 12, gap: 12 }, tuning: { width: 44, height: 44, borderRadius: 22, backgroundColor: "#333", alignItems: "center", justifyContent: "center" }, leagueLabel: { fontSize: 14, lineHeight: 20 },
  matchTrack: { paddingHorizontal: 17, paddingVertical: 8, gap: 8, height: 116 }, match: { width: 148, height: 100, borderWidth: 1, borderColor: "rgba(255,255,255,0.1)", borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12, gap: 8 }, team: { flexDirection: "row", gap: 8, alignItems: "center" },
  highlights: { paddingHorizontal: 16, paddingVertical: 8, gap: 12 }, highlight: { width: 257, height: 264, borderRadius: 16, backgroundColor: "#000", padding: 12 }, highlightImage: { width: "100%", height: 156, borderRadius: 8 },
});

