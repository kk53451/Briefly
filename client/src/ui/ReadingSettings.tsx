import { AppModal as Modal } from "./AppModal";
import { ComponentRef, useRef, useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Copy } from "./common";
import { MotionChange, MotionDisclosure, MotionPressable, useMotionPolicy } from "./motion";
import { ReduceMotion } from "react-native-reanimated";
import { usePreferences } from "../state/preferences";
import { KitSwitch, kit } from "./CommunityParts";

function Range({ label, value, min, max, step, initial, initialX, onChange }: { label: string; value: number; min: number; max: number; step: number; initial: number; initialX: number; onChange: (v: number) => void }) {
  const [width, setWidth] = useState(155);
  const range = width - 12;
  const x = Math.max(0, Math.min(range, initialX / 143 * range + (value - initial) / (max - min) * range));
  const update = (position: number) => onChange(Math.max(min, Math.min(max, Number((Math.round((initial + ((position - 6) / range - initialX / 143) * (max - min)) / step) * step).toFixed(2)))));
  const keys = { onKeyDown: (event: { nativeEvent: { key: string }; preventDefault: () => void }) => { if (["ArrowLeft", "ArrowDown", "ArrowRight", "ArrowUp"].includes(event.nativeEvent.key)) { event.preventDefault(); onChange(Math.max(min, Math.min(max, Number((value + (["ArrowRight", "ArrowUp"].includes(event.nativeEvent.key) ? step : -step)).toFixed(2))))); } } };
  return <View style={styles.row}><Copy style={{ width: 72 }}>{label}</Copy><View {...keys} accessible focusable accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ min, max, now: value }} aria-valuemin={min} aria-valuemax={max} aria-valuenow={value} accessibilityActions={[{ name: "increment" }, { name: "decrement" }]} onAccessibilityAction={event => onChange(Math.max(min, Math.min(max, value + (event.nativeEvent.actionName === "increment" ? step : -step))))} onLayout={event => setWidth(event.nativeEvent.layout.width)} onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderGrant={event => update(event.nativeEvent.locationX)} onResponderMove={event => update(event.nativeEvent.locationX)} style={{ flex: 1, height: 44, justifyContent: "center", marginHorizontal: 24 }}><View pointerEvents="none" style={{ height: 4, borderRadius: 2, backgroundColor: "#FFFFFF1A" }} /><View pointerEvents="none" style={{ position: "absolute", left: 0, top: 20, height: 4, borderRadius: 2, width: x + 12, backgroundColor: kit.blue }} /><View pointerEvents="none" style={{ position: "absolute", left: x, top: 16, width: 12, height: 12, borderRadius: 6, backgroundColor: "#fff" }} /></View><View style={styles.value}><Copy style={{ fontSize: 12, lineHeight: 16 }}>{value}</Copy></View></View>;
}
function DefaultToggle({ label, value, onChange }: { label: string; value: boolean; onChange: () => void }) {
  return <View style={styles.row}><Copy style={{ flex: 1 }}>{label}</Copy><KitSwitch label={label} value={value} onChange={onChange} activeTrackColor="#434343" /></View>;
}
function AlignGlyph({ right, selected }: { right?: boolean; selected: boolean }) { return <View style={{ width: 20, height: 20, gap: 2.333, padding: 2, alignItems: right ? "flex-end" : "flex-start" }}>{[16.667, 11.667, 16.667, 11.667, 6.667].map((width, i) => <View key={i} style={{ height: 1, width, backgroundColor: selected ? "#0F0F10" : "#fff" }} />)}</View>; }
export function ReadingSettings({ open, onClose }: { open: boolean; onClose: () => void }) {
  const prefs = usePreferences();
  const reduceMotion = useMotionPolicy();
  const insets = useSafeAreaInsets();
  const bottom = Platform.OS === "web" ? 34 : insets.bottom;
  const [fontMenu, setFontMenu] = useState(false);
  const fontButton = useRef<ComponentRef<typeof MotionPressable>>(null);
  const chooseFont = (serif: boolean) => { prefs.setReading({ serif }); setFontMenu(false); fontButton.current?.focus(); };
  const select = (label: string, content: React.ReactNode, selected: boolean, onPress: () => void, width = 58) => <MotionPressable accessibilityRole="button" accessibilityLabel={label} aria-pressed={selected} accessibilityState={{ selected, disabled: !prefs.ready }} disabled={!prefs.ready} onPress={onPress} style={{ width, height: 32, alignItems: "center", justifyContent: "center", backgroundColor: selected ? "#fff" : "#434343" }}>{typeof content === "string" ? <Copy style={{ fontSize: 14, lineHeight: 20, color: selected ? "#0F0F10" : "#fff" }}>{content}</Copy> : content}</MotionPressable>;
  return <Modal visible={open} transparent animationType={reduceMotion === ReduceMotion.Always ? "none" : "fade"} onRequestClose={onClose}><View style={styles.backdrop}><MotionPressable accessibilityRole="button" accessibilityLabel="읽기 설정 닫기" onPress={onClose} style={StyleSheet.absoluteFill} />
    {/* 8201:27203: y328 / h484, with two 195px groups and 12px gap. */}
    <MotionChange changeKey={open} distance={6} accessibilityViewIsModal style={[styles.sheet, { paddingBottom: bottom + 32 }]}>
      <View style={styles.group}>
        <MotionPressable ref={fontButton} accessibilityRole="button" accessibilityLabel="본문 글꼴 선택" onPress={() => setFontMenu(!fontMenu)} style={styles.row}><Copy style={{ flex: 1 }}>글꼴</Copy><Copy style={{ color: kit.secondary }}>{prefs.serif ? "Noto Serif KR" : "Pretendard"}</Copy><Copy style={{ marginLeft: 8, color: kit.secondary }}>⌄</Copy></MotionPressable>
        <DefaultToggle label="기본 글자 크기 사용" value={prefs.defaultBodySize} onChange={() => prefs.setReading({ defaultBodySize: !prefs.defaultBodySize, fontSize: !prefs.defaultBodySize ? 16 : prefs.fontSize })} />
        <Range label="본문 크기" value={prefs.fontSize} min={8} max={32} step={1} initial={16} initialX={69} onChange={fontSize => prefs.setReading({ fontSize, defaultBodySize: false })} />
        <Range label="줄 간격" value={prefs.lineSpacing} min={1} max={3} step={0.1} initial={1.5} initialX={27} onChange={lineSpacing => prefs.setReading({ lineSpacing })} />
      </View>
      <View style={styles.group}>
        <DefaultToggle label="기본 제목 크기 사용" value={prefs.defaultTitleSize} onChange={() => prefs.setReading({ defaultTitleSize: !prefs.defaultTitleSize, titleSize: !prefs.defaultTitleSize ? 20 : prefs.titleSize })} />
        <Range label="제목 크기" value={prefs.titleSize} min={12} max={40} step={1} initial={20} initialX={69} onChange={titleSize => prefs.setReading({ titleSize, defaultTitleSize: false })} />
        <Range label="제목 간격" value={prefs.titleLineSpacing} min={1} max={2.5} step={0.1} initial={1.8} initialX={120} onChange={titleLineSpacing => prefs.setReading({ titleLineSpacing })} />
        <View style={[styles.row, { justifyContent: "space-between" }]}><View style={styles.segment}>{select("굵게", "B", prefs.bold, () => prefs.setReading({ bold: !prefs.bold }))}</View><View style={styles.segment}>{select("대소문자 유지", "Abc", !prefs.uppercase, () => prefs.setReading({ uppercase: false }))}{select("대문자", "ABC", prefs.uppercase, () => prefs.setReading({ uppercase: true }))}</View><View style={styles.segment}>{select("왼쪽 정렬", <AlignGlyph selected={prefs.align === "left"} />, prefs.align === "left", () => prefs.setReading({ align: "left" }))}{select("오른쪽 정렬", <AlignGlyph right selected={prefs.align === "right"} />, prefs.align === "right", () => prefs.setReading({ align: "right" }))}</View></View>
      </View>
      <View pointerEvents={fontMenu ? "auto" : "none"} style={styles.fontMenu}><MotionDisclosure open={fontMenu}><View style={{ backgroundColor: "#434343", padding: 4, borderRadius: 8, gap: 4 }}>{[{ serif: false, label: "고딕", name: "Pretendard" }, { serif: true, label: "명조", name: "Noto Serif KR" }].map(font => <MotionPressable key={font.label} accessibilityRole="button" accessibilityLabel={font.label} aria-pressed={prefs.serif === font.serif} accessibilityState={{ selected: prefs.serif === font.serif, disabled: !prefs.ready }} disabled={!prefs.ready} onPress={() => chooseFont(font.serif)} style={{ width: 140, height: 32, alignItems: "center", justifyContent: "center", backgroundColor: prefs.serif === font.serif ? "#fff" : "#434343" }}><Copy style={{ fontSize: 14, lineHeight: 20, color: prefs.serif === font.serif ? "#0F0F10" : "#fff" }}>{font.name}</Copy></MotionPressable>)}</View></MotionDisclosure></View>
    </MotionChange>
  </View></Modal>;
}
const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "#0009", justifyContent: "flex-end", alignItems: "center" },
  sheet: { width: "100%", maxWidth: 600, borderTopLeftRadius: 32, borderTopRightRadius: 32, backgroundColor: "#242424", padding: 16, gap: 12 },
  group: { borderRadius: 16, overflow: "hidden", gap: 1 },
  row: { height: 48, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", backgroundColor: "#2B2B2BCC" },
  value: { width: 44, height: 24, backgroundColor: "#434343", borderRadius: 38, alignItems: "center", justifyContent: "center" },
  segment: { flexDirection: "row", gap: 1, borderRadius: 32, overflow: "hidden", flexShrink: 1 },
  fontMenu: { position: "absolute", right: 28, top: 56, width: 148 },
});
