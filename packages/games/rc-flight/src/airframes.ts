/**
 * Shapes of the larger aircraft as data (pure), drawn in 3D and in the menu's pictures alike. Metres, as seen from the aircraft's middle: x to the
 * nose, y up, z to the right wing tip. Model aircraft after well-known types: unarmed, without emblems.
 */
import type { PlaneId } from './planes';

export type FrameId = Exclude<PlaneId, 'trainer' | 'aerobat' | 'glider' | 'biplane' | 'wing' | 'seaplane'>;

/** Cross-section of a hull: lower and upper edge, half width, roundness (2 round, more = boxier). */
export interface Rib {
  readonly x: number;
  readonly lo: number;
  readonly hi: number;
  readonly half: number;
  readonly p?: number;
}
/** A wing, tailplane or fin from its root to its tip. One entry stands for both sides unless it lies in the middle. */
export interface Surface {
  /** Front edge at the root: x, y, z. */
  readonly at: readonly [number, number, number];
  /** Way from there to the front edge at the tip. */
  readonly to: readonly [number, number, number];
  readonly root: number;
  readonly tip: number;
  /** Thickness as a share of the depth. */
  readonly thick?: number;
  readonly colour: Tint;
  /** Only once, in the middle: a single fin. */
  readonly single?: true;
  /** Moving part at the rear edge: from … to along the span, share of the depth; what moves it. `all`: the whole surface turns. */
  readonly flap?: { readonly from: number; readonly to: number; readonly share: number; readonly by: 'roll' | 'pitch' | 'yaw' };
  readonly all?: 'pitch';
}

export type Tint = 'paint' | 'light' | 'grey' | 'dark';
/** Something along x: an engine, a float, a cabin. */
export interface Pod {
  readonly ribs: readonly Rib[];
  readonly at: readonly [number, number, number];
  readonly colour: Tint;
  readonly single?: true;
  /** Dark opening at the front, glowing or dark end. */
  readonly jet?: true;
  /** Turns up with the thrust, about its own place. */
  readonly tilts?: true;
}
export interface Prop {
  readonly at: readonly [number, number, number];
  readonly r: number;
  readonly blades: number;
  readonly push?: true;
  readonly single?: true;
  /** Turns up with the thrust about this place on its axis, m behind it. */
  readonly tilts?: number;
}
/** A rotor: turns about an upright axis, or beside a tail. */
export interface Rotor {
  readonly at: readonly [number, number, number];
  readonly r: number;
  readonly blades: number;
  /** Length of its mast, m. */
  readonly mast?: number;
  /** Leans outwards, rad: two that mesh. */
  readonly lean?: number;
  /** Turns the other way. */
  readonly back?: true;
  /** Upright disc beside the tail. */
  readonly tail?: true;
  readonly single?: true;
}
export interface Airframe {
  readonly body: readonly Rib[];
  readonly bodyColour: Tint;
  /** Belly or stripe in the second colour. */
  readonly belly?: readonly Rib[];
  readonly glass: readonly Rib[];
  readonly surfaces: readonly Surface[];
  readonly pods: readonly Pod[];
  readonly props: readonly Prop[];
  readonly rotors?: readonly Rotor[];
  /** Rows of cabin windows: from, to, height, distance from the middle. */
  readonly windows?: readonly (readonly [number, number, number, number])[];
  /** Struts: from, to; both sides. */
  readonly struts?: readonly (readonly [readonly [number, number, number], readonly [number, number, number]])[];
  /** A fan in the hull that opens while it hovers: x, y, radius. */
  readonly fan?: readonly [number, number, number];
  /** Where wheels stand: x, z. None for boats. */
  readonly wheels: readonly (readonly [number, number])[];
}

const nacelle = (r: number, long: number): Rib[] => [{ x: -long * 0.5, lo: -r * 0.5, hi: r * 0.5, half: r * 0.5 }, { x: -long * 0.1, lo: -r, hi: r, half: r }, { x: long * 0.35, lo: -r * 1.04, hi: r * 1.04, half: r * 1.04 }, { x: long * 0.5, lo: -r * 0.92, hi: r * 0.92, half: r * 0.92 }];
const spindle = (r: number, long: number): Rib[] => [{ x: -long * 0.5, lo: -r * 0.3, hi: r * 0.3, half: r * 0.3 }, { x: -long * 0.1, lo: -r, hi: r * 0.9, half: r * 0.9 }, { x: long * 0.3, lo: -r, hi: r * 0.9, half: r * 0.9 }, { x: long * 0.5, lo: -r * 0.6, hi: r * 0.6, half: r * 0.6 }];

/** Skids to stand on: a runner on each side with two legs. */
const skids = (front: number, back: number, z: number): NonNullable<Airframe['struts']> => [[[front, -0.19, z], [back, -0.19, z]], [[front * 0.55, -0.1, z * 0.45], [front * 0.6, -0.19, z]], [[back * 0.35, -0.1, z * 0.45], [back * 0.4, -0.19, z]]];

export const AIRFRAMES: Readonly<Record<FrameId, Airframe>> = {
  // Flat body with sharp edges, diamond wings, two slanted fins, two jets side by side.
  stealth: {
    body: [
      { x: -0.5, lo: -0.035, hi: 0.03, half: 0.13, p: 5 }, { x: -0.25, lo: -0.055, hi: 0.045, half: 0.15, p: 4 }, { x: 0.05, lo: -0.065, hi: 0.055, half: 0.145, p: 3.4 }, { x: 0.22, lo: -0.06, hi: 0.055, half: 0.12, p: 2.6 },
      { x: 0.42, lo: -0.045, hi: 0.045, half: 0.06 }, { x: 0.6, lo: -0.025, hi: 0.02, half: 0.03 }, { x: 0.7, lo: -0.006, hi: 0.002, half: 0.005 }
    ],
    bodyColour: 'paint',
    glass: [{ x: 0.08, lo: 0.03, hi: 0.06, half: 0.02 }, { x: 0.2, lo: 0.03, hi: 0.105, half: 0.04 }, { x: 0.34, lo: 0.03, hi: 0.098, half: 0.038 }, { x: 0.5, lo: 0.01, hi: 0.04, half: 0.018 }],
    surfaces: [
      { at: [0.2, 0.005, 0.12], to: [-0.38, -0.015, 0.36], root: 0.6, tip: 0.12, thick: 0.05, colour: 'paint', flap: { from: 0.45, to: 0.92, share: 0.24, by: 'roll' } },
      { at: [-0.33, 0, 0.12], to: [-0.18, 0, 0.2], root: 0.28, tip: 0.1, thick: 0.05, colour: 'grey', all: 'pitch' },
      { at: [-0.16, 0.03, 0.12], to: [-0.13, 0.19, 0.09], root: 0.27, tip: 0.11, thick: 0.05, colour: 'grey', flap: { from: 0.08, to: 0.8, share: 0.3, by: 'yaw' } }
    ],
    pods: [{ at: [-0.52, 0, 0.055], ribs: [{ x: -0.07, lo: -0.025, hi: 0.02, half: 0.04, p: 6 }, { x: 0.06, lo: -0.032, hi: 0.028, half: 0.05, p: 6 }], colour: 'dark' }, { at: [0.2, -0.012, 0.105], ribs: [{ x: -0.06, lo: -0.035, hi: 0.035, half: 0.04, p: 6 }, { x: 0.045, lo: -0.03, hi: 0.03, half: 0.034, p: 6 }], colour: 'dark' }],
    props: [], wheels: [[0.36, 0], [-0.12, 0.13]]
  },
  // A passenger aircraft with two engines below its swept wing.
  twinjet: {
    body: [
      { x: -0.8, lo: 0.035, hi: 0.06, half: 0.012 }, { x: -0.55, lo: -0.035, hi: 0.072, half: 0.05 }, { x: -0.35, lo: -0.075, hi: 0.078, half: 0.076 }, { x: 0.45, lo: -0.078, hi: 0.078, half: 0.078 },
      { x: 0.62, lo: -0.07, hi: 0.07, half: 0.07 }, { x: 0.73, lo: -0.052, hi: 0.036, half: 0.046 }, { x: 0.79, lo: -0.025, hi: 0.004, half: 0.016 }
    ],
    bodyColour: 'light',
    glass: [{ x: 0.655, lo: 0.028, hi: 0.066, half: 0.058 }, { x: 0.705, lo: 0.02, hi: 0.055, half: 0.052 }, { x: 0.735, lo: 0.014, hi: 0.037, half: 0.036 }],
    surfaces: [
      { at: [0.17, -0.045, 0.05], to: [-0.34, 0.06, 0.7], root: 0.34, tip: 0.1, thick: 0.1, colour: 'grey', flap: { from: 0.62, to: 0.94, share: 0.26, by: 'roll' } },
      { at: [-0.17, 0.018, 0.735], to: [-0.05, 0.09, 0.012], root: 0.1, tip: 0.05, thick: 0.08, colour: 'paint' },
      { at: [-0.58, 0.035, 0.03], to: [-0.15, 0.02, 0.24], root: 0.17, tip: 0.08, thick: 0.08, colour: 'grey', flap: { from: 0.08, to: 0.95, share: 0.32, by: 'pitch' } },
      { at: [-0.5, 0.06, 0], to: [-0.2, 0.25, 0], root: 0.24, tip: 0.1, thick: 0.08, colour: 'paint', single: true, flap: { from: 0.1, to: 0.92, share: 0.3, by: 'yaw' } }
    ],
    pods: [{ at: [0.14, -0.105, 0.25], ribs: nacelle(0.045, 0.19), colour: 'paint', jet: true }],
    props: [], windows: [[-0.5, 0.58, 0.02, 0.0775]], wheels: [[0.55, 0], [-0.06, 0.13]]
  },
  // Two full decks and four engines.
  jumbo: {
    body: [
      { x: -0.92, lo: 0.05, hi: 0.08, half: 0.014 }, { x: -0.62, lo: -0.04, hi: 0.115, half: 0.065 }, { x: -0.38, lo: -0.105, hi: 0.135, half: 0.1, p: 2.3 }, { x: 0.42, lo: -0.11, hi: 0.14, half: 0.105, p: 2.3 },
      { x: 0.66, lo: -0.1, hi: 0.125, half: 0.095, p: 2.2 }, { x: 0.82, lo: -0.075, hi: 0.06, half: 0.066 }, { x: 0.91, lo: -0.04, hi: -0.005, half: 0.022 }
    ],
    bodyColour: 'light',
    glass: [{ x: 0.735, lo: 0.018, hi: 0.066, half: 0.0845 }, { x: 0.79, lo: 0.006, hi: 0.056, half: 0.074 }, { x: 0.835, lo: 0.0, hi: 0.034, half: 0.055 }],
    surfaces: [
      { at: [0.3, -0.07, 0.06], to: [-0.5, 0.11, 0.92], root: 0.56, tip: 0.11, thick: 0.1, colour: 'grey', flap: { from: 0.6, to: 0.94, share: 0.26, by: 'roll' } },
      { at: [-0.62, 0.05, 0.04], to: [-0.21, 0.03, 0.34], root: 0.25, tip: 0.1, thick: 0.08, colour: 'grey', flap: { from: 0.08, to: 0.95, share: 0.32, by: 'pitch' } },
      { at: [-0.52, 0.1, 0], to: [-0.27, 0.33, 0], root: 0.34, tip: 0.13, thick: 0.08, colour: 'paint', single: true, flap: { from: 0.1, to: 0.92, share: 0.3, by: 'yaw' } }
    ],
    pods: [{ at: [0.17, -0.125, 0.34], ribs: nacelle(0.052, 0.21), colour: 'paint', jet: true }, { at: [-0.02, -0.085, 0.62], ribs: nacelle(0.05, 0.2), colour: 'paint', jet: true }],
    props: [], windows: [[-0.55, 0.62, -0.005, 0.105], [-0.45, 0.6, 0.065, 0.099]], wheels: [[0.66, 0], [-0.02, 0.17], [-0.14, 0.08]]
  },
  // A hold with wings: high wing with four propellers of many blades, a tail like a T above the ramp, wheels in bulges at its sides.
  hauler: {
    body: [
      { x: -0.86, lo: 0.06, hi: 0.1, half: 0.02 }, { x: -0.6, lo: 0.0, hi: 0.115, half: 0.065, p: 2.6 }, { x: -0.34, lo: -0.1, hi: 0.118, half: 0.108, p: 3 }, { x: 0.4, lo: -0.115, hi: 0.118, half: 0.112, p: 3 },
      { x: 0.62, lo: -0.1, hi: 0.1, half: 0.092, p: 2.6 }, { x: 0.76, lo: -0.07, hi: 0.03, half: 0.056 }, { x: 0.84, lo: -0.035, hi: -0.005, half: 0.02 }
    ],
    bodyColour: 'paint',
    belly: [{ x: -0.33, lo: -0.104, hi: -0.05, half: 0.109, p: 3 }, { x: 0.4, lo: -0.119, hi: -0.055, half: 0.114, p: 3 }, { x: 0.62, lo: -0.104, hi: -0.05, half: 0.093, p: 2.6 }],
    glass: [{ x: 0.6, lo: 0.035, hi: 0.108, half: 0.082 }, { x: 0.68, lo: 0.02, hi: 0.088, half: 0.076 }, { x: 0.735, lo: 0.01, hi: 0.052, half: 0.06 }],
    surfaces: [
      { at: [0.22, 0.13, 0], to: [-0.13, -0.02, 0.88], root: 0.3, tip: 0.13, thick: 0.12, colour: 'grey', flap: { from: 0.6, to: 0.95, share: 0.26, by: 'roll' } },
      { at: [-0.72, 0.37, 0.005], to: [-0.1, 0.01, 0.34], root: 0.19, tip: 0.1, thick: 0.09, colour: 'grey', flap: { from: 0.05, to: 0.95, share: 0.34, by: 'pitch' } },
      { at: [-0.5, 0.1, 0], to: [-0.2, 0.27, 0], root: 0.32, tip: 0.2, thick: 0.1, colour: 'paint', single: true, flap: { from: 0.1, to: 0.92, share: 0.3, by: 'yaw' } }
    ],
    pods: [{ at: [0.17, 0.1, 0.29], ribs: spindle(0.036, 0.3), colour: 'grey' }, { at: [0.11, 0.088, 0.55], ribs: spindle(0.034, 0.28), colour: 'grey' }, { at: [0, -0.085, 0.112], ribs: spindle(0.045, 0.46), colour: 'paint' }],
    props: [{ at: [0.33, 0.1, 0.29], r: 0.125, blades: 8 }, { at: [0.265, 0.088, 0.55], r: 0.125, blades: 8 }],
    windows: [[-0.1, 0.3, 0.03, 0.112]], wheels: [[0.56, 0], [0.06, 0.13], [-0.08, 0.13]]
  },
  // The giant among the carriers: a hump over the cockpit, four large jets under a swept wing, the tail like a T.
  freighter: {
    body: [
      { x: -1.0, lo: 0.08, hi: 0.12, half: 0.02 }, { x: -0.68, lo: 0.0, hi: 0.13, half: 0.07, p: 2.4 }, { x: -0.38, lo: -0.11, hi: 0.13, half: 0.11, p: 2.8 }, { x: 0.3, lo: -0.125, hi: 0.13, half: 0.116, p: 2.8 },
      { x: 0.56, lo: -0.122, hi: 0.168, half: 0.112, p: 2.5 }, { x: 0.78, lo: -0.1, hi: 0.13, half: 0.09, p: 2.3 }, { x: 0.93, lo: -0.06, hi: 0.03, half: 0.055 }, { x: 1.0, lo: -0.03, hi: -0.005, half: 0.02 }
    ],
    bodyColour: 'paint',
    belly: [{ x: -0.37, lo: -0.114, hi: -0.055, half: 0.111, p: 2.8 }, { x: 0.3, lo: -0.129, hi: -0.065, half: 0.118, p: 2.8 }, { x: 0.56, lo: -0.126, hi: -0.065, half: 0.113, p: 2.5 }, { x: 0.78, lo: -0.104, hi: -0.055, half: 0.091, p: 2.3 }],
    glass: [{ x: 0.66, lo: 0.1, hi: 0.16, half: 0.078 }, { x: 0.74, lo: 0.08, hi: 0.142, half: 0.074 }, { x: 0.8, lo: 0.07, hi: 0.11, half: 0.062 }],
    surfaces: [
      { at: [0.34, 0.135, 0], to: [-0.44, -0.035, 0.98], root: 0.5, tip: 0.13, thick: 0.1, colour: 'grey', flap: { from: 0.58, to: 0.94, share: 0.26, by: 'roll' } },
      { at: [-0.9, 0.44, 0.005], to: [-0.17, -0.01, 0.34], root: 0.22, tip: 0.1, thick: 0.09, colour: 'grey', flap: { from: 0.05, to: 0.95, share: 0.34, by: 'pitch' } },
      { at: [-0.62, 0.12, 0], to: [-0.28, 0.32, 0], root: 0.36, tip: 0.22, thick: 0.1, colour: 'paint', single: true, flap: { from: 0.1, to: 0.92, share: 0.3, by: 'yaw' } }
    ],
    pods: [{ at: [0.2, 0.01, 0.34], ribs: nacelle(0.056, 0.23), colour: 'light', jet: true }, { at: [0.06, 0, 0.6], ribs: nacelle(0.054, 0.22), colour: 'light', jet: true }, { at: [0, -0.095, 0.118], ribs: spindle(0.045, 0.5), colour: 'paint' }],
    props: [], windows: [[0.36, 0.6, 0.105, 0.1]], wheels: [[0.72, 0], [0.1, 0.14], [-0.02, 0.14], [-0.14, 0.14]]
  },
  // Boat hull, high straight wing with two propellers, tail set high: skims water and fills its tanks.
  scooper: {
    body: [
      { x: -0.6, lo: 0.03, hi: 0.07, half: 0.02 }, { x: -0.3, lo: -0.05, hi: 0.075, half: 0.06, p: 3.4 }, { x: -0.02, lo: -0.13, hi: 0.085, half: 0.085, p: 4 }, { x: 0.02, lo: -0.15, hi: 0.085, half: 0.085, p: 4 },
      { x: 0.3, lo: -0.14, hi: 0.08, half: 0.08, p: 3.6 }, { x: 0.46, lo: -0.1, hi: 0.03, half: 0.06, p: 3 }, { x: 0.56, lo: -0.04, hi: -0.01, half: 0.02 }
    ],
    bodyColour: 'paint',
    belly: [{ x: -0.28, lo: -0.056, hi: -0.02, half: 0.058, p: 3 }, { x: 0.02, lo: -0.154, hi: -0.07, half: 0.087, p: 4 }, { x: 0.3, lo: -0.144, hi: -0.066, half: 0.082, p: 3.6 }, { x: 0.46, lo: -0.104, hi: -0.05, half: 0.061, p: 3 }],
    glass: [{ x: 0.28, lo: 0.04, hi: 0.088, half: 0.074 }, { x: 0.37, lo: 0.02, hi: 0.08, half: 0.071 }, { x: 0.425, lo: 0.012, hi: 0.052, half: 0.058 }],
    surfaces: [
      { at: [0.17, 0.095, 0], to: [-0.03, 0.02, 0.84], root: 0.23, tip: 0.17, thick: 0.13, colour: 'light', flap: { from: 0.55, to: 0.94, share: 0.25, by: 'roll' } },
      { at: [-0.5, 0.16, 0.01], to: [-0.03, 0, 0.3], root: 0.15, tip: 0.12, thick: 0.1, colour: 'light', flap: { from: 0.05, to: 0.96, share: 0.35, by: 'pitch' } },
      { at: [-0.4, 0.05, 0], to: [-0.12, 0.27, 0], root: 0.25, tip: 0.13, thick: 0.09, colour: 'paint', single: true, flap: { from: 0.35, to: 0.94, share: 0.32, by: 'yaw' } }
    ],
    pods: [{ at: [0.13, 0.1, 0.24], ribs: spindle(0.042, 0.3), colour: 'paint' }, { at: [0.06, -0.075, 0.74], ribs: spindle(0.026, 0.24), colour: 'light' }],
    props: [{ at: [0.29, 0.098, 0.24], r: 0.15, blades: 4 }],
    struts: [[[0.06, -0.06, 0.74], [0.06, 0.105, 0.74]]], wheels: [[0.38, 0], [-0.02, 0.13]]
  },
  // A ship of the air: twelve propellers in six pairs on top of a huge wing, stubs at the water line.
  flyingboat: {
    body: [
      { x: -0.86, lo: 0.045, hi: 0.1, half: 0.02 }, { x: -0.5, lo: -0.04, hi: 0.1, half: 0.06, p: 4 }, { x: -0.12, lo: -0.15, hi: 0.1, half: 0.09, p: 5 }, { x: 0.35, lo: -0.16, hi: 0.1, half: 0.095, p: 5 },
      { x: 0.62, lo: -0.13, hi: 0.09, half: 0.075, p: 3.6 }, { x: 0.8, lo: -0.05, hi: 0.03, half: 0.025 }
    ],
    bodyColour: 'light',
    belly: [{ x: -0.48, lo: -0.045, hi: -0.02, half: 0.058, p: 4 }, { x: -0.12, lo: -0.154, hi: -0.075, half: 0.092, p: 5 }, { x: 0.35, lo: -0.164, hi: -0.08, half: 0.097, p: 5 }, { x: 0.62, lo: -0.134, hi: -0.06, half: 0.076, p: 3.6 }],
    glass: [{ x: 0.44, lo: 0.08, hi: 0.13, half: 0.05, p: 4 }, { x: 0.53, lo: 0.07, hi: 0.135, half: 0.052, p: 4 }, { x: 0.6, lo: 0.06, hi: 0.1, half: 0.045 }],
    surfaces: [
      { at: [0.3, 0.115, 0], to: [-0.03, 0.01, 1.04], root: 0.42, tip: 0.36, thick: 0.1, colour: 'paint', flap: { from: 0.55, to: 0.95, share: 0.2, by: 'roll' } },
      { at: [0.24, -0.11, 0.08], to: [-0.03, 0.005, 0.19], root: 0.36, tip: 0.3, thick: 0.13, colour: 'light' },
      { at: [-0.62, 0.1, 0.01], to: [-0.02, 0, 0.36], root: 0.22, tip: 0.18, thick: 0.08, colour: 'paint', flap: { from: 0.05, to: 0.96, share: 0.35, by: 'pitch' } },
      { at: [-0.6, 0.08, 0], to: [-0.12, 0.22, 0], root: 0.24, tip: 0.14, thick: 0.08, colour: 'paint', single: true, flap: { from: 0.2, to: 0.94, share: 0.35, by: 'yaw' } }
    ],
    pods: [0.14, 0.38, 0.62].map((z): Pod => ({ at: [0.1, 0.215, z], ribs: spindle(0.034, 0.3), colour: 'grey' })),
    props: [0.14, 0.38, 0.62].flatMap((z): Prop[] => [{ at: [0.26, 0.215, z], r: 0.1, blades: 4 }, { at: [-0.06, 0.215, z], r: 0.1, blades: 4, push: true }]),
    windows: [[-0.4, 0.4, 0.02, 0.0935]],
    struts: [[[0.14, 0.12, 0.14], [0.12, 0.2, 0.14]], [[0.14, 0.12, 0.38], [0.12, 0.2, 0.38]], [[0.14, 0.12, 0.62], [0.12, 0.2, 0.62]], [[0.1, -0.1, 0.25], [0.12, 0.11, 0.5]], [[-0.02, -0.1, 0.25], [0, 0.11, 0.5]]],
    wheels: []
  },
  // As the carrier jet, shorter wings, a hump for the fan behind the cockpit, a nozzle that turns down.
  liftjet: {
    body: [
      { x: -0.4, lo: -0.055, hi: 0.05, half: 0.056 }, { x: -0.25, lo: -0.075, hi: 0.07, half: 0.1, p: 3 }, { x: 0.02, lo: -0.085, hi: 0.095, half: 0.125, p: 3 }, { x: 0.16, lo: -0.085, hi: 0.1, half: 0.118, p: 2.8 },
      { x: 0.38, lo: -0.055, hi: 0.045, half: 0.06 }, { x: 0.54, lo: -0.03, hi: 0.022, half: 0.034 }, { x: 0.64, lo: -0.008, hi: 0.002, half: 0.006 }
    ],
    bodyColour: 'paint',
    glass: [{ x: 0.2, lo: 0.04, hi: 0.09, half: 0.03 }, { x: 0.27, lo: 0.03, hi: 0.116, half: 0.043 }, { x: 0.36, lo: 0.02, hi: 0.096, half: 0.038 }, { x: 0.47, lo: 0.01, hi: 0.035, half: 0.018 }],
    surfaces: [
      { at: [0.12, 0.02, 0.1], to: [-0.29, 0, 0.4], root: 0.45, tip: 0.13, thick: 0.055, colour: 'paint', flap: { from: 0.35, to: 0.92, share: 0.24, by: 'roll' } },
      { at: [-0.31, 0.005, 0.08], to: [-0.17, 0, 0.23], root: 0.25, tip: 0.1, thick: 0.05, colour: 'grey', all: 'pitch' },
      { at: [-0.18, 0.04, 0.09], to: [-0.13, 0.18, 0.08], root: 0.23, tip: 0.1, thick: 0.05, colour: 'grey', flap: { from: 0.08, to: 0.85, share: 0.3, by: 'yaw' } }
    ],
    pods: [{ at: [-0.4, -0.004, 0], ribs: [{ x: -0.13, lo: -0.036, hi: 0.036, half: 0.036 }, { x: -0.05, lo: -0.05, hi: 0.05, half: 0.05 }, { x: 0.03, lo: -0.05, hi: 0.05, half: 0.05 }], colour: 'dark', single: true, tilts: true }, { at: [0.19, -0.012, 0.112], ribs: [{ x: -0.05, lo: -0.045, hi: 0.04, half: 0.036, p: 4 }, { x: 0.05, lo: -0.036, hi: 0.03, half: 0.028, p: 4 }], colour: 'dark' }],
    props: [], fan: [0.12, 0.098, 0.062], wheels: [[0.35, 0], [-0.1, 0.16]]
  },
  // A box of a body below a straight wing, a large rotor at each tip, twin fins.
  tiltrotor: {
    body: [
      { x: -0.56, lo: 0.03, hi: 0.075, half: 0.03, p: 3 }, { x: -0.3, lo: -0.05, hi: 0.08, half: 0.075, p: 4 }, { x: -0.1, lo: -0.09, hi: 0.08, half: 0.085, p: 5 }, { x: 0.32, lo: -0.09, hi: 0.08, half: 0.085, p: 5 },
      { x: 0.48, lo: -0.08, hi: 0.03, half: 0.065, p: 3 }, { x: 0.57, lo: -0.05, hi: -0.02, half: 0.025 }
    ],
    bodyColour: 'paint',
    belly: [{ x: -0.1, lo: -0.094, hi: -0.05, half: 0.087, p: 5 }, { x: 0.32, lo: -0.094, hi: -0.05, half: 0.087, p: 5 }, { x: 0.48, lo: -0.084, hi: -0.045, half: 0.067, p: 3 }],
    glass: [{ x: 0.36, lo: 0.0, hi: 0.074, half: 0.08, p: 3 }, { x: 0.44, lo: -0.01, hi: 0.055, half: 0.074, p: 3 }, { x: 0.515, lo: -0.02, hi: 0.012, half: 0.05 }],
    surfaces: [
      { at: [0.13, 0.095, 0], to: [-0.02, 0.02, 0.6], root: 0.24, tip: 0.2, thick: 0.13, colour: 'light', flap: { from: 0.25, to: 0.88, share: 0.26, by: 'roll' } },
      { at: [-0.42, 0.075, 0], to: [-0.02, 0, 0.27], root: 0.15, tip: 0.14, thick: 0.1, colour: 'light', flap: { from: 0.05, to: 0.96, share: 0.35, by: 'pitch' } },
      { at: [-0.39, 0.0, 0.27], to: [-0.05, 0.19, 0], root: 0.17, tip: 0.11, thick: 0.08, colour: 'paint', flap: { from: 0.1, to: 0.92, share: 0.32, by: 'yaw' } }
    ],
    pods: [{ at: [0.03, 0.115, 0.63], ribs: spindle(0.055, 0.3), colour: 'paint', tilts: true }],
    props: [{ at: [0.2, 0.115, 0.63], r: 0.32, blades: 3, tilts: 0.17 }],
    windows: [[-0.05, 0.28, 0.02, 0.0855]], wheels: [[0.42, 0], [-0.08, 0.12]]
  },
  // A stout body on four fins, two propellers one behind the other.
  tailsitter: {
    body: [
      { x: -0.48, lo: -0.02, hi: 0.02, half: 0.02 }, { x: -0.3, lo: -0.055, hi: 0.055, half: 0.052 }, { x: 0, lo: -0.085, hi: 0.08, half: 0.075 }, { x: 0.2, lo: -0.085, hi: 0.08, half: 0.076 },
      { x: 0.36, lo: -0.06, hi: 0.058, half: 0.058 }, { x: 0.43, lo: -0.04, hi: 0.04, half: 0.04 }
    ],
    bodyColour: 'light',
    belly: [{ x: -0.29, lo: -0.058, hi: -0.02, half: 0.053 }, { x: 0, lo: -0.089, hi: -0.03, half: 0.077 }, { x: 0.2, lo: -0.089, hi: -0.03, half: 0.078 }, { x: 0.36, lo: -0.064, hi: -0.02, half: 0.059 }],
    glass: [{ x: 0.02, lo: 0.05, hi: 0.085, half: 0.024 }, { x: 0.1, lo: 0.04, hi: 0.125, half: 0.04 }, { x: 0.19, lo: 0.03, hi: 0.115, half: 0.038 }, { x: 0.28, lo: 0.03, hi: 0.072, half: 0.025 }],
    surfaces: [
      { at: [0.17, 0, 0.05], to: [-0.13, 0, 0.42], root: 0.3, tip: 0.15, thick: 0.09, colour: 'paint', flap: { from: 0.45, to: 0.94, share: 0.25, by: 'roll' } },
      { at: [-0.22, 0.02, 0.02], to: [-0.14, 0.21, 0.21], root: 0.25, tip: 0.13, thick: 0.08, colour: 'paint', flap: { from: 0.2, to: 0.9, share: 0.3, by: 'yaw' } },
      { at: [-0.22, -0.02, 0.02], to: [-0.14, -0.13, 0.21], root: 0.25, tip: 0.13, thick: 0.08, colour: 'paint', flap: { from: 0.2, to: 0.9, share: 0.3, by: 'pitch' } }
    ],
    pods: [{ at: [0, 0, 0.47], ribs: spindle(0.024, 0.26), colour: 'grey' }],
    props: [{ at: [0.44, 0, 0], r: 0.22, blades: 3, single: true }, { at: [0.485, 0, 0], r: 0.22, blades: 3, single: true }],
    wheels: []
  },
  // A small pod with a pusher propeller below a large rotor that turns in the wind, tail on a low boom.
  gyro: {
    body: [
      { x: -0.14, lo: -0.07, hi: 0.06, half: 0.05 }, { x: 0.02, lo: -0.12, hi: 0.05, half: 0.085, p: 2.6 }, { x: 0.22, lo: -0.13, hi: -0.01, half: 0.085, p: 2.6 }, { x: 0.36, lo: -0.1, hi: -0.03, half: 0.05 }, { x: 0.43, lo: -0.065, hi: -0.05, half: 0.012 }
    ],
    bodyColour: 'paint',
    glass: [{ x: 0.1, lo: -0.02, hi: 0.02, half: 0.05 }, { x: 0.18, lo: -0.03, hi: 0.1, half: 0.066 }, { x: 0.24, lo: -0.03, hi: 0.06, half: 0.064 }, { x: 0.34, lo: -0.04, hi: -0.02, half: 0.03 }],
    surfaces: [
      { at: [-0.29, -0.045, 0.01], to: [-0.02, 0, 0.19], root: 0.15, tip: 0.13, thick: 0.09, colour: 'light', flap: { from: 0.06, to: 0.94, share: 0.35, by: 'pitch' } },
      { at: [-0.27, -0.045, 0.19], to: [-0.03, 0.18, 0.01], root: 0.17, tip: 0.12, thick: 0.08, colour: 'paint', flap: { from: 0.1, to: 0.92, share: 0.35, by: 'yaw' } }
    ],
    pods: [{ at: [-0.14, -0.072, 0], ribs: [{ x: -0.28, lo: -0.01, hi: 0.01, half: 0.01 }, { x: 0.1, lo: -0.018, hi: 0.018, half: 0.018 }], colour: 'grey', single: true }],
    props: [{ at: [-0.18, 0.035, 0], r: 0.15, blades: 3, push: true, single: true }],
    rotors: [{ at: [-0.02, 0.27, 0], r: 0.54, blades: 2, mast: 0.24, single: true }],
    struts: [[[0.02, -0.09, 0.07], [-0.03, -0.15, 0.19]]], wheels: [[0.33, 0], [-0.03, 0.18]]
  },
  // A bubble of glass on skids, a slender tail with a small rotor beside it.
  heli: {
    body: [{ x: -0.2, lo: -0.03, hi: 0.07, half: 0.045 }, { x: -0.06, lo: -0.1, hi: 0.1, half: 0.095, p: 2.6 }, { x: 0.14, lo: -0.12, hi: 0.09, half: 0.1, p: 2.5 }, { x: 0.28, lo: -0.11, hi: 0.03, half: 0.088 }, { x: 0.37, lo: -0.07, hi: -0.02, half: 0.045 }],
    bodyColour: 'paint',
    glass: [{ x: 0.06, lo: -0.03, hi: 0.088, half: 0.1 }, { x: 0.18, lo: -0.07, hi: 0.089, half: 0.106 }, { x: 0.29, lo: -0.085, hi: 0.043, half: 0.092 }, { x: 0.376, lo: -0.06, hi: -0.01, half: 0.045 }],
    surfaces: [
      { at: [-0.3, 0.05, 0.015], to: [-0.01, 0, 0.13], root: 0.08, tip: 0.07, thick: 0.1, colour: 'light' },
      { at: [-0.4, 0.0, 0], to: [-0.1, 0.17, 0], root: 0.1, tip: 0.08, thick: 0.1, colour: 'paint', single: true }
    ],
    pods: [{ at: [-0.3, 0.048, 0], ribs: [{ x: -0.2, lo: -0.014, hi: 0.014, half: 0.014 }, { x: 0.14, lo: -0.034, hi: 0.03, half: 0.032 }], colour: 'paint', single: true }, { at: [-0.06, 0.1, 0], ribs: [{ x: -0.12, lo: -0.02, hi: 0.015, half: 0.03 }, { x: 0.02, lo: -0.02, hi: 0.04, half: 0.045 }, { x: 0.13, lo: -0.02, hi: 0.01, half: 0.03 }], colour: 'grey', single: true }],
    props: [], rotors: [{ at: [0.06, 0.215, 0], r: 0.5, blades: 2, mast: 0.1, single: true }, { at: [-0.47, 0.07, -0.032], r: 0.085, blades: 2, tail: true, single: true }],
    struts: skids(0.34, -0.2, 0.14), wheels: []
  },
  // Two rotors on one mast, a stout body, twin fins far apart.
  coax: {
    body: [{ x: -0.42, lo: -0.02, hi: 0.05, half: 0.04, p: 3 }, { x: -0.2, lo: -0.1, hi: 0.09, half: 0.095, p: 3.4 }, { x: 0.08, lo: -0.125, hi: 0.1, half: 0.11, p: 3.4 }, { x: 0.28, lo: -0.12, hi: 0.06, half: 0.1, p: 3 }, { x: 0.42, lo: -0.08, hi: -0.01, half: 0.06 }, { x: 0.47, lo: -0.055, hi: -0.035, half: 0.02 }],
    bodyColour: 'paint',
    belly: [{ x: -0.2, lo: -0.104, hi: -0.05, half: 0.097, p: 3.4 }, { x: 0.08, lo: -0.129, hi: -0.06, half: 0.112, p: 3.4 }, { x: 0.28, lo: -0.124, hi: -0.06, half: 0.102, p: 3 }, { x: 0.42, lo: -0.083, hi: -0.05, half: 0.061 }],
    glass: [{ x: 0.2, lo: -0.01, hi: 0.085, half: 0.102, p: 3 }, { x: 0.31, lo: -0.035, hi: 0.057, half: 0.103, p: 2.8 }, { x: 0.425, lo: -0.04, hi: 0.0, half: 0.06 }],
    surfaces: [
      { at: [-0.34, 0.03, 0.03], to: [-0.02, 0, 0.19], root: 0.13, tip: 0.12, thick: 0.1, colour: 'light', flap: { from: 0.05, to: 0.95, share: 0.3, by: 'pitch' } },
      { at: [-0.31, -0.06, 0.22], to: [-0.06, 0.2, 0], root: 0.18, tip: 0.13, thick: 0.08, colour: 'paint', flap: { from: 0.1, to: 0.9, share: 0.35, by: 'yaw' } }
    ],
    pods: [{ at: [0.02, 0.115, 0.055], ribs: spindle(0.042, 0.3), colour: 'grey' }],
    props: [], rotors: [{ at: [0.02, 0.2, 0], r: 0.55, blades: 3, mast: 0.1, single: true }, { at: [0.02, 0.3, 0], r: 0.55, blades: 3, mast: 0.1, single: true, back: true }],
    windows: [[-0.1, 0.12, 0.02, 0.111]], wheels: [[0.3, 0.08], [-0.14, 0.13]]
  },
  // A long box with a rotor at each end, the rear one on a tower.
  tandem: {
    body: [{ x: -0.72, lo: 0.0, hi: 0.08, half: 0.06, p: 5 }, { x: -0.5, lo: -0.1, hi: 0.1, half: 0.11, p: 6 }, { x: 0.4, lo: -0.13, hi: 0.1, half: 0.11, p: 6 }, { x: 0.6, lo: -0.12, hi: 0.06, half: 0.095, p: 3.4 }, { x: 0.7, lo: -0.1, hi: 0.0, half: 0.068, p: 2.8 }, { x: 0.75, lo: -0.07, hi: -0.035, half: 0.03 }],
    bodyColour: 'paint',
    glass: [{ x: 0.53, lo: 0.0, hi: 0.088, half: 0.1, p: 4 }, { x: 0.62, lo: -0.03, hi: 0.061, half: 0.099, p: 3.2 }, { x: 0.71, lo: -0.05, hi: 0.0, half: 0.06 }],
    surfaces: [],
    pods: [
      { at: [-0.5, 0.16, 0], ribs: [{ x: -0.2, lo: -0.1, hi: 0.08, half: 0.03, p: 3 }, { x: 0.02, lo: -0.1, hi: 0.1, half: 0.055, p: 3 }, { x: 0.16, lo: -0.1, hi: -0.02, half: 0.045, p: 3 }], colour: 'paint', single: true },
      { at: [0.5, 0.11, 0], ribs: [{ x: -0.14, lo: -0.04, hi: 0.0, half: 0.05, p: 3 }, { x: 0.0, lo: -0.04, hi: 0.05, half: 0.055, p: 3 }, { x: 0.12, lo: -0.05, hi: 0.0, half: 0.04, p: 3 }], colour: 'paint', single: true },
      { at: [-0.44, 0.12, 0.1], ribs: nacelle(0.04, 0.2), colour: 'grey' }, { at: [0, -0.1, 0.125], ribs: [{ x: -0.46, lo: -0.02, hi: 0.02, half: 0.01 }, { x: -0.36, lo: -0.035, hi: 0.035, half: 0.03, p: 4 }, { x: 0.34, lo: -0.035, hi: 0.035, half: 0.03, p: 4 }, { x: 0.44, lo: -0.02, hi: 0.02, half: 0.01 }], colour: 'light' }
    ],
    props: [], rotors: [{ at: [0.5, 0.2, 0], r: 0.52, blades: 3, mast: 0.06, single: true }, { at: [-0.5, 0.3, 0], r: 0.52, blades: 3, mast: 0.06, single: true, back: true }],
    windows: [[-0.36, 0.44, 0.03, 0.1115]], wheels: [[0.3, 0.13], [-0.34, 0.13]]
  },
  // A narrow body, two masts side by side that lean apart so that the blades mesh, three fins.
  synchro: {
    body: [{ x: -0.22, lo: -0.02, hi: 0.08, half: 0.045, p: 3 }, { x: -0.04, lo: -0.12, hi: 0.13, half: 0.065, p: 3.4 }, { x: 0.16, lo: -0.13, hi: 0.12, half: 0.062, p: 3 }, { x: 0.32, lo: -0.12, hi: 0.03, half: 0.055, p: 2.6 }, { x: 0.47, lo: -0.08, hi: -0.03, half: 0.02 }],
    bodyColour: 'paint',
    glass: [{ x: 0.16, lo: -0.02, hi: 0.118, half: 0.064, p: 2.8 }, { x: 0.27, lo: -0.05, hi: 0.075, half: 0.068 }, { x: 0.37, lo: -0.07, hi: 0.015, half: 0.051 }, { x: 0.42, lo: -0.065, hi: -0.02, half: 0.03 }],
    surfaces: [
      { at: [-0.4, 0.04, 0.01], to: [-0.01, 0, 0.2], root: 0.12, tip: 0.1, thick: 0.1, colour: 'light', flap: { from: 0.06, to: 0.94, share: 0.35, by: 'pitch' } },
      { at: [-0.38, 0.04, 0.2], to: [-0.03, 0.13, 0], root: 0.14, tip: 0.11, thick: 0.09, colour: 'paint' },
      { at: [-0.37, 0.05, 0], to: [-0.07, 0.17, 0], root: 0.17, tip: 0.12, thick: 0.09, colour: 'paint', single: true, flap: { from: 0.15, to: 0.92, share: 0.35, by: 'yaw' } }
    ],
    pods: [{ at: [-0.34, 0.04, 0], ribs: [{ x: -0.16, lo: -0.018, hi: 0.018, half: 0.018 }, { x: 0.16, lo: -0.045, hi: 0.04, half: 0.042 }], colour: 'paint', single: true }],
    props: [], rotors: [{ at: [0.04, 0.27, 0.075], r: 0.52, blades: 2, mast: 0.14, lean: 0.21, back: true }],
    struts: [[[0.0, -0.1, 0.05], [-0.06, -0.15, 0.17]]], wheels: [[0.36, 0], [-0.06, 0.17]]
  },
  // A hull like a boat with floats at its sides, the tail bent up, five blades.
  seacopter: {
    body: [{ x: -0.36, lo: -0.02, hi: 0.07, half: 0.045 }, { x: -0.18, lo: -0.13, hi: 0.1, half: 0.105, p: 3.6 }, { x: 0.22, lo: -0.155, hi: 0.1, half: 0.11, p: 3.6 }, { x: 0.46, lo: -0.14, hi: 0.06, half: 0.1, p: 3 }, { x: 0.59, lo: -0.115, hi: 0.0, half: 0.078, p: 2.6 }, { x: 0.655, lo: -0.095, hi: -0.025, half: 0.05 }, { x: 0.68, lo: -0.07, hi: -0.05, half: 0.018 }],
    bodyColour: 'paint',
    belly: [{ x: -0.18, lo: -0.134, hi: -0.07, half: 0.107, p: 3.6 }, { x: 0.22, lo: -0.16, hi: -0.08, half: 0.112, p: 3.6 }, { x: 0.46, lo: -0.144, hi: -0.07, half: 0.102, p: 3 }, { x: 0.59, lo: -0.119, hi: -0.06, half: 0.08, p: 2.6 }],
    glass: [{ x: 0.38, lo: 0.0, hi: 0.088, half: 0.103, p: 3 }, { x: 0.49, lo: -0.02, hi: 0.057, half: 0.102, p: 2.8 }, { x: 0.585, lo: -0.035, hi: 0.01, half: 0.077 }],
    surfaces: [
      { at: [-0.5, 0.035, 0], to: [-0.1, 0.2, 0], root: 0.16, tip: 0.1, thick: 0.1, colour: 'dark', single: true },
      { at: [-0.58, 0.2, 0.0], to: [-0.03, 0, -0.17], root: 0.1, tip: 0.08, thick: 0.1, colour: 'dark', single: true }
    ],
    pods: [
      { at: [-0.46, 0.035, 0], ribs: [{ x: -0.2, lo: -0.018, hi: 0.022, half: 0.018 }, { x: 0.14, lo: -0.045, hi: 0.036, half: 0.04 }], colour: 'paint', single: true }, { at: [0.16, 0.12, 0.045], ribs: spindle(0.04, 0.34), colour: 'grey' },
      { at: [0.1, -0.13, 0.19], ribs: [{ x: -0.15, lo: -0.015, hi: 0.03, half: 0.012 }, { x: -0.03, lo: -0.05, hi: 0.035, half: 0.036 }, { x: 0.08, lo: -0.05, hi: 0.035, half: 0.036 }, { x: 0.16, lo: -0.01, hi: 0.02, half: 0.012 }], colour: 'dark' }
    ],
    props: [], rotors: [{ at: [0.14, 0.27, 0], r: 0.65, blades: 5, mast: 0.12, single: true }, { at: [-0.63, 0.2, 0.035], r: 0.12, blades: 5, tail: true, single: true }],
    struts: [[[0.1, -0.05, 0.1], [0.1, -0.1, 0.19]]], windows: [[-0.06, 0.32, 0.03, 0.1115]], wheels: [[0.1, 0.19]]
  },
  // A working helicopter with a broad tank below its belly and a hose that hangs from it.
  firecopter: {
    body: [{ x: -0.3, lo: -0.03, hi: 0.075, half: 0.05 }, { x: -0.1, lo: -0.1, hi: 0.1, half: 0.1, p: 3 }, { x: 0.2, lo: -0.11, hi: 0.1, half: 0.105, p: 3 }, { x: 0.38, lo: -0.11, hi: 0.03, half: 0.09, p: 2.6 }, { x: 0.5, lo: -0.085, hi: -0.01, half: 0.056 }, { x: 0.54, lo: -0.06, hi: -0.035, half: 0.024 }],
    bodyColour: 'paint',
    glass: [{ x: 0.24, lo: -0.01, hi: 0.094, half: 0.104, p: 2.8 }, { x: 0.36, lo: -0.05, hi: 0.05, half: 0.1, p: 2.5 }, { x: 0.47, lo: -0.06, hi: -0.005, half: 0.062 }],
    surfaces: [
      { at: [-0.42, 0.055, 0.015], to: [-0.01, 0, 0.17], root: 0.09, tip: 0.07, thick: 0.1, colour: 'light' },
      { at: [-0.52, 0.02, 0], to: [-0.1, 0.19, 0], root: 0.13, tip: 0.1, thick: 0.1, colour: 'light', single: true }
    ],
    pods: [
      { at: [-0.42, 0.052, 0], ribs: [{ x: -0.2, lo: -0.018, hi: 0.018, half: 0.018 }, { x: 0.16, lo: -0.045, hi: 0.035, half: 0.042 }], colour: 'paint', single: true }, { at: [0.02, 0.115, 0.04], ribs: spindle(0.042, 0.32), colour: 'grey' },
      { at: [0.08, -0.125, 0], ribs: [{ x: -0.16, lo: -0.02, hi: 0.03, half: 0.08, p: 6 }, { x: -0.13, lo: -0.04, hi: 0.03, half: 0.105, p: 6 }, { x: 0.13, lo: -0.04, hi: 0.03, half: 0.105, p: 6 }, { x: 0.16, lo: -0.02, hi: 0.03, half: 0.08, p: 6 }], colour: 'light', single: true }
    ],
    props: [], rotors: [{ at: [0.08, 0.235, 0], r: 0.6, blades: 4, mast: 0.1, single: true }, { at: [-0.6, 0.14, -0.035], r: 0.105, blades: 4, tail: true, single: true }],
    struts: skids(0.42, -0.24, 0.17), wheels: []
  },
  // A cabin at the front of a bare beam, engines on top, long legs with room for a module between them.
  crane: {
    body: [{ x: 0.34, lo: -0.1, hi: 0.08, half: 0.075, p: 4 }, { x: 0.46, lo: -0.12, hi: 0.085, half: 0.09, p: 3.6 }, { x: 0.58, lo: -0.11, hi: 0.03, half: 0.082, p: 2.8 }, { x: 0.66, lo: -0.085, hi: -0.01, half: 0.055 }, { x: 0.7, lo: -0.06, hi: -0.035, half: 0.022 }],
    bodyColour: 'paint',
    glass: [{ x: 0.47, lo: -0.05, hi: 0.08, half: 0.091, p: 3 }, { x: 0.57, lo: -0.07, hi: 0.047, half: 0.091, p: 2.6 }, { x: 0.655, lo: -0.06, hi: 0.0, half: 0.055 }],
    surfaces: [
      { at: [-0.58, 0.07, 0], to: [-0.1, 0.19, 0], root: 0.15, tip: 0.1, thick: 0.1, colour: 'paint', single: true },
      { at: [-0.67, 0.25, 0], to: [-0.02, 0, 0.18], root: 0.09, tip: 0.07, thick: 0.1, colour: 'light', single: true }
    ],
    pods: [
      { at: [-0.1, 0.075, 0], ribs: [{ x: -0.63, lo: -0.016, hi: 0.018, half: 0.016 }, { x: -0.2, lo: -0.035, hi: 0.03, half: 0.035, p: 4 }, { x: 0.4, lo: -0.045, hi: 0.03, half: 0.05, p: 4 }, { x: 0.52, lo: -0.03, hi: 0.01, half: 0.04, p: 4 }], colour: 'paint', single: true }, { at: [0.16, 0.135, 0.055], ribs: nacelle(0.045, 0.26), colour: 'grey' }
    ],
    props: [], rotors: [{ at: [0.12, 0.28, 0], r: 0.72, blades: 6, mast: 0.18, single: true }, { at: [-0.72, 0.2, 0.035], r: 0.14, blades: 4, tail: true, single: true }],
    struts: [[[-0.02, 0.07, 0.04], [-0.04, -0.06, 0.28]], [[-0.04, -0.06, 0.28], [-0.04, -0.15, 0.28]], [[0.14, -0.01, 0.07], [0.14, 0.05, 0.03]], [[-0.02, -0.01, 0.07], [-0.02, 0.05, 0.03]]], wheels: [[0.5, 0], [-0.04, 0.28]]
  },
  // Four rotors on slim arms, an eye below the nose, high legs.
  camdrone: {
    body: [{ x: -0.12, lo: -0.02, hi: 0.02, half: 0.03 }, { x: -0.06, lo: -0.035, hi: 0.035, half: 0.055, p: 3 }, { x: 0.06, lo: -0.035, hi: 0.035, half: 0.055, p: 3 }, { x: 0.13, lo: -0.015, hi: 0.015, half: 0.03 }],
    bodyColour: 'paint',
    glass: [{ x: 0.07, lo: -0.07, hi: -0.02, half: 0.018 }, { x: 0.1, lo: -0.08, hi: -0.02, half: 0.03 }, { x: 0.135, lo: -0.072, hi: -0.028, half: 0.022 }],
    surfaces: [],
    pods: [...[0.195, -0.195].map((x): Pod => ({ at: [x, 0.025, 0.195], ribs: [{ x: -0.022, lo: -0.02, hi: 0.018, half: 0.014 }, { x: 0, lo: -0.024, hi: 0.02, half: 0.022 }, { x: 0.022, lo: -0.02, hi: 0.018, half: 0.014 }], colour: 'dark' })), { at: [-0.01, 0.036, 0], ribs: [{ x: -0.05, lo: -0.01, hi: 0.01, half: 0.03, p: 4 }, { x: 0.05, lo: -0.01, hi: 0.01, half: 0.03, p: 4 }], colour: 'grey', single: true }],
    props: [], rotors: [{ at: [0.195, 0.055, 0.195], r: 0.115, blades: 2 }, { at: [-0.195, 0.055, 0.195], r: 0.115, blades: 2, back: true }],
    struts: [[[0.04, 0.005, 0.04], [0.195, 0.02, 0.195]], [[-0.04, 0.005, 0.04], [-0.195, 0.02, 0.195]], [[0.07, -0.02, 0.04], [0.09, -0.11, 0.09]], [[-0.07, -0.02, 0.04], [-0.09, -0.11, 0.09]], [[0.12, -0.113, 0.09], [-0.12, -0.113, 0.09]]], wheels: []
  },
  // Flat plates, short thick arms, three-bladed rotors, a battery on top and an eye that looks up.
  racedrone: {
    body: [{ x: -0.13, lo: -0.018, hi: 0.018, half: 0.03, p: 6 }, { x: -0.1, lo: -0.022, hi: 0.03, half: 0.036, p: 6 }, { x: 0.1, lo: -0.022, hi: 0.03, half: 0.036, p: 6 }, { x: 0.14, lo: -0.018, hi: 0.018, half: 0.026, p: 6 }],
    bodyColour: 'dark',
    belly: [{ x: -0.1, lo: -0.026, hi: -0.012, half: 0.038, p: 6 }, { x: 0.1, lo: -0.026, hi: -0.012, half: 0.038, p: 6 }],
    glass: [{ x: 0.11, lo: 0.0, hi: 0.036, half: 0.016 }, { x: 0.135, lo: 0.002, hi: 0.044, half: 0.02 }, { x: 0.155, lo: 0.014, hi: 0.04, half: 0.013 }],
    surfaces: [],
    pods: [{ at: [-0.02, 0.046, 0], ribs: [{ x: -0.075, lo: -0.018, hi: 0.018, half: 0.026, p: 8 }, { x: 0.075, lo: -0.018, hi: 0.018, half: 0.026, p: 8 }], colour: 'paint', single: true }, ...[0.155, -0.155].flatMap((x): Pod[] => [{ at: [x, 0.008, 0.155], ribs: [{ x: -0.02, lo: -0.02, hi: 0.016, half: 0.014 }, { x: 0, lo: -0.022, hi: 0.018, half: 0.021 }, { x: 0.02, lo: -0.02, hi: 0.016, half: 0.014 }], colour: 'paint' }])],
    props: [], rotors: [{ at: [0.155, 0.034, 0.155], r: 0.105, blades: 3 }, { at: [-0.155, 0.034, 0.155], r: 0.105, blades: 3, back: true }],
    struts: [[[0.05, 0, 0.03], [0.155, 0.004, 0.155]], [[-0.05, 0, 0.03], [-0.155, 0.004, 0.155]], [[0.155, 0, 0.155], [0.155, -0.06, 0.155]], [[-0.155, 0, 0.155], [-0.155, -0.06, 0.155]], [[-0.1, 0.03, 0.01], [-0.16, 0.09, 0.03]]], wheels: []
  }
};

export const isFrame = (id: PlaneId): id is FrameId => id in AIRFRAMES;
