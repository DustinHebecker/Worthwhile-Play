import { Box3, Mesh, MeshBasicMaterial, type Group } from 'three';
import { describe, expect, it } from 'vitest';
import { Batch } from '@wp/scene3d/batch';
import { buildPlane } from '../src/gfx/plane';
import { addGround, addPilot, addPlants, addRock, addStrips, addThings } from '../src/gfx/scenery';
import { length, sub, type Vec3 } from '../src/math';
import { distanceTo } from '../src/solids';
import { PLACE_IDS, placeOf } from '../src/rules';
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
    for (const place of PLACE_IDS.map(placeOf)) {
      const all = (rich: boolean) => triangles(built((b) => (addGround(b, place, rich), addRock(b, place), addThings(b, place.things, rich), addStrips(b, place, rich), addPlants(b, place, rich), addPilot(b, place))));
      expect(all(false), place.id).toBeLessThan(90_000);
      expect(all(true), place.id).toBeLessThan(260_000);
    }
  });
  it.each(PLACE_IDS)('draws %s where one hits it', (id) => {
    // Every corner drawn for an arch, a box or a bar lies on (or within a hand of) its solid.
    for (const t of placeOf(id).things.filter((x) => !x.draw)) {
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

it('the leaves of a palm hang about the ball one can hit', () => {
  for (const rich of [false, true]) {
    const box = new Box3().setFromObject(built((b) => addThings(b, [{ look: 'foliage', colour: 0x5f9a48, draw: 'palm', solid: { kind: 'ball', at: [4, 7, 12], r: 3 } }], rich)));
    for (const [from, to, at] of [[box.min.x, box.max.x, 4], [box.min.z, box.max.z, -7]] as const) for (const far of [at - from, to - at]) expect(far / 3).toSatisfy((k: number) => k > 0.7 && k < 1.5);
    expect(box.min.y).toBeGreaterThan(12 - 3);
    expect(box.max.y).toBeLessThan(12 + 3);
  }
});

describe('aircraft', () => {
  it('are as large as their data say, nose forward', () => {
    for (const id of PLANE_IDS) {
      const s = planeOf(id);
      // The rotors' discs reach beyond the wing tips.
      const m = buildPlane(s, 0xff0000, () => flat);
      const box = new Box3().setFromObject(m.root);
      expect(box.max.z - box.min.z).toBeLessThan(s.span * (id === 'tiltrotor' ? 1.45 : 1.06));
      expect(box.max.z - box.min.z).toBeGreaterThan(s.span * 0.96);
      expect(box.max.x - box.min.x).toBeGreaterThan(s.long * 0.93);
      expect(box.max.x - box.min.x).toBeLessThan(s.long * 1.15);
      // The flying wing is pushed, all others with one propeller are pulled.
      if (m.spin.length === 1) expect(Math.sign(m.spin[0]!.position.x), id).toBe(id === 'wing' ? -1 : 1);
      expect(triangles(m.root)).toBeLessThan(11_000);
    }
  });
});
