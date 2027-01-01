/** Where the following camera may be and look (pure): never inside the road it has just passed over, and into the bend that comes. */
import { groundZ } from '../land';
import { besideAt, laid, levelAt, nearestSample, type CompiledTrack, type Vec2, type Window } from '../track';

/** The least the camera stays above the road under it, m. */
export const CLEARANCE = 0.35;

/**
 * Height of the road under the camera, m, or `floor` (the car's) if that is higher or there is no road. Behind a car that drops off
 * an edge the camera is still above the higher road: it must not sink into it with the car.
 */
export function roadUnder(track: CompiledTrack, x: number, y: number, part: Window | undefined, floor: number): number {
  if (!track.hilly) return floor;
  if (track.ground && laid(track, nearestSample(track, x, y, part))) return Math.max(floor, groundZ(track.ground, x, y));
  const { i, off } = besideAt(track, x, y, part);
  const [c, t] = [track.centre[i]!, track.tangent[i]!];
  // Beside the road or before its beginning there is nothing to sink into.
  if (track.pit[i] || Math.abs(off) > track.half[i]! + 0.3 || Math.abs((x - c[0]) * t[0] + (y - c[1]) * t[1]) > 0.2) return floor;
  return Math.max(floor, levelAt(track, i, off));
}

/** So high a car may fly before the view goes up with it, m: a short hop is seen from the road. */
const RISES = 0.35;
/** The height the view keeps to: the ground under the car, and high above it (over a gap, off a deck) the car itself, which would else leave the picture. */
export const viewFloor = (level: number, lift: number): number => Math.max(level, lift - RISES);

/** The view looks towards where the car will be in so many seconds, between a nearest and a farthest point, m. */
const LEAD = { time: 1.2, near: 2.6, far: 7 } as const;
/** So much of the way there it turns, and never further than this from the car's own direction, rad. */
const SHARE = 0.7;
const MOST = 0.7;
/** A car that points further away from the road than this (turned round, crosswise) is looked after, not the road, rad. */
const LOST = 1.3;

/** The direction to look in, rad: the car's, turned towards the road ahead, so that what lies behind a bend is seen in time. */
export function gazeOf(track: CompiledTrack, x: number, y: number, h: number, speed: number, part: Window | undefined): number {
  const n = track.centre.length;
  const i = nearestSample(track, x, y, part);
  const ahead = Math.max(LEAD.near, Math.min(LEAD.far, speed * LEAD.time));
  // Along the driving line; samples are a tenth of a metre apart.
  let [k, run] = [i, 0];
  let p = track.path[i] as Vec2;
  for (; run < ahead && k < i + n; k++) {
    const q = track.path[(k + 1) % n] as Vec2;
    run += Math.hypot(q[0] - p[0], q[1] - p[1]);
    p = q;
  }
  const from = track.path[i] as Vec2;
  const wanted = Math.atan2(p[1] - from[1], p[0] - from[0]);
  const off = Math.atan2(Math.sin(wanted - h), Math.cos(wanted - h));
  // Fades out towards a car that stands crosswise instead of jumping.
  const fade = Math.max(0, Math.min(1, (LOST - Math.abs(off)) / 0.4 + 0.5));
  return h + Math.max(-MOST, Math.min(MOST, off * SHARE)) * fade;
}

/** The least width of the picture's field of view and the greatest height, degrees: an upright phone would else see only a slit. */
const WIDE = 48;
const TALL = 88;

/** Field of view upright, degrees, for the shape of the picture (width : height); `more` opens it a little with speed. */
export function fieldOf(aspect: number, more: number): number {
  const needed = (Math.atan(Math.tan((WIDE * Math.PI) / 360) / aspect) * 360) / Math.PI;
  return Math.max(58 + more, Math.min(TALL, needed));
}

export type CameraMode = 'chase' | 'high' | 'overhead';

/** Camera offsets per view: distance behind the car, height, look-ahead, follow rate (1/s: the same at 20 and at 120 frames per second). */
export interface View {
  readonly back: number;
  readonly up: number;
  readonly ahead: number;
  readonly follow: number;
}
const VIEW: Readonly<Record<CameraMode, View>> = {
  chase: { back: 1.15, up: 0.62, ahead: 0.85, follow: 9.8 },
  high: { back: 2.0, up: 1.6, ahead: 0.6, follow: 6.3 },
  overhead: { back: 0.01, up: 4.2, ahead: 0, follow: 13.4 }
};
/** How fast the view turns, 1/s. */
export const GAZE = 9;

/**
 * Where the camera is. Reduced motion: farther, higher and slower to follow. Portrait: much higher and looking farther ahead, so the
 * narrow picture shows the road rather than the walls.
 */
export function viewOf(mode: CameraMode, portrait: boolean, calm: boolean): View {
  const v = VIEW[mode];
  if (mode === 'overhead') return calm ? { ...v, follow: v.follow / 2 } : v;
  const k = calm ? 1.35 : 1;
  return { back: v.back * k * (portrait ? 1.15 : 1), up: v.up * k * (portrait ? 2.1 : 1), ahead: v.ahead + (portrait ? 0.9 : 0), follow: calm ? v.follow / 2 : v.follow };
}
