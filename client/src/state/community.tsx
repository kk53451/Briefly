import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, PropsWithChildren, useCallback, useContext, useEffect, useState } from "react";
import { LocalComment, publishers, seedComments, topics } from "../data/community";

type CommunityState = {
  profile: { name: string } | null;
  selectedTopics: string[];
  topicOrder: string[];
  followedPublishers: string[];
  notifications: string[];
  comments: LocalComment[];
  onboarded: boolean;
};
const topicIds = topics.map(t => t.id) as string[];
const publisherIds = publishers.map(p => p.id) as string[];
const defaults: CommunityState = { profile: null, selectedTopics: ["business", "culture", "sport", "health", "food", "style", "science-extra"], topicOrder: topicIds, followedPublishers: ["cbs", "nyt", "guardian", "cnn", "cnbc", "wsj", "bbc"], notifications: ["cbs", "nyt", "guardian", "cnn", "post"], comments: seedComments, onboarded: false };
const storageKey = "briefly-community-v1";
const toggle = (items: string[], id: string) => items.includes(id) ? items.filter(x => x !== id) : [...items, id];
function uniqueAllowed(value: unknown, allowed: string[], fallback: string[]) {
  return Array.isArray(value) ? [...new Set(value.filter((v): v is string => typeof v === "string" && allowed.includes(v)))] : fallback;
}
function useCommunityValue() {
  const [state, setState] = useState(defaults);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState(false);
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(storageKey).then(raw => {
      if (!raw || !active) return;
      const data = JSON.parse(raw);
      if (!data || typeof data !== "object") return;
      const order = uniqueAllowed(data.topicOrder, topicIds, topicIds);
      const savedComments = Array.isArray(data.comments) ? data.comments.filter((c: Partial<LocalComment>) => c && typeof c.id === "string" && typeof c.issueId === "string" && typeof c.author === "string" && typeof c.body === "string" && c.body.length <= 1000 && (c.parentId === undefined || typeof c.parentId === "string")).map((c: LocalComment) => ({ ...c, liked: Boolean(c.liked), local: Boolean(c.local) })) : seedComments;
      setState({ profile: typeof data.profile?.name === "string" ? { name: data.profile.name.slice(0, 20) } : null,
        selectedTopics: uniqueAllowed(data.selectedTopics, topicIds, defaults.selectedTopics), topicOrder: [...order, ...topicIds.filter(id => !order.includes(id))],
        followedPublishers: uniqueAllowed(data.followedPublishers, publisherIds, defaults.followedPublishers), notifications: uniqueAllowed(data.notifications, publisherIds, defaults.notifications),
        comments: [...seedComments.map(seed => ({ ...seed, liked: savedComments.find((saved: LocalComment) => saved.id === seed.id)?.liked ?? seed.liked })), ...savedComments.filter((saved: LocalComment) => saved.local).map((saved: LocalComment) => ({ ...saved, issueId: saved.issueId === "seat" ? "chatgpt" : saved.issueId }))], onboarded: data.onboarded === true });
    }).catch(() => { if (active) setStorageError(true); }).finally(() => { if (active) setReady(true); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (ready) AsyncStorage.setItem(storageKey, JSON.stringify(state)).catch(() => setStorageError(true));
  }, [state, ready]);
  const completeOnboarding = useCallback(() => setState(s => ({ ...s, onboarded: true })), []);
  return {
    ...state, ready, storageError, completeOnboarding,
    setProfile: (name: string) => setState(s => ({ ...s, profile: { name: name.trim().slice(0, 20) || "독자" } })),
    signOut: () => setState(s => ({ ...s, profile: null })),
    toggleTopic: (id: string) => { if (ready && topicIds.includes(id)) setState(s => ({ ...s, selectedTopics: toggle(s.selectedTopics, id) })); },
    togglePublisher: (id: string) => { if (ready && publisherIds.includes(id)) setState(s => ({ ...s, followedPublishers: toggle(s.followedPublishers, id) })); },
    toggleNotification: (id: string) => { if (ready && publisherIds.includes(id)) setState(s => ({ ...s, notifications: toggle(s.notifications, id) })); },
    moveTopic: (id: string, direction: -1 | 1) => setState(s => { const order = [...s.topicOrder]; const i = order.indexOf(id); const j = i + direction; if (!ready || i < 0 || j < 0 || j >= order.length) return s; [order[i], order[j]] = [order[j], order[i]]; return { ...s, topicOrder: order }; }),
    reorderTopic: (id: string, index: number) => setState(s => { if (!ready || !s.topicOrder.includes(id)) return s; const order = s.topicOrder.filter(value => value !== id); order.splice(Math.max(0, Math.min(order.length, index)), 0, id); return { ...s, topicOrder: order }; }),
    addComment: (issueId: string, body: string, parentId?: string) => {
      if (!ready || !body.trim() || body.trim().length > 1000) return false;
      setState(s => ({ ...s, comments: [...s.comments, { id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, issueId, body: body.trim(), author: s.profile?.name || "나", parentId, liked: false, local: true }] }));
      return true;
    },
    toggleLike: (id: string) => { if (ready) setState(s => ({ ...s, comments: s.comments.map(c => c.id === id ? { ...c, liked: !c.liked } : c) })); },
  };
}
const Context = createContext<ReturnType<typeof useCommunityValue> | null>(null);
export function CommunityProvider({ children }: PropsWithChildren) { return <Context.Provider value={useCommunityValue()}>{children}</Context.Provider>; }
export function useCommunity() { const value = useContext(Context); if (!value) throw new Error("CommunityProvider missing"); return value; }
