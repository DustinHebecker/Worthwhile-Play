import { describe, expect, it } from 'vitest';
import { attitude, length, sub, type Vec3 } from '../src/math';
import { assisted, fly, NO_STICKS, type Body } from '../src/physics';
import { courseLine } from '../src/pilot';
import { clearance, deckAt, floorAt, nearestMover, overWater, wayFree, windAt, type PlaceDef } from '../src/place';
import { BRIDGE, DOOR, EAST, GALLERY, gantryAt, ground, HALL, indoors, LAKE, OPEN, palmhouse, roofAt, STAIR, WALK, WATER, WEST } from '../src/places/palmhouse';
import { planeOf } from '../src/planes';
import { newFlight, type FlightState } from '../src/rules';
import { run } from './fly';

const still: PlaceDef = { ...palmhouse, movers: [] };
const flying = (p: Vec3, h: number, o: Partial<FlightState> = {}): FlightState => ({ ...newFlight({ seed: 5, place: 'palmhouse' }), phase: 'flying', since: 9999, air: 9999, clock: 100, body: { p, v: [10 * Math.cos(h), 10 * Math.sin(h), 0], q: attitude(h, 0, 0), w: [0, 0, 0] }, ...o });

describe('the glass house', () => {
  it('can be flown through from end to end and across, and out through the open roof', () => {
    expect(wayFree(still, [140, 0, 9], [-1, 0, 0], 280, 3.5)).toBe(true);
    expect(wayFree(still, [0, 44, 8], [0, -1, 0], 88, 3)).toBe(true);
    expect(wayFree(still, [0, 0, 10], [0, 0, 1], 60, 3.5)).toBe(true);
  });
  it('is closed everywhere else: panes one can see through, but not fly through', () => {
    for (const v of [HALL, WEST, EAST])
      for (let x = v.x[0] + 1.3; x < v.x[1]; x += 4.7)
        for (let y = -v.half + 0.8; y < v.half; y += 1.9) {
          if (v === HALL && x > OPEN.x[0] && x < OPEN.x[1] && Math.abs(y) < OPEN.y + 1.5) continue;
          // From above down onto the roof: somewhere within a metre of the round there is glass.
          let least = 9;
          for (let z = roofAt(v, y) - 3; z < roofAt(v, y) + 1; z += 0.2) least = Math.min(least, clearance(still, [x, y, z]));
          expect(least, `${x} ${y}`).toBeLessThan(0.2);
        }
    // Walls and ends, beside the doors and above them.
    for (const p of [[-60, -16, 4], [60, 16, 4], [25, 30, 9], [4, 30, 12.6], [120, 12, 4], [120, 3, 16], [40, 20, 6], [40, 3, 27]] as Vec3[]) expect(clearance(still, p), p.join()).toBeLessThan(0.15);
    expect(palmhouse.things.filter((t) => t.clear).every((t) => t.look === 'glass')).toBe(true);
  });
  it('keeps the wind out, and warm air rises over its beds but not into the glass', () => {
    expect([indoors([0, 0, 10]), indoors([-80, 5, 10]), indoors([0, 0, 40]), indoors([-80, 14, 18]), indoors([0, -40, 5])]).toEqual([true, true, false, false, false]);
    const [u, v] = windAt(palmhouse, [0, 0, 10], 9, 4);
    expect(Math.hypot(u, v)).toBe(0);
    const lift = (p: Vec3) => palmhouse.rise!(p);
    for (const [x, y] of [[20, 14], [-20, 14], [20, -14], [-20, -14]] as const) {
      expect(lift([x, y, 10])).toBeGreaterThan(1.2);
      expect(lift([x, y, roofAt(HALL, y) - 1])).toBeCloseTo(0, 9);
      expect(lift([x, y, 0])).toBeCloseTo(0, 9);
    }
    expect(lift([0, 0, 10])).toBeLessThan(0);
    expect(lift([80, 11, 6])).toBeGreaterThan(0.3);
    expect(lift([0, 60, 10])).toBe(0);
  });
  it('carries a glider round and round over a bed without its motor, which sinks outside', () => {
    const glider = planeOf('glider');
    const after = (x: number, y: number): number => {
      let b: Body = { p: [x, y, 16], v: [9, 0, 0], q: attitude(0, 0, 0), w: [0, 0, 0] };
      for (let i = 0; i < 20 * 120; i++) {
        const wind = windAt(palmhouse, b.p, i / 120, 4);
        b = fly(glider, b, assisted(glider, b, { ...NO_STICKS, roll: -0.8 }, 'steady', wind), wind, 1 / 120);
      }
      return b.p[2] - 16;
    };
    expect(after(20, 9)).toBeGreaterThan(-1.5);
    expect(after(100, -60)).toBeLessThan(-5);
  });
  it('has a gallery one can land on, with a stair to it, clear of the ways below', () => {
    for (const [x, y] of [[0, WALK.y], [-20, -WALK.y], [WALK.x, 0]] as const) expect(deckAt(palmhouse, x, y, 30)).toBeCloseTo(GALLERY, 9);
    expect(clearance(still, [STAIR[0] + 0.9, STAIR[1], 8])).toBeLessThan(0.7);
    // The ways below it are higher than the doors.
    expect(GALLERY - 0.25).toBeGreaterThan(DOOR.end);
  });
  it('has palms whose crowns stay below the glass and off the gallery', () => {
    const crowns = palmhouse.things.flatMap((t) => (t.draw === 'palm' && t.solid.kind === 'ball' ? [t.solid] : []));
    expect(crowns.length).toBeGreaterThan(60);
    for (const c of crowns) {
      const v = Math.abs(c.at[0]) < 40 ? HALL : WEST;
      expect(c.at[2] + c.r * 0.9, c.at.join()).toBeLessThan(roofAt(v, Math.abs(c.at[1]) + c.r * 0.7));
      if (v === HALL && Math.abs(c.at[2] - GALLERY) < c.r) expect(Math.min(Math.abs(Math.abs(c.at[1]) - WALK.y), Math.abs(Math.abs(c.at[0]) - WALK.x))).toBeGreaterThan(c.r);
    }
  });
});

describe('the garden', () => {
  it('has a lake with soft banks, a bridge over it one flies under, and level lawns', () => {
    expect(ground(LAKE.x + 40, LAKE.y)).toBeLessThan(WATER - 1);
    expect(overWater(palmhouse, LAKE.x + 40, LAKE.y)).toBe(true);
    for (const [x, y] of [[-84, -56], [0, 0], [0, 100], [-104, 104]] as const) expect(ground(x, y)).toBe(0);
    for (let x = -60; x < 80; x += 0.5) expect(Math.abs(ground(x + 0.5, LAKE.y) - ground(x, LAKE.y))).toBeLessThan(0.45);
    expect(wayFree(still, [BRIDGE[0] - 12, BRIDGE[1], 2.4], [1, 0, 0], 24, 2)).toBe(true);
    expect(clearance(still, [BRIDGE[0], BRIDGE[1] + 8, 3])).toBeLessThan(1);
  });
  it('lets a seaplane land on the lake', () => {
    const s = run(flying([-34, LAKE.y, WATER + 1.2], 0, { plane: 'seaplane' }), 9, (_t, q) => ({ throttle: 0, pitch: q.ground ? 0 : -0.15 }));
    expect(s).toMatchObject({ phase: 'flying', ground: true, mishaps: 0 });
    expect(s.body.p[2]).toBeCloseTo(floorAt(palmhouse, s.body.p[0], s.body.p[1]) + 0.21, 0);
  });
});

describe('what moves in the palm house', () => {
  it('leaves the course free and never jumps', () => {
    const line = courseLine(palmhouse).filter((_, i) => i % 3 === 0);
    for (let t = 0; t < 160; t += 0.8) {
      for (const p of line) expect(nearestMover(palmhouse, p, t)?.d ?? 9, `${t} ${p.join()}`).toBeGreaterThan(2);
      for (const m of palmhouse.movers!) expect(length(sub(m.pose(t)!.p, m.pose(t + 0.1)!.p)), m.id).toBeLessThan(0.3);
    }
  });
  it('the gantry runs along the east wing without touching the glass; the mower stays on the lawn', () => {
    const [gantry, mower] = ['gantry', 'mower'].map((id) => palmhouse.movers!.find((m) => m.id === id)!);
    for (let t = 0; t < 110; t += 1) {
      expect(gantry!.pose(t)!.p[0]).toBe(gantryAt(t));
      expect(gantryAt(t)).toBeGreaterThan(EAST.x[0] + 4);
      expect(gantryAt(t)).toBeLessThan(EAST.x[1] - 4);
      for (const y of [-5, 0, 5]) expect(clearance(still, [gantryAt(t), y, gantry!.pose(t)!.p[2]])).toBeGreaterThan(0.3);
      const { p } = mower!.pose(t)!;
      expect(ground(p[0], p[1])).toBe(0);
      expect(clearance(still, [p[0], p[1], 0.9])).toBeCloseTo(0.9, 6);
    }
  });
});
