/**
 * Things that move over the track by the race clock (pure): a toy train on its rails, a load swinging from a crane, a press
 * that comes down, a jet of water that turns. Where they are follows from the tick alone, so nothing about them is saved, a
 * resumed race goes on exactly, and everybody can learn their rhythm.
 */
import { groundZ } from './land';
import { HZ, type CarBody } from './physics';
import type { Beat, CompiledTrack, MoverDef, SurfaceId, Vec2 } from './track';

export interface MoverPart {
  readonly x: number;
  readonly y: number;
  /** Height of its underside above the ground of the place, m. */
  readonly z: number;
  /** Direction along its line (its front), a unit vector, and its velocity, m/s. */
  readonly dir: Vec2;
  readonly v: Vec2;
  readonly radius: number;
}

interface Line {
  readonly points: readonly Vec2[];
  readonly run: readonly number[];
  readonly total: number;
}
const lines = new WeakMap<MoverDef, Line>();
function lineOf(def: MoverDef): Line {
  let line = lines.get(def);
  if (!line) {
    const points = def.loop ? [...def.path, def.path[0] as Vec2] : def.path;
    const run = [0];
    points.forEach((p, i) => {
      const q = points[i + 1];
      if (q) run.push((run[i] as number) + Math.hypot(q[0] - p[0], q[1] - p[1]));
    });
    line = { points, run, total: run[run.length - 1] as number };
    lines.set(def, line);
  }
  return line;
}

/** The point `s` metres along a line (a loop goes on for ever) and the direction there. */
function along(line: Line, s: number, loop: boolean): { readonly p: Vec2; readonly dir: Vec2 } {
  const at = loop ? ((s % line.total) + line.total) % line.total : Math.max(0, Math.min(line.total, s));
  // Halving finds the piece quickly on long lines.
  let k = 0;
  let hi = Math.max(1, line.points.length - 1);
  while (k + 1 < hi) {
    const mid = (k + hi) >> 1;
    if ((line.run[mid] as number) <= at) k = mid;
    else hi = mid;
  }
  const [a, b] = [line.points[k] as Vec2, (line.points[k + 1] ?? line.points[k]) as Vec2];
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const dir: Vec2 = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
  const f = at - (line.run[k] as number);
  return { p: [a[0] + dir[0] * f, a[1] + dir[1] * f], dir };
}

/** How long a press takes to come down or go up, as a share of its period. */
const FALLING = 0.08;

/** All parts of a moving thing at a moment of the race clock (in ticks, fractions allowed). */
export function moverAt(def: MoverDef, tick: number): MoverPart[] {
  const turn = (((tick + (def.phase ?? 0)) / def.period) % 1 + 1) % 1;
  const line = lineOf(def);
  const loop = def.loop === true;
  let s = 0;
  let speed = 0;
  let z = def.z ?? 0;
  if (def.press) {
    // Up, down for its share of the period, up again.
    const { up, down } = def.press;
    const f = turn < down ? 0 : Math.min(1, (turn - down) / FALLING, (1 - turn) / FALLING);
    z += up * f * f * (3 - 2 * f);
  } else if (loop) {
    s = turn * line.total;
    speed = (line.total / def.period) * HZ;
  } else {
    const a = turn * 2 * Math.PI;
    s = (line.total * (1 - Math.cos(a))) / 2;
    speed = ((line.total * Math.PI) / def.period) * Math.sin(a) * HZ;
    if (def.swing) z += def.swing * Math.cos(a) ** 2;
  }
  return def.parts.map(({ back, radius }) => {
    const { p, dir } = along(line, s - back, loop);
    return { x: p[0], y: p[1], z, dir, v: [dir[0] * speed, dir[1] * speed], radius };
  });
}

/** The same on a track: on the land a thing moves up and down with the ground. */
export const moverOn = (track: CompiledTrack, def: MoverDef, tick: number): MoverPart[] => {
  const parts = moverAt(def, tick);
  const { ground } = track;
  return ground ? parts.map((p) => ({ ...p, z: p.z + groundZ(ground, p.x, p.y) })) : parts;
};

/** How steep the bend is that a swinging thing follows, where it is at (x, y): its rise along its line, rad. */
export function steepness(def: MoverDef, x: number, y: number): number {
  const { total, points } = lineOf(def);
  const [a, b] = [points[0] as Vec2, points[points.length - 1] as Vec2];
  if (!def.swing || total <= 0) return 0;
  // It hangs lowest in the middle and rises with the square of the way from there.
  const past = ((x - (a[0] + b[0]) / 2) * (b[0] - a[0]) + (y - (a[1] + b[1]) / 2) * (b[1] - a[1])) / total;
  return Math.atan((8 * def.swing * past) / (total * total));
}

/** So high above a car's wheels something passes over it, m. */
const CLEAR = 0.3;
/** Share of the closing speed that comes back from a moving thing. */
const BOUNCE = 0.35;

/** Is a thing low enough to touch a car whose wheels are `level` metres up? */
export const touches = (part: MoverPart, level: number): boolean => part.z < level + CLEAR && level < part.z + 1.2;

/**
 * Cars run into moving things: they are pushed out and take on the thing's speed towards them, so a train shoves a car aside
 * instead of running over it. A car that is pinned against a barrier is let through rather than crushed.
 */
export function bump(car: CarBody, radius: number, part: MoverPart): boolean {
  let nx = car.x - part.x;
  let ny = car.y - part.y;
  const min = radius + part.radius;
  const d = Math.hypot(nx, ny);
  if (d >= min) return false;
  if (d > 1e-6) {
    nx /= d;
    ny /= d;
  } else [nx, ny] = [-part.dir[1], part.dir[0]];
  // Out of it a hand's breadth at a time: barriers have the last word.
  const push = Math.min(min - d, 0.08);
  car.x += nx * push;
  car.y += ny * push;
  const vn = (car.vx - part.v[0]) * nx + (car.vy - part.v[1]) * ny;
  if (vn < 0) {
    car.vx -= (1 + BOUNCE) * vn * nx;
    car.vy -= (1 + BOUNCE) * vn * ny;
  }
  return true;
}

/** Is it time? The share `on` at the end of every period, when a press with the same beat (down for the rest) is up. */
export const inBeat = ({ period, phase = 0, on }: Beat, tick: number): boolean => ((((tick + phase) % period) + period) % period) / period >= 1 - on;

/** Every solid part on a track at a tick. */
export const solidParts = (track: CompiledTrack, tick: number): MoverPart[] => track.movers.flatMap((d) => (d.soft ? [] : moverOn(track, d, tick)));

/** The ground a soft thing (a jet of water) makes where it is, if (x, y) lies in one. */
export function softAt(track: CompiledTrack, tick: number, x: number, y: number): SurfaceId | undefined {
  // One that rises and sinks in a beat (a hotplate that glows) counts only while it is where the ground is.
  return track.movers.find((d) => d.soft && moverAt(d, tick).some((p) => Math.hypot(p.x - x, p.y - y) < p.radius && (!d.press || Math.abs(p.z - (d.z ?? 0)) < Math.abs(d.press.up) / 2)))?.soft;
}
