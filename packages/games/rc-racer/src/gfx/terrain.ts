/** The land of a place: its ground as a mesh in squares, the road on it, water in its hollows, and where things stand on it. */
import { BufferGeometry, Float32BufferAttribute } from 'three';
import type { Environment } from '../environments';
import { groundAt, groundZ, MARGIN, patchAt, waterDepth, type Ground } from '../land';
import { besideAt, laid, levelAt, surfaceOf, type CompiledTrack, type SurfaceId, type Vec2 } from '../track';
import type { Batch } from '@wp/scene3d/batch';
import { hash, type Look } from '@wp/scene3d/textures';

/** Side of the squares the land is drawn in, m: only those in view cost anything. */
export const SQUARE = 12;

/** A sheet over a grid of points, with the ground's own slopes as normals. `high`: height to draw at. */
function sheet(b: Batch, ground: Ground, points: readonly (readonly [number, number, number])[], tris: readonly number[], look: Look, colour: number, tone: (x: number, y: number) => number): void {
  const pos = new Float32Array(tris.length * 3);
  const nor = new Float32Array(tris.length * 3);
  tris.forEach((k, i) => {
    const [x, y, z] = points[k] as readonly [number, number, number];
    const { gx, gy } = groundAt(ground, x, y);
    const long = Math.hypot(gx, gy, 1);
    pos.set([x, z, -y], i * 3);
    nor.set([-gx / long, 1 / long, gy / long], i * 3);
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  b.add(g, look, colour, {}, (x, _, z) => tone(x, -z));
}

/** How deep the land is drawn below the road that covers it, m. */
const UNDER = 0.14;
/** The land ends this far inside the edge of the road that covers it, where that edge is even or ragged, m. */
const TUCK = [0.05, 0.18] as const;

/** How far (x, y) lies beyond the edge of the nearest road that lies in the ground, m (negative: on it), and which way that is. */
function beyond(track: CompiledTrack): (x: number, y: number) => readonly [number, number, number] {
  const cell = 2;
  const grid = new Map<number, [number, number, number][]>();
  const key = (i: number, j: number) => (i + 50) * 1000 + j + 50;
  for (const [t, from, to] of [[track, 0, track.centre.length] as const, ...track.ways.map((w) => [w.track, w.from, w.to] as const)])
    for (let i = from; i < to; i += 2) {
      if (!laid(t, i)) continue;
      const [x, y] = t.centre[i] as Vec2;
      const k = key(Math.floor(x / cell), Math.floor(y / cell));
      grid.set(k, [...(grid.get(k) ?? []), [x, y, t.half[i] as number]]);
    }
  return (x, y) => {
    let best: [number, number, number] = [99, 0, 0];
    const [i, j] = [Math.floor(x / cell), Math.floor(y / cell)];
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (const [cx, cy, h] of grid.get(key(i + a, j + b)) ?? []) {
      const r = Math.hypot(x - cx, y - cy);
      if (r - h < best[0]) best = [r - h, (x - cx) / (r || 1), (y - cy) / (r || 1)];
    }
    return best;
  };
}

/** The land itself. `block` gives the batch of a square; `step` is the distance of its points, m. */
export function addLand(block: () => Batch, env: Environment, track: CompiledTrack, about: number, ragged: boolean): void {
  const ground = track.ground as Ground;
  const edge = beyond(track);
  const { w, d } = env.area;
  // A whole number of steps to a square, or the squares would not meet.
  const n = Math.round(SQUARE / about);
  const step = SQUARE / n;
  const grass = env.looks.ground === 'grass';
  const tuck = TUCK[ragged ? 1 : 0];
  for (let x0 = -MARGIN; x0 < w + MARGIN; x0 += SQUARE)
    for (let y0 = -MARGIN; y0 < d + MARGIN; y0 += SQUARE) {
      const points: [number, number, number][] = [];
      for (let j = 0; j <= n; j++)
        for (let i = 0; i <= n; i++) {
          let [x, y] = [x0 + i * step, y0 + j * step];
          const [e, ux, uy] = edge(x, y);
          // Points near the edge of the road move onto it, so that the land follows the edge and never pokes through the road.
          const near = Math.abs(e + tuck) < step * 0.5;
          if (near) [x, y] = [x - ux * (e + tuck), y - uy * (e + tuck)];
          points.push([x, y, groundZ(ground, x, y) - (!near && e < 0 ? UNDER : 0)]);
        }
      const tris: number[] = [];
      // Ground that differs from the rest (a field that has been ploughed).
      const patched = new Map<string, number[]>();
      for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++) {
          const k = j * (n + 1) + i;
          const [x, y] = points[k] as readonly [number, number, number];
          const patch = patchAt(ground.def, x, y);
          let to = patch === undefined ? tris : patched.get(patch);
          if (!to) patched.set(patch as string, (to = []));
          to.push(k, k + 1, k + n + 1, k + n + 1, k + 1, k + n + 2);
        }
      for (const [surface, list] of patched) {
        const id = surface as SurfaceId;
        sheet(block(), ground, points, list, env.looks.surfaces?.[id] ?? 'earth', env.colours.surfaces[id] ?? 0x7a5a3c, (x, y) => 0.86 + 0.2 * hash(Math.round(x), Math.round(y * 2.5), 23));
      }
      // Lighter on the heights and where it is trodden, darker in hollows: the shape shows also where the sun does not.
      sheet(block(), ground, points, tris, env.looks.ground, env.colours.ground, (x, y) => {
        const z = groundZ(ground, x, y);
        return (grass ? 0.94 : 1) * (1 + Math.max(-0.16, Math.min(0.14, z * 0.05))) * (0.95 + 0.1 * hash(Math.round(x * 2), Math.round(y * 2), 17));
      });
    }
}

/** The road where it lies in the ground: worn darker where the cars drive, with an uneven edge on ground that frays. */
export function addLaidRoad(block: (x: number, y: number) => Batch, track: CompiledTrack, lookAt: (i: number) => { readonly look: Look; readonly colour: number; readonly loose: boolean; readonly frays?: boolean }, from = 0, to = track.centre.length, lift = 0, crown?: number): void {
  const ground = track.ground as Ground;
  const m = track.centre.length;
  const strips = [1, 0.84, 0.6, 0.36, 0.12, -0.12, -0.36, -0.6, -0.84, -1];
  const STEP = 2;
  const PIECE = 24;
  for (let start = from; start < to; start += PIECE) {
    const end = Math.min(to, start + PIECE);
    const groups = new Map<string, { readonly kind: ReturnType<typeof lookAt>; readonly tris: number[] }>();
    const points: [number, number, number][] = [];
    const rows: number[] = [];
    // Every other sample will do, but none may be missing where the road goes over into a bridge.
    for (let i = start; i <= end; i++) if ((i - start) % STEP === 0 || i === end || laid(track, i) !== laid(track, i - 1) || laid(track, i) !== laid(track, i + 1)) rows.push(i);
    for (const i of rows) {
      const k = i % m;
      const [c, t, h] = [track.centre[k] as Vec2, track.tangent[k] as Vec2, track.half[k] as number];
      const kindOf = lookAt(k);
      strips.forEach((strip, s) => {
        // The strip of grass between the ruts is now broader, now narrower.
        const f = crown !== undefined && Math.abs(strip) < 0.2 ? strip * (0.35 + 0.75 * hash(k >> 1, s, 43)) : strip;
        const end = s === 0 || s === strips.length - 1;
        // An edge that frays sinks into the ground, a straight one lies on top of it.
        const frays = end && kindOf.frays === true;
        const reach = frays ? h + 0.12 - hash(k, s, 41) * 0.28 : h;
        const off = f * reach;
        const [x, y] = [c[0] - t[1] * off, c[1] + t[0] * off];
        points.push([x, y, (laid(track, k) ? groundZ(ground, x, y) - (track.bowl[k] ? 0.12 : 0) : levelAt(track, k, off)) + (frays ? -0.004 : !kindOf.frays && Math.abs(strip) > 0.8 ? 0.02 : 0.012) + lift]);
      });
    }
    rows.slice(0, -1).forEach((i, r) => {
      if (!laid(track, i) && !laid(track, rows[r + 1] as number)) return;
      const kind = lookAt(i % m);
      const group = (of: typeof kind): number[] => {
        const key = `${of.look}${of.colour}`;
        let g = groups.get(key);
        if (!g) groups.set(key, (g = { kind: of, tris: [] }));
        return g.tris;
      };
      const road = group(kind);
      // Grass grows in the middle of bare earth, but not everywhere.
      const grown = crown !== undefined && surfaceOf(track, i % m) === track.base && hash(i % m >> 3, 7, 45) > 0.2;
      for (let s = 0; s + 1 < strips.length; s++) {
        const [a, b, c, d] = [r * strips.length + s, r * strips.length + s + 1, (r + 1) * strips.length + s, (r + 1) * strips.length + s + 1];
        (grown && s === strips.length / 2 - 1 ? group({ look: 'grass', colour: crown, loose: true }) : road).push(a, b, c, c, b, d);
      }
    });
    const [cx, cy] = track.centre[((start + end) >> 1) % m] as Vec2;
    for (const { kind, tris } of groups.values())
      sheet(block(cx, cy), ground, points, tris, kind.look, kind.colour, (x, y) => {
        const { i, off } = besideAt(track, x, y, [start - 2, PIECE + 6]);
        const f = Math.abs(off) / (track.half[i] as number);
        // Two worn lanes, a lighter crown, a darker edge.
        const worn = Math.exp(-(((f - 0.4) / 0.2) ** 2));
        return (f > 0.93 ? 0.84 : 1.05 - 0.22 * worn) * (0.96 + 0.08 * hash(i, Math.round(off * 3), 19));
      });
  }
}

/** Standing and running water: level sheets over the hollows they fill. */
export function addWaters(b: Batch, ground: Ground, colour: number): void {
  const step = 0.8;
  const pos: number[] = [];
  const fill = ([x0, y0, x1, y1]: readonly [number, number, number, number], z: number) => {
    for (let x = x0; x < x1; x += step)
      for (let y = y0; y < y1; y += step) {
        const corners = [[x, y], [x + step, y], [x, y + step], [x + step, y + step]] as const;
        if (corners.every(([u, v]) => waterDepth(ground, u, v) <= 0 || groundZ(ground, u, v) > z)) continue;
        const [p, q, r, s] = corners.map(([u, v]) => [u, z, -v]) as [number[], number[], number[], number[]];
        pos.push(...p, ...q, ...r, ...r, ...q, ...s);
      }
  };
  for (const { rect, z } of ground.def.waters ?? []) fill(rect, z);
  for (const { line, half, soft, water } of ground.def.brooks ?? []) {
    const r = half + soft;
    const [xs, ys] = [line.map((p) => p[0]), line.map((p) => p[1])];
    fill([Math.min(...xs) - r, Math.min(...ys) - r, Math.max(...xs) + r, Math.max(...ys) + r], water);
  }
  b.tris(pos, 'water', colour);
}

/** Blades along one side of a square of crop, with rich and with light graphics. */
const BLADES = [5, 3] as const;

/** The top of a crop as one rough sheet, with its flanks down to the ground: what stands along the road hides that there is nothing in it. */
export function addCrop(block: () => Batch, ground: Ground, crop: NonNullable<NonNullable<Environment['makeshift']>['crop']>, fine = true): void {
  const { at, size, high, colour } = crop;
  const count = BLADES[fine ? 0 : 1];
  const key = (x: number, y: number) => Math.round(x / size) * 4096 + Math.round(y / size);
  const planted = new Set(at.map(([x, y]) => key(x, y)));
  const squares = new Map<number, Vec2[]>();
  for (const p of at) {
    // In larger squares than the rest: it is little to draw, and each costs a call.
    const k = Math.floor(p[0] / (2 * SQUARE)) * 200 + Math.floor(p[1] / (2 * SQUARE));
    const cell = squares.get(k);
    if (cell) cell.push(p);
    else squares.set(k, [p]);
  }
  const top = (x: number, y: number) => groundZ(ground, x, y) + high * (0.9 + 0.16 * hash(Math.round(x * 4), Math.round(y * 4), 29));
  // Rows of tassels, lighter than the leaves between them.
  const tone = (x: number, _: number, z: number) => 0.74 + 0.3 * hash(Math.round(x * 3), Math.round(z * 5), 31);
  for (const cells of squares.values()) {
    const [over, flank]: [number[], number[]] = [[], []];
    const blades: number[][] = [[], [], []];
    for (const [x, y] of cells) {
      const c = [[x, y], [x + size, y], [x + size, y + size], [x, y + size]] as const;
      const [p, q, r, s] = c.map(([u, v]) => [u, top(u, v), -v]) as [number[], number[], number[], number[]];
      over.push(...p, ...q, ...s, ...s, ...q, ...r);
      const sides = [[0, 1, 0, -1], [1, 2, 1, 0], [2, 3, 0, 1], [3, 0, -1, 0]] as const;
      for (const [i, j, dx, dy] of sides) {
        if (planted.has(key(x + dx * size, y + dy * size))) continue;
        const [a, b] = [c[i], c[j]];
        // Blade by blade, each ending a little higher or lower than the next.
        for (let n = 0; n < count; n++) {
          const on = (f: number): Vec2 => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
          const [u, v, w] = [on(n / count), on((n + 1) / count), on((n + 0.5) / count)];
          const tip = top(w[0], w[1]) + 0.12 + 0.3 * hash(Math.round(w[0] * 9), Math.round(w[1] * 9), 37);
          const pos: number[] = [u[0], groundZ(ground, u[0], u[1]), -u[1], v[0], groundZ(ground, v[0], v[1]), -v[1], w[0], tip, -w[1]];
          blades[Math.floor(hash(Math.round(w[0] * 9), Math.round(w[1] * 9), 39) * 3)]?.push(...pos);
          flank.push(u[0], top(u[0], u[1]), -u[1], u[0], groundZ(ground, u[0], u[1]), -u[1], v[0], top(v[0], v[1]), -v[1], v[0], top(v[0], v[1]), -v[1], u[0], groundZ(ground, u[0], u[1]), -u[1], v[0], groundZ(ground, v[0], v[1]), -v[1]);
        }
      }
    }
    const b = block();
    b.tris(over, 'grass', colour, tone);
    b.tris(flank, 'plain', colour, () => 0.4);
    blades.forEach((pos, k) => b.tris(pos, 'plain', colour, (_, y) => [0.62, 0.8, 0.98][k]! * (0.8 + 0.1 * (y % 2))));
  }
}
