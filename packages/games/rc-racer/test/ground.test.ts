/** The lie of the land by itself: heights, slopes, roads, dents and water, without any of the places (so it is quick, also under mutation testing). */
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { groundAt, grounded, groundZ, landAt, layRoads, MARGIN, plainGround, press, waterDepth, waves, type LandDef } from '../src/land';
import type { Vec2 } from '../src/track';

const flat: LandDef = {};

describe('the lie of the land', () => {
  it('rolls in smooth waves that are the same every time', () => {
    for (let i = 0; i < 300; i++) {
      const [x, y] = [i * 0.37 - 20, i * 0.73 - 50];
      expect(Math.abs(waves(x, y, 7))).toBeLessThanOrEqual(1);
      expect(waves(x, y, 7)).toBe(waves(x, y, 7));
      // No jumps, across the borders of its cells either.
      expect(Math.abs(waves(x + 1e-4, y, 7) - waves(x, y, 7))).toBeLessThan(1e-3);
    }
    expect(waves(0.5, 0.5, 1)).not.toBe(waves(0.5, 0.5, 2));
    const all = Array.from({ length: 400 }, (_, i) => waves(i * 0.61, i * 0.27, 3));
    expect(Math.max(...all)).toBeGreaterThan(0.6);
    expect(Math.min(...all)).toBeLessThan(-0.6);
  });

  it('has hills that are highest in the middle and end without an edge, also slanting and flat on top', () => {
    const hill: LandDef = { hills: [{ at: [10, 10], rx: 6, ry: 3, high: 2 }] };
    expect(landAt(hill, 10, 10)).toBe(2);
    expect(landAt(hill, 13, 10)).toBeCloseTo(2 * 0.75 ** 3, 9);
    // Across it is half as wide.
    expect(landAt(hill, 10, 11.5)).toBeCloseTo(2 * 0.75 ** 3, 9);
    for (const [x, y] of [[16, 10], [10, 13], [4, 10], [20, 20]] as const) expect(landAt(hill, x, y)).toBe(0);
    const slant: LandDef = { hills: [{ at: [10, 10], rx: 6, ry: 3, high: 2, along: [0, 5] }] };
    expect(landAt(slant, 10, 13)).toBeCloseTo(landAt(hill, 13, 10), 9);
    const table: LandDef = { hills: [{ at: [10, 10], rx: 6, ry: 6, high: 2, top: 0.5 }] };
    expect(landAt(table, 12.9, 10)).toBe(2);
    expect(landAt(table, 14.5, 10)).toBeCloseTo(2 * 0.75 ** 3, 9);
  });

  it('has dykes, yards and brooks', () => {
    const line: Vec2[] = [[0, 5], [20, 5]];
    expect(landAt({ banks: [{ line, half: 2, high: 1 }] }, 7, 5)).toBe(1);
    expect(landAt({ banks: [{ line, half: 2, high: 1 }] }, 7, 7)).toBe(0);
    // Beyond its end it is as far away as from the end.
    expect(landAt({ banks: [{ line, half: 2, high: 1 }] }, 21, 5)).toBeCloseTo(0.75 ** 3, 9);
    const yard: LandDef = { hills: [{ at: [5, 5], rx: 20, ry: 20, high: 3 }], flats: [{ rect: [4, 4, 6, 6], z: 1, soft: 2 }] };
    for (const [x, y] of [[4, 4], [5, 5.5], [6, 6]] as const) expect(landAt(yard, x, y)).toBeCloseTo(1, 9);
    expect(landAt(yard, 7, 5)).toBeGreaterThan(1);
    expect(landAt(yard, 8, 5)).toBe(landAt({ hills: yard.hills! }, 8, 5));
    const brook: LandDef = { brooks: [{ line, half: 0.5, z: -1, soft: 1.5, water: -0.8 }] };
    expect(landAt(brook, 9, 5.4)).toBeCloseTo(-1, 9);
    expect(landAt(brook, 9, 6)).toBeGreaterThan(-0.95);
    expect(landAt(brook, 9, 7)).toBe(0);
    // It cuts in, it never fills a hollow.
    expect(landAt({ ...brook, hills: [{ at: [9, 5], rx: 9, ry: 9, high: -3 }] }, 9, 5)).toBe(-3);
  });

  it('runs out into a plain around the place', () => {
    const g = plainGround({ hills: [{ at: [0, 10], rx: 30, ry: 30, high: 2 }] }, 20, 20);
    expect(groundZ(g, 0.5, 10)).toBeGreaterThan(1.9);
    expect(groundZ(g, -4, 10)).toBeLessThan(groundZ(g, -1, 10));
    expect(groundZ(g, -MARGIN + 0.3, 10)).toBe(0);
    // Far away it is as at the border: no holes in the data.
    expect(Number.isFinite(groundZ(g, -500, 900))).toBe(true);
  });

  it('is one smooth surface: its slope is what its height does (property)', () => {
    const g = plainGround({ roll: [{ size: 5, high: 0.6, seed: 3 }], hills: [{ at: [8, 8], rx: 6, ry: 5, high: 2 }] }, 16, 16);
    fc.assert(
      fc.property(fc.double({ min: 0.5, max: 15.5, noNaN: true }), fc.double({ min: 0.5, max: 15.5, noNaN: true }), (x, y) => {
        const { z, gx, gy } = groundAt(g, x, y);
        const e = 1e-4;
        expect(Math.abs(gx - (groundZ(g, x + e, y) - groundZ(g, x - e, y)) / (2 * e))).toBeLessThan(2e-3);
        expect(Math.abs(gy - (groundZ(g, x, y + e) - groundZ(g, x, y - e)) / (2 * e))).toBeLessThan(2e-3);
        expect(Math.abs(z - landAt(g.def, x, y))).toBeLessThan(0.03);
      })
    );
  });

  it('takes a road in: level across, with a slope on both sides, and the land as it was further out', () => {
    const line = Array.from({ length: 120 }, (_, i): Vec2 => [4 + i * 0.1, 10]);
    const bed = (height: number, lean = 0, until = 120) => ({ centre: line, tangent: line.map((): Vec2 => [1, 0]), half: line.map(() => 1), height: line.map(() => height), lean: line.map(() => lean), laid: (i: number) => i < until, soft: 2 });
    const g = plainGround(flat, 20, 20);
    layRoads(g, [bed(1)]);
    for (const off of [-0.9, 0, 0.9]) expect(groundZ(g, 10, 10 + off)).toBeCloseTo(1, 2);
    expect(groundZ(g, 10, 12.1)).toBeGreaterThan(0.05);
    expect(groundZ(g, 10, 12.1)).toBeLessThan(0.95);
    expect(groundZ(g, 10, 13.6)).toBe(0);
    // Where it is a bridge the land stays as it is.
    const h = plainGround(flat, 20, 20);
    layRoads(h, [bed(1, 0, 40)]);
    expect(groundZ(h, 6, 10)).toBeCloseTo(1, 2);
    expect(groundZ(h, 12, 10)).toBe(0);
    // Leaning: the left side higher.
    const k = plainGround(flat, 20, 20);
    layRoads(k, [bed(0, 0.2)]);
    expect(groundAt(k, 10, 10).gy).toBeCloseTo(0.2, 2);
  });

  it('has dents and bumps', () => {
    const g = plainGround(flat, 20, 20);
    press(g, [{ x: 10, y: 10, r: 1, high: -0.2 }, { x: 15, y: 10, r: 1, high: 0.2 }]);
    expect(groundZ(g, 10, 10)).toBeCloseTo(-0.2, 1);
    expect(groundZ(g, 15, 10)).toBeCloseTo(0.2, 1);
    expect(groundZ(g, 12.5, 10)).toBe(0);
  });

  it('has water only where it lies low enough, in its own rectangle and along its own brook', () => {
    const g = plainGround({ hills: [{ at: [5, 5], rx: 4, ry: 4, high: -1 }, { at: [15, 5], rx: 4, ry: 4, high: -1 }], waters: [{ rect: [0, 0, 10, 10], z: -0.4 }], brooks: [{ line: [[0, 16], [20, 16]], half: 0.5, z: -0.6, soft: 1, water: -0.5 }] }, 20, 20);
    expect(waterDepth(g, 5, 5)).toBeCloseTo(0.6, 1);
    expect(waterDepth(g, 8.9, 5)).toBe(0);
    expect(waterDepth(g, 15, 5)).toBe(0);
    expect(waterDepth(g, 10, 16)).toBeCloseTo(0.1, 1);
    expect(waterDepth(g, 10, 18)).toBe(0);
  });

  it('carries what stands on it', () => {
    const g = plainGround({ hills: [{ at: [10, 10], rx: 6, ry: 6, high: 2 }] }, 20, 20);
    const [a, b] = grounded(g, [{ x: 10, y: 10 }, { x: 10, y: 10, z: 1 }]);
    expect(a!.z).toBeCloseTo(2, 1);
    expect(b!.z! - a!.z!).toBeCloseTo(1, 9);
    const things = [{ x: 1, y: 1 }];
    expect(grounded(undefined, things)).toBe(things);
  });

  it('a dyke along a bent line is as high everywhere on it, and reaches as far to all sides', () => {
    const def: LandDef = { banks: [{ line: [[4, 4], [12, 10], [12, 18]], half: 2, high: 1 }] };
    for (const [x, y] of [[4, 4], [8, 7], [12, 10], [12, 14], [12, 18]] as const) expect(landAt(def, x, y)).toBeCloseTo(1, 9);
    // One metre square to the slanting piece, to the upright one, and beyond both ends.
    for (const [x, y] of [[8.6, 6.2], [7.4, 7.8], [13, 14], [11, 14], [12, 19], [3.2, 3.4]] as const) expect(landAt(def, x, y), `${x} ${y}`).toBeCloseTo(0.75 ** 3, 9);
    for (const [x, y] of [[9.3, 5.3], [14.1, 14], [9.8, 14], [12, 20.1], [4, 1.9], [1.9, 4]] as const) expect(landAt(def, x, y), `${x} ${y}`).toBe(0);
  });

  it('eases out of yards, brooks and the place itself as it should: half way, half as high', () => {
    const line: Vec2[] = [[0, 5], [20, 5]];
    const plateau = { at: [10, 5] as Vec2, rx: 90, ry: 90, high: 2, top: 0.9 };
    const yard: LandDef = { hills: [plateau], flats: [{ rect: [4, 2, 8, 6], z: 1, soft: 2 }] };
    for (const [x, y] of [[9, 4], [3, 4], [6, 7], [6, 1]] as const) expect(landAt(yard, x, y), `${x} ${y}`).toBeCloseTo(1.5, 9);
    const far = 2 * Math.SQRT1_2 * 0.5;
    for (const [x, y] of [[8 + far, 6 + far], [4 - far, 2 - far]] as const) expect(landAt(yard, x, y)).toBeCloseTo(1.5, 9);
    expect(landAt({ brooks: [{ line, half: 0.5, z: -1, soft: 1.5, water: -0.8 }] }, 9, 6.25)).toBeCloseTo(-0.5, 9);
    // The place ends at 20, the plain begins eight metres further on.
    const g = plainGround({ hills: [plateau] }, 20, 10);
    for (const [x, y] of [[24, 5], [-4, 5], [10, 14], [10, -4]] as const) expect(groundZ(g, x, y), `${x} ${y}`).toBeCloseTo(1, 2);
    for (const [x, y] of [[20, 5], [0, 5], [10, 10], [10, 0], [19.9, 9.9]] as const) expect(groundZ(g, x, y)).toBeCloseTo(2, 2);
    for (const [x, y] of [[28.5, 5], [-8.5, 5], [10, 18.5], [10, -8.5]] as const) expect(groundZ(g, x, y)).toBe(0);
  });

  it('a level slope is read as it is, in height and in steepness, everywhere between the points of the grid', () => {
    const g = plainGround(flat, 8, 8);
    for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) g.z[j * g.nx + i] = 0.3 * (g.x0 + i * g.cell) - 0.2 * (g.y0 + j * g.cell) + 1;
    for (const [x, y] of [[3, 4], [3.1, 4.07], [0.04, 7.96], [5.55, 2.22], [-2.3, 9.9]] as const) {
      const { z, gx, gy } = groundAt(g, x, y);
      expect(z).toBeCloseTo(0.3 * x - 0.2 * y + 1, 5);
      expect(gx).toBeCloseTo(0.3, 4);
      expect(gy).toBeCloseTo(-0.2, 4);
    }
    // One point pulled up: three quarters of it in the middle both ways, an eighth at the next point.
    const h = plainGround(flat, 8, 8);
    const [i, j] = [60, 50];
    h.z[j * h.nx + i] = 1;
    const at = (a: number, b: number) => groundZ(h, h.x0 + (i + a) * h.cell, h.y0 + (j + b) * h.cell);
    expect(at(0, 0)).toBeCloseTo(0.75 * 0.75, 6);
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) expect(at(a, b)).toBeCloseTo(0.75 * 0.125, 6);
    expect(at(1, 1)).toBeCloseTo(0.125 ** 2, 6);
    expect(at(1.5, 0)).toBeCloseTo(0, 6);
  });

  it('where two roads meet neither has a step, and the one further in counts more', () => {
    const road = (height: number, flatly: boolean) => {
      const centre = Array.from({ length: 160 }, (_, i): Vec2 => (flatly ? [2 + i * 0.1, 10] : [10, 2 + i * 0.1]));
      return { centre, tangent: centre.map((): Vec2 => (flatly ? [1, 0] : [0, 1])), half: centre.map(() => 1), height: centre.map(() => height), lean: centre.map(() => 0), laid: () => true, soft: 2 };
    };
    const g = plainGround(flat, 20, 20);
    layRoads(g, [road(1, true), road(2, false)]);
    expect(groundZ(g, 10, 10)).toBeCloseTo(1.5, 2);
    expect(groundZ(g, 5, 10)).toBeCloseTo(1, 2);
    expect(groundZ(g, 10, 5)).toBeCloseTo(2, 2);
    expect(groundZ(g, 10.8, 10)).toBeLessThan(1.4);
    expect(groundZ(g, 10.8, 10)).toBeGreaterThan(1.05);
    expect(groundZ(g, 10, 10.8)).toBeGreaterThan(1.6);
  });

  it('a dent is as deep as it says in the middle, and round', () => {
    const g = plainGround(flat, 20, 20);
    press(g, [{ x: 10, y: 8, r: 3, high: -0.5 }]);
    for (const [x, y, d] of [[10, 8, 0], [11.5, 8, 0.25], [8.5, 8, 0.25], [10, 9.5, 0.25], [10, 6.5, 0.25], [11.2, 9.6, 4 / 9], [7.9, 8, 0.49]] as const) expect(groundZ(g, x, y), `${x} ${y}`).toBeCloseTo(-0.5 * (1 - d) ** 2, 1.9);
    for (const [x, y] of [[13.4, 8], [6.6, 8], [10, 11.4], [10, 4.6], [12.5, 10.5]] as const) expect(groundZ(g, x, y)).toBe(0);
  });

  it('a brook is as deep as its water stands over its bed, up to its banks; of two waters the deeper counts', () => {
    const line: Vec2[] = [[0, 10], [20, 10]];
    const g = plainGround({ brooks: [{ line, half: 1, z: -1, soft: 1, water: -0.4 }], waters: [{ rect: [2, 8, 6, 12], z: -0.1 }, { rect: [2, 8, 6, 12], z: -0.7 }] }, 20, 20);
    expect(waterDepth(g, 12, 10)).toBeCloseTo(0.6, 3);
    expect(waterDepth(g, 12, 11.9)).toBe(0);
    expect(waterDepth(g, 4, 10)).toBeCloseTo(0.9, 3);
    for (const x of [1.9, 6.1]) expect(waterDepth(g, x, 10)).toBeCloseTo(0.6, 3);
    // Given the height, it does not look for it; a hollow further away holds no water of the brook.
    expect(waterDepth(g, 12, 10, -0.5)).toBeCloseTo(0.1, 9);
    expect(waterDepth(g, 12, 12.1, -3)).toBe(0);
    expect(waterDepth(g, 12, 11.9, -3)).toBeCloseTo(2.6, 9);
  });

  it('a road slanting across a hill: level or leaning on it, and half way down its side half way back to the hill', () => {
    const high = 1.2;
    const g = plainGround({ flats: [{ rect: [-50, -50, 80, 80], z: high, soft: 1 }] }, 20, 20);
    const t: Vec2 = [0.6, 0.8];
    const centre = Array.from({ length: 200 }, (_, i): Vec2 => [4 + i * 0.06, 2 + i * 0.08]);
    layRoads(g, [{ centre, tangent: centre.map(() => t), half: centre.map(() => 1), height: centre.map(() => 0.2), lean: centre.map(() => 0.1), laid: () => true, soft: 2 }]);
    /** So far left of the middle of the road, half way along it. */
    const at = (off: number) => groundZ(g, 10 - t[1] * off, 10 + t[0] * off);
    for (const off of [-0.9, -0.4, 0, 0.4, 0.9]) expect(at(off), `${off}`).toBeCloseTo(0.2 + 0.1 * off, 2);
    // The bed goes on 15 cm beyond its edge; from there it is two metres to the hill, half of the height is made after one.
    for (const side of [1, -1]) {
      const edge = 0.2 + 0.1 * 1.15 * side;
      expect(at(side * 2.15), `${side}`).toBeCloseTo((edge + high) / 2, 1.9);
      expect(at(side * 1.15)).toBeCloseTo(edge, 1.9);
      expect(at(side * 3.5)).toBeCloseTo(high, 6);
    }
  });

  it('waves lift the land as they are, and a slanting hill is long where it points', () => {
    const roll = { size: 4, high: 0.5, seed: 9 };
    for (const [x, y] of [[1, 2], [7.3, 3.1], [12, 18]] as const) expect(landAt({ roll: [roll] }, x, y)).toBeCloseTo(0.5 * waves(x / 4, y / 4, 9), 12);
    const hill: LandDef = { hills: [{ at: [10, 10], rx: 6, ry: 2, high: 1, along: [3, 4] }] };
    for (const side of [1, -1]) {
      expect(landAt(hill, 10 + side * 3 * 0.6, 10 + side * 3 * 0.8)).toBeCloseTo(0.75 ** 3, 9);
      expect(landAt(hill, 10 - side * 0.8, 10 + side * 0.6)).toBeCloseTo(0.75 ** 3, 9);
      expect(landAt(hill, 10 + side * 3 * 0.6, 10 - side * 3 * 0.8)).toBe(0);
    }
  });

  it('a pond ends at its rectangle on every side', () => {
    const g = plainGround({ waters: [{ rect: [4, 6, 10, 12], z: 0.3 }] }, 20, 20);
    for (const [x, y] of [[4, 9], [10, 9], [7, 6], [7, 12]] as const) expect(waterDepth(g, x, y), `${x} ${y}`).toBeCloseTo(0.3, 9);
    for (const [x, y] of [[3.9, 9], [10.1, 9], [7, 5.9], [7, 12.1]] as const) expect(waterDepth(g, x, y), `${x} ${y}`).toBe(0);
  });
});
