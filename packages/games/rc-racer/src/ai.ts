/**
 * Computer driver (pure): pure-pursuit steering towards a look-ahead point on the centreline, plus a speed target
 * from the upcoming curvature. Deterministic; reads only the car body and the compiled track — it sees nothing a
 * player could not see. Difficulty (R2) will scale look-ahead, corner speed and line choice, never cheat on physics.
 */
import type { BoosterKind } from './boosters';
import type { CarSpec } from './cars';
import { groundFor } from './garage';
import { fromLoop } from './loops';
import { crosses, wallsNear, type CarBody, type DriveInput } from './physics';
import { touches, type MoverPart } from './movers';
import { besideAt, nearestSample, surfaceAt, SURFACES, windowOf, type CompiledTrack, type Segment, type Vec2, type Window } from './track';

export interface DriverSkill {
  /** Look-ahead distance in samples. */
  readonly lookAhead: number;
  /** Fraction of the car's top speed aimed for on straights (0..1). */
  readonly pace: number;
  /** Fraction of the car's grip-limited corner speed the driver uses (0..1+). */
  readonly cornerGrip: number;
}

export const DEFAULT_SKILL: DriverSkill = { lookAhead: 5, pace: 0.95, cornerGrip: 0.9 };

/** Wraps an angle into [−π, π]. */
export const wrapAngle = (a: number): number => {
  let r = a;
  while (r > Math.PI) r -= 2 * Math.PI;
  while (r < -Math.PI) r += 2 * Math.PI;
  return r;
};

/** Curvature (1/m) at sample i of the centreline (or another line of the track) from three neighbouring samples (Menger curvature). */
export function curvatureAt(track: CompiledTrack, i: number, span = 3, line: readonly Vec2[] = track.centre): number {
  const m = line.length;
  const a = line[(((i - span) % m) + m) % m] as readonly [number, number];
  const b = line[i % m] as readonly [number, number];
  const c = line[(i + span) % m] as readonly [number, number];
  const ab = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const bc = Math.hypot(c[0] - b[0], c[1] - b[1]);
  const ca = Math.hypot(a[0] - c[0], a[1] - c[1]);
  const cross = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  const den = ab * bc * ca;
  return den > 1e-9 ? (2 * cross) / den : 0;
}

/** Computer drivers per difficulty (honest: only pace, corner speed and line; same physics and cars as the player). */
export const SKILLS = {
  easy: { lookAhead: 5, pace: 0.75, cornerGrip: 0.65 },
  medium: { lookAhead: 5, pace: 0.85, cornerGrip: 0.76 },
  hard: { lookAhead: 5, pace: 1.0, cornerGrip: 0.96 }
} as const satisfies Readonly<Record<string, DriverSkill>>;

/**
 * Driving input towards a look-ahead point on the track's driving line, shifted sideways by `lane` metres (positive = left of the
 * driving direction; needs the track's tangents), with a speed target from the upcoming curvature.
 */
export function autopilot(car: CarBody & { readonly nextGate?: number }, spec: CarSpec, track: CompiledTrack, skill: DriverSkill = DEFAULT_SKILL, lane = 0, ahead?: (inTicks: number) => readonly MoverPart[]): DriveInput {
  const m = track.centre.length;
  const speed = car.vx * Math.cos(car.h) + car.vy * Math.sin(car.h);
  const part = track.windows && car.nextGate !== undefined ? windowOf(track, car.nextGate) : undefined;
  const i = nearestSample(track, car.x, car.y, part);
  // On the wide tracks a quick driver looks further ahead, or it would weave on slippery ground.
  let ti = (i + (track.paced ? Math.max(skill.lookAhead, Math.round(speed * SIGHT)) : skill.lookAhead)) % m;
  if (track.houses?.length) ti = pastHouses(track, car, i, ti);
  const c = track.path[ti] as readonly [number, number];
  // On a wide road the drivers spread out.
  if (lane !== 0 && track.half) lane *= Math.max(1, Math.min(4, (track.half[ti] as number) - 0.4));
  // Something will be in the way: past it on the side with room, else slow down behind it.
  let free = Infinity;
  if (ahead) {
    const wish = lane;
    free = -1;
    for (const aside of ASIDE) {
      const limit = clearTo(track, spec, i, speed, ahead, wish + aside);
      if (limit > free) [free, lane] = [limit, wish + aside];
      if (free === Infinity) break;
    }
    lane = onRoad(track, ti, lane);
  }
  const t = lane !== 0 ? (track.tangent[ti] as readonly [number, number]) : ([1, 0] as const);
  const past = track.paced ? around(track, car, spec, speed) : undefined;
  const target = past?.aim ?? ([c[0] - t[1] * lane, c[1] + t[0] * lane] as const);
  const desired = Math.atan2(target[1] - car.y, target[0] - car.x);
  const err = wrapAngle(desired - car.h);
  // Positive steer turns right (clockwise), i.e. towards negative angle error.
  // On the wide tracks it also takes back the wheel in time, instead of swinging through.
  let steer = Math.max(-1, Math.min(1, -(track.paced ? err - car.w * DAMP : err) * 2.2));
  if (past?.back) return { steer: Math.sign(err), throttle: 0, brake: 1 };
  const backwards = track.paced && Math.abs(err) > 1.6;
  // Facing the wrong way it goes on turning the way it turns: the aim is behind, now left, now right of it.
  if (backwards && Math.abs(car.w) > 0.4) steer = -Math.sign(car.w);
  let k = 0;
  for (let j = 1; j <= skill.lookAhead * 2; j++) {
    // At a loop the line changes over to the lane out: that is no bend.
    if (track.loops?.some((_, l) => Math.abs(fromLoop(track, l, (i + j) % m)) < 16)) continue;
    k = Math.max(k, curvatureAt(track, (i + j) % m, 3, track.path));
  }
  // Allowed lateral acceleration grows with the car's grip and the ground's (m/s² ≈ 0.8 × grip in this model).
  const under = track.surfaces ? groundFor(spec, surfaceAt(track, car.x, car.y, part), track.ground !== undefined) : undefined;
  const ground = under ? under.grip : 1;
  // A bank carries part of the bend.
  let bank = 0;
  if (track.tilt) for (let j = 1; j <= skill.lookAhead; j++) bank = Math.max(bank, Math.abs(track.tilt[(i + j) % m] as number));
  const lateral = 0.8 * spec.grip * ground * skill.cornerGrip + (bank ? 7 * bank * skill.cornerGrip : 0);
  const cornerSpeed = k > 1e-6 ? Math.sqrt(lateral / k) : Infinity;
  const targetSpeed = Math.min(spec.topSpeed * (track.paced && under ? under.speed : 1) * skill.pace, cornerSpeed, free);
  if (speed > targetSpeed + 0.3) return { steer, throttle: 0, brake: Math.min(1, (speed - targetSpeed) / 2) };
  // Round gently: full throttle would only push the car wide. Where it stands or is pushed back, in reverse if there is room: the nose comes round, too.
  if (backwards && speed > 0.8) return { steer, throttle: 0.25, brake: 0 };
  if (backwards && (track.half[i] as number) > REVERSE && roomBehind(track, car, spec, part)) return { steer: Math.sign(err), throttle: 0, brake: 1 };
  return { steer, throttle: speed < targetSpeed ? 1 : 0.3, brake: 0 };
}

/** How far ahead a driver watches for moving things, in samples, and how much room it wants from them, m. */
const WATCH = 32;
const ROOM = 0.18;

/** Half a road wide enough to turn round in, m. */
const REVERSE = 0.9;
/** Seconds of its own turning a driver counts in when it steers. */
const DAMP = 0.12;
/** Samples a driver looks ahead per m/s (0.17 s). */
const SIGHT = 1.7;

/**
 * A car that has come off its line right in front of something solid does not push against it: it aims past it on the nearer side,
 * and if it stands there with its nose against it, it first backs up a little (`back`).
 */
function around(track: CompiledTrack, car: CarBody, spec: CarSpec, speed: number): { readonly aim: Vec2; readonly back: boolean } | undefined {
  const [fx, fy] = [Math.cos(car.h), Math.sin(car.h)];
  for (const o of track.stands ?? track.obstacles) {
    const [dx, dy] = [o.x - car.x, o.y - car.y];
    if (dx * dx + dy * dy > 4) continue;
    const [front, left] = [dx * fx + dy * fy, -dx * fy + dy * fx];
    const reach = o.radius + spec.radius;
    const gap = Math.hypot(dx, dy) - reach;
    if (front < 0 || gap > 0.6 || Math.abs(left) > reach + 0.05) continue;
    const beside = (side: number): Vec2 => [o.x - fy * side * (reach + 0.3), o.y + fx * side * (reach + 0.3)];
    const near = left > 0 ? -1 : 1;
    // Not into the corner between it and the edge of the road, where no car fits through.
    const [c, t] = [track.centre[Math.max(0, o.sample)] as Vec2, track.tangent[Math.max(0, o.sample)] as Vec2];
    const fits = ([x, y]: Vec2) => o.sample < 0 || Math.abs(-(x - c[0]) * t[1] + (y - c[1]) * t[0]) + spec.radius < (track.half[Math.max(0, o.sample)] as number) + 0.3;
    return { aim: beside(fits(beside(near)) || !fits(beside(-near)) ? near : -near), back: (gap < 0.06 && speed < 0.4) || speed < -0.1 };
  }
  return undefined;
}

/** Behind a house a driver aims for where it can get back to the road beyond it. */
function pastHouses(track: CompiledTrack, car: CarBody, i: number, ti: number): number {
  const c = track.centre[i] as Vec2;
  if (Math.hypot(car.x - c[0], car.y - c[1]) <= (track.half[i] as number)) return ti;
  if (!wallsNear(track.houses as readonly Segment[], car.x, car.y, 3).length) return ti;
  // Their doors and what leans against them count as well.
  const near = wallsNear(track.walls, car.x, car.y, 14);
  const m = track.centre.length;
  for (let k = 0; k <= 160; k += 8) {
    const p = track.path[(ti + k) % m] as Vec2;
    if (!near.some((w) => crosses(car.x, car.y, p[0], p[1], w))) return (ti + k) % m;
  }
  return ti;
}

/** Does a tree, a stone or a house stand within `reach` of a point? */
const solidNear = (track: CompiledTrack, x: number, y: number, reach: number): boolean =>
  wallsNear(track.walls, x, y, reach).some((w) => {
    const [ex, ey] = [w.bx - w.ax, w.by - w.ay];
    const t = Math.max(0, Math.min(1, ((x - w.ax) * ex + (y - w.ay) * ey) / (ex * ex + ey * ey || 1)));
    return Math.hypot(w.ax + ex * t - x, w.ay + ey * t - y) < reach;
  });

/** Is there road behind the car, and nothing solid on it? */
function roomBehind(track: CompiledTrack, car: CarBody, spec: CarSpec, part: Window | undefined): boolean {
  const [x, y] = [car.x - Math.cos(car.h) * 0.2, car.y - Math.sin(car.h) * 0.2];
  const { i, off } = besideAt(track, x, y, part);
  // Out on the land no edge of a road is in the way, closed or open.
  const open = (off > 0 ? track.openLeft[i] : track.openRight[i]) || (track.ground && Math.abs(off) - spec.radius > (track.half[i] as number));
  return (open || Math.abs(off) + spec.radius < (track.half[i] as number)) && track.obstacles.every((o) => Math.hypot(o.x - x, o.y - y) > o.radius + spec.radius) && !(track.ground && solidNear(track, x, y, spec.radius));
}

/** How far to the side a driver looks for a way past, m: the nearest first. */
const ASIDE = [0, 0.7, -0.7, 1.4, -1.4] as const;
/** Room a driver leaves to the edge of the road when it goes past something, m. */
const EDGE = 0.35;

/** Keeps a lane beside the driving line on the road. */
function onRoad(track: CompiledTrack, k: number, lane: number): number {
  const [p, c, t] = [track.path[k] as Vec2, track.centre[k] as Vec2, track.tangent[k] as Vec2];
  const off = -(p[0] - c[0]) * t[1] + (p[1] - c[1]) * t[0];
  const most = Math.max(Math.abs(off), (track.half[k] as number) - EDGE);
  return Math.max(-most, Math.min(most, off + lane)) - off;
}

/** The speed that keeps a driver clear of whatever will stand or pass on its line by the time it gets there. */
function clearTo(track: CompiledTrack, spec: CarSpec, i: number, speed: number, ahead: (inTicks: number) => readonly MoverPart[], lane: number): number {
  const m = track.centre.length;
  for (let j = 3; j <= WATCH; j += 3) {
    const k = (i + j) % m;
    const [q, n] = [track.path[k] as Vec2, track.tangent[k] as Vec2];
    const side = lane === 0 ? 0 : onRoad(track, k, lane);
    const p = [q[0] - n[1] * side, q[1] + n[0] * side] as const;
    const ticks = (j * 6) / Math.max(1.5, speed);
    // A little earlier or later must do as well.
    for (const t of [ticks - 8, ticks, ticks + 8])
      if (ahead(Math.max(0, t)).some((o) => touches(o, track.height[k] as number) && Math.hypot(o.x - p[0], o.y - p[1]) < o.radius + spec.radius + ROOM)) return Math.max(0, (j / 10 - 0.9) * 1.6);
  }
  return Infinity;
}

/** How far ahead a driver wants a straight road before it leaps, and somebody to fire at, in samples (0.1 m). */
const LEAP_SIGHT = 46;
const ROCKET_SIGHT = 120;

/** What a computer driver can see when deciding whether to use its booster. */
export interface BoostView {
  readonly held: BoosterKind | null;
  readonly airborne: boolean;
  /** The other cars (positions only). */
  readonly others: readonly { readonly x: number; readonly y: number }[];
  /** Oil puddles on the track. */
  readonly oil: readonly { readonly x: number; readonly y: number }[];
}

/**
 * When a computer driver uses its booster (deterministic, the same rules as for anyone): turbo on a straight; spring
 * just before oil; oil when a car is close behind; rocket when a car is ahead in a narrow cone.
 */
export function wantsBoost(car: CarBody & { readonly nextGate?: number }, track: CompiledTrack, view: BoostView): boolean {
  if (!view.held || view.airborne) return false;
  const fx = Math.cos(car.h);
  const fy = Math.sin(car.h);
  const rel = (p: { x: number; y: number }) => {
    const dx = p.x - car.x;
    const dy = p.y - car.y;
    return { ahead: dx * fx + dy * fy, side: -dx * fy + dy * fx };
  };
  switch (view.held) {
    case 'turbo': {
      const m = track.centre.length;
      const i = nearestSample(track, car.x, car.y, car.nextGate === undefined ? undefined : windowOf(track, car.nextGate));
      let k = 0;
      for (let j = 1; j <= 20; j++) k = Math.max(k, curvatureAt(track, (i + j) % m));
      return k < 0.35;
    }
    case 'spring': {
      const near = (o: { x: number; y: number }, reach: number) => {
        const r = rel(o);
        return r.ahead > 0 && r.ahead < reach && Math.abs(r.side) < 0.35;
      };
      if (!track.paced) return view.oil.some((o) => near(o, 1.2));
      // The leap is long: only where the road goes straight on, over a puddle or the car in front.
      const m = track.centre.length;
      const i = nearestSample(track, car.x, car.y, car.nextGate === undefined ? undefined : windowOf(track, car.nextGate));
      for (let j = 0; j <= LEAP_SIGHT; j += 2) {
        const k = (i + j) % m;
        const [p, half] = [track.centre[k] as Vec2, track.half[k] as number];
        const [dx, dy] = [car.x + fx * j * 0.1 - p[0], car.y + fy * j * 0.1 - p[1]];
        if (track.pit[k] || Math.hypot(dx, dy) > half - 0.3) return false;
      }
      return view.oil.some((o) => near(o, 1.2)) || view.others.some((o) => near(o, 1.4));
    }
    // Before a tight bend, or as soon as the ground is loose or wet.
    case 'spikes': {
      const m = track.centre.length;
      const part = car.nextGate === undefined ? undefined : windowOf(track, car.nextGate);
      const i = nearestSample(track, car.x, car.y, part);
      if (SURFACES[surfaceAt(track, car.x, car.y, part)].grip < 0.9) return true;
      for (let j = 1; j <= 15; j++) if (curvatureAt(track, (i + j) % m) > 0.45) return true;
      return false;
    }
    // While somebody is close behind.
    case 'bumper':
      return view.others.some((o) => {
        const r = rel(o);
        return r.ahead < 0 && r.ahead > -4 && Math.abs(r.side) < 1;
      });
    case 'fan':
      return view.others.some((o) => Math.hypot(o.x - car.x, o.y - car.y) < 0.9);
    case 'tape':
    case 'oil':
      return view.others.some((o) => {
        const r = rel(o);
        return r.ahead < 0 && r.ahead > -2.5 && Math.abs(r.side) < 0.5;
      });
    case 'rocket':
      // It follows the road: whoever is ahead on the next metres of it will do.
      if (track.paced) {
        const m = track.centre.length;
        const i = nearestSample(track, car.x, car.y, car.nextGate === undefined ? undefined : windowOf(track, car.nextGate));
        return view.others.some((o) => {
          for (let j = 10; j <= ROCKET_SIGHT; j += 5) {
            const p = track.centre[(i + j) % m] as Vec2;
            if (Math.hypot(o.x - p[0], o.y - p[1]) < 0.9) return true;
          }
          return false;
        });
      }
      return view.others.some((o) => {
        const r = rel(o);
        return r.ahead > 0.3 && r.ahead < 6 && Math.abs(r.side) < r.ahead * Math.tan((12 * Math.PI) / 180);
      });
  }
}
