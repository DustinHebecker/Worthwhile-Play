import { describe, expect, it } from 'vitest';
import { attitude, length, sub, type Vec3 } from '../src/math';
import { courseLine, entryOf, homeIn } from '../src/pilot';
import { clearance, deckAt, nearestMover, wayFree, windAt, type PlaceDef } from '../src/place';
import { BIG, halls, indoors, LONG } from '../src/places/halls';
import { newFlight, type FlightState } from '../src/rules';
import { run } from './fly';

const still: PlaceDef = { ...halls, movers: [] };
const flying = (p: Vec3, h: number, o: Partial<FlightState> = {}): FlightState => ({ ...newFlight({ seed: 5, place: 'halls' }), phase: 'flying', since: 9999, air: 9999, clock: 100, body: { p, v: [11 * Math.cos(h), 11 * Math.sin(h), 0], q: attitude(h, 0, 0), w: [0, 0, 0] }, ...o });

describe('the halls', () => {
  it('can be flown through from end to end and from the yard', () => {
    expect(wayFree(still, [BIG.x[1] + 8, 36, 8], [-1, 0, 0], 120, 2.4)).toBe(true);
    expect(wayFree(still, [LONG.x[0] - 8, -42, 6.6], [1, 0, 0], 150, 2.4)).toBe(true);
    // Side doors face each other across the yard.
    expect(wayFree(still, [-20, -34, 5], [0, 1, 0], 52, 2.4)).toBe(true);
    expect(wayFree(still, [-20, 36, 8], [0, 0, 1], 40, 2.4)).toBe(true);
  });
  it('have solid walls, roofs one can land on, and windows without a way through', () => {
    for (const p of [[-60, 8, 5], [-60, 8, 15], [10, 60, 5], [-20, 8, 14], [30, -42, 21.7]] as Vec3[]) expect(clearance(still, p), p.join()).toBeLessThan(0.1);
    expect(deckAt(halls, -60, 15, 30)).toBeCloseTo(BIG.roof + 0.4, 9);
    expect(deckAt(halls, -60, 15, 5)).toBe(null);
    const s = run(flying([-85, 18, 23.6], 0, { plane: 'trainer' }), 7, (_t, q) => ({ throttle: 0, pitch: q.ground ? 0 : -0.3 }));
    expect(s).toMatchObject({ phase: 'flying', ground: true, mishaps: 0 });
    expect(s.body.p[2]).toBeGreaterThan(BIG.roof);
  });
  it('keep the wind out', () => {
    expect([indoors([-40, 36, 8]), indoors([-40, 36, 27]), indoors([-40, 15, 23]), indoors([-20, -6, 8]), indoors([0, -42, 10])]).toEqual([true, true, false, false, true]);
    expect(length(windAt(halls, [-40, 36, 8], 12, 3))).toBe(0);
    expect(length(windAt(halls, [-20, -6, 8], 12, 3))).toBeGreaterThan(0.3);
  });
  it('have a crane that passes over the middle aisle with its load at the side', () => {
    let near = 9;
    for (let t = 0; t < 200; t += 0.25) {
      for (const g of halls.course) near = Math.min(near, nearestMover(halls, g.p, t)?.d ?? 9);
      const { p } = halls.movers![0]!.pose(t)!;
      expect(clearance(still, [p[0], 45.5, 6.6])).toBeGreaterThan(1.2);
    }
    expect(near).toBeGreaterThan(3.9);
    // One can fly into the load.
    const load = halls.movers![0]!.pose(5)!.p;
    expect(nearestMover(halls, [load[0], 45.5, 6.6], 5)!.d).toBeLessThan(0);
  });
});

describe('a computer pilot that missed a gate in a hall', () => {
  it('comes in through the door before it and follows the line from there', () => {
    expect(halls.course.map((_, i) => entryOf(halls, i))).toEqual([0, 0, 2, 2, 2, 2, 6, 6, 6, 9, 10, 11]);
    // Over the roof: back to the door, not down through it.
    const above = flying([-40, 36, 40], Math.PI).body;
    const aim = homeIn(halls, above, 3);
    expect(aim[2]).toBeGreaterThan(30);
    // Through the door, flying west: on along the hall.
    const inside = flying([0, 36, 9], Math.PI).body;
    const on = homeIn(halls, inside, 3);
    expect(on[0]).toBeLessThan(-6);
    expect(Math.abs(on[1] - 36)).toBeLessThan(1);
    expect(on[2]).toBeLessThan(11);
    // Flying the wrong way in there: not along the line.
    expect(homeIn(halls, flying([0, 36, 9], 0).body, 3)[0]).toBeGreaterThan(0);
  });
  it('looks as far ahead on the line as it flies in 0.85 s, from up to six metres beside it', () => {
    const line = courseLine(halls);
    // Straight through the big hall, from the door at x = 24 to the gate at x = −40.
    const at = (x: number, y: number, o: { speed?: number; h?: number } = {}) => {
      const h = o.h ?? Math.PI;
      const v = o.speed ?? 11;
      return { p: [x, y, 8.8] as Vec3, v: [v * Math.cos(h), v * Math.sin(h), 0] as Vec3 };
    };
    const onLine = (p: Vec3) => line.some((q) => length(sub(p, q)) < 1e-9);
    for (const speed of [4, 11, 20]) {
      const aim = homeIn(halls, at(0, 36, { speed }), 3);
      expect(onLine(aim), `${speed}`).toBe(true);
      // The line has a point every two to four metres.
      const far = 0 - aim[0];
      expect(far, `${speed}`).toBeGreaterThan(Math.max(6, speed * 0.85) - 4);
      expect(far, `${speed}`).toBeLessThan(Math.max(6, speed * 0.85) + 7);
    }
    expect(onLine(homeIn(halls, at(0, 40.5), 3))).toBe(true);
    expect(onLine(homeIn(halls, at(0, 43.5), 3))).toBe(false);
    // Up to about fifty degrees off its direction.
    expect(onLine(homeIn(halls, at(0, 36, { h: Math.PI - 0.8 }), 3))).toBe(true);
    expect(onLine(homeIn(halls, at(0, 36, { h: Math.PI - 1.1 }), 3))).toBe(false);
    // Not yet through the door: not on the line behind it.
    expect(onLine(homeIn(halls, at(50, 36), 3))).toBe(false);
    // Beyond the gate the line ends for it.
    expect(onLine(homeIn(halls, at(-52, 36), 3))).toBe(false);
  });
});
