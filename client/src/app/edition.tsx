import { MotionPressable as Pressable, MotionReveal } from "../ui/motion";
import { Link, router } from "expo-router";
import Head from "../ui/Head";
import { Image } from "../ui/Image";
import { ScrollView, StyleSheet, View } from "react-native";
import { edition, audio, cover, dateLabel } from "../data/catalog";
import { Copy, Icon, Button } from "../ui/common";
import CoverBackdrop from "../ui/CoverBackdrop";
import { usePlaybackSession } from "../state/playback";
import { usePreferences } from "../state/preferences";
import { formatTime } from "../domain/edition";

export default function EditionScreen() {
  const playback = usePlaybackSession();
  const { colors } = usePreferences();
  return (
    <ScrollView>
      <Head>
        <title>{`${edition.title} · Briefly`}</title>
      </Head>
      <View style={{ flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 16 }}>
        <Link href="/podcasts" asChild><Pressable style={{ minHeight: 48, justifyContent: "center" }}><Copy>팟캐스트 둘러보기</Copy></Pressable></Link>
        <Link href="/playlist" asChild><Pressable style={{ minHeight: 48, justifyContent: "center" }}><Copy>재생목록</Copy></Pressable></Link>
      </View>
      <View style={styles.hero}>
        <CoverBackdrop />
        <MotionReveal>
          <Image
            source={cover}
            accessibilityLabel="오늘을 다시 읽다 회차 표지"
            style={{ width: 180, height: 180, borderRadius: 4 }}
          />
        </MotionReveal>
        <Copy style={styles.lightMeta}>{dateLabel} · 024회</Copy>
        <Copy
          weight={600}
          style={{ color: "#fff", fontSize: 20, lineHeight: 32 }}
        >
          {edition.title}
        </Copy>
        <Button
          disabled={!playback.loaded}
          onPress={() => {
            void playback.playIssue(edition.issues[0].id);
            router.navigate("/player");
          }}
          label="전체 듣기"
          style={{ marginTop: 16, width: "100%", maxWidth: 400 }}
        >
          전체 듣기 · {formatTime(audio.duration)}
        </Button>
        <Copy style={[styles.lightMeta, { marginTop: 16 }]}>
          {edition.audioNotice}
        </Copy>
      </View>
      <View style={{ padding: 16 }}>
        <Copy muted style={{ fontSize: 12, marginBottom: 16 }}>
          이번 회차의 이슈
        </Copy>
        {edition.issues.map((issue, index) => (
          <View
            key={issue.id}
            style={[styles.row, { borderColor: colors.border }]}
          >
            <View
              style={{ flexDirection: "row", gap: 16, alignItems: "center" }}
            >
              <Link href={`/issues/${issue.id}`} asChild>
                <Pressable style={{ flex: 1, minHeight: 44 }}>
                  <Copy weight={500}>{issue.short}</Copy>
                  <Copy
                    muted
                    style={{ fontSize: 14, lineHeight: 20, marginTop: 4 }}
                  >
                    {issue.summary}
                  </Copy>
                </Pressable>
              </Link>
              <Image
                source={cover}
                style={{ width: 72, height: 72, borderRadius: 4 }}
              />
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${issue.short} 듣기`}
              disabled={!playback.loaded}
              onPress={() => {
                void playback.playIssue(issue.id);
                router.navigate("/player");
              }}
              style={styles.listen}
            >
              <Icon name="listen" size={20} />
              <Copy style={{ fontSize: 14 }}>
                {formatTime(audio.segments[index].start)}부터 ·{" "}
                {formatTime(
                  audio.segments[index].end - audio.segments[index].start,
                )}
              </Copy>
            </Pressable>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}
const styles = StyleSheet.create({
  hero: { padding: 32, alignItems: "center" },
  lightMeta: {
    color: "#fff",
    fontSize: 12,
    lineHeight: 18,
    marginTop: 20,
    textAlign: "center",
  },
  row: { borderBottomWidth: 1, paddingVertical: 20 },
  listen: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    alignSelf: "flex-start",
    marginTop: 8,
  },
});
