/** From a thumb or keys to a bend (pure). Pixels are CSS pixels on the screen, directions those of rules.ts. */
import { between, CIRCLE, turnOf } from './rules';

/** Way of the thumb from where it came down: below `DEAD` it says nothing, at `REACH` the slider is at its end. */
export const DEAD = 9;
export const REACH = 34;

export interface Thumb {
  readonly x0: number;
  readonly y0: number;
  readonly x: number;
  readonly y: number;
}
/** The middle follows a thumb that wanders off, so that turning back works at once. */
export function follow(t: Thumb, x: number, y: number): Thumb {
  const d = Math.hypot(x - t.x0, y - t.y0);
  const k = d > REACH ? 1 - REACH / d : 0;
  return { x, y, x0: t.x0 + (x - t.x0) * k, y0: t.y0 + (y - t.y0) * k };
}
/** The direction a thumb points to, or null while it rests in the middle. */
export function pointed(t: Thumb): number | null {
  const [dx, dy] = [t.x - t.x0, t.y - t.y0];
  if (Math.hypot(dx, dy) < DEAD) return null;
  return turnOf(Math.round((Math.atan2(dy, dx) / (2 * Math.PI)) * CIRCLE));
}
/** Beyond this angle a turn that has begun goes on the same way round. */
const STUBBORN = 13500;
/** The bend that brings `heading` to `wanted`; `before` is the bend of the last step. */
export function towards(heading: number, wanted: number | null, before: number, perStep: number): number {
  if (wanted === null) return 0;
  let way = between(heading, wanted);
  if (Math.abs(way) > STUBBORN && before !== 0 && Math.sign(way) !== Math.sign(before)) way += Math.sign(before) * CIRCLE;
  return Math.round(Math.max(-1, Math.min(1, way / perStep)) * 100);
}
/** Slider: sideways as seen by the person, who sits at `facing` (0: upright, CIRCLE / 2: opposite). */
export function slid(t: Thumb, facing: number): number {
  const a = (facing * 2 * Math.PI) / CIRCLE;
  const way = (t.x - t.x0) * Math.cos(a) + (t.y - t.y0) * Math.sin(a);
  const k = Math.max(0, Math.abs(way) - DEAD / 2) / (REACH - DEAD / 2);
  return Math.round(Math.sign(way) * Math.min(1, k) * 100) + 0;
}
