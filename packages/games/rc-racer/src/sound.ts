/**
 * What a race sounds like, told from its states alone (pure). `soundsBetween` finds what happened in a tick, `frameOf` says
 * how motors, tyres and ground sound right now. How it is made audible is the business of `audio.ts`. Everything that can be
 * heard can also be seen or read: sound is never needed to play.
 */
import { airborne, type BoosterKind } from './boosters';
import { carSpec } from './cars';
import { HZ } from './physics';
import { COUNTDOWN_TICKS, hasFinished, playerOf, rocketComing, trackById, type CarState, type RaceState } from './rules';
import { surfaceAt, trackOn, windowOf, type SurfaceId } from './track';

export type SoundId =
  | 'count'
  | 'go'
  | 'lap'
  | 'finish'
  | 'pickup'
  | `use-${BoosterKind}`
  | 'hit'
  | 'warn'
  | 'slip'
  | 'stick'
  | 'absorb'
  | 'bump'
  | 'clack'
  | 'land'
  | 'fall'
  | 'back'
  | 'tip';

export interface Sound {
  readonly id: SoundId;
  /** 0 … 1: how hard, and how near. */
  readonly level: number;
  /** −1 left … 1 right. */
  readonly pan: number;
}

export interface MotorSound {
  /** Turning speed: 0 at a standstill, 1 at the car's top speed. */
  readonly rev: number;
  /** 0 standing, rolling or braking … 1 pulling hard; holding its speed takes a little less than half. */
  readonly load: number;
  readonly level: number;
  readonly pan: number;
}

export interface SoundFrame {
  /** The player's car first. */
  readonly motors: readonly MotorSound[];
  /** Wheels on the ground: loudness and pitch of the noise, Hz. */
  readonly roll: { readonly level: number; readonly hz: number };
  /** Sliding tyres. */
  readonly skid: number;
}

/** Changes of speed in one tick that no motor, brake or slope can cause are knocks, m/s. */
export const KNOCK = 0.6;
/** Distance at which another car is a quarter as loud, m. */
const NEAR = 1.6;

const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));

/** How something at (x, y) reaches the player's ears: the view looks the way the player's car points. */
export function heard(me: CarState, x: number, y: number): { readonly level: number; readonly pan: number } {
  const [dx, dy] = [x - me.x, y - me.y];
  const d = Math.hypot(dx, dy);
  const right = dx * Math.sin(me.h) - dy * Math.cos(me.h);
  return { level: 1 / (1 + 3 * (d / NEAR) ** 2), pan: d < 1e-6 ? 0 : clamp((0.8 * right) / (d + 0.4), -0.8, 0.8) };
}

/** What each kind of ground sounds like under rolling wheels: how loud, and how bright (Hz). */
export const GROUND_SOUND: Readonly<Record<SurfaceId, readonly [number, number]>> = {
  floor: [0.25, 900],
  carpet: [0.18, 320],
  grass: [0.5, 700],
  gravel: [1, 1700],
  tiles: [0.32, 1200],
  water: [0.75, 1000],
  sand: [0.6, 520],
  leaves: [0.8, 2300],
  dust: [0.35, 620],
  earth: [0.5, 450],
  mud: [0.6, 260],
  maize: [0.75, 1500]
};

/** Everything that happened to one car in this tick. `other`: another car is close enough to have been touched. */
function carSounds(a: CarState, b: CarState, other: boolean): [SoundId, number][] {
  const out: [SoundId, number][] = [];
  const [was, now] = [a.boost, b.boost];
  if (now.held && now.held !== was.held) out.push(['pickup', 0.6]);
  if (was.held && now.held !== was.held) out.push([`use-${was.held}`, 1]);
  if (now.spin > was.spin) out.push(['hit', 1]);
  if (now.slick > was.slick) out.push(['slip', 0.8]);
  if ((now.stuck ?? 0) > (was.stuck ?? 0)) out.push(['stick', 1]);
  // Gone before its time: it has taken a hit.
  if ((was.bumper ?? 0) > 1 && !now.bumper) out.push(['absorb', 1]);
  if ((b.out ?? 0) > 0 && !((a.out ?? 0) > 0)) out.push(['fall', 1]);
  if ((a.out ?? 0) > 0 && (b.out ?? 0) < 0) out.push(['back', 0.6]);
  else if (b.tip && !a.tip) out.push(['tip', 1]);
  else if (airborne(was) && !airborne(now)) {
    const hard = clamp(-was.vz / 4, 0, 1);
    if (hard > 0.15) out.push(['land', hard]);
  } else if (now.spin === was.spin && now.stuck === was.stuck && now.gust === was.gust && !b.out && !a.out) {
    const dv = Math.hypot(b.vx - a.vx, b.vy - a.vy);
    if (dv > KNOCK) out.push([other ? 'clack' : 'bump', clamp(dv / 4, 0.2, 1)]);
  }
  return out;
}

/** The sounds of the step from one state to the next, the player's own in the middle, others by place and distance. */
export function soundsBetween(before: RaceState, after: RaceState): Sound[] {
  const list: Sound[] = [];
  const say = (id: SoundId, level = 1, pan = 0) => list.push({ id, level, pan });
  if (after.phase === 'countdown') {
    // The first number at the very beginning, the others when they appear.
    const left = (s: RaceState) => (s.phase === 'countdown' && s.countdown < COUNTDOWN_TICKS ? Math.ceil(s.countdown / HZ) : 0);
    if (left(after) !== left(before)) say('count');
    return list;
  }
  if (before.phase === 'countdown' && after.phase === 'running') say('go');
  if (before.cars.length !== after.cars.length) return list;
  const me = playerOf(after);
  after.cars.forEach((b, i) => {
    const a = before.cars[i] as CarState;
    const other = after.cars.some((c, k) => k !== i && Math.hypot(c.x - b.x, c.y - b.y) < carSpec(c.car).radius + carSpec(b.car).radius + 0.08);
    const at = i === 0 ? { level: 1, pan: 0 } : heard(me, b.x, b.y);
    for (const [id, level] of carSounds(a, b, other)) if (level * at.level > 0.04) say(id, level * at.level, at.pan);
  });
  if (after.rockets.length && rocketComing(after) && !rocketComing(before)) say('warn');
  const mine = playerOf(before);
  if (hasFinished(after, me) && !hasFinished(before, mine)) say('finish');
  else if (me.lap > mine.lap && mine.lap > 0) say('lap');
  return list;
}

/** Motors, tyres and ground at a moment, from two states one tick apart. */
export function frameOf(before: RaceState, after: RaceState): SoundFrame {
  const me = playerOf(after);
  const moving = after.phase !== 'countdown' && after.phase !== 'ready';
  const motors = after.cars.map((c, i): MotorSound => {
    const spec = carSpec(c.car);
    const a = before.cars[i] ?? c;
    const ahead = Math.abs(c.vx * Math.cos(c.h) + c.vy * Math.sin(c.h));
    const was = Math.abs(a.vx * Math.cos(a.h) + a.vy * Math.sin(a.h));
    const quiet = (c.out ?? 0) > 0 || Boolean(c.tip);
    const at = i === 0 ? { level: 1, pan: 0 } : heard(me, c.x, c.y);
    // In the air the wheels turn freely.
    const rev = clamp(ahead / spec.topSpeed, 0, 1.4) * (airborne(c.boost) ? 1.15 : 1) + (c.boost.turbo > 0 ? 0.12 : 0);
    return { rev, load: quiet || (ahead < 0.05 && was < 0.05) ? 0 : clamp(0.45 + ((ahead - was) * HZ) / spec.accel, 0, 1), level: quiet || !moving ? 0 : at.level, pan: at.pan };
  });
  const track = trackOn(trackById(after.track), after.cars[0]?.way);
  const speed = Math.hypot(me.vx, me.vy);
  const side = Math.abs(-me.vx * Math.sin(me.h) + me.vy * Math.cos(me.h));
  const grounded = !airborne(me.boost) && !((me.out ?? 0) > 0);
  const surface = surfaceAt(track, me.x, me.y, windowOf(track, me.nextGate));
  const [loud, hz] = GROUND_SOUND[surface];
  // Tyres squeal on hard ground; loose ground gives way and only gets louder.
  const hard = hz >= 800 && surface !== 'gravel' && surface !== 'leaves' && surface !== 'water';
  return {
    motors,
    roll: { level: grounded ? loud * clamp(speed / 6, 0, 1) * (hard ? 1 : 1 + clamp(side / 3, 0, 0.5)) : 0, hz: hz * (0.8 + 0.4 * clamp(speed / 6, 0, 1)) },
    skid: grounded && hard ? clamp((side - 0.7) / 2.5, 0, 1) : 0
  };
}
