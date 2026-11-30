import { useCallback } from "react";
import { createStandardRouterNavigator, StackRouter, router, type NavigatorContentProps } from "expo-router";
import { usePlaybackSession } from "../state/playback";
import { PlayerFrame } from "./PlayerFrame";
import { ScreenSwap } from "./ScreenSwap";

function PlayerRoutes({ state, descriptors, actions }: NavigatorContentProps<object>) {
  const focused = state.routes[state.index];
  const expanded = focused.name === "player";
  // Retain the reader's descriptor/key under the player to preserve scroll and
  // local state. No copied screen and no new audio engine.
  const background = expanded
    ? state.routes.slice(0, state.index).findLast((route) => route.name !== "player")
    : focused;
  const player = usePlaybackSession();
  const collapse = useCallback(() => {
    if (!expanded) return;
    if (state.index > 0) actions.back();
    else router.replace(`/issues/${player.issue.id}`);
  }, [actions, expanded, player.issue.id, state.index]);
  // The legacy 024 audio engine stays mounted, but its unrelated handle/mini
  // controls must not be added to the kit's screens.
  return <PlayerFrame expanded={expanded} disabled={!["player", "edition", "issues/[id]"].includes(focused.name)}
    navigationKey={focused.key} onCollapse={collapse}>
    {background && <ScreenSwap screenKey={background.key} routeKey={background.href ?? "/"}>{descriptors[background.key].render()}</ScreenSwap>}
    {expanded && descriptors[focused.key].render()}
  </PlayerFrame>;
}

// SDK 58's supported custom navigator keeps URL/history/deep links in Router.
export const PlayerNavigator = createStandardRouterNavigator(PlayerRoutes, StackRouter);
