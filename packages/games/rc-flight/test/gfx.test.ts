import { Box3, Group, Mesh, MeshBasicMaterial, Quaternion, Scene, Vector3, type BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { Batch } from '@wp/scene3d/batch';
import { buildPlane } from '../src/gfx/plane';
import { addGround, addPilot, addPlants, addRock, addStrips, addThings, dim, sortSunlit } from '../src/gfx/scenery';
import { length, sub, type Vec3 } from '../src/math';
import { hillAt } from '../src/place';
import { heightAt } from '../src/rock';
import { distanceTo } from '../src/solids';
import { itemAt, ITEM_KINDS, ITEMS, type Item } from '../src/cargo';
import { createLoads } from '../src/gfx/loads';
import { createMark, pillarAt } from '../src/gfx/mark';
import { createBlast, dustAt } from '../src/gfx/blast';
import { firesOf, newFlight, PLACE_IDS, placeOf, ringOf } from '../src/rules';
import { AIRFRAMES } from '../src/airframes';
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
  // One test for each place: building all of them takes long on a slow machine.
  it.each(PLACE_IDS)('of %s stays within its budget of triangles', (id) => {
    const place = placeOf(id);
    const all = (rich: boolean) => triangles(built((b) => (addGround(b, place, rich), addRock(b, place), addThings(b, place.things, rich), addStrips(b, place, rich), addPlants(b, place, rich), addPilot(b, place))));
    expect(all(false)).toBeLessThan(90_000);
    expect(all(true)).toBeLessThan(260_000);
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

describe('dripstones', () => {
  const corners = (rich: boolean, draw: string) =>
    placeOf('cave').things.filter((t) => t.draw === draw).map((t) => {
      const all: Vec3[] = [];
      built((b) => addThings(b, [t], rich)).traverse((o) => {
        if (!(o instanceof Mesh)) return;
        const pos = o.geometry.getAttribute('position');
        for (let i = 0; i < pos.count; i++) all.push([pos.getX(i), -pos.getZ(i), pos.getY(i)]);
      });
      return { t, all, s: t.solid as Extract<typeof t.solid, { kind: 'bar' }> };
    });
  it.each([false, true])('are drawn close to what one hits (rich: %s)', (rich) => {
    for (const draw of ['drip', 'pillar', 'stump', 'crystal'])
      for (const { all, s } of corners(rich, draw)) {
        expect(all.length).toBeGreaterThan(20);
        // Only a broad foot, and the thin tip of what hangs, reach farther out.
        const [low, high] = [Math.min(s.a[2], s.b[2]), Math.max(s.a[2], s.b[2])];
        for (const p of all.filter((q) => q[2] > low + (high - low) * 0.25 && q[2] < high - (high - low) * 0.25)) expect(distanceTo(s, p), draw).toBeLessThan(0.6);
      }
  });
  it('that stand are broken off, neither pointed like firs nor of even width with a round top', () => {
    const standing = corners(true, 'stump');
    expect(standing.length).toBeGreaterThan(80);
    // Its width at a height: the mean distance of the corners there from its middle line.
    const wide = (all: readonly Vec3[], s: { a: Vec3; b: Vec3 }, from: number, to: number) => {
      const near = all.filter((p) => p[2] >= s.a[2] + (s.b[2] - s.a[2]) * from && p[2] <= s.a[2] + (s.b[2] - s.a[2]) * to);
      return near.reduce((sum, p) => sum + distanceTo({ kind: 'bar', a: s.a, b: s.b, r: 0 }, p), 0) / near.length;
    };
    const ratios = standing.map(({ all, s }) => wide(all, s, 0.85, 1.1) / wide(all, s, 0, 0.3)).sort((p, q) => p - q);
    expect(ratios[0]).toBeGreaterThan(0.25);
    expect(ratios[Math.floor(ratios.length / 2)]).toBeLessThan(0.75);
    // The rim of its top is uneven.
    for (const { all, s } of standing) {
      const rim = all.filter((p) => p[2] > s.b[2] + s.r * 0.2).map((p) => p[2]);
      expect(Math.max(...rim) - Math.min(...rim)).toBeGreaterThan(s.r * 0.5);
    }
  });
  it('stand in groups of three or more of different heights', () => {
    const all = corners(false, 'stump').map(({ s }) => s);
    for (const s of all) {
      const group = all.filter((q) => Math.hypot(q.a[0] - s.a[0], q.a[1] - s.a[1]) < 6);
      expect(group.length, s.a.join()).toBeGreaterThanOrEqual(3);
      expect(new Set(group.map((q) => q.b[2].toFixed(1))).size).toBeGreaterThanOrEqual(3);
    }
  });
});

it('the sun reaches only what is not under rock, and no triangle is lost in sorting', () => {
  const cave = placeOf('cave');
  const box = (x: number, y: number, z: number) => ({ look: 'plaster', colour: 0xffffff, solid: { kind: 'box', at: [x, y, z], half: [0.5, 0.5, 0.5] } }) as const;
  const dark = [box(-80, -26, 4), box(90, 30, 6)];
  const lit = [box(-190, 0, 2), box(-20, -20, 80), box(6, 30, 8)];
  const mesh = (things: Parameters<typeof addThings>[1]) => {
    let g: BufferGeometry | undefined;
    built((b) => addThings(b, things, false)).traverse((o) => void (o instanceof Mesh && (g = o.geometry as BufferGeometry)));
    return g!;
  };
  const g = mesh([dark[0]!, lit[0]!, dark[1]!, lit[1]!, lit[2]!]);
  const sum = (a: ArrayLike<number>) => Array.from(a).reduce((s, v) => s + v, 0);
  const before = Object.values(g.attributes).map((a) => sum(a.array));
  const count = sortSunlit(g, cave);
  expect(count).toBe(3 * 36);
  expect(Object.values(g.attributes).map((a) => sum(a.array))).toEqual(before.map((v) => expect.closeTo(v, 1)));
  // Whole triangles, in their old order: first the three in the open.
  expect(Array.from(g.getAttribute('position').array.slice(0, count * 3))).toEqual(Array.from(mesh(lit).getAttribute('position').array));
  expect(Array.from(g.getAttribute('normal').array.slice(count * 3))).toEqual(Array.from(mesh(dark).getAttribute('normal').array));
  const other = mesh(dark);
  expect(sortSunlit(other, placeOf('halls'))).toBe(other.getAttribute('position').count);
});

it('the top of the hill keeps its colours and the sun, roof and floor of the caves do not', () => {
  const cave = placeOf('cave');
  const parts = (part: 'cave' | 'top') => {
    const all: BufferGeometry[] = [];
    built((b) => addRock(b, cave, part)).traverse((o) => void (o instanceof Mesh && all.push(o.geometry as BufferGeometry)));
    return all;
  };
  // Trees and stones on the hill: none of them is taken for something in a cave.
  const [x, y] = [-20, -20];
  const top = hillAt(cave, x, y, 99)!;
  const tree = { look: 'wood', colour: 0x8a6a48, solid: { kind: 'bar', a: [x, y, top - 0.4], b: [x, y, top + 4], r: 0.2 } } as const;
  built((b) => addThings(b, [tree], false)).traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const g = o.geometry as BufferGeometry;
    const before = Array.from(g.getAttribute('color').array);
    dim(g, cave);
    expect(Array.from(g.getAttribute('color').array)).toEqual(before);
    expect(sortSunlit(g, cave)).toBe(g.getAttribute('position').count);
  });
  expect(parts('top')).toHaveLength(1);
  const up = parts('top')[0]!.getAttribute('normal');
  for (let i = 0; i < up.count; i += 50) expect(up.getY(i)).toBeGreaterThanOrEqual(0);
  let [deep, lit] = [0, 0];
  for (const g of parts('cave')) {
    const [pos, col] = [g.getAttribute('position'), g.getAttribute('color')];
    const before = Array.from(col.array);
    dim(g, cave);
    for (let i = 0; i < pos.count; i++) {
      const p = [pos.getX(i), -pos.getZ(i)] as const;
      // Away from the mouths and the shaft: under more than two metres of rock.
      if (heightAt(cave.rock!, 'over', ...p)![0] - heightAt(cave.rock!, 'under', ...p)![0] < 2) continue;
      deep++;
      if (col.getX(i) === before[i * 3] && col.getZ(i) === before[i * 3 + 2]) lit++;
    }
    expect(sortSunlit(g, cave)).toBeLessThan(pos.count * 0.12);
  }
  expect(deep).toBeGreaterThan(5000);
  expect(lit).toBe(0);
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
      // A rotor reaches beyond nose and tail, too.
      expect(box.max.x - box.min.x).toBeLessThan(Math.max(s.long * 1.15, id === 'gyro' || s.rotor ? s.long * 0.5 + s.span * 1.3 : 0));
      // The flying wing and the gyroplane are pushed, all others with one propeller are pulled.
      if (m.spin.length === 1 && !s.rotor) expect(Math.sign(m.spin[0]!.position.x), id).toBe(['wing', 'gyro'].includes(id) ? -1 : 1);
      // What carries it turns on its own, without the motor.
      expect(m.rotors?.spin.length ?? 0, id).toBe((AIRFRAMES as Readonly<Record<string, (typeof AIRFRAMES)['gyro'] | undefined>>)[id]?.rotors?.reduce((sum, r) => sum + (r.single ? 1 : 2), 0) ?? 0);
      expect(triangles(m.root)).toBeLessThan(11_000);
    }
  });
});

describe('loads', () => {
  it('are drawn where they are, light enough, with a parachute only while they hang on one', () => {
    const scene = new Group();
    const view = createLoads(scene, () => flat);
    const s = newFlight({ seed: 1, plane: 'crane' });
    const all = ITEM_KINDS.map((kind, i) => itemAt(kind, [i * 3, 0, 2]));
    const show = (items: readonly Item[]) => view.show({ prev: { items, hoist: s.hoist }, cur: { items, hoist: s.hoist }, ring: ringOf(s), fires: firesOf(s), heat: [1], line: 'rope', inside: false, fits: items.map(() => true) }, 1, new Vector3(0, 5, 0), 3, false);
    show(all);
    const before = triangles(scene);
    expect(before).toBeLessThan(14_000);
    show(all.map((x, i) => (i === 0 ? { ...x, at: 'chute' } : x)));
    expect(triangles(scene)).toBeGreaterThan(before);
    show(all);
    // In the hatch of an aeroplane nothing is seen of it.
    const seen = (inside: boolean): number => {
      const hoist = { ...s.hoist, held: 2, pod: -1 };
      view.show({ prev: { items: all, hoist }, cur: { items: all, hoist }, ring: null, fires: [], heat: [], line: null, inside, fits: [] }, 1, new Vector3(0, 5, 0), 3, false);
      return scene.children.filter((c) => c instanceof Group && c.visible).length;
    };
    expect(seen(false) - seen(true)).toBe(1);
    // Sizes as the rules know them.
    for (const kind of ITEM_KINDS) {
      const one = new Group();
      createLoads(one, () => flat).show({ prev: { items: [itemAt(kind, [0, 0, 0])], hoist: s.hoist }, cur: { items: [itemAt(kind, [0, 0, 0])], hoist: s.hoist }, ring: null, fires: [], heat: [], line: null, inside: false, fits: [false] }, 1, new Vector3(0, 5, 0), 0, true);
      const size = new Box3().setFromObject(one.children.find((c) => c instanceof Group)!).getSize(new Vector3());
      const [x, y, z] = ITEMS[kind].half;
      for (const [drawn, known] of [[size.x, 2 * x], [size.z, 2 * y], [size.y, 2 * z]] as const) {
        expect(drawn, kind).toBeGreaterThan(known * 0.75);
        expect(drawn, kind).toBeLessThan(known + 0.16);
      }
    }
  });
});

describe('the pillar of light of a mission', () => {
  it('is full from afar, gone beside a small goal, and never comes back on the way in', () => {
    for (const r of [1.2, 1.9, 4, 14, 22, 34]) {
      expect(pillarAt(100, r)).toBe(1);
      expect(pillarAt(0, r)).toBe(0);
      expect(pillarAt(r + 1, r)).toBe(0);
      let last = 1;
      for (let far = 100; far >= 0; far -= 0.5) {
        const now = pillarAt(far, r);
        expect(now).toBeLessThanOrEqual(last);
        expect(last - now).toBeLessThan(0.1);
        last = now;
      }
    }
    // A terrace: gone from two radii and six metres on, full from thirty.
    expect(pillarAt(9.8, 1.9)).toBe(0);
    expect(pillarAt(20, 1.9)).toBeGreaterThan(0.4);
    expect(pillarAt(30, 1.9)).toBe(1);
  });
  it('fades in the picture together with its arrow, while the ring stays', () => {
    const scene = new Scene();
    const view = createMark(scene);
    const parts = () => scene.children[0]!.children.map((c) => c.visible);
    const glow = () => ((scene.children[0]!.children[0] as Mesh).material as MeshBasicMaterial).opacity;
    const show = (far: number, r: number) => view.show({ p: [0, 0, 0], r }, new Vector3(far, 20, 0), new Quaternion(), 0, true);
    show(60, 2);
    expect(parts()).toEqual([true, true, true, true, false]);
    expect(glow()).toBe(1);
    show(3, 2);
    expect(parts()).toEqual([false, true, true, false, false]);
    // What is to be filmed wears a frame instead.
    show(30, 0);
    expect(parts()).toEqual([false, false, false, false, true]);
    view.show(null, new Vector3(), new Quaternion(), 0, true);
    expect(scene.children[0]!.visible).toBe(false);
  });
});

describe('a blast', () => {
  it('leaves the rock until the button is pressed, then dust that is gone after seven seconds', () => {
    const scene = new Scene();
    const view = createBlast(scene);
    const [all] = scene.children;
    const seen = () => all!.children.map((c) => c.visible);
    const rock = { p: [1, 2, 3] as const, rock: 2, on: false };
    view.show(rock, 10, false);
    expect(seen().filter(Boolean)).toHaveLength(1);
    view.show({ ...rock, on: true }, 11, false);
    view.show({ ...rock, on: true }, 11.1, false);
    // Flash, dust and pieces, and no rock.
    expect(seen()[0]).toBe(false);
    expect(seen().filter(Boolean).length).toBeGreaterThan(30);
    // The flight's clock stands still in a pause: so does the dust.
    const before = JSON.stringify(all!.children.map((c) => c.position.toArray()));
    view.show({ ...rock, on: true }, 11.1, false);
    expect(JSON.stringify(all!.children.map((c) => c.position.toArray()))).toBe(before);
    view.show({ ...rock, on: true }, 18.5, false);
    expect(seen().some(Boolean)).toBe(false);
    view.show(null, 19, false);
    expect(all!.visible).toBe(false);
  });
  it('is calmer with reduced motion: no flash, fewer pieces; without a rock no pieces at all', () => {
    const count = (calm: boolean, rock: number): number => {
      const scene = new Scene();
      const view = createBlast(scene);
      view.show({ p: [0, 0, 0], rock, on: true }, 1, calm);
      view.show({ p: [0, 0, 0], rock, on: true }, 1.1, calm);
      return scene.children[0]!.children.filter((c) => c.visible).length;
    };
    expect(count(true, 2)).toBeLessThan(count(false, 2) - 10);
    expect(count(false, 0)).toBe(15);
    expect(dustAt(0)).toBe(0);
    expect(dustAt(0.5)).toBeGreaterThan(0.8);
    expect(dustAt(7)).toBe(0);
  });
});
