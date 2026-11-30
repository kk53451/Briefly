import { MotionPressable as Pressable, MotionReveal, MotionDisclosure } from "../../ui/motion";
import { useState } from "react";
import { Link, router, useLocalSearchParams } from "expo-router";
import Head from "../../ui/Head";
import { Image } from "../../ui/Image";
import { ScrollView, StyleSheet, View } from "react-native";
import { edition, audio, photos, dateLabel } from "../../data/catalog";
import { Copy, Header, Button, Icon } from "../../ui/common";
import { usePreferences } from "../../state/preferences";
import { usePlaybackSession } from "../../state/playback";
import { formatTime } from "../../domain/edition";
import { ReadingSettings } from "../../ui/ReadingSettings";

export function generateStaticParams() {
  return edition.issues.map((issue) => ({ id: issue.id }));
}
export default function ReadIssue() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const index = edition.issues.findIndex((issue) => issue.id === id);
  const issue = edition.issues[index];
  const [showSources, setShowSources] = useState(false);
  const [readingOpen, setReadingOpen] = useState(false);
  const { colors, saved, toggleSaved, fontSize, cycleFont, ready, lineSpacing, serif, bold, align, titleSize } =
    usePreferences();
  const playback = usePlaybackSession();
  if (!issue)
    return (
      <View style={{ padding: 24, gap: 16 }}>
        <Copy>이 이슈를 찾을 수 없어요.</Copy>
        <Link href="/">오늘의 회차로 돌아가기</Link>
      </View>
    );
  const savedKey = `${edition.id}:${issue.id}`;
  const isSaved = saved.includes(savedKey);
  // Explicit reading emphasis also applies to the single bundled serif face.
  // Sans emphasis uses its dedicated Pretendard600 face without double bolding.
  const bodyStyle = { fontSize, lineHeight: fontSize * lineSpacing, fontFamily: serif ? "Editorial500" : bold ? "Pretendard600" : "Pretendard400", fontWeight: serif && bold ? "700" as const : "400" as const, textAlign: align };
  return (
    <View style={{ flex: 1 }}>
      <Head>
        <title>{`${issue.short} · Briefly`}</title>
        <meta name="description" content={issue.summary} />
      </Head>
      <Header back />
      <ScrollView testID="reader-scroll" contentContainerStyle={styles.content} key={issue.id}>
        <Copy muted style={styles.meta}>
          {dateLabel} · 이슈 {index + 1} / {edition.issues.length}
        </Copy>
        <Copy accessibilityRole="header" style={[styles.title, { fontSize: titleSize, lineHeight: titleSize * 1.4 }]}>
          {issue.title}
        </Copy>
        <Copy
          style={[bodyStyle, { marginBottom: 24 }]}
        >
          {issue.summary}
        </Copy>
        <Image
          source={photos[issue.id]}
          contentFit="cover"
          accessibilityLabel={issue.short + " 편집 이미지"}
          style={styles.photo}
        />
        <Copy
          muted
          style={[styles.meta, { textAlign: "left", marginVertical: 8 }]}
        >
          시안용 편집 이미지 · News & Podcast UI Kit
        </Copy>
        <View style={{ marginTop: 20, gap: 24 }}>
          {issue.paragraphs.map((paragraph) => (
            <Copy
              key={paragraph}
              style={bodyStyle}
            >
              {paragraph}
            </Copy>
          ))}
        </View>
        <Button
          label="이 구간 듣기"
          disabled={!playback.loaded}
          onPress={() => {
            void playback.playIssue(issue.id);
            router.navigate("/player");
          }}
          style={{ marginTop: 28 }}
        >
          이 구간 듣기 · {formatTime(audio.segments[index].start)}
        </Button>
        {playback.error && (
          <Copy accessibilityRole="alert">{playback.error}</Copy>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="출처 보기"
          aria-expanded={showSources}
          accessibilityState={{ expanded: showSources }}
          onPress={() => setShowSources((value) => !value)}
          style={styles.sourcesButton}
        >
          <Copy>
            출처 {issue.sources.length}개 {showSources ? "접기" : "확인"}
          </Copy>
        </Pressable>
        <MotionDisclosure open={showSources} key={issue.id}>
          <View
            style={{
              gap: 16,
              borderTopWidth: 1,
              borderColor: colors.border,
              paddingTop: 20,
            }}
          >
            <Copy weight={600}>이슈의 출처</Copy>
            <Copy muted style={{ fontSize: 14 }}>
              이 회차는 편집 예시입니다. 아래 항목은 원문 기사 링크가 아닌 작성
              메모입니다.
            </Copy>
            {issue.sources.map((source) => (
              <View key={source.id}>
                <Copy>{source.title}</Copy>
                <Copy muted style={{ fontSize: 12 }}>
                  시안용 편집 자료
                </Copy>
              </View>
            ))}
          </View>
        </MotionDisclosure>
        <View style={{ marginTop: 24, gap: 12 }}>
          <Copy weight={600}>함께 읽을 이야기</Copy>
          {edition.issues.filter(other => other.id !== issue.id).map(other => <Link key={other.id} href={`/issues/${other.id}`} asChild>
            <Pressable style={{ minHeight: 88, flexDirection: "row", gap: 16, alignItems: "center", backgroundColor: colors.surface, padding: 14, borderRadius: 16 }}>
              <Copy style={{ flex: 1, fontSize: 14, lineHeight: 21 }}>{other.title}</Copy><Image source={photos[other.id]} style={{ width: 64, height: 64, borderRadius: 8 }} />
            </Pressable>
          </Link>)}
          <Link href={{ pathname: "/comments", params: { issue: issue.id } }} asChild><Pressable style={{ minHeight: 48, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.border, borderRadius: 24 }}><Copy>이 이야기의 댓글 보기</Copy></Pressable></Link>
        </View>
      </ScrollView>
      <View
        style={[
          styles.toolbar,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isSaved ? "이슈 저장 취소" : "이슈 저장"}
          aria-pressed={isSaved}
          accessibilityState={{ selected: isSaved, disabled: !ready }}
          disabled={!ready}
          onPress={() => toggleSaved(savedKey)}
          style={styles.tool}
        >
          <MotionReveal key={String(isSaved)}><Icon name="bookmark" /></MotionReveal>
          <Copy>{isSaved ? "저장됨" : "저장"}</Copy>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="글자 크기 변경"
          onPress={cycleFont}
          style={styles.tool}
        >
          <Copy>Aa</Copy>
          <Copy>
            {fontSize === 16 ? "기본" : fontSize === 19 ? "크게" : "더 크게"}
          </Copy>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="읽기 설정 열기" onPress={() => setReadingOpen(true)} style={styles.tool}><Icon name="settings" size={20} /></Pressable>
      </View>
      <ReadingSettings open={readingOpen} onClose={() => setReadingOpen(false)} />
    </View>
  );
}
const styles = StyleSheet.create({
  content: {
    width: "100%",
    maxWidth: 700,
    alignSelf: "center",
    padding: 24,
    paddingTop: 12,
    paddingBottom: 32,
  },
  meta: { fontSize: 12, lineHeight: 16, textAlign: "center" },
  title: {
    fontFamily: "Editorial500",
    fontSize: 24,
    lineHeight: 32,
    textAlign: "center",
    marginTop: 24,
    marginBottom: 40,
  },
  photo: { width: "100%", aspectRatio: 1.5, borderRadius: 4 },
  sourcesButton: {
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
  },
  toolbar: {
    flexDirection: "row",
    borderTopWidth: 1,
    justifyContent: "space-around",
  },
  tool: {
    minHeight: 48,
    paddingHorizontal: 16,
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
  },
});
