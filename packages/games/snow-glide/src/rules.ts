/** One way down (pure): start, clock, lanterns, the button, tumbling and setting back, the end, and reading saves. */
import { isInt, isOneOf, isRecord, isUint32, normalizeSeed } from '@wp/game-core';
import { FIGURE_IDS, type FigureId } from './figures';
import { GEAR, GEAR_IDS, type GearId } from './gear';
import { clamp, length, type Vec3 } from './math';
import { distance, type Mountain } from './mountain';
import { MOUNTAIN_IDS, mountainOf, type MountainId } from './mountains';
import { DT, heightOver, HZ, HARD, impact, MIDDLE, move, type Body, type Hit, type Input } from './physics';
import { drive } from './pilot';

export const STATE_VERSION = 2;
export const MODES = ['timed', 'journey'] as const;
export type Mode = (typeof MODES)[number];
export const HELPS = ['guided', 'free'] as const;
export type Help = (typeof HELPS)[number];
export const PHASES = ['ready', 'countdown', 'running', 'tumble', 'finished'] as const;
export type Phase = (typeof PHASES)[number];

export interface RunState {
  readonly v: typeof STATE_VERSION;
  readonly seed: number;
  readonly mountain: MountainId;
  readonly mode: Mode;
  readonly gear: GearId;
  readonly figure: FigureId;
  readonly help: Help;
  readonly phase: Phase;
  /** Ticks left of countdown or tumble. */
  readonly timer: number;
  /** Ticks since the start; runs on while tumbling. */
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
}
const standing = (m: Mountain, x: number, u: number, speed = 0): Body => {
  const y = m.centre(x) + u;
  const h = Math.atan2(m.centre(x + 5) - m.centre(x), 5);
  return { p: [x, y, m.height(x, y)], v: [Math.cos(h) * speed, Math.sin(h) * speed, 0], h, lean: 0, ground: true, wing: false, legs: 0, swing: 0, since: 0 };
};
export function newRun(o: RunOptions): RunState {
  const mountain = o.mountain ?? 'lights';
  return { v: STATE_VERSION, seed: normalizeSeed(o.seed), mountain, mode: o.mode ?? 'timed', gear: o.gear ?? 'ski', figure: o.figure ?? FIGURE_IDS[0], help: o.help ?? 'guided', phase: 'ready', timer: 0, clock: 0, body: standing(mountainOf(mountain), 0, 0), wish: 0, lit: [], mishaps: 0, lastHit: null, stuck: 0, landing: null };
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
export function deedOf(s: RunState): Deed {
  if (s.phase !== 'running') return null;
  const b = s.body;
  if (b.ground) return 'jump';
  if (b.wing) return b.since >= HOLD ? 'pack' : null;
  return heightOver(mountainOf(s.mountain), b) >= OPEN_FROM ? 'open' : null;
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

export function step(s: RunState, input: Press): RunState {
  if (s.phase === 'ready' || s.phase === 'finished') return s;
  if (s.phase === 'countdown') return s.timer > 1 ? { ...s, timer: s.timer - 1 } : { ...s, phase: 'running', timer: 0 };
  const m = mountainOf(s.mountain);
  const clock = s.clock + 1;
  if (s.phase === 'tumble') return tumble(m, { ...s, clock });

  let b = s.body;
  let wish = input.act ? REMEMBER : Math.max(0, s.wish - 1);
  let { steer, pace } = input;
  if (s.help === 'guided') {
    const hand = drive(m, b, GUIDED_SPEED);
    if (Math.abs(steer) < 0.05) steer = hand.steer;
    // The hand never holds back who wants to be fast.
    if (Math.abs(pace) < 0.05) pace = hand.pace;
    if (hand.act) wish = Math.max(wish, 1);
  }
  const deed = deedOf(s);
  if (wish > 0 && deed) {
    if (deed === 'jump') b = { ...b, ground: false, since: 0, v: [b.v[0], b.v[1], b.v[2] + GEAR[s.gear].pop], p: [b.p[0], b.p[1], b.p[2] + 0.02] };
    else b = { ...b, wing: deed === 'open', since: 0 };
    wish = 0;
  } else if (!b.ground && !b.wing && heightOver(m, b) > OPEN_FROM) {
    // Too deep a fall: the glider opens by itself at the last moment and catches it, for the price of speed.
    const end = impact(m, b, 0.8);
    if (end && end.into > HARD) b = { ...b, wing: true, since: 0, v: [b.v[0] * 0.55, b.v[1] * 0.55, b.v[2] * 0.25] };
  }
  const moved = move(m, GEAR[s.gear], b, { steer, pace }, windAt(s));
  b = moved.body;
  const lit = [...s.lit];
  while (lit.length < m.def.lanterns.length && b.p[0] >= m.def.lanterns[lit.length]!) lit.push(clock);
  const next: RunState = { ...s, clock, body: b, wish, lit, stuck: length(b.v) < 1 ? s.stuck + 1 : 0, landing: s.body.wing && b.ground ? { at: clock, touch: moved.touch } : s.landing };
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
function tumble(m: Mountain, s: RunState): RunState {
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
export const isDown = (s: RunState): boolean => s.lit.length === mountainOf(s.mountain).def.lanterns.length;

/* ---------- Saves ---------- */
const num = (v: unknown, limit = 1e5): v is number => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= limit;
const vec = (v: unknown): v is Vec3 => Array.isArray(v) && v.length === 3 && v.every((x) => num(x));
const isBody = (b: unknown): b is Body => isRecord(b) && vec(b.p) && vec(b.v) && num(b.h, 4) && num(b.lean, 1.001) && typeof b.ground === 'boolean' && typeof b.wing === 'boolean' && !(b.ground && b.wing) && num(b.legs, 1.001) && b.legs >= 0 && num(b.swing) && isInt(b.since, 0);
/** Version 1 knew nothing of legs: they stand. Everything else goes on as it was. */
export function migrateState(old: unknown, from: number): RunState | undefined {
  if (from !== 1 || !isRecord(old) || old.v !== 1 || !isRecord(old.body)) return undefined;
  const next = { ...old, v: STATE_VERSION, body: { ...old.body, legs: 0, swing: 0 } };
  return isValidState(next) ? next : undefined;
}
export function isValidState(s: unknown): s is RunState {
  if (!isRecord(s) || s.v !== STATE_VERSION || !isUint32(s.seed)) return false;
  if (!isOneOf(s.mountain, MOUNTAIN_IDS) || !isOneOf(s.mode, MODES) || !isOneOf(s.gear, GEAR_IDS) || !isOneOf(s.figure, FIGURE_IDS) || !isOneOf(s.help, HELPS) || !isOneOf(s.phase, PHASES)) return false;
  if (!isInt(s.timer, 0, COUNTDOWN) || !isInt(s.clock, 0) || !isInt(s.wish, 0, REMEMBER) || !isInt(s.mishaps, 0) || !isInt(s.stuck, 0, STUCK + 1) || !isBody(s.body)) return false;
  if (s.lastHit !== null && s.lastHit !== 'solid' && s.lastHit !== 'fall') return false;
  if (s.landing !== null && !(isRecord(s.landing) && isInt(s.landing.at, 0) && num(s.landing.touch))) return false;
  const [lit, clock] = [s.lit, s.clock];
  return Array.isArray(lit) && lit.length <= mountainOf(s.mountain).def.lanterns.length && lit.every((t, i) => isInt(t, 0, clock) && (i === 0 || t >= (lit[i - 1] as number)));
}
