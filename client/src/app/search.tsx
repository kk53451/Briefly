import { useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { ScrollView, StyleSheet, TextInput, View } from "react-native";
import { Image } from "../ui/Image";
import Head from "../ui/Head";
import { Copy } from "../ui/common";
import { FeedKitIcon } from "../ui/FeedHeader";
import { MotionChange, MotionPressable as Pressable } from "../ui/motion";
import { allFeedStories } from "../data/feed-catalog";

const trends = ["충전소", "음식", "해양", "건강 관리", "여가", "응급", "스포츠", "카페와 식당", "대중교통", "관광", "상점", "주유소", "숙박", "금융", "개인 교통수단"];
export default function Search() {
  const { q } = useLocalSearchParams<{ q?: string }>();
  const [query, setQuery] = useState(q || "");
  const [focused, setFocused] = useState(false);
  const term = query.trim();
  const results = allFeedStories.filter(story => `${story.title} ${story.summary} ${story.topic}`.toLocaleLowerCase().includes(term.toLocaleLowerCase()));
  return <View style={styles.page}>
    <Head><title>검색 · Briefly</title></Head>
    <View style={styles.header}><View style={styles.search}><View style={{ opacity: 0.5 }}><FeedKitIcon name="search" size={20} /></View><TextInput accessibilityLabel="뉴스 검색" placeholder="둘러보기" placeholderTextColor="rgba(255,255,255,0.5)" value={query} onChangeText={setQuery} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} style={[styles.input, focused || query ? { flex: 1 } : { width: 72 }]} />{query.length > 0 && <Pressable accessibilityRole="button" accessibilityLabel="검색어 지우기" onPress={() => setQuery("")} style={styles.clear}><Copy style={{ fontSize: 14 }}>지우기</Copy></Pressable>}</View></View>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 24 }}>
      <MotionChange changeKey={!term ? "trends" : results.length ? "results" : "empty"} distance={0} testID="search-content-motion">
      {!term ? <><Copy weight={600} style={styles.label}>인기 검색어</Copy><View style={styles.list}>{trends.map(word => <Pressable key={word} accessibilityRole="button" onPress={() => setQuery(word)} style={styles.trend}><Copy weight={500}>{word}</Copy></Pressable>)}</View></> : <><Copy weight={600} style={styles.label}>검색 결과 {results.length}개</Copy><View style={styles.list}>{results.map(story => <Pressable key={story.id} accessibilityRole="link" accessibilityLabel={`${story.title} 읽기`} onPress={() => router.push(story.href)} style={styles.result}><Copy weight={600} style={{ flex: 1 }}>{story.title}</Copy><Image source={story.image} style={styles.image} /></Pressable>)}{results.length === 0 && <Copy style={styles.empty}>검색 결과가 없습니다.</Copy>}</View></>}
      </MotionChange>
    </ScrollView>
  </View>;
}
// 8201:27739 header y44/h60; 27740 y104/h28; rows 27742…27770 h40.
const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#171717" },
  header: { height: 60, paddingHorizontal: 16, paddingTop: 4, paddingBottom: 12 },
  search: { height: 44, borderRadius: 24, backgroundColor: "rgba(31,31,31,0.6)", borderWidth: 1, borderColor: "rgba(255,255,255,0.1)", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 12 },
  input: { fontFamily: "Pretendard500", fontSize: 16, lineHeight: 24, height: 44, padding: 0, color: "#fff" },
  clear: { minWidth: 44, minHeight: 44, justifyContent: "center", alignItems: "center" },
  label: { height: 28, paddingHorizontal: 16, paddingVertical: 4, fontSize: 14, lineHeight: 20, color: "rgba(255,255,255,0.5)" },
  list: { paddingHorizontal: 16 }, trend: { height: 40, justifyContent: "center", borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,0.1)" },
  result: { paddingVertical: 12, minHeight: 88, flexDirection: "row", gap: 12, alignItems: "center", borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,0.1)" },
  image: { width: 64, height: 64, borderRadius: 8 }, empty: { paddingTop: 16, color: "rgba(255,255,255,0.5)" },
});
