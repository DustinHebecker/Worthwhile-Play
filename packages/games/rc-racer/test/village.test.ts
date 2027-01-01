/**
 * The village in the trees after the owner had driven it (2027-01-01): "Ich würde erwarten, dass man auch in das ein oder andere Haus rein
 * kann/muss. Du hast als Abfahrt weiterhin eine Rutsche, aber ich denke die Bewohner eines Baumdorfs haben keine Kinderrutsche."
 */
import { MeshBasicMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import { TREE_HOUSE } from '../src/environments/tree-house';
import { COVERS, LOOKOUT, RIDES, SQUARE, TERRACES } from '../src/environments/tree-village';
import { footbridge, ladder, lanterns, longhouse, washing } from '../src/environments/village';
import { alongRide, createRides } from '../src/gfx/moving';
import { step, trackById, type RaceState } from '../src/rules';
import { reference, started } from './drive';

const t = trackById('tree-house-6');
const make = TREE_HOUSE.makeshift!;
const me = (r: RaceState) => r.cars[0]!;

describe('the village in the trees', () => {
  it('the road leads through two of its houses, in at one door and out at the other', () => {
    expect(COVERS).toHaveLength(2);
    for (const c of COVERS) {
      const inside = t.centre.map((p, i) => [p, i] as const).filter(([p]) => p[0] > c.rect[0] && p[0] < c.rect[2] && p[1] > c.rect[1] && p[1] < c.rect[3]);
      expect(inside.length).toBeGreaterThan(70);
      // Up in the trees, narrower than outside, and under the roof with room for a jump.
      for (const [, i] of inside) {
        expect(t.height[i]!).toBeGreaterThan(SQUARE - 0.1);
        expect(c.clearance - t.height[i]!).toBeGreaterThan(1.5);
      }
      const middle = inside[inside.length >> 1]![1];
      expect(t.half[middle]!).toBeLessThan(1.2);
      expect(Math.max(t.half[middle - 80]!, t.half[middle + 80]!)).toBeGreaterThan(t.half[middle]! + 0.2);
    }
  });

  it('there is no slide any more: three leaps lead down from terrace to terrace, and a car flies over each edge', () => {
    for (const d of [...make.decks!, ...make.ways!.flatMap((w) => w.decks ?? [])]) expect(d.look).not.toBe('gloss');
    let r = started('tree-house-6', { x: t.centre[1380]![0], y: t.centre[1380]![1], h: Math.atan2(t.tangent[1380]![1], t.tangent[1380]![0]), vx: t.tangent[1380]![0] * 5, vy: t.tangent[1380]![1] * 5, lap: 1, nextGate: t.gateSample.findIndex((s) => s > 1380) });
    const flights: number[] = [];
    let high = 0;
    for (let i = 0; i < 700 && me(r).nextGate < t.gateSample.findIndex((s) => s > 1880); i++) {
      r = step(r, reference(r));
      expect(me(r).out ?? 0).toBeLessThanOrEqual(0);
      const { z } = me(r).boost;
      if (z > 0) high = Math.max(high, z);
      else if (high > 0) {
        if (high > 0.5) flights.push(high);
        high = 0;
      }
    }
    expect(flights).toHaveLength(3);
    // Each terrace is level enough to land on.
    const steps = [LOOKOUT, ...TERRACES];
    steps.slice(1).forEach((z, i) => {
      expect(steps[i]! - z).toBeGreaterThan(0.9);
      expect(t.height.filter((h, k) => k > 1380 && k < 1800 && Math.abs(h - z) < 0.06).length, `${z}`).toBeGreaterThan(40);
    });
  });

  it('no palm grows through a platform or hangs its leaves before the camera', () => {
    const palms = TREE_HOUSE.props.filter((p) => p.shape === 'palm');
    expect(palms.length).toBeGreaterThan(150);
    const floors = make.high!.filter((p) => p.shape === 'cylinder' && p.look === 'boards' && p.w > 3);
    for (const p of palms) {
      for (const line of [t, ...t.ways.map((w) => w.track)]) line.centre.forEach((c, i) => {
        if (i % 4 === 0) expect(Math.hypot(c[0] - p.x, c[1] - p.y) - line.half[i]!, `${p.x} ${p.y} at ${i}`).toBeGreaterThan(p.w / 2 + 0.5);
      });
      // Up to the village square, which is higher than a palm's leaves are broad.
      for (const f of floors) if (f.z! < 6.3 && f.w > 6.5) expect(Math.hypot(f.x - p.x, f.y - p.y), `${p.x} ${p.y}`).toBeGreaterThan(f.w / 2);
    }
  });

  it('people live there, and a hoist, a basket and somebody on a line travel', () => {
    const people = make.high!.filter((p) => p.shape === 'person' || p.shape === 'sitter');
    expect(people.length).toBeGreaterThan(18);
    // None of them stands on the road or hangs in the air beside a platform: under each is a floor.
    const floors = make.high!.filter((p) => p.look === 'boards' && p.h <= 0.2);
    for (const p of people) {
      const near = t.centre.reduce((d, c, i) => (Math.abs(t.height[i]! - p.z!) < 0.6 ? Math.min(d, Math.hypot(c[0] - p.x, c[1] - p.y) - t.half[i]!) : d), 99);
      expect(near, `${p.x} ${p.y}`).toBeGreaterThan(0.1);
      const under = floors.some((f) => p.z! - (f.z! + f.h) > -0.35 && p.z! - (f.z! + f.h) < 0.2 && (f.shape === 'cylinder' ? Math.hypot(f.x - p.x, f.y - p.y) < f.w / 2 + 0.1 : Math.abs(f.x - p.x) < f.w / 2 && Math.abs(f.y - p.y) < f.d / 2));
      expect(under, `${p.x} ${p.y} ${p.z}`).toBe(true);
    }
    for (const shape of ['hammock', 'parrot']) expect(make.high!.some((p) => p.shape === shape)).toBe(true);
    expect(RIDES.some((r) => r.from[0] === r.to[0] && r.to[2] - r.from[2] > 4)).toBe(true);
  });
});

describe('what travels on a rope', () => {
  it('goes there and back, rests at both ends, and sets off gently', () => {
    const ride = { period: 1000 };
    for (const at of [0, 40, 960, 1000, 2000]) expect(alongRide(ride, at)).toBe(0);
    for (const at of [450, 500, 550]) expect(alongRide(ride, at)).toBe(1);
    expect(alongRide(ride, 250)).toBeCloseTo(0.5, 9);
    expect(alongRide(ride, 750)).toBeCloseTo(0.5, 9);
    expect(alongRide(ride, 60)).toBeLessThan(0.01);
    expect(alongRide({ period: 1000, phase: 0.5 }, 0)).toBe(1);
  });

  it('is drawn where it is, with its rope up to the wheel', () => {
    const rides = createRides([{ from: [1, 2, 0], to: [1, 2, 4], period: 1000, rope: { at: 1, top: 6, colour: 1 }, parts: [{ shape: 'box', x: 0, y: 0, w: 1, d: 1, h: 1, colour: 1 }] }, { from: [0, 0, 1], to: [4, 2, 1], period: 1000, parts: [] }], () => new MeshBasicMaterial());
    const [thing, rope, other] = rides.group.children;
    rides.update(250);
    expect(thing!.position.toArray()).toEqual([1, 2, -2]);
    expect(rope!.position.toArray()).toEqual([1, 3, -2]);
    expect(rope!.scale.y).toBeCloseTo(3, 9);
    expect(other!.position.toArray()).toEqual([2, 1, -1]);
    rides.update(500);
    expect(rope!.scale.y).toBeCloseTo(1, 9);
  });
});

describe('what the village is made of', () => {
  it('a longhouse has a door at each end, sills along both sides, and its things by metres along and across', () => {
    for (const along of ['x', 'y'] as const) {
      const house = longhouse({ at: [10, 20, 3], long: 6, wide: 4, along, doors: [[0.5, 2], [-0.5, 1.6]], high: 2.2, rise: 1 });
      expect(house.inside(1, 0.5)).toEqual(along === 'x' ? [11, 20.5] : [10.5, 21]);
      expect(house.cover.clearance).toBeCloseTo(4.95, 9);
      const [w, d] = along === 'x' ? [7, 5.1] : [5.1, 7];
      expect(house.cover.rect).toEqual([10 - w / 2, 20 - d / 2, 10 + w / 2, 20 + d / 2]);
      // Nothing stands in the doorways up to the height of a car.
      const at = (a: number, b: number) => house.walls.some((p) => p.z! < 4.2 && p.z! + p.h > 3.1 && Math.abs(house.inside(a, b)[0] - p.x) < p.w / 2 + 0.01 && Math.abs(house.inside(a, b)[1] - p.y) < p.d / 2 + 0.01);
      for (const [end, mid, half] of [[-3, 0.5, 1], [3, -0.5, 0.8]] as const) {
        for (const b of [-0.8, -0.3, 0, 0.3, 0.8]) expect(at(end, mid + b * half), `${along} ${end} ${b}`).toBe(false);
        for (const b of [-1.3, 1.25]) expect(at(end, mid + b * half)).toBe(true);
      }
      expect(at(0.3, 2)).toBe(true);
      expect(at(0.3, -2)).toBe(true);
    }
  });

  it('ladders, lines and walkways reach from one point to the other', () => {
    const rungs = ladder([0, 0, 0], [0.5, 0, 4.2]).filter((p) => p.d === 0.46);
    expect(rungs).toHaveLength(10);
    expect(rungs[9]!.z).toBeGreaterThan(3.8);
    const planks = footbridge([0, 0, 5], [5.5, 0, 4]).filter((p) => p.d === 0.86);
    expect(planks).toHaveLength(10);
    // It hangs through in its middle.
    expect(planks[5]!.z).toBeLessThan(4.3);
    expect(planks[0]!.z).toBeGreaterThan(4.5);
    expect(washing([0, 0, 3], [3, 0, 3], 4).filter((p) => p.d === 0.025)).toHaveLength(4);
    for (const p of washing([0, 0, 3], [3, 0, 3], 4).slice(1)) expect(p.z! + p.h).toBeCloseTo(3.02, 9);
    const lamps = lanterns([0, 0, 3], [4, 0, 3], 5).filter((p) => p.shape === 'sphere');
    expect(lamps.map((p) => p.x)).toEqual([0.4, 1.2, 2, 2.8, 3.6]);
    expect(lamps[2]!.z).toBeLessThan(lamps[0]!.z!);
  });
});
