/** The model aircraft, built from cross-sections, bars and turned shapes. Nose along +x, up along +y, right wing along +z. */
import { CircleGeometry, Group, Mesh, MeshBasicMaterial, DoubleSide, type Material } from 'three';
import type { PlaneId, PlaneSpec } from '../planes';
import { ball, bar, Batch, drum, hull, softBox, spike } from '@wp/scene3d/batch';
import type { Look } from '@wp/scene3d/textures';

export interface PlaneModel {
  readonly root: Group;
  readonly propeller: Group;
  readonly disc: Mesh;
  /** Hinged about the wing's axis (left, right) and the tail's. */
  readonly ailerons: readonly [Group, Group];
  readonly elevator: Group;
  readonly rudder: Group;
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
  readonly wheels: 'two' | 'one';
}
const BUILD: Readonly<Record<PlaneId, Build>> = {
  trainer: { wing: 0.095, root: 0.21, tip: 0.2, rise: 0.06, struts: true, slim: 1, tail: 0.03, wheels: 'two' },
  aerobat: { wing: -0.03, root: 0.27, tip: 0.17, rise: 0.02, struts: false, slim: 1.12, tail: 0.025, wheels: 'two' },
  glider: { wing: 0.05, root: 0.16, tip: 0.09, rise: 0.07, struts: false, slim: 0.72, tail: 0.17, wheels: 'one' }
};

export function buildPlane(s: PlaneSpec, paint: number, make: (look: Look) => Material): PlaneModel {
  const root = new Group();
  const c = BUILD[s.id];
  const [L, half] = [s.long, s.span / 2];
  const b = new Batch();
  const fat = c.slim;
  const body = (x: number, lo: number, hi: number, w: number, p?: number) => ({ x: x * L, lo: lo * fat, hi: hi * fat, half: w * fat, ...(p ? { p } : {}) });
  // Fuselage with canopy and cowling.
  b.add(hull([body(-0.5, 0, 0.035, 0.012), body(-0.2, -0.03, 0.05, 0.034, 4), body(0, -0.06, 0.06, 0.052, 4), body(0.2, -0.066, 0.056, 0.054, 4), body(0.36, -0.056, 0.03, 0.048, 3.4), body(0.44, -0.044, 0.018, 0.036)]), 'gloss', paint);
  b.add(hull(s.id === 'trainer' ? [body(-0.02, 0.03, 0.088, 0.042, 4), body(0.12, 0.03, 0.088, 0.044, 4), body(0.24, 0.03, 0.05, 0.038)] : [body(-0.16, 0.03, 0.06, 0.02), body(-0.04, 0.03, 0.115, 0.036), body(0.1, 0.03, 0.12, 0.042), body(0.26, 0.02, 0.055, 0.034)]), 'glass', 0x36536b);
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
    b.add(softBox(0.09, 0.012, 0.2, 0.005), 'gloss', FOAM, { at: [-L * 0.4, c.tail, side * 0.105] });
  }
  if (c.wheels === 'one') b.add(drum(0.045, 0.026, 18), 'rubber', DARK, { at: [L * 0.1, -0.06, 0], turn: [Math.PI / 2, 0, 0] });
  b.add(softBox(0.1, 0.17, 0.012, 0.005), 'gloss', paint, { at: [-L * 0.41, 0.095, 0], turn: [0, 0, 0.12] });
  b.add(bar([-L * 0.46, 0, 0], [-L * 0.49, -0.045, 0], 0.004), 'metal', 0x9aa1a8);
  b.add(ball(0.015, 10, 8), 'rubber', DARK, { at: [-L * 0.49, -0.05, 0] });
  // Aerial of the receiver.
  b.add(bar([-L * 0.2, 0.03, 0.01], [-L * 0.32, 0.13, 0.01], 0.0018), 'rubber', DARK);
  root.add(b.meshes(make));

  const hinged = (w: number, d: number, h: number, look: number, x: number, y: number, z: number, offset: readonly [number, number, number]): Group => {
    const g = new Group();
    const p = new Batch();
    p.add(softBox(w, h, d, Math.min(w, h, d) * 0.3), 'gloss', look, { at: offset });
    g.add(p.meshes(make));
    g.position.set(x, y, z);
    root.add(g);
    return g;
  };
  const flap = (side: number) => {
    const chord = chordAt(0.65);
    return hinged(chord * 0.24, half * 0.4, chord * 0.07, paint, wx - chord * 0.26, wy + half * 0.645 * c.rise, side * half * 0.645, [-chord * 0.12, 0, 0]);
  };
  const ailerons = [flap(-1), flap(1)] as const;
  const elevator = hinged(0.05, 0.4, 0.01, paint, -L * 0.4 - 0.045, c.tail, 0, [-0.025, 0, 0]);
  const rudder = hinged(0.055, 0.01, 0.16, FOAM, -L * 0.41 - 0.05, 0.095, 0, [-0.028, 0, 0]);

  const propeller = new Group();
  const p = new Batch();
  p.add(spike(0.028, 0.055, 16), 'gloss', 0xd8dce0, { at: [0.02, 0, 0], turn: [0, 0, -Math.PI / 2] });
  for (const side of [-1, 1]) p.add(softBox(0.008, 0.115, 0.024, 0.003), 'rubber', DARK, { at: [0, side * 0.06, 0], turn: [0, side * 0.35, 0] });
  propeller.add(p.meshes(make));
  propeller.position.set(L * 0.45, -0.012, 0);
  root.add(propeller);
  // A spinning propeller is a faint disc.
  const disc = new Mesh(new CircleGeometry(0.12, 28), new MeshBasicMaterial({ color: 0x9fa8b0, transparent: true, opacity: 0.22, side: DoubleSide, depthWrite: false }));
  disc.rotation.y = Math.PI / 2;
  disc.position.copy(propeller.position);
  root.add(disc);
  return { root, propeller, disc, ailerons, elevator, rudder };
}
