/** Beasts and things of the fields, each built around its own foot: +x is where it looks. */
import type { Batch } from '@wp/scene3d/batch';
import { ball, bar, hull } from '@wp/scene3d/batch';
import { hash } from '@wp/scene3d/textures';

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

/** A badger: low and grey, its white head striped black. */
export function badger(b: Batch, w: number, h: number, d: number): void {
  const back = (_: number, y: number) => (y < h * 0.36 ? 0.3 : 1);
  for (const [x, z] of [[-0.26, -0.3], [-0.26, 0.3], [0.14, -0.3], [0.14, 0.3]] as const) b.add(bar([x * w, 0, z * d], [x * w, h * 0.4, z * d], d * 0.13, 6), 'fabric', 0x24262b);
  b.add(hull([{ x: -w * 0.44, lo: h * 0.3, hi: h * 0.66, half: d * 0.22 }, { x: -w * 0.28, lo: h * 0.16, hi: h * 0.92, half: d * 0.48 }, { x: w * 0.06, lo: h * 0.16, hi: h, half: d * 0.5 }, { x: w * 0.24, lo: h * 0.26, hi: h * 0.86, half: d * 0.34 }], 10), 'fabric', 0x8d8f92, {}, back);
  b.add(bar([-w * 0.42, h * 0.5, 0], [-w * 0.52, h * 0.3, 0], d * 0.1, 6), 'fabric', 0xb9bbbd);
  const head = (lo: number, hi: number, half: number, x: number) => ({ x: w * x, lo: h * lo, hi: h * hi, half: d * half });
  b.add(hull([head(0.28, 0.8, 0.28, 0.2), head(0.26, 0.72, 0.22, 0.34), head(0.26, 0.5, 0.1, 0.5)], 9), 'fabric', 0xf4f1ea);
  for (const s of [-1, 1]) {
    b.add(bar([w * 0.22, h * 0.76, s * d * 0.17], [w * 0.47, h * 0.47, s * d * 0.07], d * 0.06, 5), 'fabric', 0x1b1c20);
    b.add(ball(d * 0.07, 6, 4), 'fabric', 0x24262b, { at: [w * 0.22, h * 0.82, s * d * 0.22] });
  }
  b.add(ball(d * 0.07, 6, 5), 'gloss', 0x1b1c20, { at: [w * 0.5, h * 0.4, 0] });
}

/** How wide and high the way through a burrow is, by the size of its mound. */
export const BORE = { half: 0.23, high: 0.7 } as const;

/** A mound of earth, grown over, with a way through it along x. */
export function burrow(b: Batch, w: number, h: number, d: number, colour: number, seed: number, fine: boolean): void {
  const [n, m] = fine ? [14, 8] : [10, 5];
  const at = (i: number, j: number, inner: boolean): readonly [number, number, number] => {
    const a = (Math.PI * j) / n;
    const f = (2 * i) / m - 1;
    // Highest and widest in its middle, its mouths a little drawn in.
    const s = inner ? 1 + 0.12 * (hash(i, j, seed) - 0.5) : (0.62 + 0.38 * Math.sqrt(1 - f * f * 0.92)) * (1 + 0.07 * (hash(i, j, seed + 1) - 0.5));
    const [half, high] = inner ? [d * BORE.half, h * BORE.high] : [d * 0.5, h];
    return [(f * w) / 2, Math.sin(a) * high * (inner ? s : Math.max(0.84, s)) - 0.04, Math.cos(a) * half * s];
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
  // Darker the further in.
  for (let i = 0; i < m; i++) b.tris(quads(true, i, i + 1), 'earth', 0x6b4a2f, () => 0.45 + 0.55 * ((2 * i + 1) / m - 1) ** 2);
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
    b.add(bar([x, y + 0.05, z], [x + (hash(k, 74, seed) - 0.5) * 0.3, y - h * (0.07 + hash(k, 75, seed) * 0.1), z * 0.92], 0.025, 4), 'wood', 0x5b4128);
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
