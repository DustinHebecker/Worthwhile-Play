import { describe, expect, it } from 'vitest';
import { distance, onSlope } from '../src/mountain';
import { mountainOf } from '../src/mountains';
import { dot, length, sub, type Vec3 } from '../src/math';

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
  it('goes down all the way except on its ramps', () => {
    for (let x = 0; x < m.def.end; x += 5) {
      if (m.def.kickers.some((k) => x + 5 > k.x - k.long && x < k.x + 1)) continue;
      expect(m.height(x + 5, m.centre(x + 5)), `at ${x}`).toBeLessThan(m.height(x, m.centre(x)) + 0.6);
    }
  });
  it('breaks off at the edge and nowhere else', () => {
    const drop = (x: number) => m.height(x, m.centre(x)) - m.height(x + 16, m.centre(x + 16));
    expect(drop(m.def.launches[0]!)).toBeGreaterThan(45);
    for (let x = 0; x < m.def.end; x += 4) if (Math.abs(x + 8 - m.def.launches[0]!) > 26) expect(drop(x), `at ${x}`).toBeLessThan(12);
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
  const standing = m.solids.filter((s) => s.kind !== 'bridge' && s.a[0] > 40 && s.a[0] < m.def.launches[0]!).concat(m.solids.filter((s) => s.kind === 'tree' && s.a[0] > 1130 && s.a[0] < m.def.end)).filter((s) => Math.abs(s.a[1] - m.centre(s.a[0])) < m.piste(s.a[0]) + 1);
  it('leaves a gap of at least five metres on every stretch of piste', () => {
    for (const s of standing) {
      const x = s.a[0];
      const half = m.half(x);
      const taken = m.solids.filter((o) => o.kind !== 'bridge' && Math.abs(o.a[0] - x) < 6).map((o) => [o.a[1] - m.centre(o.a[0]) - o.ra, o.a[1] - m.centre(o.a[0]) + o.ra] as const).sort((a, b) => a[0] - b[0]);
      let [free, from] = [0, -half];
      for (const [a, b] of taken) {
        free = Math.max(free, Math.min(half, a) - from);
        from = Math.max(from, b);
      }
      expect(Math.max(free, half - from), `at ${x}`).toBeGreaterThan(5);
    }
  });
  it('is seen from behind the figure at least 45 m ahead: two seconds at full speed', () => {
    expect(standing.length).toBeGreaterThan(15);
    for (const s of standing) {
      const x = s.a[0] - 45;
      const eye: Vec3 = [x - 6, m.centre(x - 6), m.height(x - 6, m.centre(x - 6)) + 3.2];
      const top: Vec3 = [s.b[0], s.b[1], s.b[2] + s.rb];
      const way = sub(top, eye);
      for (let k = 2; k < length(way) - 3; k += 2) {
        const t = k / length(way);
        const p = [eye[0] + way[0] * t, eye[1] + way[1] * t, eye[2] + way[2] * t] as const;
        expect(p[2], `${s.kind} at ${s.a[0]}, hidden at ${p[0]}`).toBeGreaterThan(m.height(p[0], p[1]));
      }
    }
  });
});
