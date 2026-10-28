import { useMemo, useState } from "react";
import { Image } from "../ui/Image";
import { PanResponder, ScrollView, View } from "react-native";
import { Copy } from "../ui/common";
import { CommunityHeader, KitIcon, communityStyles, kit } from "../ui/CommunityParts";
import { MotionChange, MotionListItem, MotionPressable } from "../ui/motion";
import { useCommunity } from "../state/community";
import { topics } from "../data/community";

function TopicRow({ id, index }: { id: string; index: number }) {
  const { selectedTopics, toggleTopic, moveTopic, reorderTopic, ready, topicOrder } = useCommunity();
  const topic = topics.find(t => t.id === id)!;
  const selected = selectedTopics.includes(id);
  const [drag, setDrag] = useState(0);
  const responder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => ready,
    onPanResponderMove: (_, gesture) => setDrag(gesture.dy),
    onPanResponderRelease: (_, gesture) => { reorderTopic(id, index + Math.round(gesture.dy / 56)); setDrag(0); },
    onPanResponderTerminate: () => setDrag(0),
  }), [id, index, ready, reorderTopic]);
  const keyboard = { onKeyDown: (event: { nativeEvent: { key: string }; preventDefault: () => void }) => { const key = event.nativeEvent.key; if (key === "ArrowUp" || key === "ArrowDown") { event.preventDefault(); moveTopic(id, key === "ArrowUp" ? -1 : 1); } } };
  return <MotionListItem testID={`topic-${id}`} style={[communityStyles.row, { transform: [{ translateY: drag }], zIndex: drag ? 2 : 0 }]}>
    <Image source={topic.image} style={{ width: 24, height: 24 }} /><Copy style={{ flex: 1 }}>{topic.name}</Copy>
    <MotionPressable disabled={!ready} accessibilityRole="switch" aria-checked={selected} accessibilityState={{ checked: selected }} accessibilityLabel={`${topic.id === "science-extra" ? "과학 두 번째" : topic.name} 표시`} onPress={() => toggleTopic(id)} style={{ width: 48, height: 44, alignItems: "center", justifyContent: "center" }}><MotionChange changeKey={selected} distance={0}><KitIcon name={selected ? "eye" : "eyeClosed"} /></MotionChange></MotionPressable>
    <View {...responder.panHandlers} {...keyboard} accessible focusable accessibilityRole="adjustable" accessibilityLabel={`${topic.name} 순서`} accessibilityHint="위아래로 끌거나 방향키로 순서를 바꿉니다" accessibilityValue={{ min: 1, max: topicOrder.length, now: index + 1 }} accessibilityActions={[{ name: "increment", label: "아래로" }, { name: "decrement", label: "위로" }]} onAccessibilityAction={event => moveTopic(id, event.nativeEvent.actionName === "decrement" ? -1 : 1)} style={{ width: 24, height: 44, alignItems: "center", justifyContent: "center" }}><KitIcon name="drag" /></View>
  </MotionListItem>;
}
export default function Topics() {
  const { topicOrder } = useCommunity();
  return <View style={{ flex: 1 }}><CommunityHeader title="편집" /><ScrollView contentContainerStyle={{ paddingBottom: 38 }}><Copy style={{ color: kit.secondary, fontSize: 14, lineHeight: 20, paddingHorizontal: 16, paddingVertical: 4 }}>주제</Copy><View style={{ gap: 8, paddingHorizontal: 16, paddingTop: 8 }}>{topicOrder.map((id, index) => <TopicRow key={id} id={id} index={index} />)}</View></ScrollView></View>;
}
