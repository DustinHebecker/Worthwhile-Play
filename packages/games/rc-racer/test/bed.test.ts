/** How a road is laid into the land and what is built on it, worked out by hand on a level meadow. */
import { describe, expect, it } from 'vitest';
import { groundAt, groundZ } from '../src/land';
import type { Plan } from '../src/plan';
import { levelAt, type CompiledTrack } from '../src/track';
import { front, meadow, ROAD } from './meadow';

/** Nothing but level ground. */
const LEVEL = { w: 60, d: 48 } as const;
const on = (more: Partial<Plan>): CompiledTrack => meadow({ land: LEVEL, bridges: [], open: [[0, 0, 0]], ...more });
/** Height of the road `k` samples after a place on the front side. */
const from = (t: CompiledTrack, x: number) => {
  const s = front(t, x);
  return (k: number) => t.height[s + k]!;
};

describe('on level ground', () => {
  it('a road is level, and so is everything beside it', () => {
    const t = on({});
    expect(Math.max(...t.height.map(Math.abs))).toBeLessThan(1e-6);
    expect(t.raised!.some(Boolean)).toBe(false);
    expect(t).toMatchObject({ risky: true, hilly: true, bounds: { minX: 0, minY: 0, maxX: 60, maxY: 48 } });
  });

  it('a bump rises and falls evenly to both sides, a hollow the other way, and they end where they should', () => {
    const t = on({ humps: [[[20, ROAD], 4, 0.4], [[40, ROAD], 6, -0.3]] });
    const [hump, hollow] = [from(t, 20), from(t, 40)];
    for (const k of [0, 5, 10, 15, -5, -10, -15]) expect(hump(k), `${k}`).toBeCloseTo(0.4 * (1 - (k / 20) ** 2) ** 2, 1.9);
    for (const k of [0, 10, 20, -10, -20]) expect(hollow(k), `${k}`).toBeCloseTo(-0.3 * (1 - (k / 30) ** 2) ** 2, 1.9);
    for (const k of [23, -23, 40]) expect(hump(k)).toBeCloseTo(0, 3);
    // As high across the whole road, and sinking away beside it.
    const s = front(t, 20);
    const beside = (off: number) => groundZ(t.ground!, t.centre[s]![0], ROAD + off);
    expect(beside(0.9)).toBeCloseTo(hump(0), 3);
    expect(beside(-0.9)).toBeCloseTo(hump(0), 3);
    // 85 cm of a slope of 2.4 m, which begins 15 cm beside the road.
    expect(beside(2)).toBeCloseTo(0.4 * 0.758, 1.9);
    expect(beside(3.7)).toBeCloseTo(0, 3);
  });

  it('a kicker is steepest at its lip and goes down softly behind it', () => {
    const t = on({ leaps: [[[24, ROAD], 3, 0.6, 4]] });
    const z = from(t, 24);
    for (const k of [-24, -18, -12, -6]) expect(z(k), `${k}`).toBeCloseTo(0.6 * (1 + k / 30) ** 2.2, 1.9);
    for (const k of [8, 16, 24, 32]) {
      const u = 1 - k / 40;
      expect(z(k), `${k}`).toBeCloseTo(0.6 * u * u * (3 - 2 * u), 1.9);
    }
    expect(z(-33)).toBeCloseTo(0, 3);
    expect(z(43)).toBeCloseTo(0, 3);
    expect(z(-3) - z(-6)).toBeGreaterThan(z(-15) - z(-18));
    expect(Math.max(...t.height)).toBeCloseTo(0.58, 1);
  });

  it('washboard waves as far apart and as high as it says, and begins and ends gently', () => {
    const t = on({ ripples: [[[20, ROAD], [32, ROAD], 0.2, 2]] });
    const s = front(t, 20);
    const z = (k: number) => t.height[s + k]!;
    for (const wave of [1, 2, 3, 4]) {
      expect(z(wave * 20), `${wave}`).toBeLessThan(0.02);
      expect(z(wave * 20 + 10), `${wave}`).toBeCloseTo(0.2, 1.7);
      expect(z(wave * 20 + 5), `${wave}`).toBeCloseTo(0.2 * 16 * (1 / 16) * (9 / 16), 1.5);
    }
    // Only from there to there.
    expect(z(-4)).toBeCloseTo(0, 3);
    expect(z(front(t, 32) - s + 4)).toBeCloseTo(0, 3);
    expect(z(3)).toBeLessThan(0.2 * 16 * 0.15 ** 2 * 0.85 ** 2);
  });

  it('potholes lie beside the middle, where they are put', () => {
    const t = on({ dents: [[[20, ROAD], 0.5, 0.6, -0.2], [[30, ROAD], -0.5, 0.6, 0.15]] });
    const z = (x: number, y: number) => groundZ(t.ground!, t.centre[front(t, x)]![0], y);
    expect(z(20, ROAD + 0.5)).toBeLessThan(-0.15);
    expect(z(20, ROAD - 0.5)).toBeGreaterThan(-0.02);
    expect(z(30, ROAD - 0.5)).toBeGreaterThan(0.11);
    expect(z(30, ROAD + 0.5)).toBeLessThan(0.02);
    expect(z(21, ROAD + 0.5)).toBeCloseTo(0, 2);
    // Going the other way round, on the far side, left is the other way.
    const far = on({ dents: [[[30, 38], 0.5, 0.6, -0.2]] });
    expect(groundZ(far.ground!, 30, 37.5)).toBeLessThan(-0.12);
    expect(groundZ(far.ground!, 30, 38.5)).toBeGreaterThan(-0.03);
  });

  it('a bend leans as far as it is told, also where the ground is level', () => {
    const t = on({ banks: [[[20, ROAD], [34, ROAD], 0.15]] });
    const s = front(t, 27);
    expect((levelAt(t, s, 0.8) - levelAt(t, s, -0.8)) / 1.6).toBeCloseTo(0.15, 2);
    expect(Math.abs(levelAt(t, front(t, 40), 0.8) - levelAt(t, front(t, 40), -0.8))).toBeLessThan(0.002);
  });
});

describe('bridges', () => {
  const ends = (t: CompiledTrack) => [t.raised!.indexOf(true), t.raised!.lastIndexOf(true)] as const;

  it('arch between their two ends', () => {
    const t = on({ bridges: [[[26, ROAD], [36, ROAD], 1]] });
    const [a, b] = ends(t);
    const long = b - a + 2;
    expect(t.raised!.filter(Boolean)).toHaveLength(b - a + 1);
    expect(t.centre[a]![0]).toBeCloseTo(26, 0);
    expect(t.centre[b]![0]).toBeCloseTo(36, 0);
    for (let i = a; i <= b; i += 7) {
      const f = (i - a + 1) / long;
      expect(t.height[i], `${i}`).toBeCloseTo(4 * f * (1 - f), 6);
    }
    // The ground under it is left alone.
    expect(Math.abs(groundZ(t.ground!, 31, ROAD))).toBeLessThan(1e-6);
  });

  it('go through the heights they are given, in straight slopes, rounded where they bend, with what is built on them on top', () => {
    const through = [[0.3, 1.5], [0.6, 1.5], [0.8, 0.5]] as const;
    const plain = on({ bridges: [[[20, ROAD], [44, ROAD], through]] });
    const [a, b] = ends(plain);
    const at = (t: CompiledTrack, f: number) => t.height[Math.round(a - 1 + f * (b - a + 2))]!;
    for (const [f, z] of [[0.1, 0.5], [0.2, 1], [0.4, 1.5], [0.5, 1.5], [0.7, 1], [0.9, 0.25]] as const) expect(at(plain, f), `${f}`).toBeCloseTo(z, 1.9);
    // Rounded: a little lower than the corner at its highest point, a little higher in the valley.
    expect(at(plain, 0.3)).toBeLessThan(1.49);
    expect(at(plain, 0.3)).toBeGreaterThan(1.4);
    expect(at(plain, 0.8)).toBeGreaterThan(0.505);
    const bumpy = on({ bridges: [[[20, ROAD], [44, ROAD], through]], humps: [[[32, ROAD], 2, 0.2]], banks: [[[22, ROAD], [42, ROAD], 0.2]] });
    const top = front(bumpy, 32);
    expect(bumpy.height[top]! - plain.height[top]!).toBeCloseTo(0.2, 6);
    expect(bumpy.height[top + 20]! - plain.height[top + 20]!).toBeCloseTo(0, 6);
  });

  it('or keep the heights of the plan', () => {
    const t = on({ bridges: [[[20, ROAD], [40, ROAD], 'heights']], heights: [[[20, ROAD], 2], [[40, ROAD], 2], [[41, ROAD], 0], [[19, ROAD], 0]], humps: [[[30, ROAD], 2, 0.1]] });
    expect(from(t, 25)(0)).toBe(2);
    expect(from(t, 30)(0)).toBeCloseTo(2.1, 9);
  });
});

describe('across a slope', () => {
  // A dyke along the road's left side: it rises to the left.
  const dyke = (high: number): Partial<Plan> => ({ land: { ...LEVEL, banks: [{ line: [[0, 14], [60, 14]], half: 6, high }] } });

  it('a road lies as high as the land, and leans with it, but not too far', () => {
    const [soft, steep] = [on(dyke(0.5)), on(dyke(4))];
    const s = front(soft, 30);
    const land = (high: number, y: number) => high * (1 - ((14 - y) / 6) ** 2) ** 3;
    expect(soft.height[s]).toBeCloseTo((2 * land(0.5, 10) + land(0.5, 11) + land(0.5, 9)) / 4, 2);
    const lean = (t: CompiledTrack) => (levelAt(t, s, 0.8) - levelAt(t, s, -0.8)) / 1.6;
    expect(lean(soft)).toBeCloseTo((land(0.5, 11) - land(0.5, 9)) / 2, 2);
    expect((land(4, 11) - land(4, 9)) / 2).toBeGreaterThan(0.7);
    expect(lean(steep)).toBeCloseTo(0.2, 2);
    const other = on({ land: { ...LEVEL, banks: [{ line: [[0, 6], [60, 6]], half: 6, high: 4 }] } });
    expect(lean(other)).toBeCloseTo(-0.2, 2);
  });

  it('a wild stretch is the land as it is', () => {
    const t = on({ ...dyke(4), wild: [[[20, ROAD], [40, ROAD]]] });
    const s = front(t, 30);
    const [x, y] = t.centre[s]!;
    expect(groundAt(t.ground!, x, y).gy).toBeGreaterThan(0.6);
    expect(t.height[s]).toBe(groundZ(t.ground!, x, y));
  });
});

describe('what stands beside the road', () => {
  it('trees and houses are walls where they stand, for the stretches of road that come near them', () => {
    const t = on({ solids: [[20, 13, 0.5], [30, 24, 0.4]], blocks: [[40, 12, 43, 14]] });
    expect(t.stands).toEqual([{ x: 20, y: 13, radius: 0.5, sample: -1 }, { x: 30, y: 24, radius: 0.4, sample: -1 }]);
    expect(t.houses!.map((w) => [w.ax, w.ay, w.bx, w.by])).toEqual([[40, 12, 43, 12], [43, 12, 43, 14], [43, 14, 40, 14], [40, 14, 40, 12]]);
    const round = t.walls.filter((w) => w.round);
    expect(round).toHaveLength(16);
    round.forEach((w, i) => {
      const [x, y, r] = i < 8 ? [20, 13, 0.5] : [30, 24, 0.4];
      expect(Math.hypot(w.ax - x, w.ay - y)).toBeCloseTo(r, 1);
      // Closed, side by side.
      const next = round[i % 8 === 7 ? i - 7 : i + 1]!;
      expect([w.bx, w.by]).toEqual([next.ax, next.ay]);
    });
  });

  it('a stretch of road knows only what a car can reach from it', () => {
    // From the front side: a metre of road, three of verge, three more for who comes down there, and the tree's own half metre.
    const layered = (y: number, r = 0.5) => on({ layered: true, solids: [[30, y, r]] });
    const known = (t: CompiledTrack) => t.windows!.filter((w) => w.walls.some((o) => o.round)).length;
    const [near, edge, far] = [layered(13), layered(17.3), layered(17.9)];
    expect(known(near)).toBeGreaterThan(0);
    expect(known(near)).toBeLessThan(near.windows!.length);
    expect(known(edge)).toBeGreaterThan(0);
    expect(known(far)).toBe(0);
    expect(known(layered(17.9, 1.2))).toBeGreaterThan(0);
    // The gate right before it does.
    const gate = near.gateSample.findIndex((s) => s > front(near, 30));
    expect(near.windows![gate]!.walls.filter((o) => o.round)).toHaveLength(8);
  });

  it('obstacles on the road count as standing there as well', () => {
    const t = on({ obstacles: [[[20, ROAD], 0.4, 0.3]], solids: [[30, 13, 0.5]] });
    expect(t.stands).toHaveLength(2);
    expect(t.stands![0]).toBe(t.obstacles[0]);
  });
});
