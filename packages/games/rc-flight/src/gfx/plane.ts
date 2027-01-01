/** The model aircraft, built from cross-sections, bars and turned shapes. Nose along +x, up along +y, right wing along +z. */
import { CircleGeometry, Group, Matrix4, Mesh, MeshBasicMaterial, DoubleSide, type Material } from 'three';
import { AIRFRAMES, isFrame, type FrameId } from '../airframes';
import type { PlaneId, PlaneSpec } from '../planes';
import { buildFrame } from './airframe';
import { ball, bar, Batch, drum, hull, softBox, spike } from '@wp/scene3d/batch';
import type { Look } from '@wp/scene3d/textures';

export interface PlaneModel {
  readonly root: Group;
  /** Propellers, turned about their x axis, and the faint discs shown while they run. */
  readonly spin: readonly Group[];
  readonly discs: readonly Mesh[];
  /** The same for rotors that carry it (and the one beside a tail): they turn without a motor, too. */
  readonly rotors?: { readonly spin: readonly Group[]; readonly discs: readonly Mesh[] };
  /** Moves the control surfaces: roll right, nose up, nose right, −1 … 1; and turns the thrust up, 0 … 1. */
  move(roll: number, pitch: number, yaw: number, tilt?: number, wheels?: number): void;
}
const DARK = 0x24262b;
const FOAM = 0xf6f3ea;

/** What makes the silhouettes differ: told apart by shape, not by colour alone. */
interface Build {
  /** Height of the wing, its depth at the root and at the tip, upward angle. */
  readonly wing: number;
  readonly root: number;
  readonly tip: number;
  readonly rise: number;
  readonly struts: boolean;
  readonly slim: number;
  /** Height of the tailplane. */
  readonly tail: number;
  readonly wheels: 'two' | 'one' | 'floats';
  /** Height of a second wing below. */
  readonly second?: number;
}
const BUILD: Readonly<Record<Exclude<PlaneId, 'wing' | FrameId>, Build>> = {
  trainer: { wing: 0.095, root: 0.21, tip: 0.2, rise: 0.06, struts: true, slim: 1, tail: 0.03, wheels: 'two' },
  aerobat: { wing: -0.03, root: 0.27, tip: 0.17, rise: 0.02, struts: false, slim: 1.12, tail: 0.025, wheels: 'two' },
  glider: { wing: 0.05, root: 0.16, tip: 0.09, rise: 0.07, struts: false, slim: 0.72, tail: 0.17, wheels: 'one' },
  biplane: { wing: 0.15, root: 0.19, tip: 0.19, rise: 0.02, struts: false, slim: 1.08, tail: 0.03, wheels: 'two', second: -0.055 },
  seaplane: { wing: 0.1, root: 0.22, tip: 0.17, rise: 0.05, struts: true, slim: 1.05, tail: 0.05, wheels: 'floats' }
};

type Hinged = (w: number, d: number, h: number, look: number, x: number, y: number, z: number, offset: readonly [number, number, number], sweep?: number) => Group;
const hinge = (root: Group, make: (look: Look) => Material): Hinged => (w, d, h, look, x, y, z, offset, sweep = 0) => {
  const g = new Group();
  const p = new Batch();
  p.add(softBox(w, h, d, Math.min(w, h, d) * 0.3), 'gloss', look, { at: offset });
  g.add(p.meshes(make));
  g.position.set(x, y, z);
  if (!sweep) root.add(g);
  else {
    // Turned about its own swept axis.
    const frame = new Group();
    frame.position.copy(g.position);
    frame.rotation.y = sweep;
    g.position.set(0, 0, 0);
    frame.add(g);
    root.add(frame);
  }
  return g;
};
/** A propeller at a point, pulling or pushing. */
export function addPropeller(root: Group, make: (look: Look) => Material, [x, y, z]: readonly [number, number, number], { r = 0.12, blades = 2, push = false } = {}): { readonly propeller: Group; readonly disc: Mesh } {
  const propeller = new Group();
  const k = r / 0.12;
  const way = push ? -1 : 1;
  const p = new Batch();
  p.add(spike(0.028 * k, 0.055 * k, 16), 'gloss', 0xd8dce0, { at: [way * 0.02 * k, 0, 0], turn: [0, 0, (-way * Math.PI) / 2] });
  for (let i = 0; i < blades; i++) p.within({ turn: [(i / blades) * 2 * Math.PI, 0, 0] }, () => p.add(softBox(0.008, 0.115 * k, 0.024 * k, 0.003), 'rubber', DARK, { at: [0, 0.06 * k, 0], turn: [0, 0.35, 0] }));
  propeller.add(p.meshes(make));
  propeller.position.set(x, y, z);
  root.add(propeller);
  // A spinning propeller is a faint disc.
  const disc = new Mesh(new CircleGeometry(r, 28), new MeshBasicMaterial({ color: 0x9fa8b0, transparent: true, opacity: 0.22, side: DoubleSide, depthWrite: false }));
  disc.rotation.y = Math.PI / 2;
  disc.position.copy(propeller.position);
  root.add(disc);
  return { propeller, disc };
}

/** The aircraft without a tail: a swept wing in panels, a flat body, fins at the tips, the propeller behind. */
function buildWing(s: PlaneSpec, paint: number, make: (look: Look) => Material): PlaneModel {
  const root = new Group();
  const b = new Batch();
  const [L, half] = [s.long, s.span / 2];
  const SWEEP = 0.52;
  const nose = L * 0.46;
  const chordAt = (k: number) => 0.3 - 0.15 * k;
  /** Front edge at a share of the half span. */
  const edge = (k: number) => nose - 0.1 - Math.tan(SWEEP) * half * k * 0.92;
  for (const side of [-1, 1]) {
    /** A smooth piece of the half wing between two shares of it; `deep` of its depth, the rest are flaps. */
    const piece = (k0: number, k1: number, deep: number, colour: number) => {
      const at = (k: number) => ({ x: half * k, lo: -0.055 * chordAt(k), hi: 0.065 * chordAt(k), half: (chordAt(k) * deep) / 2, p: 2.6 });
      const middle = (k: number) => edge(k) - (chordAt(k) * deep) / 2;
      const slope = (middle(k1) - middle(k0)) / (half * (k1 - k0));
      const g = hull([at(k0), at((k0 + k1) / 2), at(k1)]);
      // Built along x, laid out to the side and swept back.
      g.applyMatrix4(new Matrix4().set(slope, 0, -side, middle(k0) - slope * half * k0, 0, 1, 0, 0, side, 0, 0, 0, 0, 0, 0, 1));
      b.add(g, 'gloss', colour);
    };
    piece(0, 0.22, 1, FOAM);
    piece(0.2, 0.84, 0.8, FOAM);
    piece(0.83, 1, 1, paint);
    // Marks on top and below as on the others.
    for (const k of side < 0 ? [0.46, 0.6] : [0.53]) b.add(softBox(chordAt(k) * 0.5, 0.004, 0.035, 0.001), 'gloss', paint, { at: [edge(k) - chordAt(k) * 0.4, chordAt(k) * 0.064, side * half * k], turn: [0, -side * 0.42, 0] });
    for (const k of [0.3, 0.5, 0.7]) b.add(softBox(chordAt(k) * 0.5, 0.004, 0.045, 0.001), 'rubber', 0x2f4a63, { at: [edge(k) - chordAt(k) * 0.4, -chordAt(k) * 0.064, side * half * k], turn: [0, -side * 0.42, 0] });
    // Fins at the tips.
    b.add(softBox(0.17, 0.15, 0.012, 0.005), 'gloss', paint, { at: [edge(1) - 0.1, 0.045, side * (half - 0.006)], turn: [0, 0, 0.1] });
  }
  b.add(hull([{ x: -0.13, lo: -0.02, hi: 0.03, half: 0.03 }, { x: 0.0, lo: -0.045, hi: 0.055, half: 0.055, p: 3 }, { x: nose * 0.6, lo: -0.045, hi: 0.05, half: 0.055, p: 3 }, { x: nose, lo: -0.02, hi: 0.012, half: 0.025 }]), 'gloss', paint);
  b.add(hull([{ x: 0.02, lo: 0.03, hi: 0.055, half: 0.02 }, { x: 0.09, lo: 0.03, hi: 0.085, half: 0.034 }, { x: 0.17, lo: 0.03, hi: 0.072, half: 0.032 }, { x: 0.23, lo: 0.02, hi: 0.03, half: 0.018 }]), 'glass', 0x36536b);
  // Skids to land on.
  for (const side of [-1, 1]) {
    b.add(bar([nose * 0.7, -0.075, side * 0.05], [-0.08, -0.075, side * 0.05], 0.008), 'rubber', DARK);
    b.add(bar([0.08, -0.03, side * 0.045], [0.08, -0.075, side * 0.05], 0.005), 'metal', 0x9aa1a8);
  }
  root.add(b.meshes(make));
  const hinged = hinge(root, make);
  const flap = (side: number) => hinged(0.045, half * 0.62, 0.012, paint, edge(0.55) - chordAt(0.55) * 0.82, 0, side * half * 0.56, [-0.02, 0, 0], -side * 0.3);
  const flaps = [flap(-1), flap(1)] as const;
  const { propeller, disc } = addPropeller(root, make, [-0.17, 0.005, 0], { push: true });
  return {
    root,
    spin: [propeller],
    discs: [disc],
    // Without a tail the two flaps do the work of ailerons and elevator.
    move(roll, pitch) {
      flaps.forEach((f, i) => (f.rotation.z = (i ? -1 : 1) * roll * 0.4 - pitch * 0.4));
    }
  };
}

export function buildPlane(s: PlaneSpec, paint: number, make: (look: Look) => Material): PlaneModel {
  if (isFrame(s.id)) return buildFrame(AIRFRAMES[s.id], paint, make);
  if (s.id === 'wing') return buildWing(s, paint, make);
  const root = new Group();
  const c = BUILD[s.id];
  const [L, half] = [s.long, s.span / 2];
  const b = new Batch();
  const fat = c.slim;
  const body = (x: number, lo: number, hi: number, w: number, p?: number) => ({ x: x * L, lo: lo * fat, hi: hi * fat, half: w * fat, ...(p ? { p } : {}) });
  // Fuselage with canopy and cowling.
  b.add(hull([body(-0.5, 0, 0.035, 0.012), body(-0.2, -0.03, 0.05, 0.034, 4), body(0, -0.06, 0.06, 0.052, 4), body(0.2, -0.066, 0.056, 0.054, 4), body(0.36, -0.056, 0.03, 0.048, 3.4), body(0.44, -0.044, 0.018, 0.036)]), 'gloss', paint);
  b.add(hull(s.id === 'trainer' || s.id === 'seaplane' ? [body(-0.02, 0.03, 0.088, 0.042, 4), body(0.12, 0.03, 0.088, 0.044, 4), body(0.24, 0.03, 0.05, 0.038)] : [body(-0.16, 0.03, 0.06, 0.02), body(-0.04, 0.03, 0.115, 0.036), body(0.1, 0.03, 0.12, 0.042), body(0.26, 0.02, 0.055, 0.034)]), 'glass', 0x36536b);
  b.add(hull([body(-0.42, 0.004, 0.03, 0.0145), body(-0.2, -0.004, 0.028, 0.0355, 4), body(0.3, -0.02, 0.004, 0.0535, 4)]), 'gloss', FOAM);
  const wx = L * 0.1;
  const wy = c.wing;
  const panels = 4;
  const chordAt = (k: number) => c.root + (c.tip - c.root) * k;
  for (const side of [-1, 1]) {
    b.within({ at: [wx, wy, 0], turn: [-side * c.rise, 0, 0] }, () => {
      for (let i = 0; i < panels; i++) {
        const [k0, k1] = [(i / panels) * 0.86, ((i + 1) / panels) * 0.86];
        const chord = chordAt((k0 + k1) / 2);
        // Behind the outer panels sit the ailerons.
        const deep = i < 2 ? chord : chord * 0.76;
        b.add(softBox(deep, chord * 0.125, half * (k1 - k0) + 0.004, chord * 0.055), 'gloss', FOAM, { at: [(chord - deep) / 2, 0, side * half * ((k0 + k1) / 2)] });
      }
      const end = chordAt(0.93);
      b.add(softBox(end * 0.96, end * 0.13, half * 0.14, end * 0.055), 'gloss', paint, { at: [0, 0, side * half * 0.93] });
      // Glider: tips turned up.
      if (s.id === 'glider') b.add(softBox(end * 0.8, 0.09, 0.012, 0.005), 'gloss', paint, { at: [-0.01, 0.045, side * (half - 0.006)] });
      // Two bars on top of the left wing, one on the right; dark bars below: which side and which way up, without colour.
      for (const k of side < 0 ? [0.5, 0.64] : [0.57]) b.add(softBox(chordAt(k) * 0.6, 0.004, 0.035, 0.001), 'gloss', paint, { at: [chordAt(k) * 0.12, chordAt(k) * 0.066, side * half * k] });
      for (const k of [0.3, 0.5, 0.7]) b.add(softBox(chordAt(k) * 0.6, 0.004, 0.045, 0.001), 'rubber', 0x2f4a63, { at: [chordAt(k) * 0.1, -chordAt(k) * 0.066, side * half * k] });
    });
    if (c.struts) b.add(bar([wx + 0.03, -0.03, side * 0.05], [wx + 0.03, wy + half * 0.42 * c.rise - 0.012, side * half * 0.45], 0.005), 'metal', 0xc9ced3);
    if (c.wheels === 'two') {
      b.add(bar([L * 0.17, -0.05, side * 0.03], [L * 0.2, -0.155, side * 0.13], 0.005), 'metal', 0x9aa1a8);
      b.add(drum(0.042, 0.024, 18), 'rubber', DARK, { at: [L * 0.2, -0.158, side * 0.14], turn: [Math.PI / 2, 0, 0] });
      b.add(drum(0.02, 0.027, 12), 'gloss', FOAM, { at: [L * 0.2, -0.158, side * 0.14], turn: [Math.PI / 2, 0, 0] });
    }
    if (c.wheels === 'floats') {
      const z = side * 0.17;
      b.within({ at: [0, 0, z] }, () => b.add(hull([body(-0.36, -0.15, -0.135, 0.02), body(-0.05, -0.19, -0.13, 0.042, 4), body(0.25, -0.195, -0.125, 0.046, 4), body(0.44, -0.175, -0.125, 0.036), body(0.52, -0.145, -0.128, 0.012)]), 'gloss', FOAM));
      for (const x of [-0.06, 0.24]) b.add(bar([x * L, -0.05, side * 0.04], [x * L, -0.14, z], 0.006), 'metal', 0x9aa1a8);
      if (side > 0) for (const x of [0, 0.3]) b.add(bar([x * L, -0.142, -0.17], [x * L, -0.142, 0.17], 0.005), 'metal', 0x9aa1a8);
    }
    if (c.second !== undefined) {
      const low = c.second;
      const x = wx - 0.05;
      b.add(softBox(c.root, c.root * 0.12, half * 0.82, c.root * 0.05), 'gloss', FOAM, { at: [x, low, side * half * 0.41] });
      b.add(softBox(c.root * 0.96, c.root * 0.125, half * 0.12, c.root * 0.05), 'gloss', paint, { at: [x, low, side * half * 0.88] });
      // Struts between the wings, wires crossed.
      for (const dx of [-0.05, 0.05]) b.add(bar([x + dx, low, side * half * 0.66], [wx + dx, wy + 0.004, side * half * 0.66], 0.006), 'wood', 0xa97d4f);
      for (const dx of [-0.04, 0.05]) b.add(bar([wx + dx, 0.04, side * 0.03], [wx + dx, wy, side * 0.09], 0.005), 'metal', 0xc9ced3);
      b.add(bar([wx, low, side * 0.06], [wx, wy, side * half * 0.64], 0.0018), 'metal', 0x9aa1a8);
      b.add(bar([wx, wy, side * 0.09], [wx, low, side * half * 0.64], 0.0018), 'metal', 0x9aa1a8);
    }
    b.add(softBox(0.09, 0.012, 0.2, 0.005), 'gloss', FOAM, { at: [-L * 0.4, c.tail, side * 0.105] });
  }
  if (c.wheels === 'one') b.add(drum(0.045, 0.026, 18), 'rubber', DARK, { at: [L * 0.1, -0.06, 0], turn: [Math.PI / 2, 0, 0] });
  b.add(softBox(0.1, 0.17, 0.012, 0.005), 'gloss', paint, { at: [-L * 0.41, 0.095, 0], turn: [0, 0, 0.12] });
  if (c.wheels !== 'floats') b.add(bar([-L * 0.46, 0, 0], [-L * 0.49, -0.045, 0], 0.004), 'metal', 0x9aa1a8);
  if (c.wheels !== 'floats') b.add(ball(0.015, 10, 8), 'rubber', DARK, { at: [-L * 0.49, -0.05, 0] });
  // Aerial of the receiver.
  b.add(bar([-L * 0.2, 0.03, 0.01], [-L * 0.32, 0.13, 0.01], 0.0018), 'rubber', DARK);
  root.add(b.meshes(make));

  const hinged = hinge(root, make);
  const flap = (side: number) => {
    const chord = chordAt(0.65);
    return hinged(chord * 0.24, half * 0.4, chord * 0.07, paint, wx - chord * 0.26, wy + half * 0.645 * c.rise, side * half * 0.645, [-chord * 0.12, 0, 0]);
  };
  const ailerons = [flap(-1), flap(1)] as const;
  const elevator = hinged(0.05, 0.4, 0.01, paint, -L * 0.4 - 0.045, c.tail, 0, [-0.025, 0, 0]);
  const rudder = hinged(0.055, 0.01, 0.16, FOAM, -L * 0.41 - 0.05, 0.095, 0, [-0.028, 0, 0]);

  const { propeller, disc } = addPropeller(root, make, [L * 0.45, -0.012, 0]);
  return {
    root,
    spin: [propeller],
    discs: [disc],
    move(roll, pitch, yaw) {
      ailerons.forEach((f, i) => (f.rotation.z = (i ? -1 : 1) * roll * 0.4));
      elevator.rotation.z = -pitch * 0.45;
      rudder.rotation.y = -yaw * 0.45;
    }
  };
}
