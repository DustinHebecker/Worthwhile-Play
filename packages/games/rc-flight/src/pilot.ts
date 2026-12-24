/** Computer pilot (pure): follows the course's line with the steady assistance and the sticks a player has. */
import { gateAxis, lineOf, LINE_STEPS } from './course';
import { add, axesOf, clamp, dot, headingOf, length, sub, wrapAngle, type Vec3 } from './math';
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

export const SKILLS = ['easy', 'medium', 'hard'] as const;
export type Skill = (typeof SKILLS)[number];
/** Computer pilots differ in the speed they hold, as a share of the aircraft's cruising speed. Aircraft and air are the same. */
export const PACE: Readonly<Record<Skill, number>> = { easy: 0.84, medium: 0.93, hard: 1.02 };

/** The point to fly towards: ahead on the line (`side` m to the left of it), never far beyond the next gate. */
export function aimOf(place: PlaceDef, b: Pick<Body, 'p' | 'v'>, gate: number, side = 0): Vec3 {
  const line = courseLine(place);
  const end = Math.min(line.length - 1, (gate + 1) * LINE_STEPS);
  let near = Math.max(0, gate * LINE_STEPS - LINE_STEPS / 2);
  for (let i = near; i <= end; i++) if (length(sub(line[i]!, b.p)) < length(sub(line[near]!, b.p))) near = i;
  // Missed: beyond the gate without having gone through, or on the way back from there. Fly well back before turning in again.
  const g = place.course[gate];
  if (g && near >= end - 14) {
    const axis = gateAxis(g);
    if (dot(sub(b.p, g.p), axis) > 0 || dot(b.v, axis) < -2) return add(g.p, axis, -45);
  }
  let left = Math.max(6, length(b.v) * AHEAD);
  let i = near;
  while (i < Math.min(line.length - 1, end + LINE_STEPS / 2) && left > 0) {
    left -= length(sub(line[i + 1]!, line[i]!));
    i++;
  }
  const [p, q] = [line[Math.max(0, i - 1)]!, line[i]!];
  const long = Math.max(1e-6, Math.hypot(q[0] - p[0], q[1] - p[1]));
  return [q[0] - ((q[1] - p[1]) / long) * side, q[1] + ((q[0] - p[0]) / long) * side, q[2]];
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
  return { roll: clamp((-bank / s.bank) * 1.15, -1, 1), pitch: clamp(Math.atan2(way[2], flat) / STEADY_CLIMB, -1, 1), yaw: 0, throttle: v > s.cruise * 1.1 ? 0.05 : 0.4 };
}
