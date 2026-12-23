/**
 * Computer driver (pure): pure-pursuit steering towards a look-ahead point on the centreline, plus a speed target
 * from the upcoming curvature. Deterministic; reads only the car body and the compiled track — it sees nothing a
 * player could not see. Difficulty (R2) will scale look-ahead, corner speed and line choice, never cheat on physics.
 */
import type { CarSpec } from './cars';
import type { CarBody, DriveInput } from './physics';
import { nearestSample, type CompiledTrack } from './track';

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

/** Curvature (1/m) at centreline sample i from three neighbouring samples (Menger curvature). */
export function curvatureAt(track: CompiledTrack, i: number, span = 3): number {
  const m = track.centre.length;
  const a = track.centre[(((i - span) % m) + m) % m] as readonly [number, number];
  const b = track.centre[i % m] as readonly [number, number];
  const c = track.centre[(i + span) % m] as readonly [number, number];
  const ab = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const bc = Math.hypot(c[0] - b[0], c[1] - b[1]);
  const ca = Math.hypot(a[0] - c[0], a[1] - c[1]);
  const cross = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  const den = ab * bc * ca;
  return den > 1e-9 ? (2 * cross) / den : 0;
}

export function autopilot(car: CarBody, spec: CarSpec, track: CompiledTrack, skill: DriverSkill = DEFAULT_SKILL): DriveInput {
  const m = track.centre.length;
  const i = nearestSample(track, car.x, car.y);
  const target = track.centre[(i + skill.lookAhead) % m] as readonly [number, number];
  const desired = Math.atan2(target[1] - car.y, target[0] - car.x);
  const err = wrapAngle(desired - car.h);
  // Positive steer turns right (clockwise), i.e. towards negative angle error.
  const steer = Math.max(-1, Math.min(1, -err * 2.2));
  let k = 0;
  for (let j = 1; j <= skill.lookAhead * 2; j++) k = Math.max(k, curvatureAt(track, (i + j) % m));
  // Allowed lateral acceleration grows with the car's grip (m/s² ≈ 0.8 × grip in this model, measured in tests).
  const lateral = 0.8 * spec.grip * skill.cornerGrip;
  const cornerSpeed = k > 1e-6 ? Math.sqrt(lateral / k) : Infinity;
  const targetSpeed = Math.min(spec.topSpeed * skill.pace, cornerSpeed);
  const speed = car.vx * Math.cos(car.h) + car.vy * Math.sin(car.h);
  if (speed > targetSpeed + 0.3) return { steer, throttle: 0, brake: Math.min(1, (speed - targetSpeed) / 2) };
  return { steer, throttle: speed < targetSpeed ? 1 : 0.3, brake: 0 };
}
