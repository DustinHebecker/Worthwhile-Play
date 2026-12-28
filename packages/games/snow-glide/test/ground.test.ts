import { describe, expect, it } from 'vitest';
import { heightOn, makeGrid, settled } from '../src/gfx/ground';
import { mountainOf } from '../src/mountains';

const m = mountainOf('lights');
describe('the drawn surface', () => {
  const surface = heightOn(makeGrid(m, false));
  it('is the mountain itself on the way, to a hand’s breadth or two', () => {
    for (let x = 5; x < m.def.end; x += 7.3) {
      if (Math.abs(x - m.def.launches[0]! - 8) < 12 || m.def.kickers.some((k) => Math.abs(x - k.x) < 3)) continue;
      for (const u of [-6, 0, 5]) expect(Math.abs(surface(x, m.centre(x) + u) - m.height(x, m.centre(x) + u)), `${x} ${u}`).toBeLessThan(0.35);
    }
  });
  it('carries what stands beside the way, and moves nothing on it', () => {
    for (const s of m.solids.filter((o) => o.kind === 'tree')) {
      const [x, y] = s.a;
      const t = settled(m, surface, s);
      if (Math.abs(y - m.centre(x)) < m.half(x)) expect(t).toBe(s);
      else expect(t.a[2] - surface(x, y)).toBeCloseTo(s.a[2] - m.height(x, y));
      expect(t.b[2] - t.a[2]).toBeCloseTo(s.b[2] - s.a[2]);
    }
  });
});
