/**
 * Car specifications (data). Units: metres, seconds, radians — the world is at toy scale (a car is ~0.35 m long).
 * Handling differs by a few parameters only, so every car stays drivable; see docs/design/rc-racer.md §3.
 */
export interface CarSpec {
  readonly id: string;
  /** Top speed on a grip-1 surface, m/s. */
  readonly topSpeed: number;
  /** Initial forward acceleration from standstill, m/s². Falls off linearly towards `topSpeed`. */
  readonly accel: number;
  /** Braking deceleration, m/s². */
  readonly brake: number;
  /** Lateral grip, 1/s: how fast sideways velocity is bled off. Low values slide (drift). */
  readonly grip: number;
  /** Maximum yaw rate at full steer, rad/s (reached at `turnSpeed`, reduced at top speed by `highSpeedSteer`). */
  readonly steerRate: number;
  /** Speed (m/s) at which full steering authority is reached. Below it steering scales down (no turning on the spot). */
  readonly turnSpeed: number;
  /** Fraction of steering authority kept at top speed (0..1). */
  readonly highSpeedSteer: number;
  /** How fast the yaw rate follows the steering input, 1/s (responsiveness). */
  readonly steerResponse: number;
  /** Collision radius, m. */
  readonly radius: number;
  /** Visual length and width, m (render only). */
  readonly length: number;
  readonly width: number;
}

export const CARS = [
  // Balanced all-rounder.
  { id: 'buggy', topSpeed: 7.0, accel: 9, brake: 14, grip: 9.6, steerRate: 3.6, turnSpeed: 2.2, highSpeedSteer: 0.6, steerResponse: 14, radius: 0.16, length: 0.36, width: 0.24 },
  // Fast and slidey: highest top speed, least grip.
  { id: 'racer', topSpeed: 7.6, accel: 8.5, brake: 12, grip: 9.0, steerRate: 3.9, turnSpeed: 2.4, highSpeedSteer: 0.55, steerResponse: 12, radius: 0.15, length: 0.38, width: 0.2 },
  // Nimble and grippy: quick to accelerate and turn, lowest top speed.
  { id: 'truck', topSpeed: 6.0, accel: 9.8, brake: 16, grip: 10.8, steerRate: 3.8, turnSpeed: 2.0, highSpeedSteer: 0.65, steerResponse: 16, radius: 0.18, length: 0.34, width: 0.28 }
] as const satisfies readonly CarSpec[];

export type CarId = (typeof CARS)[number]['id'];
export const CAR_IDS: readonly CarId[] = CARS.map((c) => c.id);

export function carSpec(id: CarId): CarSpec {
  return CARS.find((c) => c.id === id) ?? CARS[0];
}
