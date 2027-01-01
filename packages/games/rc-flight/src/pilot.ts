/** Computer pilot (pure): follows the course's line with the steady assistance and the sticks a player has. */
import { gateAxis, lineOf, LINE_STEPS, type Gate } from './course';
import { add, axesOf, clamp, dot, headingOf, length, scale, sub, wrapAngle, type Vec3 } from './math';
import { HZ, STEADY_CLIMB, type Body, type Sticks } from './physics';
import { clearance, floorAt, wayFree, type PlaceDef } from './place';
import type { PlaneSpec } from './planes';
import { aheadOf, leverFor, rotorOf } from './rotor';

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

/** Height above the floor below it that a lost one on rotors keeps, m. */
const OVER = 2.5;
const EASY = 0.8;
/** The same for what hangs on rotors: turn towards the point, slow down for it, climb or sink on the way. */
function hoverTo(s: PlaneSpec, b: Body, aim: Vec3): Sticks {
  const way = sub(aim, b.p);
  const flat = Math.max(0.5, Math.hypot(way[0], way[1]));
  const r = rotorOf(s);
  const nose = aheadOf(b);
  const heading = Math.atan2(nose[1], nose[0]);
  const v = Math.hypot(b.v[0], b.v[1]);
  // Where it is going counts, not where it points; at walking pace the nose does.
  const course = v > 2 ? Math.atan2(b.v[1], b.v[0]) : heading;
  const off = wrapAngle(Math.atan2(way[1], way[0]) - course);
  // As fast as the bend to the point allows, and as the climb to it does.
  const pull = EASY * Math.tan(r.most) * 9.81;
  const round = Math.sqrt((pull * flat) / Math.max(0.05, 2 * Math.abs(Math.sin(clamp(off, -1.5, 1.5)))));
  const limit = ((way[2] > 0 ? r.climb : r.sink) * 0.85 * flat) / Math.max(0.02, Math.abs(way[2]));
  const speed = Math.min(s.cruise, round, limit) * clamp(Math.cos(off) * 1.3, 0, 1);
  // Not quicker round than the lift can pull it, and the nose in the direction of flight.
  const most = pull / Math.max(2, v);
  const turn = clamp(2.6 * off, -most, most) + 1.5 * wrapAngle(course - heading);
  return { roll: 0, pitch: -clamp(speed / s.cruise, 0, 1), yaw: clamp(-turn / s.yaw, -1, 1), throttle: leverFor(s, clamp((way[2] / Math.max(flat, 4)) * Math.max(1.5, v) * 1.25, -r.sink, r.climb)) };
}
/** Sticks towards a point, for the steady assistance. */
export function flyTo(s: PlaneSpec, b: Body, aim: Vec3): Sticks {
  if (s.rotor) return hoverTo(s, b, aim);
  const way = sub(aim, b.p);
  const flat = Math.max(1, Math.hypot(way[0], way[1]));
  const course = length(b.v) > 2 ? Math.atan2(b.v[1], b.v[0]) : headingOf(axesOf(b.q));
  const off = wrapAngle(Math.atan2(way[1], way[0]) - course);
  // The bank whose bend leads to the point: v² / r = g · tan(bank), r from the chord.
  const v = length(b.v);
  // Computer pilots leave a margin: they bank to about eight tenths of what the assistance allows.
  const bank = clamp(Math.atan((2 * v * v * Math.sin(clamp(off, -1.5, 1.5))) / (9.81 * flat)), -EASY * s.bank, EASY * s.bank);
  return { roll: clamp((-bank / s.bank) * 1.15, -1, 1), pitch: clamp(Math.atan2(way[2], flat) / STEADY_CLIMB, -1, 1), yaw: 0, throttle: v > s.cruise * 1.1 ? 0.05 : 0.4 };
}

/** Without a gate for this long the pilot has lost the line and starts a proper approach, ticks. Between two gates lie 8 s at most. */
export const LOST = 11 * HZ;
const isLost = (f: { readonly gates: readonly number[]; readonly since: number }, clock: number): boolean => Math.min(clock - (f.gates[f.gates.length - 1] ?? 0), f.since) > LOST;
/** Radius of the approach circle, m: wider than the tightest bend of every aircraft. Ways from the circle to the gate to choose from, m. */
const WIDE = 15;
const RUN_INS = [18, 24, 30, 38] as const;
const LEAD = 0.45;

/** A circle that leads into the axis of a gate: whoever flies round it comes out in front of the gate in its direction. */
interface Approach {
  readonly at: Vec3;
  /** 1 = anticlockwise. */
  readonly turn: 1 | -1;
  /** Height that is free all round, m. */
  readonly z: number;
  readonly run: number;
  /** Is there a free way down from the circle to the gate? Not for a gate inside a hall. */
  readonly open: boolean;
}
const approaches = new WeakMap<Gate, Approach>();
/** Worked out when a gate is first missed: inside the area, free, with a way down to the gate that an aircraft can follow. */
export function approachOf(place: PlaceDef, gate: number): Approach {
  const g = place.course[gate]!;
  const known = approaches.get(g);
  if (known) return known;
  const axis = gateAxis(g);
  let best: Approach | undefined;
  let least = Infinity;
  for (const run of RUN_INS)
    for (const turn of [1, -1] as const) {
      const from = add(g.p, axis, -run);
      const at: Vec3 = [from[0] - axis[1] * WIDE * turn, from[1] + axis[0] * WIDE * turn, g.p[2]];
      const ring = Array.from({ length: 24 }, (_, k): Vec3 => [at[0] + Math.cos((k / 12) * Math.PI) * WIDE, at[1] + Math.sin((k / 12) * Math.PI) * WIDE, 0]);
      const beyond = ring.reduce((m, p) => Math.max(m, Math.abs(p[0]) - place.half[0], Math.abs(p[1]) - place.half[1]), -99);
      let z = g.p[2];
      while (z < place.ceiling - 8 && ring.some((p) => clearance(place, [p[0], p[1], z]) < 2.5)) z += 1;
      const down: Vec3 = [g.p[0] - from[0], g.p[1] - from[1], g.p[2] - z];
      const long = length(down);
      const blocked = wayFree(place, [from[0], from[1], z], scale(down, 1 / long), long, 1) ? 0 : 1;
      const steep = Math.max(0, z - g.p[2] - run * 0.4);
      const cost = Math.max(0, beyond + 8) * 100 + blocked * 60 + steep * 20 + z + run * 0.2;
      if (cost < least) {
        least = cost;
        best = { at, turn, z, run, open: blocked === 0 && steep === 0 };
      }
    }
  approaches.set(g, best!);
  return best!;
}

/** The last gate up to this one that can be flown to from outside: through it the line leads on to the others. */
export function entryOf(place: PlaceDef, gate: number): number {
  let i = gate;
  while (i > 0 && !approachOf(place, i).open) i--;
  return approachOf(place, i).open ? i : gate;
}
/** On the line from the entry to the gate, flying along it: the point to go on to, else null. */
function onLine(place: PlaceDef, b: Pick<Body, 'p' | 'v'>, entry: number, gate: number): Vec3 | null {
  const line = courseLine(place);
  let near = (entry + 1) * LINE_STEPS;
  for (let i = near; i <= (gate + 1) * LINE_STEPS; i++) if (length(sub(line[i]!, b.p)) < length(sub(line[near]!, b.p))) near = i;
  const [p, q] = [line[near - 1]!, line[near]!];
  const way = sub(q, p);
  if (length(sub(q, b.p)) > 6 || dot(way, b.v) < 0.6 * length(way) * length(b.v)) return null;
  let left = Math.max(6, length(b.v) * AHEAD);
  while (near < line.length - 1 && left > 0) left -= length(sub(line[near + 1]!, line[near++]!));
  return line[near]!;
}

/** Where to fly from anywhere to get through the gate: to its entry and from there along the line. */
export function homeIn(place: PlaceDef, b: Pick<Body, 'p' | 'v'>, gate: number): Vec3 {
  const entry = entryOf(place, gate);
  return (entry < gate ? onLine(place, b, entry, gate) : null) ?? roundTo(place, b, entry);
}
/** Round the approach circle until the gate lies ahead, then through. */
function roundTo(place: PlaceDef, b: Pick<Body, 'p' | 'v'>, gate: number): Vec3 {
  const g = place.course[gate]!;
  const axis = gateAxis(g);
  const way = sub(g.p, b.p);
  const ahead = dot(way, axis);
  const beside = Math.abs(way[0] * axis[1] - way[1] * axis[0]);
  const speed = Math.max(1, length(b.v));
  const c = approachOf(place, gate);
  if (ahead > 0 && ahead < c.run + 12 && beside < 2.5 + ahead * 0.3 && dot(b.v, axis) / speed > 0.65) return add(g.p, axis, 3);
  // Where it will be in a moment: rolling into a bend takes time.
  const [x, y] = [b.p[0] + b.v[0] * LEAD - c.at[0], b.p[1] + b.v[1] * LEAD - c.at[1]];
  const d = Math.max(0.1, Math.hypot(x, y));
  // Course along the circle, turned towards it from outside and away from its middle from inside: from everywhere it leads onto it.
  const off = Math.atan((d - WIDE) / 7);
  const course = Math.atan2(y, x) + c.turn * (Math.PI / 2 + off);
  return [b.p[0] + Math.cos(course) * 10, b.p[1] + Math.sin(course) * 10, b.p[2] + clamp(c.z - b.p[2], -4, 4)];
}

/** Lost among houses with no way to its gate from outside but a long one: such a computer pilot is set down on the way to its gate, as after two mishaps. */
export const stranded = (place: PlaceDef, f: { readonly phase: string; readonly gates: readonly number[]; readonly since: number }, clock: number): boolean =>
  f.phase === 'flying' && f.gates.length < place.course.length && isLost(f, clock) && f.gates.length - entryOf(place, f.gates.length) > 2;

/** What a computer pilot does with the sticks. `clock` and `gates` tell how long the last gate is ago, `since` the last throw. */
export function steer(place: PlaceDef, s: PlaneSpec, f: { readonly body: Body; readonly gates: readonly number[]; readonly since: number }, clock: number, side = 0): Sticks {
  const gate = f.gates.length;
  if (!isLost(f, clock)) return flyTo(s, f.body, aimOf(place, f.body, gate, side));
  const aim = homeIn(place, f.body, gate);
  // With a deck or a roof in between it would settle on that and stay: first over its edge, then down.
  return flyTo(s, f.body, s.rotor ? [aim[0], aim[1], Math.max(aim[2], floorAt(place, ...f.body.p) + OVER)] : aim);
}
