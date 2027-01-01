/** What moves by itself: trains, swinging loads, presses, floating things (`movers.ts` says where), and foam that runs with moving water. */
import type { Mesh } from 'three';
import { Box3, DoubleSide, Group, InstancedMesh, Matrix4, MeshBasicMaterial, PlaneGeometry, Quaternion, Vector3, type Material } from 'three';
import type { MoverLook } from '../environments';
import type { Ride } from '../environments/types';
import { moverOn, steepness } from '../movers';
import { type CompiledTrack, type Vec2 } from '../track';
import { bar, Batch } from '@wp/scene3d/batch';
import { hash, type Look } from '@wp/scene3d/textures';
import { waterAt } from './makeshift';
import { addProps } from './props';

const UP = new Vector3(0, 1, 0);

/** Does the way from `a` to `b` lead through the box, or start less than `room` from it? */
export function between(box: Box3, a: Vector3, b: Vector3, room: number): boolean {
  if (box.distanceToPoint(a) < room) return true;
  let [near, far] = [0, 1];
  for (const k of ['x', 'y', 'z'] as const) {
    const d = b[k] - a[k];
    if (Math.abs(d) < 1e-9) {
      if (a[k] < box.min[k] || a[k] > box.max[k]) return false;
      continue;
    }
    const [p, q] = [(box.min[k] - a[k]) / d, (box.max[k] - a[k]) / d];
    near = Math.max(near, Math.min(p, q));
    far = Math.min(far, Math.max(p, q));
  }
  return near <= far;
}

/** So near to the camera a thing fills the picture, m. */
const CLOSE = 0.35;

/** The moving things of a track; `update` sets them where they are at a race clock in ticks (fractions allowed). */
export function createMovers(track: CompiledTrack, looks: readonly MoverLook[], material: (look: Look) => Material, thin: (full: Material) => Material = (m) => m): { readonly group: Group; update(tick: number): void; clear(eye: Vector3, spots: readonly Vector3[]): void } {
  const group = new Group();
  const seen: { readonly g: Group; readonly box: Box3; readonly sheets: readonly { readonly mesh: Mesh; readonly full: Material }[]; hidden: boolean }[] = [];
  const all = track.movers.map((def, k) => {
    const look = looks[k];
    const parts = def.parts.map((_, i) => {
      const b = new Batch();
      addProps(b, look?.parts[i % Math.max(1, look.parts.length)] ?? []);
      const g = b.meshes(material);
      group.add(g);
      seen.push({ g, box: new Box3().setFromObject(g), sheets: g.children.map((o) => ({ mesh: o as Mesh, full: (o as Mesh).material as Material })), hidden: false });
      return g;
    });
    let rope: Mesh | Group | undefined;
    if (look?.hang) {
      const b = new Batch();
      b.add(bar([0, 0, 0], [0, 1, 0], look.hang.size, 8), 'metal', look.hang.colour);
      rope = b.meshes(material);
      group.add(rope);
    }
    return { def, look, parts, rope };
  });
  const to = new Vector3();
  const local = new Vector3();
  const [from, spot] = [new Vector3(), new Vector3()];
  /** A point as the thing sees it: things only turn about the vertical. */
  const inside = (g: Group, p: Vector3, out: Vector3) => {
    local.copy(p).sub(g.position);
    const [c, s] = [Math.cos(g.rotation.y), Math.sin(g.rotation.y)];
    return out.set(local.x * c - local.z * s, local.y, local.x * s + local.z * c);
  };
  return {
    group,
    // What comes between the camera and the car, or right in front of the camera, turns as clear as glass (its shadow stays).
    clear(eye, spots) {
      for (const o of seen) {
        inside(o.g, eye, from);
        const hidden = !o.box.isEmpty() && spots.some((p) => between(o.box, from, inside(o.g, p, spot), CLOSE));
        if (hidden === o.hidden) continue;
        o.hidden = hidden;
        for (const { mesh, full } of o.sheets) mesh.material = hidden ? thin(full) : full;
      }
    },
    update(tick) {
      for (const { def, look, parts, rope } of all)
        moverOn(track, def, tick).forEach((p, i) => {
          const g = parts[i];
          if (!g) return;
          g.position.set(p.x, p.z, -p.y);
          if (!look?.still) g.rotation.set(0, Math.atan2(p.dir[1], p.dir[0]), look?.tips ? steepness(def, p.x, p.y) : 0, 'YXZ');
          if (i > 0 || !rope || !look?.hang) return;
          const [x, y, z] = look.hang.from;
          rope.position.set(p.x, p.z + look.hang.at, -p.y);
          to.set(x, z, -y).sub(rope.position);
          rope.scale.set(1, to.length(), 1);
          rope.quaternion.setFromUnitVectors(UP, to.normalize());
        });
    }
  };
}

/** How far a thing on a rope has come, 0 … 1: it sets off and arrives gently and rests at both ends. */
export function alongRide(ride: Pick<Ride, 'period' | 'phase'>, tick: number): number {
  const round = tick / ride.period + (ride.phase ?? 0);
  const f = round - Math.floor(round);
  // There in the first half, back in the second, with a rest of a tenth of the round at each end.
  const go = Math.max(0, Math.min(1, ((f < 0.5 ? f : 1 - f) - 0.05) / 0.4));
  return go * go * (3 - 2 * go);
}

/** Things that travel on ropes, drawn only; `update` sets them where they are at a race clock in ticks. */
export function createRides(rides: readonly Ride[], material: (look: Look) => Material): { readonly group: Group; update(tick: number): void } {
  const group = new Group();
  const all = rides.map((ride) => {
    const b = new Batch();
    addProps(b, ride.parts);
    const thing = b.meshes(material);
    group.add(thing);
    if (!ride.rope) return { ride, thing, rope: undefined };
    const r = new Batch();
    r.add(bar([0, 0, 0], [0, 1, 0], 0.02, 5), 'fabric', ride.rope.colour);
    const rope = r.meshes(material);
    group.add(rope);
    return { ride, thing, rope };
  });
  return {
    group,
    update(tick) {
      for (const { ride, thing, rope } of all) {
        const f = alongRide(ride, tick);
        const [x, y, z] = [0, 1, 2].map((k) => (ride.from[k] as number) + ((ride.to[k] as number) - (ride.from[k] as number)) * f) as [number, number, number];
        thing.position.set(x, z, -y);
        if (!rope || !ride.rope) continue;
        rope.position.set(x, z + ride.rope.at, -y);
        rope.scale.set(1, Math.max(0.01, ride.rope.top - z - ride.rope.at), 1);
      }
    }
  };
}

/** A hanging bridge: `rise` says how far each point goes up at the most; one side does while the other goes down. Returns how to set it. */
export function leaning(mesh: Mesh, sway: { readonly period: number; readonly rise: (x: number, y: number) => number }): (tick: number) => void {
  const pos = mesh.geometry.getAttribute('position');
  const base = Float32Array.from({ length: pos.count }, (_, k) => pos.getY(k));
  const rise = Float32Array.from({ length: pos.count }, (_, k) => sway.rise(pos.getX(k), -pos.getZ(k)));
  return (tick) => {
    const f = Math.sin((2 * Math.PI * tick) / sway.period);
    for (let k = 0; k < pos.count; k++) pos.setY(k, (base[k] as number) + (rise[k] as number) * f);
    pos.needsUpdate = true;
  };
}

/** Streaks of foam on running water and round whirls: they show where it pushes, and how fast. Null without moving water. */
export function createStreaks(track: CompiledTrack): { readonly mesh: InstancedMesh; update(time: number): void } | null {
  const m = track.centre.length;
  const wet = track.flow.map((v, i) => (Math.abs(v) > 0.05 ? i : -1)).filter((i) => i >= 0);
  const perWhirl = 26;
  const n = Math.floor(wet.length * 0.7) + track.whirls.length * perWhirl;
  if (!n) return null;
  const mesh = new InstancedMesh(new PlaneGeometry(0.34, 0.035).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false, side: DoubleSide }), n);
  mesh.frustumCulled = false;
  const at = new Vector3();
  const turn = new Quaternion();
  const size = new Vector3();
  const matrix = new Matrix4();
  return {
    mesh,
    update(time) {
      let k = 0;
      for (; k < n - track.whirls.length * perWhirl; k++) {
        const start = wet[Math.floor(hash(k, 1, 61) * wet.length)] as number;
        const v = track.flow[start] as number;
        // Each runs a metre and a half with the water and starts again.
        const run = (hash(k, 2, 61) + (time * Math.abs(v)) / 1.5) % 1;
        const s = start + run * 15 * Math.sign(v);
        const i = ((Math.round(s) % m) + m) % m;
        const [c, t] = [track.centre[i] as Vec2, track.tangent[i] as Vec2];
        const off = (hash(k, 3, 61) * 2 - 1) * (track.half[i] as number) * 0.85;
        const f = s - Math.round(s);
        at.set(c[0] - t[1] * off + t[0] * f * 0.1, waterAt(track, i, off) + 0.016, -(c[1] + t[0] * off + t[1] * f * 0.1));
        turn.setFromAxisAngle(UP, Math.atan2(t[1], t[0]));
        size.setScalar(track.flow[i] === 0 ? 0 : Math.sin(Math.PI * run) * (0.6 + hash(k, 4, 61) * 0.7));
        mesh.setMatrixAt(k, matrix.compose(at, turn, size));
      }
      track.whirls.forEach((w, q) => {
        for (let j = 0; j < perWhirl; j++, k++) {
          const run = (hash(j, 5, q) + time * 0.22) % 1;
          const d = w.r * (1 - 0.88 * run);
          const a = hash(j, 6, q) * 6.28 + Math.sign(w.spin) * (time * 0.8 + run * run * 7);
          const i = nearSample(track, w.x, w.y);
          at.set(w.x + Math.cos(a) * d, waterAt(track, i, 0) + 0.02, -(w.y + Math.sin(a) * d));
          turn.setFromAxisAngle(UP, a + (Math.PI / 2) * Math.sign(w.spin));
          size.setScalar(Math.sin(Math.PI * run) * (0.7 + hash(j, 7, q) * 0.7));
          mesh.setMatrixAt(k, matrix.compose(at, turn, size));
        }
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
}

const nearSample = (track: CompiledTrack, x: number, y: number): number => {
  let best = 0;
  track.centre.forEach((c, i) => {
    const b = track.centre[best] as Vec2;
    if ((c[0] - x) ** 2 + (c[1] - y) ** 2 < (b[0] - x) ** 2 + (b[1] - y) ** 2) best = i;
  });
  return best;
};
