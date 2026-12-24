/**
 * A makeshift track: rows of things from the place instead of barriers, a road over piles of books or boards, a string of
 * pennants over the start. Everything is placed by rule from data (`environments/`), the same way every time; what a car
 * runs into is the smooth line of the wall behind these things (`track.ts`).
 */
import { BoxGeometry, BufferGeometry, Float32BufferAttribute } from 'three';
import type { BorderItem, Carrier, Environment, Makeshift } from '../environments';
import { heightAt, type CompiledTrack, type Vec2 } from '../track';
import { bar, softBox, type Batch } from './batch';
import { pile, put, shade } from './props';
import { hash } from './textures';

/** Road this high above the ground needs something to stand on, m. */
const RAISED = 0.02;
/** How far a carrier reaches beyond the road on each side: the border stands on it. */
const LEDGE = 0.36;
const COVERS = [0x3e7cb1, 0xe0a030, 0xb5533c, 0x4f9d69, 0x7b5ea7, 0x2f5d62] as const;

const across = (track: CompiledTrack, i: number, off: number): Vec2 => {
  const m = track.centre.length;
  const c = track.centre[((i % m) + m) % m] as Vec2;
  const t = track.tangent[((i % m) + m) % m] as Vec2;
  return [c[0] - t[1] * off, c[1] + t[0] * off];
};

/** Picks an item by its share, from a number 0 … 1. */
export function pick(items: readonly BorderItem[], at: number): BorderItem {
  let left = at * items.reduce((sum, i) => sum + i.often, 0);
  return items.find((i) => (left -= i.often) < 0) ?? (items[items.length - 1] as BorderItem);
}

/** One thing in the border: which, where and how large. */
export interface Placed {
  readonly item: BorderItem;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly turn: number;
  readonly pitch: number;
  readonly scale: number;
  readonly colour: number;
}

/** The things along one side of the road (1 = left, −1 = right), close together, their inner faces on the wall. */
export function borderOf(track: CompiledTrack, make: Makeshift, side: 1 | -1): Placed[] {
  const wall = side === 1 ? track.left : track.right;
  const m = wall.length;
  const placed: Placed[] = [];
  const run = [0];
  for (let i = 0; i < m; i++) {
    const [p, q] = [wall[i], wall[(i + 1) % m]] as [Vec2, Vec2];
    run.push((run[i] as number) + Math.hypot(q[0] - p[0], q[1] - p[1]));
  }
  const total = run[m] as number;
  let k = 0;
  const point = (s: number): { readonly p: Vec2; readonly z: number } => {
    while (k > 0 && (run[k] as number) > s) k--;
    while (k + 1 < m && (run[k + 1] as number) <= s) k++;
    const f = (s - (run[k] as number)) / Math.max(1e-9, (run[k + 1] as number) - (run[k] as number));
    const [p, q] = [wall[k], wall[(k + 1) % m]] as [Vec2, Vec2];
    const [a, b] = [track.height[k] as number, track.height[(k + 1) % m] as number];
    return { p: [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f], z: a + (b - a) * f };
  };
  let s = 0;
  for (let n = 0; ; n++) {
    const h = (j: number) => hash(n, j, side === 1 ? 101 : 202);
    const item = pick(make.border, h(1));
    const scale = 0.88 + h(2) * 0.24;
    const w = item.w * scale;
    if (s + w > total) break;
    const [a, b] = [point(s), point(s + w)];
    const long = Math.hypot(b.p[0] - a.p[0], b.p[1] - a.p[1]) || 1;
    const [dx, dy] = [(b.p[0] - a.p[0]) / long, (b.p[1] - a.p[1]) / long];
    const out = (item.d * scale) / 2 + 0.004 + h(3) * 0.02;
    placed.push({
      item,
      x: (a.p[0] + b.p[0]) / 2 - dy * out * side,
      y: (a.p[1] + b.p[1]) / 2 + dx * out * side,
      z: (a.z + b.z) / 2,
      turn: Math.atan2(dy, dx) + (h(4) < 0.5 ? Math.PI : 0) + (h(5) - 0.5) * 0.1,
      pitch: Math.atan((b.z - a.z) / w) * (h(4) < 0.5 ? -1 : 1),
      scale,
      colour: item.colours[Math.floor(h(6) * item.colours.length)] as number
    });
    s += w + 0.012 + h(7) * 0.05;
  }
  return placed;
}

function addBorder(b: Batch, track: CompiledTrack, make: Makeshift, fine: boolean, here: (x: number, y: number) => boolean): void {
  for (const side of [1, -1] as const)
    borderOf(track, make, side).forEach((o, i) => {
      if (!here(o.x, o.y)) return;
      b.within({ at: [o.x, o.z, -o.y], turn: [0, o.turn, 0] }, () => b.within({ turn: [0, 0, o.pitch], scale: o.scale }, () => put(b, { ...o.item, x: 0, y: 0, colour: o.colour }, i * 7 + side, fine)));
    });
}

/** The driving surface between two samples, `lift` above the profile (a jump ramp's own height), in panels of `panel` samples. */
function addSurface(b: Batch, track: CompiledTrack, from: number, to: number, by: Exclude<Carrier, 'none'>, make: Makeshift, lift: (i: number) => number): void {
  const m = track.centre.length;
  const half = track.width / 2 + LEDGE;
  const board = make.board ?? { look: 'wood', colour: 0xc79a63 };
  const books = by === 'books';
  const panel = books ? 5 : 12;
  for (let i = from; i < to; i++) {
    const n = Math.floor((i - from) / panel);
    const seam = (i - from) % panel === 0;
    const z = (j: number) => (track.height[((j % m) + m) % m] as number) + lift(j) + 0.004;
    const corner = (j: number, off: number, down = 0) => {
      const p = across(track, j, off);
      return [p[0], z(j) - down, -p[1]] as const;
    };
    const [a, c, d, e] = [corner(i, half), corner(i, -half), corner(i + 1, half), corner(i + 1, -half)];
    const colour = books ? (COVERS[Math.floor(hash(n, 21, 5) * COVERS.length)] as number) : board.colour;
    const thick = books ? 0.045 : 0.035;
    b.tris([...a, ...c, ...d, ...d, ...c, ...e], books ? 'plain' : board.look, colour, () => (seam ? 0.72 : books ? 1 : 0.92 + 0.12 * hash(n, 22, 3)));
    for (const s of [half, -half]) {
      const [p, q, u, v] = [corner(i, s), corner(i + 1, s), corner(i, s, thick), corner(i + 1, s, thick)];
      b.tris([...p, ...q, ...u, ...u, ...q, ...v, ...p, ...u, ...q, ...u, ...v, ...q], 'plain', books ? 0xf3ecd9 : shade(board.colour, 0.8));
    }
    // Under the surface: a pile across the road for every other hand's breadth, or a support under a board now and then.
    const under = z(i) - thick - 0.004;
    if (books ? i % 3 === 0 && under > 0.03 : (i - from) % 10 === 5 && under > 0.05) {
      const c0 = across(track, i, 0);
      const t = track.tangent[((i % m) + m) % m] as Vec2;
      b.within({ at: [c0[0], 0, -c0[1]], turn: [0, Math.atan2(t[1], t[0]) + Math.PI / 2, 0] }, () => {
        const low = Math.min(under, z(i - 1) - thick, z(i + 1) - thick) - 0.006;
        // The middle of the pile cannot be seen.
        if (books) for (const x of [-1, 1]) b.within({ at: [(x * half * 2) / 3, 0, 0] }, () => pile(b, (half * 2) / 3 - 0.02, low, 0.29, i * 3 + x, 0.5));
        else for (const x of [-1, 1]) b.add(softBox(0.16, low, 0.16, 0.012), 'wood', shade(board.colour, 0.75), { at: [x * (half - 0.14), low / 2, 0] });
      });
    }
  }
}

function addRaised(b: Batch, track: CompiledTrack, make: Makeshift): void {
  const m = track.centre.length;
  const carrier = (i: number): Carrier => make.raised?.find((r) => i >= r.from && i < r.to)?.by ?? 'board';
  const high = (i: number) => Math.max(track.height[i % m] as number, track.height[(i + 1) % m] as number) > RAISED;
  for (let i = 0; i < m; ) {
    const by = carrier(i);
    if (!high(i) || by === 'none') {
      i++;
      continue;
    }
    let j = i + 1;
    while (j < m && high(j) && carrier(j) === by) j++;
    addSurface(b, track, i, j, by, make, () => 0);
    i = j;
  }
  // Jump ramps: the same, rising to their edge, with a bright strip of tape along it.
  for (const r of track.ramps) {
    const step = Math.hypot((track.centre[1] as Vec2)[0] - (track.centre[0] as Vec2)[0], (track.centre[1] as Vec2)[1] - (track.centre[0] as Vec2)[1]);
    const n = Math.round(r.length / step);
    addSurface(b, track, r.sample - n, r.sample, make.ramp ?? 'board', make, (i) => Math.max(0, r.height * (1 - (r.sample - i) / n)));
    const at = (i: number, off: number) => {
      const p = across(track, i, off);
      return [p[0], r.height * (1 - (r.sample - i) / n) + 0.008, -p[1]] as const;
    };
    const w = track.width / 2;
    const [a, c, d, e] = [at(r.sample - 1, w), at(r.sample - 1, -w), at(r.sample, w), at(r.sample, -w)];
    b.tris([...a, ...c, ...d, ...d, ...c, ...e], 'plain', 0xfff3c4);
  }
}

/** Two posts, a string between them with paper pennants, and a start line of short pieces of tape. */
function addStart(b: Batch, track: CompiledTrack, make: Makeshift): void {
  const g = track.gates[0];
  const t = track.tangent[0];
  if (!g || !t) return;
  const at = (u: number, off = 0): Vec2 => [g.ax + (g.bx - g.ax) * u + t[0] * off, g.ay + (g.by - g.ay) * u + t[1] * off];
  const wide = Math.hypot(g.bx - g.ax, g.by - g.ay);
  const n = 9;
  for (let i = 0; i < n; i++)
    for (const row of [0, 1]) {
      if ((i + row) % 2) continue;
      const s = wide / n;
      const c = at((i + 0.5) / n, (row - 0.5) * s * 1.02);
      b.within({ at: [c[0], heightAt(track, c[0], c[1]) + 0.003, -c[1]], turn: [0, Math.atan2(t[1], t[0]) + (hash(i, row, 31) - 0.5) * 0.14, 0] }, () => b.add(new BoxGeometry(s * 0.96, 0.002, s * 0.98), 'plain', make.mark));
    }
  const reach = 0.2 / wide;
  const [p, q] = [at(-reach), at(1 + reach)];
  const base = heightAt(track, ...at(0.5));
  const h = make.post.h;
  [p, q].forEach((o, i) => b.within({ at: [o[0], base, -o[1]], turn: [0, i * 1.3, 0] }, () => put(b, { ...make.post, x: 0, y: 0 }, 40 + i)));
  const string = (u: number) => base + h * 0.96 - 0.16 * 4 * u * (1 - u);
  const on = (u: number): readonly [number, number, number] => [p[0] + (q[0] - p[0]) * u, string(u), -(p[1] + (q[1] - p[1]) * u)];
  const flags = Math.round((wide + 0.4) / 0.2);
  for (let i = 0; i < flags; i++) {
    const [u0, u1] = [i / flags, (i + 1) / flags];
    b.add(bar(on(u0), on(u1), 0.004, 5), 'plain', 0xf3ead2);
    const [a, c, mid] = [on(u0 + 0.12 / flags), on(u1 - 0.12 / flags), on((u0 + u1) / 2)];
    const tip = [mid[0], mid[1] - 0.17, mid[2]] as const;
    const f = new BufferGeometry();
    f.setAttribute('position', new Float32BufferAttribute([...a, ...tip, ...c, ...a, ...c, ...tip], 3));
    f.computeVertexNormals();
    b.add(f, 'plain', make.pennants[i % make.pennants.length] as number);
  }
}

/** Size of the squares the things along the road are grouped in, m: only those in view are drawn. */
const BLOCK = 6;

/** Everything of the track itself. `block` gives the batch for things in a square of the place (default: all in one). */
export function addMakeshift(b: Batch, env: Environment & { readonly makeshift: Makeshift }, track: CompiledTrack, fine = true, block: () => Batch = () => b): void {
  const make = env.makeshift;
  addRaised(b, track, make);
  for (let i = 0; i * BLOCK < env.area.w; i++) for (let j = 0; j * BLOCK < env.area.d; j++) addBorder(block(), track, make, fine, (x, y) => Math.floor(x / BLOCK) === i && Math.floor(y / BLOCK) === j);
  addStart(b, track, make);
  track.obstacles.forEach((o, k) => {
    const things = make.obstacles?.[k] ?? [];
    b.within({ at: [o.x, heightAt(track, o.x, o.y), -o.y] }, () => things.forEach((p, i) => b.within({ at: [p.x, p.z ?? 0, -p.y], turn: [0, p.rot ?? 0, 0] }, () => put(b, p, k * 31 + i))));
  });
}
