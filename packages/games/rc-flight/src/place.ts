/** A place as data (pure): ground, solids, wind, and what is only drawn. */
import { add, attitude, axesOf, clamp, dot, length, scale, sub, type Vec3 } from './math';
import { boundOf, distanceTo, extentOf, normalAt, type Box, type Solid } from './solids';
import { heightAt, nearRock, type Lamp, type Rock } from './rock';
import type { Gate } from './course';
import type { Look } from '@wp/scene3d/textures';

export type Paint = { readonly look: Look; readonly colour: number };
export interface Thing extends Paint {
  readonly solid: Solid;
  /** Drawn elsewhere (tree crowns, bark) or as itself. */
  readonly draw?: 'crown' | 'fir' | 'rock' | 'palm' | 'drip' | 'pillar' | 'stump' | 'crystal';
  /** One sees through it: panes of a glass house. */
  readonly clear?: true;
  /** A box whose top one can land on. */
  readonly deck?: true;
  /** Not drawn with the place: something else draws it, as it may be gone later. */
  readonly apart?: true;
  /** Only drawn, nothing to hit: smoke. */
  readonly soft?: true;
}
/** The opening of a cave: its foot, the way in, half its width and its height. */
export interface Mouth {
  readonly p: Vec3;
  readonly h: number;
  readonly half: number;
  readonly high: number;
}
/** Where a mover is: its middle, heading, and if it leans its pitch (nose up) and roll about its own front. */
export interface Pose {
  readonly p: Vec3;
  readonly h: number;
  readonly pitch?: number;
  readonly roll?: number;
}
/** Its own x, y and z as directions in the place. */
export const axesAt = (at: Pose) => axesOf(attitude(at.h, at.pitch ?? 0, at.roll ?? 0));

/** Something that moves by the flight's clock, so that a saved flight finds it where it was. */
export interface Mover {
  readonly id: string;
  /** Its parts, as seen from its own middle, front along +x. */
  readonly things: readonly Thing[];
  /** Where it is after so many seconds; null = not here. */
  readonly pose: (seconds: number) => Pose | null;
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
  /** Water anywhere in the area, not only along its middle. */
  readonly lake?: true;
  /** Open water to the horizon instead of a river. */
  readonly sea?: true;
  /** Middle of the rings on a deck in which one is asked to land. */
  readonly target?: Vec3;
  /** Where grass grows, if not everywhere on land. */
  readonly green?: (x: number, y: number) => boolean;
  /** Share of the wind that reaches a point, 0 … 1: walls and streets. */
  readonly shelter?: (p: Vec3) => number;
  /** Air that rises (or sinks) at a point by the shape of the land, m/s. */
  readonly rise?: (p: Vec3) => number;
  /** A hill with caves in it, standing on the ground, and what lights them. */
  readonly rock?: Rock;
  readonly lamps?: readonly Lamp[];
  readonly mouths?: readonly Mouth[];
  /** Patches of mist, only drawn: middle, height, radius. */
  readonly mist?: readonly (readonly [number, number, number, number])[];
  /** The ground is covered with snow, and more is falling. */
  readonly snow?: true;
  /** Share of bare rock and gravel on the ground, 0 … 1, in the colour of steep ground. */
  readonly bare?: (x: number, y: number) => number;
  /** Colour of steep ground, if it is not earth. */
  readonly stone?: number;
  /** Middle of the wide circle flown after the last gate, if the start is no free place for it. */
  readonly round?: Vec3;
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

/** Width of the clear strip along the edge of every area, m: whoever is turned round there meets nothing. As wide again it goes on outside. */
export const BELT = 40;
/** Posts with a balloon along the edge, so that one sees where the area ends: where they stand. Only drawn. */
export function borderOf(place: PlaceDef): readonly (readonly [number, number])[] {
  const [X, Y] = place.half;
  const side = (half: number): number[] => {
    const n = Math.round((2 * half) / 28);
    return Array.from({ length: n }, (_, i) => -half + (2 * half * i) / n);
  };
  return [...side(X).flatMap((x) => [[x, -Y], [-x, Y]] as const), ...side(Y).flatMap((y) => [[X, y], [-X, -y]] as const)];
}

/** A thing that stands still, with its extent: most of what is near in the plan is far above or below. */
interface Fixed {
  readonly thing: Thing;
  readonly box: ReturnType<typeof extentOf>;
}
interface Entry {
  readonly thing: Thing;
  readonly at: Vec3;
  readonly r: number;
}
const CELL = 12;
const cache = new WeakMap<PlaceDef, { readonly all: readonly Fixed[]; readonly cells: ReadonlyMap<string, readonly Fixed[]> }>();
/** Solids by squares of the ground plan, so that only what is near is looked at. */
function indexOf(place: PlaceDef) {
  const known = cache.get(place);
  if (known) return known;
  const all = place.things.filter((t) => !t.soft).map((thing): Fixed => ({ thing, box: extentOf(thing.solid) }));
  const cells = new Map<string, Fixed[]>();
  for (const e of all) {
    const [[x0, x1], [y0, y1]] = e.box;
    const [i0, i1] = [Math.floor((x0 - REACH) / CELL), Math.floor((x1 + REACH) / CELL)];
    const [j0, j1] = [Math.floor((y0 - REACH) / CELL), Math.floor((y1 + REACH) / CELL)];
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
interface Moving {
  readonly parts: readonly Entry[];
  readonly r: number;
  /** Where it was found last: asked for many points at the same moment. */
  seconds: number;
  at: { readonly pose: Pose; readonly axes: ReturnType<typeof axesOf> } | null;
}
const bodies = new WeakMap<Mover, Moving>();
function bodyOf(m: Mover) {
  let b = bodies.get(m);
  if (!b) {
    const parts = m.things.filter((t) => !t.soft).map((thing) => ({ thing, ...boundOf(thing.solid) }));
    b = { parts, r: parts.reduce((far, e) => Math.max(far, length(e.at) + e.r), 0), seconds: Number.NaN, at: null };
    bodies.set(m, b);
  }
  return b;
}

export interface Near {
  readonly d: number;
  /** Direction away from its surface. */
  readonly normal: () => Vec3;
  /** Ground on top of a hill: touching it is a landing. */
  readonly top?: true;
}
/** The nearest solid within `REACH` of a point, if any. `seconds`: the flight's clock, for what moves. */
export function nearest(place: PlaceDef, p: Vec3, seconds = 0): Near | null {
  let best: Near | null = null;
  const rock = place.rock ? nearRock(place.rock, p) : null;
  if (rock && rock.d < REACH) best = { d: rock.d, normal: () => rock.normal, ...(rock.top && rock.d > -STEP ? { top: true as const } : {}) };
  for (const e of indexOf(place).cells.get(`${Math.floor(p[0] / CELL)},${Math.floor(p[1] / CELL)}`) ?? []) {
    const reach = best?.d ?? REACH;
    const [[x0, x1], [y0, y1], [z0, z1]] = e.box;
    if (p[2] < z0 - reach || p[2] > z1 + reach || p[0] < x0 - reach || p[0] > x1 + reach || p[1] < y0 - reach || p[1] > y1 + reach) continue;
    const d = distanceTo(e.thing.solid, p);
    if (d < (best?.d ?? REACH)) best = { d, normal: () => normalAt(e.thing.solid, p) };
  }
  return nearestMover(place, p, seconds, best);
}
/** The same for what moves only; `than`: something already known to be that near. */
export function nearestMover(place: PlaceDef, p: Vec3, seconds: number, than: Near | null = null): Near | null {
  let best = than;
  for (const m of place.movers ?? []) {
    // What is only drawn, gulls and ropes, need not even be placed.
    const body = bodyOf(m);
    const { parts, r } = body;
    if (!parts.length) continue;
    if (body.seconds !== seconds) {
      const pose = m.pose(seconds);
      body.seconds = seconds;
      body.at = pose && { pose, axes: axesAt(pose) };
    }
    if (!body.at) continue;
    const { pose, axes } = body.at;
    const way = sub(p, pose.p);
    if (length(way) - r > (best?.d ?? REACH)) continue;
    const own: Vec3 = [dot(way, axes.f), dot(way, axes.l), dot(way, axes.u)];
    for (const e of parts) {
      if (length(sub(own, e.at)) - e.r > (best?.d ?? REACH)) continue;
      const d = distanceTo(e.thing.solid, own);
      if (d >= (best?.d ?? REACH)) continue;
      best = {
        d,
        normal: () => {
          const [x, y, z] = normalAt(e.thing.solid, own);
          return add(add(scale(axes.f, x), axes.l, y), axes.u, z);
        }
      };
    }
  }
  return best;
}

interface Deck {
  readonly box: Box;
  /** Extent in the plan, height of the top, cosine and sine of its turn. */
  readonly x: readonly [number, number];
  readonly y: readonly [number, number];
  readonly top: number;
  readonly c: number;
  readonly n: number;
}
const deckMaps = new WeakMap<PlaceDef, ReadonlyMap<string, readonly Deck[]>>();
/** Decks by squares of the ground plan: a port has hundreds of them, one is never above more than a few. */
function decksAt(place: PlaceDef, x: number, y: number): readonly Deck[] {
  let map = deckMaps.get(place) as Map<string, Deck[]> | undefined;
  if (!map) {
    map = new Map();
    for (const { deck, solid: box } of place.things) {
      if (!deck || box.kind !== 'box') continue;
      const [ex, ey] = extentOf(box);
      const d: Deck = { box, x: ex, y: ey, top: box.at[2] + box.half[2], c: Math.cos(box.yaw ?? 0), n: Math.sin(box.yaw ?? 0) };
      for (let i = Math.floor(ex[0] / CELL); i <= Math.floor(ex[1] / CELL); i++)
        for (let k = Math.floor(ey[0] / CELL); k <= Math.floor(ey[1] / CELL); k++) {
          const list = map.get(`${i},${k}`);
          if (list) list.push(d);
          else map.set(`${i},${k}`, [d]);
        }
    }
    deckMaps.set(place, map);
  }
  return map.get(`${Math.floor(x / CELL)},${Math.floor(y / CELL)}`) ?? [];
}
/** How far below a deck's surface something still counts as standing on it, m. */
const STEP = 0.25;
/** Height of the deck under a point, if there is one. */
export function deckAt(place: PlaceDef, x: number, y: number, z: number): number | null {
  let top: number | null = null;
  for (const d of decksAt(place, x, y)) {
    if (z < d.top - STEP || d.top <= (top ?? -Infinity) || x < d.x[0] || x > d.x[1] || y < d.y[0] || y > d.y[1]) continue;
    const [dx, dy] = [x - d.box.at[0], y - d.box.at[1]];
    if (Math.abs(dx * d.c + dy * d.n) <= d.box.half[0] && Math.abs(dy * d.c - dx * d.n) <= d.box.half[1]) top = d.top;
  }
  return top;
}
/** Height of the hill's top under a point, if it is not below or inside it. */
export function hillAt(place: PlaceDef, x: number, y: number, z: number): number | null {
  const top = place.rock ? heightAt(place.rock, 'over', x, y) : null;
  if (!top || top[0] <= 0.05 || z < top[0] - STEP) return null;
  // Not where a cave comes out into the open.
  return (heightAt(place.rock!, 'under', x, y)?.[0] ?? 0) >= top[0] ? null : top[0];
}
/** Height of ground or water, and with a height `z` also of the deck or the hill below it. */
export const floorAt = (place: PlaceDef, x: number, y: number, z?: number): number => Math.max(place.water, place.ground(x, y), z === undefined ? -Infinity : Math.max(deckAt(place, x, y, z) ?? -Infinity, hillAt(place, x, y, z) ?? -Infinity));
/** Water right below, no deck between. */
export const overWater = (place: PlaceDef, x: number, y: number, z?: number): boolean => place.ground(x, y) < place.water && (z === undefined || (deckAt(place, x, y, z) === null && hillAt(place, x, y, z) === null));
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
  const open = place.shelter?.(p) ?? 1;
  return [w[0] * open, w[1] * open, (w[2] + place.gust * lift * high * 0.6) * open + (place.rise?.(p) ?? 0)];
}
