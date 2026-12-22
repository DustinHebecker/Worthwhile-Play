// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { dotPlot, niceStep, ticks } from '../src/plot';

describe('dot plot helpers', () => {
  it('picks 1, 2 or 5 × 10^k steps', () => {
    expect(niceStep(20, 5)).toBe(5);
    expect(niceStep(99, 5)).toBe(20);
    expect(niceStep(9801, 4)).toBe(5000);
    expect(niceStep(0, 4)).toBe(1);
  });

  it('ticks cover the range without crowding', () => {
    fc.assert(fc.property(fc.integer({ min: -10000, max: 10000 }), fc.integer({ min: 0, max: 20000 }), (lo, span) => {
      const hi = lo + span;
      const r = ticks(lo, hi, 4);
      expect(r.lo).toBeLessThanOrEqual(lo);
      expect(r.hi).toBeGreaterThanOrEqual(hi);
      expect(r.values.length).toBeGreaterThanOrEqual(2);
      expect(r.values.length).toBeLessThanOrEqual(7);
    }));
  });

  it('draws one dot per pair, rings the latest and labels the image', () => {
    const svg = dotPlot([{ x: 1, y: 2 }, { x: 5, y: -3 }, { x: 20, y: 40 }], 0, 20, 1, 'plot');
    expect(svg.getAttribute('role')).toBe('img');
    expect(svg.getAttribute('aria-label')).toBe('plot');
    expect(svg.querySelectorAll('.bb-plot-point')).toHaveLength(3);
    expect(svg.querySelectorAll('.bb-plot-ring')).toHaveLength(1);
    expect(svg.querySelector('.is-latest title')?.textContent).toBe('x = 5 → f(x) = −3');
    for (const c of svg.querySelectorAll('circle')) {
      expect(Number(c.getAttribute('cx'))).toBeGreaterThanOrEqual(0);
      expect(Number(c.getAttribute('cy'))).toBeGreaterThanOrEqual(0);
      expect(Number(c.getAttribute('cy'))).toBeLessThanOrEqual(200);
    }
  });
});
