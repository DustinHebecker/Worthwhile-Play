/** A thumb and keys as inputs (pure). */
import { clamp } from './math';

/** Way from where the thumb came down to full deflection, CSS pixels. */
export const REACH = 58;
const DEAD = 0.12;
/** Gentle in the middle, all of it at the edge; around the middle a resting thumb does nothing. */
export function deflect(way: number, reach = REACH): number {
  const t = clamp(way / reach, -1, 1);
  const k = Math.max(0, Math.abs(t) - DEAD) / (1 - DEAD);
  return Math.sign(t) * k * (0.5 + 0.5 * k) + 0;
}
export interface Thumb {
  readonly x0: number;
  readonly y0: number;
  readonly x: number;
  readonly y: number;
}
/** Right on the screen is right on the mountain (negative); up is fast. */
export const thumbInput = (t: Thumb): { steer: number; pace: number } => ({ steer: -deflect(t.x - t.x0) + 0, pace: deflect(t.y0 - t.y, REACH * 1.2) });
/** The starting point follows a thumb that wanders beyond the reach, so that turning back works at once. */
export function follow(t: Thumb, x: number, y: number): Thumb {
  const pull = (from: number, to: number, reach: number) => from + Math.sign(to - from) * Math.max(0, Math.abs(to - from) - reach);
  return { x, y, x0: pull(t.x0, x, REACH), y0: pull(t.y0, y, REACH * 1.2) };
}
/** A held key moves the stick there within a moment instead of jumping. */
export function towards(now: number, wanted: number, dt: number): number {
  const reach = dt / (wanted === 0 || (now !== 0 && Math.sign(wanted) !== Math.sign(now)) ? 0.08 : 0.16);
  return Math.abs(wanted - now) <= reach ? wanted : now + Math.sign(wanted - now) * reach;
}
