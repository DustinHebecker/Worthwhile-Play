/** Sticks for fingers and keys (pure). Two thumbs as on a real transmitter: right stick flies, left stick throttle and rudder. */
import { clamp } from './math';

/** Way from the middle to full deflection, CSS pixels. */
export const STICK_REACH = 62;
/** Around the middle nothing happens, so a resting thumb flies straight on. */
export const DEAD = 0.1;
/** The lever's full way, CSS pixels. */
export const LEVER_REACH = 170;
/** The same for a lever that springs back to its middle: about as far as the other stick. */
export const SPRING_REACH = 125;

/** Deflection for a finger's way from where it touched down: gentle in the middle, all of it at the edge. */
export function deflect(way: number, reach = STICK_REACH): number {
  const t = clamp(way / reach, -1, 1);
  const k = Math.max(0, Math.abs(t) - DEAD) / (1 - DEAD);
  return Math.sign(t) * k * (0.45 + 0.55 * k) + 0;
}

export interface Drag {
  readonly side: 'left' | 'right';
  readonly x0: number;
  readonly y0: number;
  readonly x: number;
  readonly y: number;
  /** The lever's position when the finger came down. */
  readonly lever: number;
}
/** Right thumb: roll and pitch (up on the screen climbs unless inverted). */
export const flyStick = (d: Drag, inverted: boolean): { roll: number; pitch: number } => {
  const up = deflect(d.y0 - d.y);
  return { roll: deflect(d.x - d.x0), pitch: inverted ? -up + 0 : up };
};
/** Left thumb: the lever moves with the finger and stays; sideways is the rudder (needs a clear movement). */
export const leverOf = (d: Drag, springs = false): number => clamp(d.lever + (d.y0 - d.y) / (springs ? SPRING_REACH : LEVER_REACH), 0, 1);
export const rudderOf = (d: Drag): number => {
  const way = deflect(d.x - d.x0);
  return Math.abs(d.x - d.x0) > Math.abs(d.y - d.y0) ? way : 0;
};

/** Seconds from the middle to full deflection with a key, and back. */
export const KEY_IN = 0.22;
export const KEY_OUT = 0.1;
/** A key moves the stick there instead of jumping. */
export function towards(now: number, wanted: number, dt: number): number {
  const back = wanted === 0 || (now !== 0 && Math.sign(wanted) !== Math.sign(now));
  const d = wanted - now;
  const reach = dt / (back ? KEY_OUT : KEY_IN);
  return Math.abs(d) <= reach ? wanted : now + Math.sign(d) * reach;
}
/** How fast W and S move the lever, 1/s. */
export const LEVER_RATE = 0.7;
/** The same for a lever that springs back. */
export const SPRING_RATE = 2.2;
