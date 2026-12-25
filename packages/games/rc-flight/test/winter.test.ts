import { describe, expect, it } from 'vitest';
import { length, sub, type Vec3 } from '../src/math';
import { courseLine } from '../src/pilot';
import { clearance, nearestMover, wayFree, windAt, type PlaceDef } from '../src/place';
import { CABINS, cabinAt, CABLE, GALLERY, ground, ICE, PACE, ropeAt, winter } from '../src/places/winter';

const still: PlaceDef = { ...winter, movers: [] };
/** One round of the cable car, s. */
const ROUND = (2 * (CABLE.to - CABLE.from + 8)) / PACE;

describe('the hill', () => {
  it('falls from the top to the lake, which is flat', () => {
    const middle = [-110, -70, -30, 10, 50, 100].map((x) => ground(x, -6));
    for (let i = 1; i < middle.length; i++) expect(middle[i]).toBeLessThan(middle[i - 1]! - 1);
    expect(middle[0]! - middle[5]!).toBeGreaterThan(35);
    for (const [x, y] of [[104, -6], [96, -20], [118, 8], [104, 14]] as const) expect(ground(x, y)).toBeCloseTo(ICE, 6);
  });
  it('carries a road that lies level across, on a terrace without a step', () => {
    for (let y = -60; y <= 60; y += 10) expect(ground(GALLERY.x - 5, y)).toBeCloseTo(ground(GALLERY.x + 5, y), 9);
    for (let x = 20; x < 60; x += 0.25) expect(Math.abs(ground(x + 0.25, 30) - ground(x, 30)), `${x}`).toBeLessThan(0.45);
  });
  it('can be flown through: the gallery, and below the rope between the pylons', () => {
    const { x, y } = GALLERY;
    for (let v = y[0] - 4; v <= y[1] + 4; v += 1) expect(clearance(still, [x, v, ground(x, v) + 3.8]), `${v}`).toBeGreaterThan(3);
    expect(clearance(still, [x, (y[0] + y[1]) / 2, ground(x, (y[0] + y[1]) / 2) + GALLERY.high + 0.3])).toBeLessThan(0.1);
    for (const u of [-44, 0]) expect(wayFree(still, [u, CABLE.y - 7, ground(u, CABLE.y) + 7], [0, 1, 0], 14, 3), `${u}`).toBe(true);
  });
  it('lets the wind flow down along the ground, and level high above', () => {
    const p = (over: number): Vec3 => [-40, 10, ground(-40, 10) + over];
    const sinks = (over: number) => windAt(winter, p(over), 9, 4)[2] - windAt({ ...winter, rise: () => 0 }, p(over), 9, 4)[2];
    expect(sinks(1)).toBeLessThan(-0.3);
    expect(Math.abs(sinks(45))).toBeLessThan(0.02);
  });
});

describe('the cable car', () => {
  it('hangs on a rope that sags between the pylons, far above the snow', () => {
    for (let x = CABLE.from + 12; x < CABLE.to - 12; x += 2) expect(ropeAt(x) - 4 - ground(x, CABLE.y), `${x}`).toBeGreaterThan(x > 30 || x < -80 ? 3 : 6);
    expect(ropeAt(-44)).toBeLessThan((ropeAt(-66) + ropeAt(-22)) / 2);
  });
  it('carries its cabins up on one side and down on the other, evenly apart, into the stations and out again', () => {
    for (let t = 0; t < ROUND; t += 0.5) {
      const seen = Array.from({ length: CABINS }, (_, n) => cabinAt(n, t)).flatMap((c) => c ?? []);
      expect(seen.length).toBeGreaterThanOrEqual(CABINS - 2);
      for (const up of [true, false]) {
        const xs = seen.filter((c) => c.up === up).map((c) => c.x).sort((a, b) => a - b);
        for (let i = 1; i < xs.length; i++) expect(xs[i]! - xs[i - 1]!).toBeCloseTo((CABLE.to - CABLE.from + 8) / (CABINS / 2), 6);
      }
      const [a, b] = [cabinAt(0, t), cabinAt(0, t + 0.1)];
      if (a && b && a.up === b.up) expect((b.x - a.x) * (a.up ? -1 : 1)).toBeCloseTo(PACE * 0.1, 6);
      // It comes and goes only inside a station.
      if (!a !== !b) expect([CABLE.from - 3, CABLE.to + 3].some((x) => Math.abs((a ?? b)!.x - x) < 0.5)).toBe(true);
    }
    expect(cabinAt(3, 7 + ROUND)!.x).toBeCloseTo(cabinAt(3, 7)!.x, 9);
  });
  it('touches neither pylon nor tree', () => {
    for (const m of winter.movers!.filter((x) => x.id === 'cabin-0'))
      for (let t = 0; t < ROUND; t += 0.4) {
        const at = m.pose(t);
        if (!at || at.p[0] > CABLE.to - 2 || at.p[0] < CABLE.from + 2) continue;
        for (const [u, v] of [[1.3, 1], [1.3, -1], [-1.3, 1], [-1.3, -1]] as const) for (const z of [-1.4, -3.9]) expect(clearance(still, [at.p[0] + u, at.p[1] + v, at.p[2] + z]), `${t}`).toBeGreaterThan(0.1);
      }
  });
});

describe('what moves on the hill', () => {
  it('leaves the course free at any moment and never jumps', () => {
    const line = courseLine(winter).filter((_, i) => i % 3 === 0);
    for (let t = 0; t < ROUND; t += 0.5) {
      for (const p of line) expect(nearestMover(winter, p, t)?.d ?? 9, `${t} ${p.join()}`).toBeGreaterThan(1.8);
      for (const m of winter.movers!) {
        const [a, b] = [m.pose(t), m.pose(t + 0.1)];
        if (a && b) expect(length(sub(a.p, b.p)), `${m.id} ${t}`).toBeLessThan(0.6);
      }
    }
  }, 30_000);
  it('the sail stays on the ice', () => {
    const yacht = winter.movers!.find((m) => m.id === 'ice-yacht')!;
    for (let t = 0; t < 30; t += 1) {
      const { p } = yacht.pose(t)!;
      expect(ground(p[0], p[1])).toBeCloseTo(ICE, 2);
      expect(clearance(still, [p[0], p[1], p[2] + 3])).toBeGreaterThan(2.9);
    }
  });
});
