/** The model aircraft (data). Numbers per kilogram of aircraft, so they are accelerations. */
export const PLANE_IDS = ['trainer'] as const;
export type PlaneId = (typeof PLANE_IDS)[number];

export interface PlaneSpec {
  readonly id: PlaneId;
  /** Wing span and length, m. */
  readonly span: number;
  readonly long: number;
  /** ½ · air density · wing area / mass, 1/m: lift acceleration = wing · V² · lift coefficient. */
  readonly wing: number;
  /** Lift coefficient at zero angle of attack and its slope per rad. */
  readonly lift0: number;
  readonly slope: number;
  /** Angle of attack at which the flow breaks away, rad. */
  readonly stall: number;
  readonly drag0: number;
  /** Induced drag: grows with the square of the lift coefficient. */
  readonly induced: number;
  /** Static thrust, m/s², and the airspeed at which the propeller stops pulling, m/s. */
  readonly thrust: number;
  readonly pitchSpeed: number;
  /** Fastest rates at full deflection, rad/s. */
  readonly roll: number;
  readonly pitch: number;
  readonly yaw: number;
  /** Airspeed at which the control surfaces reach their full effect, m/s. */
  readonly bite: number;
  /** Share of that effect that the propeller's wash gives the tail at full throttle. */
  readonly wash: number;
  /** How quickly the rates follow, 1/s. */
  readonly response: number;
  /** How strongly the tail turns the nose into the airflow (pitch, yaw), 1/s. */
  readonly tail: number;
  readonly fin: number;
  /** A sideslip lifts the wing it blows on, 1/s. */
  readonly dihedral: number;
  /** Airspeed the assistance holds, m/s. */
  readonly cruise: number;
}

export const PLANES: Readonly<Record<PlaneId, PlaneSpec>> = {
  // High-wing foam trainer: slow, forgiving, rights itself.
  trainer: { id: 'trainer', span: 1.2, long: 0.95, wing: 0.17, lift0: 0.25, slope: 4.6, stall: 0.26, drag0: 0.05, induced: 0.06, thrust: 9, pitchSpeed: 21, roll: 3, pitch: 2.4, yaw: 1.2, bite: 9, wash: 0.25, response: 9, tail: 5, fin: 4, dihedral: 1.6, cruise: 11 }
};
export const planeOf = (id: PlaneId): PlaneSpec => PLANES[id];
