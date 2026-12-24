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
  /** What the tyres can hold on a floor, m/s²: braking, accelerating and cornering share it (friction circle). */
  readonly grip: number;
  /** Share of the grip the rear axle has beyond the front (> 1 = forgiving, < 1 = the tail steps out easily). */
  readonly rearGrip: number;
  /** Part of the engine's force on the rear wheels (1 = rear drive, 0.5 = all four alike). */
  readonly rearDrive: number;
  /** Largest steering angle of the front wheels, rad (less at speed, see `drive`). */
  readonly steerMax: number;
  /** How readily the car changes direction (1 = the buggy; higher = less yaw inertia). */
  readonly steerResponse: number;
  /** Collision radius, m. */
  readonly radius: number;
  /** Visual length and width, m (render only). */
  readonly length: number;
  readonly width: number;
}

export const CARS = [
  // Balanced all-rounder: mostly rear drive, a little slide on demand.
  { id: 'buggy', topSpeed: 7.0, accel: 9, brake: 12, grip: 10.6, rearGrip: 1.1, rearDrive: 0.65, steerMax: 0.5, steerResponse: 1, radius: 0.16, length: 0.36, width: 0.24 },
  // Fast rear-drive slider: highest top speed, least grip, the tail follows the throttle.
  { id: 'racer', topSpeed: 7.6, accel: 8.5, brake: 11, grip: 10.2, rearGrip: 1.16, rearDrive: 1, steerMax: 0.48, steerResponse: 1, radius: 0.15, length: 0.38, width: 0.2 },
  // Four-wheel drive with fat tyres: grips and pulls out of corners, lowest top speed.
  { id: 'truck', topSpeed: 6.35, accel: 9.8, brake: 13, grip: 11.6, rearGrip: 1.14, rearDrive: 0.5, steerMax: 0.54, steerResponse: 1.1, radius: 0.18, length: 0.34, width: 0.28 }
] as const satisfies readonly CarSpec[];

export type CarId = (typeof CARS)[number]['id'];
export const CAR_IDS: readonly CarId[] = CARS.map((c) => c.id);

/** The player's body colour by model (shape, not colour, tells the models apart — see `gfx/car.ts`). */
export const CAR_COLOURS: Readonly<Record<CarId, number>> = { buggy: 0xe8b020, racer: 0xd23c3c, truck: 0x2f7fd1 };

export function carSpec(id: CarId): CarSpec {
  return CARS.find((c) => c.id === id) ?? CARS[0];
}
