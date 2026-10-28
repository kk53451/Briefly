import { MotionPressable as Pressable } from "../../ui/motion";
import { useState } from "react";
import { Link } from "expo-router";
import Head from "../../ui/Head";
import {
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { edition, dateLabel } from "../../data/catalog";
import { Copy, Header, Icon } from "../../ui/common";
import { usePreferences } from "../../state/preferences";

export default function Issues() {
  const [search, setSearch] = useState("");
  const { colors } = usePreferences();
  const query = search.trim().toLocaleLowerCase();
  const results = edition.issues.filter((issue) =>
    [issue.title, issue.summary, ...issue.paragraphs]
      .join(" ")
      .toLocaleLowerCase()
      .includes(query),
  );
  return (
    <View style={{ flex: 1 }}>
      <Head>
        <title>회차·이슈 검색 · Briefly</title>
      </Head>
      <Header back title="이번 회차의 이슈" />
      <View style={[styles.search, { borderColor: colors.border }]}>
        <Icon name="search" size={20} />
        <TextInput
          accessibilityLabel="회차·이슈 검색"
          placeholder="회차·이슈 검색"
          placeholderTextColor={colors.secondary}
          value={search}
          onChangeText={setSearch}
          style={{
            flex: 1,
            color: colors.text,
            fontFamily: "Pretendard400",
            fontSize: 16,
            minHeight: 44,
          }}
        />
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16 }}>
        <Copy muted style={{ fontSize: 12, marginVertical: 20 }}>
          {dateLabel} · {results.length}개 이슈
        </Copy>
        {results.map((issue) => (
          <Link href={`/issues/${issue.id}`} asChild key={issue.id}>
            <Pressable
              style={StyleSheet.flatten([
                styles.result,
                { borderColor: colors.border },
              ])}
            >
              <Copy weight={500}>{issue.short}</Copy>
            </Pressable>
          </Link>
        ))}
        {results.length === 0 && (
          <Copy>검색 결과가 없어요. 다른 단어로 찾아보세요.</Copy>
        )}
      </ScrollView>
    </View>
  );
}
const styles = StyleSheet.create({
  search: {
    marginHorizontal: 16,
    borderWidth: 1,
    borderRadius: 24,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  result: {
    minHeight: 56,
    justifyContent: "center",
    borderBottomWidth: 1,
    paddingVertical: 12,
  },
});
