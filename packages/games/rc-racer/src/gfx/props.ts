/** Things around the track, built from the shape kit (data in `environments/`). World: simulation (x, y) → (x, height, −y). */
import { BoxGeometry, BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute } from 'three';
import type { Environment, Prop } from '../environments';
import { groundZ, waterDepth } from '../land';
import { nearestSample, type CompiledTrack } from '../track';
import type { Batch} from '@wp/scene3d/batch';
import { ball, bar, clump, drum, hull, softBox, spike, turned } from '@wp/scene3d/batch';
import { burrow, fox, hen, stubble } from './farm';
import { cat, curtain, tub } from './rooms';
import { hammock, parrot, person } from './village';
import { hash, type Look } from '@wp/scene3d/textures';

export const shade = (colour: number, f: number): number => {
  const c = new Color(colour);
  const g = (v: number) => Math.max(0, Math.min(1, v * f));
  return c.setRGB(g(c.r), g(c.g), g(c.b)).getHex();
};
const lying = (axis: 'x' | 'y' | undefined): readonly [number, number, number] => (axis === 'x' ? [0, 0, Math.PI / 2] : axis === 'y' ? [Math.PI / 2, 0, 0] : [0, 0, 0]);

/** A bent leaf blade from the origin outwards, both sides visible. */
function blade(length: number, width: number, rise: number, droop: number): BufferGeometry {
  const pos: number[] = [];
  const n = 5;
  const at = (t: number, side: number): readonly [number, number, number] => [t * length, rise * t - droop * t * t, side * width * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.12)) * 0.5];
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [at(i / n, -1), at(i / n, 1), at((i + 1) / n, -1), at((i + 1) / n, 1)];
    pos.push(...a, ...b, ...c, ...c, ...b, ...d, ...a, ...c, ...b, ...c, ...d, ...b);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

export function tree(b: Batch, w: number, h: number, colour: number, seed: number, fine = true): void {
  const r = w / 2;
  const trunk = Math.min(0.14 * w, 0.1 * h) + 0.02;
  b.add(turned([[trunk * 1.7, 0], [trunk * 1.05, h * 0.06], [trunk * 0.8, h * 0.4], [trunk * 0.5, h * 0.72], [0, h * 0.75]], 12), 'wood', 0x6b4a2b);
  const blobs = 8;
  for (let i = 0; i < blobs; i++) {
    const a = (i / (blobs - 1)) * Math.PI * 2 + hash(i, 1, seed);
    const out = i === blobs - 1 ? 0 : r * 0.5;
    const size = r * (0.5 + hash(i, 2, seed) * 0.16);
    const y = i === blobs - 1 ? h - size * 0.9 : h * 0.62 + hash(i, 3, seed) * h * 0.14;
    b.add(clump(size, seed + i, fine ? 2 : 1, 0.12), 'foliage', shade(colour, 0.82 + hash(i, 4, seed) * 0.4), { at: [Math.cos(a) * out, y, Math.sin(a) * out], scale: [1, 0.86, 1] }, (_, py) => 0.72 + 0.4 * Math.min(1, Math.max(0, (py - h * 0.4) / (h * 0.6))));
  }
}
/** A fir: rows of drooping branches, smaller towards the top. */
function fir(b: Batch, w: number, h: number, colour: number, seed: number): void {
  b.add(turned([[w * 0.07, 0], [w * 0.045, h * 0.3], [0, h * 0.9]], 7), 'wood', 0x5c4029);
  const rows = 5;
  const n = 11;
  for (let k = 0; k < rows; k++) {
    const [foot, top] = [h * (0.14 + k * 0.155), h * (0.44 + k * 0.14)];
    const r = (w / 2) * (1 - k / (rows + 0.6));
    const tri: number[] = [];
    const rim = (i: number): readonly [number, number, number] => {
      const a = ((i + k * 0.5) / n) * Math.PI * 2 + hash(seed, k, 3);
      const out = r * (i % 2 ? 1 : 0.72) * (0.9 + 0.2 * hash(i % n, k, seed));
      return [Math.cos(a) * out, foot - (i % 2 ? h * 0.03 : 0), Math.sin(a) * out];
    };
    for (let i = 0; i < n; i++) tri.push(0, top, 0, ...rim(i + 1), ...rim(i), ...rim(i), ...rim(i + 1), 0, foot + h * 0.05, 0);
    b.tris(tri, 'foliage', shade(colour, 0.78 + 0.09 * k + 0.12 * hash(k, 5, seed)));
  }
}

/** Width of the way through a hollow trunk as a share of its thickness; its walls are 0.93 times as high. */
export const HOLE = 0.46;
/** The stem of an old tree with ridged bark that spreads at its foot; a hollow one has a way through it along x. */
function trunk(b: Batch, r: number, h: number, colour: number, seed: number, hollow: boolean): void {
  const n = 44;
  const rows = 5;
  const hole = HOLE * r;
  const at = (i: number, z: number): readonly [number, number, number] => {
    const a = (i / n) * Math.PI * 2;
    // Furrows run up the bark, now and then two of them meet.
    const ridge = 1 + (0.035 / Math.max(0.6, r)) * (hash(i % n, 41 + Math.floor(z / 1.4 + hash(i % n, 40, seed)), seed) - 0.5) * 3 + 0.03 * Math.sin(a * 5 + seed);
    const flare = 1 + 0.28 * Math.max(0, 1 - z / (0.5 * r)) ** 2 * (0.6 + 0.4 * Math.sin(a * 5 + seed));
    const q = r * (1 - 0.16 * Math.min(1, z / h)) * ridge * Math.min(1.12, flare);
    return [Math.cos(a) * q, z, Math.sin(a) * q];
  };
  const pos: number[] = [];
  const dark: number[] = [];
  const quad = (out: number[], p: readonly number[], q: readonly number[], u: readonly number[], v: readonly number[]) => out.push(...p, ...u, ...q, ...q, ...u, ...v);
  /** Where the bark begins above an edge of the grid: at the ground, or over the arch of the way through. */
  const foot = (i: number): number => {
    const side = Math.abs(Math.sin((i / n) * Math.PI * 2)) * r;
    return hollow && side < hole - 1e-6 ? 3 * hole * (0.62 + 0.38 * Math.sqrt(1 - (side / hole) ** 2)) : 0;
  };
  for (let i = 0; i < n; i++) {
    // Beside the way the bark reaches the ground with an upright edge.
    const [a, c] = [foot(i), foot(i + 1)];
    const [l0, l1] = a && !c ? [a, a] : c && !a ? [c, c] : [a, c];
    if (a !== l0 || c !== l1) quad(pos, at(i, a ? l0 : 0), at(i + 1, c ? l1 : 0), at(i, l0), at(i + 1, l1));
    for (let k = 0; k < rows; k++) {
      const z = (low: number, j: number) => low + ((h - low) * j) / rows;
      quad(pos, at(i, z(l0, k)), at(i + 1, z(l1, k)), at(i, z(l0, k + 1)), at(i + 1, z(l1, k + 1)));
    }
  }
  if (hollow)
    for (let k = 0; k < 8; k++) {
      // The way through from inside: two walls and the arch between them, seen from both sides.
      const x = (j: number) => (j / 8 - 0.5) * 2 * r * 0.94;
      const rim = Array.from({ length: 11 }, (_, j) => Math.cos((j / 10) * Math.PI) * hole);
      const line = [[hole, 0], ...rim.map((o) => [o, 3 * hole * (0.62 + 0.38 * Math.sqrt(Math.max(0, 1 - (o / hole) ** 2)))]), [-hole, 0]] as [number, number][];
      for (let j = 0; j + 1 < line.length; j++) {
        const [[o0, z0], [o1, z1]] = [line[j], line[j + 1]] as [[number, number], [number, number]];
        const [p, q, u, v] = [[x(k), z0, o0], [x(k + 1), z0, o0], [x(k), z1, o1], [x(k + 1), z1, o1]] as const;
        quad(dark, p, q, u, v);
        quad(dark, q, p, v, u);
      }
    }
  b.tris(pos, 'earth', colour, (x, y, z) => 0.62 + 0.5 * hash(Math.round((Math.atan2(z, x) / Math.PI) * 22), 43, seed) + 0.1 * Math.sin(y * 3 + x * 5));
  b.tris(dark, 'earth', shade(colour, 0.5));
}
const bush = (b: Batch, w: number, d: number, h: number, colour: number, seed: number, detail = 2): void => {
  const n = Math.max(3, Math.round(w / Math.max(0.1, h) * 2.2));
  for (let i = 0; i < n; i++) {
    const size = h * (0.52 + hash(i, 5, seed) * 0.1);
    b.add(clump(size, seed + i, detail, 0.14), 'foliage', shade(colour, 0.8 + hash(i, 6, seed) * 0.4), { at: [((i + 0.5) / n - 0.5) * (w - size), h - size, (hash(i, 7, seed) - 0.5) * Math.max(0, d - size)], scale: [Math.min(1.4, w / n / size + 0.4), 1, Math.min(1.2, d / size / 2)] });
  }
};
function flower(b: Batch, w: number, h: number, colour: number, seed: number, fine: boolean): void {
  b.add(bar([0, 0, 0], [0.01, h * 0.9, 0], 0.008, 6), 'plain', 0x4d8a3a);
  for (let i = 0; i < 3; i++) b.add(blade(w * 0.6, w * 0.24, h * 0.3, h * 0.12), 'plain', shade(0x4d8a3a, 0.85 + i * 0.15), { at: [0, h * 0.12, 0], turn: [0, i * 2.1 + seed, 0] });
  const petals = 7;
  for (let i = 0; i < petals; i++) b.add(ball(w * 0.22, fine ? 8 : 6, fine ? 5 : 4), 'plain', shade(colour, 0.92 + (i % 2) * 0.16), { at: [Math.cos((i / petals) * Math.PI * 2) * w * 0.26, h * 0.92, Math.sin((i / petals) * Math.PI * 2) * w * 0.26], scale: [1, 0.4, 1] });
  b.add(ball(w * 0.17, fine ? 8 : 6, fine ? 6 : 4), 'plain', 0xf2c230, { at: [0, h * 0.95, 0], scale: [1, 0.7, 1] });
}
function maize(b: Batch, w: number, h: number, colour: number, seed: number): void {
  b.add(bar([0, 0, 0], [0, h * 0.9, 0], w * 0.055, 7), 'plain', shade(colour, 0.9));
  for (let i = 0; i < 8; i++) b.add(blade(w * 1.05, w * 0.24, h * 0.24, h * 0.3), 'plain', shade(colour, 0.8 + hash(i, 8, seed) * 0.45), { at: [0, h * (0.1 + i * 0.09), 0], turn: [0, i * 2.4 + seed, 0] });
  b.add(hull([{ x: 0, lo: -w * 0.05, hi: w * 0.05, half: w * 0.05 }, { x: h * 0.08, lo: -w * 0.09, hi: w * 0.09, half: w * 0.09 }, { x: h * 0.18, lo: -w * 0.03, hi: w * 0.03, half: w * 0.03 }], 10), 'plain', 0xe5c04a, { at: [w * 0.05, h * 0.5, 0], turn: [0, seed, 1.2] });
  for (let i = 0; i < 4; i++) b.add(bar([0, h * 0.88, 0], [Math.cos(i * 1.6 + seed) * w * 0.2, h, Math.sin(i * 1.6 + seed) * w * 0.2], w * 0.018, 5), 'plain', 0xd8c07a);
}

/** A leaf that rises from a stem and bends over, seen from both sides: `n` pieces from `from` outwards in direction `a`. */
function leaf(pos: number[], from: readonly [number, number, number], a: number, long: number, wide: number, up: number, droop: number, n = 2): void {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const at = (f: number, side: number): readonly [number, number, number] => {
    const half = wide * Math.sin(Math.PI * (0.14 + 0.86 * f)) * side;
    return [from[0] + c * long * f - s * half, from[1] + up * f - droop * f * f, from[2] + s * long * f + c * half];
  };
  for (let i = 0; i < n; i++) {
    const [p, q, r, t] = [at(i / n, -1), at(i / n, 1), at((i + 1) / n, -1), at((i + 1) / n, 1)];
    pos.push(...p, ...r, ...q, ...p, ...q, ...r);
    if (i + 1 < n) pos.push(...q, ...r, ...t, ...q, ...t, ...r);
  }
}

/** A piece of a row of maize, tall enough to drive between like in a lane. */
function corn(b: Batch, w: number, h: number, colour: number, seed: number, fine: boolean): void {
  const n = Math.max(1, Math.round(w / 0.4));
  const [low, green, straw, ears]: [number[], number[], number[], number[]] = [[], [], [], []];
  for (let k = 0; k < n; k++) {
    const r = (i: number) => hash(k * 7 + i, 61, seed);
    const [x, z] = [((k + 0.5) / n - 0.5) * w + (r(0) - 0.5) * 0.12, (r(1) - 0.5) * 0.14];
    const tall = h * (0.88 + r(2) * 0.24);
    const a0 = r(3) * 6.28;
    // The stem: a blade seen from both sides, crossed by another one.
    for (const a of [a0, a0 + 1.57]) {
      const [c, s] = [Math.cos(a) * 0.022, Math.sin(a) * 0.022];
      low.push(x - c, 0, z - s, x + c, 0, z + s, x, tall, z, x - c, 0, z - s, x, tall, z, x + c, 0, z + s);
    }
    for (let i = 0; i < (fine ? 6 : 3); i++) leaf(i < (fine ? 2 : 1) ? low : green, [x, tall * (0.18 + (i * 0.66) / (fine ? 6 : 3)), z], a0 + i * 2.5, 0.5 + r(4 + i) * 0.16, 0.075, 0.34, 0.46);
    for (let i = 0; i < (fine ? 3 : 1); i++) leaf(straw, [x, tall * 0.96, z], a0 + i * 2.1, 0.12, 0.014, 0.22, 0.04, 1);
    if (fine || (k + seed) % 3 === 0) leaf(ears, [x, tall * 0.5, z], a0 + 1, 0.1, 0.05, 0.26, 0, 2);
  }
  // Darker where no sun gets in.
  b.tris(low, 'plain', shade(colour, 0.66));
  b.tris(green, 'plain', colour, (x, y, z) => 0.86 + 0.26 * hash(Math.round(x * 4), Math.round(z * 4) + Math.round(y * 3) * 31, seed));
  b.tris(straw, 'plain', 0xd8c07a);
  b.tris(ears, 'plain', 0xd9c65a);
}

/** A palm: a bent stem and a crown of hanging fronds. */
function palm(b: Batch, w: number, h: number, colour: number, seed: number, fine: boolean): void {
  const lean = 0.1 + hash(1, 62, seed) * 0.14;
  const turn = hash(2, 62, seed) * 6.28;
  const at = (f: number): [number, number, number] => [Math.cos(turn) * lean * h * f * f, h * 0.86 * f, Math.sin(turn) * lean * h * f * f];
  const r = Math.min(0.2, h * 0.032);
  const rings = fine ? 4 : 2;
  for (let i = 0; i < rings; i++) b.add(bar(at(i / rings), at((i + 1) / rings), r * (1.25 - (i * 0.56) / rings), fine ? 6 : 5), 'wood', 0x8a7350);
  const pos: number[] = [];
  const top = at(1);
  const n = fine ? 12 : 9;
  for (let i = 0; i < n; i++) leaf(pos, top, (i * 6.283) / n + hash(i, 63, seed) * 0.4, w * (0.44 + hash(i, 64, seed) * 0.1), w * 0.075, h * (0.05 + (i % 3) * 0.05), h * 0.24, 3);
  b.tris(pos, 'plain', colour, (x, _, z) => 0.74 + 0.36 * hash(Math.round(x * 6), Math.round(z * 6), seed));
  if (fine) b.add(ball(r * 1.9, 8, 6), 'plain', 0x6b5232, { at: top });
}

/** Broad leaves that spring from one place on the ground. */
function fern(b: Batch, w: number, h: number, colour: number, seed: number, fine: boolean): void {
  const pos: number[] = [];
  const n = fine ? 9 : 6;
  for (let i = 0; i < n; i++) leaf(pos, [0, 0, 0], (i * 6.283) / n + hash(i, 65, seed) * 0.7, w * (0.4 + hash(i, 66, seed) * 0.16), w * 0.1, h * (1.1 + hash(i, 67, seed) * 0.5), h * 0.7, 3);
  b.tris(pos, 'plain', colour, (x, _, z) => 0.7 + 0.45 * hash(Math.round(x * 5), Math.round(z * 5), seed));
}

/** A cow that stands along x, its head at +x; every one patched in its own way. */
function cow(b: Batch, w: number, h: number, d: number, colour: number, seed: number): void {
  const coat = (x: number, y: number, z: number) => (hash(Math.round(x * 2.6), Math.round(y * 2.2) + Math.round(z * 2.6) * 7, seed) < 0.42 ? 0.16 : 1);
  const body = hull([{ x: -w * 0.42, lo: h * 0.5, hi: h * 0.86, half: d * 0.3 }, { x: -w * 0.3, lo: h * 0.42, hi: h * 0.92, half: d * 0.46 }, { x: w * 0.12, lo: h * 0.4, hi: h * 0.9, half: d * 0.48 }, { x: w * 0.26, lo: h * 0.48, hi: h * 0.9, half: d * 0.34 }], 12);
  b.add(body, 'fabric', colour, {}, coat);
  for (const [x, z] of [[-0.32, -0.28], [-0.32, 0.28], [0.18, -0.28], [0.18, 0.28]] as const) b.add(bar([x * w, 0, z * d], [x * w, h * 0.5, z * d], w * 0.045, 6), 'fabric', shade(colour, 0.9));
  b.add(bar([w * 0.2, h * 0.78, 0], [w * 0.38, h * 0.92, 0], d * 0.2, 7), 'fabric', colour, {}, coat);
  b.add(hull([{ x: w * 0.32, lo: h * 0.8, hi: h * 1.0, half: d * 0.17 }, { x: w * 0.5, lo: h * 0.72, hi: h * 0.86, half: d * 0.13 }], 8), 'fabric', shade(colour, 0.9));
  b.add(ball(d * 0.13, 8, 6), 'plain', 0xe2a6a0, { at: [w * 0.5, h * 0.77, 0] });
  for (const s of [-1, 1]) {
    b.add(bar([w * 0.35, h * 0.98, s * d * 0.12], [w * 0.36, h * 1.1, s * d * 0.24], d * 0.035, 5), 'plain', 0xe8e0cc);
    b.add(ball(d * 0.03, 6, 5), 'plain', 0x1b1c20, { at: [w * 0.43, h * 0.9, s * d * 0.14] });
  }
  b.add(bar([-w * 0.42, h * 0.82, 0], [-w * 0.48, h * 0.4, 0], d * 0.04, 5), 'fabric', colour);
}

const BOOKS = [0x3e7cb1, 0xe0a030, 0xb5533c, 0x4f9d69, 0x7b5ea7, 0xe6ddc8, 0x2f5d62, 0xd97b8f] as const;

/** Books lying on one another, each turned and shifted a little: two covers with the pages between them. */
export function pile(b: Batch, w: number, h: number, d: number, seed: number, loose = 1): void {
  const n = Math.max(1, Math.round(h / 0.055));
  const t = h / n;
  for (let i = 0; i < n; i++) {
    const c = BOOKS[Math.floor(hash(i, 12, seed) * BOOKS.length)] as number;
    const long = w * (1 - hash(i, 13, seed) * 0.12 * loose);
    const deep = d * (1 - hash(i, 14, seed) * 0.12 * loose);
    b.within({ at: [(hash(i, 15, seed) - 0.5) * 0.05 * w * loose, i * t, 0], turn: [0, (hash(i, 16, seed) - 0.5) * 0.16 * loose, 0] }, () => {
      for (const y of [t * 0.07, t * 0.93]) b.add(new BoxGeometry(long, t * 0.14, deep), 'plain', c, { at: [0, y, 0] });
      // The back faces one side or the other.
      const back = hash(i, 17, seed) < 0.5 ? -1 : 1;
      b.add(new BoxGeometry(long, t, t * 0.2), 'plain', shade(c, 0.85), { at: [0, t / 2, back * (deep / 2 - t * 0.1)] });
      b.add(new BoxGeometry(long * 0.96, t * 0.74, deep * 0.94), 'plain', 0xf3ecd9, { at: [0, t / 2, 0] });
    });
  }
}

/** A sitting plush bear, looking along +x. */
function teddy(b: Batch, w: number, h: number, colour: number): void {
  const r = w / 2;
  const light = shade(colour, 1.7);
  const part = (x: number, y: number, z: number, size: number, c: number, scale: readonly [number, number, number] = [1, 1, 1]) => b.add(ball(size, 20, 14), 'fabric', c, { at: [x, y, z], scale });
  part(-r * 0.12, h * 0.3, 0, r * 0.62, colour, [0.92, 1.12, 1]);
  part(r * 0.2, h * 0.29, 0, r * 0.42, light, [0.8, 1.1, 0.95]);
  part(0, h * 0.7, 0, r * 0.52, colour, [0.95, 0.94, 1.08]);
  part(r * 0.42, h * 0.65, 0, r * 0.2, light, [1, 0.8, 1.1]);
  b.add(ball(r * 0.075, 10, 8), 'gloss', 0x2a1d18, { at: [r * 0.61, h * 0.69, 0], scale: [0.8, 0.8, 1.3] });
  for (const s of [-1, 1]) {
    part(-r * 0.05, h * 0.88, s * r * 0.4, r * 0.19, colour, [0.6, 1, 1]);
    part(r * 0.03, h * 0.88, s * r * 0.4, r * 0.12, light, [0.5, 1, 1]);
    b.add(ball(r * 0.055, 10, 8), 'gloss', 0x1b1c20, { at: [r * 0.45, h * 0.76, s * r * 0.2] });
    b.within({ at: [r * 0.05, h * 0.42, s * r * 0.55], turn: [s * 0.5, -s * 0.5, -0.5] }, () => part(r * 0.1, -h * 0.02, 0, r * 0.2, colour, [1.7, 1, 1]));
    part(r * 0.42, h * 0.1, s * r * 0.42, r * 0.24, colour, [1.9, 0.95, 1]);
    part(r * 0.8, h * 0.13, s * r * 0.44, r * 0.25, colour, [0.7, 1.15, 1]);
    part(r * 0.91, h * 0.13, s * r * 0.44, r * 0.15, light, [0.6, 1, 1]);
  }
  // A bow at the neck.
  for (const s of [-1, 1]) b.add(ball(r * 0.13, 10, 8), 'fabric', 0xc9384a, { at: [r * 0.36, h * 0.5, s * r * 0.13], scale: [0.5, 0.7, 1.1] });
  b.add(ball(r * 0.06, 8, 6), 'fabric', 0x9f2a3a, { at: [r * 0.42, h * 0.5, 0] });
}

/** Draws one thing. `fine` false: simple shapes for the many small things along a makeshift road on weak graphics hardware. */
export function put(b: Batch, p: Prop, seed: number, fine = true): void {
  const look: Look = p.look ?? 'plain';
  const { w, d, h, colour } = p;
  const mid = { at: [0, h / 2, 0] as const };
  switch (p.shape) {
    case 'box':
      // Rounded edges on thin boards would cost a lot and show nothing.
      b.add(!fine || Math.min(w, h, d) < 0.05 ? new BoxGeometry(w, h, d) : softBox(w, h, d, Math.min(0.025, Math.min(w, h, d) * 0.16)), look, colour, mid);
      return;
    case 'cylinder':
      // A thin post has no rims to see in light graphics.
      if (!fine && !p.axis && w < 0.3) {
        b.add(bar([0, 0, 0], [0, h, 0], w / 2, 5), look, colour);
        return;
      }
      b.add(drum(p.axis ? h / 2 : w / 2, p.axis === 'x' ? w : p.axis === 'y' ? d : h, fine ? 28 : 12, Math.min(0.02, Math.min(w, h) * 0.12)), look, colour, { ...mid, turn: lying(p.axis) });
      return;
    case 'sphere':
      // A stone needs fewer facets than a shining ball.
      b.add(fine && look !== 'concrete' ? ball(w / 2, w < 0.3 ? 18 : 28, w < 0.3 ? 12 : 20) : ball(w / 2, fine ? 12 : 8, fine ? 8 : 6), look, colour, { at: [0, w / 2, 0] });
      // A play ball: a white band and caps, so it does not look like a plain dot.
      if (fine && look === 'gloss' && w >= 0.25 && p.z === undefined) {
        b.add(turned([[(w / 2) * 1.004, -w * 0.05], [(w / 2) * 1.008, 0], [(w / 2) * 1.004, w * 0.05], [w * 0.45, w * 0.05], [w * 0.45, -w * 0.05]], 30), 'gloss', 0xf7f5ee, { at: [0, w / 2, 0], turn: [0.5, 0, 0.4] });
      }
      return;
    case 'cone':
      b.add(spike(w / 2, h, 26), look, colour, mid);
      return;
    case 'tree':
      tree(b, w, h, colour, seed, fine);
      return;
    case 'fir':
      b.within({}, () => fir(b, w, h, colour, seed));
      return;
    case 'rock':
      b.add(clump(w / 2, seed, fine ? 2 : 1, 0.24), 'concrete', colour, { at: [0, h * 0.34, 0], scale: [1, h / w, d / w] });
      return;
    case 'reeds':
      for (let i = 0; i < 9; i++) {
        const [a, r] = [hash(i, 1, seed) * 6.28, hash(i, 2, seed) * w * 0.45];
        b.add(blade(h * (0.7 + 0.4 * hash(i, 3, seed)), 0.035, h * 0.16, 0.05), 'plain', shade(colour, 0.8 + 0.4 * hash(i, 4, seed)), { at: [Math.cos(a) * r, 0, Math.sin(a) * r], turn: [0, a * 3, 1.25] });
        if (i % 3 === 0) b.add(bar([Math.cos(a) * r, h * 0.7, Math.sin(a) * r], [Math.cos(a) * r, h, Math.sin(a) * r], 0.03, 5), 'plain', 0x6b4a2b);
      }
      return;
    case 'bush':
      bush(b, w, d, h, colour, seed, fine ? 2 : 1);
      return;
    case 'flower':
      flower(b, w, h, colour, seed, fine);
      return;
    case 'maize':
      maize(b, w, h, colour, seed);
      return;
    case 'corn':
      corn(b, w, h, colour, seed, fine);
      return;
    case 'palm':
      palm(b, w, h, colour, seed, fine);
      return;
    case 'fern':
      fern(b, w, h, colour, seed, fine);
      return;
    case 'hen':
      hen(b, w, h, colour, seed);
      return;
    case 'person':
    case 'sitter':
    case 'worker':
      person(b, h, colour, seed, fine, p.shape === 'sitter', p.shape === 'worker');
      return;
    case 'hammock':
      hammock(b, w, h, d, colour, fine);
      return;
    case 'tub':
      tub(b, w, h, d, colour, look, fine);
      return;
    case 'cat':
      cat(b, w, h, colour, fine);
      return;
    case 'curtain':
      curtain(b, w, h, d, colour, look, fine);
      return;
    case 'parrot':
      parrot(b, h, colour, seed);
      return;
    case 'fox':
      fox(b, w, h, d, colour);
      return;
    case 'burrow':
      burrow(b, w, h, d, colour, seed, fine);
      return;
    case 'stubble':
      stubble(b, w, h, colour, seed);
      return;
    case 'cow':
      cow(b, w, h, d, colour, seed);
      return;
    case 'wheel': {
      // Its axle along y, like a parked vehicle's.
      const r = h / 2;
      b.within({ at: [0, r, 0], turn: [Math.PI / 2, 0, 0] }, () => {
        b.add(turned([[r * 0.6, -d / 2], [r * 0.9, -d / 2], [r, -d * 0.36], [r, d * 0.36], [r * 0.9, d / 2], [r * 0.6, d / 2]], 24), 'rubber', colour);
        b.add(drum(r * 0.62, d * 0.8, 16), 'metal', 0xc7ccd1);
        for (let i = 0; i < 6; i++) b.add(new BoxGeometry(r * 0.55, d * 0.9, r * 0.12), 'metal', 0xe3e6e8, { at: [Math.cos((i * Math.PI) / 3) * r * 0.32, 0, Math.sin((i * Math.PI) / 3) * r * 0.32], turn: [0, (-i * Math.PI) / 3, 0] });
      });
      return;
    }
    case 'window': {
      // In a wall at the top (d thin) or side (w thin): frame, sill and bright panes.
      const wide = Math.max(w, d);
      b.within({ turn: [0, w < d ? Math.PI / 2 : 0, 0] }, () => {
        const t = Math.min(w, d);
        b.add(softBox(wide, h, t * 0.4, 0.01), 'glow', colour, mid);
        for (const x of [-wide / 2, 0, wide / 2]) b.add(softBox(0.06, h, t, 0.01), look, 0xf6f4ee, { at: [x, h / 2, 0] });
        for (const y of [0, h * 0.55, h]) b.add(softBox(wide + 0.06, 0.06, t, 0.01), look, 0xf6f4ee, { at: [0, y, 0] });
      });
      return;
    }
    case 'books': {
      let x = -w / 2;
      for (let i = 0; x < w / 2 - 0.02; i++) {
        const t = Math.min(w / 2 - x, 0.025 + hash(i, 9, seed) * 0.03);
        const tall = h * (0.72 + hash(i, 10, seed) * 0.28);
        const c = [0x3e7cb1, 0xe0a030, 0xb5533c, 0x4f9d69, 0x7b5ea7, 0xe6ddc8][Math.floor(hash(i, 11, seed) * 6)] as number;
        b.add(new BoxGeometry(t * 0.94, tall, d * 0.9), 'plain', c, { at: [x + t / 2, tall / 2, 0] });
        if (fine) b.add(new BoxGeometry(t * 0.96, tall * 0.06, d * 0.91), 'plain', shade(c, 1.7), { at: [x + t / 2, tall * 0.8, 0] });
        x += t;
      }
      return;
    }
    case 'duck': {
      const r = w / 2;
      b.add(hull([{ x: -r, lo: h * 0.3, hi: h * 0.5, half: r * 0.2, p: 2 }, { x: -r * 0.5, lo: 0, hi: h * 0.46, half: r * 0.75, p: 2.3 }, { x: r * 0.2, lo: 0, hi: h * 0.48, half: r * 0.8, p: 2.3 }, { x: r * 0.8, lo: h * 0.1, hi: h * 0.4, half: r * 0.4, p: 2 }], 20), 'gloss', colour);
      b.add(ball(h * 0.25), 'gloss', colour, { at: [r * 0.35, h * 0.7, 0] });
      b.add(ball(h * 0.11, 12, 8), 'gloss', 0xe8772a, { at: [r * 0.35 + h * 0.27, h * 0.66, 0], scale: [1.3, 0.5, 1] });
      for (const s of [-1, 1]) b.add(ball(h * 0.035, 8, 6), 'gloss', 0x1b1c20, { at: [r * 0.35 + h * 0.18, h * 0.76, s * h * 0.14] });
      return;
    }
    case 'trunk':
    case 'hollow':
      trunk(b, w / 2, h, colour, seed, p.shape === 'hollow');
      return;
    case 'pipe': {
      // A pipe one can drive through: open at both ends, lying along x.
      const r = h / 2;
      b.add(turned([[r, -w / 2], [r, w / 2], [r * 0.87, w / 2], [r * 0.87, -w / 2], [r, -w / 2]], fine ? 30 : 16), look, colour, { at: [0, r, 0], turn: [0, 0, Math.PI / 2] });
      return;
    }
    case 'bin': {
      // A dustbin on two wheels: wider at the top, a lid with its grip.
      b.add(hull([{ x: -d / 2, lo: h * 0.06, hi: h * 0.86, half: w * 0.42, p: 6 }, { x: d * 0.42, lo: h * 0.06, hi: h * 0.86, half: w * 0.42, p: 6 }], 14), look === 'plain' ? 'rubber' : look, colour, { turn: [0, Math.PI / 2, 0] });
      b.add(softBox(w, h * 0.1, d * 1.04, 0.02), 'rubber', shade(colour, 0.8), { at: [0, h * 0.9, 0], turn: [0.06, 0, 0] });
      b.add(bar([-w * 0.4, h * 0.88, d * 0.56], [w * 0.4, h * 0.88, d * 0.56], h * 0.022, 6), 'rubber', shade(colour, 0.7));
      for (const s of [-1, 1]) b.add(drum(h * 0.1, w * 0.1, 14, 0.004), 'rubber', 0x1c1d20, { at: [s * w * 0.46, h * 0.1, d * 0.42], turn: [0, 0, Math.PI / 2] });
      return;
    }
    case 'mushroom': {
      const r = w / 2;
      b.add(turned([[r * 0.42, 0], [r * 0.34, h * 0.3], [r * 0.3, h * 0.55]], fine ? 12 : 7), 'plain', 0xf3ead6);
      b.add(turned([[r * 0.3, h * 0.55], [r * 0.92, h * 0.5], [r, h * 0.58], [r * 0.82, h * 0.8], [r * 0.45, h * 0.95], [0, h]], fine ? 18 : 9), 'gloss', colour);
      for (let i = 0; i < (fine ? 6 : 3); i++) b.add(ball(r * 0.13, 6, 4), 'plain', 0xf7f3e8, { at: [Math.cos(i * 1.05) * r * (i % 2 ? 0.72 : 0.42), h * (i % 2 ? 0.84 : 0.945), Math.sin(i * 1.05) * r * (i % 2 ? 0.72 : 0.42)], scale: [1, 0.5, 1] });
      return;
    }
    case 'gear': {
      const r = w / 2;
      b.add(turned([[r * 0.3, 0], [r * 0.84, 0], [r * 0.84, h], [r * 0.7, h], [r * 0.66, h * 0.75], [r * 0.44, h * 0.75], [r * 0.4, h], [r * 0.3, h], [r * 0.3, 0]], 32), 'metal', colour);
      const teeth = Math.round(r * 40);
      for (let i = 0; i < teeth; i++) b.add(softBox(r * 0.2, h, (r * 3) / teeth, 0.004), 'metal', colour, { at: [Math.cos((i / teeth) * Math.PI * 2) * r * 0.9, h / 2, Math.sin((i / teeth) * Math.PI * 2) * r * 0.9], turn: [0, (-i / teeth) * Math.PI * 2, 0] });
      return;
    }
    case 'pylon': {
      const r = w / 2;
      b.add(softBox(w, h * 0.06, d, 0.01), 'plain', shade(colour, 0.8), { at: [0, h * 0.03, 0] });
      const ring = (a: number) => r * 0.72 * (1 - a) + 0.015;
      for (const [a, c, white] of [[0.05, 0.36, false], [0.36, 0.52, true], [0.52, 0.7, false], [0.7, 0.8, true], [0.8, 1, false]] as const) b.add(turned([[ring(a), a * h], [ring(c), c * h]], fine ? 26 : 12), 'plain', white ? 0xf7f5ee : colour);
      b.add(drum(0.017, 0.004, 14, 0.001), 'plain', shade(colour, 0.6), { at: [0, h, 0] });
      return;
    }
    case 'barrel': {
      const r = w / 2;
      const hoop = (y: number) => [[r * 0.95, y - h * 0.03], [r, y - h * 0.012], [r, y + h * 0.012], [r * 0.95, y + h * 0.03]] as const;
      b.add(turned([[0, 0.01], [r * 0.93, 0.01], [r, 0], [r, h * 0.03], ...hoop(h * 0.34), ...hoop(h * 0.67), [r, h * 0.97], [r, h], [r * 0.93, h * 0.985], [0, h * 0.985]], fine ? (w < 0.4 ? 22 : 32) : 12), look === 'plain' ? 'gloss' : look, colour);
      b.add(drum(r * 0.14, 0.02, 12), 'metal', 0xc7ccd1, { at: [r * 0.5, h * 0.99, 0] });
      return;
    }
    case 'bale': {
      const r = h / 2;
      const long = p.axis === 'x' ? w : d;
      b.within({ at: [0, r, 0], turn: lying(p.axis ?? 'x') }, () => {
        const n = fine ? 32 : 12;
        b.add(drum(r, long, n, r * 0.1), 'straw', colour, {}, (x, y, z) => 0.86 + 0.28 * hash(Math.round(x * 30), Math.round(y * 30) + Math.round(z * 30) * 7, seed));
        // Its strings.
        for (const k of [-0.3, 0, 0.3]) b.add(turned(fine ? [[r * 1.002, k * long - 0.006], [r * 1.01, k * long], [r * 1.002, k * long + 0.006]] : [[r * 1.006, k * long - 0.008], [r * 1.006, k * long + 0.008]], n), 'plain', 0x4a7fb5);
        if (fine) for (const s of [-1, 1]) for (const k of [0.75, 0.5, 0.25]) b.add(turned([[r * k, (s * long) / 2 + s * 0.004], [r * k - 0.02, (s * long) / 2 + s * 0.012], [r * k - 0.04, (s * long) / 2 + s * 0.004]], 28), 'straw', shade(colour, 0.8));
      });
      return;
    }
    case 'heap':
      b.add(clump(w / 2, seed, fine ? (w < 0.5 ? 2 : 3) : 1, 0.05), look, colour, { scale: [1, h / (w / 2), d / w] });
      return;
    case 'pile':
      pile(b, w, h, d, seed);
      return;
    case 'teddy':
      teddy(b, w, h, colour);
      return;
    case 'bottle': {
      const r = w / 2;
      const n = fine ? 18 : 10;
      b.add(turned([[0, 0], [r * 0.9, 0], [r, h * 0.05], [r, h * 0.6], [r * 0.45, h * 0.76], [r * 0.4, h * 0.8]], n), 'gloss', colour, { scale: [1, 1, d / w] });
      b.add(drum(r * 0.5, h * 0.2, n, r * 0.06), 'gloss', 0xf4f3ee, { at: [0, h * 0.9, 0] });
      b.add(turned([[r * 1.01, h * 0.18], [r * 1.02, h * 0.2], [r * 1.02, h * 0.48], [r * 1.01, h * 0.5]], n), 'plain', shade(colour, 1.9), { scale: [1, 1, d / w] });
      return;
    }
    case 'roll': {
      // A roll of paper on its end, its cardboard core showing.
      const r = w / 2;
      const n = fine ? 22 : 12;
      b.add(turned([[r * 0.3, 0], [r, 0], [r, h], [r * 0.3, h], [r * 0.3, 0]], n), 'fabric', colour);
      b.add(turned([[r * 0.24, 0], [r * 0.3, 0], [r * 0.3, h * 1.004], [r * 0.24, h * 1.004], [r * 0.24, 0]], n), 'plain', 0xb58a5a);
      return;
    }
    case 'towel': {
      // Folded towels on top of each other.
      const n = Math.max(1, Math.round(h / 0.07));
      const tones = [0xe58f65, 0x7fb7d9, 0xf4f1ea, 0x8a6fb0, 0x7fbf9a];
      for (let i = 0; i < n; i++) b.add(fine ? softBox(w * (1 - i * 0.02), h / n, d * (1 - i * 0.02), (h / n) * 0.4) : new BoxGeometry(w * (1 - i * 0.02), (h / n) * 0.95, d), 'fabric', tones[(seed + i) % tones.length] as number, { at: [0, ((i + 0.5) * h) / n, 0], turn: [0, (hash(i, 19, seed) - 0.5) * 0.12, 0] });
      return;
    }
    case 'pot': {
      // A flower pot; what grows in it depends on its place in the row.
      const r = w / 2;
      const n = fine ? 18 : 10;
      const clay = h * 0.5;
      b.add(turned([[0, 0.002], [r * 0.62, 0], [r * 0.86, clay * 0.78], [r, clay * 0.8], [r, clay], [r * 0.85, clay], [r * 0.82, clay * 0.9], [0, clay * 0.9]], n), 'plaster', colour);
      b.add(clump(r * 0.92, seed, fine ? 2 : 1, 0.2), 'foliage', [0x4f9d4a, 0x6fae4e, 0x3f8a4a][seed % 3] as number, { at: [0, clay + r * 0.6, 0], scale: [1, Math.max(0.4, (h - clay) / (r * 1.9)), 1] });
      if (seed % 2) for (let i = 0; i < 5; i++) b.add(ball(r * 0.2, 8, 6), 'plain', [0xe85a7a, 0xf2c230, 0xf4f1ea][seed % 3] as number, { at: [Math.cos(i * 1.26) * r * 0.55, clay + r * 1.15, Math.sin(i * 1.26) * r * 0.55] });
      return;
    }
    case 'sack': {
      // A filled sack lying on its side, tied at one end.
      b.add(hull([{ x: -w / 2, lo: h * 0.3, hi: h * 0.6, half: d * 0.16, p: 2 }, { x: -w * 0.4, lo: 0, hi: h * 0.9, half: d * 0.42, p: 2.6 }, { x: 0, lo: 0, hi: h, half: d * 0.5, p: 2.6 }, { x: w * 0.34, lo: 0, hi: h * 0.9, half: d * 0.44, p: 2.6 }, { x: w * 0.43, lo: h * 0.25, hi: h * 0.6, half: d * 0.12, p: 2 }, { x: w * 0.5, lo: h * 0.2, hi: h * 0.72, half: d * 0.2, p: 2 }], fine ? 16 : 10), 'fabric', colour);
      return;
    }
    case 'case': {
      // A suitcase standing on its long side: straps, corners, handle.
      const body = h * 0.88;
      b.add(fine ? softBox(w, body, d, Math.min(0.03, d * 0.2)) : new BoxGeometry(w, body, d), 'wood', colour, { at: [0, body / 2, 0] });
      for (const x of [-0.28, 0.28]) b.add(new BoxGeometry(w * 0.07, body * 1.012, d * 1.03), 'plain', shade(colour, 0.45), { at: [x * w, body / 2, 0] });
      for (const x of [-1, 1]) b.add(bar([x * w * 0.1, body, 0], [x * w * 0.08, h * 0.97, 0], h * 0.02, 5), 'plain', 0x2f241c);
      b.add(bar([-w * 0.09, h * 0.97, 0], [w * 0.09, h * 0.97, 0], h * 0.028, 6), 'plain', 0x2f241c);
      return;
    }
    case 'jersey': {
      // A concrete barrier: a wide foot, a narrow top.
      const [f, t] = [d / 2, d * 0.2];
      const ring = [[-f, 0], [-f, h * 0.18], [-t * 1.5, h * 0.42], [-t, h], [t, h], [t * 1.5, h * 0.42], [f, h * 0.18], [f, 0]] as const;
      const pos: number[] = [];
      const x = w / 2;
      for (let i = 0; i + 1 < ring.length; i++) {
        const [[z0, y0], [z1, y1]] = [ring[i], ring[i + 1]] as [readonly [number, number], readonly [number, number]];
        pos.push(-x, y0, z0, x, y0, z0, -x, y1, z1, -x, y1, z1, x, y0, z0, x, y1, z1);
        for (const e of [-x, x]) pos.push(e, 0, 0, e, y0, z0, e, y1, z1, e, 0, 0, e, y1, z1, e, y0, z0);
      }
      b.tris(pos, 'concrete', colour);
      return;
    }
    case 'crawler': {
      // A chain round two big wheels: its plates, and the rollers inside.
      const r = h / 2;
      const long = w - h;
      const around = 2 * long + Math.PI * h;
      const n = Math.round(around / 0.32);
      for (let i = 0; i < n; i++) {
        const s = (i / n) * around;
        const [x, y, turn] =
          s < long ? [s - long / 2, h, 0] : s < long + Math.PI * r ? [long / 2 + Math.sin((s - long) / r) * r, r + Math.cos((s - long) / r) * r, -(s - long) / r] : s < 2 * long + Math.PI * r ? [long / 2 - (s - long - Math.PI * r), 0, 0] : [-long / 2 - Math.sin((s - 2 * long - Math.PI * r) / r) * r, r - Math.cos((s - 2 * long - Math.PI * r) / r) * r, -(s - 2 * long - Math.PI * r) / r];
        b.add(softBox(0.27, 0.12, d, 0.02), 'metal', i % 2 ? colour : shade(colour, 1.35), { at: [x, y, 0], turn: [0, 0, turn] });
      }
      for (const x of [-long / 2, long / 2]) b.add(drum(r * 0.82, d * 0.8, 28), 'plain', 0x565c64, { at: [x, r, 0], turn: [Math.PI / 2, 0, 0] });
      for (let i = 1; i < 6; i++) b.add(drum(r * 0.34, d * 0.84, 18), 'plain', 0x767d85, { at: [-long / 2 + (long * i) / 6, r * 0.42, 0], turn: [Math.PI / 2, 0, 0] });
      return;
    }
    case 'bucket': {
      // A digger's bucket lying on the ground, its mouth towards +x: a round back that leans outwards, side plates, teeth.
      const r = d / 2;
      const back = w - r;
      const out = 0.24;
      const pos: number[] = [];
      const rim: number[] = [];
      const wall = (px: number, pz: number, nx: number, nz: number, high: number) => ({ low: [px, 0, pz] as const, top: [px + nx * 0.35 * high, high, pz + nz * 0.35 * high] as const, lowOut: [px + nx * out, 0, pz + nz * out] as const, topOut: [px + nx * (0.35 * high + out), high, pz + nz * (0.35 * high + out)] as const });
      const n = 26;
      const posts = [wall(back * 0.9, r, 0, 1, h * 0.34), ...Array.from({ length: n + 1 }, (_, i) => {
        const a = Math.PI / 2 + (Math.PI * i) / n;
        return wall(Math.cos(a) * r, Math.sin(a) * r, Math.cos(a), Math.sin(a), h * (0.62 + 0.38 * Math.sin((Math.PI * i) / n)));
      }), wall(back * 0.9, -r, 0, -1, h * 0.34)];
      for (let i = 0; i + 1 < posts.length; i++) {
        const [p, q] = [posts[i], posts[i + 1]] as [(typeof posts)[number], (typeof posts)[number]];
        for (const [e, f, g, k] of [[p.low, q.low, p.top, q.top], [p.lowOut, q.lowOut, p.topOut, q.topOut]] as const) pos.push(...e, ...f, ...g, ...g, ...f, ...k, ...e, ...g, ...f, ...g, ...k, ...f);
        rim.push(...p.top, ...q.top, ...p.topOut, ...p.topOut, ...q.top, ...q.topOut);
      }
      b.tris(pos, 'gloss', colour);
      b.tris(rim, 'metal', shade(colour, 0.55));
      // Ribs round the back, eyes for the arm, the lip and its teeth.
      for (let i = 3; i < n; i += 5) {
        const a = Math.PI / 2 + (Math.PI * i) / n;
        b.add(bar([Math.cos(a) * (r + out), 0.12, Math.sin(a) * (r + out)], [Math.cos(a) * (r + out + 0.3 * h), h * 0.9, Math.sin(a) * (r + out + 0.3 * h)], 0.09, 8), 'metal', shade(colour, 0.6));
      }
      for (const z of [-0.42, 0.42]) b.add(softBox(1.5, 1.3, 0.16, 0.03), 'gloss', shade(colour, 0.85), { at: [-r - 0.3, h * 0.92, z], turn: [0, 0, -0.35] });
      b.add(softBox(0.5, 0.03, d + 0.3, 0.01), 'metal', 0x8d949b, { at: [back * 0.9, 0.006, 0] });
      for (let i = 0; i < 9; i++) b.add(new BoxGeometry(0.62, 0.05, 0.3), 'metal', 0x4a4f56, { at: [back * 0.9 + 0.5, 0.014, ((i + 0.5) / 9 - 0.5) * d] });
      return;
    }
    case 'toilet': {
      // A toilet looking along +x: foot, bowl, seat, lid leaning on the cistern.
      const n = 28;
      const half = d / 2;
      b.add(hull([{ x: -w * 0.18, lo: 0, hi: h * 0.46, half: half * 0.45 }, { x: w * 0.1, lo: 0, hi: h * 0.46, half: half * 0.62 }, { x: w * 0.24, lo: 0, hi: h * 0.46, half: half * 0.4, p: 2.2 }], 20), 'gloss', colour);
      b.within({ at: [w * 0.14, 0, 0], scale: [1.28, 1, 1] }, () => {
        b.add(turned([[half * 0.5, h * 0.2], [half * 0.86, h * 0.34], [half * 0.95, h * 0.46], [half * 0.6, h * 0.46], [half * 0.45, h * 0.3], [0, h * 0.26]], n), 'gloss', colour);
        b.add(turned([[half * 0.55, h * 0.465], [half * 0.98, h * 0.465], [half, h * 0.485], [half * 0.98, h * 0.505], [half * 0.55, h * 0.505], [half * 0.55, h * 0.465]], n), 'gloss', shade(colour, 0.94));
        b.add(drum(half * 0.5, 0.01, n), 'water', 0x8ec9de, { at: [0, h * 0.32, 0] });
      });
      b.add(softBox(w * 0.2, h * 0.46, d, 0.05), 'gloss', colour, { at: [-w * 0.4, h * 0.72, 0] });
      b.add(softBox(w * 0.23, h * 0.05, d * 1.05, 0.03), 'gloss', shade(colour, 0.97), { at: [-w * 0.4, h * 0.975, 0] });
      b.add(softBox(w * 0.08, h * 0.02, d * 0.2, 0.01), 'metal', 0xc7ccd1, { at: [-w * 0.4, h, 0] });
      b.within({ at: [-w * 0.22, h * 0.52, 0], turn: [0, 0, 1.72] }, () => b.add(drum(half * 0.95, 0.06, n), 'gloss', shade(colour, 0.98), { at: [half, 0, 0], scale: [1.1, 1, 1] }));
      return;
    }
    case 'basin': {
      // A wash basin on its column, the tap at −x.
      b.add(turned([[d * 0.24, 0], [d * 0.2, h * 0.06], [d * 0.13, h * 0.3], [d * 0.15, h * 0.72], [d * 0.24, h * 0.82]], 24), 'gloss', colour);
      b.within({ scale: [w / d, 1, 1] }, () => b.add(turned([[0, h * 0.78], [d * 0.3, h * 0.8], [d * 0.47, h * 0.9], [d * 0.5, h], [d * 0.42, h], [d * 0.36, h * 0.92], [0, h * 0.87]], 32), 'gloss', colour));
      b.add(drum(d * 0.035, h * 0.24, 14), 'metal', 0xd5dadd, { at: [-w * 0.42, h * 1.1, 0] });
      b.add(bar([-w * 0.42, h * 1.2, 0], [-w * 0.12, h * 1.16, 0], d * 0.03, 12), 'metal', 0xd5dadd);
      for (const s of [-1, 1]) b.add(drum(d * 0.05, h * 0.06, 14), 'gloss', s < 0 ? 0xd9534f : 0x3f7fc0, { at: [-w * 0.42, h * 1.03, s * d * 0.16] });
      return;
    }
    case 'pumpkin': {
      const r = w / 2;
      const ribs = fine ? 9 : 6;
      for (let i = 0; i < ribs; i++) {
        const a = (i / ribs) * Math.PI * 2;
        b.add(ball(r * (fine ? 0.46 : 0.58), fine ? 12 : 6, fine ? 10 : 4), 'gloss', shade(colour, 0.9 + (i % 2) * 0.16), { at: [Math.cos(a) * r * 0.52, h * 0.44, Math.sin(a) * r * 0.52], scale: [1, (h * 0.88) / (r * 0.92), 1] });
      }
      b.add(bar([0, h * 0.75, 0], [r * 0.12, h, r * 0.05], r * 0.09, 6), 'plain', 0x5f7a35);
      return;
    }
    case 'carton': {
      // A cardboard box, taped shut, its flaps a little open.
      b.add(new BoxGeometry(w, h * 0.97, d), 'plain', colour, { at: [0, h * 0.485, 0] }, (_x, y) => 0.9 + 0.1 * Math.min(1, y));
      b.add(new BoxGeometry(w * 1.004, 0.004, d * 0.16), 'gloss', shade(colour, 1.5), { at: [0, h * 0.972, 0] });
      for (const s of [-1, 1]) {
        b.add(new BoxGeometry(0.003, h * 0.3, d * 0.16), 'gloss', shade(colour, 1.5), { at: [s * w * 0.501, h * 0.82, 0] });
        b.add(new BoxGeometry(w * 0.98, 0.006, d * 0.47), 'plain', shade(colour, 1.12), { at: [0, h * 0.985, s * d * 0.262], turn: [s * -0.05 * (1 + hash(1, 18, seed)), 0, 0] });
        b.add(new BoxGeometry(w * 0.34, h * 0.28, 0.003), 'plain', [0x3e7cb1, 0xc94f4f, 0x4f9d69][seed % 3] as number, { at: [w * 0.12, h * 0.42, s * d * 0.501] });
      }
      return;
    }
    case 'pencil': {
      // Standing on its blunt end, or lying along x.
      const r = (p.axis ? h : w) / 2;
      const long = p.axis ? w : h;
      b.within(p.axis ? { at: [-long / 2, r, 0], turn: [0, 0, -Math.PI / 2] } : {}, () => {
        b.add(new CylinderGeometry(r, r, long * 0.82, 6), 'gloss', colour, { at: [0, long * 0.45, 0] });
        b.add(drum(r * 0.98, long * 0.05, 12), 'plain', 0xd98a94, { at: [0, long * 0.02, 0] });
        b.add(spike(r * 0.95, long * 0.14, 12), 'plain', 0xe3bd86, { at: [0, long * 0.93, 0] });
        b.add(spike(r * 0.34, long * 0.05, 8), 'plain', colour, { at: [0, long * 0.98, 0] });
      });
      return;
    }
    case 'brick': {
      // A building brick with round studs.
      const s = 0.055;
      b.add(fine ? softBox(w, h, d, 0.006) : new BoxGeometry(w, h, d), 'gloss', colour, mid);
      const nx = Math.max(1, Math.round(w / 0.08));
      const nz = Math.max(1, Math.round(d / 0.08));
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) b.add(fine && w * d > 0.06 ? drum(s / 2, 0.018, 14, 0.003) : new CylinderGeometry(s / 2, s / 2, 0.018, fine ? 10 : 6), 'gloss', colour, { at: [((i + 0.5) / nx - 0.5) * w, h + 0.008, ((j + 0.5) / nz - 0.5) * d] });
    }
  }
}

export function addProps(b: Batch, props: readonly Prop[], first = 0, fine = true): void {
  props.forEach((p, i) => b.within({ at: [p.x, p.z ?? 0, -p.y], turn: [0, p.rot ?? 0, p.pitch ?? 0] }, () => put(b, p, (first + i) * 13 + 7, fine)));
}

/** How far beside the road a point lies, m (negative on it). */
function apartFrom(track: CompiledTrack, x: number, y: number): number {
  const i = nearestSample(track, x, y);
  const c = track.centre[i] as readonly [number, number];
  return Math.hypot(c[0] - x, c[1] - y) - (track.half[i] as number);
}

/** Strewn things, beside the road only (leaves also on it): the same places every time. */
export function addScatter(all: Batch, env: Environment, track: CompiledTrack, share: number, square?: (x: number, y: number) => Batch): void {
  const { w, d } = env.area;
  const margin = env.area.h > 0 ? 0 : 2.5;
  env.scatter?.forEach((s, k) => {
    const n = Math.round(s.count * share);
    for (let i = 0, tries = 0; i < n && tries < n * 6; tries++) {
      let x = -margin + hash(tries, 20 + k, 3) * (w + 2 * margin);
      let y = -margin + hash(tries, 40 + k, 5) * (d + 2 * margin);
      if (track.ground) {
        // On wide land along the road, thinner further out: nobody sees single blades elsewhere.
        const s = Math.floor(hash(tries, 20 + k, 3) * track.centre.length);
        const [c, t] = [track.centre[s] as readonly [number, number], track.tangent[s] as readonly [number, number]];
        const off = (hash(tries, 40 + k, 5) * 2 - 1) * 7;
        const out = (track.half[s] as number) * Math.sign(off) + off * Math.abs(off) / 7;
        [x, y] = [c[0] - t[1] * out, c[1] + t[0] * out];
        if (x < 0 || y < 0 || x > w || y > d || waterDepth(track.ground, x, y) > 0) continue;
      }
      const b = square?.(x, y) ?? all;
      const near = nearestSample(track, x, y);
      const c = track.centre[near] as readonly [number, number];
      if (Math.hypot(c[0] - x, c[1] - y) < (track.half[near] as number) + 0.1) continue;
      if (track.ways.some((o) => apartFrom(o.track, x, y) < 0.1)) continue;
      if (env.props.some((p) => p.h > 0.05 && Math.abs(p.x - x) < p.w / 2 && Math.abs(p.y - y) < p.d / 2)) continue;
      i++;
      const turn = hash(tries, 60 + k, 7) * Math.PI * 2;
      const size = 0.7 + hash(tries, 80 + k, 9) * 0.6;
      const tone = shade(s.colour, 0.75 + hash(tries, 90 + k, 11) * 0.5);
      b.within({ at: [x, track.ground ? groundZ(track.ground, x, y) : 0, -y], turn: [0, turn, 0], scale: size }, () => {
        if (s.kind === 'grass') for (let j = 0; j < 4; j++) b.add(blade(0.05, 0.016, 0.12, 0.03), 'plain', tone, { turn: [0, j * 1.57, 0] });
        else if (s.kind === 'stone') b.add(clump(0.035, tries, 1, 0.25), 'concrete', tone, { at: [0, 0.008, 0], scale: [1.2, 0.7, 1] });
        else if (s.kind === 'leaf') b.add(blade(0.09, 0.055, 0.02, 0.012), 'plain', tone, { at: [0, 0.006, 0] });
        else if (s.kind === 'straw') b.add(bar([-0.05, 0.006, 0], [0.05, 0.01, 0.01], 0.003, 4), 'plain', tone);
        else {
          b.add(bar([0, 0, 0], [0, 0.07, 0], 0.003, 4), 'plain', 0x4d8a3a);
          for (let j = 0; j < 6; j++) b.add(ball(0.012, 6, 4), 'plain', tone, { at: [Math.cos(j * 1.05) * 0.014, 0.072, Math.sin(j * 1.05) * 0.014], scale: [1, 0.4, 1] });
          b.add(ball(0.009, 6, 5), 'plain', 0xf2c230, { at: [0, 0.075, 0] });
        }
      });
    }
  });
}

/** The world around an open-air area: far enough to be scenery, near enough to close the horizon. */
export function addBackdrop(b: Batch, env: Environment, share: number, fine = true): void {
  if (!env.backdrop) return;
  const cx = env.area.w / 2;
  const cy = env.area.d / 2;
  const R = Math.max(env.area.w, env.area.d) / 2;
  const ring = (n: number, r: number, spread: number, make: (i: number) => void) => {
    const m = Math.round(n * share);
    for (let i = 0; i < m; i++) {
      const a = ((i + hash(i, 30, 1) * 0.6) / m) * Math.PI * 2;
      const rr = r + hash(i, 31, 1) * spread;
      b.within({ at: [cx + Math.cos(a) * rr, 0, -(cy + Math.sin(a) * rr)], turn: [0, a + Math.PI / 2, 0] }, () => make(i));
    }
  };
  const wood = (n: number, r: number, spread: number, colour: number) => ring(n, r, spread, (i) => tree(b, 1.8 + hash(i, 32, 1) * 1.4, 2.6 + hash(i, 33, 1) * 1.8, shade(colour, 0.8 + hash(i, 34, 1) * 0.4), i, fine));
  if (env.backdrop === 'trees') {
    ring(26, R * 1.75, 0.4, (i) => bush(b, 2.6, 0.9, 1.1, shade(0x4d8240, 0.85 + (i % 3) * 0.1), i, fine ? 2 : 1));
    wood(20, R * 2.3, 3, 0x4f8a3f);
  } else if (env.backdrop === 'fields') {
    ring(22, R * 2.1, 3, (i) => b.within({ at: [0, 0.45, 0], turn: lying('x') }, () => void b.add(drum(0.45, 0.9, 24, 0.05), 'straw', i % 2 ? 0xe0c566 : 0xd8bb58)));
    wood(26, R * 3.2, 5, 0x587f38);
  } else {
    // House fronts or halls in a ring, windows and roofs.
    const site = env.backdrop === 'site';
    ring(site ? 11 : 15, R * 2.35, 1.2, (i) => {
      const w = 3.4 + hash(i, 35, 1) * 1.4;
      const h = 2.6 + hash(i, 36, 1) * 1.8;
      const wall = [0xd9b48f, 0xc98f6b, 0xdcd3bd, 0xb9c4c0, 0xb5654a][i % 5] as number;
      b.add(softBox(w, h, 2.4, 0.02), site ? 'concrete' : i % 5 === 4 ? 'brick' : 'plaster', site ? 0xb9b4a8 : wall, { at: [0, h / 2, 0] });
      if (!site) b.add(hull([{ x: -w * 0.53, lo: 0, hi: 1.1, half: 1.45, p: 1.2 }, { x: w * 0.53, lo: 0, hi: 1.1, half: 1.45, p: 1.2 }], 8), 'brick', 0x9a4a35, { at: [0, h - 0.5, 0] });
      for (let u = 0; u < 3; u++) for (let v = 0; v < Math.floor(h / 1.3); v++) for (const s of [-1, 1]) {
        b.add(softBox(0.62, 0.8, 0.05, 0.01), 'glass', site ? 0x3c4a55 : 0x4c6a80, { at: [(u - 1) * w * 0.3, 0.9 + v * 1.3, s * 1.2] });
        b.add(softBox(0.74, 0.08, 0.1, 0.01), 'plain', 0xf2efe8, { at: [(u - 1) * w * 0.3, 0.47 + v * 1.3, s * 1.22] });
      }
    });
    wood(site ? 6 : 12, R * 1.95, 0.6, site ? 0x6f8a4a : 0xa8792f);
  }
}
