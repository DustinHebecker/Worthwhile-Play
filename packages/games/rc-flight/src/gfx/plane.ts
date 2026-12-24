/** The model aircraft, built from cross-sections, bars and turned shapes. Nose along +x, up along +y, right wing along +z. */
import { CircleGeometry, Group, Mesh, MeshBasicMaterial, DoubleSide, type Material } from 'three';
import type { PlaneSpec } from '../planes';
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

export function buildPlane(s: PlaneSpec, paint: number, make: (look: Look) => Material): PlaneModel {
  const root = new Group();
  const [L, half] = [s.long, s.span / 2];
  const b = new Batch();
  // Fuselage with canopy and cowling.
  b.add(hull([{ x: -L * 0.5, lo: 0.0, hi: 0.035, half: 0.012 }, { x: -L * 0.2, lo: -0.03, hi: 0.05, half: 0.034, p: 4 }, { x: 0, lo: -0.06, hi: 0.06, half: 0.052, p: 4 }, { x: L * 0.2, lo: -0.066, hi: 0.056, half: 0.054, p: 4 }, { x: L * 0.36, lo: -0.056, hi: 0.03, half: 0.048, p: 3.4 }, { x: L * 0.44, lo: -0.044, hi: 0.018, half: 0.036 }]), 'gloss', paint);
  b.add(hull([{ x: -L * 0.02, lo: 0.03, hi: 0.088, half: 0.042, p: 4 }, { x: L * 0.12, lo: 0.03, hi: 0.088, half: 0.044, p: 4 }, { x: L * 0.24, lo: 0.03, hi: 0.05, half: 0.038 }]), 'glass', 0x36536b);
  b.add(hull([{ x: -L * 0.42, lo: 0.004, hi: 0.03, half: 0.0145 }, { x: -L * 0.2, lo: -0.004, hi: 0.028, half: 0.0355, p: 4 }, { x: L * 0.3, lo: -0.02, hi: 0.004, half: 0.0535, p: 4 }]), 'gloss', FOAM);
  // High wing in two slightly raised halves, coloured tips with stripes that show which way up it flies.
  const chord = 0.21;
  const wx = L * 0.1;
  const wy = 0.095;
  const rise = 0.06;
  for (const side of [-1, 1]) {
    b.within({ at: [wx, wy, 0], turn: [-side * rise, 0, 0] }, () => {
      b.add(softBox(chord * 0.74, 0.026, half * 0.86, 0.011), 'gloss', FOAM, { at: [chord * 0.13, 0, side * half * 0.43] });
      b.add(softBox(chord * 0.3, 0.018, half * 0.36, 0.007), 'gloss', FOAM, { at: [-chord * 0.37, -0.002, side * half * 0.18] });
      b.add(softBox(chord * 0.96, 0.028, half * 0.15, 0.012), 'gloss', paint, { at: [0, 0, side * half * 0.925] });
      // Two bars on top of the left wing, one on the right: told apart without colour.
      for (const k of side < 0 ? [0.55, 0.7] : [0.62]) b.add(softBox(chord * 0.6, 0.004, 0.035, 0.001), 'gloss', paint, { at: [chord * 0.12, 0.014, side * half * k] });
      // Dark underside stripes: from below one sees the belly, not the top.
      for (const k of [0.3, 0.5, 0.7]) b.add(softBox(chord * 0.66, 0.004, 0.045, 0.001), 'rubber', 0x2f4a63, { at: [chord * 0.12, -0.014, side * half * k] });
    });
    b.add(bar([wx + 0.03, -0.03, side * 0.05], [wx + 0.03, wy + half * 0.42 * rise - 0.012, side * half * 0.45], 0.005), 'metal', 0xc9ced3);
    b.add(bar([L * 0.17, -0.05, side * 0.03], [L * 0.2, -0.155, side * 0.13], 0.005), 'metal', 0x9aa1a8);
    b.add(drum(0.042, 0.024, 18), 'rubber', DARK, { at: [L * 0.2, -0.158, side * 0.14], turn: [Math.PI / 2, 0, 0] });
    b.add(drum(0.02, 0.027, 12), 'gloss', FOAM, { at: [L * 0.2, -0.158, side * 0.14], turn: [Math.PI / 2, 0, 0] });
    b.add(softBox(0.09, 0.012, 0.2, 0.005), 'gloss', FOAM, { at: [-L * 0.4, 0.03, side * 0.105] });
  }
  b.add(softBox(0.1, 0.15, 0.012, 0.005), 'gloss', paint, { at: [-L * 0.41, 0.1, 0], turn: [0, 0, 0.12] });
  b.add(bar([-L * 0.46, 0, 0], [-L * 0.49, -0.045, 0], 0.004), 'metal', 0x9aa1a8);
  b.add(ball(0.015, 10, 8), 'rubber', DARK, { at: [-L * 0.49, -0.05, 0] });
  // Aerial of the receiver.
  b.add(bar([-L * 0.02, 0.1, 0.02], [-L * 0.16, 0.2, 0.02], 0.0018), 'rubber', DARK);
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
    const g = hinged(chord * 0.28, half * 0.48, 0.015, paint, wx - chord * 0.24, wy + half * 0.61 * rise, side * half * 0.61, [-chord * 0.14, 0, 0]);
    return g;
  };
  const ailerons = [flap(-1), flap(1)] as const;
  const elevator = hinged(0.05, 0.4, 0.01, paint, -L * 0.4 - 0.045, 0.03, 0, [-0.025, 0, 0]);
  const rudder = hinged(0.055, 0.01, 0.15, FOAM, -L * 0.41 - 0.05, 0.1, 0, [-0.028, 0, 0]);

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
