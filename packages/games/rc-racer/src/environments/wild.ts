/** Helpers for wide places: woods and other things strewn over the land by rule, clear of the roads, and what of it a car runs into. */
import { widthsOf, type TrackDef, type Vec2 } from '../track';
import type { Prop } from './types';

/** A number 0 … 1 from two whole ones, always the same. */
const dice = (i: number, seed: number): number => {
  let n = (Math.imul(i + 1, 374761393) + Math.imul(seed + 1, 668265263)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
const mm = (v: number): number => Math.round(v * 1000) / 1000;

/** Side of the squares roads are looked up in, and half of the widest road, m. */
const CELL = 5;
const WIDEST = 3;

/** How far a point lies from the edge of the nearest road of a track, its other ways included, m. `skip`: stretches that do not count, by their metres from the start. */
export function fromRoad(def: TrackDef, skip: (m: number) => boolean = () => false): (x: number, y: number) => number {
  const lines = [def, ...(def.ways ?? [])].map((d) => {
    const per = d.samplesPerSpan ?? 8;
    const widths = widthsOf(d, d.points.length * per);
    return d.points.map((p, i): readonly [number, number, number] => [p[0], p[1], skip((i * per) / 10) ? -99 : (widths[i * per] as number) / 2]);
  });
  // In squares: of a few thousand points only those around matter, as long as something is that near.
  const grid = new Map<number, (readonly [number, number, number])[]>();
  const key = (i: number, j: number) => (i + 64) * 512 + j + 64;
  for (const line of lines)
    for (const p of line) {
      const k = key(Math.floor(p[0] / CELL), Math.floor(p[1] / CELL));
      const cell = grid.get(k);
      if (cell) cell.push(p);
      else grid.set(k, [p]);
    }
  return (x, y) => {
    let best = Infinity;
    const [i, j] = [Math.floor(x / CELL), Math.floor(y / CELL)];
    for (let ring = 0; ring < 24 && (ring - 1) * CELL - WIDEST < best; ring++)
      for (let a = -ring; a <= ring; a++)
        for (let b = -ring; b <= ring; b++) {
          if (Math.max(Math.abs(a), Math.abs(b)) !== ring) continue;
          for (const [px, py, h] of grid.get(key(i + a, j + b)) ?? []) if (h > 0) best = Math.min(best, Math.hypot(px - x, py - y) - h);
        }
    return best;
  };
}

/** A brook or a dyke that winds past these points, as a line of points about a metre apart. */
export function winding(points: readonly Vec2[]): Vec2[] {
  const at = (i: number) => points[Math.max(0, Math.min(points.length - 1, i))] as Vec2;
  return points.slice(0, -1).flatMap((_, i) => {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const n = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1])));
    return Array.from({ length: i === points.length - 2 ? n + 1 : n }, (_, k): Vec2 => {
      const t = k / n;
      const on = (p: number, q: number, r: number, s: number) => mm(0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t ** 3));
      return [on(a[0], b[0], c[0], d[0]), on(a[1], b[1], c[1], d[1])];
    });
  });
}

/** Things strewn over a round part of the land: `n` tries, each kept if it stands clear of the roads and of those before it. */
export function strew(off: (x: number, y: number) => number, o: { readonly at: Vec2; readonly rx: number; readonly ry: number; readonly n: number; readonly seed: number; readonly clear?: number; readonly apart?: number; readonly make: (r: number, i: number) => Omit<Prop, 'x' | 'y'> }): Prop[] {
  const out: Prop[] = [];
  for (let i = 0; i < o.n; i++) {
    const a = dice(i, o.seed) * 2 * Math.PI;
    const r = Math.sqrt(dice(i, o.seed + 1));
    const [x, y] = [mm(o.at[0] + Math.cos(a) * r * o.rx), mm(o.at[1] + Math.sin(a) * r * o.ry)];
    if (off(x, y) < (o.clear ?? 1) || out.some((p) => Math.hypot(p.x - x, p.y - y) < (o.apart ?? 1))) continue;
    out.push({ ...o.make(dice(i, o.seed + 2), i), x, y });
  }
  return out;
}

/** The part of things a car runs into: stems, stones, pots and posts as circles; houses and boxes that are not turned as rectangles. */
export function solidOf(props: readonly Prop[], off: (x: number, y: number) => number, within = 7): Pick<TrackDef, 'solids' | 'blocks'> {
  const solids: [number, number, number][] = [];
  const blocks: [number, number, number, number][] = [];
  for (const p of props) {
    if ((p.z ?? 0) > 0.3 || (p.z ?? 0) + p.h < 0.16 || off(p.x, p.y) - Math.max(p.w, p.d) / 2 > within) continue;
    const r = Math.min(p.w, p.d) / 2;
    // The pales of a fence: its lowest rail already stops everybody.
    if (p.shape === 'box' && r < 0.03 && Math.max(p.w, p.d) < 0.35) continue;
    if (p.shape === 'tree') solids.push([p.x, p.y, mm(Math.min(0.14 * p.w, 0.1 * p.h) + 0.06)]);
    else if (p.shape === 'fir') solids.push([p.x, p.y, mm(0.07 * p.w + 0.08)]);
    else if (p.shape === 'palm') solids.push([p.x, p.y, mm(0.04 * p.h + 0.05)]);
    else if (p.shape === 'rock' || p.shape === 'sphere' || p.shape === 'pot' || p.shape === 'barrel' || p.shape === 'trunk' || p.shape === 'mushroom' || p.shape === 'heap' || p.shape === 'cow' || (p.shape === 'cylinder' && !p.axis)) solids.push([p.x, p.y, mm(r * 0.94)]);
    else if (p.shape === 'box' || p.shape === 'bale' || p.shape === 'bin' || p.shape === 'carton') {
      if (Math.abs(p.rot ?? 0) < 0.03 && !p.pitch) blocks.push([mm(p.x - p.w / 2), mm(p.y - p.d / 2), mm(p.x + p.w / 2), mm(p.y + p.d / 2)]);
      else {
        // A turned one as a row of circles along its longer side.
        const long = Math.max(p.w, p.d);
        const n = Math.max(1, Math.round(long / (2 * r)));
        const a = (p.rot ?? 0) + (p.d > p.w ? Math.PI / 2 : 0);
        for (let k = 0; k < n; k++) {
          const s = ((k + 0.5) / n - 0.5) * long;
          solids.push([mm(p.x + Math.cos(a) * s), mm(p.y + Math.sin(a) * s), mm(r)]);
        }
      }
    } else if (p.shape === 'cylinder' && p.axis && p.h > 0.2) {
      // A log that lies there.
      const [long, x] = p.axis === 'x' ? [p.w, 1] : [p.d, 0];
      const a = (p.rot ?? 0) + (x ? 0 : Math.PI / 2);
      const n = Math.max(1, Math.round(long / p.h));
      for (let k = 0; k < n; k++) {
        const s = ((k + 0.5) / n - 0.5) * long;
        solids.push([mm(p.x + Math.cos(a) * s), mm(p.y + Math.sin(a) * s), mm(p.h / 2)]);
      }
    }
  }
  return { solids, blocks };
}
