/** One way down (pure): start, clock, lanterns, the button, tumbling and setting back, the end, and reading saves. */
import { isInt, isOneOf, isRecord, isUint32, normalizeSeed } from '@wp/game-core';
import { FIGURE_IDS, type FigureId } from './figures';
import { GEAR, GEAR_IDS, type GearId } from './gear';
import { clamp, length, type Vec3 } from './math';
import { distance, type Mountain } from './mountain';
import { MOUNTAIN_IDS, mountainOf, type MountainId } from './mountains';
import { DT, heightOver, HZ, HARD, impact, MIDDLE, move, type Body, type Hit, type Input } from './physics';
import { drive } from './pilot';
import { handOf, isHand, leeOf, LEVELS, lineUp, passing, RIVALS, shove, type Level, type Rival } from './race';

export const STATE_VERSION = 3;
export const MODES = ['timed', 'race', 'journey'] as const;
export type Mode = (typeof MODES)[number];
export const HELPS = ['guided', 'free'] as const;
export type Help = (typeof HELPS)[number];
export const PHASES = ['ready', 'countdown', 'running', 'tumble', 'finished'] as const;
export type Phase = (typeof PHASES)[number];

/** What the player and each of the others have for themselves. */
export interface Rider {
  readonly gear: GearId;
  readonly figure: FigureId;
  readonly phase: Phase;
  /** Ticks left of countdown or tumble. */
  readonly timer: number;
  /** Ticks since the start; runs on while tumbling and stands still at the end. */
  readonly clock: number;
  readonly body: Body;
  /** Ticks for which a press of the button is still remembered. */
  readonly wish: number;
  /** Clock at each lantern passed. */
  readonly lit: readonly number[];
  readonly mishaps: number;
  readonly lastHit: Hit | null;
  /** Ticks without getting on. */
  readonly stuck: number;
  /** Speed into the snow of the last landing by glider, m/s, and when. */
  readonly landing: { readonly at: number; readonly touch: number } | null;
}
export interface RunState extends Rider {
  readonly v: typeof STATE_VERSION;
  readonly seed: number;
  readonly mountain: MountainId;
  readonly mode: Mode;
  readonly help: Help;
  /** How fast the others are; only for a race, but remembered with every run. */
  readonly level: Level;
  /** The others, only in a race. */
  readonly rivals: readonly Rival[];
}
export interface Press extends Input {
  /** The button went down in this tick. */
  readonly act: boolean;
}
export const IDLE: Press = { steer: 0, pace: 0, act: false };

export const COUNTDOWN = 3 * HZ;
export const TUMBLE = Math.round(1.4 * HZ);
/** A press just before the snow still counts. */
export const REMEMBER = Math.round(0.25 * HZ);
/** Below this height the glider stays packed, m. */
export const OPEN_FROM = 4;
/** After opening it cannot be packed at once by a second tap. */
const HOLD = Math.round(0.6 * HZ);
/** Speed the helping hand holds on snow, m/s. */
export const GUIDED_SPEED = 15;
const STUCK = 4 * HZ;

export interface RunOptions {
  readonly seed: number;
  readonly mountain?: MountainId;
  readonly mode?: Mode;
  readonly gear?: GearId;
  readonly figure?: FigureId;
  readonly help?: Help;
  readonly level?: Level;
}
const standing = (m: Mountain, x: number, u: number, speed = 0): Body => {
  const y = m.centre(x) + u;
  const h = Math.atan2(m.centre(x + 5) - m.centre(x), 5);
  return { p: [x, y, m.height(x, y)], v: [Math.cos(h) * speed, Math.sin(h) * speed, 0], h, lean: 0, ground: true, wing: false, legs: 0, swing: 0, since: 0 };
};
export function newRun(o: RunOptions): RunState {
  const mountain = o.mountain ?? 'lights';
  const m = mountainOf(mountain);
  const seed = normalizeSeed(o.seed);
  const figure = o.figure ?? FIGURE_IDS[0];
  const rider = (gear: GearId, who: FigureId, lane: number): Rider => ({ gear, figure: who, phase: 'ready', timer: 0, clock: 0, body: standing(m, 0, lane), wish: 0, lit: [], mishaps: 0, lastHit: null, stuck: 0, landing: null });
  const mode = o.mode ?? 'timed';
  const row = mode === 'race' ? lineUp(seed, figure) : null;
  return { v: STATE_VERSION, seed, mountain, mode, help: o.help ?? 'guided', level: o.level ?? 'even', ...rider(o.gear ?? 'ski', figure, row?.own ?? 0), rivals: (row?.others ?? []).map((r) => ({ ...rider(r.gear, r.figure, r.lane), phase: 'running', hand: { steer: 0, pace: 0 } })) };
}
export const start = (s: RunState): RunState => (s.phase === 'ready' ? { ...s, phase: 'countdown', timer: COUNTDOWN } : s);

/** Light air through the gorge; its waves come from the seed, its time from the run's clock. */
export function windAt(s: Pick<RunState, 'seed' | 'clock'>): Vec3 {
  const t = s.clock * DT;
  const a = (s.seed % 1000) * 0.00628;
  return [0.6 * Math.sin(t * 0.31 + a), 0.9 * Math.sin(t * 0.43 + a * 3), 0.35 * Math.sin(t * 0.9 + a * 7)];
}

/** What the button does now. */
export type Deed = 'jump' | 'open' | 'pack' | null;
export function deedOf(s: Rider & Pick<RunState, 'mountain'>): Deed {
  return deedOn(mountainOf(s.mountain), s);
}
function deedOn(m: Mountain, s: Rider): Deed {
  if (s.phase !== 'running') return null;
  const b = s.body;
  if (b.ground) return 'jump';
  if (b.wing) return b.since >= HOLD ? 'pack' : null;
  return heightOver(m, b) >= OPEN_FROM ? 'open' : null;
}

/** A free place near the way, where a figure goes on after a mishap. */
export function freeSpot(m: Mountain, x: number, u: number): number {
  const [low, high] = [2 - m.half(x, -1), m.half(x, 1) - 2];
  const from = clamp(u, low, high);
  const free = (v: number): boolean => {
    for (let s = 0; s <= 14; s += 2) {
      const y = m.centre(x + s) + v;
      const at: Vec3 = [x + s, y, m.height(x + s, y) + MIDDLE];
      if (m.near(x + s, 2).some((o) => distance(o, at).d < 1.4)) return false;
    }
    return true;
  };
  for (let k = 0; k <= high - low; k += 1) for (const v of [from + k, from - k]) if (v >= low && v <= high && free(v)) return v;
  return m.lane(x);
}

/** The player's inputs with those of the helping hand where the player gives none; `open` = the hand wants the button. */
function aided(m: Mountain, s: RunState, input: Press, all: readonly Body[]): { readonly press: Press; readonly open: boolean } {
  if (s.help !== 'guided' || s.phase !== 'running') return { press: input, open: false };
  const hand = drive(m, s.body, GUIDED_SPEED, passing(s.body, all));
  // The hand never holds back who wants to be fast.
  return { press: { steer: Math.abs(input.steer) < 0.05 ? hand.steer : input.steer, pace: Math.abs(input.pace) < 0.05 ? hand.pace : input.pace, act: input.act }, open: hand.act };
}
/** The hand brakes, not the player. */
export const brakesByHand = (own: Press, doing: Press): boolean => doing.pace < 0 && own.pace >= 0;
/** What the figure really does with its edges and legs, for picture and sound. */
export const pressOf = (s: RunState, input: Press): Press => aided(mountainOf(s.mountain), s, input, [s.body, ...s.rivals.map((r) => r.body)]).press;

export function step(s: RunState, input: Press): RunState {
  if (s.phase === 'ready' || s.phase === 'finished') return s;
  if (s.phase === 'countdown') return s.timer > 1 ? { ...s, timer: s.timer - 1 } : { ...s, phase: 'running', timer: 0 };
  const m = mountainOf(s.mountain);
  const wind = windAt(s);
  const all = [s.body, ...s.rivals.map((r) => r.body)];
  const { press, open } = aided(m, s, input, all);
  if (open && s.wish <= 1 && !press.act) s = { ...s, wish: 2 };
  const me = onward(m, s, press, wind, leeOf(s.body, all));
  return s.rivals.length ? withRivals(m, s, me, all, wind) : me;
}
/** The others move from the same moment as the player, then everybody makes room for everybody. */
function withRivals(m: Mountain, s: RunState, me: RunState, all: readonly Body[], wind: Vec3): RunState {
  const rivals = s.rivals.map((r, i): Rival => {
    if (r.phase === 'finished') return { ...r, body: rollOut(m, r) };
    const { act, ...hand } = handOf(m, r, i, s.seed, s.level, all);
    return { ...onward(m, r, { ...hand, act }, wind, leeOf(r.body, all)), hand };
  });
  const up = (r: Rider): Body | null => (r.phase === 'running' ? r.body : null);
  const bodies = [up(me), ...rivals.map(up)];
  shove(m, bodies);
  return { ...me, body: bodies[0] ?? me.body, rivals: rivals.map((r, i) => ({ ...r, body: bodies[i + 1] ?? r.body })) };
}
/** The others go on after the player is down, for the picture. */
export function goOn(s: RunState): RunState {
  const all = [s.body, ...s.rivals.map((r) => r.body)];
  return withRivals(mountainOf(s.mountain), s, s, all, windAt(s));
}
/** Nobody waits longer than this for the last one, ticks. */
const LAST = 240 * HZ;
/** Are the times of all the others known? */
export const isSettled = (s: RunState): boolean => s.phase !== 'finished' || !isDown(s) || s.rivals.every((r) => r.phase === 'finished' || r.clock > s.clock + LAST);
/** Lets the others ride to the end, at most `ticks`, so that the results are whole. The player's own part does not change. */
export function settle(s: RunState, ticks = LAST): RunState {
  for (let i = 0; i < ticks && !isSettled(s); i++) s = goOn(s);
  return s;
}
/** Down in the village a figure glides to a stop. */
export const rollOut = (m: Mountain, r: Pick<Rider, 'gear' | 'body'>): Body => (r.body.ground && length(r.body.v) < 0.5 ? r.body : move(m, GEAR[r.gear], r.body, { steer: 0, pace: -0.5 }).body);

/** One rider, one tick. */
function onward<T extends Rider>(m: Mountain, s: T, input: Press, wind: Vec3, lee: number): T {
  const clock = s.clock + 1;
  if (s.phase === 'tumble') return tumble(m, { ...s, clock });
  let b = s.body;
  let wish = input.act ? REMEMBER : Math.max(0, s.wish - 1);
  const deed = deedOn(m, s);
  if (wish > 0 && deed) {
    if (deed === 'jump') b = { ...b, ground: false, since: 0, v: [b.v[0], b.v[1], b.v[2] + GEAR[s.gear].pop], p: [b.p[0], b.p[1], b.p[2] + 0.02] };
    else b = { ...b, wing: deed === 'open', since: 0 };
    wish = 0;
  } else if (!b.ground && !b.wing && heightOver(m, b) > OPEN_FROM) {
    // Too deep a fall: the glider opens by itself at the last moment and catches it, for the price of speed.
    const end = impact(m, b, 0.8);
    if (end && end.into > HARD) b = { ...b, wing: true, since: 0, v: [b.v[0] * 0.55, b.v[1] * 0.55, b.v[2] * 0.25] };
  }
  const moved = move(m, GEAR[s.gear], b, input, wind, lee);
  b = moved.body;
  const lit = [...s.lit];
  while (lit.length < m.def.lanterns.length && b.p[0] >= m.def.lanterns[lit.length]!) lit.push(clock);
  const next: T = { ...s, clock, body: b, wish, lit, stuck: length(b.v) < 1 ? s.stuck + 1 : 0, landing: s.body.wing && b.ground ? { at: clock, touch: moved.touch } : s.landing };
  if (lit.length === m.def.lanterns.length) return { ...next, phase: 'finished', wish: 0 };
  if (moved.hit) return { ...next, phase: 'tumble', timer: TUMBLE, mishaps: s.mishaps + 1, lastHit: moved.hit, wish: 0, body: { ...b, wing: false, ground: false, since: 0, v: [b.v[0] * 0.5, b.v[1] * 0.5, Math.min(2.5, b.v[2] + 3)] } };
  if (next.stuck > STUCK) return { ...next, stuck: 0, body: back(m, b) };
  return next;
}
const back = (m: Mountain, b: Body): Body => {
  const x = Math.max(0, b.p[0]);
  return standing(m, x, freeSpot(m, x, b.p[1] - m.centre(x)), 6);
};
/** Rolls on as a ball of snow, then stands up where the way is free. */
function tumble<T extends Rider>(m: Mountain, s: T): T {
  if (s.timer <= 1) return { ...s, phase: 'running', timer: 0, stuck: 0, body: back(m, s.body) };
  const { p, v } = s.body;
  const slow = 1 - 0.9 * DT;
  let q: Vec3 = [p[0] + v[0] * DT, p[1] + v[1] * DT, p[2] + v[2] * DT];
  let w: Vec3 = [v[0] * slow, v[1] * slow, v[2] - 14 * DT];
  const z = m.height(q[0], q[1]);
  if (q[2] < z) {
    // From high up on a wall it sinks to the ground softly, so nothing falls far.
    q = [q[0], q[1], z];
    w = [w[0], w[1], Math.abs(w[2]) * 0.3];
  }
  return { ...s, timer: s.timer - 1, body: { ...s.body, p: q, v: w } };
}
export const endRun = (s: RunState): RunState => ({ ...s, phase: 'finished', wish: 0 });
export const isDown = (s: Pick<RunState, 'lit' | 'mountain'>): boolean => s.lit.length === mountainOf(s.mountain).def.lanterns.length;

/* ---------- Saves ---------- */
const num = (v: unknown, limit = 1e5): v is number => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= limit;
const vec = (v: unknown): v is Vec3 => Array.isArray(v) && v.length === 3 && v.every((x) => num(x));
const isBody = (b: unknown): b is Body => isRecord(b) && vec(b.p) && vec(b.v) && num(b.h, 4) && num(b.lean, 1.001) && typeof b.ground === 'boolean' && typeof b.wing === 'boolean' && !(b.ground && b.wing) && num(b.legs, 1.001) && b.legs >= 0 && num(b.swing) && isInt(b.since, 0);
/** Version 1 knew nothing of legs: they stand. Version 2 knew no races. Everything else goes on as it was. */
export function migrateState(old: unknown, from: number): RunState | undefined {
  if ((from !== 1 && from !== 2) || !isRecord(old) || old.v !== from || old.mode === 'race' || !isRecord(old.body)) return undefined;
  const next = { ...old, v: STATE_VERSION, level: 'even', rivals: [], body: from === 1 ? { ...old.body, legs: 0, swing: 0 } : old.body };
  return isValidState(next) ? next : undefined;
}
const isRider = (r: Record<string, unknown>, rows: number): boolean => {
  if (!isOneOf(r.gear, GEAR_IDS) || !isOneOf(r.figure, FIGURE_IDS) || !isOneOf(r.phase, PHASES)) return false;
  if (!isInt(r.timer, 0, COUNTDOWN) || !isInt(r.clock, 0) || !isInt(r.wish, 0, REMEMBER) || !isInt(r.mishaps, 0) || !isInt(r.stuck, 0, STUCK + 1) || !isBody(r.body)) return false;
  if (r.lastHit !== null && r.lastHit !== 'solid' && r.lastHit !== 'fall') return false;
  if (r.landing !== null && !(isRecord(r.landing) && isInt(r.landing.at, 0) && num(r.landing.touch))) return false;
  const [lit, clock] = [r.lit, r.clock];
  return Array.isArray(lit) && lit.length <= rows && lit.every((t, i) => isInt(t, 0, clock) && (i === 0 || t >= (lit[i - 1] as number)));
};
export function isValidState(s: unknown): s is RunState {
  if (!isRecord(s) || s.v !== STATE_VERSION || !isUint32(s.seed)) return false;
  if (!isOneOf(s.mountain, MOUNTAIN_IDS) || !isOneOf(s.mode, MODES) || !isOneOf(s.help, HELPS) || !isOneOf(s.level, LEVELS)) return false;
  const rows = mountainOf(s.mountain).def.lanterns.length;
  if (!isRider(s, rows) || !Array.isArray(s.rivals) || s.rivals.length !== (s.mode === 'race' ? RIVALS : 0)) return false;
  // Nobody rides twice, and the others never wait for the start by themselves.
  const who = new Set([s.figure]);
  return s.rivals.every((r) => isRecord(r) && isRider(r, rows) && isHand(r.hand) && r.phase !== 'ready' && r.phase !== 'countdown' && who.size < who.add(r.figure as FigureId).size);
}
