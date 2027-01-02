/** The model aircraft (data). Numbers per kilogram of aircraft, so they are accelerations. */
export const PLANE_IDS = ['trainer', 'aerobat', 'glider', 'biplane', 'wing', 'seaplane', 'stealth', 'twinjet', 'jumbo', 'hauler', 'freighter', 'scooper', 'flyingboat', 'liftjet', 'tiltrotor', 'tailsitter', 'gyro', 'heli', 'coax', 'tandem', 'synchro', 'seacopter', 'firecopter', 'crane', 'camdrone', 'racedrone'] as const;
export type PlaneId = (typeof PLANE_IDS)[number];
/** Aircraft that are no longer offered, and which one flies on in their place in stored flights and choices. */
export const RETIRED: Readonly<Record<string, PlaneId>> = { deckjet: 'liftjet' };
export const successorOf = (id: unknown): unknown => (typeof id === 'string' && Object.hasOwn(RETIRED, id) ? RETIRED[id] : id);

/** What carries a helicopter or a drone. */
export interface RotorSpec {
  /** Farthest it leans with help, rad; fastest climb and descent, m/s. */
  readonly most: number;
  readonly climb: number;
  readonly sink: number;
  /** Drag: grows with the square of the speed, 1/m. */
  readonly drag: number;
  /** One rotor turns the hull the other way when its lift changes, rad/s; 0 where two turn against each other. */
  readonly torque: number;
  /** How firmly it goes for a wanted speed, 1/s. */
  readonly firm: number;
  /** What the rotors sweep, as circles: middle ahead of and above the aircraft's, radius, m. */
  readonly discs: readonly (readonly [number, number, number])[];
}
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
  /** Height of its middle when it stands, m, where it differs from the others'. */
  readonly stands?: number;
  /** Helicopters and drones: ranked among themselves, never with aeroplanes. */
  readonly rotor?: RotorSpec;
  /** Fills a tank while it skims water, and drops it. */
  readonly tank?: true;
  /** Places at which it is not offered. */
  readonly notAt?: readonly string[];
}

/** What a wing would need: they have none. */
const CARRIED = { wing: 0, lift0: 0, slope: 1, stall: 9, drag0: 0, induced: 0, bite: 1, wash: 0, tail: 0, dihedral: 0, bank: 1 } as const;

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
  // Four propellers on a high wing, a ramp at the tail: carries a hold full of crates and drops them one by one.
  hauler: { id: 'hauler', help: 'steady', paint: 0x6f7f57, span: 1.78, long: 1.72, wing: 0.22, lift0: 0.3, slope: 4.8, stall: 0.28, drag0: 0.05, induced: 0.042, thrust: 13, pitchSpeed: 23, roll: 2.7, pitch: 2.1, yaw: 1, bite: 8.6, wash: 0.25, response: 8, tail: 5, fin: 4, dihedral: 1.4, cruise: 10.2, bank: 1.1, gear: true, notAt: ['canyon'] },
  // The largest hold of all: four jets under a high swept wing, a nose that opens. Slow to everything.
  freighter: { id: 'freighter', help: 'steady', paint: 0x8a94a0, span: 1.98, long: 2.02, wing: 0.235, lift0: 0.3, slope: 4.9, stall: 0.27, drag0: 0.038, induced: 0.036, thrust: 11, pitchSpeed: 26, roll: 2.5, pitch: 1.95, yaw: 0.9, bite: 8.6, wash: 0.05, response: 7.5, tail: 5, fin: 4, dihedral: 1.5, cruise: 10.3, bank: 1.12, gear: true, notAt: ['canyon'] },
  // Boats with wings: they carry themselves on water.
  scooper: { id: 'scooper', help: 'steady', paint: 0xd23a2a, span: 1.68, long: 1.16, wing: 0.22, lift0: 0.3, slope: 4.7, stall: 0.28, drag0: 0.058, induced: 0.048, thrust: 13, pitchSpeed: 21, roll: 2.6, pitch: 2.3, yaw: 1.3, bite: 8.3, wash: 0.3, response: 8, tail: 5, fin: 4, dihedral: 1.4, cruise: 10, bank: 1.05, gear: true, floats: true, tank: true },
  flyingboat: { id: 'flyingboat', help: 'steady', paint: 0xb9c2c9, span: 2.08, long: 1.66, wing: 0.27, lift0: 0.32, slope: 4.8, stall: 0.28, drag0: 0.066, induced: 0.04, thrust: 12, pitchSpeed: 19, roll: 2.5, pitch: 2, yaw: 1, bite: 7.8, wash: 0.25, response: 7.5, tail: 5, fin: 4, dihedral: 1.6, cruise: 9.4, bank: 1.08, floats: true },
  // Turns its jet down and opens a fan behind the cockpit: hovers, starts and lands on the spot.
  liftjet: { id: 'liftjet', help: 'helped', paint: 0x5f8a72, span: 1, long: 1.2, wing: 0.185, lift0: 0.1, slope: 4.1, stall: 0.36, drag0: 0.04, induced: 0.07, thrust: 19, pitchSpeed: 34, roll: 5.2, pitch: 3.4, yaw: 2, bite: 10, wash: 0.2, response: 12, tail: 4.2, fin: 4, dihedral: 0.4, cruise: 13, bank: 1.28, gear: true, hover: 'tilt' },
  // Two large rotors at the wing tips that turn from up to ahead.
  tiltrotor: { id: 'tiltrotor', help: 'steady', paint: 0x8468a8, span: 1.36, long: 1.15, wing: 0.2, lift0: 0.28, slope: 4.6, stall: 0.27, drag0: 0.06, induced: 0.055, thrust: 18, pitchSpeed: 22, roll: 2.8, pitch: 2.4, yaw: 1.8, bite: 8.8, wash: 0.25, response: 9, tail: 5, fin: 4, dihedral: 1.2, cruise: 10.5, bank: 1.08, gear: true, hover: 'tilt' },
  // Stands on its tail, two propellers turning against each other: straight up, then over into forward flight.
  tailsitter: { id: 'tailsitter', help: 'helped', paint: 0xc98a2b, span: 0.94, long: 1, wing: 0.18, lift0: 0.05, slope: 4.3, stall: 0.32, drag0: 0.05, induced: 0.07, thrust: 19, pitchSpeed: 27, roll: 4.8, pitch: 3.3, yaw: 2.4, bite: 10, wash: 0.5, response: 12, tail: 4, fin: 4, dihedral: 0.3, cruise: 12.5, bank: 1.27, hover: 'tail' },
  // An aeroplane whose wing is a freely turning rotor: slow, tight bends, hardly any stall.
  gyro: { id: 'gyro', help: 'steady', paint: 0xe0782f, span: 1.1, long: 0.86, wing: 0.27, lift0: 0.3, slope: 3.6, stall: 0.5, drag0: 0.095, induced: 0.06, thrust: 15, pitchSpeed: 21, roll: 3.4, pitch: 2.5, yaw: 1.8, bite: 7.5, wash: 0.35, response: 9, tail: 4.5, fin: 4.5, dihedral: 1.6, cruise: 9.3, bank: 1.15 },
  // A light helicopter: good-natured, its tail pulls a little when the lift changes.
  heli: { ...CARRIED, id: 'heli', help: 'steady', paint: 0xc8452f, span: 1, long: 1.02, thrust: 27, pitchSpeed: 24, roll: 4.2, pitch: 3.8, yaw: 2.6, response: 11, fin: 1.6, cruise: 10.5, rotor: { most: 0.65, climb: 7, sink: 5.5, drag: 0.043, torque: 0.5, firm: 1.9, discs: [[0.06, 0.2, 0.5]] } },
  // Two rotors one above the other: no tail rotor, nothing pulls it round.
  coax: { ...CARRIED, id: 'coax', help: 'steady', paint: 0x2f6f9f, span: 1.1, long: 1, thrust: 27, pitchSpeed: 25, roll: 4.4, pitch: 4, yaw: 3, response: 12, fin: 1.2, cruise: 11, rotor: { most: 0.65, climb: 7.5, sink: 6, drag: 0.039, torque: 0, firm: 2.1, discs: [[0.02, 0.26, 0.55]] } },
  // A rotor at each end: long and strong, comes round slowly.
  tandem: { ...CARRIED, id: 'tandem', help: 'steady', paint: 0x7a8450, span: 1.04, long: 1.5, thrust: 24, pitchSpeed: 24, roll: 3, pitch: 2.4, yaw: 1.7, response: 7.5, fin: 0.8, cruise: 10.5, rotor: { most: 0.55, climb: 6, sink: 5, drag: 0.043, torque: 0, firm: 1.6, discs: [[0.5, 0.2, 0.52], [-0.5, 0.28, 0.52]] } },
  // Two rotors side by side that mesh like the beaters of a whisk: a slim lifter that stands very still.
  synchro: { ...CARRIED, id: 'synchro', help: 'steady', paint: 0xd9a72e, span: 1.16, long: 1.06, thrust: 28, pitchSpeed: 22, roll: 3.6, pitch: 3.4, yaw: 2.1, response: 10, fin: 1.4, cruise: 9.6, rotor: { most: 0.6, climb: 8, sink: 6, drag: 0.0515, torque: 0, firm: 2.3, discs: [[0.04, 0.27, 0.57]] } },
  // A boat below a large rotor: lands on water and takes off from there.
  seacopter: { ...CARRIED, id: 'seacopter', help: 'steady', paint: 0xe8ddc4, span: 1.3, long: 1.42, thrust: 23, pitchSpeed: 23, roll: 3, pitch: 2.6, yaw: 1.9, response: 7.5, fin: 1.8, cruise: 10, floats: true, rotor: { most: 0.55, climb: 6, sink: 5, drag: 0.0475, torque: 0.45, firm: 1.6, discs: [[0.14, 0.27, 0.65]] } },
  // Hangs low over water, fills its tank and drops it.
  firecopter: { ...CARRIED, id: 'firecopter', help: 'steady', paint: 0xe2582a, span: 1.2, long: 1.24, thrust: 25, pitchSpeed: 24, roll: 3.4, pitch: 3, yaw: 2.2, response: 9, fin: 1.6, cruise: 10.5, tank: true, rotor: { most: 0.6, climb: 6.5, sink: 5, drag: 0.043, torque: 0.45, firm: 1.8, discs: [[0.08, 0.23, 0.6]] } },
  // A long beam with a large rotor and a crate below it: heavy, everything takes its time.
  crane: { ...CARRIED, id: 'crane', help: 'steady', paint: 0xd8702c, span: 1.44, long: 1.5, thrust: 23, pitchSpeed: 22, roll: 2.6, pitch: 2.2, yaw: 1.6, response: 6.5, fin: 1.4, cruise: 9.5, rotor: { most: 0.5, climb: 5.5, sink: 4.5, drag: 0.0525, torque: 0.4, firm: 1.4, discs: [[0.12, 0.27, 0.72]] } },
  // Four rotors and an eye: stays where one leaves it.
  camdrone: { ...CARRIED, id: 'camdrone', help: 'steady', paint: 0xe9ecee, span: 0.62, long: 0.6, thrust: 28, pitchSpeed: 21, roll: 5, pitch: 5, yaw: 3, response: 14, fin: 0, cruise: 9.6, stands: 0.12, rotor: { most: 0.6, climb: 7.5, sink: 6, drag: 0.0515, torque: 0, firm: 2.8, discs: [[0, 0.05, 0.31]] } },
  // A flat cross with far more lift than it needs: for flips by hand.
  racedrone: { ...CARRIED, id: 'racedrone', help: 'helped', paint: 0x3fae5a, span: 0.52, long: 0.5, thrust: 46, pitchSpeed: 32, roll: 9, pitch: 9, yaw: 3, response: 20, fin: 0, cruise: 14.5, stands: 0.07, rotor: { most: 1.1, climb: 13, sink: 9, drag: 0.05, torque: 0, firm: 3, discs: [[0, 0.03, 0.26]] } }
};
/** Aircraft offered at a place. */
export const planesAt = (place: string): readonly PlaneId[] => PLANE_IDS.filter((id) => !PLANES[id].notAt?.includes(place));
export const planeOf = (id: PlaneId): PlaneSpec => PLANES[id];
/** Aeroplanes, and helicopters with drones: two classes that never compete with each other. */
export const CLASSES = ['wings', 'rotors'] as const;
export type PlaneClass = (typeof CLASSES)[number];
export const classOf = (id: PlaneId): PlaneClass => (PLANES[id].rotor ? 'rotors' : 'wings');
