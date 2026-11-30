import { AppModal as Modal } from "./AppModal";
import { PropsWithChildren, ReactNode, useEffect, useState } from "react";
import { router } from "expo-router";
import { Pressable as NativePressable, ScrollView, StyleSheet, TextInput, TextInputProps, TextStyle, View, ViewStyle } from "react-native";
import { SvgXml } from "react-native-svg";
import { Copy, Icon } from "./common";
import { MotionChange, MotionPressable, useMotionPolicy } from "./motion";
import Animated, { ReduceMotion, interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { communityVectors } from "../data/community-vectors";

// Original geometry: docs/design/mimikyu/raw/8201-{26720,27518,27911,28160}.json.
// The shell owns the status inset and the native bottom safe area.
export const kit = { canvas: "#171717", surface: "#262626", blue: "#597EF7", secondary: "#FFFFFF80", border: "#FFFFFF1A" };
export function KitIcon({ name, size = 24, color = "#fff" }: { name: keyof typeof communityVectors; size?: number; color?: string }) {
  return <SvgXml xml={communityVectors[name]} width={size} height={size} color={color} />;
}
export function CommunityHeader({ title, right }: { title?: string; right?: ReactNode }) {
  return <View style={communityStyles.header}>
    <MotionPressable accessibilityRole="button" accessibilityLabel="이전 화면" onPress={() => router.canGoBack() ? router.back() : router.replace("/")} style={communityStyles.headerButton}><KitIcon name="back" /></MotionPressable>
    <Copy weight={500} style={{ position: "absolute", left: 72, right: 72, textAlign: "center" }}>{title}</Copy>
    {right || <View style={{ width: 44 }} />}
  </View>;
}
export function CommunityPage({ children, title }: PropsWithChildren<{ title?: string }>) {
  return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }}><CommunityHeader title={title} /><View style={communityStyles.page}>{children}</View></ScrollView>;
}
export function EditorialTitle({ children, style }: PropsWithChildren<{ style?: TextStyle }>) { return <Copy style={[communityStyles.title, style]}>{children}</Copy>; }
export function SearchField(props: TextInputProps) {
  const [focused, setFocused] = useState(false);
  const empty = !focused && !props.value;
  return <View style={communityStyles.search}>
    {empty && <View pointerEvents="none" style={{ position: "absolute", inset: 0, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 }}><Icon name="search" size={20} color="#FFFFFF80" /><Copy style={{ color: kit.secondary }}>검색</Copy></View>}
    <TextInput {...props} placeholder={empty ? "" : props.placeholder} placeholderTextColor={kit.secondary} onFocus={event => { setFocused(true); props.onFocus?.(event); }} onBlur={event => { setFocused(false); props.onBlur?.(event); }} style={[communityStyles.input, props.style]} />
  </View>;
}
export function KitButton({ children, onPress, disabled, style, label }: PropsWithChildren<{ onPress: () => void; disabled?: boolean; style?: ViewStyle; label?: string }>) {
  return <MotionPressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={[communityStyles.button, { opacity: disabled ? 0.4 : 1 }, style]}>{typeof children === "string" ? <Copy weight={500} style={{ color: "#0F0F10", textAlign: "center" }}>{children}</Copy> : children}</MotionPressable>;
}
export function KitCheckbox({ checked, onImage = false }: { checked: boolean; onImage?: boolean }) {
  return <View style={{ width: 24, height: 24, padding: 2 }}><MotionChange changeKey={checked} distance={0} style={{ flex: 1, borderRadius: 7, borderWidth: checked ? 0 : 1.5, borderColor: onImage ? kit.secondary : kit.border, backgroundColor: checked ? kit.blue : onImage ? kit.canvas : "transparent", alignItems: "center", justifyContent: "center" }}>{checked && <Copy style={{ color: "#000", fontSize: 13, lineHeight: 18 }}>✓</Copy>}</MotionChange></View>;
}
export function KitSwitch({ value, onChange, label, disabled, activeTrackColor = "#061178" }: { value: boolean; onChange: () => void; label: string; disabled?: boolean; activeTrackColor?: string }) {
  const reduceMotion = useMotionPolicy();
  const progress = useSharedValue(value ? 1 : 0);
  useEffect(() => { progress.set(withTiming(value ? 1 : 0, { duration: 180, reduceMotion })); }, [value, reduceMotion, progress]);
  const track = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(progress.get(), [0, 1], ["#434343", activeTrackColor]) }));
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: 20 * progress.get() }], backgroundColor: interpolateColor(progress.get(), [0, 1], ["#8C8C8C", kit.blue]) }));
  // Keep the 44dp input target stationary. Only its decorative thumb/track
  // animate, so modal reopening cannot reuse a transformed native hit region.
  return <NativePressable accessibilityRole="switch" accessibilityLabel={label} aria-checked={value} accessibilityState={{ checked: value, disabled }} disabled={disabled} onPress={onChange} style={({ pressed }) => ({ width: 44, height: 44, justifyContent: "center", opacity: disabled ? 0.45 : pressed ? 0.88 : 1 })}><Animated.View pointerEvents="none" style={[{ width: 44, height: 24, borderRadius: 12, padding: 4 }, track]}><Animated.View pointerEvents="none" style={[{ width: 16, height: 16, borderRadius: 8 }, thumb]} /></Animated.View></NativePressable>;
}
export function ServiceMessage({ message, onClose }: { message: string; onClose: () => void }) {
  const reduceMotion = useMotionPolicy();
  return <Modal visible={Boolean(message)} transparent animationType={reduceMotion === ReduceMotion.Always ? "none" : "fade"} onRequestClose={onClose}><View style={{ flex: 1, backgroundColor: "#0009", justifyContent: "center", padding: 28 }}><View style={{ backgroundColor: kit.surface, padding: 20, borderRadius: 16, gap: 20 }}><Copy accessibilityRole="alert">{message}</Copy><KitButton onPress={onClose}>확인</KitButton></View></View></Modal>;
}
export const communityStyles = StyleSheet.create({
  header: { height: 52, flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 8 },
  headerButton: { width: 40, height: 44, alignItems: "center", justifyContent: "center" },
  page: { paddingHorizontal: 16, flexGrow: 1 },
  title: { fontFamily: "Editorial500", fontSize: 32, lineHeight: 43, color: "#fff" },
  search: { height: 44, borderWidth: 1, borderColor: kit.border, borderRadius: 24, backgroundColor: "#FFFFFF05" },
  input: { height: 44, paddingHorizontal: 16, paddingVertical: 10, fontFamily: "Pretendard400", fontSize: 16, lineHeight: 24, color: "#fff" },
  row: { height: 48, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 12, backgroundColor: kit.surface },
  button: { height: 48, borderRadius: 12, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8 },
});
