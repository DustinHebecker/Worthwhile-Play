/**
 * Arcade vehicle model at toy scale (pure, deterministic for a given engine): a planar rigid body with heading,
 * world velocity and yaw rate. Each step splits velocity into forward and sideways parts, applies engine/brake/drag
 * to the forward part and bleeds off the sideways part by the car's grip — low grip slides. Steering sets a target
 * yaw rate that scales with speed. Walls are segments; motion is sub-stepped so a car moves at most a quarter of its
 * radius between collision checks, which makes tunnelling through a wall impossible at any speed (see tests).
 */
import type { CarSpec } from './cars';
import { SURFACES, type Segment, type SurfaceSpec } from './track';

export interface CarBody {
  x: number;
  y: number;
  /** Heading angle, radians (0 = +x, counter-clockwise). */
  h: number;
  vx: number;
  vy: number;
  /** Yaw rate, rad/s. */
  w: number;
}

/** One tick of player (or AI) input. */
export interface DriveInput {
  /** −1 (full left) … 1 (full right). */
  readonly steer: number;
  /** 0 … 1. */
  readonly throttle: number;
  /** 0 … 1; when stopped, braking reverses slowly. */
  readonly brake: number;
  /** Use the held booster this tick. */
  readonly boost?: boolean;
}

export const NO_INPUT: DriveInput = { steer: 0, throttle: 0, brake: 0 };

/** Surface modifiers (data, see `SURFACES` in track.ts). */
export type Surface = SurfaceSpec;

export const DEFAULT_SURFACE: Surface = SURFACES.floor;

/** Fixed simulation rate. */
export const HZ = 60;
export const DT = 1 / HZ;
/** Fraction of normal velocity kept (reversed) on a wall hit, and fraction of tangential velocity kept. */
export const RESTITUTION = 0.25;
export const WALL_FRICTION = 0.85;
const REVERSE_FRACTION = 0.35;

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

/** Temporary changes to how a car drives (boosters): grip factor, extra forward thrust (m/s²) and top-speed factor. */
export interface DriveMods {
  readonly grip?: number;
  readonly thrust?: number;
  readonly top?: number;
}

/** Applies driving forces for `dt` seconds (no collision). Mutates `car`. */
export function drive(car: CarBody, spec: CarSpec, input: DriveInput, surface: Surface, dt: number, mods: DriveMods = {}): void {
  const steer = clamp(Number.isFinite(input.steer) ? input.steer : 0, -1, 1);
  const throttle = clamp(Number.isFinite(input.throttle) ? input.throttle : 0, 0, 1);
  const brake = clamp(Number.isFinite(input.brake) ? input.brake : 0, 0, 1);
  const fx = Math.cos(car.h);
  const fy = Math.sin(car.h);
  let vf = car.vx * fx + car.vy * fy;
  let vl = -car.vx * fy + car.vy * fx;
  const top = spec.topSpeed * surface.speed * (mods.top ?? 1);

  if (throttle > 0 && vf >= -0.05) {
    vf += spec.accel * throttle * Math.max(0, 1 - vf / top) * dt;
  } else if (throttle > 0) {
    // Throttle while rolling backwards brakes first.
    vf = Math.min(0, vf + spec.brake * throttle * dt);
  }
  if (brake > 0) {
    if (vf > 0.05) vf = Math.max(0, vf - spec.brake * brake * dt);
    else vf -= spec.accel * brake * Math.max(0, 1 + vf / (top * REVERSE_FRACTION)) * dt;
  }
  // Booster thrust pushes forward up to the raised top speed, whatever the pedals do.
  if (mods.thrust && vf < top) vf = Math.min(top, vf + mods.thrust * dt);
  // Rolling resistance only while coasting, so `topSpeed` is the real top speed under full throttle.
  if (throttle === 0 && brake === 0) vf -= vf * Math.min(1, surface.drag * dt);
  else if (vf > top) vf -= (vf - top) * Math.min(1, surface.drag * 4 * dt);
  vl -= vl * Math.min(1, spec.grip * surface.grip * (mods.grip ?? 1) * dt);

  // Steering authority: none at standstill, full at turnSpeed, reduced towards top speed; reversed when backing up.
  const speed = Math.abs(vf);
  const authority = Math.min(1, speed / spec.turnSpeed) * (1 - (1 - spec.highSpeedSteer) * clamp(speed / spec.topSpeed, 0, 1));
  // Positive steer = right = clockwise = negative yaw.
  const target = -steer * spec.steerRate * authority * (vf < 0 ? -1 : 1);
  car.w += (target - car.w) * Math.min(1, spec.steerResponse * dt);
  car.h += car.w * dt;
  // Keep the angle bounded so long races never lose precision.
  if (car.h > Math.PI) car.h -= 2 * Math.PI;
  else if (car.h < -Math.PI) car.h += 2 * Math.PI;

  // Velocity stays in the old frame: the new heading turns the car, grip then pulls velocity onto it next step.
  car.vx = vf * fx - vl * fy;
  car.vy = vf * fy + vl * fx;
}

/**
 * Pushes the car out of any wall it overlaps and reflects its velocity at that wall. Returns true on contact.
 * Assumes the car was not overlapping before the last move of at most radius/2 (true by sub-stepping).
 */
export function collide(car: CarBody, radius: number, walls: readonly Segment[]): boolean {
  let hit = false;
  for (const s of walls) {
    const ex = s.bx - s.ax;
    const ey = s.by - s.ay;
    const len2 = ex * ex + ey * ey;
    const t = len2 > 0 ? clamp(((car.x - s.ax) * ex + (car.y - s.ay) * ey) / len2, 0, 1) : 0;
    const px = s.ax + ex * t;
    const py = s.ay + ey * t;
    let nx = car.x - px;
    let ny = car.y - py;
    const d2 = nx * nx + ny * ny;
    if (d2 >= radius * radius) continue;
    const d = Math.sqrt(d2);
    if (d > 1e-9) {
      nx /= d;
      ny /= d;
    } else {
      // Exactly on the wall line: push to the segment's left side (never happens with sub-stepping).
      const l = Math.sqrt(len2) || 1;
      nx = -ey / l;
      ny = ex / l;
    }
    car.x = px + nx * radius;
    car.y = py + ny * radius;
    const vn = car.vx * nx + car.vy * ny;
    if (vn < 0) {
      const tx = car.vx - vn * nx;
      const ty = car.vy - vn * ny;
      car.vx = tx * WALL_FRICTION - vn * RESTITUTION * nx;
      car.vy = ty * WALL_FRICTION - vn * RESTITUTION * ny;
    }
    hit = true;
  }
  return hit;
}

/** Number of sub-steps so that one sub-step moves at most a quarter of the radius. */
export function substeps(car: CarBody, radius: number, dt: number): number {
  const dist = Math.hypot(car.vx, car.vy) * dt;
  return Math.max(1, Math.ceil(dist / (radius * 0.25)));
}

/** Fraction of the closing speed kept (reversed) when two cars bump. */
export const CAR_RESTITUTION = 0.3;

/**
 * Two cars that overlap are pushed apart along the line between their centres (the lighter one gives way more) and, if they approach,
 * exchange the normal part of their velocity with restitution. Mutates both; returns true on contact.
 */
export function collideCars(a: CarBody, ra: number, b: CarBody, rb: number, ma = 1, mb = 1): boolean {
  let nx = b.x - a.x;
  let ny = b.y - a.y;
  const min = ra + rb;
  const d2 = nx * nx + ny * ny;
  if (d2 >= min * min) return false;
  const d = Math.sqrt(d2);
  if (d > 1e-9) {
    nx /= d;
    ny /= d;
  } else {
    nx = 1;
    ny = 0;
  }
  // Shares of the pair's motion each car takes: the other one's part of the total mass.
  const fa = mb / (ma + mb);
  const fb = ma / (ma + mb);
  const push = min - d;
  a.x -= nx * push * fa;
  a.y -= ny * push * fa;
  b.x += nx * push * fb;
  b.y += ny * push * fb;
  const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (closing > 0) {
    const j = (1 + CAR_RESTITUTION) * closing;
    a.vx -= j * fa * nx;
    a.vy -= j * fa * ny;
    b.vx += j * fb * nx;
    b.vy += j * fb * ny;
  }
  return true;
}

/**
 * Moves several cars together for `dt` with walls and car-to-car contact. All cars share the sub-step count of the
 * fastest, so no car moves more than a quarter of the smallest radius between checks: cars cannot pass through walls
 * or through each other. `ghost[i]` cars (in the air) skip car-to-car contact.
 */
export function moveAll(cars: readonly CarBody[], radii: readonly number[], walls: readonly Segment[], dt: number, ghost: readonly boolean[] = [], masses: readonly number[] = []): void {
  const rMin = Math.min(...radii);
  let n = 1;
  for (const c of cars) n = Math.max(n, substeps(c, rMin, dt));
  const h = dt / n;
  for (let s = 0; s < n; s++) {
    cars.forEach((c, i) => {
      c.x += c.vx * h;
      c.y += c.vy * h;
      collide(c, radii[i] as number, walls);
    });
    for (let i = 0; i < cars.length; i++) {
      for (let j = i + 1; j < cars.length; j++) {
        // A car in the air (spring) passes over the others.
        if (ghost[i] || ghost[j]) continue;
        if (collideCars(cars[i] as CarBody, radii[i] as number, cars[j] as CarBody, radii[j] as number, masses[i], masses[j])) {
          // A push may move a car into a wall: resolve walls again for both.
          collide(cars[i] as CarBody, radii[i] as number, walls);
          collide(cars[j] as CarBody, radii[j] as number, walls);
        }
      }
    }
  }
}

/**
 * Does the motion p→q cross gate segment s (drawn from the left wall to the right wall) in the driving direction?
 * Points behind a gate lie on the negative side of the gate's direction vector, points ahead on the positive side.
 */
export function crossesForward(px: number, py: number, qx: number, qy: number, s: Segment): boolean {
  const ex = s.bx - s.ax;
  const ey = s.by - s.ay;
  const sideP = ex * (py - s.ay) - ey * (px - s.ax);
  const sideQ = ex * (qy - s.ay) - ey * (qx - s.ax);
  if (!(sideP < 0 && sideQ >= 0)) return false;
  const dx = qx - px;
  const dy = qy - py;
  const den = dx * ey - dy * ex;
  if (den === 0) return false;
  // Parameter along the gate where the motion line meets it.
  const b = ((s.ax - px) * dy - (s.ay - py) * dx) / den;
  return b >= 0 && b <= 1;
}
