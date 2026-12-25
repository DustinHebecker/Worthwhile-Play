/** Building blocks of places (pure data). */
import { createRng } from '@wp/game-core';
import type { Vec3 } from '../math';
import type { Mover, Thing } from '../place';

type Paint = Omit<Thing, 'solid'>;
/** A box from its edges along x, y and z. */
export const box = (paint: Paint, x: readonly [number, number], y: readonly [number, number], z: readonly [number, number], yaw?: number): Thing => ({
  ...paint,
  solid: { kind: 'box', at: [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2], half: [(x[1] - x[0]) / 2, (y[1] - y[0]) / 2, (z[1] - z[0]) / 2], ...(yaw ? { yaw } : {}) }
});
export const bar = (paint: Paint, a: Vec3, b: Vec3, r: number): Thing => ({ ...paint, solid: { kind: 'bar', a, b, r } });
export const ball = (paint: Paint, at: Vec3, r: number): Thing => ({ ...paint, solid: { kind: 'ball', at, r } });

/** A stretch in equal pieces: plates of a ship, and near and far ends sort well in its picture. */
export const along = (from: number, to: number, n: number): (readonly [number, number])[] => Array.from({ length: n }, (_, i) => [from + ((to - from) * i) / n, from + ((to - from) * (i + 1)) / n]);

/** A tree: a trunk with a crown, or a fir in three tiers. `tone` 0 … 3 picks its green. */
export function tree([x, y, z]: Vec3, size: number, fir: boolean, tone: number): Thing[] {
  const trunk = bar({ look: 'wood', colour: 0x8a6a48 }, [x, y, z - 0.4], [x, y, z + size * 1.6], 0.16 + size * 0.05);
  if (!fir) return [trunk, ball({ look: 'foliage', colour: [0x6f9a3f, 0x83a848, 0x5f8d3d, 0x94a94a][tone]!, draw: 'crown' }, [x, y, z + size * 2.1], size)];
  return [trunk, ...([[1.1, 0.75], [1.9, 0.55], [2.6, 0.34]] as const).map(([h, r]) => ball({ look: 'foliage', colour: [0x3f6b3c, 0x4a7746, 0x37603e, 0x55804a][tone]!, draw: 'fir' }, [x, y, z + size * h], size * r))];
}

/** Sailing boats that go to and fro far out. */
export const sail = (id: string, x: number, y: number, far: number, pace: number, colour: number): Mover => ({
  id,
  things: [
    { look: 'gloss', colour: 0xf2f0e8, solid: { kind: 'box', at: [0, 0, 0.25], half: [2.4, 0.7, 0.4] } },
    { look: 'wood', colour: 0x8a6340, solid: { kind: 'bar', a: [0.3, 0, 0.5], b: [0.3, 0, 6.6], r: 0.07 } },
    { look: 'fabric', colour, solid: { kind: 'gable', at: [-0.2, 0, 1.1], half: [0.05, 1.9, 5.2], yaw: Math.PI / 2 } }
  ],
  pose: (t) => {
    // A slim figure of eight: it turns at the ends without a jump.
    const at = (s: number): readonly [number, number] => [x + far * Math.sin(s * pace), y + 5 * Math.sin(2 * s * pace)];
    const [[a, b], [c, d]] = [at(t), at(t + 0.1)];
    return { p: [a, b, 0], h: Math.atan2(d - b, c - a) };
  }
});

type Range = readonly [number, number];
/** Trees strewn over a stretch of land, wherever `free` allows. The same seed gives the same wood. */
export function woods(seed: number, count: number, xs: Range, ys: Range, ground: (x: number, y: number) => number, free: (x: number, y: number) => boolean, plant = tree): Thing[] {
  const rng = createRng(seed);
  const out: Thing[] = [];
  for (let tries = 0, left = count; left > 0 && tries < count * 12; tries++) {
    const [x, y] = [xs[0] + rng.next() * (xs[1] - xs[0]), ys[0] + rng.next() * (ys[1] - ys[0])];
    const [size, fir, tone] = [1.6 + rng.next() * 1.8, rng.next() < 0.4, rng.int(0, 3)];
    if (!free(x, y)) continue;
    left--;
    out.push(...plant([x, y, ground(x, y)], size, fir, tone));
  }
  return out;
}
/** Beyond the old middle of a place, where nothing of its course lies. */
export const outer = (x: number, y: number, [a, b]: readonly [number, number]): boolean => Math.abs(x) > a || Math.abs(y) > b;
