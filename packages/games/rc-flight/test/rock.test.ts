import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { dot, length, type Vec3 } from '../src/math';
import { GLOOM, heightAt, lightAt, nearRock, rockOf, SQUARE, underRock, type Lamp } from '../src/rock';

/** A slab 20 m high over x = −10 … 10 with a passage of 8 m through its middle, and beside it a slope of 45 degrees. */
const slab = rockOf([20, 10], (x) => (Math.abs(x) <= 6 ? 8 : 0), (x) => (Math.abs(x) <= 10 ? 20 : 0));
const slope = rockOf([20, 20], () => 0, (x) => Math.max(0, x + 20));

describe('the surfaces of a hollow hill', () => {
  it('are known at the corners of squares and straight between them', () => {
    expect(slab.size).toEqual([21, 11]);
    expect(slab.from).toEqual([-20, -10]);
    expect(heightAt(slab, 'over', 0, 0)).toEqual([20, 0, 0, 20]);
    expect(heightAt(slab, 'over', 11, 3)).toEqual([10, -20 / SQUARE, 0, 0]);
    expect(heightAt(slope, 'over', 3.3, -7.1)![0]).toBeCloseTo(23.3, 5);
    expect(heightAt(slab, 'over', 20, 10)).not.toBeNull();
    for (const [x, y] of [[20.1, 0], [-20.1, 0], [0, 10.1], [0, -10.1]] as const) expect(heightAt(slab, 'over', x, y)).toBeNull();
  });
  it('keep east and north apart, up to the last corner', () => {
    const plane = rockOf([10, 6], (x, y) => 5 + x + 3 * y, (x, y) => 40 - 2 * x + y);
    for (const [x, y] of [[-10, -6], [10, 6], [10, -6], [-10, 6], [3.3, 1.7], [0.4, 0.3]] as const) {
      heightAt(plane, 'under', x, y)!.slice(0, 3).forEach((c, i) => expect(c, `${x} ${y}`).toBeCloseTo([5 + x + 3 * y, 1, 3][i]!, 4));
      heightAt(plane, 'over', x, y)!.slice(0, 3).forEach((c, i) => expect(c, `${x} ${y}`).toBeCloseTo([40 - 2 * x + y, -2, 1][i]!, 4));
    }
  });
  it('are folded along the line between the eastern and the northern corner of a square', () => {
    // One corner stands out of a level surface: first the south-western, then the north-eastern one.
    const south = rockOf([4, 4], (x, y) => (x === 0 && y === 0 ? 8 : 0), () => 20);
    expect(heightAt(south, 'under', 0.5, 0.5)).toEqual([4, -4, -4, 0]);
    expect(heightAt(south, 'under', 0.5, 0.25)![0]).toBeCloseTo(5, 9);
    expect(heightAt(south, 'under', 1.5, 1.5)).toEqual([0, 0, 0, 0]);
    expect(heightAt(south, 'under', 1, 1)![0]).toBeCloseTo(0, 9);
    const north = rockOf([4, 4], (x, y) => (x === 2 && y === 2 ? 8 : 0), () => 20);
    expect(heightAt(north, 'under', 1.5, 1.5)).toEqual([4, 4, 4, 0]);
    expect(heightAt(north, 'under', 1.75, 1.5)![0]).toBeCloseTo(5, 9);
    expect(heightAt(north, 'under', 0.5, 0.5)).toEqual([0, 0, 0, 0]);
    expect(heightAt(north, 'under', 1.8, 0.1)![0]).toBeCloseTo(0, 9);
  });
  it('run on from one triangle into the next without a step, and rise as they say', () => {
    const bumpy = rockOf([20, 20], () => 0, (x, y) => 20 + 3 * Math.sin(x) + 2 * Math.cos(y * 1.3));
    const c = fc.double({ min: -19, max: 19, noNaN: true });
    fc.assert(
      fc.property(c, c, (x, y) => {
        const [z, dx, dy] = heightAt(bumpy, 'over', x, y)!;
        for (const [ex, ey] of [[1e-4, 0], [-1e-4, 0], [0, 1e-4], [0, -1e-4]] as const) expect(Math.abs(heightAt(bumpy, 'over', x + ex, y + ey)![0] - z)).toBeLessThan(0.002);
        const [s, t] = [((x + 20) / SQUARE) % 1, ((y + 20) / SQUARE) % 1];
        // Well inside one triangle its slope tells the way to a point nearby.
        if (Math.min(s, t, Math.abs(1 - s - t)) > 0.1 && Math.max(s, t) < 0.9) expect(heightAt(bumpy, 'over', x + 0.05, y - 0.05)![0]).toBeCloseTo(z + 0.05 * dx - 0.05 * dy, 6);
      })
    );
  });
});

describe('distance to the rock', () => {
  it('from above, from a cave below, and inside', () => {
    expect(nearRock(slab, [0, 0, 23])).toEqual({ d: 3, normal: [-0, -0, 1], top: true });
    expect(nearRock(slab, [0, 0, 5])).toEqual({ d: 3, normal: [0, 0, -1], top: false });
    expect(nearRock(slab, [0, 0, 10])).toMatchObject({ d: -2, top: false });
    expect(nearRock(slab, [0, 0, 19])).toMatchObject({ d: -1, top: true });
    // No cave here: it is rock down to the ground.
    expect(nearRock(slab, [9, 0, 1])!.d).toBe(-19);
    expect(nearRock(slab, [16, 0, 1])).toBeNull();
    expect(nearRock(slab, [25, 0, 1])).toBeNull();
  });
  it('to a slope is measured at right angles, and its normal leads away', () => {
    const near = nearRock(slope, [0, 0, 22])!;
    expect(near.d).toBeCloseTo(Math.SQRT2, 5);
    near.normal.forEach((c, i) => expect(c).toBeCloseTo([-Math.SQRT1_2, 0, Math.SQRT1_2][i]!, 5));
    const rising = rockOf([20, 20], (_x, y) => 10 + 2 * y, (_x, y) => 60 - 3 * y);
    const n = nearRock(rising, [1, 2, 60])!.normal;
    [0, 3, 1].forEach((c, i) => expect(n[i]).toBeCloseTo(c / Math.sqrt(10), 5));
    const m = nearRock(rising, [1, 2, 9])!.normal;
    [0, 2, -1].forEach((c, i) => expect(m[i]).toBeCloseTo(c / Math.sqrt(5), 5));
    for (const p of [[3, 1, 4], [-5, 2, 6], [6.9, 0, 3], [8.5, 0, 30]] as Vec3[]) expect(length(nearRock(slab, p)!.normal)).toBeCloseTo(1, 6);
    // At the wall of the passage it leads back into it.
    expect(dot(nearRock(slab, [6.8, 0, 3])!.normal, [-1, 0, 0])).toBeGreaterThan(0.9);
  });
  it('to a shaft that opens high above is no less than the height of its edge', () => {
    const shaft = rockOf([20, 20], (x) => 12 + Math.max(0, x) * 20, () => 40);
    expect(nearRock(shaft, [1, 0, 5])!.d).toBeCloseTo(7, 5);
    expect(nearRock(shaft, [1, 0, 20])!.d).toBeLessThan(1);
  });
  it('knows what lies under the rock', () => {
    expect([underRock(slab, [0, 0, 5]), underRock(slab, [0, 0, 21]), underRock(slab, [9, 0, 2]), underRock(slab, [15, 0, 2]), underRock(slab, [40, 0, 2])]).toEqual([true, false, true, false, false]);
    // A crust thinner than a hand is no roof.
    expect(underRock(rockOf([4, 4], () => 9.8, () => 10), [0, 0, 5])).toBe(false);
  });
});

describe('light in the dark', () => {
  const red: Lamp = { p: [0, 0, 4], reach: 10, colour: 0xff0000, power: 0.5 };
  it('is gloom far away, brighter towards a lamp, in its colour', () => {
    expect(lightAt([red], [20, 0, 4])).toEqual(GLOOM);
    expect(lightAt([red], [0, 0, 4])).toEqual([GLOOM[0] + 0.5, GLOOM[1], GLOOM[2]]);
    expect(lightAt([red], [5, 0, 4])[0]).toBeCloseTo(GLOOM[0] + 0.125, 9);
    expect(lightAt([{ ...red, colour: 0x00ff80 }], [0, 3, 0])[1]).toBeCloseTo(GLOOM[1] + 0.125, 9);
    expect(lightAt([{ ...red, colour: 0x0000ff }], [0, 0, 4])[2]).toBeCloseTo(GLOOM[2] + 0.5, 9);
  });
  it('of several lamps adds up, but never dazzles', () => {
    const [one] = lightAt([red], [2, 0, 4]);
    expect(lightAt([red, red], [2, 0, 4])[0]).toBeCloseTo(2 * one - GLOOM[0], 9);
    expect(lightAt(Array.from({ length: 9 }, () => red), [0, 0, 4])[0]).toBe(1.2);
  });
});
