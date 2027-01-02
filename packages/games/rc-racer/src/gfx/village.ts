/** People and things of the village in the trees, each built around its own foot: +x is where it looks. */
import type { Batch } from '@wp/scene3d/batch';
import { ball, bar, hull } from '@wp/scene3d/batch';
import { hash } from '@wp/scene3d/textures';

type Point = readonly [number, number, number];
const SKIN = [0xf0c8a0, 0xc98d5f, 0x8a5a3a, 0xe2b185, 0x5f3d28] as const;
const HAIR = [0x2a1d14, 0x6a4022, 0xb5813a, 0x3b3b40, 0x8f3a1e] as const;
const TROUSERS = [0x3a5a7a, 0x6b5638, 0x4b6b3c, 0x59484f] as const;
const pick = <T>(list: readonly T[], i: number, seed: number): T => list[Math.floor(hash(i, 91, seed) * list.length)] as T;

/** A grown-up or a child (by its height) that stands and waves, holds something or has its hands on its hips; `sits` on a bench or a floor's edge; with a `helmet` at work on a building site. */
export function person(b: Batch, h: number, colour: number, seed: number, fine: boolean, sits: boolean, helmet = false): void {
  const [skin, hair, legs] = [pick(SKIN, 1, seed), pick(HAIR, 2, seed), pick(TROUSERS, 3, seed)];
  const n = fine ? 8 : 5;
  const hip = h * (sits ? 0.3 : 0.47);
  for (const s of [-1, 1]) {
    const side = s * h * 0.055;
    if (sits) {
      const knee: Point = [h * 0.24, hip, side * 1.2];
      b.add(bar([0, hip, side], knee, h * 0.05, n), 'fabric', legs);
      b.add(bar(knee, [h * 0.25, h * 0.03, side * 1.2], h * 0.042, n), 'fabric', legs);
    } else b.add(bar([s * h * 0.02, 0, side], [0, hip, side], h * 0.05, n), 'fabric', legs);
  }
  const top = hip + h * 0.34;
  b.add(hull([{ x: hip - h * 0.03, lo: -h * 0.075, hi: h * 0.075, half: h * 0.1 }, { x: (hip + top) / 2, lo: -h * 0.07, hi: h * 0.07, half: h * 0.1 }, { x: top, lo: -h * 0.045, hi: h * 0.045, half: h * 0.075 }], fine ? 12 : 7), 'fabric', colour, { turn: [0, 0, Math.PI / 2] });
  // What the arms do.
  const pose = Math.floor(hash(4, 91, seed) * 3);
  for (const s of [-1, 1]) {
    const shoulder: Point = [0, top - h * 0.03, s * h * 0.1];
    const waves = pose === 0 && s > 0;
    const [elbow, hand]: [Point, Point] = waves
      ? [[h * 0.04, top + h * 0.05, s * h * 0.21], [h * 0.06, top + h * 0.22, s * h * 0.2]]
      : pose === 1 || sits
        ? [[h * 0.07, top - h * 0.17, s * h * 0.13], [h * 0.22, top - h * 0.15, s * h * 0.06]]
        : [[-h * 0.02, top - h * 0.15, s * h * 0.2], [h * 0.02, top - h * 0.28, s * h * 0.11]];
    b.add(bar(shoulder, elbow, h * 0.034, n), 'fabric', colour);
    b.add(bar(elbow, hand, h * 0.027, n), 'plain', skin);
  }
  b.add(bar([0, top, 0], [0, top + h * 0.05, 0], h * 0.03, n), 'plain', skin);
  const head = top + h * 0.11;
  b.add(ball(h * 0.075, fine ? 12 : 7, fine ? 9 : 5), 'plain', skin, { at: [h * 0.005, head, 0], scale: [1, 1.12, 0.94] });
  b.add(ball(h * 0.08, fine ? 12 : 7, fine ? 8 : 5), 'fabric', hair, { at: [-h * 0.016, head + h * 0.022, 0], scale: [0.98, 1.02, 1] });
  if (helmet) {
    b.add(ball(h * 0.092, fine ? 12 : 7, fine ? 8 : 5), 'gloss', 0xf2c230, { at: [0, head + h * 0.035, 0], scale: [1.05, 0.95, 1] });
    b.add(bar([0, head + h * 0.028, 0], [0, head + h * 0.04, 0], h * 0.115, fine ? 14 : 8), 'gloss', 0xf2c230, { at: [h * 0.015, 0, 0] });
    // Two bright stripes round the vest.
    for (const up of [0.1, 0.19]) b.add(bar([0, hip + h * up, 0], [0, hip + h * (up + 0.022), 0], h * 0.101, fine ? 14 : 8), 'glow', 0xf4f7d0, { scale: [0.78, 1, 1] });
  } else if (hash(5, 91, seed) < 0.35) {
    // A straw hat.
    b.add(bar([0, head + h * 0.05, 0], [0, head + h * 0.06, 0], h * 0.15, fine ? 14 : 8), 'straw', 0xd9b65c);
    b.add(bar([0, head + h * 0.05, 0], [0, head + h * 0.12, 0], h * 0.075, fine ? 12 : 7), 'straw', 0xd9b65c);
  }
  if (fine) for (const s of [-1, 1]) b.add(ball(h * 0.011, 6, 4), 'plain', 0x1b1c20, { at: [h * 0.076, head + h * 0.008, s * h * 0.03] });
}

/** A hammock between two hooks at its ends, `w` apart and `h` high, with someone's blanket in it. */
export function hammock(b: Batch, w: number, h: number, d: number, colour: number, fine: boolean): void {
  const n = fine ? 10 : 6;
  const at = (i: number, s: number): Point => {
    const f = (2 * i) / n - 1;
    const wide = d * 0.5 * (1 - 0.75 * f ** 4);
    return [(f * w * 0.8) / 2, h * (0.42 + 0.4 * f * f) + Math.abs(s) * d * 0.16, s * wide];
  };
  const pos: number[] = [];
  for (let i = 0; i < n; i++)
    for (const [s, r] of [[-1, 0], [0, 1]] as const) {
      const [p, q, u, v] = [at(i, s), at(i + 1, s), at(i, r), at(i + 1, r)];
      pos.push(...p, ...u, ...q, ...q, ...u, ...v, ...p, ...q, ...u, ...q, ...v, ...u);
    }
  b.tris(pos, 'fabric', colour, (x) => (Math.floor((x / w + 0.5) * 14) % 2 ? 0.82 : 1.06));
  for (const s of [-1, 1]) for (const z of [-0.2, 0, 0.2]) b.add(bar([(s * w * 0.8) / 2, h * 0.82, z * d * 0.5], [(s * w) / 2, h, 0], 0.01, 4), 'fabric', 0xc9b184);
}

/** A parrot that sits; its long tail reaches down to its foot. */
export function parrot(b: Batch, h: number, colour: number, seed: number): void {
  const wing = pick([0x2f6fd0, 0xf2c230, 0x2f9a4a], 6, seed);
  const ring = (x: number, lo: number, hi: number, half: number) => ({ x: h * x, lo: h * lo, hi: h * hi, half: h * half });
  b.add(hull([ring(0.35, -0.04, 0.05, 0.03), ring(0.5, -0.1, 0.11, 0.1), ring(0.7, -0.08, 0.11, 0.09), ring(0.8, -0.04, 0.07, 0.05)], 8), 'fabric', colour, { turn: [0, 0, Math.PI / 2] });
  b.add(ball(h * 0.095, 8, 6), 'fabric', colour, { at: [h * 0.02, h * 0.88, 0] });
  b.add(bar([h * 0.1, h * 0.89, 0], [h * 0.15, h * 0.82, 0], h * 0.03, 5), 'plain', 0x2a2a2e);
  for (const s of [-1, 1]) b.add(bar([0, h * 0.72, s * h * 0.09], [-h * 0.09, h * 0.4, s * h * 0.05], h * 0.045, 5), 'fabric', wing);
  b.add(bar([-h * 0.03, h * 0.42, 0], [-h * 0.16, h * 0.03, 0], h * 0.026, 5), 'fabric', wing);
}
