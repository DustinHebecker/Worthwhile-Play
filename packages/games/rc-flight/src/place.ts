/** A place as data (pure): ground, solids, wind, and what is only drawn. */
import { add, clamp, length, scale, sub, type Vec3 } from './math';
import { boundOf, distanceTo, normalAt, type Box, type Solid } from './solids';
import type { Gate } from './course';
import type { Look } from '@wp/scene3d/textures';

export type Paint = { readonly look: Look; readonly colour: number };
export interface Thing extends Paint {
  readonly solid: Solid;
  /** Drawn elsewhere (tree crowns, bark) or as itself. */
  readonly draw?: 'crown' | 'fir' | 'rock';
  /** A box whose top one can land on. */
  readonly deck?: true;
  /** Only drawn, nothing to hit: smoke. */
  readonly soft?: true;
}
/** Something that moves by the flight's clock, so that a saved flight finds it where it was. */
export interface Mover {
  readonly id: string;
  /** Its parts, as seen from its own middle, front along +x. */
  readonly things: readonly Thing[];
  /** Where it is after so many seconds; null = not here. */
  readonly pose: (seconds: number) => { readonly p: Vec3; readonly h: number } | null;
  /** Rolls on rails: heard from afar, and it whistles when this number changes. */
  readonly rail?: (seconds: number) => number;
}
/** Something flat on the ground: a road, a field, rails. */
export interface Strip extends Paint {
  readonly points: readonly (readonly [number, number])[];
  readonly width: number;
  /** Fixed height instead of the ground's, m. */
  readonly z?: number;
  /** Length of dashes and gaps, m. */
  readonly dash?: number;
}
export interface PlaceDef {
  readonly id: string;
  /** Size of the flying area: x and y from −half to half; beyond it the aircraft is turned back. */
  readonly half: readonly [number, number];
  readonly ceiling: number;
  readonly ground: (x: number, y: number) => number;
  /** Level of open water, m; ground below it is under water. */
  readonly water: number;
  readonly things: readonly Thing[];
  readonly movers?: readonly Mover[];
  readonly strips?: readonly Strip[];
  /** Open water to the horizon instead of a river. */
  readonly sea?: true;
  /** Middle of the rings on a deck in which one is asked to land. */
  readonly target?: Vec3;
  /** Mean wind and gust strength, m/s. */
  readonly wind: Vec3;
  readonly gust: number;
  /** Gates in their order, for timed flights and races. */
  readonly course: readonly Gate[];
  /** Raised when gates move: times flown before cannot be compared. (Another number or order of gates also needs a new state version.) */
  readonly edition: number;
  /** Narrow ways through things, for stunt flying; they count in both directions. */
  readonly passages: readonly Gate[];
  /** Viewpoint of its picture in the menu. */
  readonly view: { readonly from: Vec3; readonly to: Vec3 };
  /** Where the pilot stands, and where the aircraft is thrown: position and heading. */
  readonly pilot: readonly [number, number];
  /** Foot of the wind sock, if not beside the pilot. */
  readonly sock?: readonly [number, number];
  readonly start: { readonly p: Vec3; readonly h: number };
}

interface Entry {
  readonly thing: Thing;
  readonly at: Vec3;
  readonly r: number;
}
const CELL = 12;
const cache = new WeakMap<PlaceDef, { readonly all: readonly Entry[]; readonly cells: ReadonlyMap<string, readonly Entry[]> }>();
/** Solids by squares of the ground plan, so that only what is near is looked at. */
function indexOf(place: PlaceDef) {
  const known = cache.get(place);
  if (known) return known;
  const all = place.things.filter((t) => !t.soft).map((thing) => ({ thing, ...boundOf(thing.solid) }));
  const cells = new Map<string, Entry[]>();
  for (const e of all) {
    const [i0, i1] = [Math.floor((e.at[0] - e.r - REACH) / CELL), Math.floor((e.at[0] + e.r + REACH) / CELL)];
    const [j0, j1] = [Math.floor((e.at[1] - e.r - REACH) / CELL), Math.floor((e.at[1] + e.r + REACH) / CELL)];
    for (let i = i0; i <= i1; i++)
      for (let j = j0; j <= j1; j++) {
        const key = `${i},${j}`;
        const list = cells.get(key);
        if (list) list.push(e);
        else cells.set(key, [e]);
      }
  }
  const index = { all, cells };
  cache.set(place, index);
  return index;
}
/** Solids farther away than this are not reported, m. */
export const REACH = 4;

/** A mover's parts and a ball around all of them. */
const bodies = new WeakMap<Mover, { readonly parts: readonly Entry[]; readonly r: number }>();
function bodyOf(m: Mover) {
  let b = bodies.get(m);
  if (!b) {
    const parts = m.things.filter((t) => !t.soft).map((thing) => ({ thing, ...boundOf(thing.solid) }));
    b = { parts, r: parts.reduce((far, e) => Math.max(far, length(e.at) + e.r), 0) };
    bodies.set(m, b);
  }
  return b;
}

export interface Near {
  readonly d: number;
  /** Direction away from its surface. */
  readonly normal: () => Vec3;
}
/** The nearest solid within `REACH` of a point, if any. `seconds`: the flight's clock, for what moves. */
export function nearest(place: PlaceDef, p: Vec3, seconds = 0): Near | null {
  let best: Near | null = null;
  for (const e of indexOf(place).cells.get(`${Math.floor(p[0] / CELL)},${Math.floor(p[1] / CELL)}`) ?? []) {
    const far = length(sub(p, e.at)) - e.r;
    if (far > (best?.d ?? REACH)) continue;
    const d = distanceTo(e.thing.solid, p);
    if (d < (best?.d ?? REACH)) best = { d, normal: () => normalAt(e.thing.solid, p) };
  }
  return nearestMover(place, p, seconds, best);
}
/** The same for what moves only; `than`: something already known to be that near. */
export function nearestMover(place: PlaceDef, p: Vec3, seconds: number, than: Near | null = null): Near | null {
  let best = than;
  for (const m of place.movers ?? []) {
    const at = m.pose(seconds);
    if (!at) continue;
    const { parts, r } = bodyOf(m);
    const way = sub(p, at.p);
    if (length(way) - r > (best?.d ?? REACH)) continue;
    const [c, n] = [Math.cos(at.h), Math.sin(at.h)];
    const own: Vec3 = [way[0] * c + way[1] * n, way[1] * c - way[0] * n, way[2]];
    for (const e of parts) {
      const d = distanceTo(e.thing.solid, own);
      if (d >= (best?.d ?? REACH)) continue;
      best = {
        d,
        normal: () => {
          const [x, y, z] = normalAt(e.thing.solid, own);
          return [x * c - y * n, x * n + y * c, z];
        }
      };
    }
  }
  return best;
}

const deckLists = new WeakMap<PlaceDef, readonly Box[]>();
function decksOf(place: PlaceDef): readonly Box[] {
  let list = deckLists.get(place);
  if (!list) {
    list = place.things.flatMap((t) => (t.deck && t.solid.kind === 'box' ? [t.solid] : []));
    deckLists.set(place, list);
  }
  return list;
}
/** How far below a deck's surface something still counts as standing on it, m. */
const STEP = 0.25;
/** Height of the deck under a point, if there is one. */
export function deckAt(place: PlaceDef, x: number, y: number, z: number): number | null {
  let top: number | null = null;
  for (const b of decksOf(place)) {
    const [dx, dy] = [x - b.at[0], y - b.at[1]];
    const [c, n] = [Math.cos(b.yaw ?? 0), Math.sin(b.yaw ?? 0)];
    if (Math.abs(dx * c + dy * n) > b.half[0] || Math.abs(dy * c - dx * n) > b.half[1]) continue;
    const h = b.at[2] + b.half[2];
    if (z >= h - STEP && h > (top ?? -Infinity)) top = h;
  }
  return top;
}
/** Height of ground or water, and with a height `z` also of the deck below it. */
export const floorAt = (place: PlaceDef, x: number, y: number, z?: number): number => Math.max(place.water, place.ground(x, y), z === undefined ? -Infinity : (deckAt(place, x, y, z) ?? -Infinity));
/** Water right below, no deck between. */
export const overWater = (place: PlaceDef, x: number, y: number, z?: number): boolean => place.ground(x, y) < place.water && (z === undefined || deckAt(place, x, y, z) === null);
/** Where the pilot's feet are. */
export const pilotAt = (place: PlaceDef): Vec3 => [...place.pilot, floorAt(place, ...place.pilot, 999)];

/** Free space around a point, up to `REACH`. */
export const clearance = (place: PlaceDef, p: Vec3, seconds = 0): number => Math.min(REACH, p[2] - floorAt(place, p[0], p[1]), nearest(place, p, seconds)?.d ?? REACH);

/** Is the straight way from `p` along `dir` free for `far` metres, with `room` to spare? */
export function wayFree(place: PlaceDef, p: Vec3, dir: Vec3, far: number, room: number, seconds = 0): boolean {
  for (let s = 0; s <= far; s += room) if (clearance(place, add(p, dir, s), seconds) < room) return false;
  return true;
}

/** Wind at a point: a steady part, weaker near the ground, with gusts that come from the seed and the flight's clock. */
export function windAt(place: PlaceDef, p: Vec3, seconds: number, seed: number): Vec3 {
  const high = clamp((p[2] - floorAt(place, p[0], p[1])) / 6, 0, 1);
  const a = (seed % 1009) * 0.37;
  const g = 0.6 * Math.sin(seconds * 0.71 + a) + 0.4 * Math.sin(seconds * 1.73 + a * 2.3);
  const lift = 0.5 * Math.sin(seconds * 0.93 + a * 1.7 + p[0] * 0.05);
  const mean = length(place.wind) || 1;
  const w = scale(place.wind, (0.4 + 0.6 * high) * (1 + (place.gust / mean) * g));
  return [w[0], w[1], w[2] + place.gust * lift * high * 0.6];
}
