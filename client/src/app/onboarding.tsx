import { useCallback, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { Image } from "../ui/Image";
import { ScrollView, View } from "react-native";
import { Copy } from "../ui/common";
import { CommunityHeader, EditorialTitle, KitButton, KitCheckbox, SearchField, communityStyles } from "../ui/CommunityParts";
import { MotionChange, MotionPressable } from "../ui/motion";
import { useCommunity } from "../state/community";
import { publishers, topics } from "../data/community";
import { FeedBuildingScreen } from "../ui/FeedBuildingScreen";

export default function Onboarding() {
  const { step: rawStep, preview } = useLocalSearchParams<{ step?: string; preview?: string }>();
  const step = rawStep === "publishers" || rawStep === "building" ? rawStep : "interests";
  const [searchState, setSearchState] = useState({ step, value: "" });
  const search = searchState.step === step ? searchState.value : "";
  const { selectedTopics, followedPublishers, toggleTopic, togglePublisher, ready, completeOnboarding } = useCommunity();
  const finish = useCallback(() => { completeOnboarding(); router.replace("/"); }, [completeOnboarding]);
  if (step === "building") return <FeedBuildingScreen ready={ready} preview={preview} onComplete={finish} />;
  const isTopics = step === "interests";
  return <View style={{ flex: 1 }}>
    <CommunityHeader />
    <MotionChange changeKey={step} style={{ height: 102, paddingHorizontal: 16, paddingVertical: 8 }}><EditorialTitle>{isTopics ? "어떤 이야기에\n관심 있나요?" : "좋아하는 언론사를\n팔로우하세요"}</EditorialTitle></MotionChange>
    <View style={{ height: 52, paddingHorizontal: 16, paddingVertical: 4 }}><SearchField accessibilityLabel={isTopics ? "관심 주제 검색" : "언론사 검색"} placeholder="검색" value={search} onChangeText={value => setSearchState({ step, value })} /></View>
    <MotionChange changeKey={step} style={{ flex: 1 }}><ScrollView contentContainerStyle={{ padding: 16, gap: 8 }}>
      {isTopics ? topics.filter(t => t.name.includes(search.trim())).map(t => <MotionPressable key={t.id} accessibilityRole="checkbox" aria-checked={selectedTopics.includes(t.id)} accessibilityState={{ checked: selectedTopics.includes(t.id), disabled: !ready }} accessibilityLabel={t.id === "science-extra" ? "과학 두 번째" : t.name} disabled={!ready} onPress={() => toggleTopic(t.id)} style={[communityStyles.row, { height: 54 }]}><Image source={t.image} style={{ width: 24, height: 24 }} /><Copy style={{ flex: 1 }}>{t.name}</Copy><KitCheckbox checked={selectedTopics.includes(t.id)} /></MotionPressable>) : <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 16 }}>{publishers.filter(p => p.name.toLowerCase().includes(search.toLowerCase())).map(p => <MotionPressable key={p.id} accessibilityRole="checkbox" aria-checked={followedPublishers.includes(p.id)} accessibilityState={{ checked: followedPublishers.includes(p.id), disabled: !ready }} accessibilityLabel={p.name} disabled={!ready} onPress={() => togglePublisher(p.id)} style={{ width: "30.3207%", gap: 8 }}><Image source={p.image} style={{ width: "100%", aspectRatio: 1, borderRadius: 12 }} /><View style={{ position: "absolute", top: 4, right: 4 }}><KitCheckbox checked={followedPublishers.includes(p.id)} onImage /></View><Copy numberOfLines={1} style={{ textAlign: "center", fontSize: 14, lineHeight: 20 }}>{p.name}</Copy></MotionPressable>)}</View>}
    </ScrollView></MotionChange>
    <View style={{ backgroundColor: "#000", padding: 8, paddingHorizontal: 16 }}><KitButton disabled={!ready || (isTopics ? !selectedTopics.length : !followedPublishers.length)} onPress={() => router.push(`/onboarding?step=${isTopics ? "publishers" : "building"}`)}>계속</KitButton></View>
  </View>;
}
