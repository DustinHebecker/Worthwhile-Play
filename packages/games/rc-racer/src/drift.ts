/**
 * Drifting on purpose (pure). A short press of the brake in a bend lets the tail step out; from then on the car drifts for as long as
 * it is steered, and half a second more. So a driver can swing it from one side to the other, and tap the steering to make the bend
 * wider. It hardly costs speed: the way the car goes and where its nose points are guided, not left to the tyres, so nobody spins.
 */
import type { CarSpec } from './cars';
import { DRIFT_SPEED, HZ, wantsDrift, type CarBody, type DriveInput, type DriveMods, type Surface } from './physics';

/** So long a drift goes on without steering, ticks: half a second. */
export const DRIFT_TICKS = HZ / 2;
/** Steering less than this counts as none. */
const STEERED = 0.1;
/** How far the tail comes out at full lock, rad, and how firmly it is taken there while steering and while not, 1/s. */
const ANGLE = 0.44;
const HOLD = 9;
const EASE = 3.2;
/** The tightest bend at full lock, m, and what holds the car in it as a share of its grip. */
const TIGHT = 1.9;
const GRIP = 1.22;
/** Share of the top speed that is left at full lock, and how fast more than that wears off, m/s². */
const KEEP = 0.77;
const WEAR = 1.4;
/** With the brake held on, a drift slows down gently, m/s², but no further than this, m/s. */
const DRAG = 3;
const SLOWEST = 2.4;
/** Without throttle, m/s². */
const COAST = 1.2;

/** Ticks a drift still goes on after this one's input: started by the brake in a bend, kept up by steering, 0 = none. */
export function driftOn(car: CarBody, input: DriveInput, left: number): number {
  if (wantsDrift(car, input)) return DRIFT_TICKS;
  if (left <= 0 || car.vx * Math.cos(car.h) + car.vy * Math.sin(car.h) <= DRIFT_SPEED) return 0;
  if (Math.abs(input.steer) >= STEERED) return DRIFT_TICKS;
  // The brake alone is for stopping.
  return input.brake > 0 ? 0 : left - 1;
}

/** One step of a drifting car (no collision). Mutates `car`. */
export function driftAlong(car: CarBody, spec: CarSpec, input: DriveInput, surface: Surface, dt: number, mods: DriveMods = {}): void {
  const steer = Math.max(-1, Math.min(1, input.steer));
  const lock = Math.abs(steer);
  const top = spec.topSpeed * surface.speed * (mods.top ?? 1);
  let speed = Math.hypot(car.vx, car.vy);

  // Pace: what is above the drift's own wears off slowly, what is missing comes from the motor.
  const pace = top * (1 - (1 - KEEP) * lock);
  if (input.brake > 0) speed = Math.max(Math.min(speed, SLOWEST), speed - DRAG * input.brake * dt);
  else if (speed > pace) speed = Math.max(pace, speed - WEAR * dt);
  else if (input.throttle > 0) speed = Math.min(pace, speed + spec.accel * input.throttle * (1 - speed / top) * dt);
  else speed = Math.max(0, speed - COAST * dt);
  if (mods.thrust && speed < top) speed = Math.min(top, speed + mods.thrust * dt);

  // The bend: as tight as asked for, and no tighter than the ground holds.
  const hold = spec.grip * surface.grip * (mods.grip ?? 1) * GRIP;
  const turn = -steer * Math.min(speed / TIGHT, hold / Math.max(DRIFT_SPEED, speed));
  const course = Math.atan2(car.vy, car.vx) + turn * dt;

  // The nose points into the bend; let go of the steering, it comes back slowly, so that taps make one long drift.
  const slide = Math.atan2(Math.sin(course - car.h), Math.cos(course - car.h));
  const want = turn + (slide - ANGLE * steer) * (lock >= STEERED ? HOLD : EASE);
  car.w += (want - car.w) * Math.min(1, 25 * dt);
  car.h += car.w * dt;
  if (car.h > Math.PI) car.h -= 2 * Math.PI;
  else if (car.h < -Math.PI) car.h += 2 * Math.PI;
  car.vx = Math.cos(course) * speed;
  car.vy = Math.sin(course) * speed;
}
