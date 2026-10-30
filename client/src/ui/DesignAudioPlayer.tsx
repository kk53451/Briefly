import { useState } from "react";
import { Alert, ScrollView, StyleSheet, View, Platform } from "react-native";
import { Image } from "./Image";
import { router, useLocalSearchParams } from "expo-router";
import { Copy } from "./common";
import { MotionChange, MotionDisclosure, MotionPressable } from "./motion";
import { ArticleToolbar } from "./ArticleScreen";
import { ReadingSettings } from "./ReadingSettings";
import Timeline from "./Timeline";
import { formatTime } from "../domain/edition";
import { findPodcastEpisode, podcastShows } from "../data/podcasts";

const transcript = "로스앤젤레스 동쪽, 캘리포니아의 외딴 사막에 자리한 조슈아트리는 팬데믹 기간 주에서 가장 뜨거운 부동산 시장이었습니다. 이제 높아진 금리와 과잉 공급된 단기 임대 시장, 코로나 이전 일상으로의 복귀가 시장을 다시 현실로 끌어내렸습니다.";

// Source: 8201:28298 / 8201:28848. These are native views, not rendered PNGs.
// The source kit contains transcript placeholders but no licensed audio file.
export default function DesignAudioPlayer({ article = false }: { article?: boolean }) {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const episode = findPodcastEpisode(id);
  const show = podcastShows.find(item => item.cover === episode.cover) ?? podcastShows[2];
  const sourceTranscript = article || episode.id === "shakespeare";
  const duration = sourceTranscript ? 625 : episode.duration;
  const [position, setPosition] = useState(25);
  const [reading, setReading] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [error, setError] = useState("");
  const cover = article ? require("../../assets/figma-article/chatgpt.webp") : episode.cover;
  function play() {
    const message = "이 콘텐츠의 오디오가 아직 연결되어 있지 않습니다.";
    if (Platform.OS === "web") setError(message); else Alert.alert("재생할 수 없습니다", message);
  }
  return <View style={styles.root}>
    <View style={[styles.header, { height: article ? 60 : 52, paddingBottom: article ? 8 : 0 }]}><Image source={article ? require("../../assets/figma-article/cnn.png") : cover} style={{ width: article ? 20 : 16, height: article ? 20 : 16, borderRadius: article ? 10 : 0 }} /><Copy weight={600} style={{ color: "#fff", fontSize: 16, lineHeight: 24 }}>{article ? "CNN" : show.title}</Copy></View>
    <MotionChange changeKey={article ? "article" : episode.id} style={styles.metadata}><Image source={cover} style={[styles.cover, article && { height: 54 }]} /><View style={{ flex: 1, gap: 4 }}><Copy style={styles.date}>{sourceTranscript ? "2023년 1월 · 10분 33초" : `${episode.date} · ${Math.round(episode.duration / 60)}분`}</Copy><Copy weight={600} numberOfLines={2} style={styles.title}>{article ? "오픈AI, GPT-4 공개… 인간 90%보다 높은 수능 성적" : episode.title}</Copy></View></MotionChange>
    <View style={styles.transcriptOuter}><ScrollView testID="design-player-transcript" style={styles.transcript} contentContainerStyle={{ padding: 14.5 }}><MotionChange changeKey={article ? "article" : episode.id}><Copy weight={600} style={styles.body}>{sourceTranscript ? <>로스앤젤레스 동쪽, 캘리포니아의 외딴 사막에 자리한 조슈아트리는 팬데믹 기간 주에서 가장 뜨거운 부동산 시장이었습니다. 이제 높아진 금리와 과잉 공급된 단기<Copy weight={600} style={[styles.body, { color: "#ffffff33" }]}> 임대 시장, 코로나 이전 일상으로의 복귀가 시장을 다시 현실로 끌어내렸습니다.{"\n\n"}{transcript}</Copy></> : episode.summary}</Copy></MotionChange></ScrollView></View>
    <View pointerEvents={error ? "auto" : "none"} style={styles.errorPosition}><MotionDisclosure open={!!error}><MotionPressable accessibilityRole="alert" onPress={() => setError("")} style={styles.error}><Copy style={{ color: "#fff", fontSize: 12 }}>{error || "이 콘텐츠의 오디오가 아직 연결되어 있지 않습니다."}</Copy></MotionPressable></MotionDisclosure></View>
    <View style={styles.transport}>
      <View style={styles.progress}><View style={{ height: 12 }}><View style={{ position: "absolute", left: 0, right: 0, top: -16 }}><Timeline value={position} max={duration} onSeek={setPosition} /></View></View><View style={styles.times}><Copy weight={600} style={styles.time}>{formatTime(position).padStart(5, "0")}</Copy><Copy weight={600} style={styles.time}>{formatTime(duration)}</Copy></View></View>
      <View style={styles.buttons}>
        <MotionPressable accessibilityRole="button" accessibilityLabel="한 곡 반복" accessibilityState={{ selected: repeat }} aria-pressed={repeat} onPress={() => setRepeat(!repeat)} hitSlop={8} style={{ opacity: repeat ? 1 : 0.7 }}><MotionChange changeKey={repeat} distance={0}><Image source={require("../../assets/figma-article/repeat.svg")} style={{ width: 28, height: 28 }} /></MotionChange></MotionPressable>
        <MotionPressable accessibilityRole="button" accessibilityLabel="10초 뒤로" onPress={() => setPosition(v => Math.max(0, v - 10))} hitSlop={8}><Image source={require("../../assets/figma-article/rewind.svg")} style={{ width: 36, height: 36 }} /></MotionPressable>
        <MotionPressable accessibilityRole="button" accessibilityLabel="재생" onPress={play}><Image source={require("../../assets/figma-article/play.svg")} style={{ width: 64, height: 64 }} /></MotionPressable>
        <MotionPressable accessibilityRole="button" accessibilityLabel="10초 앞으로" onPress={() => setPosition(v => Math.min(duration, v + 10))} hitSlop={8}><Image source={require("../../assets/figma-article/forward.svg")} style={{ width: 36, height: 36 }} /></MotionPressable>
        <MotionPressable accessibilityRole="button" accessibilityLabel="재생목록" onPress={() => router.push("/playlist")} hitSlop={8}><Image source={require("../../assets/figma-article/library.svg")} style={{ width: 28, height: 28 }} /></MotionPressable>
      </View>
    </View>
    <ArticleToolbar onReading={() => setReading(true)} audioHref={article ? "/article-player" : `/podcast-player?id=${episode.id}`} issue={article ? "chatgpt" : `podcast-${episode.id}`} />
    <ReadingSettings open={reading} onClose={() => setReading(false)} />
  </View>;
}
const styles = StyleSheet.create({
  root: { flex: 1, overflow: "hidden" },
  header: { paddingHorizontal: 16, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  metadata: { height: 92, paddingVertical: 8, paddingHorizontal: 16, gap: 12, flexDirection: "row", alignItems: "center" },
  cover: { width: 72, height: 72, borderRadius: 4 }, date: { color: "#fff", fontSize: 12, lineHeight: 16 }, title: { color: "#fff", fontSize: 18, lineHeight: 28 },
  transcriptOuter: { flex: 1, paddingHorizontal: 16, paddingVertical: 8 }, transcript: { backgroundColor: "#ffffff1a", borderColor: "#ffffff33", borderWidth: 1.5, borderRadius: 16 }, body: { fontSize: 18, lineHeight: 28, color: "#fff" },
  transport: { height: 133 }, progress: { height: 49, paddingHorizontal: 20, paddingVertical: 8, gap: 5 }, times: { flexDirection: "row", justifyContent: "space-between" }, time: { color: "#fff", fontSize: 12, lineHeight: 16 },
  buttons: { height: 84, paddingHorizontal: 24, paddingTop: 4, paddingBottom: 16, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  errorPosition: { position: "absolute", left: 16, right: 16, bottom: 190, zIndex: 5 },
  error: { padding: 12, borderRadius: 8, backgroundColor: "#111e" },
});
