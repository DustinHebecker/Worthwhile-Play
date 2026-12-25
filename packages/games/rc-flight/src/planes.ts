/** The model aircraft (data). Numbers per kilogram of aircraft, so they are accelerations. */
export const PLANE_IDS = ['trainer', 'aerobat', 'glider', 'biplane', 'wing', 'seaplane'] as const;
export type PlaneId = (typeof PLANE_IDS)[number];

export interface PlaneSpec {
  readonly id: PlaneId;
  /** Main colour. */
  readonly paint: number;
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
  /** Steepest bank the steady assistance flies, rad. */
  readonly bank: number;
  /** Help it is best flown with; the player's own choice counts more. */
  readonly help: 'steady' | 'helped';
  /** Stands on floats: water carries it. */
  readonly floats?: true;
}

export const PLANES: Readonly<Record<PlaneId, PlaneSpec>> = {
  // High-wing foam trainer: slow, forgiving, rights itself.
  trainer: { id: 'trainer', help: 'steady', paint: 0xd6452f, span: 1.2, long: 0.95, wing: 0.17, lift0: 0.25, slope: 4.6, stall: 0.26, drag0: 0.05, induced: 0.06, thrust: 9, pitchSpeed: 21, roll: 3, pitch: 2.4, yaw: 1.2, bite: 9, wash: 0.25, response: 9, tail: 5, fin: 4, dihedral: 1.6, cruise: 11, bank: 1.1 },
  // Low symmetric wing, strong motor: quick to turn, flies as well upside down, does not right itself.
  aerobat: { id: 'aerobat', help: 'helped', paint: 0x2b62b8, span: 1.05, long: 1, wing: 0.16, lift0: 0.04, slope: 4.9, stall: 0.3, drag0: 0.055, induced: 0.07, thrust: 16, pitchSpeed: 26, roll: 6, pitch: 3.4, yaw: 1.8, bite: 10.5, wash: 0.35, response: 12, tail: 4, fin: 4, dihedral: 0.2, cruise: 13.5, bank: 1.25 },
  // Long slim wing with a small motor to climb: slow, sinks little, wants wide bends.
  glider: { id: 'glider', help: 'steady', paint: 0xe39a1f, span: 2, long: 1.1, wing: 0.26, lift0: 0.35, slope: 5.3, stall: 0.22, drag0: 0.022, induced: 0.022, thrust: 7, pitchSpeed: 19, roll: 2.1, pitch: 2, yaw: 1.1, bite: 7.5, wash: 0.1, response: 7, tail: 5, fin: 4, dihedral: 2, cruise: 9, bank: 0.95 },
  // Two short wings one above the other: slow, turns on the spot, loops small; much drag.
  biplane: { id: 'biplane', help: 'helped', paint: 0x3f7d4a, span: 0.95, long: 0.9, wing: 0.24, lift0: 0.12, slope: 4.3, stall: 0.29, drag0: 0.062, induced: 0.05, thrust: 13, pitchSpeed: 21, roll: 4.4, pitch: 3.2, yaw: 1.8, bite: 8.5, wash: 0.35, response: 10, tail: 4.5, fin: 4, dihedral: 0.8, cruise: 10, bank: 1.2 },
  // A swept wing without a tail, the propeller behind it: slippery and fast, hardly any rudder.
  wing: { id: 'wing', help: 'helped', paint: 0xd9468f, span: 1.1, long: 0.62, wing: 0.19, lift0: 0.08, slope: 4.2, stall: 0.28, drag0: 0.028, induced: 0.06, thrust: 15, pitchSpeed: 31, roll: 5.6, pitch: 3, yaw: 0.6, bite: 10.5, wash: 0.05, response: 12, tail: 4, fin: 3, dihedral: 0.5, cruise: 14, bank: 1.34 },
  // A high wing on two floats: starts from water and lands on it; calm, a little heavy.
  seaplane: { id: 'seaplane', help: 'steady', paint: 0x2c8c9c, span: 1.35, long: 1.05, wing: 0.19, lift0: 0.27, slope: 4.6, stall: 0.27, drag0: 0.062, induced: 0.055, thrust: 12, pitchSpeed: 21, roll: 2.7, pitch: 2.3, yaw: 1.3, bite: 8.7, wash: 0.25, response: 8, tail: 5, fin: 4, dihedral: 1.5, cruise: 10.5, bank: 1.05, floats: true }
};
export const planeOf = (id: PlaneId): PlaneSpec => PLANES[id];
