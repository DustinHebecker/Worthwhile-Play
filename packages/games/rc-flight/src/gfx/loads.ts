/** Loads, rope, parachutes, the ring to set down in and fires (three.js). Where everything is comes from the rules; here it is only drawn. */
import { CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, Quaternion, SphereGeometry, TorusGeometry, Vector3, type Material, type Object3D } from 'three';
import { ball, bar, Batch, drum, hull, softBox, spike } from '@wp/scene3d/batch';
import type { Look } from '@wp/scene3d/textures';
import { ITEMS, type Hoist, type Item, type ItemKind } from '../cargo';
import { attitude, type Vec3 } from '../math';
import type { Fire, Yard } from '../yard';

export interface LoadsNow {
  readonly items: readonly Item[];
  readonly hoist: Hoist;
}
export interface LoadsShown {
  readonly prev: LoadsNow;
  readonly cur: LoadsNow;
  readonly ring: Yard['ring'];
  readonly fires: readonly Fire[];
  readonly heat: readonly number[];
  /** Loads that this aircraft could take: a sign stands above them. */
  readonly fits: readonly boolean[];
  /** The load that is carried lies in a hatch and is not seen. */
  readonly inside: boolean;
  /** Is there a rope or hose to draw, and which of the two? */
  readonly line: 'rope' | 'hose' | null;
}

/** x ahead, y up, z right, middle at 0: as large as the rules say. */
function model(b: Batch, kind: ItemKind): void {
  const [x, y, z] = ITEMS[kind].half;
  const box = (look: Look, colour: number, r = 0.02) => b.add(softBox(2 * x, 2 * z, 2 * y, r), look, colour);
  /** Two straps crossing on top. */
  const straps = (colour: number, wide = 0.035) => {
    b.add(softBox(2 * x + 0.01, 2 * z + 0.01, wide, 0.004), 'fabric', colour);
    b.add(softBox(wide, 2 * z + 0.012, 2 * y + 0.01, 0.004), 'fabric', colour);
  };
  const eye = (high = z) => b.add(new TorusGeometry(0.035, 0.009, 6, 14), 'metal', 0x6b737a, { at: [0, high + 0.03, 0] });
  if (kind === 'parcel') {
    box('plywood', 0xc89a62);
    straps(0x2f6f9f);
    eye();
  } else if (kind === 'food') {
    box('plain', 0xf3ead6, 0.01);
    b.add(softBox(2 * x * 0.7, 0.006, 2 * y * 0.7, 0.002), 'fabric', 0xc8452f, { at: [0, z + 0.003, 0] });
    eye();
  } else if (kind === 'medicine') {
    box('gloss', 0xf4f6f6);
    for (const s of [-1, 1]) {
      b.add(softBox(0.13, 0.04, 0.006, 0.002), 'gloss', 0x2f8a57, { at: [0, 0, s * (y + 0.002)] });
      b.add(softBox(0.04, 0.13, 0.007, 0.002), 'gloss', 0x2f8a57, { at: [0, 0, s * (y + 0.002)] });
    }
    eye();
  } else if (kind === 'bulb') {
    b.add(drum(0.07, 0.14, 14), 'metal', 0x9aa3aa, { at: [0, z - 0.08, 0] });
    b.add(ball(0.17, 18, 14), 'glow', 0xffe9a8, { at: [0, -0.06, 0], scale: [1, 1.05, 1] });
    eye(z - 0.02);
  } else if (kind === 'crate') {
    box('wood', 0xa97d4f, 0.01);
    for (const s of [-1, 1]) for (const t of [-1, 1]) b.add(softBox(2 * x + 0.02, 0.05, 0.03, 0.006), 'wood', 0x85603a, { at: [0, t * (z - 0.04), s * y] });
    for (const s of [-1, 1]) for (const t of [-1, 1]) b.add(softBox(0.05, 2 * z + 0.02, 0.05, 0.006), 'wood', 0x85603a, { at: [s * (x - 0.02), 0, t * (y - 0.02)] });
    eye();
  } else if (kind === 'beam') {
    for (const s of [-1, 1]) b.add(softBox(2 * x, 0.03, 2 * y, 0.006), 'metal', 0xb5533a, { at: [0, s * (z - 0.015), 0] });
    b.add(softBox(2 * x, 2 * z - 0.04, 0.03, 0.006), 'metal', 0xa54a33);
    eye();
  } else if (kind === 'pot') {
    b.add(drum(0.2, 0.3, 18), 'plaster', 0xb5603c, { at: [0, -z + 0.15, 0] });
    for (const [u, v, r] of [[0, 0, 0.21], [0.09, 0.07, 0.15], [-0.1, 0.04, 0.15], [0.01, -0.11, 0.14]] as const) b.add(ball(r, 12, 9), 'grass', 0x4f8a3f, { at: [u, 0.1, v] });
    eye();
  } else if (kind === 'buoy') {
    b.add(ball(0.25, 18, 12), 'gloss', 0xd6452f, { at: [0, -0.1, 0] });
    b.add(new TorusGeometry(0.25, 0.04, 8, 24), 'gloss', 0xf4f4ee, { at: [0, -0.1, 0], turn: [Math.PI / 2, 0, 0] });
    b.add(bar([0, 0.05, 0], [0, z, 0], 0.02), 'metal', 0xe8e4d8);
    eye();
  } else if (kind === 'lamp') {
    b.add(drum(0.14, 0.07, 14), 'metal', 0x3a4249, { at: [0, -z + 0.04, 0] });
    b.add(drum(0.11, 0.26, 14), 'glow', 0xffd98a, { at: [0, 0, 0] });
    b.add(spike(0.14, 0.1, 14), 'metal', 0x3a4249, { at: [0, z - 0.04, 0] });
    eye();
  } else if (kind === 'bomb') {
    // An old, rusty one without any sign, in a cradle of straps.
    b.add(hull([{ x: -0.34, lo: -0.1, hi: 0.1, half: 0.1 }, { x: -0.1, lo: -0.17, hi: 0.17, half: 0.17 }, { x: 0.25, lo: -0.17, hi: 0.17, half: 0.17 }, { x: 0.46, lo: -0.1, hi: 0.1, half: 0.1 }, { x: 0.53, lo: -0.02, hi: 0.02, half: 0.02 }], 18), 'metal', 0x7a5a44);
    for (const t of [0, Math.PI / 2]) b.add(softBox(0.22, 0.34, 0.02, 0.005), 'metal', 0x6a4d3a, { at: [-0.42, 0, 0], turn: [t, 0, 0] });
    for (const s of [-0.12, 0.22]) b.add(new TorusGeometry(0.175, 0.014, 6, 24), 'fabric', 0xe0b32f, { at: [s, 0, 0], turn: [0, Math.PI / 2, 0] });
    eye();
  } else if (kind === 'charge') {
    for (const s of [-0.1, 0, 0.1]) b.add(drum(0.05, 0.4, 12), 'fabric', 0xc8452f, { at: [0, 0, s], turn: [0, 0, Math.PI / 2] });
    straps(0x2b3036, 0.03);
    eye(0.07);
  } else if (kind === 'generator') {
    // A yellow case on runners, with its grille, its exhaust and a plug.
    box('gloss', 0xe3ae2c, 0.03);
    for (const s of [-1, 1]) {
      b.add(softBox(2 * x + 0.06, 0.06, 0.06, 0.01), 'metal', 0x2f3439, { at: [0, -z + 0.03, s * (y - 0.06)] });
      for (let k = -1; k <= 1; k++) b.add(softBox(0.11, z * 0.9, 0.01, 0.002), 'metal', 0x2f3439, { at: [-0.18 + k * 0.17, 0.02, s * (y + 0.004)] });
      b.add(softBox(0.16, 0.16, 0.012, 0.003), 'metal', 0xe9ecee, { at: [0.3, 0.04, s * (y + 0.004)] });
    }
    b.add(bar([-0.34, z, 0.1], [-0.34, z + 0.1, 0.1], 0.03), 'metal', 0x5c646b);
    eye();
  } else if (kind === 'box') {
    box('plaster', 0x2f6f9f, 0.015);
    for (let k = -3; k <= 3; k++) for (const s of [-1, 1]) b.add(softBox(0.02, 2 * z * 0.86, 0.008, 0.002), 'plaster', 0x27608b, { at: [k * 0.085, 0, s * (y + 0.002)] });
  } else if (kind === 'tank') {
    b.add(hull([{ x: -x, lo: -z * 0.6, hi: z * 0.6, half: y * 0.7, p: 4 }, { x: -x * 0.85, lo: -z, hi: z, half: y, p: 4 }, { x: x * 0.85, lo: -z, hi: z, half: y, p: 4 }, { x, lo: -z * 0.6, hi: z * 0.6, half: y * 0.7, p: 4 }], 20), 'gloss', 0xd23a2a);
    b.add(softBox(0.2, 0.02, 2 * y * 0.7, 0.004), 'metal', 0xc9ced3, { at: [0, z, 0] });
  } else {
    b.add(softBox(2 * x, 0.04, 2 * y, 0.01), 'metal', 0xe0b32f, { at: [0, z - 0.02, 0] });
    b.add(drum(0.05, 2 * y * 0.8, 16), 'metal', 0x5c646b, { at: [0, -0.005, 0], turn: [Math.PI / 2, 0, 0] });
  }
}
/** A fire of more than this radius, m, burns in the grass, a smaller one in a bowl. */
const WILD = 5;
function bowlOf(b: Batch): void {
  b.add(drum(0.75, 0.3, 18), 'metal', 0x4a4f55, { at: [0, 0.3, 0] });
  for (let k = 0; k < 3; k++) b.add(bar([0, 0.2, 0], [Math.cos(k * 2.09) * 0.7, 0, Math.sin(k * 2.09) * 0.7], 0.04), 'metal', 0x3a3f44);
  for (let k = 0; k < 5; k++) b.add(bar([-0.45, 0.48 + k * 0.03, (k - 2) * 0.2], [0.45, 0.5 + k * 0.02, (2 - k) * 0.17], 0.06), 'wood', 0x4b3526);
}
/** A round canopy of stripes above its load. */
function parachute(make: (look: Look) => Material, tall: number): Group {
  const g = new Group();
  for (let k = 0; k < 8; k++) {
    const m = new Mesh(new SphereGeometry(0.85, 4, 6, (k / 8) * 2 * Math.PI, Math.PI / 4, 0, Math.PI * 0.42), new MeshLambertMaterial({ color: k % 2 ? 0xf4f1e6 : 0xe0702a, side: DoubleSide }));
    m.scale.y = 0.75;
    m.position.y = tall + 1.05;
    g.add(m);
  }
  const lines = new Batch();
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * 2 * Math.PI;
    lines.add(bar([0, tall, 0], [Math.cos(a) * 0.82, tall + 1.22, Math.sin(a) * 0.82], 0.006, 4), 'plain', 0x3a4249);
  }
  g.add(lines.meshes(make));
  return g;
}

export interface LoadsView {
  show(l: LoadsShown | undefined, alpha: number, from: Vector3, seconds: number, still: boolean): void;
}
/** Jumps (set back, a new one at its old place) are not travelled. */
const between = (a: Vec3, b: Vec3, k: number): Vec3 => (Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) > 2 ? b : [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]);

export function createLoads(scene: Object3D, make: (look: Look) => Material): LoadsView {
  const shadows = (o: Object3D, cast: boolean) => o.traverse((x) => (x.castShadow = cast));
  const shown: { readonly kind: ItemKind; readonly group: Group; readonly sign: Mesh; chute: Group | null }[] = [];
  const mark = new MeshBasicMaterial({ color: 0xffb02e, toneMapped: false });
  const pointer = spike(0.2, 0.42, 4).rotateX(Math.PI);
  const q = new Quaternion();
  const up = new Vector3(0, 1, 0);
  const way = new Vector3();
  const line = new Mesh(new CylinderGeometry(1, 1, 1, 6), new MeshLambertMaterial({ color: 0x2b3036 }));
  const hook = new Mesh(new TorusGeometry(0.05, 0.016, 6, 12), new MeshLambertMaterial({ color: 0xe0b32f }));
  line.frustumCulled = hook.frustumCulled = false;
  scene.add(line, hook);
  let ring: Group | null = null;
  let fires: { readonly flames: Group; readonly smoke: Group }[] = [];
  const build = (l: LoadsShown) => {
    if (l.ring) {
      const b = new Batch();
      const { r, p } = l.ring;
      b.add(new TorusGeometry(r, 0.07, 8, 40), 'glow', 0xffb02e, { turn: [Math.PI / 2, 0, 0] });
      b.add(new TorusGeometry(r * 0.45, 0.05, 8, 30), 'glow', 0xf4f4ee, { turn: [Math.PI / 2, 0, 0] });
      for (const t of [0, Math.PI / 2]) b.add(softBox(0.9, 0.04, 0.12, 0.01), 'glow', 0xf4f4ee, { turn: [0, t, 0] });
      ring = b.meshes(make);
      ring.position.set(p[0], p[2] + 0.05, -p[1]);
      shadows(ring, false);
      scene.add(ring);
    }
    fires = l.fires.map(({ p, r }) => {
      const b = new Batch();
      const wild = r > WILD;
      if (wild) for (let k = 0; k < 9; k++) b.add(drum(1.1 + (k % 3) * 0.4, 0.06, 12), 'sand', k % 2 ? 0x3b3128 : 0x4a3d30, { at: [Math.cos(k * 2.4) * k * 0.3, 0.02, Math.sin(k * 2.4) * k * 0.3] });
      else bowlOf(b);
      const bowl = b.meshes(make);
      const flames = new Group();
      for (let k = 0; k < 7; k++) {
        const m = new Mesh(spike(0.24 - (k % 3) * 0.05, 1.1 + (k % 4) * 0.25, 8), new MeshBasicMaterial({ color: [0xff7a1f, 0xffb02e, 0xffe08a][k % 3]!, transparent: true, opacity: 0.85, depthWrite: false }));
        m.position.set(Math.cos(k * 2.4) * 0.34, 1, Math.sin(k * 2.4) * 0.34);
        flames.add(m);
      }
      const smoke = new Group();
      for (let k = 0; k < 6; k++) smoke.add(new Mesh(new SphereGeometry(0.4, 8, 6), new MeshBasicMaterial({ color: 0x565a5e, transparent: true, opacity: 0.25, depthWrite: false })));
      const g = new Group();
      g.add(bowl, flames, smoke);
      g.position.set(p[0], p[2], -p[1]);
      // Burning grass spreads and smokes more than a bowl.
      if (wild) {
        flames.children.forEach((m, k) => m.position.set(Math.cos(k * 2.4) * (0.5 + k * 0.3), 0.55, Math.sin(k * 2.4) * (0.5 + k * 0.3)));
        smoke.scale.setScalar(2.2);
      }
      shadows(flames, false);
      shadows(smoke, false);
      scene.add(g);
      return { flames, smoke };
    });
  };
  let built = false;
  return {
    show(l, alpha, from, seconds, still) {
      line.visible = hook.visible = false;
      if (!l) return;
      if (!built) build(l);
      built = true;
      l.cur.items.forEach((it, i) => {
        let s = shown[i];
        if (s?.kind !== it.kind) {
          if (s) scene.remove(s.group, s.sign);
          const b = new Batch();
          model(b, it.kind);
          const group = b.meshes(make);
          shadows(group, true);
          scene.add(group);
          const sign = new Mesh(pointer, mark);
          scene.add(sign);
          s = shown[i] = { kind: it.kind, group, sign, chute: null };
        }
        const p = between(l.prev.items[i]?.p ?? it.p, it.p, alpha);
        s.group.position.set(p[0], p[2], -p[1]);
        s.group.visible = !(l.inside && i === l.cur.hoist.held);
        // Larger from afar, so that one sees it on a phone.
        s.sign.visible = it.at === 'rest' && l.fits[i] === true;
        const away = Math.max(1, Math.min(4, from.distanceTo(s.group.position) / 12));
        s.sign.scale.setScalar(away);
        s.sign.position.set(p[0], p[2] + ITEMS[it.kind].half[2] + 0.35 + 0.3 * away + (still ? 0 : 0.1 * Math.sin(seconds * 3)), -p[1]);
        const a = attitude(it.h);
        s.group.quaternion.set(a[0], a[2], -a[1], a[3]);
        if (it.at === 'chute' && !s.chute) {
          s.chute = parachute(make, ITEMS[it.kind].half[2]);
          s.group.add(s.chute);
        }
        if (s.chute) {
          s.chute.visible = it.at === 'chute';
          s.chute.rotation.z = still ? 0 : 0.14 * Math.sin(seconds * 1.9 + i);
        }
      });
      if (l.line) {
        const h = between(l.prev.hoist.hook, l.cur.hoist.hook, alpha);
        const end = new Vector3(h[0], h[2], -h[1]);
        way.copy(from).sub(end);
        const long = Math.max(0.01, way.length());
        const thick = l.line === 'hose' ? 0.024 : 0.012;
        line.visible = true;
        (line.material as MeshLambertMaterial).color.set(l.line === 'hose' ? 0x4a86c4 : 0x2b3036);
        line.position.copy(from).add(end).multiplyScalar(0.5);
        line.quaternion.copy(q.setFromUnitVectors(up, way.normalize()));
        line.scale.set(thick, long, thick);
        hook.visible = l.line === 'rope';
        hook.position.copy(end);
      }
      fires.forEach(({ flames, smoke }, i) => {
        const heat = Math.max(0, l.heat[i] ?? 0);
        const t = still ? 0 : seconds;
        flames.visible = heat > 0;
        flames.children.forEach((m, k) => m.scale.set(0.6 + 0.4 * heat, heat * (0.8 + 0.25 * Math.sin(t * 9 + k * 2.3)), 0.6 + 0.4 * heat));
        smoke.children.forEach((m, k) => {
          const way1 = ((t * 0.28 + k / 6) % 1 + 1) % 1;
          m.position.set(Math.sin(k * 2.1 + t * 0.4) * 0.3 + way1 * 1.2, 1.3 + way1 * 5, Math.cos(k * 1.7) * 0.3);
          m.scale.setScalar(0.5 + way1 * 1.9);
          ((m as Mesh).material as MeshBasicMaterial).opacity = (heat > 0 ? 0.28 : 0.12) * (1 - way1);
        });
      });
    }
  };
}
