export function moveFeedIndex(index: number, direction: number, count: number) {
  return Math.max(0, Math.min(Math.max(0, count - 1), index + direction));
}
export function feedSwipeDirection(distance: number, velocity: number) {
  if (Math.abs(distance) < 60 && Math.abs(velocity) < 0.5) return 0;
  return (Math.abs(distance) >= 60 ? distance : velocity) < 0 ? 1 : -1;
}
