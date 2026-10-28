import { ComponentRef, useEffect, useRef, useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { Image } from "../ui/Image";
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Copy } from "../ui/common";
import { CommunityHeader, EditorialTitle, KitIcon, ServiceMessage, kit } from "../ui/CommunityParts";
import { MotionChange, MotionDisclosure, MotionPressable } from "../ui/motion";
import { useCommunity } from "../state/community";
import { avatars, LocalComment } from "../data/community";

export default function Comments() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ issue?: string; reply?: string }>();
  const issueId = !params.issue || params.issue === "seat" ? "chatgpt" : params.issue;
  const { comments, addComment, toggleLike, ready, storageError } = useCommunity();
  const [replyChoice, setReplyTo] = useState<string | undefined | null>(null);
  const replyTo = replyChoice === null ? params.reply : replyChoice;
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [posted, setPosted] = useState(false);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const handledReply = useRef("");
  const visible = comments.filter(c => c.issueId === issueId);
  const parent = visible.find(c => c.id === replyTo);
  useEffect(() => {
    if (ready && params.reply && handledReply.current !== params.reply && visible.some(c => c.id === params.reply)) { handledReply.current = params.reply; input.current?.focus(); }
  }, [params.reply, ready, visible]);
  const chooseReply = (comment: LocalComment) => { setReplyTo(comment.id); setPosted(false); input.current?.focus(); };
  function submit() {
    if (!draft.trim()) { setError("댓글 내용을 입력해 주세요."); return; }
    if (addComment(issueId, draft, replyTo)) { setDraft(""); setReplyTo(undefined); setPosted(true); input.current?.blur(); }
  }
  function thread(c: LocalComment, depth = 0): React.ReactNode {
    const children = visible.filter(item => item.parentId === c.id);
    return <View key={c.id}>
      <View style={{ marginLeft: depth ? 31 + (depth - 1) * 16 : 0, borderLeftWidth: depth ? 1 : 0, borderColor: kit.border, paddingLeft: depth ? 16 : 24, paddingRight: depth ? 16 : 24, paddingTop: 8 }}>
        <View style={{ flexDirection: "row", gap: 12, alignItems: "center", height: 40 }}><Image source={avatars[c.avatar || "trung"]} style={{ width: 36, height: 36, borderRadius: 18 }} /><View><Copy weight={500}>{c.author}</Copy><Copy style={{ color: kit.secondary, fontSize: 12, lineHeight: 16 }}>{c.local ? "내 기기 · 방금" : `로스앤젤레스 · ${c.minutes || 60}분 전`}</Copy></View></View>
        {c.mention && <Copy style={{ marginTop: 8, marginBottom: 15, color: "#FFFFFFB3", fontSize: 14, lineHeight: 20 }}>{c.mention}</Copy>}
        <Copy style={{ marginTop: c.mention ? 0 : 8, minHeight: depth > 1 ? 40 : depth ? 100 : 120, color: "#FFFFFFB3", fontSize: 14, lineHeight: 20 }}>{c.body}</Copy>
        <View style={{ flexDirection: "row", alignItems: "center", gap: depth ? 24 : 16, height: 35, marginTop: 8 }}>
          <MotionPressable accessibilityRole="button" accessibilityLabel={`${c.author} 댓글 비공감`} onPress={() => setError("반응 서버가 연결되어 있지 않습니다.")} style={{ minHeight: 35, justifyContent: "center" }}><KitIcon name="dislike" size={20} color={kit.secondary} /></MotionPressable>
          <MotionPressable accessibilityRole="button" accessibilityLabel={`${c.author} 댓글 공감`} aria-pressed={c.liked} accessibilityState={{ selected: c.liked, disabled: !ready }} disabled={!ready} onPress={() => toggleLike(c.id)} style={{ minHeight: 35, flexDirection: "row", alignItems: "center", gap: 6 }}><MotionChange changeKey={c.liked} distance={0}><KitIcon name={c.liked ? "liked" : "like"} size={20} color={c.liked ? "#fff" : kit.secondary} /></MotionChange>{!depth && <Copy style={{ fontSize: 12, lineHeight: 16 }}>좋아요 ({Math.max(0, (c.likes || 0) + (c.local ? (c.liked ? 1 : 0) : c.liked ? 0 : -1))})</Copy>}</MotionPressable>
          {!depth && <MotionPressable accessibilityRole="button" accessibilityLabel={`${c.author}에게 답글`} onPress={() => chooseReply(c)} style={{ marginLeft: "auto", minHeight: 35, flexDirection: "row", alignItems: "center", gap: 8 }}><KitIcon name="chat" size={20} /><Copy style={{ fontSize: 12, lineHeight: 16 }}>댓글 (24)</Copy></MotionPressable>}
        </View>
      </View>
      {children.length > 0 && !depth && <Copy style={{ color: kit.secondary, fontSize: 14, lineHeight: 20, paddingHorizontal: 16, paddingVertical: 4, marginTop: 12 }}>{visible.filter(item => item.parentId).length}개 답글</Copy>}
      {children.map(child => thread(child, depth + 1))}
    </View>;
  }
  // The shell already applies the top safe area; keyboard screenY is in screen coordinates.
  return <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} keyboardVerticalOffset={Platform.OS === "web" ? 0 : insets.top}>
    <CommunityHeader />
    <EditorialTitle style={{ paddingHorizontal: 16, paddingVertical: 8 }}>댓글</EditorialTitle>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 16 }} style={{ marginTop: -3 }}>
      {visible.filter(c => !c.parentId).map(c => thread(c))}
      {!visible.length && <Copy style={{ padding: 24, color: kit.secondary }}>첫 댓글을 남겨보세요.</Copy>}
    </ScrollView>
    <View style={{ backgroundColor: "#000", paddingTop: parent ? 0 : 8 }}>
      <MotionDisclosure open={Boolean(parent)}><View style={{ height: 28, paddingHorizontal: 16, justifyContent: "center" }}><MotionPressable accessibilityRole="button" accessibilityLabel="답글 취소" onPress={() => { setReplyTo(undefined); input.current?.focus(); }}><Copy style={{ fontSize: 12, lineHeight: 16 }}>{parent?.author}님에게 답글</Copy></MotionPressable></View></MotionDisclosure>
      <MotionDisclosure open={posted || storageError}><Copy accessibilityLiveRegion="polite" style={{ paddingHorizontal: 16, fontSize: 12, lineHeight: 16 }}>{storageError ? "저장소 오류로 이번 방문에만 유지됩니다." : "이 기기에만 저장했습니다. 서버에 게시되지 않았습니다."}</Copy></MotionDisclosure>
      <View style={{ height: 56, flexDirection: "row", paddingHorizontal: 20, alignItems: "center", gap: 12 }}><TextInput ref={input} accessibilityLabel="댓글 내용" placeholder="댓글을 남겨보세요.." placeholderTextColor={kit.secondary} value={draft} onChangeText={value => { setDraft(value); setPosted(false); }} maxLength={1000} returnKeyType="send" onSubmitEditing={submit} style={{ flex: 1, height: 40, borderRadius: 24, borderWidth: 1, borderColor: "#FFFFFF0D", paddingHorizontal: 16, paddingVertical: 8, fontSize: 16, lineHeight: 24, fontFamily: "Pretendard400", color: "#fff", backgroundColor: "#131313" }} />{draft.trim() || parent ? <MotionPressable accessibilityRole="button" accessibilityLabel="댓글 저장" disabled={!ready || !draft.trim()} onPress={submit} style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: "#fff", alignItems: "center", justifyContent: "center" }}><Copy style={{ color: "#0F0F10", fontSize: 22 }}>↑</Copy></MotionPressable> : <MotionPressable accessibilityRole="button" accessibilityLabel="댓글 작성" onPress={() => input.current?.focus()}><Image source={avatars.trung} style={{ width: 32, height: 32 }} /></MotionPressable>}</View>
    </View>
    <ServiceMessage message={error} onClose={() => setError("")} />
  </KeyboardAvoidingView>;
}
