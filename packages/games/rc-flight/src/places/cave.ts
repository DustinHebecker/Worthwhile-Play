/**
 * Show cave: a hill one flies into. Halls joined by passages, a lake below an opening to the sky, dripstones, crystals, lamps in the dark. Own
 * design after no real cave.
 */
import { createRng } from '@wp/game-core';
import { lineOf, type Gate } from '../course';
import { once } from '../lazy';
import { add, clamp, dot, length, scale, type Vec3 } from '../math';
import { heightAt, rockOf, underRock, type Lamp } from '../rock';
import type { Mouth, Mover, PlaceDef, Strip, Thing } from '../place';
import { distanceTo } from '../solids';
import { along, ball, bar, box, woods } from './build';
import { houses } from './village';

type Paint = Omit<Thing, 'solid'>;
const LIME: Paint = { look: 'plaster', colour: 0xbfb8a8 };
const PALE: Paint = { look: 'plaster', colour: 0xdedad0 };
const STEEL: Paint = { look: 'metal', colour: 0x8d979d };
const WOOD: Paint = { look: 'boards', colour: 0x9a7650 };

const smooth = (t: number): number => {
  const k = clamp(t, 0, 1);
  return k * k * (3 - 2 * k);
};
const rough = (x: number, y: number): number => Math.sin(x * 0.21 + 1.3 * Math.sin(y * 0.13)) * 0.5 + Math.sin(y * 0.27 + 1.1 * Math.sin(x * 0.17 + 2)) * 0.5;

/** Halls: middle, half length and width, height. */
export const HALLS = {
  drips: { x: -80, y: -26, a: 34, b: 34, high: 27 },
  lake: { x: 4, y: 22, a: 44, b: 36, high: 33 },
  crystals: { x: 90, y: 30, a: 28, b: 27, high: 24 },
  south: { x: 38, y: -64, a: 24, b: 21, high: 19 }
} as const;
/** Passages: a line of points, half width and height. */
type Passage = readonly [readonly (readonly [number, number])[], number, number];
export const PASSAGES: readonly Passage[] = [
  [[[-176, -30], [-140, -30], [-100, -28]], 11, 15],
  [[[-60, -16], [-36, 4], [-16, 14]], 11, 15],
  [[[36, 26], [62, 30], [80, 30]], 11, 15],
  [[[106, 30], [136, 24], [180, 18]], 11, 15],
  [[[98, 16], [98, -10], [82, -36], [52, -58]], 11, 15],
  [[[28, -72], [26, -100], [26, -140]], 10, 13],
  [[[24, -66], [-10, -72], [-40, -64], [-66, -44]], 11, 15],
  [[[-84, -4], [-86, 26], [-78, 58], [-68, 86], [-66, 140]], 11, 15]
];
/** The hole in the roof over the lake. */
export const SHAFT = { x: 6, y: 30, r: 12 } as const;
export const HILL = { a: 154, b: 116, high: 50 } as const;

/** As Math.hypot, but many times as fast: it is asked for some hundred thousand times when the hill is made. */
const far = (a: number, b: number): number => Math.sqrt(a * a + b * b);
/** Top of the hill. */
export function over(x: number, y: number): number {
  const e = far(x / HILL.a, y / HILL.b) + 0.035 * rough(x * 0.5, y * 0.5);
  // Steep at its foot, so that the caves come out through a short way.
  return HILL.high * (0.45 * smooth((1 - e) * 5.5) + 0.55 * smooth((1 - e) * 1.7)) + (e < 1 ? 2 * rough(x, y) * smooth((1 - e) * 3) : 0);
}
const round = (inside: number, wide: number, high: number): number => (inside <= 0 ? 0 : high * Math.sqrt(1 - (1 - Math.min(1, inside / wide)) ** 2));
/** Roof of the caves: round over halls and passages, 0 where the rock reaches the ground. */
export function under(x: number, y: number): number {
  const bump = rough(x * 1.7, y * 1.7);
  let z = 0;
  for (const h of Object.values(HALLS)) {
    const e = far((x - h.x) / h.a, (y - h.y) / h.b);
    z = Math.max(z, round((1 - e) * Math.min(h.a, h.b) + bump * 0.9, Math.min(h.a, h.b), h.high + bump * 0.8));
  }
  for (const [line, wide, high] of PASSAGES)
    for (let i = 0; i + 1 < line.length; i++) {
      const [[ax, ay], [bx, by]] = [line[i]!, line[i + 1]!];
      const [ux, uy] = [bx - ax, by - ay];
      const t = clamp(((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy), 0, 1);
      z = Math.max(z, round(wide - far(x - ax - ux * t, y - ay - uy * t) + bump * 0.6, wide, high + bump * 0.5));
    }
  // The shaft: its walls lead up to the open.
  const out = far(x - SHAFT.x, y - SHAFT.y) - SHAFT.r - bump * 0.6;
  return out < 3 ? Math.max(z, z + (over(x, y) + 40 - z) * clamp(1 - out / 3, 0, 1)) : z;
}
export const HALF = [214, 180] as const;
export const rock = once(() => rockOf([176, 142], under, over));
const roofAt = (x: number, y: number): number => heightAt(rock(), 'under', x, y)![0];

/** The lake under the shaft. */
export const WATER = -1.4;
export const ground = (x: number, y: number): number => {
  const e = Math.hypot((x - 2) / 27, (y - 26) / 20) + 0.06 * rough(x, y);
  return e > 1.12 ? 0 : -3.2 * clamp((1.12 - e) / 0.4, 0, 1);
};

const [E, N, W] = [0, Math.PI / 2, Math.PI];
const course: readonly Gate[] = [
  { p: [-146, -30, 6.8], h: E, r: 4 },
  { p: [-84, -29, 9], h: E, r: 4.2 },
  { p: [-37, 3.5, 7], h: 0.62, r: 4 },
  { p: [8, 24, 11], h: 0.2, r: 4.2 },
  { p: [60, 29.5, 7], h: E, r: 4 },
  { p: [100, 14, 7.5], h: -1.75, r: 4 },
  { p: [80, -38, 6.8], h: -2.35, r: 4 },
  { p: [36, -65, 7.5], h: W, r: 4.2 },
  { p: [-12, -71, 7], h: W, r: 4 },
  { p: [-62, -48, 7.5], h: 2.35, r: 4 },
  { p: [-85, 2, 7.2], h: N, r: 4 },
  { p: [-75, 66, 7], h: 1.2, r: 4 },
  { p: [-66, 118, 9.5], h: N, r: 4.2 },
  { p: [-28, 146, 19], h: E, r: 4.2 },
  { p: [48, 138, 31], h: E, r: 4.2 }
];
const start = { p: [-188, -30, 1.9], h: E } as const;
const LINE = lineOf(start, course);
/** Room to the course for something this high and wide. */
const aside = (x: number, y: number, from: number, to: number, r: number): boolean => LINE.every((p) => p[2] < from - r || p[2] > to + r || Math.hypot(p[0] - x, p[1] - y) > r);

/** Middle and radius of the train's rails. */
export const LOOP_LINE = { x: -80, y: -26, a: 25, b: 25 } as const;

/** A stone that hangs from the roof: solid is its thick upper part. */
const hanging = (paint: Paint, from: Vec3, tip: Vec3, r: number): Thing => {
  const at = (t: number): Vec3 => [from[0] + (tip[0] - from[0]) * t, from[1] + (tip[1] - from[1]) * t, from[2] + (tip[2] - from[2]) * t];
  return { ...bar(paint, from, at(0.62), r * 0.62), draw: 'drip' };
};
/** Stones that stand: a ridge of them grown together on a low mound, each lower than the one before, all leaning a little. */
function standing(paint: Paint, x: number, y: number, high: number, seed: number): Thing[] {
  const n = 3 + (seed % 4);
  const out: Thing[] = [ball({ ...paint, draw: 'rock' }, [x, y, -1.05], 1.9)];
  const way = seed * 2.4;
  let [u, v, last] = [x - Math.cos(way + 0.6) * 1.1, y - Math.sin(way + 0.6) * 1.1, 0];
  for (let k = 0; k < n; k++) {
    const top = Math.max(0.9, high * 0.76 ** k);
    const r = 0.26 + top * 0.085;
    // To and fro, so close that their feet run into each other: several tops show from every side.
    const a = way + (k % 2 ? 0 : 1.7) + 0.4 * Math.sin(seed + k * 1.9);
    if (k) [u, v] = [u + Math.cos(a) * (last + r) * 1.15, v + Math.sin(a) * (last + r) * 1.15];
    const lean = 0.07 * top;
    out.push({ ...bar(paint, [u, v, -0.4], [u + Math.cos(seed * 1.1 + k) * lean, v + Math.sin(seed * 1.1 + k) * lean, top - r * 0.7], r), draw: 'stump' });
    last = r;
  }
  return out;
}
function dripstones(): Thing[] {
  const out: Thing[] = [];
  const rng = createRng(8011);
  const put = (h: { x: number; y: number; a: number; b: number }, n: number, spread: number) => {
    for (let left = n, tries = 0; left > 0 && tries < n * 30; tries++) {
      const [a, d] = [rng.next() * 6.28, Math.sqrt(rng.next()) * spread];
      const [x, y] = [h.x + Math.cos(a) * h.a * d, h.y + Math.sin(a) * h.b * d];
      const [size, kind, tone] = [0.7 + rng.next() * 1.1, rng.next(), rng.next() < 0.6 ? LIME : PALE];
      const roof = roofAt(x, y);
      // Clear of the train's rails.
      if (h === HALLS.drips && Math.abs(Math.hypot(x - LOOP_LINE.x, y - LOOP_LINE.y) - LOOP_LINE.a) < 1.6 + size * 2) continue;
      if (roof < 6 || roof > 40 || (ground(x, y) < -0.1 && kind > 0.5)) continue;
      const long = Math.min(roof * 0.42, 2.5 + size * 4.5);
      if (kind > 0.86 && roof < 24) {
        // Grown together to a pillar.
        if (!aside(x, y, 0, roof, 6.5)) continue;
        out.push({ ...bar(tone, [x, y, -0.4], [x, y, roof + 0.8], 0.72 * size), draw: 'pillar' });
      } else if (kind > 0.5) {
        if (!aside(x, y, 0, long, 7)) continue;
        // Of very different heights; not at every place, so that there is room between them.
        if (left % 2) out.push(...standing(tone, x, y, Math.min(long, 7.5) * [1, 0.6, 0.8, 0.45, 0.9][(left >> 1) % 5]!, left >> 1));
      } else {
        if (!aside(x, y, roof - long, roof, 5)) continue;
        out.push(hanging(tone, [x, y, roof + 0.9], [x, y, roof - long], size));
      }
      left--;
    }
  };
  put(HALLS.drips, 96, 0.93);
  put(HALLS.lake, 62, 0.95);
  put(HALLS.south, 34, 0.9);
  put(HALLS.crystals, 14, 0.9);
  return out;
}
/** How far a point lies from a straight piece of a way. */
const fromWay = ([x, y]: readonly [number, number], [ax, ay]: readonly [number, number], [bx, by]: readonly [number, number]): number =>
  distanceTo({ kind: 'bar', a: [ax, ay, 0], b: [bx, by, 0], r: 0 }, [x, y, 0]);
const unit = (v: Vec3): Vec3 => scale(v, 1 / length(v));
/** Rock crystal is clear or milky white; here and there a vein is violet or smoky. */
const QUARTZ: readonly (readonly [number, number])[] = [[0xf4f9fc, 0xdfe8ec], [0xecf1f1, 0xf8fbfc], [0xe4eef6, 0xf6f8f6], [0xf1ecf8, 0xc9b2ec], [0xf5f8fa, 0xe6e4dc], [0xd9c6a6, 0xeee6d8]];
/** Crystals as they grow: no bunch like the next, needles beside thick ones, upright and almost flat. */
function crystals(): Thing[] {
  const out: Thing[] = [];
  const rng = createRng(8014);
  const h = HALLS.crystals;
  // `up` is the way the rock faces there, `big` the scale of the whole bunch.
  const bunch = (foot: Vec3, up: Vec3, big: number, n: number, colours: readonly [number, number]): void => {
    out.push(ball({ ...LIME, draw: 'rock' }, add(foot, up, -0.45 * big), 0.75 * big + 0.35));
    for (let i = 0; i < n; i++) {
      // Few are long, most are short; thick or thin has nothing to do with it.
      const long = big * (0.7 + 3.6 * rng.next() ** 2.4 + (i ? 0 : 1.2 * rng.next()));
      const r = clamp(long * (0.055 + 0.13 * rng.next() ** 1.6), 0.09, 0.8);
      const [a, out2, lean] = [rng.next() * 6.28, big * 0.85 * Math.sqrt(rng.next()), 0.15 + 0.95 * rng.next()];
      const side: Vec3 = [Math.cos(a), Math.sin(a), 0.5 * Math.sin(a * 2 + i)];
      // Outer ones lean outwards, some lie almost flat, none points into the rock.
      const way = unit(add(add(up, side, lean * (0.35 + out2 / big)), [rng.next() - 0.5, rng.next() - 0.5, rng.next() - 0.5], 0.5));
      const from = add(add(foot, side, out2), up, -0.25 * big);
      const straight = dot(way, up) < 0.25 ? unit(add(way, up, 0.5)) : way;
      out.push({ ...bar({ look: 'glow', colour: colours[rng.next() < 0.7 ? 0 : 1] }, from, add(from, straight, long), r), draw: 'crystal' });
    }
  };
  const taken: (readonly [number, number, number])[] = [];
  for (let tries = 0; taken.length < 17 && tries < 900; tries++) {
    const [a, d] = [rng.next() * 6.28, 0.5 + 0.46 * Math.sqrt(rng.next())];
    const [x, y] = [h.x + Math.cos(a) * h.a * d, h.y + Math.sin(a) * h.b * d];
    // A few giants, many small ones; none on the visitors' way.
    const big = taken.length < 4 ? 1.5 + 0.4 * rng.next() : 0.55 + 0.9 * rng.next() ** 1.6;
    if (PASSAGES.some(([line]) => line.some((q, i) => i > 0 && fromWay([x, y], line[i - 1]!, q) < 2.6 + big))) continue;
    if (roofAt(x, y) < 5 * big + 1 || !aside(x, y, 0, 5 * big + 1, 3.5 + 2.4 * big) || taken.some(([u, v, b]) => Math.hypot(u - x, v - y) < 1 + 1.8 * (b + big))) continue;
    taken.push([x, y, big]);
    bunch([x, y, 0], unit([-Math.cos(a) * 0.35 * rng.next(), -Math.sin(a) * 0.35 * rng.next(), 1]), big, 3 + Math.floor(8 * rng.next() ** 1.4), QUARTZ[taken.length % QUARTZ.length]!);
  }
  return out;
}

const WARM = 0xffc98a;
/** Lamps on posts along the ways, coloured ones in the halls; daylight at the mouths and below the shaft. */
const POSTS: readonly (readonly [number, number])[] = [
  [-128, -37.5], [-108, -20.5], [-60, -28], [-50, 2], [-24, 2], [50, 20.5], [70, 38], [122, 34], [106, 4], [88, -14], [96, -27], [62, -42], [34, -82], [18, -108], [8, -62], [-28, -76], [-54, -64], [-94, 14], [-78, 40], [-82, 76], [-58, 96], [28, -48], [50, -72]
];
const COLOURED: readonly Lamp[] = [
  { p: [-104, -26, 3], reach: 34, colour: 0xff9a5a, power: 1.05 }, { p: [-70, -46, 3], reach: 32, colour: 0x7fb4ff, power: 1 }, { p: [-74, -4, 3], reach: 32, colour: 0xffc070, power: 1 }, { p: [-90, -46, 14], reach: 26, colour: 0xe88ad0, power: 0.7 },
  { p: [-30, 34, 3], reach: 36, colour: 0x5ad0c0, power: 1 }, { p: [36, 42, 3], reach: 36, colour: 0x6aa8ff, power: 1 }, { p: [30, 2, 3], reach: 32, colour: 0xffb870, power: 0.95 }, { p: [-14, 0, 3], reach: 30, colour: 0xffb870, power: 0.9 },
  { p: [90, 48, 4], reach: 34, colour: 0xb48aff, power: 1.15 }, { p: [110, 24, 4], reach: 30, colour: 0x7fd8ff, power: 1.05 }, { p: [72, 16, 4], reach: 28, colour: 0x8ff0d8, power: 0.9 },
  { p: [52, -70, 3], reach: 28, colour: 0xff8a6a, power: 1 }, { p: [26, -52, 3], reach: 28, colour: 0xffd080, power: 0.95 }
];
/** Where the caves come out into the open: from outside along each passage to the first rock overhead. */
export const MOUTHS: readonly Mouth[] = ([[PASSAGES[0]!, 0], [PASSAGES[3]!, 2], [PASSAGES[5]!, 2], [PASSAGES[7]!, 4]] as const).map(([[line, half, high], end]): Mouth => {
  const [a, b] = [line[end]!, line[end ? end - 1 : 1]!];
  const far = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const at = (t: number): readonly [number, number] => [a[0] + ((b[0] - a[0]) * t) / far, a[1] + ((b[1] - a[1]) * t) / far];
  let t = 0;
  while (over(...at(t)) < under(...at(t)) + 1.2) t += 0.25;
  return { p: [...at(t), 0], h: Math.atan2(b[1] - a[1], b[0] - a[0]), half, high };
});
export const LAMPS: readonly Lamp[] = [
  ...POSTS.map(([x, y]): Lamp => ({ p: [x, y, 4], reach: 27, colour: WARM, power: 1.25 })), ...COLOURED,
  ...MOUTHS.map(({ p: [x, y] }): Lamp => ({ p: [x, y, 6], reach: 42, colour: 0xeaf4ff, power: 1.5 })),
  ...[2, 14, 26, 38].map((z): Lamp => ({ p: [SHAFT.x, SHAFT.y, z], reach: 30, colour: 0xeaf4ff, power: 0.75 }))
];
const lamps = (): Thing[] => [
  ...POSTS.flatMap(([x, y]) => [bar(STEEL, [x, y, -0.2], [x, y, 3.7], 0.08), ball({ look: 'glow', colour: 0xffe9c4 }, [x, y, 4], 0.34)]),
  ...COLOURED.filter((l) => l.p[2] < 10).map((l) => box({ look: 'glow', colour: l.colour }, [l.p[0] - 0.5, l.p[0] + 0.5], [l.p[1] - 0.5, l.p[1] + 0.5], [0, 0.5]))
];

/** Green arrows painted on the rock of both walls of the passages that lead out, pointing the way: only drawn. None is hidden behind a stone. */
const GREEN: Paint = { look: 'glow', colour: 0x4fe58a, soft: true };
function arrows(stones: readonly Thing[]): Thing[] {
  const out: Thing[] = [];
  for (const { p, h } of MOUTHS)
    for (const side of [-1, 1]) {
      let last = -9;
      for (const wish of [11, 25]) {
        const [c, n] = [Math.cos(h), Math.sin(h)];
        /** The point of the wall `far` behind the mouth at this height, a hand's breadth before the rock. */
        const wallAt = (far: number, z: number): Vec3 | null => {
          for (let d = 2; d < 13; d += 0.05) {
            const [x, y] = [p[0] + c * far - n * side * d, p[1] + n * far + c * side * d];
            if (roofAt(x, y) < z) return [x + n * side * 0.16, y - c * side * 0.16, z];
          }
          return null;
        };
        // As near as may be to the wish: where all of it finds rock that runs along the way.
        for (let k = 0; k < 26; k++) {
          const far = wish + (k % 2 ? 1 : -1) * Math.ceil(k / 2);
          if (far < 7 || far - last < 7) continue;
          // In short pieces, so that it follows the wall.
          const lines = [[1.6, 0.8, 0, -0.8, -1.6].map((u) => wallAt(far + u, 4.4)), ...[1, -1].map((v) => [0, 0.5, 1].map((u) => wallAt(far - 1.6 + u, 4.4 + 0.95 * u * v)))];
          const all = lines.flat().filter((q) => q !== null);
          if (all.length < 11) continue;
          const across = all.map((q) => (q[1] - p[1]) * c - (q[0] - p[0]) * n);
          if (Math.max(...across) - Math.min(...across) > 2) continue;
          const before = all.map((q): Vec3 => [q[0] + n * side * 1.5, q[1] - c * side * 1.5, q[2]]);
          if (stones.some((s) => [...all, ...before].some((q) => distanceTo(s.solid, q) < 0.8))) continue;
          for (const line of lines) for (let i = 0; i + 1 < line.length; i++) out.push(bar(GREEN, line[i]!, line[i + 1]!, 0.17));
          last = far;
          break;
        }
      }
    }
  return out;
}

/** Walks for visitors with rails, a bridge across the lake's end, a jetty; a little train on its rails. */
export const BRIDGE = { x: 27, y: [2, 48], z: 3.4 } as const;
function built(): Thing[] {
  const out: Thing[] = [];
  // The bridge hangs low over the east end of the lake: one flies over it.
  for (const [i, [a, b]] of along(BRIDGE.y[0], BRIDGE.y[1], 12).entries()) {
    const sag = (y: number): number => BRIDGE.z - 1.2 * (1 - ((y - 25) / 23) ** 2);
    out.push({ ...WOOD, solid: { kind: 'pane', at: [BRIDGE.x, (a + b) / 2, (sag(a) + sag(b)) / 2], u: [0.8, 0, 0], v: [0, (b - a) / 2, (sag(b) - sag(a)) / 2], thick: 0.06 } });
    for (const s of [-0.8, 0.8]) out.push(bar({ look: 'plain', colour: 0x6b5a45 }, [BRIDGE.x + s, a, sag(a) + 1.1], [BRIDGE.x + s, b, sag(b) + 1.1], 0.05), ...(i % 2 ? [bar({ look: 'plain', colour: 0x6b5a45 }, [BRIDGE.x + s, a, sag(a)], [BRIDGE.x + s, a, sag(a) + 1.1], 0.04)] : []));
  }
  for (const y of BRIDGE.y) out.push(box(WOOD, [BRIDGE.x - 1.2, BRIDGE.x + 1.2], y < 25 ? [y - 3, y] : [y, y + 3], [-0.2, BRIDGE.z]));
  // Water falls from a crack in the wall of the lake's hall: only drawn.
  for (let k = 0; k < 7; k++) out.push({ ...bar({ look: 'glow', colour: k % 2 ? 0xa9cfda : 0x8fbccb }, [-22 + k * 0.5, 44 - k * 0.22, 15.5], [-21.4 + k * 0.5, 41.4 - k * 0.2, WATER], 0.16), soft: true });
  out.push(box(WOOD, [-20, -10], [8.6, 10.4], [-0.4, 0.1]), ball({ look: 'plaster', colour: 0xb7a88b, draw: 'rock' }, [-22, 45, 16], 2.6));
  // Mouths have a frame of stone blocks, so that one finds them from afar.
  for (const { p: [x, y], h, half, high } of MOUTHS)
    for (let k = 0; k <= 16; k++) {
      const a = (k / 16) * Math.PI;
      const [s, z] = [Math.cos(a) * (half + 1.3), Math.sin(a) * (high + 1.3)];
      out.push(ball({ look: 'plaster', colour: [0xd2c7b0, 0xb9ac92, 0xc7b99c][k % 3]!, draw: 'rock' }, [x - Math.sin(h) * s, y + Math.cos(h) * s, z], 1.8 + 0.3 * Math.sin(k * 2.4)));
    }
  return out;
}

/** The train goes round in the hall of drips, slow enough to look about. */
const railAt = (s: number): readonly [number, number] => [LOOP_LINE.x + LOOP_LINE.a * Math.cos(s), LOOP_LINE.y + LOOP_LINE.b * Math.sin(s)];
const cars: readonly Mover[] = [0, 1, 2].map((k): Mover => ({
  id: `car-${k}`,
  things: [
    box({ look: 'gloss', colour: k ? 0x8a5a34 : 0x2f6b57 }, [-1.3, 1.3], [-0.6, 0.6], [0.3, k ? 0.9 : 1.3]), box({ look: 'rubber', colour: 0x24262b }, [-1.1, 1.1], [-0.65, 0.65], [0.06, 0.35]),
    ...(k ? [box({ look: 'boards', colour: 0xb08a5c }, [-0.9, -0.6], [-0.55, 0.55], [0.9, 1.4]), box({ look: 'boards', colour: 0xb08a5c }, [0.3, 0.6], [-0.55, 0.55], [0.9, 1.4])] : [box({ look: 'glow', colour: 0xfff1c4 }, [1.3, 1.36], [-0.25, 0.25], [0.8, 1.1])])
  ],
  pose: (t) => {
    const s = t * 0.1 - k * 0.118;
    const [[x, y], [u, v]] = [railAt(s), railAt(s + 0.01)];
    return { p: [x, y, 0], h: Math.atan2(v - y, u - x) };
  },
  ...(k ? {} : { rail: () => 0 })
}));
/** Bats that circle under the roof: only drawn. */
const bats = (id: string, x: number, y: number, z: number, r: number, pace: number, n: number): Mover => ({
  id,
  things: Array.from({ length: n }, (_, k): Thing[] => {
    const a = (k / n) * 6.28;
    const at: Vec3 = [Math.cos(a) * (r + (k % 3)), Math.sin(a) * (r + (k % 3)), ((k * 5) % 4) * 0.7];
    return [-1, 1].map((s): Thing => ({ look: 'plain', colour: 0x3a3138, soft: true, solid: { kind: 'pane', at: [at[0] + Math.cos(a) * s * 0.22, at[1] + Math.sin(a) * s * 0.22, at[2] + 0.08], u: [Math.cos(a) * 0.24, Math.sin(a) * 0.24, s * 0.1], v: [-Math.sin(a) * 0.1, Math.cos(a) * 0.1, 0], thick: 0.01 } }));
  }).flat(),
  pose: (t) => ({ p: [x, y, z + 1.4 * Math.sin(t * 0.37)], h: t * pace })
});
/** A punt that drifts on the lake. */
const punt: Mover = {
  id: 'punt',
  things: [box({ look: 'boards', colour: 0x7a5a3a }, [-2.2, 2.2], [-0.7, 0.7], [-0.15, 0.3]), box({ look: 'glow', colour: 0xffd9a0 }, [2, 2.2], [-0.12, 0.12], [0.5, 0.8]), bar(STEEL, [2.1, 0, 0.2], [2.1, 0, 0.6], 0.04)],
  pose: (t) => ({ p: [-2 + 11 * Math.cos(t * 0.05), 27 + 7 * Math.sin(t * 0.05), WATER], h: t * 0.05 + Math.PI / 2 })
};

function outside(): Thing[] {
  const free = (x: number, y: number): boolean => Math.hypot(x / HILL.a, y / HILL.b) > 1.05 && aside(x, y, 0, 9, 11) && !(x < -140 && Math.abs(y + 30) < 26) && !(x > 128 && Math.abs(y - 20) < 20) && !(y < -104 && Math.abs(x - 26) < 22) && !(y > 90 && Math.abs(x + 66) < 22) && Math.hypot(x + 146, y + 96) > 22;
  // Trees on the hill stand on its top.
  const wooded = (x: number, y: number): boolean => {
    const [top, low] = [over(x, y), under(x, y)];
    const steep = Math.hypot(over(x + 1, y) - over(x - 1, y), over(x, y + 1) - over(x, y - 1)) / 2;
    return top > 6 && steep < 0.9 && low < top - 4 && Math.hypot(x - SHAFT.x, y - SHAFT.y) > 22 && Math.min(...MOUTHS.map(({ p: [u, v] }) => Math.hypot(u - x, v - y))) > 24;
  };
  return [
    ...woods(8013, 46, [-166, 166], [-132, 132], () => 0, free), ...woods(8014, 44, [-140, 140], [-104, 104], (x, y) => heightAt(rock(), 'over', x, y)![0], wooded),
    ...houses(() => 0, [{ x: -150, y: -92, yaw: 0.4, long: 5.4, wide: 3.8, high: 3.8, wall: 0xf0e4cc, roof: 0x8f4632 }, { x: -140, y: -106, yaw: 1.3, long: 4.4, wide: 3.2, high: 3.4, wall: 0xc9d3d0, roof: 0x59636b }]),
    box({ look: 'boards', colour: 0xb48a5c }, [-168, -162], [-52, -47], [0, 3]), { look: 'tiles', colour: 0x2f6b57, solid: { kind: 'gable', at: [-165, -49.5, 3], half: [3.5, 3, 1.6] } }
  ];
}

const track: readonly (readonly [number, number])[] = Array.from({ length: 49 }, (_, k) => railAt((k / 48) * 2 * Math.PI));
const walk = (points: Strip['points'], width = 4): Strip => ({ look: 'gravel', colour: 0xc9b795, width, z: 0.05, points });
const strips: readonly Strip[] = [
  walk([[-214, -30], [-104, -29]], 5), walk([[146, 22], [214, 16]], 5), walk([[26, -112], [26, -176]], 4), walk([[-66, 108], [-66, 176]], 4), { look: 'gravel', colour: 0xb4a78e, width: 26, z: 0.03, points: [[-186, -48], [-152, -48]] },
  ...PASSAGES.slice(1, 8).map(([line]) => walk(line, 3.4)),
  { look: 'gravel', colour: 0x8f8574, width: 2.2, z: 0.06, points: track }, ...[-0.45, 0.45].map((s): Strip => ({ look: 'metal', colour: 0xb9bec4, width: 0.12, z: 0.1, points: Array.from({ length: 49 }, (_, k) => [LOOP_LINE.x + (LOOP_LINE.a + s) * Math.cos((k / 48) * 2 * Math.PI), LOOP_LINE.y + (LOOP_LINE.b + s) * Math.sin((k / 48) * 2 * Math.PI)] as const) }))
];

const everything = once((): Thing[] => {
  const stones = [...dripstones(), ...crystals()];
  return [...stones, ...lamps(), ...arrows(stones), ...built(), ...outside()];
});
export const cave: PlaceDef = {
  id: 'cave',
  half: HALF,
  ceiling: 110,
  ground,
  water: WATER,
  get rock() {
    return rock();
  },
  lamps: LAMPS,
  mouths: MOUTHS,
  get things() {
    return everything();
  },
  movers: [...cars, punt, bats('bats-1', -80, -26, 20, 7, 0.5, 9), bats('bats-2', 0, 18, 24, 9, -0.4, 11), bats('bats-3', 38, -64, 14.5, 5, 0.6, 7)],
  strips,
  green: (x, y) => over(x, y) < 0.05 && !(x < -140 && Math.abs(y + 42) < 20),
  shelter: (p) => (underRock(rock(), p) ? 0 : 1),
  round: [140, 118, 44],
  wind: [1, 0.6, 0],
  gust: 0.7,
  course,
  edition: 1,
  passages: [
    ...[[-128, -30, E], [128, 26, E], [26, -96, N], [-67, 92, N], [-37, 3.5, 0.62], [56, 29, E], [92, -18, -1.95], [-12, -71, E], [-80, 48, 1.3]].map(([x, y, h]): Gate => ({ p: [x!, y!, 5.5], h: h!, r: 5.5 }))
  ],
  view: { from: [-208, -78, 26], to: [-120, -20, 14] },
  pilot: [-190, -38],
  sock: [-196, -42],
  start
};
