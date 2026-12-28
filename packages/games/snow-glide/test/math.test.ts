import { describe, expect, it } from 'vitest';
import { clamp, cross, curve, descent, lines, mix, smooth, unit, wrap } from '../src/math';

describe('math', () => {
  it('clamps, mixes and wraps', () => {
    expect([clamp(-2, -1, 1), clamp(0.5, -1, 1), clamp(3, -1, 1)]).toEqual([-1, 0.5, 1]);
    expect(mix(2, 6, 0.25)).toBe(3);
    expect([smooth(0, 2, -1), smooth(0, 2, 1), smooth(0, 2, 5)]).toEqual([0, 0.5, 1]);
    expect(wrap(3 * Math.PI + 0.5)).toBeCloseTo(-Math.PI + 0.5);
    expect(wrap(-0.3)).toBeCloseTo(-0.3);
    expect(cross([1, 0, 0], [0, 1, 0])).toEqual([0, 0, 1]);
    expect(unit([0, 0, 0])).toEqual([1, 0, 0]);
    expect(unit([0, 3, 4])).toEqual([0, 0.6000000000000001, 0.8]);
  });
  it('runs smooth curves through their knots and stays constant beyond', () => {
    const f = curve([[0, 1], [10, 5], [20, 3]]);
    expect([f(-5), f(0), f(10), f(20), f(99)]).toEqual([1, 1, 5, 3, 3]);
    expect(f(5)).toBeCloseTo(3 - (10 * 0.1) / 8);
    const g = lines([[0, 1], [10, 5]]);
    expect([g(-1), g(2.5), g(11)]).toEqual([1, 2, 5]);
  });
  it('adds up gradients exactly', () => {
    const z = descent([[-10, 0.5], [0, 0.5], [10, 1.5], [20, 1.5]]);
    expect(z(0)).toBe(0);
    expect(z(-10)).toBeCloseTo(-5);
    expect(z(-14)).toBeCloseTo(-7);
    expect(z(5)).toBeCloseTo((0.5 + 1) / 2 * 5);
    expect(z(10)).toBeCloseTo(10);
    expect(z(24)).toBeCloseTo(10 + 14 * 1.5);
  });
});
