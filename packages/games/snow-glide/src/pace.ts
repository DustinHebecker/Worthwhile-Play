/**
 * What makes a rider faster or slower right now (pure), so that the picture can show it: one learns it by trying, without reading
 * anything. The shares are the same terms as in `ride` (physics.ts); a test adds them up and compares with what really happens.
 */
import type { Gear } from './gear';
import { clamp, dot, G, length, mix } from './math';
import { onSlope, type Mountain } from './mountain';
import { DT, FRICTION, gripOn, SHELTER, SKID, under, type Body, type Input } from './physics';

/** Shares of the change of speed, m/s²; what brakes is negative. */
export interface Shares {
  readonly slope: number;
  readonly ground: number;
  readonly loose: number;
  readonly air: number;
  readonly brake: number;
  readonly slide: number;
  readonly push: number;
}
const NOTHING: Shares = { slope: 0, ground: 0, loose: 0, air: 0, brake: 0, slide: 0, push: 0 };
const dragOf = (gear: Gear, pace: number): number => (pace > 0 ? mix(gear.drag, gear.tuck, pace) : gear.drag);

export function sharesOn(m: Mountain, gear: Gear, b: Body, i: Input, lee: number): Shares {
  const speed = length(b.v);
  if (!b.ground || speed < 0.5) return NOTHING;
  const [x, y] = b.p;
  const n = under(m, b.p, b.v);
  const { f, l } = onSlope(n, b.h);
  const forward = dot(b.v, f);
  const side = dot(b.v, l);
  const along = forward / speed;
  const snow = m.snow(x, y);
  const hard = 1 - 0.6 * snow.ice;
  const powder = 1 - snow.piste - snow.ice;
  const back = -Math.abs(along);
  return {
    slope: (-G * b.v[2]) / speed,
    ground: back * FRICTION * G * hard,
    loose: back * gear.sink * powder * speed,
    air: back * dragOf(gear, i.pace) * (1 - SHELTER * lee) * speed * speed,
    brake: i.pace < 0 ? back * -i.pace * 7 * hard : 0,
    // What slips away sideways is lost, tick by tick.
    slide: ((side * side) / speed) * ((Math.exp(-2 * gripOn(m, gear, x, y) * SKID * DT) - 1) / (2 * DT)),
    push: forward < gear.push && i.pace >= 0 ? 3 : 0
  };
}
export const sumOf = (s: Shares): number => s.slope + s.ground + s.loose + s.air + s.brake + s.slide + s.push;

export const FASTER = ['legs', 'crouch', 'lee', 'push', 'steep'] as const;
export const SLOWER = ['brake', 'help', 'slide', 'loose', 'flat', 'wind'] as const;
export type Faster = (typeof FASTER)[number];
export type Slower = (typeof SLOWER)[number];

/** Steeper than this pulls more than usual, m/s²; flatter than `FLAT` hardly at all. */
const STEEP = 3.2;
const FLAT = 0.8;
/** Below this a cause is not worth a word. */
const WORTH = 0.35;
const greatest = <T extends string>(list: readonly (readonly [T, number])[]): T | null => {
  let best: readonly [T, number] | null = null;
  for (const c of list) if (c[1] > WORTH && (!best || c[1] > best[1])) best = c;
  return best?.[0] ?? null;
};
/**
 * The one thing that helps and the one that brakes most. What the player can do counts three times as much as the mountain. `helped`: not the player brakes but the
 * helping hand, and that has a word of its own, or one would learn the wrong thing.
 */
export function causesOf(gear: Gear, b: Body, i: Input, lee: number, s: Shares, legs: number, helped = false): { readonly up: Faster | null; readonly down: Slower | null } {
  if (!b.ground) return { up: null, down: null };
  const v2 = length(b.v) ** 2;
  const crouch = clamp(i.pace, 0, 1);
  return {
    up: greatest<Faster>([['legs', 3 * legs], ['crouch', 3 * (gear.drag - gear.tuck) * crouch * v2], ['lee', 3 * SHELTER * lee * dragOf(gear, i.pace) * v2], ['push', s.push / 3], ['steep', s.slope - STEEP]]),
    // The wind is told only where crouching would help and nothing else brakes more.
    down: greatest<Slower>([[helped ? 'help' : 'brake', -s.brake], ['slide', -s.slide], ['loose', -s.loose], ['flat', s.slope < FLAT ? FLAT - s.slope : 0], ['wind', crouch < 0.3 ? -s.air / 4 : 0]])
  };
}

/** What the gauge shows. It follows with a little delay, so that figures and words can be read. */
export interface Feel {
  /** Change of speed, m/s². */
  readonly trend: number;
  /** Speed won by the legs within the last moments, m/s². */
  readonly legs: number;
  readonly up: Faster | null;
  readonly down: Slower | null;
  /** Ticks since either word changed. */
  readonly since: readonly [number, number];
}
export const CALM: Feel = { trend: 0, legs: 0, up: null, down: null, since: [99, 99] };
/** A word stays at least this long, ticks. */
export const HOLD = 36;
export function sense(m: Mountain, gear: Gear, last: Feel, before: Body, now: Body, i: Input, lee: number, helped = false): Feel {
  const change = clamp((length(now.v) - length(before.v)) / DT, -15, 15);
  const won = before.ground && now.ground && now.legs < before.legs ? Math.max(0, now.swing - before.swing) / DT : 0;
  const trend = last.trend + (change - last.trend) * (DT / 0.35);
  const legs = last.legs + (won - last.legs) * (DT / (won > last.legs ? 0.15 : 0.6));
  const next = causesOf(gear, now, i, lee, sharesOn(m, gear, now, i, lee), legs, helped);
  const word = <T>(old: T, fresh: T, since: number): readonly [T, number] => (old === fresh || since < HOLD ? [old, since + 1] : [fresh, 0]);
  const [up, a] = word(last.up, next.up, last.since[0]);
  const [down, z] = word(last.down, next.down, last.since[1]);
  return { trend, legs, up, down, since: [a, z] };
}
/** −2 … 2: how many arrows, and which way. */
export const arrowsOf = (trend: number): number => (Math.abs(trend) < 0.5 ? 0 : Math.sign(trend) * (Math.abs(trend) < 2 ? 1 : 2));
/** The gauge ends here, m/s. */
export const TOP = 32;
/** Where the bar ends now and where it will be in a moment if it goes on like this, 0 … 1. */
export const barOf = (speed: number, trend: number): { readonly now: number; readonly soon: number } => ({ now: clamp(speed / TOP, 0, 1), soon: clamp((speed + trend * 1.5) / TOP, 0, 1) });
