/**
 * A makeshift track: rows of things from the place instead of barriers, a road over piles of books or boards, a string of
 * pennants over the start. Everything is placed by rule from data (`environments/`), the same way every time; what a car
 * runs into is the smooth line of the wall behind these things (`track.ts`).
 */
import { BoxGeometry, BufferGeometry, Float32BufferAttribute } from 'three';
import type { BorderItem, Carrier, Deck, Environment, Makeshift } from '../environments';
import { sampleOf, type Pos } from '../plan';
import { groundZ } from '../land';
import { besideAt, divider, laid, LANES, levelAt, swayAt, type CompiledTrack, type Vec2 } from '../track';
import { bar, Batch, softBox } from '@wp/scene3d/batch';
import { pile, put, shade } from './props';
import { hash } from '@wp/scene3d/textures';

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

/** The sample of a place given as a point of the plan or as metres from the start. */
export function placeOf(track: CompiledTrack, pos: Pos): number {
  if (typeof pos === 'number') return sampleOf(track.centre.filter((_, i) => i % 4 === 0), pos);
  let best = 0;
  track.centre.forEach((c, i) => {
    const b = track.centre[best] as Vec2;
    if (Math.hypot(c[0] - pos[0], c[1] - pos[1]) < Math.hypot(b[0] - pos[0], b[1] - pos[1])) best = i;
  });
  return best;
}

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
  const point = (s: number): { readonly p: Vec2; readonly z: number; readonly at: number } => {
    while (k > 0 && (run[k] as number) > s) k--;
    while (k + 1 < m && (run[k + 1] as number) <= s) k++;
    const f = (s - (run[k] as number)) / Math.max(1e-9, (run[k + 1] as number) - (run[k] as number));
    const [p, q] = [wall[k], wall[(k + 1) % m]] as [Vec2, Vec2];
    const edge = (i: number) => side * (track.half[i % m] as number);
    const [a, b] = [levelAt(track, k, edge(k)), levelAt(track, k + 1, edge(k + 1))];
    return { at: k, p: [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f], z: a + (b - a) * f };
  };
  const open = side === 1 ? track.openLeft : track.openRight;
  const cut = side === 1 ? track.cutLeft : track.cutRight;
  const bare = track.centre.map((_, i) => Boolean(open[i] || track.pit[i] || cut[i]));
  for (const d of make.decks ?? []) {
    if (d.rail === undefined && !d.bare) continue;
    const [from, to] = [placeOf(track, d.from), placeOf(track, d.to)];
    for (let i = from; i !== to; i = (i + 1) % m) bare[i] = true;
  }
  for (const e of make.bare ?? []) {
    if (e.side && e.side !== side) continue;
    const [from, to] = [placeOf(track, e.from), placeOf(track, e.to)];
    for (let i = from; i !== to; i = (i + 1) % m) bare[i] = true;
  }
  let s = 0;
  for (let n = 0; ; n++) {
    const h = (j: number) => hash(n, j, side === 1 ? 101 : 202);
    const item = pick(make.border, h(1));
    const scale = 0.88 + h(2) * 0.24;
    const w = item.w * scale;
    if (s + w > total) break;
    const [a, b] = [point(s), point(s + w)];
    // All along it: a long thing must not span the mouth of another way either.
    if (bare.slice(a.at, b.at + 1).some(Boolean)) {
      s += 0.1;
      if (s >= total) break;
      continue;
    }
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

/** The strip that keeps the lanes into and out of a loop apart. */
function addDivider(b: Batch, track: CompiledTrack, colour: number): void {
  const m = track.centre.length;
  for (const l of track.loops)
    for (let d = -LANES; d < LANES; d++) {
      const at = (k: number, up: number, side: number) => {
        const i = (l.sample + k + m) % m;
        const p = across(track, i, divider(k, track.half[i] as number) + side);
        return [p[0], (track.height[i] as number) + up, -p[1]] as const;
      };
      for (const [u, v, x, y] of [[0, 0.03, 0.13, 0.02], [0, -0.03, 0.13, -0.02], [0.13, 0.02, 0.13, -0.02]] as const) {
        const [p, q, r, s] = [at(d, u, v), at(d + 1, u, v), at(d, x, y), at(d + 1, x, y)];
        b.tris([...p, ...q, ...r, ...r, ...q, ...s, ...p, ...r, ...q, ...r, ...s, ...q], 'gloss', colour, () => ((d + 100) % 6 < 3 ? 1 : 0.55));
      }
    }
}

function addBorder(b: Batch, track: CompiledTrack, make: Makeshift, fine: boolean, here: (x: number, y: number) => boolean): void {
  for (const side of [1, -1] as const)
    borderOf(track, make, side).forEach((o, i) => {
      if (!here(o.x, o.y)) return;
      b.within({ at: [o.x, o.z, -o.y], turn: [0, o.turn, 0] }, () => b.within({ turn: [0, 0, o.pitch], scale: o.scale }, () => put(b, { ...o.item, x: 0, y: 0, colour: o.colour }, i * 7 + side, fine)));
    });
}

/** Is (x, y) clear of every other part of the road that runs at another height? */
function clearBelow(track: CompiledTrack, i: number, x: number, y: number): boolean {
  if (!track.windows) return true;
  const m = track.centre.length;
  return track.centre.every((c, j) => {
    const apart = Math.min((((j - i) % m) + m) % m, (((i - j) % m) + m) % m);
    return apart < 30 || Math.hypot(c[0] - x, c[1] - y) > (track.half[j] as number) + 0.32;
  });
}

/** The surface of another way lies this much above its road: a little under the road's own, or the two would flicker through each other at its mouths. */
const UNDER = -0.004;

/** The driving surface between two samples on its carrier; `lift` is a jump ramp's own height above the profile. */
/** Where the pieces of a long deck go (the batch of the square they lie in), and how many samples one is long. */
interface Spread {
  readonly to?: (x: number, y: number) => Batch;
  readonly stride: number;
}

function addDeck(whole: Batch, track: CompiledTrack, from: number, to: number, deck: Omit<Deck, 'from' | 'to'>, lift: (i: number) => number = () => 0, above = 0.004, spread?: Spread): void {
  const m = track.centre.length;
  const road = (j: number) => track.half[((j % m) + m) % m] as number;
  const ledge = deck.ledge ?? LEDGE;
  const curved = track.bowl.some((v, j) => v !== 0 && ((j >= from && j <= to) || j + m <= to));
  const books = deck.under === 'books';
  const panel = deck.panel ?? (books ? 5 : 12);
  const thick = deck.thick ?? (books ? 0.045 : 0.035);
  const z = (j: number, off: number) => levelAt(track, j, off) + lift(j) + above;
  const stride = Math.min(spread?.stride ?? 1, panel);
  let done = from;
  for (let i = from; i < to; i++) {
    const c = track.centre[((i % m) + m) % m] as Vec2;
    const b = spread?.to?.(c[0], c[1]) ?? whole;
    // Boards end where the road breaks off; there is nothing upright to see.
    if (deck.under !== 'solid' && Math.abs((track.height[(i + 1) % m] as number) - (track.height[i % m] as number)) > 0.25) {
      done = i + 1;
      continue;
    }
    // Where it runs smoothly a longer piece will do.
    const pitted = track.dents?.some((d) => Math.abs(d.sample - (i % m)) < d.r * 10 + 4);
    let e = i + 1;
    while (!pitted && e < to && e - i < stride && Math.abs((track.height[(e + 1) % m] as number) - (track.height[e % m] as number)) < 0.12) e++;
    const half = road(i) + ledge;
    if (i === done) {
      done = e;
      const n = Math.floor((i - from) / panel);
      const seam = stride < panel && (i - from) % panel === 0;
      const corner = (j: number, off: number, down = 0, out = 0) => {
        const p = across(track, j, off + Math.sign(off) * out);
        return [p[0], z(j, off) - down, -p[1]] as const;
      };
      const colour = books ? (COVERS[Math.floor(hash(n, 21, 5) * COVERS.length)] as number) : deck.colour;
      const tone = () => (seam ? 0.72 : books ? 1 : 0.92 + 0.12 * hash(n, 22, 3));
      // In strips, so that a bank bends where the road ends and the ledge begins, and a gutter is round.
      const strips = curved || pitted ? [1, 0.86, 0.7, 0.5, 0.25, 0, -0.25, -0.5, -0.7, -0.86, -1] : [1, 0, -1];
      const offs = (j: number) => [road(j) + ledge, ...strips.map((f) => f * road(j)), -road(j) - ledge];
      const [here, next] = [offs(i), offs(e)];
      const half1 = road(e) + ledge;
      for (let k = 0; k + 1 < here.length; k++) {
        const [a, c, d, f] = [corner(i, here[k] as number), corner(i, here[k + 1] as number), corner(e, next[k] as number), corner(e, next[k + 1] as number)];
        b.tris([...a, ...c, ...d, ...d, ...c, ...f], books ? 'plain' : deck.look, colour, tone);
      }
      // The underside is seen from below where a road runs under it.
      // It follows the surface: from edge to edge it would lie across a gutter like a lid.
      const below = curved ? here.map((_, k) => k) : [0, here.length - 1];
      if (deck.under !== 'solid' && !books)
        for (let n = 0; n + 1 < below.length; n++) {
          const [k, l] = [below[n] as number, below[n + 1] as number];
          const [a, c, d, f] = [corner(i, here[k] as number, thick), corner(i, here[l] as number, thick), corner(e, next[k] as number, thick), corner(e, next[l] as number, thick)];
          b.tris([...a, ...d, ...c, ...c, ...d, ...f], 'plain', shade(deck.colour, 0.55));
        }
      for (const side of [1, -1]) {
        const [s, s1] = [side * half, side * half1];
        // Solid ground (a heap) slopes down to the floor beside the road; anything else has the edge of a board.
        const solid = deck.under === 'solid';
        const [p, q] = [corner(i, s), corner(e, s1)];
        const [u, v] = solid ? [corner(i, s, z(i, s), z(i, s) * 0.6), corner(e, s1, z(e, s1), z(e, s1) * 0.6)] : [corner(i, s, thick), corner(e, s1, thick)];
        b.tris([...p, ...q, ...u, ...u, ...q, ...v, ...p, ...u, ...q, ...u, ...v, ...q], solid ? deck.look : 'plain', solid ? shade(deck.colour, 0.92) : books ? 0xf3ecd9 : shade(deck.colour, 0.8));
      }
      if (deck.rail !== undefined)
        for (const s of [1, -1]) {
          if ((s > 0 ? track.openLeft : track.openRight)[i % m] || (s > 0 ? track.cutLeft : track.cutRight)[i % m]) continue;
          const at = (j: number, up: number, o = 0) => {
            const edge = (road(j) + 0.03) * s;
            const p = across(track, j, edge + o * s);
            return [p[0], z(j, edge) + up, -p[1]] as const;
          };
          const high = deck.railHeight ?? 0.14;
          const [p, q, u, v] = [at(i, high), at(e, high), at(i, 0), at(e, 0)];
          const [r, t] = [at(i, high, 0.05), at(e, high, 0.05)];
          const [w, x] = [at(i, -0.02, 0.05), at(e, -0.02, 0.05)];
          for (const [e0, e1, f0, f1] of [[p, q, u, v], [p, q, r, t], [r, t, w, x]] as const) b.tris([...e0, ...e1, ...f0, ...f0, ...e1, ...f1, ...e0, ...f0, ...e1, ...f0, ...f1, ...e1], deck.railLook ?? 'gloss', deck.rail, () => ((i - from) % 8 < 4 ? 1 : 0.86));
        }
    }
    // Ropes: posts now and then, two ropes that hang a little between them.
    if (deck.rope !== undefined && (i - from) % 3 === 0)
      for (const s of [1, -1]) {
        if ((s > 0 ? track.cutLeft : track.cutRight)[i % m]) continue;
        const spot = (j: number, up: number) => {
          const p = across(track, j, (road(j) + ledge) * s);
          const f = ((j - from) % 12) / 12;
          return [p[0], z(j, 0) + up - 0.2 * f * (1 - f), -p[1]] as const;
        };
        for (const up of [0.2, 0.4]) b.add(bar(spot(i, up), spot(Math.min(i + 3, to), up), 0.014, 4), 'plain', deck.rope);
        if ((i - from) % 12 === 0) b.add(bar(spot(i, -0.05), spot(i, 0.44), 0.024, 5), 'wood', shade(deck.colour, 0.7));
      }
    // Under the surface: a pile across the road for every other hand's breadth, or posts now and then.
    const under = Math.min(z(i, half), z(i, -half)) - thick - 0.004;
    if (books ? i % 3 === 0 && under > 0.03 : deck.under === 'posts' && (i - from) % 10 === 5 && under > 0.05) {
      const c0 = across(track, i, 0);
      const t = track.tangent[i % track.centre.length] as Vec2;
      b.within({ at: [c0[0], 0, -c0[1]], turn: [0, Math.atan2(t[1], t[0]) + Math.PI / 2, 0] }, () => {
        const low = Math.min(under, z(i - 1, 0) - thick, z(i + 1, 0) - thick) - 0.006;
        // The middle of the pile cannot be seen.
        if (books) for (const x of [-1, 1]) b.within({ at: [(x * half * 2) / 3, 0, 0] }, () => pile(b, (half * 2) / 3 - 0.02, low, 0.29, i * 3 + x, 0.5));
        else
          for (const x of [-1, 1]) {
            const foot = across(track, i, x * (half - 0.14));
            // Turned by a quarter, x runs to the left of the road.
            const floor = track.ground ? groundZ(track.ground, foot[0], foot[1]) - 0.1 : 0;
            if (low - floor > 0.05 && clearBelow(track, i, foot[0], foot[1])) b.add(softBox(0.14, low - floor, 0.14, 0.012), deck.postLook ?? 'wood', deck.post ?? shade(deck.colour, 0.75), { at: [x * (half - 0.14), (low + floor) / 2, 0] });
          }
      });
    }
  }
}

/** Decks that hide a road below them, for the renderer to turn into glass when needed. */
export interface Glass {
  readonly batch: Batch;
  readonly rect: readonly [number, number, number, number];
  readonly clearance: number;
  /** A hanging bridge: how far a point moves up when it leans to the left by one metre per metre, and how fast it swings. */
  readonly sway?: { readonly period: number; readonly rise: (x: number, y: number) => number };
}

/** What moves the deck on this stretch, if it is a hanging bridge. */
function hanging(track: CompiledTrack, from: number, to: number): Pick<Glass, 'sway'> {
  const s = track.sways.find((o) => o.from > from - 12 && o.from < to);
  if (!s) return {};
  const quarter = s.period / 4;
  return {
    sway: {
      period: s.period,
      rise: (x, y) => {
        const { i, off } = besideAt(track, x, y, [s.from, s.to - s.from]);
        return off * swayAt(track, i, quarter);
      }
    }
  };
}

function addRaised(b: Batch, track: CompiledTrack, make: Makeshift, start = 0, end = track.centre.length, above?: number, spread?: Spread): Glass[] {
  const m = track.centre.length;
  const board = make.board ?? { look: 'wood', colour: 0xc79a63 };
  const preset: Readonly<Record<Carrier, Omit<Deck, 'from' | 'to'> | null>> = { books: { look: 'plain', colour: 0, under: 'books' }, board: { ...board, under: 'posts' }, none: null };
  const decks = (make.decks ?? []).map((d) => {
    const [from, to] = [placeOf(track, d.from), placeOf(track, d.to)];
    return { ...d, from, to: to > from ? to : to + m };
  });
  const deckOf = (i: number) => {
    const d = decks.find((o) => (i >= o.from && i < o.to) || i + m < o.to);
    if (d && !(track.ground && laid(track, i))) return d;
    // On the land the road lies in the ground; only a bridge needs something to stand on.
    if (track.ground ? laid(track, i) : Math.max(track.height[i % m] as number, track.height[(i + 1) % m] as number) <= RAISED) return null;
    return preset[make.raised?.find((r) => i >= r.from && i < r.to)?.by ?? 'board'];
  };
  const glass: Glass[] = [];
  for (let i = start; i < end; ) {
    const deck = track.pit[i] ? null : deckOf(i);
    if (!deck || deck.under === 'prop') {
      i++;
      continue;
    }
    let j = i + 1;
    while (j < end && !track.pit[j] && deckOf(j) === deck) j++;
    if (deck.glass) {
      const batch = new Batch();
      addDeck(batch, track, i, j, deck, undefined, above, spread && { stride: spread.stride });
      const c = track.centre.slice(i, j + 1);
      const half = Math.max(...track.half.slice(i, j + 1));
      glass.push({ batch, rect: [Math.min(...c.map((p) => p[0])) - half, Math.min(...c.map((p) => p[1])) - half, Math.max(...c.map((p) => p[0])) + half, Math.max(...c.map((p) => p[1])) + half], clearance: Math.min(...track.height.slice(i, j)) - 0.05, ...hanging(track, i, j) });
    } else addDeck(b, track, i, j, deck, undefined, above, spread);
    i = j;
  }
  // Jump ramps: the same, rising to their edge, with a bright strip of tape along it.
  for (const r of track.ramps) {
    if (r.kick || r.sample < start || r.sample >= end) continue;
    const step = Math.hypot((track.centre[1] as Vec2)[0] - (track.centre[0] as Vec2)[0], (track.centre[1] as Vec2)[1] - (track.centre[0] as Vec2)[1]);
    const n = Math.round(r.length / step);
    const lift = (i: number) => Math.max(0, r.height * (1 - (r.sample - i) / n));
    addDeck(b, track, r.sample - n, r.sample, preset[make.ramp ?? 'board'] as Deck, lift, above);
    const at = (i: number, off: number) => {
      const p = across(track, i, off);
      return [p[0], levelAt(track, i, off) + lift(i) + 0.008, -p[1]] as const;
    };
    const w = track.half[r.sample % m] as number;
    const [a, c, d, e] = [at(r.sample - 1, w), at(r.sample - 1, -w), at(r.sample, w), at(r.sample, -w)];
    b.tris([...a, ...c, ...d, ...d, ...c, ...e], 'plain', 0xfff3c4);
  }
  return glass;
}

/** How far up the sides the water in a gutter reaches, as a share of the road's half: to the axles of a car, so that it stays in view. */
const WATERLINE = 0.32;

/** Height of running water at a sample: level in a gutter, else on the road. */
export const waterAt = (track: CompiledTrack, i: number, off: number): number => Math.max(levelAt(track, i, off), track.bowl[i] ? levelAt(track, i, (track.half[i] as number) * WATERLINE) : 0);

/** Running water: a sheet that lies in the road, narrower in a gutter. */
function addWater(b: Batch, track: CompiledTrack, from: number, to: number, colour: number): void {
  const m = track.centre.length;
  const edge = (i: number, side: number) => {
    const k = i % m;
    return track.bowl[k] ? (track.half[k] as number) * WATERLINE : (track.half[k] as number) * 0.94 - hash(i, side, 71) * 0.1;
  };
  for (let i = from; i < to; i++) {
    if (Math.abs(track.flow[i % m] as number) < 0.05 || track.pit[i % m]) continue;
    const at = (j: number, off: number) => {
      const p = across(track, j, off);
      return [p[0], waterAt(track, j % m, off) + 0.011, -p[1]] as const;
    };
    const strips = [1, 0.5, 0, -0.5, -1];
    for (let k = 0; k + 1 < strips.length; k++) {
      const off = (j: number, f: number) => Math.abs(f) * edge(j, f > 0 ? 1 : 2) * Math.sign(f);
      const [u, v] = [strips[k] as number, strips[k + 1] as number];
      const [p, q, r, s] = [at(i, off(i, u)), at(i, off(i, v)), at(i + 1, off(i + 1, u)), at(i + 1, off(i + 1, v))];
      b.tris([...p, ...q, ...r, ...r, ...q, ...s], 'water', colour);
    }
  }
}

/** A band of rubber that carries cars along, with bright bars across it that lie closer where it runs faster. */
function addBand(b: Batch, track: CompiledTrack, colour: number): void {
  const m = track.centre.length;
  for (let i = 0; i < m; i++) {
    if (Math.abs(track.flow[i] as number) < 0.05) continue;
    const at = (j: number, off: number, up: number) => {
      const p = across(track, j, off);
      return [p[0], levelAt(track, j % m, off) + up, -p[1]] as const;
    };
    const w = (track.half[i] as number) * 0.86;
    const [p, q, r, s] = [at(i, w, 0.004), at(i, -w, 0.004), at(i + 1, w, 0.004), at(i + 1, -w, 0.004)];
    b.tris([...p, ...q, ...r, ...r, ...q, ...s], 'rubber', 0x2b2e33);
    if (i % 5) continue;
    // Chevrons the way it runs.
    for (const side of [1, -1]) {
      const [u, v, x, y] = [at(i + 3, 0, 0.007), at(i + 4, 0, 0.007), at(i, side * w * 0.8, 0.007), at(i + 1, side * w * 0.8, 0.007)];
      b.tris(side > 0 ? [...u, ...v, ...x, ...x, ...v, ...y] : [...u, ...x, ...v, ...v, ...x, ...y], 'glow', colour);
    }
  }
}

/** Painted lines where the road lies on the ground. */
function addLines(b: Batch, track: CompiledTrack, colour: number): void {
  const m = track.centre.length;
  const pos: number[] = [];
  const stroke = (i: number, off: number) => {
    const at = (j: number, o: number) => {
      const p = across(track, j, o);
      return [p[0], track.ground ? levelAt(track, j, o) + 0.016 : 0.0046, -p[1]] as const;
    };
    const [p, q, u, v] = [at(i, off + 0.03), at(i, off - 0.03), at(i + 1, off + 0.03), at(i + 1, off - 0.03)];
    pos.push(...p, ...q, ...u, ...u, ...q, ...v);
  };
  for (let i = 0; i < m; i++) {
    if ((track.ground ? !laid(track, i) : Math.max(track.height[i] as number, track.height[(i + 1) % m] as number) > 0.001) || track.pit[i] || track.cutLeft[i] || track.cutRight[i]) continue;
    if (i % 12 < 6) stroke(i, 0);
    const h = track.half[i] as number;
    if (track.openLeft[i]) stroke(i, h - 0.08);
    if (track.openRight[i]) stroke(i, 0.08 - h);
  }
  b.tris(pos, 'plain', colour);
}

/**
 * A looping: a band that winds once round and one lane to the left, with an edge on both sides, on four legs. `down` takes the
 * half that leads down again: seen from beside, it stands between the view and the car on it.
 */
export function addLoop(b: Batch, track: CompiledTrack, l: CompiledTrack['loops'][number], { colour, back }: NonNullable<Makeshift['loop']>, down: Batch = b): void {
  const n = 40;
  const wide = l.lane / 2 - 0.02;
  const ground = track.height[l.sample] as number;
  /** A point of the band: round the loop, sideways, and inwards from its surface. */
  const at = (j: number, side: number, inner: number): readonly [number, number, number] => {
    const a = (j / n) * 2 * Math.PI;
    const r = l.radius + 0.012 - inner;
    const ahead = r * Math.sin(a);
    const left = -l.lane / 2 + (l.lane * j) / n + side;
    return [l.x + l.dir[0] * ahead - l.dir[1] * left, ground + l.radius + 0.012 - r * Math.cos(a), -(l.y + l.dir[1] * ahead + l.dir[0] * left)];
  };
  const quad = (p: readonly number[], q: readonly number[], u: readonly number[], v: readonly number[], paint: number, tone = 1) => part.tris([...p, ...q, ...u, ...u, ...q, ...v, ...p, ...u, ...q, ...u, ...v, ...q], 'gloss', paint, () => tone);
  let part = b;
  for (let j = 0; j < n; j++) {
    if (j === n / 2) part = down;
    quad(at(j, wide, 0), at(j, -wide, 0), at(j + 1, wide, 0), at(j + 1, -wide, 0), colour, j % 4 < 2 ? 1 : 0.9);
    quad(at(j, wide, -0.05), at(j, -wide, -0.05), at(j + 1, wide, -0.05), at(j + 1, -wide, -0.05), back, 0.9);
    for (const s of [wide, -wide]) {
      quad(at(j, s, 0.11), at(j, s, -0.05), at(j + 1, s, 0.11), at(j + 1, s, -0.05), back);
      // An arrow of light patches shows the way round.
      if (j % 8 === 4) quad(at(j, s * 0.5, 0.004), at(j, 0, 0.004), at(j + 1.6, s * 0.5, 0.004), at(j + 3, 0, 0.004), 0xffffff);
    }
  }
  for (const j of [n / 4, (3 * n) / 4])
    for (const s of [wide + 0.09, -wide - 0.09]) {
      const [x, , z] = at(j, s, -0.06);
      b.add(bar([x, 0, z], [x, ground + l.radius * 1.05, z], 0.035, 8), 'metal', 0x8d949b);
      b.add(bar([x, ground + l.radius * 0.98, z], at(j, s * 0.8, -0.05), 0.03, 8), 'metal', 0x8d949b);
    }
}

/** Two posts, a string between them with paper pennants, and a start line of short pieces of tape. */
function addStart(b: Batch, track: CompiledTrack, make: Makeshift): void {
  // On the land its gate reaches far beside the road: the line does not.
  const [l, r] = [track.left[0] as Vec2, track.right[0] as Vec2];
  const g = track.ground ? { ax: l[0], ay: l[1], bx: r[0], by: r[1] } : track.gates[0];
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
      b.within({ at: [c[0], (track.ground ? groundZ(track.ground, c[0], c[1]) + 0.016 : (track.height[0] as number) + 0.003), -c[1]], turn: [0, Math.atan2(t[1], t[0]) + (hash(i, row, 31) - 0.5) * 0.14, 0] }, () => b.add(new BoxGeometry(s * 0.96, 0.002, s * 0.98), 'plain', make.mark));
    }
  const reach = 0.2 / wide;
  const [p, q] = [at(-reach), at(1 + reach)];
  const base = track.height[0] as number;
  const h = make.post.h;
  [p, q].forEach((o, i) => b.within({ at: [o[0], track.ground ? groundZ(track.ground, o[0], o[1]) : base, -o[1]], turn: [0, i * 1.3, 0] }, () => put(b, { ...make.post, x: 0, y: 0 }, 40 + i)));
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

/** Everything of the track itself. `block` gives the batch for things in a square of the place, `wet` takes running water (default: all in one). */
export function addMakeshift(b: Batch, env: Environment & { readonly makeshift: Makeshift }, track: CompiledTrack, fine = true, block: () => Batch = () => b, wet: Batch = b, square?: (x: number, y: number) => Batch): Glass[] {
  const make = env.makeshift;
  // On the land a deck goes into the squares it crosses, in longer pieces.
  const spread: Spread | undefined = square && { to: square, stride: fine ? 2 : 4 };
  const glass = addRaised(b, track, make, undefined, undefined, undefined, spread);
  const ways = track.ways.map((w, k) => ({ track: w.track, make: { ...make, decks: [], bare: [], ...make.ways?.[k] }, from: w.from, to: w.to }));
  for (const w of ways) glass.push(...addRaised(b, w.track, w.make, w.from, w.to, UNDER, spread));
  for (let i = 0; i * BLOCK < env.area.w; i++)
    for (let j = 0; j * BLOCK < env.area.d; j++) {
      const here = (x: number, y: number) => Math.floor(x / BLOCK) === i && Math.floor(y / BLOCK) === j;
      const square = block();
      for (const o of [{ track, make }, ...ways]) if (o.make.border.length) addBorder(square, o.track, o.make, fine, here);
    }
  if (make.band !== undefined) addBand(b, track, make.band);
  else for (const o of [{ track, from: 0, to: track.centre.length }, ...ways]) addWater(wet, o.track, o.from, o.to, env.colours.surfaces.water ?? 0x8ec9de);
  addStart(b, track, make);
  if (make.loop) addDivider(b, track, make.loop.back);
  if (make.line !== undefined) addLines(b, track, make.line);
  // On the height of their own road: another way runs under a bed or over a pit.
  const standing = [...track.obstacles.map((o) => ({ ...o, z: track.height[o.sample] as number })), ...ways.flatMap((w) => w.track.obstacles.filter((o) => o.sample >= w.from && o.sample < w.to).map((o) => ({ ...o, z: w.track.height[o.sample] as number })))];
  standing.forEach((o, k) => {
    const things = make.obstacles?.[k] ?? [];
    b.within({ at: [o.x, o.z, -o.y] }, () => things.forEach((p, i) => b.within({ at: [p.x, p.z ?? 0, -p.y], turn: [0, p.rot ?? 0, 0] }, () => put(b, p, k * 31 + i))));
  });
  return glass;
}
