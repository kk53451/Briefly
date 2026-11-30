export function normalizePlaylist(value: unknown, validIds: string[]): string[] {
  if (!Array.isArray(value)) return [...validIds];
  return [...new Set(value.filter((id): id is string => typeof id === "string" && validIds.includes(id)))];
}

export function movePlaylistItem(ids: string[], id: string, direction: -1 | 1): string[] {
  const index = ids.indexOf(id);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= ids.length) return ids;
  const next = [...ids];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}
