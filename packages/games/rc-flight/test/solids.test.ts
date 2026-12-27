import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { add, attitude, axesOf, length, type Vec3 } from '../src/math';
import { boundOf, distanceTo, extentOf, leaned, moved, normalAt, type Solid } from '../src/solids';

const box: Solid = { kind: 'box', at: [1, 2, 3], half: [2, 1, 0.5] };
const turned: Solid = { ...box, yaw: Math.PI / 2 };
const ball: Solid = { kind: 'ball', at: [0, 0, 5], r: 2 };
const bar: Solid = { kind: 'bar', a: [0, 0, 0], b: [10, 0, 0], r: 0.5 };
const arches: Solid = { kind: 'arches', at: [0, 0, 5], half: [2, 20, 6], openings: [{ y: 5, r: 4, z: 3 }] };
const oblique: Solid = { ...arches, at: [3, -6, 5], yaw: 0.9, openings: [{ y: -1, r: 4, z: 3 }] };
const pane: Solid = { kind: 'pane', at: [1, 2, 6], u: [3, 0, 0], v: [0, 1.2, 1.6], thick: 0.1 };

describe('distance', () => {
  it('to a slanting plate: its face, its edges, its corner', () => {
    // Across it: up and back, at right angles to both of its sides.
    const [n, e]: [Vec3, Vec3] = [[0, -0.8, 0.6], [0, 0.6, 0.8]];
    const c: Vec3 = [1, 2, 6];
    for (const side of [1, -1]) expect(distanceTo(pane, add(c, n, side * 1.1))).toBeCloseTo(1, 9);
    expect(distanceTo(pane, c)).toBeCloseTo(-0.1, 9);
    expect(distanceTo(pane, add(add(c, n, 0.5), [2.5, 0, 0]))).toBeCloseTo(0.4, 9);
    expect(distanceTo(pane, add(c, [5, 0, 0]))).toBeCloseTo(2, 9);
    expect(distanceTo(pane, add(c, e, 5))).toBeCloseTo(3, 9);
    expect(distanceTo(pane, add(add(c, e, 6), [6, 0, 0]))).toBeCloseTo(5, 9);
    normalAt(pane, add(c, n, 0.6)).forEach((v, i) => expect(v).toBeCloseTo(n[i]!, 3));
    expect(boundOf(pane)).toEqual({ at: c, r: expect.closeTo(Math.hypot(3, 2, 0.1), 9) });
    expect(extentOf(pane)).toEqual([[expect.closeTo(-2, 9), expect.closeTo(4, 9)], [expect.closeTo(0.72, 9), expect.closeTo(3.28, 9)], [expect.closeTo(4.34, 9), expect.closeTo(7.66, 9)]]);
  });
  it('to a box, also a turned one', () => {
    expect(distanceTo(box, [4, 2, 3])).toBeCloseTo(1, 9);
    expect(distanceTo(box, [1, 2, 3])).toBeCloseTo(-0.5, 9);
    expect(distanceTo(box, [6, 6, 3])).toBeCloseTo(Math.hypot(3, 3), 9);
    expect(distanceTo(turned, [1, 5, 3])).toBeCloseTo(1, 9);
    expect(distanceTo(turned, [3, 2, 3])).toBeCloseTo(1, 9);
  });
  it('to balls and bars with round ends', () => {
    expect(distanceTo(ball, [0, 0, 9])).toBeCloseTo(2, 9);
    expect(distanceTo(bar, [5, 2, 0])).toBeCloseTo(1.5, 9);
    expect(distanceTo(bar, [13, 4, 0])).toBeCloseTo(4.5, 9);
  });
  it('leaves arches open below their round tops', () => {
    expect(distanceTo(arches, [0, 5, 3])).toBeCloseTo(4, 9);
    expect(distanceTo(arches, [0, 5, 0])).toBeCloseTo(4, 9);
    expect(distanceTo(arches, [0, 5, 6.5])).toBeCloseTo(0.5, 9);
    expect(distanceTo(arches, [0, 5, 8])).toBeLessThan(0);
    expect(distanceTo(arches, [0, 10, 0])).toBeLessThan(0);
  });
  it('turns arches about their middle, openings and all', () => {
    // 5 m along the wall from its middle lies the opening.
    const at = (along: number, z: number, across = 0): [number, number, number] => [3 - Math.sin(0.9) * along + Math.cos(0.9) * across, -6 + Math.cos(0.9) * along + Math.sin(0.9) * across, z];
    expect(distanceTo(oblique, at(5, 3))).toBeCloseTo(4, 9);
    expect(distanceTo(oblique, at(5, 6.5))).toBeCloseTo(0.5, 9);
    expect(distanceTo(oblique, at(-5, 3))).toBeLessThan(-1);
    expect(distanceTo(oblique, at(-5, 3, 5))).toBeCloseTo(3, 9);
  });
  it('to a pitched roof: gable ends, slopes, eaves', () => {
    const roof: Solid = { kind: 'gable', at: [0, 0, 5], half: [4, 3, 3] };
    expect(distanceTo(roof, [6, 0, 6])).toBeCloseTo(2, 9);
    expect(distanceTo(roof, [0, 0, 4])).toBeCloseTo(1, 9);
    expect(distanceTo(roof, [0, 1.5 + Math.SQRT1_2, 6.5 + Math.SQRT1_2])).toBeCloseTo(1, 9);
    expect(distanceTo(roof, [0, 0, 7.9])).toBeLessThan(0);
    expect(distanceTo({ ...roof, yaw: Math.PI / 2 }, [0, 6, 6])).toBeCloseTo(2, 9);
    normalAt(roof, [0, -2.5, 7]).forEach((n, i) => expect(n).toBeCloseTo([0, -Math.SQRT1_2, Math.SQRT1_2][i]!, 3));
  });
  it('goes along when the solid is moved and turned', () => {
    const roof: Solid = { kind: 'gable', at: [1, 0, 5], half: [4, 3, 3], yaw: 0.3 };
    for (const s of [box, turned, ball, bar, arches, oblique, roof, pane])
      for (const p of [[4, 1, 6], [-2, 3, 2], [0.5, -6, 9], [-0.9, -2.9, 3]] as Vec3[]) {
        const [c, n] = [Math.cos(0.8), Math.sin(0.8)];
        expect(distanceTo(moved(s, [7, -4, 2], 0.8), [7 + p[0] * c - p[1] * n, -4 + p[0] * n + p[1] * c, 2 + p[2]])).toBeCloseTo(distanceTo(s, p), 9);
      }
  });
  it('leans with what it belongs to: a box becomes a plate of the same size', () => {
    const axes = axesOf(attitude(0.8, 0.5, -0.4));
    for (const s of [box, { ...box, yaw: 0.7 } as Solid, ball, bar, pane])
      for (const p of [[4, 1, 6], [-2, 3, 2], [0.5, -6, 9]] as Vec3[]) {
        const there = add(add(add([7, -4, 2], axes.f, p[0]), axes.l, p[1]), axes.u, p[2]);
        expect(distanceTo(leaned(s, [7, -4, 2], axes), there)).toBeCloseTo(distanceTo(s, p), 9);
      }
  });
  it('stays inside its extent, and reaches its edges', () => {
    const roof: Solid = { kind: 'gable', at: [1, 0, 5], half: [4, 3, 3], yaw: 0.3 };
    for (const s of [box, { ...box, yaw: 0.7 } as Solid, turned, ball, bar, arches, oblique, roof, pane]) {
      const e = extentOf(s);
      const c = fc.double({ min: -1, max: 1, noNaN: true });
      // Beyond any side the distance is at least that far.
      fc.assert(
        fc.property(fc.tuple(c, c, c), fc.integer({ min: 0, max: 2 }), fc.boolean(), fc.double({ min: 0.01, max: 4, noNaN: true }), (u, i, up, out) => {
          const p = e.map(([a, b], k) => (a + b) / 2 + (u[k]! * (b - a)) / 2) as [number, number, number];
          p[i] = up ? e[i]![1] + out : e[i]![0] - out;
          expect(distanceTo(s, p)).toBeGreaterThan(s.kind === 'gable' ? 0 : out - 1e-9);
        })
      );
    }
    expect(extentOf(turned)).toEqual([[expect.closeTo(0, 9), expect.closeTo(2, 9)], [expect.closeTo(0, 9), expect.closeTo(4, 9)], [2.5, 3.5]]);
    expect(extentOf(roof)[2]).toEqual([5, 8]);
  });
  it('has normals that point away', () => {
    const near = (n: Vec3, m: Vec3) => n.forEach((c, i) => expect(c).toBeCloseTo(m[i]!, 3));
    near(normalAt(box, [3.1, 2, 3]), [1, 0, 0]);
    near(normalAt(ball, [0, -3, 5]), [0, -1, 0]);
    near(normalAt(bar, [5, 0, -1]), [0, 0, -1]);
  });
  it('is never larger than the way outside the ball around the solid', () => {
    const c = fc.double({ min: -30, max: 30, noNaN: true });
    fc.assert(
      fc.property(fc.constantFrom(box, turned, ball, bar, arches, oblique, pane), c, c, c, (s, x, y, z) => {
        const b = boundOf(s);
        expect(distanceTo(s, [x, y, z])).toBeGreaterThanOrEqual(length(add([x, y, z], b.at, -1)) - b.r - 1e-9);
      })
    );
  });
});
