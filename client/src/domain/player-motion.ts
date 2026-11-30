// Coordinates are in screen points. These functions also run on the UI runtime.
const distance = 120;
const resistance = 0.55;

export function rubberBand(value: number) {
  "worklet";
  return resistance * distance * value / (distance + resistance * value);
}

export function resistPosition(raw: number, max: number) {
  "worklet";
  if (raw < 0) return -rubberBand(-raw);
  if (raw > max) return max + rubberBand(raw - max);
  return raw;
}

export function logicalPosition(visual: number, max: number) {
  "worklet";
  const excess = visual < 0 ? -visual : visual > max ? visual - max : 0;
  if (!excess) return visual;
  const bounded = Math.min(excess, distance - 0.01);
  const raw = distance * bounded / (resistance * (distance - bounded));
  return visual < 0 ? -raw : max + raw;
}

export function screenVelocity(raw: number, velocity: number, max: number) {
  "worklet";
  const excess = raw < 0 ? -raw : raw > max ? raw - max : 0;
  const slope = excess ? resistance / (1 + resistance * excess / distance) ** 2 : 1;
  return Math.max(-1800, Math.min(1800, velocity * slope));
}

export function shouldExpand(position: number, velocity: number, max: number) {
  "worklet";
  return position + velocity * 0.18 < max / 2;
}
