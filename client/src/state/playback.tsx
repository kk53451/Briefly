import {
  createContext,
  PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  useAudioPlayer,
  useAudioPlayerStatus,
  setAudioModeAsync,
} from "expo-audio";
import { audio, audioSource, edition } from "../data/catalog";
import { clampTime, segmentAt } from "../domain/edition";

type PlaybackValue = ReturnType<typeof usePlaybackValue>;
type PlaybackSession = Omit<PlaybackValue, "time">;
type PlaybackClock = Pick<PlaybackValue, "time" | "duration">;
const SessionContext = createContext<PlaybackSession | null>(null);
const ClockContext = createContext<PlaybackClock | null>(null);
function usePlaybackValue() {
  const player = useAudioPlayer(audioSource, { updateInterval: 250 });
  const status = useAudioPlayerStatus(player);
  const [error, setError] = useState<string | null>(null);
  const [started, setStarted] = useState(false);
  const hasInteracted = useRef(false);
  const restored = useRef(false);
  const lockScreenPlayer = useRef<typeof player | null>(null);
  const [storedTime, setStoredTime] = useState<number | null>(null);
  const position = useRef(0);
  const key = `briefly-playback-${edition.id}-${edition.revision}`;
  const time = clampTime(status.currentTime || 0, audio.duration);
  const pausedPosition = status.playing ? null : time;
  useEffect(() => {
    position.current = time;
  }, [time]);
  const segment = segmentAt(audio.segments, time);
  const issue = edition.issues.find((x) => x.id === segment.issueId)!;
  useEffect(() => {
    setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      interruptionMode: "doNotMix",
    }).catch(() =>
      setError("오디오 설정을 확인하지 못했어요. 다시 시도해 주세요."),
    );
    AsyncStorage.getItem(key)
      .then((value) => {
        const n = Number(value);
        setStoredTime(Number.isFinite(n) ? clampTime(n, audio.duration) : 0);
      })
      .catch(() => setStoredTime(0));
  }, [key]);
  useEffect(() => {
    if (status.isLoaded && storedTime !== null && !restored.current) {
      restored.current = true;
      if (
        !hasInteracted.current &&
        storedTime > 0 &&
        storedTime < audio.duration - 0.5
      ) {
        player
          .seekTo(storedTime)
          .then(() => setStarted(true))
          .catch(() => setError("이어 듣기 위치를 불러오지 못했어요."));
      }
    }
  }, [status.isLoaded, storedTime, player]);
  useEffect(() => {
    const save = () => {
      if (hasInteracted.current || restored.current)
        AsyncStorage.setItem(key, String(position.current)).catch(() => {});
    };
    const interval = setInterval(save, 2000);
    if (Platform.OS === "web") window.addEventListener("pagehide", save);
    return () => {
      clearInterval(interval);
      save();
      if (Platform.OS === "web") window.removeEventListener("pagehide", save);
    };
  }, [key]);
  useEffect(() => {
    if (Platform.OS === "web") return;
    const metadata = {
      title: issue.short,
      artist: "Briefly",
      albumTitle: edition.title,
    };
    if (status.playing || lockScreenPlayer.current === player) {
      // Refresh both metadata and the paused position: Android 10 keeps the old
      // session position after a paused seek when only metadata is updated.
      // Register only after playback so restoring never claims media controls.
      player.setActiveForLockScreen(true, metadata);
      lockScreenPlayer.current = player;
    }
  }, [issue.short, status.playing, pausedPosition, player]);
  const seek = useCallback(async (target: number) => {
    hasInteracted.current = true;
    try {
      await player.seekTo(clampTime(target, audio.duration));
      setError(null);
    } catch {
      setError("재생 위치를 옮기지 못했어요. 다시 눌러 주세요.");
    }
  }, [player]);
  const playIssue = useCallback(async (id: string) => {
    const target = audio.segments.find((s) => s.issueId === id);
    if (!target || !status.isLoaded) return;
    hasInteracted.current = true;
    try {
      await player.seekTo(target.start);
      player.play();
      setStarted(true);
      setError(null);
    } catch {
      setError("재생하지 못했어요. 재생 버튼을 다시 눌러 주세요.");
    }
  }, [player, status.isLoaded]);
  const toggle = useCallback(async () => {
    if (!status.isLoaded) return;
    hasInteracted.current = true;
    try {
      if (status.playing) player.pause();
      else {
        if (position.current >= audio.duration - 0.3) await player.seekTo(0);
        player.play();
        setStarted(true);
      }
      setError(null);
    } catch {
      setError("재생하지 못했어요. 재생 버튼을 다시 눌러 주세요.");
    }
  }, [player, status.isLoaded, status.playing]);
  return {
    time,
    duration: audio.duration,
    loaded: status.isLoaded,
    playing: status.playing,
    buffering: status.isBuffering,
    started,
    issue,
    segment,
    error:
      error ||
      (status.error
        ? "오디오 파일을 불러오지 못했어요. 연결을 확인하고 다시 열어 주세요."
        : null),
    seek,
    playIssue,
    toggle,
  };
}
const idlePlayback: PlaybackValue = {
  time: 0,
  duration: audio.duration,
  loaded: false,
  playing: false,
  buffering: false,
  started: false,
  issue: edition.issues[0],
  segment: audio.segments[0],
  error: null,
  seek: async () => {},
  playIssue: async () => {},
  toggle: async () => {},
};

function PlaybackContexts({ value, children }: PropsWithChildren<{ value: PlaybackValue }>) {
  const { time, duration, loaded, playing, buffering, started, issue, segment, error, seek, playIssue, toggle } = value;
  // Only clock readers receive the 250 ms playback updates. A stable session
  // keeps the navigator, reader and static player content out of those commits.
  const session = useMemo(() => ({
    duration, loaded, playing, buffering, started, issue, segment, error, seek, playIssue, toggle,
  }), [duration, loaded, playing, buffering, started, issue, segment, error, seek, playIssue, toggle]);
  const clock = useMemo(() => ({ time, duration }), [time, duration]);
  return (
    <SessionContext.Provider value={session}>
      <ClockContext.Provider value={clock}>{children}</ClockContext.Provider>
    </SessionContext.Provider>
  );
}

function LivePlaybackProvider({ children }: PropsWithChildren) {
  const value = usePlaybackValue();
  return <PlaybackContexts value={value}>{children}</PlaybackContexts>;
}
const subscribeToHydration = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;
export function PlaybackProvider({ children }: PropsWithChildren) {
  const mounted = useSyncExternalStore(
    subscribeToHydration,
    getClientSnapshot,
    getServerSnapshot,
  );
  // expo-audio constructs a browser Audio element. Keep complete readable HTML during
  // static rendering and hydration, and create the real engine only after mount.
  return !mounted && Platform.OS === "web" ? (
    <PlaybackContexts value={idlePlayback}>{children}</PlaybackContexts>
  ) : (
    <LivePlaybackProvider>{children}</LivePlaybackProvider>
  );
}
export function usePlaybackSession() {
  const value = useContext(SessionContext);
  if (!value) throw new Error("PlaybackProvider missing");
  return value;
}

export function usePlaybackClock() {
  const value = useContext(ClockContext);
  if (!value) throw new Error("PlaybackProvider missing");
  return value;
}

// Compatibility for controls that also display or seek relative to the clock.
// Screens without a timeline should subscribe to usePlaybackSession instead.
export function usePlayback(): PlaybackValue {
  return { ...usePlaybackSession(), ...usePlaybackClock() };
}
