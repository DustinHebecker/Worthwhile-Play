/** Big things of the rooms, each built around its own foot: +x is its length. */
import type { Batch } from '@wp/scene3d/batch';
import type { Look } from '@wp/scene3d/textures';

type Point = readonly [number, number, number];

/** Shares of a bathtub's half length, half width and height, from its underside up the outside, over the rim and down the inside. */
const TUB = [[0.62, 0.55, 0], [0.76, 0.76, 0.05], [0.86, 0.87, 0.26], [0.93, 0.94, 0.62], [0.965, 0.965, 0.92], [0.995, 0.995, 0.935], [1, 1, 0.965], [0.985, 0.98, 1], [0.955, 0.91, 0.995], [0.95, 0.9, 0.96], [0.8, 0.84, 0.55], [0.69, 0.74, 0.2], [0.655, 0.66, 0.125]] as const;
/** Where a tub's inner slope begins at its rim and where it reaches the floor (shares of the half length), and how high that floor is. */
export const TUB_INSIDE = { rim: 0.95, foot: 0.655, floor: 0.125 } as const;

/** A bathtub that slopes at both ends, without its feet. */
export function tub(b: Batch, w: number, h: number, d: number, colour: number, look: Look, fine: boolean): void {
  const n = fine ? 48 : 24;
  const at = ([x, y, z]: readonly [number, number, number], i: number): Point => {
    const a = (2 * Math.PI * i) / n;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    return [(Math.sign(c) * Math.abs(c) ** 0.55 * x * w) / 2, z * h, (Math.sign(s) * Math.abs(s) ** 0.55 * y * d) / 2];
  };
  const pos: number[] = [];
  const quad = (p: Point, q: Point, u: Point, v: Point) => pos.push(...p, ...u, ...q, ...q, ...u, ...v);
  for (let k = 0; k + 1 < TUB.length; k++) for (let i = 0; i < n; i++) quad(at(TUB[k] as Point, i), at(TUB[k] as Point, i + 1), at(TUB[k + 1] as Point, i), at(TUB[k + 1] as Point, i + 1));
  // Its floor, and its underside.
  const [low, top] = [TUB[0], TUB[TUB.length - 1] as Point];
  for (let i = 0; i < n; i++) pos.push(0, top[2] * h, 0, ...at(top, i + 1), ...at(top, i), 0, 0, 0, ...at(low, i), ...at(low, i + 1));
  b.tris(pos, look, colour);
}

/** A cloth that hangs in folds along x, `h` high, its hem a little wavy; seen from both sides. */
export function curtain(b: Batch, w: number, h: number, d: number, colour: number, look: Look, fine: boolean): void {
  const n = Math.max(4, Math.round(w * (fine ? 7 : 4)));
  const fold = (i: number, up: number): Point => {
    const x = (i / n - 0.5) * w;
    return [x, up ? h : Math.abs(Math.sin(i * 1.7)) * 0.05, Math.sin(x * 6.3) * d * (up ? 0.3 : 0.5)];
  };
  const pos: number[] = [];
  for (let i = 0; i < n; i++) {
    const [p, q, u, v] = [fold(i, 0), fold(i + 1, 0), fold(i, 1), fold(i + 1, 1)];
    pos.push(...p, ...q, ...u, ...q, ...v, ...u, ...p, ...u, ...q, ...q, ...u, ...v);
  }
  b.tris(pos, look, colour, (x) => 0.86 + 0.2 * Math.cos(x * 6.3));
}
