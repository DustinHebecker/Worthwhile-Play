/** Small vector helpers (pure). World: x down the mountain, y to the left, z up; metres, seconds, radians. */
export type Vec3 = readonly [number, number, number];

export const G = 9.81;
export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
/** 0 below a, 1 above b, smooth in between. */
export function smooth(a: number, b: number, v: number): number {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}
export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
/** a + b · k */
export const along = (a: Vec3, b: Vec3, k: number): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const length = (a: Vec3): number => Math.sqrt(dot(a, a));
export function unit(a: Vec3): Vec3 {
  const l = length(a);
  return l > 1e-9 ? scale(a, 1 / l) : [1, 0, 0];
}
/** The angle brought into −π … π. */
export function wrap(a: number): number {
  const t = (a + Math.PI) % (2 * Math.PI);
  return (t < 0 ? t + 2 * Math.PI : t) - Math.PI;
}

export type Knot = readonly [x: number, value: number];
/** A smooth curve through knots (cubic Hermite, slopes from the neighbours); constant beyond the ends. */
export function curve(knots: readonly Knot[]): (x: number) => number {
  const n = knots.length;
  const slope = knots.map((_, i) => {
    const a = knots[Math.max(0, i - 1)]!;
    const b = knots[Math.min(n - 1, i + 1)]!;
    return i === 0 || i === n - 1 ? 0 : (b[1] - a[1]) / (b[0] - a[0]);
  });
  return (x) => {
    if (x <= knots[0]![0]) return knots[0]![1];
    if (x >= knots[n - 1]![0]) return knots[n - 1]![1];
    let i = 0;
    while (knots[i + 1]![0] < x) i++;
    const [x0, v0] = knots[i]!;
    const [x1, v1] = knots[i + 1]!;
    const d = x1 - x0;
    const t = (x - x0) / d;
    const [t2, t3] = [t * t, t * t * t];
    return (2 * t3 - 3 * t2 + 1) * v0 + (t3 - 2 * t2 + t) * d * slope[i]! + (3 * t2 - 2 * t3) * v1 + (t3 - t2) * d * slope[i + 1]!;
  };
}
/** Straight lines between knots; constant beyond the ends. */
export function lines(knots: readonly Knot[]): (x: number) => number {
  const n = knots.length;
  return (x) => {
    if (x <= knots[0]![0]) return knots[0]![1];
    if (x >= knots[n - 1]![0]) return knots[n - 1]![1];
    let i = 0;
    while (knots[i + 1]![0] < x) i++;
    return mix(knots[i]![1], knots[i + 1]![1], (x - knots[i]![0]) / (knots[i + 1]![0] - knots[i]![0]));
  };
}
/** Height lost since x = 0 on a way whose gradient runs through `knots` (exact integral of the straight lines). */
export function descent(knots: readonly Knot[]): (x: number) => number {
  const at = lines(knots);
  const sums = [0];
  for (let i = 1; i < knots.length; i++) sums.push(sums[i - 1]! + ((knots[i]![1] + knots[i - 1]![1]) / 2) * (knots[i]![0] - knots[i - 1]![0]));
  const raw = (x: number): number => {
    const first = knots[0]!;
    if (x <= first[0]) return (x - first[0]) * first[1];
    let i = 0;
    while (i < knots.length - 1 && knots[i + 1]![0] < x) i++;
    return sums[i]! + ((knots[i]![1] + at(x)) / 2) * (x - knots[i]![0]);
  };
  const zero = raw(0);
  return (x) => raw(x) - zero;
}
