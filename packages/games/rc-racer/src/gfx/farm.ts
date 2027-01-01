/** Beasts and things of the fields, each built around its own foot: +x is where it looks. */
import type { Batch } from '@wp/scene3d/batch';
import { ball, bar, hull } from '@wp/scene3d/batch';
import { hash } from '@wp/scene3d/textures';
import { BORE } from '../environments/wild';

const dark = (c: number, f: number): number => {
  const part = (s: number) => Math.min(255, Math.round(((c >> s) & 255) * f));
  return (part(16) << 16) | (part(8) << 8) | part(0);
};

/** A hen that stands or pecks (`seed` decides). */
export function hen(b: Batch, w: number, h: number, colour: number, seed: number): void {
  const pecks = hash(seed, 71, 3) < 0.4;
  const r = w * 0.24;
  for (const s of [-1, 1]) b.add(bar([0, 0, s * r * 0.5], [0, h * 0.34, s * r * 0.4], w * 0.02, 4), 'plain', 0xd9a13a);
  b.add(hull([{ x: -w * 0.3, lo: h * 0.5, hi: h * 0.72, half: r * 0.5 }, { x: -w * 0.1, lo: h * 0.28, hi: h * 0.68, half: r }, { x: w * 0.14, lo: h * 0.3, hi: h * 0.7, half: r * 0.92 }, { x: w * 0.27, lo: h * 0.44, hi: h * 0.72, half: r * 0.5 }], 7), 'fabric', colour);
  // The tail, upright.
  b.add(hull([{ x: -w * 0.48, lo: h * 0.72, hi: h * 0.98, half: r * 0.16 }, { x: -w * 0.24, lo: h * 0.52, hi: h * 0.74, half: r * 0.42 }], 6), 'fabric', dark(colour, 0.82));
  const [hx, hy] = pecks ? [w * 0.48, h * 0.16] : [w * 0.34, h * 0.96];
  b.add(bar([w * 0.2, h * 0.6, 0], [hx, hy, 0], r * 0.38, 6), 'fabric', colour);
  b.add(ball(r * 0.44, 7, 5), 'fabric', colour, { at: [hx, hy, 0] });
  b.add(bar([hx, hy, 0], [hx + w * 0.14, hy - h * 0.05, 0], r * 0.13, 4), 'plain', 0xe0a030);
  b.add(hull([{ x: hx - w * 0.06, lo: hy + r * 0.3, hi: hy + r * 0.85, half: r * 0.07 }, { x: hx + w * 0.06, lo: hy + r * 0.25, hi: hy + r * 0.75, half: r * 0.07 }], 5), 'plain', 0xd23c3c);
}

/** A fox on the move: red, slim, with black feet, a white chest and a thick tail. */
export function fox(b: Batch, w: number, h: number, d: number, colour: number): void {
  for (const [x, z] of [[-0.2, -0.28], [-0.16, 0.28], [0.15, -0.28], [0.11, 0.28]] as const) {
    b.add(bar([x * w, h * 0.24, z * d], [x * w, h * 0.56, z * d], d * 0.11, 6), 'fabric', colour);
    b.add(bar([x * w + w * 0.02, 0, z * d], [x * w, h * 0.26, z * d], d * 0.085, 6), 'fabric', 0x2a2220);
  }
  const ring = (x: number, lo: number, hi: number, half: number) => ({ x: w * x, lo: h * lo, hi: h * hi, half: d * half });
  b.add(hull([ring(-0.25, 0.44, 0.7, 0.24), ring(-0.1, 0.36, 0.78, 0.38), ring(0.1, 0.34, 0.8, 0.4), ring(0.22, 0.46, 0.84, 0.28)], 9), 'fabric', colour);
  b.add(ball(d * 0.3, 8, 6), 'fabric', 0xf4efe6, { at: [w * 0.19, h * 0.52, 0], scale: [0.7, 1, 1] });
  // The tail, carried behind, with its white tip.
  b.add(hull([ring(-0.52, 0.5, 0.66, 0.16), ring(-0.4, 0.46, 0.78, 0.26), ring(-0.24, 0.56, 0.7, 0.12)], 8), 'fabric', dark(colour, 0.92));
  b.add(hull([ring(-0.6, 0.55, 0.6, 0.04), ring(-0.51, 0.49, 0.67, 0.17)], 8), 'fabric', 0xf4efe6);
  b.add(hull([ring(0.2, 0.74, 1, 0.3), ring(0.28, 0.7, 1, 0.28), ring(0.36, 0.7, 0.86, 0.13), ring(0.45, 0.7, 0.78, 0.06)], 9), 'fabric', colour);
  b.add(hull([ring(0.3, 0.68, 0.76, 0.18), ring(0.44, 0.69, 0.74, 0.06)], 7), 'fabric', 0xf4efe6);
  b.add(ball(d * 0.06, 6, 4), 'gloss', 0x1b1c20, { at: [w * 0.455, h * 0.76, 0] });
  for (const s of [-1, 1]) {
    b.add(hull([ring(0.205, 0.92, 1.24, 0.05), ring(0.255, 0.9, 1, 0.09)], 5), 'fabric', 0x2a2220, { at: [0, 0, s * d * 0.18] });
    b.add(ball(d * 0.045, 6, 4), 'gloss', 0x1b1c20, { at: [w * 0.33, h * 0.89, s * d * 0.17] });
  }
}

/** A mound of earth, grown over, with a narrow way through it along x: pitch dark in its middle. */
export function burrow(b: Batch, w: number, h: number, d: number, colour: number, seed: number, fine: boolean): void {
  const [n, m] = fine ? [16, 12] : [10, 8];
  const at = (i: number, j: number, inner: boolean): readonly [number, number, number] => {
    const a = (Math.PI * j) / n;
    const f = (2 * i) / m - 1;
    // Highest and widest in its middle, its mouths a little drawn in.
    const s = inner ? 1 + 0.16 * (hash(i, j, seed) - 0.5) : (0.5 + 0.5 * Math.sqrt(1 - f * f * 0.92)) * (1 + 0.07 * (hash(i, j, seed + 1) - 0.5));
    const [half, high] = inner ? [d * BORE.half, h * BORE.high] : [d * 0.5, h];
    return [(f * w) / 2, Math.sin(a) * high * (inner ? s : Math.max(BORE.high + 0.16, s)) - 0.04, Math.cos(a) * half * s];
  };
  const quads = (inner: boolean, from = 0, to = m): number[] => {
    const pos: number[] = [];
    for (let i = from; i < to; i++)
      for (let j = 0; j < n; j++) {
        const [p, q, r, s] = [at(i, j, inner), at(i + 1, j, inner), at(i, j + 1, inner), at(i + 1, j + 1, inner)];
        pos.push(...(inner ? [...p, ...r, ...q, ...q, ...r, ...s] : [...p, ...q, ...r, ...r, ...q, ...s]));
      }
    return pos;
  };
  b.tris(quads(false), 'grass', colour);
  // Darker the further in, its floor as well.
  const gloom = (i: number): number => 0.2 + 0.5 * ((2 * i + 1) / m - 1) ** 4;
  for (let i = 0; i < m; i++) {
    b.tris(quads(true, i, i + 1), 'earth', 0x6b4a2f, () => gloom(i));
    const [x0, x1, z] = [(i / m - 0.5) * w, ((i + 1) / m - 0.5) * w, d * BORE.half * 1.1];
    b.tris([x0, 0.03, z, x1, 0.03, z, x0, 0.03, -z, x0, 0.03, -z, x1, 0.03, z, x1, 0.03, -z], 'earth', 0x6b4a2f, () => gloom(i) * 1.2);
  }
  for (const i of [0, m]) {
    const pos: number[] = [];
    for (let j = 0; j < n; j++) {
      const [p, q, r, s] = [at(i, j, true), at(i, j, false), at(i, j + 1, true), at(i, j + 1, false)];
      pos.push(...(i ? [...p, ...q, ...r, ...r, ...q, ...s] : [...p, ...r, ...q, ...q, ...r, ...s]));
    }
    b.tris(pos, 'earth', 0x7d5836);
    b.tris(pos.flatMap((_, k) => (k % 9 === 0 ? [...pos.slice(k, k + 3), ...pos.slice(k + 6, k + 9), ...pos.slice(k + 3, k + 6)] : [])), 'earth', 0x7d5836);
  }
  // Roots that hang into its mouths.
  for (let k = 0; k < (fine ? 10 : 5); k++) {
    const a = 0.5 + hash(k, 72, seed) * 2.1;
    const [x, y, z] = [(k % 2 ? 1 : -1) * w * (0.47 - hash(k, 73, seed) * 0.12), Math.sin(a) * h * BORE.high, Math.cos(a) * d * BORE.half];
    b.add(bar([x, y + 0.05, z], [x + (hash(k, 74, seed) - 0.5) * 0.3, y - h * (0.07 + hash(k, 75, seed) * 0.1), z * 0.92], 0.014, 4), 'wood', 0x3d2b1b);
  }
}

/** A piece of a row of stubble. */
export function stubble(b: Batch, w: number, h: number, colour: number, seed: number): void {
  const pos: number[] = [];
  const n = Math.max(2, Math.round(w / 0.16));
  for (let k = 0; k < n; k++) {
    const [x, z] = [((k + 0.5) / n - 0.5) * w + (hash(k, 76, seed) - 0.5) * 0.06, (hash(k, 77, seed) - 0.5) * 0.08];
    const tall = h * (0.7 + hash(k, 78, seed) * 0.6);
    const lean = (hash(k, 79, seed) - 0.5) * 0.06;
    for (const [c, s] of [[0.014, 0.004], [-0.004, 0.014]] as const) pos.push(x - c, 0, z - s, x + c, 0, z + s, x + lean, tall, z, x - c, 0, z - s, x + lean, tall, z, x + c, 0, z + s);
  }
  b.tris(pos, 'plain', colour, (x, _, z) => 0.8 + 0.35 * hash(Math.round(x * 9), Math.round(z * 9), seed));
}
