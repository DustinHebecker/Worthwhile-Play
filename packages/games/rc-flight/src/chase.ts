/** Where the view from behind stands and looks (pure), so that a load on its rope is seen above the buttons at the lower edge. */

import { add, length, scale, sub, type Vec3 } from './math';
import { nearest, type PlaceDef } from './place';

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
/** How far the view points down, rad. */
const pitchOf = (c: Chase): number => Math.atan2(c.up - c.high, c.back + c.ahead);
/** The same view from farther up, at the same distance: `by` rad more. What hangs below the aircraft stays at its height in the picture, the aircraft comes closer to it. */
export function raised(c: Chase, by: number): Chase {
  if (by <= 0) return c;
  const [r, a] = [Math.hypot(c.back, c.up), Math.atan2(c.up, c.back) + by];
  const [back, up] = [r * Math.cos(a), r * Math.sin(a)];
  const pitch = Math.atan2(up - c.high, back) - Math.atan2(c.up - c.high, c.back) + pitchOf(c);
  return { back, up, ahead: c.ahead, high: up - Math.tan(pitch) * (back + c.ahead) };
}
/** How far one sees from one point towards another before something solid stands there, m; at most as far as the other one. */
export function sightOf(place: PlaceDef, from: Vec3, to: Vec3, seconds: number): number {
  const d = sub(to, from);
  const long = length(d);
  for (let s = 0.5; s <= long; s += 0.35) if ((nearest(place, add(from, scale(d, s / long)), seconds)?.d ?? 9) < 0.25) return Math.min(long, Math.max(0.9, s));
  return long;
}
/** Ways up that are tried while the view is blocked, rad. */
export const LIFTS = [0, 0.25, 0.5, 0.75, 1] as const;
/**
 * Where the eye stands, `ahead` being the direction of flight seen from above. If something is behind it, it goes nearer. With a load on its rope that would
 * put the load at the lower edge: then it goes up, as far as needed, and nearer only if that does not help.
 * `by`: how far up it went, rad.
 */
export function eyeOf(place: PlaceDef, at: Vec3, ahead: readonly [number, number], c: Chase, seconds: number, lift: boolean): { readonly p: Vec3; readonly by: number } {
  let best: { readonly to: Vec3; readonly share: number; readonly by: number } | undefined;
  for (const by of lift ? LIFTS : [0]) {
    const { back, up } = raised(c, by);
    const to: Vec3 = [at[0] - ahead[0] * back, at[1] - ahead[1] * back, at[2] + up];
    const share = sightOf(place, at, to, seconds) / Math.hypot(back, up);
    if (!best || share > best.share + 0.05) best = { to, share, by };
    if (share >= 1) break;
  }
  const { to, share, by } = best!;
  return { p: add(at, scale(sub(to, at), Math.min(1, share))), by };
}
/** Height in the picture of something `below` the aircraft, −1 lower edge … 1 upper edge. */
export function heightIn(c: Chase, below: number, upright: boolean): number {
  const pitch = pitchOf(c);
  const down = Math.atan2(c.up + below, c.back);
  return -Math.tan(down - pitch) / Math.tan(((upright ? VIEW.upright : VIEW.wide) * Math.PI) / 360);
}
