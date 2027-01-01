// @vitest-environment jsdom
/** What came with the tree house and the car park: a bridge that sways, roads in storeys, flames, ways one flies into. */
import type { InstancedMesh, Mesh} from 'three';
import { Box3, Matrix4, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { Batch } from '@wp/scene3d/batch';
import { ENVIRONMENTS } from '../src/environments';
import { createFires } from '../src/gfx/fire';
import { addMakeshift } from '../src/gfx/makeshift';
import { leaning } from '../src/gfx/moving';
import { put } from '../src/gfx/props';
import { createMiniMap, levels } from '../src/minimap';
import { NO_INPUT } from '../src/physics';
import { layTrack, type Plan } from '../src/plan';
import { drawPreview } from '../src/preview';
import { step, trackById } from '../src/rules';
import { compileTrack, levelAt, swayAt } from '../src/track';
import { at, started } from './drive';

// Compiles every track there is: seconds here, far more under mutation instrumentation (ADR 0021).
vi.setConfig({ testTimeout: 120_000 });

const env = (id: string) => ENVIRONMENTS.find((e) => e.id === id)!;

describe('a hanging bridge', () => {
  const plan = (): Plan => ({ id: 'p', width: 2, gates: 8, start: [2, 0], corners: [[20, 0, 1], [20, 6, 1], [0, 6, 1], [0, 0, 1]], pads: [], sways: [[[6, 0], [10, 0], 0.2, 100]] });

  it('leans to and fro with the race clock, most in its middle, not at all where it is tied', () => {
    const t = compileTrack(layTrack(plan()));
    const [s] = t.sways;
    expect([s!.tan, s!.period]).toEqual([0.2, 100]);
    expect(s!.to - s!.from).toBeCloseTo(40, -0.5);
    const mid = (s!.from + s!.to) / 2;
    expect(swayAt(t, mid, 25)).toBeCloseTo(0.2, 9);
    expect(swayAt(t, mid, 75)).toBeCloseTo(-0.2, 9);
    expect(swayAt(t, mid, 50)).toBeCloseTo(0, 9);
    expect(swayAt(t, s!.from, 25)).toBe(0);
    expect(swayAt(t, s!.from + (s!.to - s!.from) / 4, 25)).toBeCloseTo(0.15, 9);
    for (const off of [s!.from - 1, s!.to, s!.to + 30]) expect(swayAt(t, off, 25)).toBe(0);
    expect(compileTrack(layTrack({ ...plan(), sways: [] })).sways).toEqual([]);
  });

  it('pushes a car to the side that is down: a car that only rolls on drifts to and fro', () => {
    const id = 'tree-house-5';
    const [s] = trackById(id).sways;
    const mid = Math.round((s!.from + s!.to) / 2);
    const drift = (tick: number): number => {
      // The race clock says how the bridge hangs. In the middle of the way, along the road.
      const r = step({ ...started(id, at(id, mid, 0, 2)), tick }, NO_INPUT);
      const [c, t] = [r.cars[0]!, trackById(id).tangent[mid]!];
      return -c.vx * t[1] + c.vy * t[0];
    };
    // Left up: off to the right, and the other way round.
    expect(drift(s!.period / 4)).toBeLessThan(-0.01);
    expect(drift((3 * s!.period) / 4)).toBeGreaterThan(0.01);
    expect(Math.abs(drift(s!.period / 2))).toBeLessThan(0.002);
  });

  it('is drawn the way it drives: the left edge up while the car is pushed to the right', () => {
    const place = env('tree-house');
    const track = trackById('tree-house-5');
    const glass = addMakeshift(new Batch(), { ...place, makeshift: place.makeshift! }, track, false);
    const hanging = glass.filter((g) => g.sway);
    expect(hanging).toHaveLength(1);
    const { batch, sway } = hanging[0]!;
    expect(sway!.period).toBe(track.sways[0]!.period);
    const mesh = batch.meshes(() => new MeshBasicMaterial()).children[0] as Mesh;
    const pos = mesh.geometry.getAttribute('position');
    const before = Array.from({ length: pos.count }, (_, k) => pos.getY(k));
    const lean = leaning(mesh, sway!);
    lean(sway!.period / 4);
    const mid = (track.sways[0]!.from + track.sways[0]!.to) >> 1;
    const [c, t] = [track.centre[mid]!, track.tangent[mid]!];
    let seen = 0;
    before.forEach((y, k) => {
      const [dx, dy] = [pos.getX(k) - c[0], -pos.getZ(k) - c[1]];
      if (Math.abs(dx * t[0] + dy * t[1]) > 0.5) return;
      const left = -dx * t[1] + dy * t[0];
      if (Math.abs(left) < 0.3) return;
      seen++;
      expect(Math.sign(pos.getY(k) - y)).toBe(Math.sign(left));
      expect(Math.abs(pos.getY(k) - y)).toBeCloseTo(Math.abs(left) * track.sways[0]!.tan, 1);
    });
    expect(seen).toBeGreaterThan(10);
    lean(0);
    before.forEach((y, k) => expect(pos.getY(k)).toBeCloseTo(y, 5));
  });
});

describe('a road in storeys', () => {
  it('is drawn on the map from the lowest to the highest, each lighter than the one below', () => {
    const track = trackById('car-park-5');
    const floors = levels(track);
    expect(floors).toHaveLength(4);
    const count = (d: string) => (d.match(/[ML]/g) ?? []).length;
    // Every stretch is there once: two edges, and as much ground between them.
    const m = track.centre.length;
    expect(floors.reduce((sum, f) => sum + count(f.area), 0)).toBeGreaterThan(m);
    expect(floors.reduce((sum, f) => sum + count(f.area), 0)).toBeLessThan(m * 1.05);
    for (const f of floors) expect(count(f.edges)).toBe(count(f.area));
    // The roof is the last one: the point where the accident is lies in it.
    const roof = track.left[1040]!;
    const near = (d: string) => Math.min(...[...d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => Math.hypot(Number(x) - roof[0], Number(y) + roof[1])));
    expect(near(floors[3]!.area)).toBeLessThan(0.2);
    expect(near(floors[0]!.area)).toBeGreaterThan(0.5);
    const map = createMiniMap(track, [0xffffff]).el;
    const areas = [...map.querySelectorAll('[data-level]')] as SVGElement[];
    expect(areas.map((a) => a.getAttribute('data-level'))).toEqual(['0', '1', '2', '3']);
    const light = areas.map((a) => parseInt(/#(\w\w)/.exec(a.getAttribute('style')!)![1]!, 16));
    expect(light).toEqual([...light].sort((a, b) => a - b));
    expect(new Set(light).size).toBe(4);
  });

  it('elsewhere the map stays as it was: one outline', () => {
    for (const id of ['street-4', 'kids-room-4']) expect(createMiniMap(trackById(id), [0xffffff]).el.querySelectorAll('[data-level]')).toHaveLength(0);
  });

  it('the picture of a place shows the road, not the crowns of the trees above it', () => {
    const el = drawPreview('tree-house-4');
    // Bushes on the ground are drawn, crowns are not.
    const crowns = env('tree-house-fourth').makeshift!.covers!.flatMap((c) => c.props).filter((p) => p.shape === 'bush');
    const bushes = env('tree-house-fourth').props.filter((p) => p.shape === 'bush' && !p.z);
    expect(crowns.length).toBeGreaterThan(20);
    const rounded = [...el.querySelectorAll('path')].filter((p) => p.getAttribute('d')!.includes('Q'));
    expect(rounded).toHaveLength(bushes.length);
  });
});

describe('fire', () => {
  const heights = (mesh: InstancedMesh, from: number, to: number) => {
    const m = new Matrix4();
    return Array.from({ length: to - from }, (_, i) => {
      mesh.getMatrixAt(from + i, m);
      return new Vector3().setFromMatrixPosition(m);
    });
  };

  it('nothing burns where nothing is on fire', () => {
    expect(createFires([])).toBeNull();
  });

  it('flames stand at their place, smoke rises above them and starts again', () => {
    const at = [{ x: 3, y: 5, z: 2, size: 0.5 }, { x: -4, y: 1, z: 0, size: 1 }];
    const fires = createFires(at)!;
    const [flames, smoke] = fires.group.children as [InstancedMesh, InstancedMesh];
    const [n, k] = [flames.count / 2, smoke.count / 2];
    for (const time of [0, 0.7, 12.3]) {
      fires.update(time);
      at.forEach(({ x, y, z, size }, f) => {
        for (const p of heights(flames, f * n, (f + 1) * n)) {
          expect(Math.hypot(p.x - x, -p.z - y)).toBeLessThan(size * 0.4);
          expect(p.y).toBeCloseTo(z, 6);
        }
        const puffs = heights(smoke, f * k, (f + 1) * k).map((p) => p.y - z);
        expect(Math.min(...puffs)).toBeGreaterThan(size * 0.7);
        expect(Math.max(...puffs)).toBeGreaterThan(size * 3);
        expect(Math.max(...puffs)).toBeLessThan(size * 4.3);
      });
    }
    // A tenth of a second later each puff is a little higher, but for the one that begins anew.
    fires.update(1);
    const before = heights(smoke, 0, k).map((p) => p.y);
    fires.update(1.1);
    expect(heights(smoke, 0, k).filter((p, i) => p.y > before[i]!)).toHaveLength(k - before.filter((y, i) => heights(smoke, i, i + 1)[0]!.y < y).length);
    expect(heights(smoke, 0, k).filter((p, i) => p.y > before[i]!).length).toBeGreaterThanOrEqual(k - 1);
    fires.dispose();
  });

  it('flickers gently: no tongue changes its height by more than half', () => {
    const fires = createFires([{ x: 0, y: 0, z: 0, size: 1 }])!;
    const flames = fires.group.children[0] as InstancedMesh;
    const tall = Array.from({ length: flames.count }, () => [] as number[]);
    const m = new Matrix4();
    const size = new Vector3();
    for (let i = 0; i < 60; i++) {
      fires.update(i / 30);
      tall.forEach((list, k) => {
        flames.getMatrixAt(k, m);
        list.push(size.setFromMatrixScale(m).y);
      });
    }
    for (const list of tall) {
      expect(Math.max(...list) / Math.min(...list)).toBeLessThan(1.5);
      expect(Math.max(...list) / Math.min(...list)).toBeGreaterThan(1.2);
    }
  });
});

describe('trunks', () => {
  const build = (shape: 'trunk' | 'hollow') => {
    const b = new Batch();
    put(b, { shape, x: 0, y: 0, w: 3, d: 3, h: 6, colour: 0x7d5f42 }, 1);
    const g = b.meshes(() => new MeshBasicMaterial());
    g.updateMatrixWorld(true);
    return g;
  };
  const blocked = (g: ReturnType<typeof build>, z: number, off: number, along: 'x' | 'z') => {
    const ray = along === 'x' ? new Raycaster(new Vector3(-5, z, off), new Vector3(1, 0, 0)) : new Raycaster(new Vector3(off, z, -5), new Vector3(0, 0, 1));
    return ray.intersectObject(g, true).length > 0;
  };

  it('a hollow one has a way through it along x with an arch over it, a solid one has none', () => {
    const [hollow, solid] = [build('hollow'), build('trunk')];
    for (const off of [0, 0.5, -0.5]) {
      expect(blocked(hollow, 0.3, off, 'x')).toBe(false);
      expect(blocked(solid, 0.3, off, 'x')).toBe(true);
    }
    // Higher in the middle than at its sides, and wood above and beside it.
    expect(blocked(hollow, 1.8, 0, 'x')).toBe(false);
    expect(blocked(hollow, 1.8, 0.6, 'x')).toBe(true);
    expect(blocked(hollow, 2.5, 0, 'x')).toBe(true);
    for (const z of [0.3, 2.5]) expect(blocked(hollow, z, 0, 'z')).toBe(true);
    for (const g of [hollow, solid]) {
      const box = new Box3().setFromObject(g);
      expect(box.max.y).toBeCloseTo(6, 5);
      expect(box.min.y).toBeCloseTo(0, 5);
      expect(box.max.x).toBeGreaterThan(1.3);
      expect(box.max.x).toBeLessThan(2.1);
    }
  });
});

describe('ways one flies into', () => {
  it('a car that drops through the gap in the railing has passed the gate at the edge, and goes on below', () => {
    const id = 'car-park-5';
    const t = trackById(id);
    const w = t.ways[2]!;
    // Over the edge from the ramp, aslant, before it was ever on the way.
    let r = started(id, { x: 10.6, y: 6.35, h: -2.2, vx: 4.6 * Math.cos(-2.2), vy: 4.6 * Math.sin(-2.2), lap: 1, nextGate: 39 });
    for (let i = 0; i < 45; i++) r = step(r, { ...NO_INPUT, throttle: 1 });
    expect(r.cars[0]!.out ?? 0).toBeLessThanOrEqual(0);
    expect(r.cars[0]!.y).toBeLessThan(4.9);
    expect(r.cars[0]!.falls).toBeUndefined();
    expect(w.track.gateSample[39]).toBeLessThan(w.from + 15);
  });

  it('things on the shared road stand in the same place whichever way a car is on', () => {
    for (const id of ['car-park-5', 'street-4', 'factory-4', 'field-5']) {
      const t = trackById(id);
      for (const w of t.ways)
        for (const o of w.track.obstacles) {
          const near = t.obstacles.filter((p) => p.radius === o.radius && Math.hypot(p.x - o.x, p.y - o.y) < 0.15);
          if (near.length) expect(near.some((p) => p.x === o.x && p.y === o.y), id).toBe(true);
        }
    }
  });
});

describe('the mouths of other ways', () => {
  // Seen at the balcony of the tree house: planks and planks at the same height flickered through each other.
  it.each(['tree-house-5', 'car-park-5', 'skate-park-5', 'kitchen-4'])('%s: have only one surface to see: that of the road lies on top wherever the two overlap', (id) => {
    const place = ENVIRONMENTS.find((e) => e.tracks[0]!.id === id)!;
    const track = trackById(id);
    // Without the many things that line the road: they stand beside it, and take most of the time.
    const { ways: others, ...own } = place.makeshift!;
    const make = { ...own, border: [], ...(others ? { ways: others.map((o) => ({ ...o, border: [] })) } : {}) };
    // Faces by the half metre of ground they lie over: only a few of a hundred thousand matter to one place.
    const build = (ways: boolean) => {
      const b = new Batch();
      const glass = addMakeshift(b, { ...place, makeshift: make }, ways ? track : { ...track, ways: [] }, false, () => new Batch(), new Batch());
      const cells = new Map<string, number[][]>();
      for (const mesh of [b, ...glass.map((g) => g.batch)].flatMap((o) => o.meshes(() => new MeshBasicMaterial()).children as Mesh[])) {
        const { array } = mesh.geometry.getAttribute('position');
        for (let i = 0; i < array.length; i += 9) {
          const f = Array.from(array.slice(i, i + 9));
          const [xs, zs] = [[f[0]!, f[3]!, f[6]!], [f[2]!, f[5]!, f[8]!]];
          for (let u = Math.floor(Math.min(...xs) * 2); u <= Math.floor(Math.max(...xs) * 2); u++)
            for (let v = Math.floor(Math.min(...zs) * 2); v <= Math.floor(Math.max(...zs) * 2); v++) {
              const key = `${u} ${v}`;
              const cell = cells.get(key);
              if (cell) cell.push(f);
              else cells.set(key, [f]);
            }
        }
      }
      return cells;
    };
    const [road, all] = [build(false), build(true)];
    /** Heights of all faces over or under (x, y), from half a metre above the road to just below it, highest first. */
    const top = (cells: ReturnType<typeof build>, x: number, y: number, level: number): number[] =>
      (cells.get(`${Math.floor(x * 2)} ${Math.floor(-y * 2)}`) ?? [])
        .flatMap(([ax, ay, az, bx, by, bz, cx, cy, cz]) => {
          const den = (bz! - cz!) * (ax! - cx!) + (cx! - bx!) * (az! - cz!);
          if (Math.abs(den) < 1e-9) return [];
          const u = ((bz! - cz!) * (x - cx!) + (cx! - bx!) * (-y - cz!)) / den;
          const v = ((cz! - az!) * (x - cx!) + (ax! - cx!) * (-y - cz!)) / den;
          if (u < 0 || v < 0 || u + v > 1) return [];
          const h = u * ay! + v * by! + (1 - u - v) * cy!;
          return h < level + 0.5 && h > level - 0.12 ? [h] : [];
        })
        .sort((p, q) => q - p);
    let seen = 0;
    for (const w of track.ways)
      for (const [from, to] of [[w.leaves - 4, w.leaves + 14], [w.joins - 14, w.joins + 4]] as const)
        for (let i = from; i < to; i += 2)
          for (const f of [-0.6, 0, 0.6]) {
            const [c, t, off] = [track.centre[i]!, track.tangent[i]!, f * track.half[i]!];
            const [x, y, z] = [c[0] - t[1] * off, c[1] + t[0] * off, levelAt(track, i, off)];
            if (z < 0.05 || track.pit[i]) continue;
            const [alone, both] = [top(road, x, y, z), top(all, x, y, z)];
            if (!alone.length) continue;
            seen++;
            // Nothing over the road, and nothing so close under it that it shows through.
            expect(both.filter((h) => h > alone[0]! - 0.003), `${id} ${i} ${f}`).toHaveLength(alone.filter((h) => h > alone[0]! - 0.003).length);
          }
    expect(seen).toBeGreaterThan(20);
  });
});
