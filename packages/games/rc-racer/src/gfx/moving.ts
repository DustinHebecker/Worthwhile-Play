/** What moves by itself: trains, swinging loads, presses, floating things (`movers.ts` says where), and foam that runs with moving water. */
import type { Mesh} from 'three';
import { DoubleSide, Group, InstancedMesh, Matrix4, MeshBasicMaterial, PlaneGeometry, Quaternion, Vector3, type Material } from 'three';
import type { MoverLook } from '../environments';
import { moverAt } from '../movers';
import { type CompiledTrack, type Vec2 } from '../track';
import { bar, Batch } from '@wp/scene3d/batch';
import { hash, type Look } from '@wp/scene3d/textures';
import { waterAt } from './makeshift';
import { addProps } from './props';

const UP = new Vector3(0, 1, 0);

/** The moving things of a track; `update` sets them where they are at a race clock in ticks (fractions allowed). */
export function createMovers(track: CompiledTrack, looks: readonly MoverLook[], material: (look: Look) => Material): { readonly group: Group; update(tick: number): void } {
  const group = new Group();
  const all = track.movers.map((def, k) => {
    const look = looks[k];
    const parts = def.parts.map((_, i) => {
      const b = new Batch();
      addProps(b, look?.parts[i % Math.max(1, look.parts.length)] ?? []);
      const g = b.meshes(material);
      group.add(g);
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
  return {
    group,
    update(tick) {
      for (const { def, look, parts, rope } of all)
        moverAt(def, tick).forEach((p, i) => {
          const g = parts[i];
          if (!g) return;
          g.position.set(p.x, p.z, -p.y);
          if (!look?.still) g.rotation.y = Math.atan2(p.dir[1], p.dir[0]);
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
