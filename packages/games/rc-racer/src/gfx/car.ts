/**
 * The toy cars, built from cross-sections, bars and turned shapes: a buggy with roll cage and driver, a flat racing coupé, a
 * pick-up with big tyres. Fitted parts show (tyres, weight). Faces +x (heading 0), wheels on the ground at y = 0.
 */
import { BoxGeometry, Group, type Material } from 'three';
import type { CarSpec } from '../cars';
import { STANDARD_MODS, type Mods } from '../garage';
import { ball, bar, Batch, drum, hull, softBox, turned } from '@wp/scene3d/batch';
import type { Look } from '@wp/scene3d/textures';

export interface CarModel {
  readonly root: Group;
  /** Everything on springs: leans in bends, dives when braking. */
  readonly body: Group;
  /** Front left, front right, rear left, rear right: `hub` steers, `spin` rolls. */
  readonly wheels: readonly { readonly hub: Group; readonly spin: Group; readonly front: boolean }[];
  readonly wheelRadius: number;
}

const DARK = 0x24262b;
const WHITE = 0xf4f3ee;
const STEEL = 0xaab2ba;

const TYRE: Readonly<Record<Mods['tyres'], { readonly r: number; readonly w: number; readonly rim: number; readonly rimColour: number; readonly blocks: number }>> = {
  standard: { r: 1, w: 1, rim: 0.6, rimColour: 0xe9e7e0, blocks: 14 },
  road: { r: 0.97, w: 1.12, rim: 0.74, rimColour: 0xd4dbe2, blocks: 0 },
  offroad: { r: 1.14, w: 1.3, rim: 0.52, rimColour: 0xe2b93b, blocks: 11 }
};

/** One wheel, its axle along z. */
function wheel(r: number, w: number, mods: Mods, make: (look: Look) => Material): Group {
  const t = TYRE[mods.tyres];
  const b = new Batch();
  const R = r * t.r;
  const W = w * t.w;
  const rim = R * t.rim;
  const face = Math.PI / 2;
  const round = R * 0.2;
  b.add(turned([[rim, -W / 2], [R - round, -W / 2], [R, -W / 2 + round], [R, W / 2 - round], [R - round, W / 2], [rim, W / 2]], 26), 'rubber', DARK, { turn: [face, 0, 0] });
  for (let i = 0; i < t.blocks; i++) {
    const a = (i / t.blocks) * Math.PI * 2;
    const tall = mods.tyres === 'offroad' ? 0.14 : 0.06;
    for (const side of [-1, 1]) {
      const aa = a + (side > 0 ? Math.PI / t.blocks : 0);
      b.add(new BoxGeometry(R * tall, R * 0.3, W * 0.42), 'rubber', 0x1b1c20, { at: [Math.cos(aa) * R, Math.sin(aa) * R, side * W * 0.24], turn: [0, 0, aa] });
    }
  }
  // Rim: dish, five spokes and a hub nut, on both sides.
  b.add(turned([[rim * 0.86, -W * 0.42], [rim * 1.02, -W * 0.5], [rim * 1.02, W * 0.5], [rim * 0.86, W * 0.42], [rim * 0.86, -W * 0.42]], 22), 'gloss', t.rimColour, { turn: [face, 0, 0] });
  b.add(drum(rim * 0.9, W * 0.3, 18), 'rubber', 0x33363c, { turn: [face, 0, 0] });
  for (let i = 0; i < 5; i++) b.add(new BoxGeometry(rim * 0.9, rim * 0.2, W * 0.78), 'gloss', t.rimColour, { at: [Math.cos((i * 2 * Math.PI) / 5) * rim * 0.45, Math.sin((i * 2 * Math.PI) / 5) * rim * 0.45, 0], turn: [0, 0, (i * 2 * Math.PI) / 5] });
  b.add(drum(rim * 0.24, W * 0.96, 10), 'gloss', 0xc43a31, { turn: [face, 0, 0] });
  return b.meshes(make);
}

/** Start number as seven-segment strokes on a white disc, readable from above and behind. */
function number(b: Batch, n: number, x: number, y: number, z: number, s: number): void {
  b.add(drum(s, 0.004, 20, 0.001), 'gloss', WHITE, { at: [x, y, z] });
  const on = [[], [1, 2], [0, 1, 6, 4, 3], [0, 1, 6, 2, 3], [5, 6, 1, 2]][n] ?? [];
  // Segments: top, right up, right down, bottom, left down, left up, middle; the digit's top points forward.
  const seg: readonly (readonly [number, number, boolean])[] = [[0.62, 0, true], [0.31, 0.33, false], [-0.31, 0.33, false], [-0.62, 0, true], [-0.31, -0.33, false], [0.31, -0.33, false], [0, 0, true]];
  for (const k of on) {
    const [u, v, across] = seg[k] as readonly [number, number, boolean];
    b.add(softBox(across ? s * 0.16 : s * 0.68, 0.003, across ? s * 0.72 : s * 0.16, 0.001), 'rubber', DARK, { at: [x + u * s, y + 0.003, z + v * s] });
  }
}

function buggy(b: Batch, L: number, W: number, r: number, paint: number, light: boolean, n: number): void {
  const y = r;
  const low = light ? 0.012 : 0;
  // Tub and nose.
  b.add(hull([{ x: -L * 0.42, lo: y - 0.012 + low, hi: y + 0.03, half: W * 0.2 }, { x: -L * 0.2, lo: y - 0.02 + low, hi: y + 0.036, half: W * 0.25, p: 4 }, { x: L * 0.12, lo: y - 0.02 + low, hi: y + 0.034, half: W * 0.24, p: 4 }, { x: L * 0.3, lo: y - 0.014 + low, hi: y + 0.026, half: W * 0.16 }, { x: L * 0.46, lo: y - 0.006 + low, hi: y + 0.008, half: W * 0.09 }]), 'gloss', paint);
  for (const s of [-1, 1]) {
    b.add(hull([{ x: -L * 0.2, lo: y - 0.012, hi: y + 0.018, half: 0.014 }, { x: 0, lo: y - 0.014, hi: y + 0.022, half: 0.018, p: 4 }, { x: L * 0.14, lo: y - 0.01, hi: y + 0.012, half: 0.012 }], 14), 'gloss', paint, { at: [0, 0, s * W * 0.29] });
    // Roll cage.
    const z = s * W * 0.22;
    const top = s * W * 0.17;
    b.add(bar([L * 0.13, y + 0.03, z], [0.012, y + 0.115, top], 0.0055), 'gloss', DARK);
    b.add(bar([0.012, y + 0.115, top], [-L * 0.2, y + 0.115, top], 0.0055), 'gloss', DARK);
    b.add(bar([-L * 0.2, y + 0.115, top], [-L * 0.4, y + 0.03, z * 0.8], 0.0055), 'gloss', DARK);
    b.add(bar([-L * 0.2, y + 0.115, top], [-L * 0.14, y + 0.03, z], 0.0055), 'gloss', DARK);
    // Suspension: arms and yellow springs.
    for (const x of [L * 0.32, -L * 0.32]) {
      b.add(bar([x, y - 0.004, s * W * 0.14], [x, y, s * W * 0.4], 0.006), 'rubber', DARK);
      b.add(bar([x - 0.004, y + 0.035, s * W * 0.17], [x, y + 0.004, s * W * 0.33], 0.009, 10), 'gloss', 0xe2b93b);
      b.add(bar([x - 0.005, y + 0.045, s * W * 0.15], [x, y, s * W * 0.35], 0.0045), 'gloss', STEEL);
    }
    b.add(ball(0.012, 12, 8), 'glow', 0xfff3c4, { at: [L * 0.4, y + 0.016, s * W * 0.1], scale: [0.7, 1, 1] });
    b.add(softBox(0.008, 0.012, 0.03, 0.003), 'glow', 0xff4a35, { at: [-L * 0.43, y + 0.016, s * W * 0.11] });
  }
  for (const x of [0.012, -L * 0.2]) b.add(bar([x, y + 0.115, -W * 0.17], [x, y + 0.115, W * 0.17], 0.0055), 'gloss', DARK);
  b.add(softBox(L * 0.2, 0.006, W * 0.34, 0.002), 'gloss', paint, { at: [-L * 0.085, y + 0.12, 0] });
  number(b, n, -L * 0.085, y + 0.124, 0, 0.03);
  // Seat and driver.
  b.add(softBox(0.03, 0.07, W * 0.3, 0.01), 'rubber', DARK, { at: [-L * 0.15, y + 0.055, 0], turn: [0, 0, 0.2] });
  b.add(hull([{ x: -0.022, lo: 0, hi: 0.05, half: 0.026 }, { x: 0.018, lo: 0, hi: 0.044, half: 0.024 }], 12), 'rubber', 0x3f5f8f, { at: [-L * 0.08, y + 0.028, 0] });
  b.add(ball(0.024), 'gloss', WHITE, { at: [-L * 0.07, y + 0.09, 0] });
  b.add(ball(0.0215, 14, 8), 'glass', 0x20262e, { at: [-L * 0.07 + 0.006, y + 0.09, 0], scale: [1, 0.55, 0.95] });
  // Engine, wing, bumper and aerial.
  b.add(softBox(0.055, 0.035, 0.06, 0.006), 'gloss', STEEL, { at: [-L * 0.33, y + 0.045, 0] });
  for (let i = 0; i < 4; i++) b.add(softBox(0.006, 0.02, 0.066, 0.001), 'rubber', DARK, { at: [-L * 0.33 - 0.02 + i * 0.013, y + 0.062, 0] });
  b.add(softBox(0.05, 0.006, W * 0.72, 0.002), 'gloss', paint, { at: [-L * 0.44, y + 0.115, 0], turn: [0, 0, 0.22] });
  for (const s of [-1, 1]) {
    b.add(softBox(0.06, 0.03, 0.005, 0.002), 'gloss', DARK, { at: [-L * 0.44, y + 0.115, s * W * 0.36] });
    b.add(bar([-L * 0.4, y + 0.04, s * 0.03], [-L * 0.44, y + 0.112, s * 0.03], 0.004), 'gloss', DARK);
  }
  b.add(bar([L * 0.47, y - 0.004, -W * 0.2], [L * 0.47, y - 0.004, W * 0.2], 0.008, 10), 'rubber', DARK);
  b.add(bar([-L * 0.22, y + 0.03, W * 0.18], [-L * 0.28, y + 0.26, W * 0.18], 0.0018, 5), 'rubber', DARK);
  b.add(softBox(0.045, 0.026, 0.002, 0.0006), 'gloss', 0xe8622a, { at: [-L * 0.28 - 0.022, y + 0.245, W * 0.18] });
}

function racer(b: Batch, L: number, W: number, r: number, paint: number, light: boolean, n: number): void {
  const y = r * 0.62 + (light ? 0.006 : 0);
  b.add(hull([{ x: -L * 0.49, lo: y + 0.012, hi: y + 0.05, half: W * 0.36, p: 4 }, { x: -L * 0.4, lo: y - 0.006, hi: y + 0.062, half: W * 0.44, p: 4 }, { x: -L * 0.12, lo: y - 0.012, hi: y + 0.056, half: W * 0.41, p: 4.5 }, { x: L * 0.12, lo: y - 0.012, hi: y + 0.048, half: W * 0.4, p: 4.5 }, { x: L * 0.32, lo: y - 0.01, hi: y + 0.04, half: W * 0.43, p: 4 }, { x: L * 0.46, lo: y - 0.006, hi: y + 0.02, half: W * 0.36, p: 3 }, { x: L * 0.5, lo: y - 0.002, hi: y + 0.008, half: W * 0.28 }], 28), 'gloss', paint);
  // Canopy: dark glass under a painted roof.
  b.add(hull([{ x: -L * 0.34, lo: y + 0.03, hi: y + 0.056, half: W * 0.22 }, { x: -L * 0.18, lo: y + 0.03, hi: y + 0.094, half: W * 0.29 }, { x: -L * 0.02, lo: y + 0.03, hi: y + 0.096, half: W * 0.29 }, { x: L * 0.17, lo: y + 0.028, hi: y + 0.046, half: W * 0.24 }], 22), 'glass', 0x1d2630);
  b.add(hull([{ x: -L * 0.21, lo: y + 0.084, hi: y + 0.097, half: W * 0.2 }, { x: -L * 0.1, lo: y + 0.086, hi: y + 0.102, half: W * 0.22 }, { x: 0, lo: y + 0.086, hi: y + 0.099, half: W * 0.2 }], 18), 'gloss', paint);
  number(b, n, -L * 0.105, y + 0.102, 0, 0.026);
  for (const s of [-1, 1]) {
    // Wings over the wheels.
    for (const x of [L * 0.32, -L * 0.32]) b.add(hull([{ x: x - r * 1.5, lo: y + 0.012, hi: y + 0.034, half: 0.014 }, { x: x - r * 0.6, lo: y + 0.03, hi: y + r + 0.024, half: 0.024 }, { x: x + r * 0.6, lo: y + 0.03, hi: y + r + 0.022, half: 0.024 }, { x: x + r * 1.5, lo: y + 0.01, hi: y + 0.028, half: 0.014 }], 16), 'gloss', paint, { at: [0, 0, s * W * 0.42] });
    // Racing stripes, lights, exhausts, mirrors.
    b.add(hull([{ x: L * 0.17, lo: y + 0.04, hi: y + 0.0485, half: 0.007, p: 6 }, { x: L * 0.32, lo: y + 0.03, hi: y + 0.0415, half: 0.007, p: 6 }, { x: L * 0.47, lo: y + 0.01, hi: y + 0.0195, half: 0.006, p: 6 }], 10), 'gloss', WHITE, { at: [0, 0, s * 0.013] });
    b.add(ball(0.014, 14, 8), 'glow', 0xfff3c4, { at: [L * 0.435, y + 0.02, s * W * 0.27], scale: [0.9, 0.6, 1.1] });
    b.add(softBox(0.006, 0.01, 0.045, 0.002), 'glow', 0xff4a35, { at: [-L * 0.492, y + 0.036, s * W * 0.22] });
    b.add(bar([-L * 0.45, y + 0.012, s * 0.02], [-L * 0.515, y + 0.012, s * 0.02], 0.0075, 12), 'gloss', STEEL);
    b.add(softBox(0.012, 0.01, 0.016, 0.003), 'gloss', paint, { at: [L * 0.05, y + 0.066, s * W * 0.36] });
    b.add(bar([-L * 0.42, y + 0.05, s * W * 0.22], [-L * 0.45, y + 0.105, s * W * 0.22], 0.004), 'gloss', DARK);
    b.add(softBox(0.062, 0.034, 0.005, 0.002), 'gloss', DARK, { at: [-L * 0.45, y + 0.108, s * W * 0.47] });
    b.add(softBox(0.09, 0.012, 0.004, 0.001), 'rubber', DARK, { at: [-L * 0.02, y + 0.004, s * W * 0.415] });
  }
  b.add(hull([{ x: -L * 0.51, lo: y + 0.108, hi: y + 0.118, half: W * 0.47, p: 8 }, { x: -L * 0.45, lo: y + 0.104, hi: y + 0.114, half: W * 0.47, p: 8 }, { x: -L * 0.38, lo: y + 0.1, hi: y + 0.104, half: W * 0.47, p: 8 }], 16), 'gloss', DARK);
  b.add(softBox(0.05, 0.005, W * 0.86, 0.002), 'rubber', DARK, { at: [L * 0.47, y - 0.008, 0] });
  b.add(softBox(0.03, 0.02, W * 0.6, 0.003), 'rubber', DARK, { at: [-L * 0.475, y + 0.004, 0] });
  b.add(softBox(0.02, 0.006, W * 0.3, 0.002), 'rubber', DARK, { at: [L * 0.27, y + 0.042, 0] });
}

function truck(b: Batch, L: number, W: number, r: number, paint: number, light: boolean, n: number): void {
  const y = r * 1.05;
  // Ladder frame, bonnet, cab, bed.
  b.add(softBox(L * 0.92, 0.02, W * 0.4, 0.004), 'rubber', DARK, { at: [0, y - 0.012, 0] });
  b.add(hull([{ x: L * 0.14, lo: y, hi: y + 0.072, half: W * 0.36, p: 6 }, { x: L * 0.3, lo: y, hi: y + 0.07, half: W * 0.35, p: 6 }, { x: L * 0.44, lo: y, hi: y + 0.06, half: W * 0.33, p: 5 }, { x: L * 0.47, lo: y + 0.006, hi: y + 0.05, half: W * 0.3, p: 5 }], 24), 'gloss', paint);
  b.add(softBox(L * 0.34, 0.07, W * 0.74, 0.012), 'gloss', paint, { at: [L * 0.0, y + 0.035, 0] });
  b.add(hull([{ x: -L * 0.17, lo: y + 0.06, hi: y + 0.128, half: W * 0.32, p: 7 }, { x: L * 0.04, lo: y + 0.06, hi: y + 0.13, half: W * 0.32, p: 7 }, { x: L * 0.16, lo: y + 0.06, hi: y + 0.078, half: W * 0.33, p: 7 }], 24), 'glass', 0x27333f);
  b.add(softBox(L * 0.24, 0.014, W * 0.66, 0.005), 'gloss', paint, { at: [-L * 0.06, y + 0.134, 0] });
  number(b, n, -L * 0.07, y + 0.142, 0, 0.034);
  b.add(softBox(L * 0.32, 0.012, W * 0.7, 0.003), light ? 'rubber' : 'gloss', light ? DARK : paint, { at: [-L * 0.33, y + 0.012, 0] });
  b.add(softBox(0.014, 0.05, W * 0.7, 0.004), 'gloss', paint, { at: [-L * 0.48, y + 0.038, 0] });
  for (const s of [-1, 1]) {
    b.add(softBox(L * 0.32, 0.05, 0.014, 0.004), 'gloss', paint, { at: [-L * 0.33, y + 0.038, s * W * 0.345] });
    for (const x of [L * 0.03, -L * 0.17]) b.add(softBox(0.012, 0.075, 0.012, 0.003), 'gloss', paint, { at: [x, y + 0.1, s * W * 0.32] });
    // Arches, steps, lights, bars.
    for (const x of [L * 0.32, -L * 0.32]) b.add(hull([{ x: x - r * 1.25, lo: y + 0.004, hi: y + 0.02, half: 0.02, p: 4 }, { x: x - r * 0.6, lo: y + 0.03, hi: y + 0.05, half: 0.028, p: 4 }, { x: x + r * 0.6, lo: y + 0.03, hi: y + 0.05, half: 0.028, p: 4 }, { x: x + r * 1.25, lo: y + 0.004, hi: y + 0.02, half: 0.02, p: 4 }], 14), 'rubber', DARK, { at: [0, 0, s * W * 0.43] });
    b.add(softBox(L * 0.2, 0.008, 0.026, 0.003), 'gloss', STEEL, { at: [0, y - 0.006, s * W * 0.42] });
    b.add(drum(0.015, 0.008, 16), 'glow', 0xfff3c4, { at: [L * 0.472, y + 0.036, s * W * 0.22], turn: [0, 0, Math.PI / 2] });
    b.add(softBox(0.006, 0.022, 0.014, 0.002), 'glow', 0xff4a35, { at: [-L * 0.503, y + 0.04, s * W * 0.3] });
    b.add(bar([-L * 0.2, y + 0.03, s * W * 0.26], [-L * 0.2, y + 0.16, s * W * 0.26], 0.007, 10), 'gloss', STEEL);
    for (const x of [L * 0.32, -L * 0.32]) b.add(bar([x - 0.006, y + 0.02, s * W * 0.2], [x, y - 0.02, s * W * 0.34], 0.01, 10), 'gloss', 0xc43a31);
  }
  b.add(bar([-L * 0.2, y + 0.16, -W * 0.26], [-L * 0.2, y + 0.16, W * 0.26], 0.007, 10), 'gloss', STEEL);
  for (let i = -1.5; i <= 1.5; i++) b.add(drum(0.013, 0.014, 14), 'glow', 0xfff3c4, { at: [-L * 0.17, y + 0.162, i * W * 0.13], turn: [0, 0, Math.PI / 2] });
  // Grille, bumper bar, spare wheel in the bed.
  for (let i = 0; i < 4; i++) b.add(softBox(0.006, 0.006, W * 0.32, 0.001), 'rubber', DARK, { at: [L * 0.472, y + 0.018 + i * 0.011, 0] });
  b.add(softBox(0.022, 0.022, W * 0.86, 0.006), 'gloss', STEEL, { at: [L * 0.5, y - 0.004, 0] });
  b.add(softBox(0.02, 0.02, W * 0.8, 0.006), 'gloss', STEEL, { at: [-L * 0.51, y - 0.002, 0] });
  b.add(turned([[0.02, -0.012], [0.044, -0.012], [0.05, 0], [0.044, 0.012], [0.02, 0.012]], 22), 'rubber', DARK, { at: [-L * 0.34, y + 0.034, 0], turn: [0.12, 0, 0] });
}

/** Builds a car. `n` is its start number (1 = the player). `make` gives the material of a look. */
export function buildCar(spec: CarSpec, colour: number, mods: Mods = STANDARD_MODS, n = 1, make: (look: Look) => Material): CarModel {
  const root = new Group();
  const r = spec.id === 'truck' ? 0.066 : spec.id === 'racer' ? 0.046 : 0.052;
  const wide = spec.id === 'truck' ? 0.062 : spec.id === 'racer' ? 0.04 : 0.046;
  const b = new Batch();
  (spec.id === 'truck' ? truck : spec.id === 'racer' ? racer : buggy)(b, spec.length, spec.width, r, colour, mods.weight === 'light', n);
  if (mods.weight === 'heavy') for (const s of [-1, 1]) b.add(softBox(spec.length * 0.3, 0.03, 0.022, 0.004), 'gloss', 0x8a929b, { at: [0, r + 0.008, s * spec.width * 0.43] });
  const body = b.meshes(make);
  root.add(body);
  const wheels = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([fore, side]) => {
    const front = (fore as number) > 0;
    const hub = new Group();
    const spin = wheel(front && spec.id !== 'truck' ? r : r * (spec.id === 'truck' ? 1 : 1.06), front ? wide : wide * 1.12, mods, make);
    hub.position.set((fore as number) * spec.length * 0.32, r * TYRE[mods.tyres].r, -(side as number) * spec.width * 0.44);
    hub.add(spin);
    root.add(hub);
    return { hub, spin, front };
  });
  return { root, body, wheels, wheelRadius: r * TYRE[mods.tyres].r };
}
