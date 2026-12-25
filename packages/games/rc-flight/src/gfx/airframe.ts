/** Builds an aircraft from its `Airframe`: hulls, lofted surfaces with moving parts, engines, propellers, wheels. */
import { BoxGeometry, Group, Matrix4, Vector3, type BufferGeometry, type Material } from 'three';
import { bar, Batch, drum, hull, softBox } from '@wp/scene3d/batch';
import type { Look } from '@wp/scene3d/textures';
import type { Airframe, Surface, Tint } from '../airframes';
import { addPropeller, type PlaneModel } from './plane';

/** A smooth piece of a surface between two shares of its span, from `front` to `back` of its depth. `side` mirrors it. */
function loft(s: Surface, side: number, k0: number, k1: number, front: number, back: number): BufferGeometry {
  const [dx, dy, dz] = s.to;
  const long = Math.hypot(dy, dz);
  const depth = (k: number) => s.root + (s.tip - s.root) * k;
  const t = (s.thick ?? 0.1) / 2;
  const rib = (k: number) => ({ x: long * k, lo: -t * depth(k), hi: t * depth(k) * 1.1, half: (depth(k) * (back - front)) / 2, p: 2.5 });
  const middle = (k: number) => s.at[0] + dx * k - depth(k) * ((front + back) / 2);
  const slope = (middle(k1) - middle(k0)) / (long * (k1 - k0));
  const g = hull([rib(k0), rib((k0 + k1) / 2), rib(k1)], 14);
  // Local x runs along the span, y is its upper side, z across.
  const [oy, oz] = [dy / long, dz / long];
  g.applyMatrix4(new Matrix4().set(slope, 0, -side, middle(k0) - slope * long * k0, oy, oz, 0, s.at[1], side * oz, -side * oy, 0, side * s.at[2], 0, 0, 0, 1));
  return g;
}
/** Point on a surface at a share of span and depth. */
function on(s: Surface, side: number, k: number, back: number): Vector3 {
  return new Vector3(s.at[0] + s.to[0] * k - (s.root + (s.tip - s.root) * k) * back, s.at[1] + s.to[1] * k, side * (s.at[2] + s.to[2] * k));
}

export function buildFrame(f: Airframe, paint: number, make: (look: Look) => Material): PlaneModel {
  const root = new Group();
  const b = new Batch();
  const tint: Readonly<Record<Tint, number>> = { paint, light: 0xf3f2ec, grey: 0xb4bcc2, dark: 0x2b3036 };
  b.add(hull([...f.body]), 'gloss', tint[f.bodyColour]);
  if (f.belly) b.add(hull([...f.belly]), 'gloss', f.bodyColour === 'paint' ? tint.light : paint);
  b.add(hull([...f.glass]), 'glass', 0x36536b);
  const moving: { readonly group: Group; readonly by: 'roll' | 'pitch' | 'yaw'; readonly side: number }[] = [];
  /** A part that turns about the line from `a` to `c`. */
  const hinge = (g: BufferGeometry, a: Vector3, c: Vector3, colour: number, by: 'roll' | 'pitch' | 'yaw', side: number) => {
    const z = c.clone().sub(a).normalize();
    const x = new Vector3(1, 0, 0).addScaledVector(z, -z.x).normalize();
    const y = z.clone().cross(x);
    const frame = new Matrix4().makeBasis(x, y, z).setPosition(a);
    g.applyMatrix4(frame.clone().invert());
    const holder = new Group();
    frame.decompose(holder.position, holder.quaternion, holder.scale);
    const p = new Batch();
    p.add(g, 'gloss', colour);
    const group = new Group();
    group.add(p.meshes(make));
    holder.add(group);
    root.add(holder);
    moving.push({ group, by, side });
  };
  for (const s of f.surfaces)
    for (const side of s.single ? [1] : [-1, 1]) {
      const colour = tint[s.colour];
      if (s.all) {
        hinge(loft(s, side, 0, 1, 0, 1), on(s, side, 0, 0.45), on(s, side, 0, 0.45).add(new Vector3(0, 0, side)), colour, s.all, side);
        continue;
      }
      if (!s.flap) {
        b.add(loft(s, side, 0, 1, 0, 1), 'gloss', colour);
        continue;
      }
      const { from, to, share, by } = s.flap;
      if (from > 0) b.add(loft(s, side, 0, from, 0, 1), 'gloss', colour);
      b.add(loft(s, side, from, to, 0, 1 - share), 'gloss', colour);
      if (to < 1) b.add(loft(s, side, to, 1, 0, 1), 'gloss', s.colour === 'paint' ? tint.light : paint);
      hinge(loft(s, side, from, to, 1 - share, 1), on(s, side, from, 1 - share), on(s, side, to, 1 - share), s.colour === 'paint' ? tint.grey : paint, by, side);
      // Marks on the main wing: two bars on the left, one on the right, dark ones below.
      if (by !== 'roll') continue;
      const mark = (k: number, up: number, tone: number) => {
        const p = on(s, side, k, 0.42);
        const depth = s.root + (s.tip - s.root) * k;
        b.add(softBox(depth * 0.5, 0.004, 0.028, 0.001), 'gloss', tone, { at: [p.x, p.y + up * depth * (s.thick ?? 0.1) * 0.56, p.z] });
      };
      for (const k of side < 0 ? [0.4, 0.5] : [0.45]) mark(k, 1, s.colour === 'paint' ? tint.light : paint);
      for (const k of [0.3, 0.5]) mark(k, -1, 0x2f4a63);
    }
  /** Parts that turn up with the thrust. */
  const tilting: Group[] = [];
  const pivot = (x: number, y: number, z: number): Group => {
    const g = new Group();
    g.position.set(x, y, z);
    root.add(g);
    tilting.push(g);
    return g;
  };
  for (const p of f.pods)
    for (const side of p.single ? [1] : [-1, 1]) {
      if (p.tilts) {
        const own = new Batch();
        own.add(hull([...p.ribs], 18), 'gloss', tint[p.colour]);
        pivot(p.at[0], p.at[1], side * p.at[2]).add(own.meshes(make));
        continue;
      }
      b.within({ at: [p.at[0], p.at[1], side * p.at[2]] }, () => {
        b.add(hull([...p.ribs], 14), 'gloss', tint[p.colour]);
        if (!p.jet) return;
        const [last, first] = [p.ribs[p.ribs.length - 1]!, p.ribs[0]!];
        b.add(drum(last.half * 0.82, 0.004, 20), 'rubber', tint.dark, { at: [last.x + 0.001, 0, 0], turn: [0, 0, Math.PI / 2] });
        b.add(drum(first.half * 0.8, 0.02, 16), 'metal', 0x6b7278, { at: [first.x - 0.006, 0, 0], turn: [0, 0, Math.PI / 2] });
        // Pylon to the wing above.
        b.add(softBox(0.12, 0.05, 0.012, 0.003), 'gloss', tint.grey, { at: [-0.03, last.half + 0.012, 0] });
      });
    }
  for (const [from, to, y, z] of f.windows ?? []) for (const side of [-1, 1]) for (let x = from; x <= to; x += 0.036) b.add(new BoxGeometry(0.014, 0.017, 0.004), 'rubber', 0x2c3f50, { at: [x, y, side * z] });
  for (const [a, c] of f.struts ?? []) for (const side of [-1, 1]) b.add(bar([a[0], a[1], side * a[2]], [c[0], c[1], side * c[2]], 0.007), 'metal', 0xc9ced3);
  const legs = new Group();
  const under = new Batch();
  for (const [x, z] of f.wheels)
    for (const side of z === 0 ? [1] : [-1, 1]) {
      under.add(bar([x, -0.05, side * z], [x, -0.165, side * z], 0.006), 'metal', 0x9aa1a8);
      for (const o of [-0.013, 0.013]) under.add(drum(0.028, 0.014, 14), 'rubber', tint.dark, { at: [x, -0.17, side * z + o], turn: [Math.PI / 2, 0, 0] });
    }
  if (f.wheels.length) legs.add(under.meshes(make));
  root.add(legs, b.meshes(make));
  const props = f.props.flatMap((p) => (p.single ? [1] : [-1, 1]).map((side) => {
    const o = { r: p.r, blades: p.blades, push: p.push === true };
    return p.tilts === undefined ? addPropeller(root, make, [p.at[0], p.at[1], side * p.at[2]], o) : addPropeller(pivot(p.at[0] - p.tilts, p.at[1], side * p.at[2]), make, [p.tilts, 0, 0], o);
  }));
  // The fan's opening with its raised lid, seen only while it hovers.
  const fan = new Group();
  if (f.fan) {
    const [x, y, radius] = f.fan;
    const own = new Batch();
    own.add(drum(radius, 0.006, 24), 'rubber', tint.dark, { at: [x, y + 0.004, 0] });
    for (let i = 0; i < 6; i++) own.add(softBox(radius * 1.8, 0.004, 0.012, 0.001), 'metal', 0x6b7278, { at: [x, y + 0.008, 0], turn: [0, (i / 6) * Math.PI, 0] });
    own.add(softBox(0.008, radius * 1.7, radius * 2, 0.003), 'gloss', paint, { at: [x - radius * 1.25, y + radius * 0.75, 0], turn: [0, 0, 0.45] });
    fan.add(own.meshes(make));
    root.add(fan);
  }
  fan.visible = false;
  return {
    root,
    spin: props.map((p) => p.propeller),
    discs: props.map((p) => p.disc),
    move(roll, pitch, yaw, tilt = 0, wheels = 1) {
      // The legs slide up into the hull and get shorter on the way.
      legs.visible = wheels > 0.03;
      legs.scale.y = 0.35 + 0.65 * wheels;
      legs.position.y = 0.06 * (1 - wheels);
      for (const g of tilting) g.rotation.z = (tilt * Math.PI) / 2;
      fan.visible = tilt > 0.02;
      // Every hinge line runs from root to tip, so left and right turn the other way round.
      for (const m of moving) m.group.rotation.z = m.by === 'roll' ? -roll * 0.4 : m.by === 'pitch' ? -pitch * 0.4 * m.side : yaw * 0.4;
    }
  };
}
