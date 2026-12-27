/** Flames and smoke (drawn only): tongues that lick up and dark puffs that rise and thin out. With reduced motion they stand still. */
import { Color, Group, IcosahedronGeometry, InstancedMesh, LatheGeometry, MeshBasicMaterial, MeshLambertMaterial, Object3D, Vector2 } from 'three';
import type { Fire } from '../environments';
import { hash } from '@wp/scene3d/textures';

const TONGUES = 7;
const PUFFS = 9;
/** Seconds a puff of smoke takes to its top. */
const RISING = 3.6;
/** Flickers a second: slow enough not to flash. */
const LICKS = 1.3;

export interface Fires {
  readonly group: Group;
  update(time: number): void;
  dispose(): void;
}

/** Null where nothing burns. */
export function createFires(fires: readonly Fire[]): Fires | null {
  if (!fires.length) return null;
  const drop = new LatheGeometry([[0, 0], [0.32, 0.08], [0.42, 0.24], [0.33, 0.5], [0.14, 0.8], [0, 1]].map(([r, y]) => new Vector2(r, y)), 9);
  const ball = new IcosahedronGeometry(0.5, 1);
  const hot = new MeshBasicMaterial({ transparent: true, opacity: 0.88, depthWrite: false });
  const grey = new MeshLambertMaterial({ transparent: true, opacity: 0.34, depthWrite: false });
  const flames = new InstancedMesh(drop, hot, fires.length * TONGUES);
  const smoke = new InstancedMesh(ball, grey, fires.length * PUFFS);
  const spot = new Object3D();
  const colours = [0xf2541c, 0xf9a01e, 0xffe06a].map((c) => new Color(c));
  fires.forEach((_, f) => {
    for (let i = 0; i < TONGUES; i++) flames.setColorAt(f * TONGUES + i, colours[i < 3 ? 0 : i < 5 ? 1 : 2] as Color);
    for (let i = 0; i < PUFFS; i++) smoke.setColorAt(f * PUFFS + i, new Color(0x2c2c2e).lerp(new Color(0x77777a), hash(i, 3, f)));
  });
  smoke.renderOrder = 3;
  flames.renderOrder = 4;
  const group = new Group();
  group.add(flames, smoke);
  return {
    group,
    update(time) {
      fires.forEach(({ x, y, z, size }, f) => {
        for (let i = 0; i < TONGUES; i++) {
          // The inner tongues are smaller and lighter.
          const small = i < 3 ? 1 : i < 5 ? 0.72 : 0.46;
          const a = hash(i, 1, f) * 6.28;
          const lick = Math.sin(time * 2 * Math.PI * LICKS * (0.8 + hash(i, 2, f) * 0.4) + i * 2.1);
          spot.position.set(x + Math.cos(a) * size * 0.3 * small, z, -(y + Math.sin(a) * size * 0.3 * small));
          spot.rotation.set(0.1 * lick, a, 0.09 * Math.sin(time * 3 + i));
          spot.scale.set(size * small * (0.86 - 0.08 * lick), size * small * (1.25 + 0.22 * lick), size * small * (0.86 - 0.08 * lick));
          spot.updateMatrix();
          flames.setMatrixAt(f * TONGUES + i, spot.matrix);
        }
        for (let i = 0; i < PUFFS; i++) {
          const run = (i / PUFFS + time / RISING) % 1;
          const wide = size * (0.35 + 1.25 * run) * Math.sin(Math.PI * Math.min(1, 0.12 + run * 0.9));
          spot.position.set(x + size * (0.9 * run * run + 0.14 * Math.sin(i * 2.4 + time)), z + size * (0.75 + 3.4 * run), -(y + size * 0.2 * Math.sin(i * 1.7 + time * 0.7)));
          spot.rotation.set(i, i * 2, 0);
          spot.scale.setScalar(Math.max(0.001, wide));
          spot.updateMatrix();
          smoke.setMatrixAt(f * PUFFS + i, spot.matrix);
        }
      });
      flames.instanceMatrix.needsUpdate = true;
      smoke.instanceMatrix.needsUpdate = true;
      flames.computeBoundingSphere();
      smoke.computeBoundingSphere();
    },
    dispose() {
      for (const o of [flames, smoke, drop, ball, hot, grey]) o.dispose();
    }
  };
}
