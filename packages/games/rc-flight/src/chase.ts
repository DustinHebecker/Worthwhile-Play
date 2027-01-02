/** Where the view from behind stands and looks (pure), so that a load on its rope is seen above the buttons at the lower edge. */

/** Upright angle of view, degrees: wide, and on a phone held upright. */
export const VIEW = { wide: 62, upright: 74 } as const;
export interface Chase {
  /** Behind and above the aircraft, m. */
  readonly back: number;
  readonly up: number;
  /** The point looked at: ahead of the aircraft, and above it (below: negative), m. */
  readonly ahead: number;
  readonly high: number;
}
/**
 * `size`: 1 for a large aircraft, less for small ones. `rope`: how far it hangs down, m. With the rope out the view goes back rather than up and looks lower:
 * the load stands a little below the middle, the aircraft in the upper third, and the horizon stays in the picture.
 */
export function chaseOf(size: number, rope: number, calm: boolean, upright: boolean): Chase {
  const [back, up] = calm ? [4.6, 1.7] : [3.5, 1.05];
  return { back: (back * size + rope * 1.36) * (upright ? 1.25 : 1), up: up * size + rope * 0.1, ahead: 3 * size, high: 0.35 * size - rope };
}
/** Height in the picture of something `below` the aircraft, −1 lower edge … 1 upper edge. */
export function heightIn(c: Chase, below: number, upright: boolean): number {
  const pitch = Math.atan2(c.up - c.high, c.back + c.ahead);
  const down = Math.atan2(c.up + below, c.back);
  return -Math.tan(down - pitch) / Math.tan(((upright ? VIEW.upright : VIEW.wide) * Math.PI) / 360);
}
