/** Computer pilot (pure): follows the course's line with the steady assistance and the sticks a player has. */
import { lineOf, LINE_STEPS } from './course';
import { axesOf, clamp, headingOf, length, sub, wrapAngle, type Vec3 } from './math';
import { STEADY_CLIMB, type Body, type Sticks } from './physics';
import type { PlaceDef } from './place';
import type { PlaneSpec } from './planes';

const lines = new WeakMap<PlaceDef, readonly Vec3[]>();
export function courseLine(place: PlaceDef): readonly Vec3[] {
  const known = lines.get(place);
  if (known) return known;
  const line = lineOf(place.start, place.course);
  lines.set(place, line);
  return line;
}

/** Seconds of flight the pilot looks ahead. */
export const AHEAD = 0.85;

/** The point to fly towards: ahead on the line, never past the middle of the way behind the next gate. */
export function aimOf(place: PlaceDef, b: Pick<Body, 'p' | 'v'>, gate: number): Vec3 {
  const line = courseLine(place);
  const end = Math.min(line.length - 1, (gate + 1) * LINE_STEPS);
  let near = Math.max(0, gate * LINE_STEPS - LINE_STEPS / 2);
  for (let i = near; i <= end; i++) if (length(sub(line[i]!, b.p)) < length(sub(line[near]!, b.p))) near = i;
  let left = Math.max(6, length(b.v) * AHEAD);
  let i = near;
  while (i < Math.min(line.length - 1, end + LINE_STEPS / 2) && left > 0) {
    left -= length(sub(line[i + 1]!, line[i]!));
    i++;
  }
  return line[i]!;
}

/** Sticks towards a point, for the steady assistance. */
export function flyTo(s: PlaneSpec, b: Body, aim: Vec3): Sticks {
  const way = sub(aim, b.p);
  const flat = Math.max(1, Math.hypot(way[0], way[1]));
  const course = length(b.v) > 2 ? Math.atan2(b.v[1], b.v[0]) : headingOf(axesOf(b.q));
  const off = wrapAngle(Math.atan2(way[1], way[0]) - course);
  // The bank whose bend leads to the point: v² / r = g · tan(bank), r from the chord.
  const v = length(b.v);
  const bank = Math.atan((2 * v * v * Math.sin(clamp(off, -1.5, 1.5))) / (9.81 * flat));
  return { roll: clamp((-bank / s.bank) * 1.15, -1, 1), pitch: clamp(Math.atan2(way[2], flat) / STEADY_CLIMB, -1, 1), yaw: 0, throttle: v > s.cruise * 1.15 ? 0.05 : 0.4 };
}
