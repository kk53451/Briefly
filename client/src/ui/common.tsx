import { PropsWithChildren } from "react";
import {
  StyleSheet,
  Text,
  TextProps,
  View,
  ViewStyle,
} from "react-native";
import { SvgXml } from "react-native-svg";
import { Image } from "./Image";
import { Link, usePathname, router } from "expo-router";
import { vectors } from "../data/vectors";
import { usePreferences } from "../state/preferences";
import { MotionChange, MotionPressable as Pressable, SelectionMotion } from "./motion";
import { NavigationCap } from "./NavigationCap";

export function Copy({
  style,
  weight = 400,
  muted,
  ...props
}: TextProps & { weight?: 400 | 500 | 600; muted?: boolean }) {
  const { colors } = usePreferences();
  return (
    <Text
      {...props}
      style={[
        {
          fontFamily: `Pretendard${weight}`,
          color: muted ? colors.secondary : colors.text,
          fontSize: 16,
          lineHeight: 24,
        },
        style,
      ]}
    />
  );
}
export function Icon({
  name,
  size = 24,
  color,
}: {
  name: keyof typeof vectors;
  size?: number;
  color?: string;
}) {
  const { colors } = usePreferences();
  return (
    <SvgXml
      xml={vectors[name]}
      width={size}
      height={size}
      color={color || colors.text}
    />
  );
}
export function Brand({
  white = false,
  width = 97,
}: {
  white?: boolean;
  width?: number;
}) {
  const { colors } = usePreferences();
  return (
    <SvgXml
      xml={vectors.wordmark}
      width={width}
      height={(width * 72) / 209.203}
      color={white ? "#fff" : colors.text}
    />
  );
}
export function Button({
  children,
  onPress,
  label,
  secondary,
  disabled,
  style,
}: PropsWithChildren<{
  onPress: () => void;
  label?: string;
  secondary?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
}>) {
  const { colors } = usePreferences();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.button,
        {
          backgroundColor: secondary ? "transparent" : colors.action,
          borderColor: colors.action,
          opacity: disabled ? 0.4 : 1,
        },
        style,
      ]}
    >
      <Copy
        style={{
          color: secondary ? colors.text : colors.onAction,
          textAlign: "center",
        }}
      >
        {children}
      </Copy>
    </Pressable>
  );
}
export function IconButton({
  name,
  label,
  onPress,
  color,
  selected,
}: {
  name: keyof typeof vectors;
  label: string;
  onPress: () => void;
  color?: string;
  selected?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={selected === undefined ? undefined : { selected }}
      onPress={onPress}
      pressScale={0.92}
      style={styles.iconButton}
    >
      <Icon name={name} color={color} />
    </Pressable>
  );
}
export function Header({ back, title }: { back?: boolean; title?: string }) {
  return (
    <View style={styles.header}>
      {back ? (
        <IconButton
          name="back"
          label="이전 화면으로 돌아가기"
          onPress={() => router.canGoBack() ? router.back() : router.replace("/")}
        />
      ) : (
        <View style={{ width: 44 }} />
      )}
      {title ? <Copy weight={600}>{title}</Copy> : <Brand />}
      <View style={{ width: 44 }} />
    </View>
  );
}
export function Navigation() {
  const pathname = usePathname();
  const items = [
    { label: "홈", href: "/", icon: "home" },
    { label: "피드", href: "/feed", icon: "issues" },
    { label: "팟캐스트", href: "/podcasts", icon: "listen" },
    { label: "프로필", href: "/settings", icon: "settings" },
  ] as const;
  return (
    <View style={[styles.nav, pathname === "/" && { paddingBottom: 16 }]} role="navigation" accessibilityLabel="주요 메뉴">
      {pathname !== "/feed" && <NavigationCap />}
      {items.map((item) => {
        const selected =
          item.href === "/"
            ? pathname === "/"
            : item.href === "/podcasts"
              ? ["/edition", "/player", "/podcasts", "/shows", "/show", "/episodes", "/playlist"].includes(pathname)
              : pathname.startsWith(item.href);
        return (
          <Link
            href={item.href}
            asChild
            key={item.href}
            aria-current={selected ? "page" : undefined}
            style={{ textDecorationLine: "none" }}
          >
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={item.label}
              accessibilityState={{ selected }}
              style={styles.navItem}
            >
              {item.href === "/settings" ? <MotionChange changeKey={selected} distance={0} style={{ alignItems: "center", gap: 2 }}>
                <Image source={require("../../assets/figma-article/profile.webp")} style={{ width: 24, height: 24, borderRadius: 12 }} />
                <Copy style={[styles.navLabel, { opacity: selected ? 1 : 0.5 }]}>{item.label}</Copy>
              </MotionChange> : <SelectionMotion active={selected} style={{ alignItems: "center", gap: 2 }}>
                <Icon name={item.icon} color="#fff" /><Copy style={styles.navLabel}>{item.label}</Copy>
              </SelectionMotion>}
            </Pressable>
          </Link>
        );
      })}
    </View>
  );
}
const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderWidth: 1,
    borderRadius: 888,
    alignItems: "center",
    justifyContent: "center",
  },
  iconButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  header: {
    height: 64,
    paddingHorizontal: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  nav: {
    flexDirection: "row",
    paddingHorizontal: 8,
    paddingTop: 12,
    paddingBottom: 0,
    gap: 1,
    backgroundColor: "#000",
  },
  navItem: {
    flex: 1,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  navLabel: { color: "#fff", fontSize: 10, lineHeight: 16 },
});
