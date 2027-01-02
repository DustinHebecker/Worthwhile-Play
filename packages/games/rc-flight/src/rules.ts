/** A flight as plain JSON and its fixed step (pure). */
import { createRng, isArrayOf, isInt, isOneOf, isRecord, isUint32 } from '@wp/game-core';
import { GEAR, touch } from './contact';
import { crosses, gateAxis, LINE_STEPS, type Gate } from './course';
import { gearAfter, LEGS_DOWN, onBelly, type Legs } from './gear';
import { hovering, tiltAfter } from './hover';
import { FIGURES, follow, landed, NO_TRACE, noted, REASONS, type Figure, type Trace } from './figures';
import { add, attitude, axesOf, clamp, dot, headingOf, length, scale, sub, turn, wrapAngle, type Vec3 } from './math';
import { assisted, ASSISTS, DIVE_FREE, DT, fly, HZ, liftOf, NO_STICKS, START_LEVER, STEADY_CLIMB, SUBSTEPS, type Assist, type Body, type Sticks, type Surfaces } from './physics';
import { carryOf, grabbed, grabOf, hangs, isHoist, isItems, ITEMS, loadsAfter, NO_HOIST, ROPE_IN, ropeWanted, swingOn, tug, worksAs, type Hoist, type Item, type ItemKind } from './cargo';
import { clearance, floorAt, nearest, nearestMover, overWater, wayFree, type PlaceDef } from './place';
import { bridges } from './places/bridges';
import { canyon } from './places/canyon';
import { castle } from './places/castle';
import { cave } from './places/cave';
import { cliff } from './places/cliff';
import { palmhouse } from './places/palmhouse';
import { port } from './places/port';
import { quarry } from './places/quarry';
import { town } from './places/town';
import { winter } from './places/winter';
import { carrier } from './places/carrier';
import { fairground } from './places/fairground';
import { halls } from './places/halls';
import { courseLine, flyTo, PACE, SKILLS, steer, stranded, type Skill } from './pilot';
import { PLANE_IDS, planeOf, successorOf, type PlaneId, type PlaneSpec } from './planes';
import { aheadOf, flyRotor, leverFor, rotorWish } from './rotor';
import { airAt, TIMES, WEATHERS, type Time, type Weather } from './weather';
import { yardOf, type Fire } from './yard';
import { BURIED, crewOf, MISSION_IDS, weatherIn, missionOf, type Crew, type MissionId } from './missions';
import { beginStory, fulfilled, given, canBlast, isStory, stepOf, storyAfter, wanted, type Story } from './story';

export const STATE_VERSION = 6;
export const PLACES = { bridges, carrier, halls, canyon, cliff, port, winter, palmhouse, fairground, cave, castle, quarry, town } as const satisfies Readonly<Record<string, PlaceDef>>;
export type PlaceId = keyof typeof PLACES;
export const PLACE_IDS = Object.keys(PLACES) as PlaceId[];
export const placeOf = (id: PlaceId): PlaceDef => PLACES[id];

export const MODES = ['story', 'free', 'timed', 'race', 'stunt'] as const;
export type Mode = (typeof MODES)[number];
/**
 * ready: in the pilot's hand, waiting for the player. held: thrown after `timer` ticks. flying. tumble: after a crash, for
 * `timer` ticks, then held where the way is free. finished: the player ended the flight, or flew the last gate.
 */
export const PHASES = ['ready', 'held', 'flying', 'tumble', 'finished'] as const;
export type Phase = (typeof PHASES)[number];
export const CRASHES = ['thing', 'ground', 'water'] as const;
export type Crash = (typeof CRASHES)[number];

export interface Spot {
  readonly p: Vec3;
  readonly h: number;
}
/** One aircraft on its way: the player's or a computer pilot's. */
export interface Flyer extends Legs {
  readonly phase: Phase;
  readonly timer: number;
  readonly body: Body;
  readonly ground: boolean;
  /** Ticks since the last throw, and in the air since the wheels last touched. */
  readonly since: number;
  readonly air: number;
  /** Beyond the flying area: the aircraft flies back by itself. */
  readonly returning: boolean;
  /** Where the way was free lately, oldest first. */
  readonly spots: readonly Spot[];
  readonly mishaps: number;
  /** Mishaps since the last gate. */
  readonly stumbles: number;
  readonly lastCrash: Crash | null;
  /** Clock at each gate flown so far, in order. Empty without a course. */
  readonly gates: readonly number[];
  /** The aircraft's own device is switched on: it hovers, or drops its water. */
  readonly on: boolean;
  /** How far the thrust is turned up, 0 … 1, and how full the tank is, 0 … 1. */
  readonly tilt: number;
  readonly load: number;
}
/** A computer pilot. */
export interface Rival extends Flyer {
  /** How far to the left of the course's line it flies, m. */
  readonly side: number;
}
export interface FlightState extends Flyer {
  readonly v: typeof STATE_VERSION;
  readonly seed: number;
  readonly place: PlaceId;
  readonly mode: Mode;
  /** In a race everybody flies the same type. */
  readonly plane: PlaneId;
  readonly assist: Assist;
  /** Ticks flown (held and tumbling do not count). */
  readonly tick: number;
  /** Ticks since the first throw, mishaps included. */
  readonly clock: number;
  /** The throttle lever. */
  readonly throttle: number;
  readonly landings: number;
  readonly skill: Skill;
  /** Race: the computer pilots. */
  readonly rivals: readonly Rival[];
  /** Stunt flying: what was recognised, and what is going on. */
  readonly figures: readonly Figure[];
  readonly trace: Trace;
  readonly time: Time;
  readonly weather: Weather;
  /** Loads that stand about, hang, or fall; rope and hook; how the fires burn: 1 fully, 0 out, below that until it is lit again. */
  readonly items: readonly Item[];
  readonly hoist: Hoist;
  readonly heat: readonly number[];
  /** Only in the story: which mission, and how far it is. */
  readonly story?: Story;
}

/** A stunt flight lasts two minutes. */
export const STUNT_TICKS = 120 * HZ;
export const RIVAL_COUNTS = [1, 2, 3] as const;
/** Distance between the aircraft in the hands before a race, m. */
const APART = 2.6;
export const hasCourse = (s: Pick<FlightState, 'mode'>): boolean => s.mode === 'timed' || s.mode === 'race';

export const COUNTDOWN = 3 * HZ;
export const HOLD = HZ;
export const TUMBLE = Math.round(1.4 * HZ);
/** A spot is noted every half second; the oldest of these is where a crashed aircraft starts again. */
const SPOT_EVERY = HZ / 2;
const SPOTS = 5;
/** A crash this soon after a throw starts from the field instead. */
const SOON = 8 * HZ;
export const START_THROTTLE = START_LEVER;

const standing = (p: Vec3, h: number): Body => ({ p, v: [0, 0, 0], q: attitude(h), w: [0, 0, 0] });
const waiting = (p: Vec3, h: number): Flyer => ({ phase: 'ready', timer: 0, body: standing(p, h), ground: false, since: 0, air: 0, returning: false, spots: [], mishaps: 0, stumbles: 0, lastCrash: null, gates: [], on: false, tilt: 0, load: 0, ...LEGS_DOWN, self: true });

export interface FlightOptions {
  readonly seed: number;
  readonly place?: PlaceId;
  readonly mode?: Mode;
  readonly plane?: PlaneId;
  readonly assist?: Assist;
  readonly skill?: Skill;
  /** Computer pilots in a race. */
  readonly rivals?: number;
  /** Free flight only: all others are flown by day in the place's own weather, so that they can be compared. */
  readonly time?: Time;
  readonly weather?: Weather;
  /** Story only: it brings its own place, light, weather and aircraft. `ease`: with more time. */
  readonly mission?: MissionId;
  readonly ease?: boolean;
}
/** The place of a flight: in the story with what the mission adds to it. */
export const siteOf = (s: Pick<FlightState, 'place' | 'story'>): PlaceDef => (s.story ? missionOf(s.story.id).place : placeOf(s.place));
const startOf = (s: Pick<FlightState, 'place' | 'story'>): Spot => (s.story && (crewOf(missionOf(s.story.id), s.story.step) ?? missionOf(s.story.id).start)) || siteOf(s).start;

export function newFlight(o: FlightOptions): FlightState {
  const { seed, mode = 'free', assist = 'steady', skill = 'medium', rivals = 3 } = o;
  const mission = mode === 'story' ? missionOf(o.mission ?? MISSION_IDS[0]) : null;
  const place = mission ? (mission.place.id as PlaceId) : (o.place ?? 'bridges');
  const asked = o.plane ?? 'trainer';
  const plane = mission && !mission.planes.includes(asked) ? mission.planes[0]! : asked;
  const story = mission ? { story: beginStory(mission.id as MissionId, o.ease) } : {};
  const { p, h } = startOf({ place, ...story });
  const rng = createRng(seed >>> 0);
  // Side by side: the player second from the left.
  const slots = [1, -1, -2];
  const yard = mission ?? yardFor(mode, place);
  // The crane helicopter starts with its winch.
  const pod = mission ? (carryOf(planeOf(plane)) === 'frame' ? (mission.pod ?? -1) : -1) : mode === 'free' && plane === 'crane' ? yard.items.findIndex((i) => i.kind === 'winch') : -1;
  const items = yard.items.map((i, k) => (k === pod ? { ...i, at: 'hung' as const } : i));
  const spec = withGearOf(planeOf(plane), items[pod]?.kind ?? null);
  const free = mode === 'free';
  const s: FlightState = {
    ...waiting(p, h),
    self: assist === 'steady',
    v: STATE_VERSION,
    seed: seed >>> 0,
    place,
    mode,
    plane,
    assist,
    tick: 0,
    clock: 0,
    throttle: START_THROTTLE,
    landings: 0,
    skill,
    rivals: mode === 'race' ? slots.slice(0, rivals).map((k) => ({ ...waiting([p[0] - Math.sin(h) * k * APART, p[1] + Math.cos(h) * k * APART, p[2]], h), side: (rng.next() - 0.5) * 1.6 })) : [],
    figures: [],
    trace: NO_TRACE,
    time: mission?.time ?? (free ? (o.time ?? 'day') : 'day'),
    weather: mission?.weather ?? (free ? (o.weather ?? 'clear') : 'clear'),
    items,
    hoist: hangs(standing(p, h), { ...NO_HOIST, pod, rope: ropeWanted(spec, NO_HOIST, items[pod]?.kind ?? null) }),
    heat: yard.fires.map(() => 1),
    ...story
  };
  return s.story ? { ...s, ...given(s, wanted(s.story, items)) } : s;
}

const NOTHING: ReturnType<typeof yardOf> = { items: [], ring: null, fires: [] };
/** What stands about in a flight: only in free flight there is something to practise with. */
const yardFor = (mode: Mode, place: PlaceId): ReturnType<typeof yardOf> => (mode === 'free' ? yardOf(placeOf(place)) : NOTHING);
export const ringOf = (s: Pick<FlightState, 'mode' | 'place'>): ReturnType<typeof yardOf>['ring'] => yardFor(s.mode, s.place).ring;
export const firesOf = (s: Pick<FlightState, 'mode' | 'place' | 'heat' | 'story'>): readonly Fire[] => (s.story ? missionOf(s.story.id) : yardFor(s.mode, s.place)).fires.slice(0, s.heat.length);
/** With the tank in its frame the crane helicopter is one that fetches water. */
const withGearOf = (spec: PlaneSpec, pod: ItemKind | null): PlaneSpec => (pod === 'tank' && !spec.tank ? { ...spec, tank: true } : spec);
export const podOf = (s: Pick<FlightState, 'items' | 'hoist'>): ItemKind | null => s.items[s.hoist.pod]?.kind ?? null;
/** The aircraft with what it carries: a load below it on a short rope touches the ground first. */
export function specOf(s: Pick<FlightState, 'plane' | 'items' | 'hoist'>): PlaneSpec {
  const spec = withGearOf(planeOf(s.plane), podOf(s));
  const load = s.items[s.hoist.held];
  if (!spec.rotor || !load || s.hoist.rope > ROPE_IN + 0.05) return spec;
  const stands = 0.12 + s.hoist.rope + 2 * ITEMS[load.kind].half[2];
  return stands > (spec.stands ?? GEAR) ? { ...spec, stands } : spec;
}

/** The player is ready: the aircraft is thrown after `ticks`. */
export const launch = (s: FlightState, ticks = COUNTDOWN): FlightState => (s.phase === 'ready' ? { ...s, phase: 'held', timer: ticks, rivals: s.rivals.map((r) => ({ ...r, phase: 'held', timer: ticks })) } : s);
/** Another help in the middle of a flight. */
export const withAssist = (s: FlightState, assist: Assist): FlightState => (s.phase === 'finished' ? s : { ...s, assist, self: assist === 'steady' });
export const endFlight = (s: FlightState): FlightState => (s.phase === 'finished' ? s : { ...s, phase: 'finished', timer: 0 });

/** The way back leads this far inside the edge, m. */
const INWARD = 60;
/** Steepest bank on the way back, rad. */
const BACK_BANK = 1.12;
/** Sticks of the way back: towards the middle, clear of ground and ceiling. */
export function wayBack(place: PlaceDef, spec: PlaneSpec, b: Body): Sticks {
  const nose = spec.rotor ? aheadOf(b) : axesOf(b.q).f;
  const h = Math.atan2(nose[1], nose[0]);
  // Beyond an edge straight back over it, else (under the ceiling) towards the middle.
  const inside = b.p.slice(0, 2).map((c, i) => clamp(c, INWARD - place.half[i]!, place.half[i]! - INWARD));
  const [tx, ty] = inside[0] === b.p[0] && inside[1] === b.p[1] ? [0, 0] : inside;
  let off = wrapAngle(Math.atan2(ty! - b.p[1], tx! - b.p[0]) - h);
  if (Math.abs(off) > 2.4) {
    // Both ways round are about as long: not towards a hillside.
    const beside = (side: number): number => floorAt(place, b.p[0] - Math.sin(h) * 24 * side, b.p[1] + Math.cos(h) * 24 * side);
    const [left, right] = [beside(1), beside(-1)];
    if (Math.abs(left - right) > 4 && Math.max(left, right) > b.p[2] - 14) off = left < right ? Math.PI : -Math.PI;
  }
  // Height above the ground here and where it will be in a moment: the land may rise.
  const high = b.p[2] - Math.max(...[0, 0.8, 1.6, 2.4].map((t) => floorAt(place, b.p[0] + b.v[0] * t, b.p[1] + b.v[1] * t, b.p[2])));
  // On rotors it turns round on the spot, then flies back.
  if (spec.rotor) return { roll: 0, pitch: -clamp(Math.cos(off) * 1.4, 0, 1), yaw: clamp((-off * 2.4) / spec.yaw, -1, 1), throttle: leverFor(spec, b.p[2] > place.ceiling - 6 ? -2 : high < 7 ? spec.rotor.climb : high < 14 ? 1.5 : 0) };
  // Not steeper than this: beyond it more of the lift goes into holding height than into the bend.
  const most = Math.min(1, BACK_BANK / spec.bank);
  return { roll: clamp(-off * 1.5, -most, most), pitch: b.p[2] > place.ceiling - 6 ? -0.6 : high < 7 ? 1 : high < 14 ? 0.5 : 0, yaw: 0, throttle: length(b.v) > spec.cruise * 1.1 ? 0.05 : 0.6 };
}

/** Slowest climb with which what hangs on rotors stays clear of the ground on its way, m/s. Standing still or slow it may land. */
export function clearOf(place: PlaceDef, b: Body): number {
  if (Math.hypot(b.v[0], b.v[1]) < 2.5) return -Infinity;
  return Math.max(...[0.6, 1.2, 1.8].map((t) => (floorAt(place, b.p[0] + b.v[0] * t, b.p[1] + b.v[1] * t, b.p[2]) + 1.2 - b.p[2]) / t));
}
/** Steepest descent the steady assistance allows: it looks a second ahead and rounds out above the ground. */
export function gentlest(place: PlaceDef, b: Body, motor: boolean): number {
  const v = Math.max(4, length(b.v));
  const here = b.p[2] - floorAt(place, ...b.p) - GEAR;
  const flare = -(0.5 + Math.max(0, here) * 0.7) / v;
  if (!motor) return Math.max(-STEADY_CLIMB, flare);
  let need = -STEADY_CLIMB;
  for (const t of [0.6, 1.2, 1.8]) {
    const [x, y] = [b.p[0] + b.v[0] * t, b.p[1] + b.v[1] * t];
    need = Math.max(need, (floorAt(place, x, y, b.p[2]) + 1.1 - b.p[2]) / (v * t));
  }
  return clamp(need, -STEADY_CLIMB, 0.6);
}

/** Is there height enough below to go on diving and still pull out? */
export function canDive(place: PlaceDef, s: PlaneSpec, b: Body): boolean {
  const v = Math.max(4, length(b.v));
  const steep = Math.asin(clamp(-b.v[2] / v, 0, 1));
  // Tightest pull-out with some lift in reserve, plus the way until it begins.
  const load = Math.max(1.2, (0.7 * s.wing * v * v * liftOf(s, s.stall)) / 9.81);
  // Fast aircraft are limited by how quickly the nose comes round, not by the wing.
  const radius = Math.max((v * v) / (9.81 * (load - 0.6)), v / 1.9);
  const need = radius * (1 - Math.cos(steep)) + v * Math.sin(steep) * 0.45 + 3;
  return b.p[2] - floorAt(place, b.p[0] + b.v[0] * 0.8, b.p[1] + b.v[1] * 0.8, b.p[2]) > need;
}

const FLY_BACK_MARGIN = 14;
/** Faster than this it is turned round earlier, m/s, and how much earlier, s. */
const BRISK = 12;
const EARLIER = 1.3;
function leaves(place: PlaceDef, { p: at, v }: Body, returning: boolean): boolean {
  const m = returning ? FLY_BACK_MARGIN : 0;
  const speed = length(v);
  const p = returning || speed <= BRISK ? at : add(at, v, (EARLIER * (speed - BRISK)) / speed);
  return Math.abs(p[0]) > place.half[0] - m || Math.abs(p[1]) > place.half[1] - m || p[2] > place.ceiling - m / 3;
}

/** Everybody who flies here at the same time shares this. */
interface World {
  readonly place: PlaceDef;
  readonly spec: PlaneSpec;
  readonly seed: number;
  readonly clock: number;
  readonly course: readonly Gate[];
  readonly weather: Weather;
  /** Where one starts from when there is nowhere else. */
  readonly start: Spot;
}
const worldOf = (s: FlightState): World => ({ place: siteOf(s), start: startOf(s), spec: specOf(s), seed: s.seed, clock: s.clock, weather: s.weather, course: hasCourse(s) ? siteOf(s).course : [] });

function setBack<F extends Flyer>(f: F, w: World): F {
  let spot = (f.since < SOON ? undefined : f.spots[0]) ?? w.start;
  // Twice in trouble before the same gate: go on half-way to it.
  if (f.stumbles >= 2 && f.gates.length < w.course.length) {
    const line = courseLine(w.place);
    const i = f.gates.length * LINE_STEPS + LINE_STEPS / 2;
    const [p, q] = [line[i]!, line[i + 1]!];
    spot = { p, h: Math.atan2(q[1] - p[1], q[0] - p[0]) };
  }
  spot = [0, 4, 8, 12, 16, 20].map((up) => ({ p: add(spot.p, [0, 0, up]), h: spot.h })).find((o, i) => keepsClear(w, o) && (i === 0 || clearance(w.place, o.p) > 2)) ?? w.start;
  return { ...f, phase: 'held', timer: HOLD, body: standing(spot.p, spot.h), ground: false, spots: [], returning: false, on: false, tilt: 0, ...LEGS_DOWN };
}
/** Seconds after being thrown again in which nothing that moves may come near. */
const QUIET = 3;
/** Will nothing that moves come near while the aircraft is held there and on its first way ahead? */
function keepsClear(w: World, o: Spot): boolean {
  if (!w.place.movers) return true;
  const hold = HOLD * DT;
  for (let t = 0; t <= hold + QUIET; t += 0.1) {
    const way = Math.max(0, t - hold) * w.spec.cruise;
    if (nearestMover(w.place, add(o.p, [Math.cos(o.h), Math.sin(o.h), 0], way), w.clock * DT + t) !== null) return false;
  }
  return true;
}

/** After a crash: a harmless tumble, then set back. */
function tumble<F extends Flyer>(f: F, world: World): F {
  if (f.timer <= 1) return setBack(f, world);
  const { place } = world;
  let v = add(f.body.v, [0, 0, -9.81], DT);
  let p = add(f.body.p, v, DT);
  const floor = floorAt(place, ...p) + 0.12;
  let w = f.body.w;
  if (p[2] < floor) {
    p = [p[0], p[1], floor];
    v = [v[0] * 0.75, v[1] * 0.75, v[2] < -1 ? -v[2] * 0.3 : 0];
    w = scale(w, 0.8);
  }
  const hit = nearest(place, p, world.clock * DT);
  if (hit && hit.d < 0.15) {
    const n = hit.normal();
    p = add(p, n, 0.15 - hit.d);
    const into = -(v[0] * n[0] + v[1] * n[1] + v[2] * n[2]);
    if (into > 0) v = add(v, n, into * 1.3);
  }
  return { ...f, timer: f.timer - 1, body: { p, v, q: turn(f.body.q, w[0], w[1], w[2], DT), w } };
}

function crashed<F extends Flyer>(f: F, body: Body, kind: Crash): F {
  // Tumbles over the side it hung on; the same crash always looks the same.
  const side = body.w[0] >= 0 ? 1 : -1;
  return { ...f, phase: 'tumble', timer: TUMBLE, mishaps: f.mishaps + 1, stumbles: f.stumbles + 1, lastCrash: kind, returning: false, ground: false, body: { ...body, v: scale(body.v, -0.25), w: [side * 5, 6, side * 2] } };
}

/** After a throw the assistance climbs for a moment if the way up is free and the player leaves the stick alone. */
const TOSS = 2.6 * HZ;
const TOSS_CLIMB = 0.32;
const tossFree = (place: PlaceDef, b: Body, seconds: number): boolean => {
  const h = headingOf(axesOf(b.q));
  return wayFree(place, b.p, [Math.cos(h) * 0.95, Math.sin(h) * 0.95, 0.31], 20, 1.6, seconds);
};

function flying<F extends Flyer>(f: F, sticks: Sticks, assist: Assist, w: World): F {
  const { place, spec, course } = w;
  const returning = leaves(place, f.body, f.returning);
  const level: Assist = returning ? 'steady' : assist;
  const wind = airAt(place, w.weather, f.body.p, w.clock * DT, w.seed);
  const wanted = returning ? wayBack(place, spec, f.body) : sticks;
  let { body, ground, tilt } = f;
  // Beyond the area it flies back, forwards.
  const on = f.on && !returning;
  const load = tankAfter(f, spec, place);
  const wet = spec.floats === true && overWater(place, ...body.p);
  const { gear, wheels } = gearAfter(f, spec, { high: body.p[2] - floorAt(place, ...body.p), air: f.air, throttle: wanted.throttle, hovers: tilt > 0.5, ground, wet, speed: length(body.v), returning });
  const firm = f.self && !wet ? 1 : wheels;
  const rising = f.since < TOSS && wanted.pitch === 0 && tossFree(place, body, w.clock * DT);
  const still: Vec3 = [0, 0, 0];
  const least = spec.rotor && level !== 'manual' ? clearOf(place, body) : 0;
  for (let i = 0; i < SUBSTEPS; i++) {
    if (spec.rotor) {
      const c = rotorWish(spec, body, wanted, level, ground ? still : wind, body.p[2] - floorAt(place, ...body.p) - (spec.stands ?? GEAR), ground, least);
      const t = touch(spec, flyRotor(spec, body, c, wind, DT / SUBSTEPS), c, place, DT / SUBSTEPS, w.clock * DT);
      if (t.crash) return crashed(f, t.body, t.crash);
      body = t.body;
      ground = t.ground;
      continue;
    }
    tilt = spec.hover ? tiltAfter(spec, tilt, on, length(body.v), DT / SUBSTEPS, wanted.throttle) : 0;
    const wish = tilt > 0 ? hovering(spec, body, wanted, tilt, on, ground ? [0, 0, 0] : wind, body.p[2] - floorAt(place, ...body.p), ground) : assisted(spec, body, wanted, level, ground ? [0, 0, 0] : wind, rising ? TOSS_CLIMB : level === 'steady' ? gentlest(place, body, wanted.throttle > 0) : canDive(place, spec, body) ? DIVE_FREE : 0);
    // On its belly the motor rests until the wheels are down.
    const c = ground && spec.gear && firm < 0.5 && !overWater(place, ...body.p) ? { ...wish, throttle: 0 } : wish;
    const t = touch(spec, fly(spec, body, c, wind, DT / SUBSTEPS, tilt, wheels), c, place, DT / SUBSTEPS, w.clock * DT, firm);
    if (t.crash) return crashed(f, t.body, t.crash);
    body = t.body;
    ground = t.ground;
  }
  const gate = course[f.gates.length];
  const passed = gate !== undefined && crosses(gate, f.body.p, body.p);
  const next: F = { ...f, ...(passed ? { gates: [...f.gates, w.clock], stumbles: 0 } : {}), since: f.since + 1, body, ground, returning, on: on && (spec.hover !== undefined || load > 0), tilt, load, gear, wheels, air: ground ? 0 : f.air + 1 };
  if (next.since % SPOT_EVERY !== 0 || ground || returning) return next;
  const h = headingOf(axesOf(body.q));
  const free = clearance(place, body.p, w.clock * DT) >= 2.5 && wayFree(place, body.p, [Math.cos(h), Math.sin(h), 0], 26, 1.6, w.clock * DT);
  return free ? { ...next, spots: [...f.spots, { p: body.p, h }].slice(-SPOTS) } : next;
}

/** Seconds of skimming water until the tank is full, and of pouring until it is empty. */
export const FILL = 2;
export const POUR = 1.2;
/** Slowest speed at which water runs into the tank, m/s, and how high above the water its scoops still reach, m: as low as the steady help flies with its motor on. */
const SKIM = 3;
const REACH_DOWN = 1.1;
export const HOSE = 2.4;
function tankAfter(f: Flyer, s: PlaneSpec, place: PlaceDef): number {
  if (!s.tank) return 0;
  if (f.on) return Math.max(0, f.load - DT / POUR);
  // A hose hangs down from a helicopter: it fills its tank standing still.
  return (s.rotor || length(f.body.v) > SKIM) && overWater(place, ...f.body.p) && f.body.p[2] - place.water - GEAR < (s.rotor ? HOSE : REACH_DOWN) ? Math.min(1, f.load + DT / FILL) : f.load;
}
/** What the aircraft's own button does now, if it has one: hover, fly on, drop water. */
export function deviceOf(s: Pick<FlightState, 'plane' | 'on' | 'load' | 'ground' | 'phase' | 'items' | 'hoist' | 'body' | 'story'>): 'hover' | 'ahead' | 'pour' | 'blast' | null {
  const spec = specOf(s);
  if (canBlast(s)) return 'blast';
  if (s.phase !== 'flying') return null;
  if (spec.hover) return s.on ? 'ahead' : 'hover';
  return spec.tank && s.load > 0 && !s.on && !s.ground ? 'pour' : null;
}
/** What moves on the aircraft and how hard its motor pulls, for the picture and the sound. */
export function surfacesOf(s: FlightState, sticks: Sticks): Surfaces {
  const spec = specOf(s);
  const place = siteOf(s);
  const wind = airAt(place, s.weather, s.body.p, s.clock * DT, s.seed);
  if (spec.rotor) return rotorWish(spec, s.body, sticks, s.assist, s.ground ? [0, 0, 0] : wind, heightOf(s), s.ground);
  return s.tilt > 0 ? hovering(spec, s.body, sticks, s.tilt, s.on, wind, s.body.p[2] - floorAt(place, ...s.body.p), s.ground) : assisted(spec, s.body, sticks, s.assist, wind);
}
/** What the button for the landing gear does now, if there is one: take it up or put it down. */
export const gearOf = (s: Pick<FlightState, 'plane' | 'gear' | 'ground' | 'phase'>): 'up' | 'down' | null => (s.phase !== 'flying' || s.ground || !planeOf(s.plane).gear ? null : s.gear ? 'up' : 'down');
/** That button is pressed: from now on the player works it. */
export const withGear = (s: FlightState): FlightState => (gearOf(s) ? { ...s, gear: !s.gear, self: false } : s);
/** It lies on its belly: no landing that counts. */
export const lying = (s: FlightState): boolean => s.ground && onBelly(s, planeOf(s.plane)) && !overWater(siteOf(s), ...s.body.p);
/** The button is pressed. */
export function switched(s: FlightState): FlightState {
  const device = deviceOf(s);
  if (device !== 'blast') return device ? { ...s, on: !s.on } : s;
  // What lay there is gone.
  const step = stepOf(s.story!)!;
  const at = step.do === 'blast' ? step.at : s.body.p;
  return { ...s, story: { ...s.story!, count: 1 }, items: s.items.map((i) => (i.at === 'rest' && length(sub(i.p, at)) < 9 ? { ...i, p: [i.p[0], i.p[1], i.p[2] - BURIED] } : i)) };
}

/** What the button for loads does now: take what is in reach, or let go of what is carried. */
export const loadButton = (s: FlightState): 'take' | 'release' | null => (s.phase === 'flying' ? grabOf(specOf(s), s.body, s.ground, s.hoist, s.items, siteOf(s)) : null);
/** That button is pressed. */
export function withLoad(s: FlightState): FlightState {
  if (!loadButton(s)) return s;
  const next = grabbed(specOf(s), s.body, s.ground, s.hoist, s.items, siteOf(s));
  return { ...s, ...next };
}
/** What the button for the winch does now, if there is a winch. */
export const ropeButton = (s: FlightState): 'down' | 'up' | null => (s.phase === 'flying' && worksAs(planeOf(s.plane), podOf(s)) === 'winch' ? (s.hoist.down ? 'up' : 'down') : null);
export const withRope = (s: FlightState): FlightState => (ropeButton(s) ? { ...s, hoist: { ...s.hoist, down: !s.hoist.down } } : s);

/** What hangs below the aircraft to be drawn: the rope of a winch or a clamp, or the hose of a tank. */
export function lineOf(s: FlightState): 'rope' | 'hose' | null {
  const spec = specOf(s);
  if (!spec.rotor || s.phase === 'tumble') return null;
  if (spec.tank) return 'hose';
  const works = worksAs(spec, podOf(s));
  return works === 'winch' || (works === 'clamp' && s.hoist.held >= 0) ? 'rope' : null;
}

/** Highest from which poured water still puts out a fire, m, seconds of it until one is out, and until the bowl for practice is lit again. */
const POUR_HIGH = 22;
const DOUSE = 0.7;
const RELIGHT = 20;
function fireAfter(s: FlightState, heat: number, fire: Fire): number {
  // Only the bowl for practice is lit again.
  if (heat <= 0 && s.mode !== 'free') return heat;
  if (heat <= 0) return heat + DT / RELIGHT >= 0 ? 1 : heat + DT / RELIGHT;
  const { p, v } = s.body;
  const high = p[2] - fire.p[2];
  if (!s.on || s.load <= 0 || !specOf(s).tank || high < 0 || high > POUR_HIGH) return heat;
  // Where the water comes down: it keeps most of the aircraft's speed.
  const t = Math.sqrt((2 * high) / 9.81);
  const off = Math.hypot(p[0] + v[0] * 0.75 * t - fire.p[0], p[1] + v[1] * 0.75 * t - fire.p[1]);
  if (off > fire.r) return heat;
  const left = heat - DT / DOUSE;
  return left <= 0 ? -1 : left;
}
/** Rope, loads and fires after the aircraft has moved. */
function carrying(before: FlightState, s: FlightState): FlightState {
  const place = siteOf(s);
  const spec = specOf(s);
  const seconds = s.clock * DT;
  const wind = (p: Vec3): Vec3 => airAt(place, s.weather, p, seconds, s.seed);
  const body = s.phase === 'flying' && !s.ground ? { ...s.body, v: add(s.body.v, tug(s.body, before.hoist, s.items)) } : s.body;
  const jumped = s.phase === 'held' || length(sub(s.body.p, before.body.p)) > 2;
  const swung = swingOn(spec, body, s.hoist, s.items, place, wind(s.hoist.hook), seconds);
  const hoist = jumped ? hangs(body, swung) : swung;
  const { items } = loadsAfter(spec, body, hoist, s.items, place, wind, seconds);
  const fires = firesOf(s);
  return { ...s, body, hoist, items, heat: s.heat.map((h, i) => (fires[i] ? fireAfter(s, h, fires[i]) : h)) };
}

/** One tick of one aircraft, whoever flies it. */
function move<F extends Flyer>(f: F, sticks: Sticks, assist: Assist, w: World): F {
  if (f.phase === 'tumble') return tumble(f, w);
  if (f.phase === 'flying') return flying(f, sticks, assist, w);
  if (f.phase !== 'held') return f;
  if (f.timer > 1) return { ...f, timer: f.timer - 1 };
  return { ...f, phase: 'flying', timer: 0, since: 0, air: 0, body: { ...f.body, v: w.spec.rotor ? [0, 0, 0] : scale(axesOf(f.body.q).f, w.spec.cruise) } };
}

/** Wide circle over the field: where a computer pilot goes after the last gate. */
export function overField(place: PlaceDef, p: Vec3): Vec3 {
  const [cx, cy, cz] = place.round ?? place.start.p;
  const a = Math.atan2(p[1] - cy, p[0] - cx) + 0.7;
  return [cx + Math.cos(a) * 24, cy + Math.sin(a) * 24, cz + 12];
}
/** Straight on after the last gate, m, before the bend: it may stand in a hall. */
const ONWARD = 24;
/** Where to fly when the course is done: out of the last gate along its axis, then round the field. */
export function homeward(place: PlaceDef, b: Pick<Body, 'p' | 'v'>): Vec3 {
  const g = place.course[place.course.length - 1]!;
  const axis = gateAxis(g);
  const way = sub(b.p, g.p);
  const beyond = dot(way, axis);
  const near = beyond > -1 && beyond < ONWARD && length(sub(way, scale(axis, beyond))) < g.r + 1 && dot(b.v, axis) > 0.7 * length(b.v);
  return near ? add(g.p, axis, beyond + 12) : overField(place, b.p);
}
/** Computer pilots take the same sticks as a player and obey the same rules. */
function moveRivals(s: FlightState, w: World): readonly Rival[] {
  if (!s.rivals.length) return s.rivals;
  const spec: PlaneSpec = { ...w.spec, cruise: w.spec.cruise * PACE[s.skill] };
  return s.rivals.map((r) => stranded(w.place, r, w.clock) ? setBack({ ...r, stumbles: 2 }, w) : move(r, r.gates.length < w.course.length ? steer(w.place, spec, r, w.clock, r.side) : flyTo(spec, r.body, homeward(w.place, r.body)), 'steady', { ...w, spec }));
}

export function step(s: FlightState, sticks: Sticks = NO_STICKS): FlightState {
  if (s.phase === 'ready' || s.phase === 'finished') return s;
  const safe: Sticks = { roll: stick(sticks.roll), pitch: stick(sticks.pitch), yaw: stick(sticks.yaw), throttle: Number.isFinite(sticks.throttle) ? clamp(sticks.throttle, 0, 1) : s.throttle };
  // The clock starts with the first throw and runs on through mishaps.
  const clock = s.phase === 'held' && s.mishaps === 0 && s.clock === 0 ? 0 : s.clock + 1;
  const w = { ...worldOf(s), clock };
  const f = move(s, safe, s.assist, w);
  const flown = s.phase === 'flying';
  const back = s.phase === 'tumble' && f.phase === 'held';
  const next: FlightState = carrying(s, {
    ...f,
    clock,
    tick: s.tick + (flown ? 1 : 0),
    throttle: back ? Math.max(s.throttle, START_THROTTLE) : s.phase === 'tumble' ? s.throttle : safe.throttle,
    landings: s.landings + (flown && f.ground && s.air > 2 * HZ && !lying({ ...s, ...f }) ? 1 : 0),
    rivals: moveRivals(s, w)
  });
  if (w.course.length && next.gates.length === w.course.length) return { ...next, phase: 'finished', timer: 0 };
  if (next.story) return telling(next, next.story, s.body.p);
  return s.mode === 'stunt' ? showing(s, next) : next;
}

/** The story: has the step been fulfilled, and is anything to be handed to the aircraft? */
function telling(s: FlightState, now: Story, from: Vec3): FlightState {
  const { story, over, change, crew } = storyAfter(now, s, siteOf(s), from);
  const weather = weatherIn(missionOf(story.id), story.step);
  if (crew) return takenOver({ ...s, story, weather }, crew);
  return { ...s, ...change, story, weather, ...(over ? { phase: 'finished' as const, timer: 0 } : {}) };
}

/** The next aircraft stands ready, with the load that belongs aboard, and is thrown after a countdown. */
function takenOver(s: FlightState, { plane, p, h, pod = -1 }: Crew): FlightState {
  const body = standing(p, h);
  const hoist = hangs(body, { ...NO_HOIST, pod, rope: ropeWanted(planeOf(plane), NO_HOIST, s.items[pod]?.kind ?? null) });
  const items = s.items.map((i, k) => (k === pod ? { ...i, at: 'hung' as const, p } : i));
  const next: FlightState = { ...s, ...waiting(p, h), plane, phase: 'held', timer: COUNTDOWN, mishaps: s.mishaps, lastCrash: s.lastCrash, self: s.assist === 'steady', throttle: START_THROTTLE, hoist, items };
  return s.story ? { ...next, ...given(next, wanted(s.story, items)) } : next;
}

/** Stunt flying: recognise figures; a mishap only ends the figure under way. */
function showing(before: FlightState, s: FlightState): FlightState {
  let { figures, trace } = s;
  // Whatever is flown from here on is measured from this height and heading.
  if (before.phase !== 'flying' || s.phase !== 'flying') trace = { ...NO_TRACE, z: s.body.p[2], h: headingOf(axesOf(s.body.q)) };
  else {
    const place = siteOf(s);
    const r = follow(trace, { from: before.body.p, body: s.body, height: heightOf(s), ground: s.ground, passages: place.passages });
    trace = r.trace;
    const touched = s.landings > before.landings && onTarget(s) ? landed(offTarget(s)) : null;
    for (const f of touched ? [...r.done, touched] : r.done) figures = [...figures, noted(figures, f, s.clock)];
  }
  const over = s.clock >= STUNT_TICKS;
  return { ...s, figures, trace, ...(over ? { phase: 'finished' as const, timer: 0 } : {}) };
}
const stick = (v: number): number => (Number.isFinite(v) ? clamp(v, -1, 1) : 0);

/** The next gate of a timed flight, if any. */
export const nextGate = (s: FlightState): Gate | undefined => (hasCourse(s) ? siteOf(s).course[s.gates.length] : undefined);
export const hasFinished = (s: FlightState): boolean => hasCourse(s) && s.gates.length === siteOf(s).course.length;
/** Time of a finished timed flight, ticks. */
export const timeOf = (s: FlightState): number => s.gates[s.gates.length - 1] ?? 0;

/** Distance from the middle of the rings to land in, m, if the place has any. */
export const offTarget = (s: Pick<FlightState, 'place' | 'body' | 'story'>): number => {
  const { target } = siteOf(s);
  return target ? length(sub(s.body.p, target)) : Infinity;
};
/** On the deck with the rings? */
export const onTarget = (s: FlightState): boolean => s.ground && Math.abs(s.body.p[2] - (siteOf(s).target?.[2] ?? Infinity)) < 1;

/** Everybody's place in a race, first to last: 0 is the player, 1 … the computer pilots. */
export function ranking(s: FlightState): number[] {
  const { course } = siteOf(s);
  const all: readonly Flyer[] = [s, ...s.rivals];
  const left = (f: Flyer): number => {
    const g = course[f.gates.length];
    return g ? length(sub(g.p, f.body.p)) : 0;
  };
  return all
    .map((f, i) => ({ f, i }))
    .sort((a, b) => b.f.gates.length - a.f.gates.length || (a.f.gates.length === course.length ? a.f.gates[course.length - 1]! - b.f.gates[course.length - 1]! : left(a.f) - left(b.f)) || a.i - b.i)
    .map(({ i }) => i);
}

/** Behind the results the aircraft fly on: the player's in a wide circle over the field, by itself. For the picture only. */
export function circle(s: FlightState): FlightState {
  const w = { ...worldOf(s), clock: s.clock + 1 };
  const f = move({ ...s, phase: s.phase === 'finished' ? ('flying' as const) : s.phase }, flyTo(w.spec, s.body, homeward(w.place, s.body)), 'steady', { ...w, course: [] });
  return carrying(s, { ...f, clock: w.clock, rivals: moveRivals(s, w) });
}

/** Saves of version 1 (no clock, no gates), 2 (one aircraft, no figures), 3 (nothing that hovers, no tank), 4 (no gear) and 5 (no loads, no weather) go on as they were. */
export function migrateState(state: unknown, from: number): FlightState | undefined {
  if (!isRecord(state) || state.v !== from || ![1, 2, 3, 4, 5].includes(from)) return undefined;
  const calm = { time: 'day', weather: 'clear', items: [], hoist: NO_HOIST, heat: [] };
  if (from === 5) {
    const same = { ...state, ...calm, v: STATE_VERSION };
    return isValidState(same) ? same : undefined;
  }
  const device = from < 4 ? { on: false, tilt: 0, load: 0 } : {};
  const early = from < 3 ? { ...(from === 1 ? { clock: state.tick, gates: [] } : {}), stumbles: 0, skill: 'medium', rivals: [], figures: [], trace: NO_TRACE } : {};
  // In the air the gear is up: they fly on as fast as before.
  const legs = (f: Record<string, unknown>, self: boolean) => {
    const up = f.phase === 'flying' && f.ground === false && isOneOf(plane, PLANE_IDS) && planeOf(plane).gear === true;
    return { gear: !up, wheels: up ? 0 : 1, self };
  };
  const plane = successorOf(state.plane);
  const old = { ...state, ...early };
  const { rivals } = old as { rivals?: unknown };
  const next = { ...old, ...device, ...calm, plane, ...legs(state, state.assist === 'steady'), rivals: Array.isArray(rivals) ? rivals.map((r: unknown) => (isRecord(r) ? { ...r, ...device, ...legs(r, true) } : r)) : rivals, v: STATE_VERSION };
  return isValidState(next) ? next : undefined;
}

/** Height above ground or water below the wheels, m. */
export const heightOf = (s: FlightState): number => Math.max(0, s.body.p[2] - floorAt(siteOf(s), ...s.body.p) - (planeOf(s.plane).stands ?? GEAR));

const isNum = (v: unknown, max: number): v is number => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= max;
const isVec = (v: unknown, max: number, n = 3): boolean => Array.isArray(v) && v.length === n && v.every((c) => isNum(c, max));
/** No aircraft gets farther beyond the area than this, m (tested: less than half of it). */
const FAR_OUT = 120;
const isPoint = (v: unknown, place: PlaceDef): v is Vec3 => isVec(v, 1000) && Math.abs((v as number[])[0]!) <= place.half[0] + FAR_OUT && Math.abs((v as number[])[1]!) <= place.half[1] + FAR_OUT && Math.abs((v as number[])[2]!) <= place.ceiling + FAR_OUT;
const TICKS = 1e9;
const MOST_FIRES = 12;

function isFlyer(v: Record<string, unknown>, place: PlaceDef, clock: number, gates: number): boolean {
  if (!isOneOf(v.phase, PHASES)) return false;
  const timed = v.phase === 'held' || v.phase === 'tumble';
  if (!isInt(v.timer, timed ? 1 : 0, timed ? Math.max(COUNTDOWN, TUMBLE) : 0)) return false;
  if (![v.since, v.air, v.mishaps, v.stumbles].every((n) => isInt(n, 0, TICKS))) return false;
  if (!isArrayOf(v.gates, (n): n is number => isInt(n, 1, TICKS)) || v.gates.length > gates || v.gates.some((n, i, all) => n > clock || (i > 0 && n <= all[i - 1]!))) return false;
  const b = v.body;
  if (!isRecord(b) || !isPoint(b.p, place) || !isVec(b.v, 200) || !isVec(b.w, 100) || !isVec(b.q, 1.001, 4)) return false;
  if (Math.abs((b.q as readonly number[]).reduce((sum, c) => sum + c * c, 0) - 1) > 0.001) return false;
  if (typeof v.ground !== 'boolean' || typeof v.returning !== 'boolean' || (v.lastCrash !== null && !isOneOf(v.lastCrash, CRASHES))) return false;
  if (![v.on, v.gear, v.self].every((b) => typeof b === 'boolean') || ![v.tilt, v.load, v.wheels].every((n) => isNum(n, 1) && n >= 0)) return false;
  return isArrayOf(v.spots, (s): s is Spot => isRecord(s) && isPoint(s.p, place) && isNum(s.h, 7)) && v.spots.length <= SPOTS;
}
const isFigure = (v: unknown): v is Figure =>
  isRecord(v) && isOneOf(v.kind, FIGURES) && isInt(v.at, 0, TICKS) && Array.isArray(v.points) && v.points.length > 0 && v.points.length <= REASONS.length && v.points.every((p) => Array.isArray(p) && p.length === 2 && isOneOf(p[0], REASONS) && isInt(p[1], -999, 999));
const isTrace = (v: unknown): v is Trace =>
  isRecord(v) && [v.up, v.roll, v.z, v.h].every((n) => isNum(n, 1e6)) && typeof v.over === 'boolean' && [v.inverted, v.low, v.calm].every((n) => isInt(n, 0, TICKS));

export function isValidState(value: unknown): value is FlightState {
  if (!isRecord(value) || value.v !== STATE_VERSION || !isUint32(value.seed)) return false;
  if (!isOneOf(value.place, PLACE_IDS) || !isOneOf(value.mode, MODES) || !isOneOf(value.plane, PLANE_IDS) || !isOneOf(value.assist, ASSISTS) || !isOneOf(value.skill, SKILLS)) return false;
  if (![value.tick, value.clock, value.landings].every((n) => isInt(n, 0, TICKS)) || !isNum(value.throttle, 1) || value.throttle < 0) return false;
  const place = placeOf(value.place);
  const { mode, rivals, figures } = value;
  const course = mode === 'timed' || mode === 'race' ? place.course.length : 0;
  if (!isFlyer(value, place, value.clock as number, course)) return false;
  if (course > 0 && (value.gates as unknown[]).length === course && value.phase !== 'finished') return false;
  if (!Array.isArray(rivals) || (mode === 'race' ? !isInt(rivals.length, 1, RIVAL_COUNTS.length) : rivals.length > 0)) return false;
  if (!rivals.every((r) => isRecord(r) && isNum(r.side, 3) && r.phase !== 'finished' && isFlyer(r, place, value.clock as number, course))) return false;
  if (!isArrayOf(figures, isFigure) || figures.length > (mode === 'stunt' ? 2000 : 0)) return false;
  if (!isOneOf(value.time, TIMES) || !isOneOf(value.weather, WEATHERS) || (mode !== 'free' && mode !== 'story' && (value.time !== 'day' || value.weather !== 'clear'))) return false;
  if (!isItems(value.items) || !isHoist(value.hoist, value.items)) return false;
  if (!isArrayOf(value.heat, (n): n is number => isNum(n, 1)) || value.heat.length > MOST_FIRES) return false;
  if (!isTrace(value.trace)) return false;
  if ((mode === 'story') !== (value.story !== undefined)) return false;
  if (value.story === undefined) return true;
  if (!isStory(value.story)) return false;
  const mission = missionOf(value.story.id);
  // What a mission brings cannot differ from it, and one that is over is not flown on.
  const same = mission.place.id === value.place && mission.time === value.time && weatherIn(mission, value.story.step) === value.weather && (crewOf(mission, value.story.step)?.plane ?? value.plane) === value.plane && (crewOf(mission, value.story.step) !== undefined || mission.planes.includes(value.plane));
  return same && value.items.length === mission.items.length && value.items.every((i, k) => i.kind === mission.items[k]!.kind) && value.heat.length === mission.fires.length && (value.phase === 'finished' || !(fulfilled(value.story) || value.story.out));
}
