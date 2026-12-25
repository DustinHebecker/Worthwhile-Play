/** The model aircraft (data). Numbers per kilogram of aircraft, so they are accelerations. */
export const PLANE_IDS = ['trainer', 'aerobat', 'glider', 'biplane', 'wing', 'seaplane', 'stealth', 'twinjet', 'jumbo', 'scooper', 'flyingboat', 'liftjet', 'tiltrotor', 'tailsitter'] as const;
export type PlaneId = (typeof PLANE_IDS)[number];
/** Aircraft that are no longer offered, and which one flies on in their place in stored flights and choices. */
export const RETIRED: Readonly<Record<string, PlaneId>> = { deckjet: 'liftjet' };
export const successorOf = (id: unknown): unknown => (typeof id === 'string' && Object.hasOwn(RETIRED, id) ? RETIRED[id] : id);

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
  /** Its landing gear goes up and down. */
  readonly gear?: true;
  /** Hovers: turns its thrust up, or stands on its tail. */
  readonly hover?: 'tilt' | 'tail';
  /** Fills a tank while it skims water, and drops it. */
  readonly tank?: true;
  /** Places at which it is not offered. */
  readonly notAt?: readonly string[];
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
  seaplane: { id: 'seaplane', help: 'steady', paint: 0x2c8c9c, span: 1.35, long: 1.05, wing: 0.19, lift0: 0.27, slope: 4.6, stall: 0.27, drag0: 0.062, induced: 0.055, thrust: 12, pitchSpeed: 21, roll: 2.7, pitch: 2.3, yaw: 1.3, bite: 8.7, wash: 0.25, response: 8, tail: 5, fin: 4, dihedral: 1.5, cruise: 10.5, bank: 1.05, floats: true },
  // Two jets whose blast helps to steer: flies steeper to the air than any other, fast and very quick.
  stealth: { id: 'stealth', help: 'helped', paint: 0x6b7a86, span: 0.96, long: 1.27, wing: 0.17, lift0: 0.04, slope: 3.9, stall: 0.42, drag0: 0.032, induced: 0.11, thrust: 21, pitchSpeed: 38, roll: 7, pitch: 4.2, yaw: 1.5, bite: 10.5, wash: 0.4, response: 15, tail: 3.6, fin: 4, dihedral: 0.3, cruise: 14, bank: 1.38, gear: true },
  // Passenger aircraft: heavy, calm, everything takes its time.
  twinjet: { id: 'twinjet', help: 'steady', paint: 0x2f6fb0, span: 1.5, long: 1.6, wing: 0.2, lift0: 0.28, slope: 4.8, stall: 0.27, drag0: 0.036, induced: 0.042, thrust: 11, pitchSpeed: 29, roll: 3, pitch: 2.2, yaw: 1, bite: 9.2, wash: 0.05, response: 8.5, tail: 5, fin: 4, dihedral: 1.5, cruise: 11.2, bank: 1.14, gear: true, notAt: ['canyon'] },
  jumbo: { id: 'jumbo', help: 'steady', paint: 0x3f8f7d, span: 1.96, long: 1.83, wing: 0.24, lift0: 0.3, slope: 4.9, stall: 0.27, drag0: 0.034, induced: 0.035, thrust: 10, pitchSpeed: 27, roll: 2.7, pitch: 2, yaw: 0.9, bite: 8.6, wash: 0.05, response: 8, tail: 5, fin: 4, dihedral: 1.6, cruise: 10.4, bank: 1.12, gear: true, notAt: ['canyon'] },
  // Boats with wings: they carry themselves on water.
  scooper: { id: 'scooper', help: 'steady', paint: 0xd23a2a, span: 1.68, long: 1.16, wing: 0.22, lift0: 0.3, slope: 4.7, stall: 0.28, drag0: 0.058, induced: 0.048, thrust: 13, pitchSpeed: 21, roll: 2.6, pitch: 2.3, yaw: 1.3, bite: 8.3, wash: 0.3, response: 8, tail: 5, fin: 4, dihedral: 1.4, cruise: 10, bank: 1.05, gear: true, floats: true, tank: true },
  flyingboat: { id: 'flyingboat', help: 'steady', paint: 0xb9c2c9, span: 2.08, long: 1.66, wing: 0.27, lift0: 0.32, slope: 4.8, stall: 0.28, drag0: 0.066, induced: 0.04, thrust: 12, pitchSpeed: 19, roll: 2.5, pitch: 2, yaw: 1, bite: 7.8, wash: 0.25, response: 7.5, tail: 5, fin: 4, dihedral: 1.6, cruise: 9.4, bank: 1.08, floats: true },
  // Turns its jet down and opens a fan behind the cockpit: hovers, starts and lands on the spot.
  liftjet: { id: 'liftjet', help: 'helped', paint: 0x5f8a72, span: 1, long: 1.2, wing: 0.185, lift0: 0.1, slope: 4.1, stall: 0.36, drag0: 0.04, induced: 0.07, thrust: 19, pitchSpeed: 34, roll: 5.2, pitch: 3.4, yaw: 2, bite: 10, wash: 0.2, response: 12, tail: 4.2, fin: 4, dihedral: 0.4, cruise: 13, bank: 1.28, gear: true, hover: 'tilt' },
  // Two large rotors at the wing tips that turn from up to ahead.
  tiltrotor: { id: 'tiltrotor', help: 'steady', paint: 0x8468a8, span: 1.36, long: 1.15, wing: 0.2, lift0: 0.28, slope: 4.6, stall: 0.27, drag0: 0.06, induced: 0.055, thrust: 18, pitchSpeed: 22, roll: 2.8, pitch: 2.4, yaw: 1.8, bite: 8.8, wash: 0.25, response: 9, tail: 5, fin: 4, dihedral: 1.2, cruise: 10.5, bank: 1.08, gear: true, hover: 'tilt' },
  // Stands on its tail, two propellers turning against each other: straight up, then over into forward flight.
  tailsitter: { id: 'tailsitter', help: 'helped', paint: 0xc98a2b, span: 0.94, long: 1, wing: 0.18, lift0: 0.05, slope: 4.3, stall: 0.32, drag0: 0.05, induced: 0.07, thrust: 19, pitchSpeed: 27, roll: 4.8, pitch: 3.3, yaw: 2.4, bite: 10, wash: 0.5, response: 12, tail: 4, fin: 4, dihedral: 0.3, cruise: 12.5, bank: 1.27, hover: 'tail' }
};
/** Aircraft offered at a place. */
export const planesAt = (place: string): readonly PlaneId[] => PLANE_IDS.filter((id) => !PLANES[id].notAt?.includes(place));
export const planeOf = (id: PlaneId): PlaneSpec => PLANES[id];
