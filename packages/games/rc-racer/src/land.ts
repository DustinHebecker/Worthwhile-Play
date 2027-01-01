/**
 * The lie of the land (pure): rolling ground, hills, hollows, ditches and level places as data, and the height field that comes of it
 * once the road is laid in. Everybody drives on this one surface, on the road and beside it, and it is what is drawn.
 * Plain arithmetic only, so that it is the same on every engine.
 */
import type { Vec2 } from './track';

export interface LandDef {
  /** Rolling ground: waves about `size` m long, up to `high` m up and down. */
  readonly roll?: readonly { readonly size: number; readonly high: number; readonly seed: number }[];
  /** Hills (hollows, if negative). */
  readonly hills?: readonly Hill[];
  /** Dykes and ditches along a line of points: half width, height (negative: a ditch). */
  readonly banks?: readonly { readonly line: readonly Vec2[]; readonly half: number; readonly high: number }[];
  /** Level places for houses and yards: rectangle, its height, and how far it eases out. */
  readonly flats?: readonly { readonly rect: readonly [number, number, number, number]; readonly z: number; readonly soft: number }[];
  /** Brooks: a bed along a line of points, its floor at `z`, half as wide as `half`, its banks `soft` metres wide, water up to `water`. */
  readonly brooks?: readonly { readonly line: readonly Vec2[]; readonly half: number; readonly z: number; readonly soft: number; readonly water: number }[];
  /** Standing water: wherever the ground in the rectangle lies lower than `z`. */
  readonly waters?: readonly { readonly rect: readonly [number, number, number, number]; readonly z: number }[];
  /** Driven-on ground beside the road that differs from the rest: rounded patches, or rectangles. The first that holds a point counts. */
  readonly patches?: readonly { readonly at: Vec2; readonly rx: number; readonly ry: number; readonly surface: string; readonly square?: boolean }[];
}

/** What the ground beside the road is made of at a point, where that is not as everywhere. */
export function patchAt(def: LandDef, x: number, y: number): string | undefined {
  return def.patches?.find((p) => {
    const [u, v] = [Math.abs(x - p.at[0]) / p.rx, Math.abs(y - p.at[1]) / p.ry];
    return p.square ? Math.max(u, v) < 1 : u * u + v * v < 1;
  })?.surface;
}

export interface Hill {
  readonly at: Vec2;
  readonly rx: number;
  readonly ry: number;
  readonly high: number;
  /** Direction of its long axis, not necessarily a unit vector (default along x). */
  readonly along?: Vec2;
  /** Flat on top: this share of its reach (0 … 0.9). */
  readonly top?: number;
}

/** A whole number from two others, the same everywhere: 0 … 1. */
function dice(i: number, j: number, seed: number): number {
  let n = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(seed, 1274126177)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

const ease = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);

/** Smooth waves, −1 … 1, about one unit from crest to trough. */
export function waves(x: number, y: number, seed: number): number {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [ease(x - i), ease(y - j)];
  const a = dice(i, j, seed);
  const b = dice(i + 1, j, seed);
  const c = dice(i, j + 1, seed);
  const d = dice(i + 1, j + 1, seed);
  return 2 * (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) - 1;
}

/** 1 in the middle, 0 from `1` on, without an edge. */
const mound = (d2: number): number => (d2 >= 1 ? 0 : (1 - d2) ** 3);

/** Distance from a point to a line of points; `Infinity` beyond `reach`, where nobody needs to know it. */
function offLine(line: readonly Vec2[], x: number, y: number, reach: number): number {
  let best = reach * reach;
  let near = false;
  for (let k = 0; k + 1 < line.length; k++) {
    const a = line[k] as Vec2;
    const b = line[k + 1] as Vec2;
    if ((x < a[0] - reach && x < b[0] - reach) || (x > a[0] + reach && x > b[0] + reach) || (y < a[1] - reach && y < b[1] - reach) || (y > a[1] + reach && y > b[1] + reach)) continue;
    const ex = b[0] - a[0];
    const ey = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey || 1)));
    const d = (x - a[0] - ex * t) ** 2 + (y - a[1] - ey * t) ** 2;
    if (d <= best) [best, near] = [d, true];
  }
  return near ? Math.sqrt(best) : Infinity;
}

/** Height of the untouched land at (x, y), m. */
export function landAt(def: LandDef, x: number, y: number): number {
  let z = 0;
  for (const r of def.roll ?? []) z += r.high * waves(x / r.size, y / r.size, r.seed);
  for (const h of def.hills ?? []) {
    // Out of its reach whichever way it lies.
    if (Math.abs(x - h.at[0]) >= Math.max(h.rx, h.ry) || Math.abs(y - h.at[1]) >= Math.max(h.rx, h.ry)) continue;
    const [ax, ay] = h.along ?? [1, 0];
    const long = Math.sqrt(ax * ax + ay * ay);
    const [dx, dy] = [x - h.at[0], y - h.at[1]];
    const u = (dx * ax + dy * ay) / long / h.rx;
    const v = (-dx * ay + dy * ax) / long / h.ry;
    let d = Math.sqrt(u * u + v * v);
    const top = h.top ?? 0;
    d = Math.max(0, (d - top) / (1 - top));
    z += h.high * mound(d * d);
  }
  for (const b of def.banks ?? []) {
    const d = offLine(b.line, x, y, b.half) / b.half;
    z += b.high * mound(d * d);
  }
  for (const f of def.flats ?? []) {
    const [x0, y0, x1, y1] = f.rect;
    const d = Math.sqrt(Math.max(x0 - x, 0, x - x1) ** 2 + Math.max(y0 - y, 0, y - y1) ** 2);
    if (d < f.soft) z += (f.z - z) * ease(1 - d / f.soft);
  }
  for (const b of def.brooks ?? []) {
    const d = offLine(b.line, x, y, b.half + b.soft) - b.half;
    // It only ever cuts in: through a hollow it runs as it is.
    if (d < b.soft && z > b.z) z += (b.z - z) * ease(1 - Math.max(0, d) / b.soft);
  }
  return z;
}

/** The ground of a place as a grid of heights. */
export interface Ground {
  readonly x0: number;
  readonly y0: number;
  readonly nx: number;
  readonly ny: number;
  readonly cell: number;
  readonly z: Float32Array;
  readonly def: LandDef;
}

/** Width of a cell of the ground, m. */
export const CELL = 0.2;
/** The ground reaches this far beyond the place, m. */
export const MARGIN = 9;

/** The untouched land as a grid over the rectangle [0, w] × [0, d] and a margin around it, in which it runs out into a plain. */
export function plainGround(def: LandDef, w: number, d: number): Ground {
  const nx = Math.ceil((w + 2 * MARGIN) / CELL) + 3;
  const ny = Math.ceil((d + 2 * MARGIN) / CELL) + 3;
  const z = new Float32Array(nx * ny);
  // The land itself is so soft that every other point will do; the ones in between lie in the middle of their neighbours.
  for (let j = 0; j < ny; j += 2) for (let i = 0; i < nx; i += 2) {
    const x = i * CELL - MARGIN;
    const y = j * CELL - MARGIN;
    const out = Math.max(-x, x - w, -y, y - d, 0) / (MARGIN - 1);
    z[j * nx + i] = out >= 1 ? 0 : landAt(def, x, y) * (1 - ease(out));
  }
  for (let j = 0; j < ny; j += 2) for (let i = 1; i < nx; i += 2) z[j * nx + i] = ((z[j * nx + i - 1] as number) + (z[j * nx + Math.min(nx - 1, i + 1)] as number)) / 2;
  for (let j = 1; j < ny; j += 2) for (let i = 0; i < nx; i++) z[j * nx + i] = ((z[(j - 1) * nx + i] as number) + (z[Math.min(ny - 1, j + 1) * nx + i] as number)) / 2;
  return { x0: -MARGIN, y0: -MARGIN, nx, ny, cell: CELL, z, def };
}

/** Height and steepness (towards +x and +y, m per m) of the ground at a point: a smooth surface over the grid, without edges between the cells. */
export function groundAt(g: Ground, x: number, y: number): { readonly z: number; readonly gx: number; readonly gy: number } {
  const u = Math.max(1, Math.min(g.nx - 2, (x - g.x0) / g.cell));
  const v = Math.max(1, Math.min(g.ny - 2, (y - g.y0) / g.cell));
  const i = Math.min(g.nx - 2, Math.round(u));
  const j = Math.min(g.ny - 2, Math.round(v));
  const [f, h] = [u - i, v - j];
  const wx = [0.5 * (0.5 - f) ** 2, 0.75 - f * f, 0.5 * (0.5 + f) ** 2] as const;
  const wy = [0.5 * (0.5 - h) ** 2, 0.75 - h * h, 0.5 * (0.5 + h) ** 2] as const;
  const sx = [f - 0.5, -2 * f, f + 0.5] as const;
  const sy = [h - 0.5, -2 * h, h + 0.5] as const;
  let [z, gx, gy] = [0, 0, 0];
  for (let b = 0; b < 3; b++) {
    const at = (j + b - 1) * g.nx + i - 1;
    const [p, q, r] = [g.z[at] as number, g.z[at + 1] as number, g.z[at + 2] as number];
    const row = p * wx[0] + q * wx[1] + r * wx[2];
    z += row * (wy[b] as number);
    gx += (p * sx[0] + q * sx[1] + r * sx[2]) * (wy[b] as number);
    gy += row * (sy[b] as number);
  }
  return { z, gx: gx / g.cell, gy: gy / g.cell };
}
/** Only the height. */
export const groundZ = (g: Ground, x: number, y: number): number => groundAt(g, x, y).z;

/** One line of road to be laid into the ground. */
export interface Bed {
  readonly centre: readonly Vec2[];
  readonly tangent: readonly Vec2[];
  readonly half: readonly number[];
  /** Height of its middle and how it leans (rise to the left, m per m), per sample. */
  readonly height: readonly number[];
  readonly lean: readonly number[];
  /** Samples that lie in the ground (bridges and wild stretches do not). */
  readonly laid: (i: number) => boolean;
  /** How far the slope beside the road reaches until the land is as it was, m. */
  readonly soft: number;
}

/** The road's surface reaches so far beyond its edge before the slope beside it begins, m. */
const SHOULDER = 0.15;

/** Lays roads into the ground: level across (or leaning as they should), with a slope on both sides to the land around. */
export function layRoads(g: Ground, beds: readonly Bed[]): void {
  const n = g.nx * g.ny;
  const near = new Float32Array(n).fill(1e9);
  const sum = new Float32Array(n);
  const weight = new Float32Array(n);
  for (const bed of beds) {
    const own = new Float32Array(n).fill(1e9);
    const to = new Float32Array(n);
    const m = bed.centre.length;
    for (let s = 0; s < m; s++) {
      if (!bed.laid(s)) continue;
      const [c, t, half] = [bed.centre[s] as Vec2, bed.tangent[s] as Vec2, bed.half[s] as number];
      const reach = half + bed.soft + SHOULDER;
      const [i0, i1] = [Math.max(0, Math.floor((c[0] - reach - g.x0) / g.cell)), Math.min(g.nx - 1, Math.ceil((c[0] + reach - g.x0) / g.cell))];
      const [j0, j1] = [Math.max(0, Math.floor((c[1] - reach - g.y0) / g.cell)), Math.min(g.ny - 1, Math.ceil((c[1] + reach - g.y0) / g.cell))];
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const [dx, dy] = [g.x0 + i * g.cell - c[0], g.y0 + j * g.cell - c[1]];
          const ahead = dx * t[0] + dy * t[1];
          // On the outside of a bend the cross-sections spread out.
          if (Math.abs(ahead) > 0.16) continue;
          const off = -dx * t[1] + dy * t[0];
          const e = Math.abs(off) - half - SHOULDER + Math.abs(ahead) * 0.2;
          const k = j * g.nx + i;
          if (e >= (own[k] as number) || e > bed.soft) continue;
          own[k] = e;
          to[k] = (bed.height[s] as number) + (bed.lean[s] as number) * Math.max(-half - SHOULDER, Math.min(half + SHOULDER, off));
        }
    }
    for (let k = 0; k < n; k++) {
      const e = own[k] as number;
      if (e > bed.soft) continue;
      const w = Math.max(0, 1 - Math.max(0, e) / bed.soft);
      // Where two roads meet, each counts the more the further in one is.
      const a = w ** 3 * (1 + Math.max(0, -e) * 4);
      sum[k] = (sum[k] as number) + a * (to[k] as number);
      weight[k] = (weight[k] as number) + a;
      near[k] = Math.min(near[k] as number, Math.max(0, e) / bed.soft);
    }
  }
  for (let k = 0; k < n; k++) {
    const e = near[k] as number;
    if (e >= 1 || (weight[k] as number) <= 0) continue;
    const target = (sum[k] as number) / (weight[k] as number);
    g.z[k] = (g.z[k] as number) + (target - (g.z[k] as number)) * ease(1 - e);
  }
}

/** A dent (negative) or a bump in the ground, round or oblong. */
export interface Dent {
  readonly x: number;
  readonly y: number;
  readonly r: number;
  readonly high: number;
}
/** Presses dents and bumps into the ground: flat in the middle, with a soft rim. */
export function press(g: Ground, dents: readonly Dent[]): void {
  for (const d of dents) {
    const [i0, i1] = [Math.max(0, Math.floor((d.x - d.r - g.x0) / g.cell)), Math.min(g.nx - 1, Math.ceil((d.x + d.r - g.x0) / g.cell))];
    const [j0, j1] = [Math.max(0, Math.floor((d.y - d.r - g.y0) / g.cell)), Math.min(g.ny - 1, Math.ceil((d.y + d.r - g.y0) / g.cell))];
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const e = ((g.x0 + i * g.cell - d.x) ** 2 + (g.y0 + j * g.cell - d.y) ** 2) / (d.r * d.r);
        const k = j * g.nx + i;
        if (e < 1) g.z[k] = (g.z[k] as number) + d.high * (1 - e) ** 2;
      }
  }
}

/** Depth of standing water at a point, m (0: dry). */
export function waterDepth(g: Ground, x: number, y: number, z = groundZ(g, x, y)): number {
  let deep = 0;
  for (const w of g.def.waters ?? []) if (x >= w.rect[0] && x <= w.rect[2] && y >= w.rect[1] && y <= w.rect[3]) deep = Math.max(deep, w.z - z);
  for (const b of g.def.brooks ?? []) if (b.water > z && offLine(b.line, x, y, b.half + b.soft) < b.half + b.soft) deep = Math.max(deep, b.water - z);
  return deep;
}

/** Things stand on the ground where they are: their `z` counts from there. */
export const grounded = <T extends { readonly x: number; readonly y: number; readonly z?: number }>(ground: Ground | undefined, things: readonly T[]): readonly T[] =>
  ground ? things.map((p) => ({ ...p, z: (p.z ?? 0) + groundZ(ground, p.x, p.y) })) : things;
