/** A flight as plain JSON and its fixed step (pure). */
import { isArrayOf, isInt, isOneOf, isRecord, isUint32 } from '@wp/game-core';
import { GEAR, touch } from './contact';
import { crosses, type Gate } from './course';
import { add, attitude, axesOf, clamp, headingOf, length, scale, turn, wrapAngle, type Vec3 } from './math';
import { assisted, ASSISTS, DT, fly, HZ, NO_STICKS, SUBSTEPS, type Assist, type Body, type Sticks } from './physics';
import { clearance, floorAt, nearest, wayFree, windAt, type PlaceDef } from './place';
import { bridges } from './places/bridges';
import { flyTo } from './pilot';
import { PLANE_IDS, planeOf, type PlaneId } from './planes';
import { normalAt } from './solids';

export const STATE_VERSION = 2;
export const PLACES = { bridges } as const satisfies Readonly<Record<string, PlaceDef>>;
export type PlaceId = keyof typeof PLACES;
export const PLACE_IDS = Object.keys(PLACES) as PlaceId[];
export const placeOf = (id: PlaceId): PlaceDef => PLACES[id];

export const MODES = ['free', 'timed'] as const;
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
export interface FlightState {
  readonly v: typeof STATE_VERSION;
  readonly seed: number;
  readonly place: PlaceId;
  readonly mode: Mode;
  readonly plane: PlaneId;
  readonly assist: Assist;
  readonly phase: Phase;
  readonly timer: number;
  /** Ticks flown (held and tumbling do not count). */
  readonly tick: number;
  /** Ticks since the first throw, mishaps included: the time of a timed flight. */
  readonly clock: number;
  /** Clock at each gate flown so far, in order. Empty in free flight. */
  readonly gates: readonly number[];
  readonly body: Body;
  /** The throttle lever. */
  readonly throttle: number;
  readonly ground: boolean;
  /** Ticks since the last throw, and in the air since the wheels last touched. */
  readonly since: number;
  readonly air: number;
  /** Beyond the flying area: the aircraft flies back by itself. */
  readonly returning: boolean;
  /** Where the way was free lately, oldest first. */
  readonly spots: readonly Spot[];
  readonly mishaps: number;
  readonly landings: number;
  readonly lastCrash: Crash | null;
}

export const COUNTDOWN = 3 * HZ;
export const HOLD = HZ;
export const TUMBLE = Math.round(1.4 * HZ);
/** A spot is noted every half second; the oldest of these is where a crashed aircraft starts again. */
const SPOT_EVERY = HZ / 2;
const SPOTS = 5;
/** A crash this soon after a throw starts from the field instead. */
const SOON = 8 * HZ;
export const START_THROTTLE = 0.45;

const standing = (p: Vec3, h: number): Body => ({ p, v: [0, 0, 0], q: attitude(h), w: [0, 0, 0] });

export interface FlightOptions {
  readonly seed: number;
  readonly place?: PlaceId;
  readonly mode?: Mode;
  readonly plane?: PlaneId;
  readonly assist?: Assist;
}
export function newFlight({ seed, place = 'bridges', mode = 'free', plane = 'trainer', assist = 'steady' }: FlightOptions): FlightState {
  const { p, h } = placeOf(place).start;
  return { v: STATE_VERSION, seed: seed >>> 0, place, mode, plane, assist, phase: 'ready', timer: 0, tick: 0, clock: 0, gates: [], body: standing(p, h), throttle: START_THROTTLE, ground: false, since: 0, air: 0, returning: false, spots: [], mishaps: 0, landings: 0, lastCrash: null };
}

/** The player is ready: the aircraft is thrown after `ticks`. */
export const launch = (s: FlightState, ticks = COUNTDOWN): FlightState => (s.phase === 'ready' ? { ...s, phase: 'held', timer: ticks } : s);
export const endFlight = (s: FlightState): FlightState => (s.phase === 'finished' ? s : { ...s, phase: 'finished', timer: 0 });

/** Sticks of the way back: towards the middle, clear of ground and ceiling. */
export function wayBack(place: PlaceDef, b: Body): Sticks {
  const h = headingOf(axesOf(b.q));
  const off = wrapAngle(Math.atan2(-b.p[1], -b.p[0]) - h);
  const high = b.p[2] - floorAt(place, b.p[0], b.p[1]);
  return { roll: clamp(-off * 1.5, -1, 1), pitch: b.p[2] > place.ceiling - 6 ? -0.6 : high < 14 ? 0.5 : 0, yaw: 0, throttle: 0.6 };
}

/** Steepest descent the steady assistance allows: it looks a second ahead and rounds out above the ground. */
export function gentlest(place: PlaceDef, b: Body, motor: boolean): number {
  const v = Math.max(4, length(b.v));
  const here = b.p[2] - floorAt(place, b.p[0], b.p[1]) - GEAR;
  const flare = -(0.5 + Math.max(0, here) * 0.7) / v;
  if (!motor) return Math.max(-0.5, flare);
  let need = -0.5;
  for (const t of [0.6, 1.2, 1.8]) {
    const [x, y] = [b.p[0] + b.v[0] * t, b.p[1] + b.v[1] * t];
    need = Math.max(need, (floorAt(place, x, y) + 1.1 - b.p[2]) / (v * t));
  }
  return clamp(need, -0.5, 0.6);
}

const FLY_BACK_MARGIN = 14;
function leaves(place: PlaceDef, p: Vec3, returning: boolean): boolean {
  const m = returning ? FLY_BACK_MARGIN : 0;
  return Math.abs(p[0]) > place.half[0] - m || Math.abs(p[1]) > place.half[1] - m || p[2] > place.ceiling - m / 3;
}

function setBack(s: FlightState): FlightState {
  const place = placeOf(s.place);
  const spot = (s.since < SOON ? undefined : s.spots[0]) ?? place.start;
  return { ...s, phase: 'held', timer: HOLD, body: standing(spot.p, spot.h), throttle: Math.max(s.throttle, START_THROTTLE), ground: false, spots: [], returning: false };
}

/** After a crash: a harmless tumble, then set back. */
function tumble(s: FlightState): FlightState {
  if (s.timer <= 1) return setBack(s);
  const place = placeOf(s.place);
  let v = add(s.body.v, [0, 0, -9.81], DT);
  let p = add(s.body.p, v, DT);
  const floor = floorAt(place, p[0], p[1]) + 0.12;
  let w = s.body.w;
  if (p[2] < floor) {
    p = [p[0], p[1], floor];
    v = [v[0] * 0.75, v[1] * 0.75, v[2] < -1 ? -v[2] * 0.3 : 0];
    w = scale(w, 0.8);
  }
  const hit = nearest(place, p);
  if (hit && hit.d < 0.15) {
    const n = normalAt(hit.solid, p);
    p = add(p, n, 0.15 - hit.d);
    const into = -(v[0] * n[0] + v[1] * n[1] + v[2] * n[2]);
    if (into > 0) v = add(v, n, into * 1.3);
  }
  return { ...s, timer: s.timer - 1, body: { p, v, q: turn(s.body.q, w[0], w[1], w[2], DT), w } };
}

function crashed(s: FlightState, body: Body, kind: Crash): FlightState {
  // Tumbles over the side it hung on; the same crash always looks the same.
  const side = body.w[0] >= 0 ? 1 : -1;
  return { ...s, phase: 'tumble', timer: TUMBLE, mishaps: s.mishaps + 1, lastCrash: kind, returning: false, ground: false, body: { ...body, v: scale(body.v, -0.25), w: [side * 5, 6, side * 2] } };
}

/** After a throw the assistance climbs for a moment if the way up is free and the player leaves the stick alone. */
const TOSS = 2.6 * HZ;
const TOSS_CLIMB = 0.32;
const tossFree = (place: PlaceDef, b: Body): boolean => {
  const h = headingOf(axesOf(b.q));
  return wayFree(place, b.p, [Math.cos(h) * 0.95, Math.sin(h) * 0.95, 0.31], 20, 1.6);
};

function flying(s: FlightState, sticks: Sticks): FlightState {
  const place = placeOf(s.place);
  const spec = planeOf(s.plane);
  const returning = leaves(place, s.body.p, s.returning);
  const level: Assist = returning ? 'steady' : s.assist;
  const wind = windAt(place, s.body.p, s.tick * DT, s.seed);
  const wanted = returning ? wayBack(place, s.body) : sticks;
  let body = s.body;
  let ground = s.ground;
  const rising = s.since < TOSS && wanted.pitch === 0 && tossFree(place, body);
  for (let i = 0; i < SUBSTEPS; i++) {
    const c = assisted(spec, body, wanted, level, ground ? [0, 0, 0] : wind, rising ? TOSS_CLIMB : level === 'steady' ? gentlest(place, body, wanted.throttle > 0) : undefined);
    const t = touch(spec, fly(spec, body, c, wind, DT / SUBSTEPS), c, place, DT / SUBSTEPS);
    if (t.crash) return crashed({ ...s, tick: s.tick + 1, throttle: sticks.throttle }, t.body, t.crash);
    body = t.body;
    ground = t.ground;
  }
  const landed = ground && s.air > 2 * HZ;
  const { course } = place;
  const gate = course[s.gates.length];
  const passed = s.mode === 'timed' && gate !== undefined && crosses(gate, s.body.p, body.p);
  const next: FlightState = { ...s, ...(passed ? { gates: [...s.gates, s.clock] } : {}), tick: s.tick + 1, since: s.since + 1, body, ground, returning, throttle: sticks.throttle, air: ground ? 0 : s.air + 1, landings: s.landings + (landed ? 1 : 0) };
  if (passed && next.gates.length === course.length) return { ...next, phase: 'finished' };
  if (next.tick % SPOT_EVERY !== 0 || ground || returning) return next;
  const h = headingOf(axesOf(body.q));
  const free = clearance(place, body.p) >= 2.5 && wayFree(place, body.p, [Math.cos(h), Math.sin(h), 0], 26, 1.6);
  return free ? { ...next, spots: [...s.spots, { p: body.p, h }].slice(-SPOTS) } : next;
}

export function step(s: FlightState, sticks: Sticks = NO_STICKS): FlightState {
  const safe: Sticks = { roll: stick(sticks.roll), pitch: stick(sticks.pitch), yaw: stick(sticks.yaw), throttle: Number.isFinite(sticks.throttle) ? clamp(sticks.throttle, 0, 1) : s.throttle };
  if (s.phase === 'tumble') return tumble({ ...s, clock: s.clock + 1 });
  if (s.phase === 'flying') return flying({ ...s, clock: s.clock + 1 }, safe);
  if (s.phase !== 'held') return s;
  if (s.timer > 1) return { ...s, timer: s.timer - 1, clock: s.mishaps ? s.clock + 1 : 0, throttle: safe.throttle };
  const { f } = axesOf(s.body.q);
  return { ...s, phase: 'flying', timer: 0, throttle: safe.throttle, since: 0, air: 0, body: { ...s.body, v: scale(f, planeOf(s.plane).cruise) } };
}
const stick = (v: number): number => (Number.isFinite(v) ? clamp(v, -1, 1) : 0);

/** The next gate of a timed flight, if any. */
export const nextGate = (s: FlightState): Gate | undefined => (s.mode === 'timed' ? placeOf(s.place).course[s.gates.length] : undefined);
export const hasFinished = (s: FlightState): boolean => s.mode === 'timed' && s.gates.length === placeOf(s.place).course.length;
/** Time of a finished timed flight, ticks. */
export const timeOf = (s: FlightState): number => s.gates[s.gates.length - 1] ?? 0;

/** Behind the results the aircraft flies on in a wide circle over the field, by itself. For the picture only. */
export function circle(s: FlightState): FlightState {
  const place = placeOf(s.place);
  const { p } = s.body;
  const [cx, cy] = place.start.p;
  const a = Math.atan2(p[1] - cy, p[0] - cx) + 0.7;
  const aim: Vec3 = [cx + Math.cos(a) * 24, cy + Math.sin(a) * 24, place.start.p[2] + 12];
  const next = step({ ...s, mode: 'free', gates: [], assist: 'steady', phase: s.phase === 'finished' ? 'flying' : s.phase }, flyTo(planeOf(s.plane), s.body, aim));
  return next;
}

/** Saves of the first prototype: free flights without a clock. */
export function migrateState(state: unknown, from: number): FlightState | undefined {
  if (from !== 1 || !isRecord(state) || state.v !== 1) return undefined;
  const next = { ...state, v: STATE_VERSION, clock: state.tick, gates: [] };
  return isValidState(next) ? next : undefined;
}

/** Height above ground or water below the wheels, m. */
export const heightOf = (s: FlightState): number => Math.max(0, s.body.p[2] - floorAt(placeOf(s.place), s.body.p[0], s.body.p[1]) - GEAR);

const isNum = (v: unknown, max: number): v is number => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= max;
const isVec = (v: unknown, max: number, n = 3): boolean => Array.isArray(v) && v.length === n && v.every((c) => isNum(c, max));
const isPoint = (v: unknown, place: PlaceDef): v is Vec3 => isVec(v, 1000) && Math.abs((v as number[])[0]!) <= place.half[0] + 60 && Math.abs((v as number[])[1]!) <= place.half[1] + 60 && Math.abs((v as number[])[2]!) <= place.ceiling + 60;
const TICKS = 1e9;

export function isValidState(value: unknown): value is FlightState {
  if (!isRecord(value) || value.v !== STATE_VERSION || !isUint32(value.seed)) return false;
  if (!isOneOf(value.place, PLACE_IDS) || !isOneOf(value.mode, MODES) || !isOneOf(value.plane, PLANE_IDS) || !isOneOf(value.assist, ASSISTS) || !isOneOf(value.phase, PHASES)) return false;
  const place = placeOf(value.place);
  const timed = value.phase === 'held' || value.phase === 'tumble';
  if (!isInt(value.timer, timed ? 1 : 0, timed ? Math.max(COUNTDOWN, TUMBLE) : 0)) return false;
  if (!isArrayOf(value.gates, (n): n is number => isInt(n, 1, TICKS)) || value.gates.some((n, i, all) => n > (value.clock as number) || (i > 0 && n <= all[i - 1]!))) return false;
  if (value.gates.length > (value.mode === 'timed' ? place.course.length : 0) || (value.gates.length === place.course.length && value.phase !== 'finished')) return false;
  if (![value.tick, value.clock, value.since, value.air, value.mishaps, value.landings].every((n) => isInt(n, 0, TICKS))) return false;
  const b = value.body;
  if (!isRecord(b) || !isPoint(b.p, place) || !isVec(b.v, 200) || !isVec(b.w, 100) || !isVec(b.q, 1.001, 4)) return false;
  const q = b.q as readonly number[];
  if (Math.abs(q.reduce((sum, c) => sum + c * c, 0) - 1) > 0.001) return false;
  if (!isNum(value.throttle, 1) || value.throttle < 0 || typeof value.ground !== 'boolean' || typeof value.returning !== 'boolean') return false;
  if (value.lastCrash !== null && !isOneOf(value.lastCrash, CRASHES)) return false;
  return isArrayOf(value.spots, (s): s is Spot => isRecord(s) && isPoint(s.p, place) && isNum(s.h, 7)) && value.spots.length <= SPOTS;
}
