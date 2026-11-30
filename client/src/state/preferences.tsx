import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createContext,
  PropsWithChildren,
  useContext,
  useEffect,
  useState,
} from "react";
import { useColorScheme } from "react-native";
import tokens from "../data/design-tokens.json";

type Mode = "light" | "dark" | "system";
type Reading = { fontSize: number; lineSpacing: number; serif: boolean; bold: boolean; align: "left" | "right" | "justify"; titleSize: number; titleLineSpacing: number; uppercase: boolean; defaultBodySize: boolean; defaultTitleSize: boolean };
type Preferences = Reading & { mode: Mode; saved: string[] };
const readingDefaults: Reading = { fontSize: 16, lineSpacing: 1.5, serif: false, bold: false, align: "left", titleSize: 20, titleLineSpacing: 1.8, uppercase: false, defaultBodySize: true, defaultTitleSize: true };
const defaults: Preferences = { mode: "dark", saved: [], ...readingDefaults };
const bounded = (value: unknown, min: number, max: number, fallback: number) => typeof value === "number" && Number.isFinite(value) && value >= min && value <= max ? value : fallback;
const Context = createContext<ReturnType<typeof usePreferencesValue> | null>(
  null,
);
function usePreferencesValue() {
  const system = useColorScheme();
  const [prefs, setPrefs] = useState(defaults);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState(false);
  useEffect(() => {
    AsyncStorage.getItem("briefly-client-preferences-v1")
      .then((value) => {
        if (!value) return;
        const data = JSON.parse(value);
        setPrefs({
          mode: ["light", "dark", "system"].includes(data.mode)
            ? data.mode
            : "system",
          saved: Array.isArray(data.saved)
            ? data.saved.filter((id: unknown) => typeof id === "string")
            : [],
          fontSize: bounded(data.fontSize, 8, 32, 16),
          lineSpacing: bounded(data.lineSpacing, 1, 3, 1.5),
          serif: data.serif === true,
          bold: data.bold === true,
          align: data.align === "justify" || data.align === "right" ? data.align : "left",
          titleSize: bounded(data.titleSize, 12, 40, 20),
          titleLineSpacing: bounded(data.titleLineSpacing, 1, 2.5, 1.8),
          uppercase: data.uppercase === true,
          defaultBodySize: data.defaultBodySize !== false,
          defaultTitleSize: data.defaultTitleSize !== false,
        });
      })
      .catch(() => setStorageError(true))
      .finally(() => setReady(true));
  }, []);
  useEffect(() => {
    if (ready)
      AsyncStorage.setItem(
        "briefly-client-preferences-v1",
        JSON.stringify(prefs),
      ).catch(() => setStorageError(true));
  }, [prefs, ready]);
  const theme =
    prefs.mode === "system"
      ? system === "dark"
        ? "dark"
        : "light"
      : prefs.mode;
  const colors = {
    canvas: tokens.color.canvas[theme],
    surface: tokens.color.surface[theme],
    text: tokens.color["text.primary"][theme],
    secondary: tokens.color["text.secondary"][theme],
    border: tokens.color.border[theme],
    action: tokens.color["action.primary"][theme],
    onAction: tokens.color["action.onPrimary"][theme],
  };
  return {
    ...prefs,
    ready,
    storageError,
    theme,
    colors,
    setMode: (mode: Mode) => setPrefs((p) => ({ ...p, mode })),
    setReading: (reading: Partial<Reading>) => setPrefs((p) => ({ ...p, ...reading })),
    resetReading: () => setPrefs((p) => ({ ...p, ...readingDefaults })),
    cycleFont: () =>
      setPrefs((p) => ({
        ...p,
        fontSize: p.fontSize === 16 ? 19 : p.fontSize === 19 ? 22 : 16,
      })),
    toggleSaved: (id: string) =>
      setPrefs((p) => ({
        ...p,
        saved: p.saved.includes(id)
          ? p.saved.filter((x) => x !== id)
          : [...p.saved, id],
      })),
  };
}
export function PreferencesProvider({ children }: PropsWithChildren) {
  const value = usePreferencesValue();
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function usePreferences() {
  const value = useContext(Context);
  if (!value) throw new Error("PreferencesProvider missing");
  return value;
}
