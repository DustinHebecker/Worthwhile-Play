import { describe, expect, it } from 'vitest';
import { distance, onSlope } from '../src/mountain';
import { mountainOf } from '../src/mountains';
import { dot } from '../src/math';

const m = mountainOf('lights');
describe('distance to solids', () => {
  const pole = { kind: 'crag', a: [0, 0, 0], b: [0, 0, 10], ra: 2, rb: 1, vary: 0 } as const;
  it('is measured to the surface, with the radius of that height', () => {
    expect(distance(pole, [5, 0, 5]).d).toBeCloseTo(3.5);
    expect(distance(pole, [5, 0, 5]).out).toEqual([1, 0, 0]);
    expect(distance(pole, [0, 0, 14]).d).toBeCloseTo(3);
    expect(distance(pole, [0, 1, 0]).d).toBeCloseTo(-1);
    expect(distance(pole, [0, 0, 5]).out).toEqual([0, 0, 1]);
  });
});
describe('the slope', () => {
  it('stands upright on the snow with its axes', () => {
    const n = m.normal(130, m.centre(130));
    const { f, l } = onSlope(n, 0.7);
    for (const v of [dot(f, n), dot(l, n), dot(f, l)]) expect(v).toBeCloseTo(0);
    expect(Math.atan2(f[1], f[0])).toBeCloseTo(0.7);
    expect(l[0] * -Math.sin(0.7) + l[1] * Math.cos(0.7)).toBeGreaterThan(0.8);
  });
  it('names its snow', () => {
    expect(m.snow(60, m.centre(60)).piste).toBe(1);
    expect(m.snow(60, m.centre(60) + 13)).toEqual({ ice: 0, piste: 0 });
    const ice = m.def.ice[0]!;
    expect(m.snow(ice.x, m.centre(ice.x) + ice.u)).toEqual({ ice: 1, piste: 0 });
  });
  it('carries in rising air and pulls in sinking air, up to a ceiling', () => {
    for (const a of m.def.airs) {
      const y = m.centre(a.x) + a.u;
      const z = m.height(a.x, y);
      expect(Math.sign(m.lift([a.x, y, z + 20]))).toBe(Math.sign(a.up));
      expect(Math.abs(m.lift([a.x, y, z + a.top + 1]))).toBeLessThan(0.2);
    }
    expect(m.lift([300, 0, 300])).toBe(0);
  });
});
describe('what stands in the way', () => {
  it('is found by the search near a place', () => {
    for (const s of m.solids.slice(0, 200)) expect(m.near(s.a[0] + 3, 4)).toContain(s);
  });
});
