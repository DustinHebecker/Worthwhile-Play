import { Box3, Mesh, MeshBasicMaterial, type Group } from 'three';
import { describe, expect, it } from 'vitest';
import { Batch } from '@wp/scene3d/batch';
import { buildPlane } from '../src/gfx/plane';
import { addGround, addPilot, addPlants, addThings } from '../src/gfx/scenery';
import { length, sub, type Vec3 } from '../src/math';
import { distanceTo } from '../src/solids';
import { bridges } from '../src/places/bridges';
import { PLANE_IDS, planeOf } from '../src/planes';

const flat = new MeshBasicMaterial();
const triangles = (g: Group): number => {
  let n = 0;
  g.traverse((o) => {
    if (o instanceof Mesh) n += (o.geometry.index?.count ?? o.geometry.getAttribute('position').count) / 3;
  });
  return n;
};
const built = (fill: (b: Batch) => void): Group => {
  const b = new Batch();
  fill(b);
  return b.meshes(() => flat);
};

describe('scenery', () => {
  it('stays within its budget of triangles', () => {
    const all = (rich: boolean) => triangles(built((b) => (addGround(b, bridges, rich), addThings(b, bridges.things, rich), addPlants(b, bridges, rich), addPilot(b, bridges))));
    expect(all(false)).toBeLessThan(90_000);
    expect(all(true)).toBeLessThan(260_000);
  });
  it('draws bridges where one hits them', () => {
    // Every corner drawn for an arch, a box or a bar lies on (or within a hand of) its solid.
    for (const t of bridges.things.filter((x) => !x.draw)) {
      const g = built((b) => addThings(b, [t], true));
      g.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        const pos = o.geometry.getAttribute('position');
        for (let i = 0; i < pos.count; i += 7) {
          const p: Vec3 = [pos.getX(i), -pos.getZ(i), pos.getY(i)];
          // The middle of a flat end lies inside the solid's rounded one.
          if (t.solid.kind === 'bar' && Math.min(length(sub(p, t.solid.a)), length(sub(p, t.solid.b))) < 0.01) continue;
          expect(Math.abs(distanceTo(t.solid, p))).toBeLessThan(0.6);
        }
      });
    }
  });
});

describe('aircraft', () => {
  it('are as large as their data say, nose forward', () => {
    for (const id of PLANE_IDS) {
      const s = planeOf(id);
      const m = buildPlane(s, 0xff0000, () => flat);
      const box = new Box3().setFromObject(m.root);
      expect(box.max.z - box.min.z).toBeLessThan(s.span * 1.06);
      expect(box.max.z - box.min.z).toBeGreaterThan(s.span * 0.96);
      expect(box.max.x - box.min.x).toBeGreaterThan(s.long * 0.93);
      expect(box.max.x - box.min.x).toBeLessThan(s.long * 1.15);
      // The flying wing is pushed, all others are pulled.
      expect(Math.sign(m.propeller.position.x), id).toBe(id === 'wing' ? -1 : 1);
      expect(triangles(m.root)).toBeLessThan(9000);
    }
  });
});
