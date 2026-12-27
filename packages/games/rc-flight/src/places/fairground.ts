/**
 * Fairground on the day before it opens: gates and shutters are closed, nobody is about, the rides run empty to try them out. A big wheel without
 * a hub that one flies through, a roller coaster with a loop, a circus tent, a lane between stalls. Own design; nothing bears a name.
 */
import { createRng } from '@wp/game-core';
import { lineOf, type Gate } from '../course';
import { once } from '../lazy';
import { add, clamp, cross, length, scale, sub, type Vec3 } from '../math';
import type { Mover, PlaceDef, Pose, Strip, Thing } from '../place';
import { along, ball, bar, box, woods } from './build';
import { houses } from './village';

type Paint = Omit<Thing, 'solid'>;
const WHITE: Paint = { look: 'gloss', colour: 0xf3f0e6 };
const RED: Paint = { look: 'gloss', colour: 0xc23b34 };
const BLUE: Paint = { look: 'gloss', colour: 0x2c6fa6 };
const YELLOW: Paint = { look: 'gloss', colour: 0xe8b62f };
const TEAL: Paint = { look: 'gloss', colour: 0x2a8f88 };
const STEEL: Paint = { look: 'metal', colour: 0x8d979d };
const WOOD: Paint = { look: 'boards', colour: 0xb48a5c };
const GAY = [0xc23b34, 0x2c6fa6, 0xe8b62f, 0x2a8f88, 0xd9742c, 0x8a5fa8] as const;
const cloth = (colour: number): Paint => ({ look: 'fabric', colour });
/** A pointed roof: a cone over the ball one can hit. */
const cone = (colour: number, at: Vec3, r: number): Thing => ({ ...cloth(colour), draw: 'fir', solid: { kind: 'ball', at, r } });

/* ---------- The big wheel: a ring that rolls in its stand, cabins hang from it, nothing in its middle. ---------- */
export const WHEEL = { p: [70, 4, 27] as Vec3, r: 19, cabins: 12, pace: 0.09 } as const;
/** A round ring across x, of straight pieces. */
function ring(paint: Paint, [x, y, z]: Vec3, r: number, thick: number, n: number): Thing[] {
  const at = (k: number): Vec3 => [x, y + r * Math.cos((k / n) * 2 * Math.PI), z + r * Math.sin((k / n) * 2 * Math.PI)];
  return Array.from({ length: n }, (_, k) => bar(paint, at(k), at(k + 1), thick));
}
function wheelStand(): Thing[] {
  const [x, y, z] = WHEEL.p;
  const out: Thing[] = [];
  for (const s of [-1, 1]) out.push(...ring(WHITE, [x + s * 1.7, y, z], WHEEL.r, 0.28, 32), ...ring(RED, [x + s * 1.7, y, z], WHEEL.r + 1.6, 0.16, 32));
  // Masts at both sides that hold it, and a cradle of rollers below.
  for (const v of [-1, 1]) {
    const edge = y + v * (WHEEL.r + 3.4);
    for (const s of [-1, 1]) out.push(bar(BLUE, [x + s * 6, edge + v * 3, 0], [x + s * 1.9, edge, z + 3], 0.42), bar(BLUE, [x + s * 1.9, edge, z], [x + s * 1.9, edge - v * 2, z], 0.3), bar(BLUE, [x + s * 6.5, y + v * 9, 0], [x + s * 2.4, y + v * 9, z - Math.sqrt((WHEEL.r + 1.7) ** 2 - 81)], 0.34));
    out.push(bar(BLUE, [x - 1.9, edge, z + 3], [x + 1.9, edge, z + 3], 0.3), bar(STEEL, [x - 2.4, y + v * 9, z - Math.sqrt((WHEEL.r + 1.7) ** 2 - 81) - 0.4], [x + 2.4, y + v * 9, z - Math.sqrt((WHEEL.r + 1.7) ** 2 - 81) - 0.4], 0.4));
  }
  out.push(box(WOOD, [x - 7, x + 7], [y - 5, y + 5], [0, 0.9]), box(WHITE, [x + 3.8, x + 6.4], [y - 8.4, y - 5.8], [0, 2.8]), box(RED, [x + 3.4, x + 6.8], [y - 8.8, y - 5.4], [2.8, 3.1]));
  return out;
}
const turning = (id: string, p: Vec3, pace: number, things: readonly Thing[]): Mover => ({ id, things, pose: (t) => ({ p, h: 0, roll: t * pace }) });
/** The lattice between its rings: turns, and is only drawn, as the ring itself is there all round. */
const lattice = turning('wheel', WHEEL.p, WHEEL.pace, Array.from({ length: 36 }, (_, k): Thing => {
  const at = (i: number, x: number, r: number): Vec3 => [x, r * Math.cos((i / 36) * 2 * Math.PI), r * Math.sin((i / 36) * 2 * Math.PI)];
  return { ...bar({ look: 'gloss', colour: GAY[Math.floor(k / 3) % 6]! }, at(k, k % 2 ? 1.7 : -1.7, WHEEL.r + (k % 4 < 2 ? 0 : 1.6)), at(k + 1, k % 2 ? -1.7 : 1.7, WHEEL.r + (k % 4 < 2 ? 1.6 : 0)), 0.1), soft: true };
}));
/** A cabin that always hangs upright. */
const cabin = (id: string, p: Vec3, r: number, pace: number, a: number, colour: number, size: number): Mover => ({
  id,
  things: [
    box({ look: 'gloss', colour }, [-1.1 * size, 1.1 * size], [-1 * size, 1 * size], [-2.6 * size, -1.6 * size]), box({ look: 'gloss', colour }, [-1.2 * size, 1.2 * size], [-1.1 * size, 1.1 * size], [-0.55 * size, -0.35 * size]),
    ...[-1, 1].flatMap((u) => [-0.9, 0.9].map((v) => bar(WHITE, [u * size, v * size, -1.6 * size], [u * size, v * size, -0.5 * size], 0.05))), bar(STEEL, [-1.7 * size, 0, 0], [1.7 * size, 0, 0], 0.09), bar(STEEL, [0, 0, 0], [0, 0, -0.4 * size], 0.09)
  ],
  pose: (t) => ({ p: [p[0], p[1] + r * Math.cos(a + t * pace), p[2] + r * Math.sin(a + t * pace)], h: 0 })
});

/** The old small wheel with spokes: through it only when no spoke is in the way. */
export const OLD = { p: [112, -92, 15.5] as Vec3, r: 12, pace: 0.16, spokes: 6 } as const;
const oldStand = (): Thing[] => [
  ...ring(TEAL, OLD.p, OLD.r, 0.2, 24),
  ...[-1, 1].flatMap((s) => [-1, 1].map((v) => bar(WHITE, [OLD.p[0] + s * 2.6, OLD.p[1] + v * 7, 0], [OLD.p[0] + s * 1.6, OLD.p[1], OLD.p[2]], 0.28))), bar(STEEL, [OLD.p[0] - 1.8, OLD.p[1], OLD.p[2]], [OLD.p[0] + 1.8, OLD.p[1], OLD.p[2]], 0.5)
];
const oldWheel: readonly Mover[] = [
  turning('old-wheel', OLD.p, OLD.pace, Array.from({ length: OLD.spokes }, (_, k) => bar(YELLOW, [0, 0, 0], [0, OLD.r * Math.cos((k / OLD.spokes) * 2 * Math.PI), OLD.r * Math.sin((k / OLD.spokes) * 2 * Math.PI)], 0.14))),
  ...Array.from({ length: OLD.spokes }, (_, k) => cabin(`old-cabin-${k}`, OLD.p, OLD.r, OLD.pace, (k / OLD.spokes) * 2 * Math.PI, GAY[k]!, 0.75))
];

/* ---------- The roller coaster ---------- */
/** The loop stands across x: one flies through it. */
export const LOOP = { x: -90.5, y: 16, low: 3, r: 9 } as const;
/** The way from the loop back to it, over the station and the lift. */
const WAY: readonly Vec3[] = [
  [-89, 6, 3.6], [-88, -4, 7.5], [-78, -12, 9], [-64, -12, 7], [-53, -5, 5.2], [-50, 8, 4.6], [-50, 21, 4.6], [-49, 33, 8.5], [-45, 43, 12.5], [-34, 49, 11], [-20, 47, 6.5], [-4, 45, 5], [10, 47, 5.5], [20, 54, 4.6], [18, 63, 3.6], [8, 66, 3],
  [-4, 66, 3], [-14, 66, 4.6], [-28, 66, 12], [-42, 66, 19.5], [-56, 66, 27], [-66, 66, 31.2], [-76, 65.5, 32], [-86, 61, 31], [-92, 52, 23], [-92.5, 42, 12], [-92, 30, 4.4]
];
const STATION = [66, 3] as const;
interface Bead {
  readonly p: Vec3;
  /** Towards the riders' heads. */
  readonly up: Vec3;
  /** Heading and pitch of a car; the pitch runs on through the loop. */
  readonly h: number;
  readonly pitch: number;
  /** Length of track up to here, m, and time a train takes to get here, s. */
  readonly s: number;
  readonly t: number;
}
/** The whole track as beads, half a metre or so apart; the last is the first again. */
export const TRACK: readonly Bead[] = (() => {
  const points: { p: Vec3; loop: number | null }[] = [];
  const turns = 56;
  for (let k = 0; k <= turns; k++) {
    const a = (k / turns) * 2 * Math.PI;
    points.push({ p: [LOOP.x - 1.5 + (3 * k) / turns, LOOP.y - LOOP.r * Math.sin(a), LOOP.low + LOOP.r * (1 - Math.cos(a))], loop: a });
  }
  // Through its foot the loop runs level: the way there is joined on both sides.
  const ends: readonly Vec3[] = [[LOOP.x + 1.4, LOOP.y + 3, LOOP.low], [LOOP.x + 1.5, LOOP.y, LOOP.low], ...WAY, [LOOP.x - 1.5, LOOP.y + 5, LOOP.low + 0.2], [LOOP.x - 1.5, LOOP.y, LOOP.low], [LOOP.x - 1.5, LOOP.y - 4, LOOP.low]];
  for (let i = 1; i + 2 < ends.length; i++) {
    const [a, b, c, d] = [ends[i - 1]!, ends[i]!, ends[i + 1]!, ends[i + 2]!];
    const n = Math.max(2, Math.round(length(sub(c, b)) / 0.7));
    for (let k = 1; k <= n; k++) {
      const t = k / n;
      points.push({ p: [0, 1, 2].map((j) => 0.5 * (2 * b[j]! + (c[j]! - a[j]!) * t + (2 * a[j]! - 5 * b[j]! + 4 * c[j]! - d[j]!) * t * t + (3 * b[j]! - a[j]! - 3 * c[j]! + d[j]!) * t * t * t)) as unknown as Vec3, loop: null });
    }
  }
  const out: Bead[] = [];
  let [s, t] = [0, 0];
  points.forEach(({ p, loop }, i) => {
    const [before, after] = [points[i ? i - 1 : points.length - 2]!.p, points[i + 1 < points.length ? i + 1 : 1]!.p];
    const way = scale(sub(after, before), 1 / length(sub(after, before)));
    const flat = Math.hypot(way[0], way[1]);
    const [h, pitch] = loop === null ? [Math.atan2(way[1], way[0]), Math.atan2(way[2], flat)] : [-Math.PI / 2, loop];
    const left: Vec3 = [-Math.sin(h), Math.cos(h), 0];
    if (i) {
      const step = length(sub(p, points[i - 1]!.p));
      s += step;
      t += step / speedAt(p);
    }
    out.push({ p, up: cross(way, left), h, pitch, s, t });
  });
  return out;
})();
/** Slow through the station and up the lift, else as fast as the height lost makes it; the rest goes into friction. */
function speedAt([x, y, z]: Vec3): number {
  if (Math.abs(y - STATION[0]) < 1.5 && x > -66 && x < 12) return z < 4 ? 2.2 : 3.6;
  return Math.sqrt(10 + 8.5 * Math.max(0, 32 - z));
}
export const LAP = TRACK[TRACK.length - 1]!.t;
/** A car on the track, `behind` metres behind the first. */
export function carAt(seconds: number, behind: number): Pose {
  const t = ((seconds % LAP) + LAP) % LAP;
  const find = (v: number, of: 's' | 't'): readonly [Bead, Bead, number] => {
    let [lo, hi] = [0, TRACK.length - 1];
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (TRACK[m]![of] <= v) lo = m;
      else hi = m;
    }
    const [a, b] = [TRACK[lo]!, TRACK[hi]!];
    return [a, b, clamp((v - a[of]) / (b[of] - a[of]), 0, 1)];
  };
  const whole = TRACK[TRACK.length - 1]!.s;
  const [a, b, k] = find(t, 't');
  const [c, d, m] = find((((a.s + (b.s - a.s) * k - behind) % whole) + whole) % whole, 's');
  const near = (u: number, v: number): number => u + Math.atan2(Math.sin(v - u), Math.cos(v - u)) * m;
  return { p: add(c.p, sub(d.p, c.p), m), h: near(c.h, d.h), pitch: near(c.pitch, d.pitch) };
}
function coaster(): Thing[] {
  const out: Thing[] = [];
  const side = (b: Bead, v: number, down: number): Vec3 => add(add(b.p, [-Math.sin(b.h), Math.cos(b.h), 0], v), b.up, -down);
  const beads = TRACK.filter((_, i) => i % 3 === 0);
  beads.push(TRACK[TRACK.length - 1]!);
  for (let i = 0; i + 1 < beads.length; i++) {
    const [a, b] = [beads[i]!, beads[i + 1]!];
    if (length(sub(a.p, b.p)) < 0.05) continue;
    for (const v of [-0.55, 0.55]) out.push(bar(RED, side(a, v, 0), side(b, v, 0), 0.09));
    out.push(bar(WHITE, side(a, 0, 0.55), side(b, 0, 0.55), 0.2), { ...bar(WHITE, side(a, -0.55, 0), side(a, 0.55, 0), 0.07), soft: true });
  }
  // Posts wherever the way to the ground is free of other track.
  let last = -9;
  for (const b of TRACK) {
    if (b.s - last < 7 || b.p[2] < 2.2 || b.up[2] < 0.75) continue;
    const foot = side(b, 0, 0.7);
    if (TRACK.some((o) => o.p[2] < b.p[2] - 3 && Math.hypot(o.p[0] - foot[0], o.p[1] - foot[1]) < 2.4)) continue;
    last = b.s;
    out.push(bar(WHITE, [foot[0], foot[1], 0], foot, 0.2));
    if (b.p[2] > 11) for (const v of [-1, 1]) out.push(bar(WHITE, add([foot[0], foot[1], 0], [-Math.sin(b.h), Math.cos(b.h), 0], v * b.p[2] * 0.2), add(foot, [0, 0, -1.5]), 0.14));
  }
  // The loop is held at its sides.
  for (const v of [-1, 1]) out.push(bar(WHITE, [LOOP.x, LOOP.y + v * (LOOP.r + 6.5), 0], [LOOP.x, LOOP.y + v * (LOOP.r + 0.8), LOOP.low + LOOP.r], 0.3), bar(WHITE, [LOOP.x, LOOP.y + v * (LOOP.r + 4), 8], [LOOP.x, LOOP.y + v * (LOOP.r * 0.75), LOOP.low + LOOP.r * 1.75], 0.18));
  // The station: a platform under a striped roof.
  out.push(box(WOOD, [-8, 12], [67.6, 71], [0, 2.6]), box(WOOD, [-8, 12], [61.5, 64.4], [0, 2.6]), ...along(-8, 12, 5).map(([a, b], i) => box(cloth(i % 2 ? 0xf3f0e6 : 0xc23b34), [a, b], [61, 71.5], [7.2, 7.5])));
  for (const x of [-7.6, 2, 11.6]) for (const y of [61.8, 70.8]) out.push(bar(WHITE, [x, y, 0], [x, y, 7.2], 0.16));
  return out;
}
const train: readonly Mover[] = [0, 1, 2, 3].map((k): Mover => ({
  id: `train-${k}`,
  things: [
    box({ look: 'gloss', colour: k ? 0x2c6fa6 : 0xe8b62f }, [-1.05, 1.05], [-0.65, 0.65], [0.15, 0.75]), box({ look: 'gloss', colour: k ? 0x2c6fa6 : 0xe8b62f }, [-1.05, -0.85], [-0.65, 0.65], [0.75, 1.35]), box({ look: 'rubber', colour: 0x24262b }, [-0.1, 0.1], [-0.6, 0.6], [0.75, 1.2]),
    ...(k ? [] : [ball({ look: 'gloss', colour: 0xe8b62f }, [1.05, 0, 0.45], 0.42)])
  ],
  pose: (t) => carAt(t, k * 2.5),
  // Its wheels are heard; it does not whistle.
  ...(k ? {} : { rail: () => 0 })
}));

/* ---------- The tent of the circus: open at both ends ---------- */
export const TENT = { x: [30, 78], y: 92, half: 15, eaves: 5, knee: 13, top: 17.5, door: 8 } as const;
function tent(): Thing[] {
  const out: Thing[] = [];
  const { y, half, eaves, knee, top } = TENT;
  const plate = (paint: Paint, a: number, b: number, [y0, z0]: readonly [number, number], [y1, z1]: readonly [number, number]): Thing => ({ ...paint, solid: { kind: 'pane', at: [(a + b) / 2, (y0 + y1) / 2, (z0 + z1) / 2], u: [(b - a) / 2, 0, 0], v: [0, (y1 - y0) / 2, (z1 - z0) / 2], thick: 0.08 } });
  for (const [i, [a, b]] of along(TENT.x[0], TENT.x[1], 12).entries()) {
    const paint = cloth(i % 2 ? 0xf3ead4 : 0xc23b34);
    for (const s of [-1, 1]) out.push(box(paint, [a, b], [y + s * half - 0.08, y + s * half + 0.08], [0, eaves]), plate(paint, a, b, [y + s * half, eaves], [y + s * 7, knee]), plate(paint, a, b, [y + s * 7, knee], [y, top]));
  }
  // Ends: cloth beside the wide opening, stepped up to the slope.
  for (const x of TENT.x) {
    for (const s of [-1, 1]) for (const [a, b] of along(TENT.door, half, 12)) out.push(box(cloth(0x2c6fa6), [x - 0.08, x + 0.08], s > 0 ? [y + a, y + b] : [y - b, y - a], [0, knee - ((knee - eaves) * (b - 7)) / (half - 7)]));
    for (const s of [-1, 1]) out.push(bar(YELLOW, [x, y + s * TENT.door, 0], [x, y + s * TENT.door, 12.2], 0.24), bar({ look: 'fabric', colour: 0x9a8a68 }, [x, y + s * half, eaves], [x + Math.sign(x - 54) * 5, y + s * (half + 4), 0], 0.05));
    out.push(bar(YELLOW, [x, y - TENT.door, 12.2], [x, y + TENT.door, 12.2], 0.24));
  }
  for (const x of [42, 54, 66]) {
    for (const s of [-1, 1]) out.push(bar(WHITE, [x, y + s * 7, 0], [x, y + s * 7, knee], 0.2));
    out.push(bar(WHITE, [x, y, top], [x, y, top + 4], 0.12), box(cloth(GAY[(x / 6) % 6]!), [x, x + 1.8], [y - 0.04, y + 0.04], [top + 2.9, top + 3.9]));
  }
  // Benches at the sides, the ring in the middle, a trapeze pushed aside.
  for (const s of [-1, 1]) for (const k of [0, 1, 2]) out.push(box(WOOD, [36, 72], s > 0 ? [y + 8.6 + k * 1.9, y + 10.5 + k * 1.9] : [y - 10.5 - k * 1.9, y - 8.6 - k * 1.9], [0, 0.6 + k * 0.7]));
  for (let k = 0; k < 16; k++) {
    const at = (i: number): Vec3 => [54 + 6 * Math.cos((i / 16) * 2 * Math.PI), y + 6 * Math.sin((i / 16) * 2 * Math.PI), 0.35];
    out.push(bar(RED, at(k), at(k + 1), 0.3));
  }
  return out;
}
export const inTent = ([x, y, z]: Vec3): boolean => {
  const v = Math.abs(y - TENT.y);
  return x > TENT.x[0] && x < TENT.x[1] && v < TENT.half && z < (v < 7 ? TENT.top - ((TENT.top - TENT.knee) * v) / 7 : TENT.knee - ((TENT.knee - TENT.eaves) * (v - 7)) / (TENT.half - 7));
};

/* ---------- The lane between the stalls, and the other rides ---------- */
export const LANE = { y: -44, half: 9 } as const;
/** Cross ways without stalls. */
const gapAt = (x: number): boolean => Math.abs(x + 26) < 9 || Math.abs(x - 34) < 9;
function lane(): Thing[] {
  const out: Thing[] = [];
  for (let k = 0; k < 20; k++) {
    const x = -106 + k * 9.6;
    if (gapAt(x)) continue;
    for (const s of [-1, 1]) {
      const y = LANE.y + s * (LANE.half + 2.6);
      const colour = GAY[(k * 2 + (s > 0 ? 1 : 0)) % 6]!;
      const front = y - s * 2;
      out.push(box({ look: 'boards', colour: 0xe9dfc8 }, [x - 3.6, x + 3.6], [y - 2, y + 2], [0, 3.2]), { ...cloth(colour), solid: { kind: 'gable', at: [x, y, 3.2], half: [3.8, 2.3, 1.7] } });
      // The shutter is down; a striped awning over it.
      out.push(box({ look: 'metal', colour: 0x9aa4a8, soft: true }, [x - 2.8, x + 2.8], [front - 0.06, front + 0.06], [1, 2.7]));
      for (const i of [0, 1, 2, 3]) out.push({ ...cloth(i % 2 ? 0xf6f1e4 : colour), solid: { kind: 'pane', at: [x - 2.7 + i * 1.8, front - s * 0.7, 2.9], u: [0.9, 0, 0], v: [0, -s * 0.7, -0.3], thick: 0.04 } });
    }
  }
  // Lights on lines across, high enough to fly below.
  for (const [i, x] of [-112, -84, -56, -28, 0, 28, 56].entries()) {
    const at = (t: number): Vec3 => [x, LANE.y - 14.5 + 29 * t, 17 - 2.4 * 4 * t * (1 - t)];
    for (const s of [-1, 1]) out.push(bar(TEAL, [x, LANE.y + s * 14.5, 0], [x, LANE.y + s * 14.5, 17.2], 0.16));
    for (const [a, b] of along(0, 1, 8)) out.push(bar({ look: 'rubber', colour: 0x24262b }, at(a), at(b), 0.04));
    for (let k = 1; k < 16; k++) out.push({ ...box({ look: 'glow', colour: [0xffe9a8, 0xff9d7a, 0xa8e0ff, 0xc9ffb0][(k + i) % 4]! }, [-0.13, 0.13], [-0.13, 0.13], [-0.32, -0.02]), soft: true, solid: { kind: 'box', at: add(at(k / 16), [0, 0, -0.2]), half: [0.13, 0.13, 0.16] } });
  }
  // The gate at the west end, a kiosk beside it.
  for (const s of [-1, 1]) out.push(box(RED, [-131, -128.4], [LANE.y + s * 11 - 1.3, LANE.y + s * 11 + 1.3], [0, 13]), cone(0xe8b62f, [-129.7, LANE.y + s * 11, 14.4], 1.7));
  out.push(box(YELLOW, [-130.6, -128.8], [LANE.y - 9.7, LANE.y + 9.7], [10.6, 13]), box(WHITE, [-126, -121], [LANE.y - 17, LANE.y - 13], [0, 3]), box(BLUE, [-126.4, -120.6], [LANE.y - 17.4, LANE.y - 12.6], [3, 3.3]));
  return out;
}

/** Bumper cars under a roof on posts: low, but open all round. */
export const DODGEMS = { x: [-76, -40], y: [-98, -78], high: 7 } as const;
export const SLIDE: Vec3 = [30, -88, 0];
export const DROP = { p: [22, 24, 0] as Vec3, top: 46 } as const;
function rides(): Thing[] {
  const out: Thing[] = [];
  const { x, y, high } = DODGEMS;
  out.push(box({ look: 'metal', colour: 0x59636b }, x, y, [0, 0.4]));
  for (const [i, [a, b]] of along(x[0] - 1, x[1] + 1, 6).entries()) out.push(box({ look: 'metal', colour: i % 2 ? 0x2a8f88 : 0xe9e4d6, deck: true }, [a, b], [y[0] - 1, y[1] + 1], [high, high + 0.4]));
  for (const u of [x[0], (x[0] + x[1]) / 2, x[1]]) for (const v of y) out.push(bar(WHITE, [u, v, 0], [u, v, high], 0.2));
  const rng = createRng(7011);
  for (let k = 0; k < 9; k++) {
    const [u, v, yaw] = [x[0] + 3 + k * 3.8, y[0] + (k % 3) * 1.4 + (k % 2 ? 1.6 : 15), rng.next() * 3];
    out.push(box({ look: 'gloss', colour: GAY[k % 6]! }, [u - 0.95, u + 0.95], [v - 0.6, v + 0.6], [0.45, 1], yaw), box({ look: 'rubber', colour: 0x24262b }, [u - 1.05, u + 1.05], [v - 0.7, v + 0.7], [0.45, 0.65], yaw));
  }
  // The slide round a tower.
  const [sx, sy] = SLIDE;
  for (let k = 0; k < 5; k++) out.push(bar(cloth(k % 2 ? 0xf3ead4 : 0xc23b34), [sx, sy, k * 3 - (k ? 0 : 0.5)], [sx, sy, (k + 1) * 3], 2.5 - k * 0.22));
  out.push(cone(0x2c6fa6, [sx, sy, 17.4], 2.3));
  for (let k = 0; k < 44; k++) {
    const at = (i: number): Vec3 => [sx + Math.cos(i * 0.36) * (3.9 - i * 0.022), sy + Math.sin(i * 0.36) * (3.9 - i * 0.022), 0.6 + i * 0.29];
    out.push(bar(YELLOW, at(k), at(k + 1), 0.42));
  }
  // The tower of the free fall.
  const [dx, dy] = DROP.p;
  for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) out.push(...along(0, DROP.top, 3).map(([a, b]) => bar(BLUE, [dx + u, dy + v, a], [dx + u, dy + v, b], 0.18)));
  for (const [i, [a, b]] of along(0, DROP.top, 14).entries()) out.push(bar(WHITE, [dx - 1, dy + (i % 2 ? 1 : -1), a], [dx + 1, dy + (i % 2 ? 1 : -1), b], 0.09), bar(WHITE, [dx + (i % 2 ? 1 : -1), dy - 1, a], [dx + (i % 2 ? 1 : -1), dy + 1, b], 0.09));
  out.push(box(YELLOW, [dx - 1.8, dx + 1.8], [dy - 1.8, dy + 1.8], [DROP.top, DROP.top + 0.8]), ball({ look: 'glow', colour: 0xff6a4a }, [dx, dy, DROP.top + 1.4], 0.5), box(WOOD, [dx - 4.5, dx + 4.5], [dy - 4.5, dy + 4.5], [0, 0.6]));
  // The ghost house: crooked gables, painted windows.
  for (const [u, w, h, roof, yaw] of [[-14, 6, 7, 5.5, 0.05], [-3, 5, 10, 7, -0.06], [7, 5, 6, 5, 0.08]] as const) {
    out.push(box({ look: 'boards', colour: 0x5a4a66 }, [u - w, u + w], [-93, -84], [0, h], yaw), { look: 'tiles', colour: 0x2f2a3a, solid: { kind: 'gable', at: [u, -88.5, h], half: [w + 0.4, 5.1, roof], yaw } });
    for (const v of [-0.45, 0.45]) out.push(box({ look: 'glow', colour: 0xd8e86a, soft: true }, [u + v * w - 0.7, u + v * w + 0.7], [-93.06, -83.94], [h * 0.5, h * 0.75], yaw));
  }
  // The middles of carousel, chair ride and swing boat.
  out.push(box(WOOD, [CAROUSEL[0] - 7, CAROUSEL[0] + 7], [CAROUSEL[1] - 7, CAROUSEL[1] + 7], [0, 0.4]), bar(YELLOW, [CAROUSEL[0], CAROUSEL[1], 0], [CAROUSEL[0], CAROUSEL[1], 5.6], 1.1));
  out.push(bar(RED, [CHAIRS[0], CHAIRS[1], 0], [CHAIRS[0], CHAIRS[1], CHAIRS[2]], 0.7), box(WOOD, [CHAIRS[0] - 4, CHAIRS[0] + 4], [CHAIRS[1] - 4, CHAIRS[1] + 4], [0, 0.5]));
  for (const s of [-1, 1]) for (const u of [-1, 1]) out.push(bar(TEAL, [SHIP[0] + u * 6.5, SHIP[1] + s * 2.9, 0], [SHIP[0], SHIP[1] + s * 2.4, SHIP[2]], 0.28));
  out.push(bar(YELLOW, [SHIP[0], SHIP[1] - 2.7, SHIP[2]], [SHIP[0], SHIP[1] + 2.7, SHIP[2]], 0.35));
  return out;
}
const CAROUSEL: Vec3 = [4, -12, 0];
const CHAIRS: Vec3 = [-26, -10, 12.5];
const SHIP: Vec3 = [38, -14, 10.5];
const around = (n: number, r: number, k: number): readonly [number, number] => [r * Math.cos((k / n) * 2 * Math.PI), r * Math.sin((k / n) * 2 * Math.PI)];
const carousel: Mover = {
  id: 'carousel',
  things: [
    box(WHITE, [-5.4, 5.4], [-5.4, 5.4], [0.45, 0.6]), box(WHITE, [-5.4, 5.4], [-5.4, 5.4], [0.45, 0.6], Math.PI / 4), cone(0xc23b34, [0, 0, 8], 5.4),
    ...Array.from({ length: 12 }, (_, k): Thing[] => {
      const [x, y] = around(12, 5, k);
      const up = 1.6 + 0.4 * Math.sin(k * 2.1);
      return [bar(YELLOW, [x, y, 0.5], [x, y, 5.6], 0.07), box({ look: 'gloss', colour: [0xf3f0e6, 0x8a5a3a, 0x3a3f46][k % 3]! }, [x - 0.6, x + 0.6], [y - 0.22, y + 0.22], [up, up + 0.5], (k / 12) * 2 * Math.PI + Math.PI / 2)];
    }).flat()
  ],
  pose: (t) => ({ p: CAROUSEL, h: t * 0.4 })
};
const chairs: Mover = {
  id: 'chairs',
  things: [
    cone(0x2c6fa6, [0, 0, 1.6], 4.4),
    ...Array.from({ length: 16 }, (_, k): Thing[] => {
      const [[x, y], [u, v]] = [around(16, 5, k), around(16, 8.6, k)];
      return [bar(STEEL, [x, y, 0], [u, v, -5.6], 0.035), box({ look: 'gloss', colour: GAY[k % 6]! }, [u - 0.28, u + 0.28], [v - 0.28, v + 0.28], [-6.1, -5.6], (k / 16) * 2 * Math.PI)];
    }).flat()
  ],
  pose: (t) => ({ p: CHAIRS, h: t * 0.7 })
};
const ship: Mover = {
  id: 'swing-boat',
  things: [
    ...[-1, 1].flatMap((s) => [bar(WHITE, [0, s * 1.6, 0], [-3.6, s * 1.4, -7], 0.12), bar(WHITE, [0, s * 1.6, 0], [3.6, s * 1.4, -7], 0.12)]),
    box({ look: 'boards', colour: 0x8a4a2f }, [-4, 4], [-1.4, 1.4], [-8.6, -7]), box({ look: 'boards', colour: 0x8a4a2f }, [3.6, 5.6], [-1, 1], [-8, -6]), box({ look: 'boards', colour: 0x8a4a2f }, [-5.6, -3.6], [-1, 1], [-8, -6]), box(YELLOW, [-5.7, 5.7], [-1.45, 1.45], [-7.1, -6.9])
  ],
  pose: (t) => ({ p: SHIP, h: 0, pitch: 0.75 * Math.sin(t * 1.05) })
};
/** The free fall: slowly up, a rest, down fast and softly to its end. */
export function dropAt(seconds: number): number {
  const t = seconds % 26;
  const [low, high] = [3, DROP.top - 4];
  if (t < 14) return low + ((high - low) * (1 - Math.cos((t / 14) * Math.PI))) / 2;
  if (t < 17) return high;
  const k = clamp((t - 17) / 4.4, 0, 1);
  return high - (high - low) * k * k * (3 - 2 * k);
}
const drop: Mover = {
  id: 'free-fall',
  things: [box(YELLOW, [-2.6, 2.6], [-2.6, -1.5], [-0.6, 0.6]), box(YELLOW, [-2.6, 2.6], [1.5, 2.6], [-0.6, 0.6]), box(YELLOW, [-2.6, -1.5], [-1.5, 1.5], [-0.6, 0.6]), box(YELLOW, [1.5, 2.6], [-1.5, 1.5], [-0.6, 0.6]), ...[-3, 3].flatMap((v) => [-1.8, 0, 1.8].flatMap((u) => [box(RED, [u - 0.5, u + 0.5], v > 0 ? [2.6, 3.3] : [-3.3, -2.6], [-0.5, 1])]))],
  pose: (t) => ({ p: [DROP.p[0], DROP.p[1], dropAt(t)], h: 0 })
};

/** Behind the lane: vans and trailers of the show people, stacked fences, a small pond with swan boats. */
function yard(): Thing[] {
  const out: Thing[] = [];
  for (let k = 0; k < 15; k++) {
    const [x, y] = [-122 + (k % 8) * 13 + (k > 7 ? 5 : 0), k > 7 ? -122 : -112];
    const yaw = 0.1 * Math.sin(k * 2.3);
    const colour = [0xf0ece0, 0xbcd3d8, 0xe6c9a0, 0xc9d9b8][k % 4]!;
    out.push(box({ look: 'gloss', colour }, [x - 3, x + 3], [y - 1.2, y + 1.2], [0.6, 3], yaw), box({ look: 'rubber', colour: 0x2a2d31 }, [x - 1, x + 1], [y - 1.25, y + 1.25], [0, 0.8], yaw), box({ look: 'glass', colour: 0x3f5a68, soft: true }, [x - 1.8, x + 1.6], [y - 1.23, y + 1.23], [1.6, 2.4], yaw), box({ look: 'gloss', colour: GAY[k % 6]!, soft: true }, [x - 3.02, x + 3.02], [y - 1.22, y + 1.22], [0.9, 1.25], yaw));
  }
  for (const [x, colour] of [[60, 0xc23b34], [74, 0x2c6fa6]] as const) out.push(box({ look: 'gloss', colour }, [x - 5, x + 3], [-118, -115.4], [1.1, 4.2]), box(WHITE, [x + 3.3, x + 5.6], [-118, -115.4], [0.6, 3.2]), box({ look: 'rubber', colour: 0x24262b }, [x - 4, x + 5], [-118.05, -115.35], [0, 1]));
  out.push(...houses(() => 0, [{ x: -146, y: 6, yaw: 1.5, long: 5, wide: 3.4, high: 3.6, wall: 0xf0e4cc, roof: 0x8f4632 }, { x: -150, y: -22, yaw: 1.6, long: 4.6, wide: 3.2, high: 3.4, wall: 0xc9d3d0, roof: 0x59636b }, { x: 146, y: 74, yaw: 1.4, long: 5.4, wide: 3.6, high: 3.8, wall: 0xe6d3a8, roof: 0xa8472f }, { x: 150, y: 102, yaw: 1.7, long: 5, wide: 3.4, high: 3.6, wall: 0xb4714f, roof: 0x59636b }]));
  return out;
}

const [E, N, W, S] = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
const course: readonly Gate[] = [
  { p: [-70, LANE.y, 7.8], h: E, r: 4 },
  { p: [0, LANE.y, 8], h: E, r: 4 },
  { p: [74, LANE.y, 11.5], h: E, r: 4.2 },
  { p: [WHEEL.p[0], WHEEL.p[1], WHEEL.p[2] - 0.5], h: W, r: 4.2 },
  { p: [-6, 14, 21], h: W, r: 4.2 },
  { p: [LOOP.x, LOOP.y, LOOP.low + LOOP.r - 0.2], h: W, r: 4.2 },
  { p: [-138, 48, 16], h: N, r: 4.2 },
  { p: [-104, 86, 17], h: E, r: 4.2 },
  { p: [-30, TENT.y, 12], h: E, r: 4.2 },
  { p: [18, TENT.y, 7], h: E, r: 4 },
  { p: [92, TENT.y, 8], h: E, r: 4 },
  { p: [122, 52, 19], h: S, r: 4.2 },
  { p: [92, -10, 32], h: S, r: 4.2 },
  { p: [44, LANE.y, 33], h: W, r: 4.2 },
  { p: [-36, LANE.y, 30], h: W, r: 4.2 }
];
const start = { p: [-118, LANE.y, 1.9], h: E } as const;

function trees(): Thing[] {
  const line = lineOf(start, course);
  return woods(7012, 95, [-164, 164], [-128, 128], () => 0, (x, y) =>
    !(Math.abs(x) < 134 && y > -128 && y < 78) && !(x > -122 && x < 100 && y < 114) && !line.some((p) => p[2] < 18 && Math.hypot(p[0] - x, p[1] - y) < 11) && Math.hypot(x + 148, y + 8) > 26 && Math.hypot(x - 148, y - 88) > 24);
}

const lot = (x: readonly [number, number], y: readonly [number, number], look: Strip['look'], colour: number, z = 0): Strip => ({ look, colour, width: y[1] - y[0], z, points: [[x[0], (y[0] + y[1]) / 2], [x[1], (y[0] + y[1]) / 2]] });
const strips: readonly Strip[] = [
  lot([-130, 100], [-60, -24], 'gravel', 0xcbb894), lot([-40, 106], [-24, 34], 'gravel', 0xc4b28c), lot([-84, 128], [-104, -60], 'gravel', 0xbfae8a), lot([22, 86], [72, 112], 'sand', 0xd9c190), lot([-16, 28], [58, 76], 'gravel', 0xc4b28c),
  lot([-132, 104], [LANE.y - 8.6, LANE.y + 8.6], 'paving', 0xcfc3ab, 0.02), { look: 'asphalt', colour: 0x7a7d80, width: 7, z: 0.01, points: [[-206, LANE.y], [-132, LANE.y]] }, { look: 'asphalt', colour: 0x7a7d80, width: 6, z: 0.01, points: [[-139, 60], [-139, -110], [100, -110]] }
];

const everything = once((): Thing[] => [...wheelStand(), ...oldStand(), ...coaster(), ...tent(), ...lane(), ...rides(), ...yard(), ...trees()]);
export const fairground: PlaceDef = {
  id: 'fairground',
  half: [208, 172],
  ceiling: 95,
  ground: () => 0,
  water: -5,
  get things() {
    return everything();
  },
  movers: [
    lattice, ...Array.from({ length: WHEEL.cabins }, (_, k) => cabin(`cabin-${k}`, WHEEL.p, WHEEL.r, WHEEL.pace, (k / WHEEL.cabins) * 2 * Math.PI, GAY[k % 6]!, 1)), ...oldWheel,
    ...train, carousel, chairs, ship, drop
  ],
  strips,
  green: (x, y) => !strips.some((s) => s.points.length === 2 && x > s.points[0]![0] && x < s.points[1]![0] && Math.abs(y - s.points[0]![1]) < s.width / 2),
  shelter: (p) => (inTent(p) ? 0 : 1),
  round: [10, 0, 66],
  wind: [1.1, 0.8, 0],
  gust: 0.8,
  course,
  edition: 1,
  passages: [
    { p: WHEEL.p, h: E, r: 15 }, { p: OLD.p, h: E, r: 11 }, { p: [LOOP.x, LOOP.y, LOOP.low + LOOP.r], h: E, r: 7 }, { p: [TENT.x[0], TENT.y, 5.6], h: E, r: 6.5 }, { p: [TENT.x[1], TENT.y, 5.6], h: E, r: 6.5 },
    { p: [(DODGEMS.x[0] + DODGEMS.x[1]) / 2, -88, 3.8], h: E, r: 3.2 }, { p: [-129.7, LANE.y, 5.2], h: E, r: 5 }
  ],
  view: { from: [-50, -84, 24], to: [22, 0, 17] },
  pilot: [-119, -38],
  sock: [-122, -33],
  start
};
