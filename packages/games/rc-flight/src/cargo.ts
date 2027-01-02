/**
 * Loads (pure): what stands about, what hangs on an aircraft, falls, or comes down on a parachute; the rope of a winch, which swings; the modules of the
 * crane helicopter. Simplified: a load weighs on its aircraft only a little. Everything follows the flight's ticks, so a stored flight finds it where it was.
 */
import { isArrayOf, isInt, isOneOf, isRecord } from '@wp/game-core';
import { add, axesOf, clamp, headingOf, length, scale, sub, type Vec3 } from './math';
import { DT, type Body } from './physics';
import { floorAt, nearest, nearestMover, overWater, type PlaceDef } from './place';
import type { PlaneSpec } from './planes';

export const ITEM_KINDS = ['parcel', 'food', 'medicine', 'bulb', 'crate', 'beam', 'pot', 'buoy', 'lamp', 'bomb', 'charge', 'generator', 'box', 'tank', 'winch'] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];
/** Modules: they fit the frame of the crane helicopter, and only that. */
export const PODS = ['box', 'tank', 'winch'] as const;
export type Pod = (typeof PODS)[number];
export const isPod = (k: ItemKind): k is Pod => isOneOf(k, PODS);

export interface ItemSpec {
  /** Half its length, width and height, m. */
  readonly half: Vec3;
  /** 1 a parcel … 4 what only the strongest lift. */
  readonly weight: 1 | 2 | 3 | 4;
  /** Hardest touch it survives, m/s. */
  readonly bears?: number;
  /** Water carries it. */
  readonly floats?: true;
}
export const ITEMS: Readonly<Record<ItemKind, ItemSpec>> = {
  parcel: { half: [0.24, 0.19, 0.16], weight: 1 },
  food: { half: [0.24, 0.24, 0.1], weight: 1, bears: 4 },
  medicine: { half: [0.23, 0.17, 0.14], weight: 1 },
  bulb: { half: [0.18, 0.18, 0.24], weight: 1, bears: 1.6 },
  crate: { half: [0.36, 0.28, 0.26], weight: 2 },
  beam: { half: [1.5, 0.1, 0.1], weight: 3 },
  pot: { half: [0.24, 0.24, 0.32], weight: 2, bears: 2.5 },
  buoy: { half: [0.26, 0.26, 0.36], weight: 2, floats: true },
  lamp: { half: [0.16, 0.16, 0.21], weight: 1, bears: 3 },
  bomb: { half: [0.55, 0.19, 0.19], weight: 3, bears: 1.6 },
  charge: { half: [0.22, 0.16, 0.13], weight: 1 },
  generator: { half: [0.5, 0.3, 0.32], weight: 4, bears: 3.5 },
  // They fit between the legs of the crane helicopter.
  box: { half: [0.34, 0.14, 0.095], weight: 4 },
  tank: { half: [0.3, 0.13, 0.09], weight: 4 },
  winch: { half: [0.2, 0.11, 0.06], weight: 4 }
};

/** rest: stands (or swims). hung: on the rope, in the clamp, in the hatch, or in the crane's frame. fall, chute: on its way down. */
export const ITEM_STATES = ['rest', 'hung', 'fall', 'chute'] as const;
export interface Item {
  readonly kind: ItemKind;
  /** Its middle, speed and heading. */
  readonly p: Vec3;
  readonly v: Vec3;
  readonly h: number;
  readonly at: (typeof ITEM_STATES)[number];
  /** Where a new one stands if it is lost: in deep water, broken, or far outside. */
  readonly home: readonly [number, number, number, number];
}
export const itemAt = (kind: ItemKind, p: Vec3, h = 0): Item => ({ kind, p, v: [0, 0, 0], h, at: 'rest', home: [...p, h] });

/** Rope, hook and what hangs there. `rope` is its length now, `down` where it goes; `hook` its free end. */
export interface Hoist {
  readonly rope: number;
  readonly down: boolean;
  readonly hook: Vec3;
  readonly swing: Vec3;
  /** Index of the load that is carried, or −1; and of the module in the crane's frame, or −1. */
  readonly held: number;
  readonly pod: number;
}

/** hatch: aeroplanes drop what is aboard. clamp: drones. winch: helicopters. frame: the crane helicopter, which does what its module does. */
const CLAMPS: readonly string[] = ['camdrone', 'racedrone'];
export type Carry = 'hatch' | 'clamp' | 'winch' | 'frame' | 'none';
export const carryOf = (s: PlaneSpec): Carry => (!s.rotor ? 'hatch' : s.id === 'crane' ? 'frame' : s.tank ? 'none' : CLAMPS.includes(s.id) ? 'clamp' : 'winch');
/** What it does with a module in its frame. */
export const worksAs = (s: PlaneSpec, pod: ItemKind | null): Carry => (carryOf(s) === 'frame' ? (pod === 'winch' ? 'winch' : 'none') : carryOf(s));
/** Heaviest load it lifts. */
const LIFT: Readonly<Record<string, number>> = { tandem: 3, synchro: 3, seacopter: 3, crane: 4, hauler: 3, freighter: 4, camdrone: 1, racedrone: 1 };
export const liftOfPlane = (s: PlaneSpec): number => LIFT[s.id] ?? (s.rotor ? 2 : 1);

/** Rope hauled in and let out, a drone's clamp, and the hose of a tank, m. */
export const ROPE_IN = 0.35;
export const ROPE_OUT = 5;
export const CLAMP = 0.16;
export const HOSE_LONG = 2.5;
/** Speed of the winch, m/s. */
const REEL = 2.2;
/** Where the rope begins: this far below the aircraft's middle, m. */
const BELLY = 0.12;
export const NO_HOIST: Hoist = { rope: CLAMP, down: false, hook: [0, 0, 0], swing: [0, 0, 0], held: -1, pod: -1 };
export const beginOf = (b: Pick<Body, 'p' | 'q'>): Vec3 => add(b.p, axesOf(b.q).u, -BELLY);

/** How long its rope wants to be: none for what has none. */
export function ropeWanted(s: PlaneSpec, h: Pick<Hoist, 'down'>, pod: ItemKind | null): number {
  const works = worksAs(s, pod);
  if (works === 'winch') return h.down ? ROPE_OUT : ROPE_IN;
  return s.rotor && (s.tank || pod === 'tank') ? HOSE_LONG : CLAMP;
}

/** Air slows what swings, 1/s. */
const AIR = 0.55;
/** One tick of the rope: its free end falls, and the rope pulls it back onto a ball around where it begins. */
export function swingOn(s: PlaneSpec, body: Body, h: Hoist, items: readonly Item[], place: PlaceDef, wind: Vec3, seconds: number): Hoist {
  const pod = items[h.pod]?.kind ?? null;
  const want = ropeWanted(s, h, pod);
  const rope = h.rope + clamp(want - h.rope, -REEL * DT, REEL * DT);
  const from = beginOf(body);
  const load = items[h.held];
  // Below the hook there is the load, and it must not go into the ground.
  const deep = load ? 2 * ITEMS[load.kind].half[2] : 0.04;
  let v = add(h.swing, [0, 0, -9.81], DT);
  v = add(v, sub(h.swing, wind), -AIR * DT);
  let p = add(h.hook, v, DT);
  const way = sub(p, from);
  const far = length(way);
  if (far > rope || far < 1e-6) p = far < 1e-6 ? add(from, [0, 0, -rope]) : add(from, way, rope / far);
  const floor = floorAt(place, p[0], p[1], p[2]) + deep;
  const down = p[2] < floor;
  if (down) p = [p[0], p[1], floor];
  const hit = load ? nearest(place, add(p, [0, 0, -deep / 2]), seconds) : null;
  const room = load ? Math.min(0.3, ITEMS[load.kind].half[1]) : 0;
  if (hit && hit.d < room) p = add(p, hit.normal(), room - hit.d);
  // Speed is what it really moved; on the ground it stops sliding soon.
  const moved = scale(sub(p, h.hook), 1 / DT);
  const calm = down ? Math.exp(-6 * DT) : 1;
  // Jumps (a new flight, set back) do not hurl it.
  const fast = length(moved);
  return { ...h, rope, hook: p, swing: fast > 40 ? [0, 0, 0] : [moved[0] * calm, moved[1] * calm, moved[2]] };
}
/** The rope straight down below an aircraft: after a throw, when it is set back, when a flight begins. */
export const hangs = (body: Pick<Body, 'p' | 'q'>, h: Hoist): Hoist => ({ ...h, hook: add(beginOf(body), [0, 0, -h.rope]), swing: [0, 0, 0] });

/** Loads it could take as it is now: strong enough, nothing held yet, and the right gear for it. */
export function fitting(s: PlaneSpec, h: Hoist, items: readonly Item[]): readonly boolean[] {
  const works = worksAs(s, items[h.pod]?.kind ?? null);
  return items.map((i) => h.held < 0 && ITEMS[i.kind].weight <= liftOfPlane(s) && (isPod(i.kind) ? carryOf(s) === 'frame' && h.pod < 0 : works !== 'none'));
}

/** How near hook, clamp or frame must be to a load, across and above its top, m; and how slow, m/s. */
const ACROSS = 1.3;
const ABOVE = 1.5;
const SLOW = 2.5;
/** An aeroplane takes what stands beside it, m. */
const BESIDE = 4;
const topOf = (i: Item): Vec3 => add(i.p, [0, 0, ITEMS[i.kind].half[2]]);

/** The load that could be taken now, or −1. */
export function withinReach(s: PlaneSpec, body: Body, ground: boolean, h: Hoist, items: readonly Item[]): number {
  const pod = items[h.pod]?.kind ?? null;
  const works = worksAs(s, pod);
  const slow = length(body.v) < SLOW;
  let best = -1;
  let least = Infinity;
  items.forEach((it, i) => {
    if (it.at !== 'rest' || ITEMS[it.kind].weight > liftOfPlane(s)) return;
    let d: number;
    if (isPod(it.kind)) {
      if (carryOf(s) !== 'frame' || h.pod >= 0 || h.held >= 0 || !slow) return;
      const way = sub(body.p, topOf(it));
      if (Math.hypot(way[0], way[1]) > ACROSS || way[2] < -0.2 || way[2] > ABOVE) return;
      d = length(way);
    } else {
      if (h.held >= 0) return;
      if (works === 'hatch') {
        if (!ground || !slow) return;
        d = length(sub(body.p, it.p));
        if (d > BESIDE) return;
      } else if (works === 'winch' || works === 'clamp') {
        const way = sub(h.hook, topOf(it));
        if (length(h.swing) > SLOW * 1.4 || Math.hypot(way[0], way[1]) > ACROSS || way[2] < -0.5 || way[2] > ABOVE) return;
        d = length(way);
      } else return;
    }
    if (d < least) [best, least] = [i, d];
  });
  return best;
}
/** A module is only set down low, m above where it will stand. */
const LOW = 1.6;
/** What the button for loads does now. */
export function grabOf(s: PlaneSpec, body: Body, ground: boolean, h: Hoist, items: readonly Item[], place: PlaceDef): 'take' | 'release' | null {
  if (h.held >= 0) return 'release';
  if (withinReach(s, body, ground, h, items) >= 0) return 'take';
  const pod = items[h.pod];
  if (!pod || length(body.v) > SLOW) return null;
  const under = add(pod.p, [0, 0, -ITEMS[pod.kind].half[2]]);
  return under[2] - floorAt(place, ...under) < LOW && !overWater(place, ...under) ? 'release' : null;
}
/** The button is pressed. */
export function grabbed(s: PlaneSpec, body: Body, ground: boolean, h: Hoist, items: readonly Item[], place: PlaceDef): { readonly hoist: Hoist; readonly items: readonly Item[] } {
  const what = grabOf(s, body, ground, h, items, place);
  const change = (i: number, part: Partial<Item>): readonly Item[] => items.map((it, k) => (k === i ? { ...it, ...part } : it));
  if (what === 'take') {
    const i = withinReach(s, body, ground, h, items);
    return { hoist: isPod(items[i]!.kind) ? { ...h, pod: i } : { ...h, held: i }, items: change(i, { at: 'hung' }) };
  }
  if (what !== 'release') return { hoist: h, items };
  const i = h.held >= 0 ? h.held : h.pod;
  const it = items[i]!;
  const v = h.held >= 0 && worksAs(s, items[h.pod]?.kind ?? null) !== 'hatch' ? h.swing : body.v;
  return { hoist: h.held >= 0 ? { ...h, held: -1 } : { ...h, pod: -1 }, items: change(i, { at: 'fall', v, p: it.p }) };
}

/** Released higher than this above ground a load opens its parachute, m, and then sinks with it, m/s. */
export const CHUTE = 6;
export const CHUTE_SINK = 2.2;
/** What becomes of loads in one tick: `set` stands now, `lost` is gone and stands anew where it came from. */
export interface Dropped {
  readonly items: readonly Item[];
  readonly set: readonly number[];
  readonly lost: readonly number[];
}
/** One tick of everything that is carried or falls. */
export function loadsAfter(s: PlaneSpec, body: Body, h: Hoist, items: readonly Item[], place: PlaceDef, windAtItem: (p: Vec3) => Vec3, seconds: number): Dropped {
  if (items.every((i) => i.at === 'rest')) return { items, set: [], lost: [] };
  const set: number[] = [];
  const lost: number[] = [];
  const a = axesOf(body.q);
  const pod = items[h.pod]?.kind ?? null;
  const next = items.map((it, i): Item => {
    if (it.at === 'rest') return it;
    const spec = ITEMS[it.kind];
    const [, , tall] = spec.half;
    if (it.at === 'hung') {
      if (i !== h.held && i !== h.pod) return { ...it, at: 'fall' };
      const inside = i === h.pod || worksAs(s, pod) === 'hatch';
      // In the frame or the hatch it goes with the aircraft, on the rope it turns after it slowly.
      if (inside) return { ...it, p: i === h.pod ? add(body.p, a.u, -tall) : body.p, v: body.v, h: headingOf(a) };
      return { ...it, p: add(h.hook, [0, 0, -tall]), v: h.swing, h: headingOf(a) };
    }
    const gone = (): Item => {
      lost.push(i);
      const [x, y, z, head] = it.home;
      return { ...it, p: [x, y, z], v: [0, 0, 0], h: head, at: 'rest' };
    };
    const wind = windAtItem(it.p);
    const under = it.p[2] - tall - floorAt(place, ...it.p);
    const open = it.at === 'chute' || (under > CHUTE && it.v[2] < -1);
    let v: Vec3;
    if (open) {
      // The parachute takes the speed away within a second and lets the wind carry it.
      const k = 1 - Math.exp(-2.2 * DT);
      v = [it.v[0] + (wind[0] * 0.6 - it.v[0]) * k, it.v[1] + (wind[1] * 0.6 - it.v[1]) * k, it.v[2] + (-CHUTE_SINK - it.v[2]) * k];
    } else v = add(add(it.v, [0, 0, -9.81], DT), it.v, -0.12 * DT);
    let p = add(it.p, v, DT);
    const hit = nearest(place, p, seconds);
    const room = Math.min(0.25, spec.half[1]);
    if (hit && hit.d < room) {
      const n = hit.normal();
      p = add(p, n, room - hit.d);
      const into = -(v[0] * n[0] + v[1] * n[1] + v[2] * n[2]);
      if (into > (spec.bears ?? Infinity)) return gone();
      if (into > 0) v = add(v, n, into * 1.1);
      // On a roof or in a tree it stays, and can be fetched from there; on what moves it does not.
      if (n[2] > 0.5 && length(v) < 0.4 && nearestMover(place, p, seconds) === null) {
        set.push(i);
        return { ...it, p, v: [0, 0, 0], at: 'rest' };
      }
    }
    if (Math.abs(p[0]) > place.half[0] || Math.abs(p[1]) > place.half[1]) return gone();
    const floor = floorAt(place, ...p) + tall;
    if (p[2] > floor) return { ...it, p, v, at: open ? 'chute' : 'fall' };
    if (overWater(place, ...p) && !spec.floats) return gone();
    if (-v[2] > (spec.bears ?? Infinity)) return gone();
    set.push(i);
    return { ...it, p: [p[0], p[1], floor], v: [0, 0, 0], at: 'rest' };
  });
  return { items: next, set, lost };
}

/** How much a load on the rope pulls at its aircraft, as a change of speed in one tick. */
export function tug(body: Body, h: Hoist, items: readonly Item[]): Vec3 {
  const it = items[h.held];
  if (!it || h.rope < 1) return [0, 0, 0];
  const way = sub(h.hook, beginOf(body));
  if (length(way) < h.rope * 0.98) return [0, 0, 0];
  const k = (0.09 * ITEMS[it.kind].weight * 9.81 * DT) / h.rope;
  return [way[0] * k, way[1] * k, 0];
}

const isNum = (v: unknown, max: number): v is number => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= max;
const isVec = (v: unknown, max: number): boolean => Array.isArray(v) && v.length === 3 && v.every((c) => isNum(c, max));
/** Most loads a flight knows. */
export const MOST_ITEMS = 24;
export const isItems = (v: unknown): v is readonly Item[] =>
  isArrayOf(v, (i): i is Item => isRecord(i) && isOneOf(i.kind, ITEM_KINDS) && isOneOf(i.at, ITEM_STATES) && isVec(i.p, 1000) && isVec(i.v, 200) && isNum(i.h, 7) && Array.isArray(i.home) && i.home.length === 4 && i.home.every((c) => isNum(c, 1000))) && v.length <= MOST_ITEMS;
/** Hook and loads agree: what hangs hangs somewhere, and nothing hangs twice. */
export function isHoist(v: unknown, items: readonly Item[]): v is Hoist {
  if (!isRecord(v) || !isNum(v.rope, ROPE_OUT) || v.rope < 0 || typeof v.down !== 'boolean' || !isVec(v.hook, 1000) || !isVec(v.swing, 200)) return false;
  if (!isInt(v.held, -1, items.length - 1) || !isInt(v.pod, -1, items.length - 1)) return false;
  const [held, pod] = [items[v.held], items[v.pod]];
  if ((held && (held.at !== 'hung' || isPod(held.kind))) || (pod && (pod.at !== 'hung' || !isPod(pod.kind)))) return false;
  return items.every((i, k) => i.at !== 'hung' || k === v.held || k === v.pod);
}
