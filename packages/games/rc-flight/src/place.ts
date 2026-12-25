/** A place as data (pure): ground, solids, wind, and what is only drawn. */
import { add, clamp, length, scale, sub, type Vec3 } from './math';
import { boundOf, distanceTo, type Solid } from './solids';
import type { Gate } from './course';
import type { Look } from '@wp/scene3d/textures';

export type Paint = { readonly look: Look; readonly colour: number };
export interface Thing extends Paint {
  readonly solid: Solid;
  /** Drawn elsewhere (tree crowns, bark) or as itself. */
  readonly draw?: 'crown' | 'fir';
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
  const all = place.things.map((thing) => ({ thing, ...boundOf(thing.solid) }));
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

/** The nearest solid within `REACH` of a point, if any. */
export function nearest(place: PlaceDef, p: Vec3): { readonly solid: Solid; readonly d: number } | null {
  let best: { solid: Solid; d: number } | null = null;
  for (const e of indexOf(place).cells.get(`${Math.floor(p[0] / CELL)},${Math.floor(p[1] / CELL)}`) ?? []) {
    const far = length(sub(p, e.at)) - e.r;
    if (far > (best?.d ?? REACH)) continue;
    const d = distanceTo(e.thing.solid, p);
    if (d < (best?.d ?? REACH)) best = { solid: e.thing.solid, d };
  }
  return best;
}

/** Height of ground or water. */
export const floorAt = (place: PlaceDef, x: number, y: number): number => Math.max(place.water, place.ground(x, y));
export const overWater = (place: PlaceDef, x: number, y: number): boolean => place.ground(x, y) < place.water;

/** Free space around a point, up to `REACH`. */
export const clearance = (place: PlaceDef, p: Vec3): number => Math.min(REACH, p[2] - floorAt(place, p[0], p[1]), nearest(place, p)?.d ?? REACH);

/** Is the straight way from `p` along `dir` free for `far` metres, with `room` to spare? */
export function wayFree(place: PlaceDef, p: Vec3, dir: Vec3, far: number, room: number): boolean {
  for (let s = 0; s <= far; s += room) if (clearance(place, add(p, dir, s)) < room) return false;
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
