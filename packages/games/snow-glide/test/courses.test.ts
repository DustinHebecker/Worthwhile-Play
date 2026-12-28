import { describe, expect, it } from 'vitest';
import { length, sub, type Vec3 } from '../src/math';
import { DEFS, MOUNTAIN_IDS, mountainOf } from '../src/mountains';
import { THEME_IDS } from '../src/themes';

/** Places the way itself breaks off. */
const byEdge = (id: (typeof MOUNTAIN_IDS)[number], x: number, near: number) => mountainOf(id).def.launches.some((l) => Math.abs(x - l) < near);

for (const id of MOUNTAIN_IDS)
  describe(`the mountain ${id}`, () => {
    const m = mountainOf(id);
    const at = (x: number, u = 0) => m.height(x, m.centre(x) + u);
    it('has its own id and theme, and lanterns in order down to its end', () => {
      expect(DEFS[id].id).toBe(id);
      expect(THEME_IDS).toContain(m.def.theme);
      expect([...m.def.lanterns].sort((a, b) => a - b)).toEqual(m.def.lanterns);
      expect(m.def.lanterns.at(-1)).toBe(m.def.end);
    });
    it('goes down over any sixty metres of its way', () => {
      for (let x = 0; x + 60 <= m.def.end; x += 5) expect(at(x + 60), `at ${x}`).toBeLessThan(at(x) - 0.5);
    });
    it('breaks off at its edges only', () => {
      for (const l of m.def.launches) expect(at(l) - at(l + 16)).toBeGreaterThan(28);
      for (let x = 0; x < m.def.end; x += 4) if (!byEdge(id, x + 8, 26)) expect(at(x) - at(x + 16), `at ${x}`).toBeLessThan(13);
    });
    it('has a line of sight from 45 m to everything on the piste', () => {
      const standing = m.solids.filter((s) => s.kind !== 'bridge' && s.kind !== 'crown' && s.a[0] > 40 && s.a[0] < m.def.end && !byEdge(id, s.a[0] - 30, 32) && Math.abs(s.a[1] - m.centre(s.a[0])) < m.piste(s.a[0]) + 1);
      expect(standing.length).toBeGreaterThan(5);
      for (const s of standing) {
        const x = s.a[0] - 45 / m.stretch(s.a[0]);
        const behind = x - 6;
        const eye: Vec3 = [behind, m.centre(behind), at(behind) + 3.2];
        const y = (s.a[1] + s.b[1]) / 2;
        const top: Vec3 = [s.b[0], y, Math.max(s.a[2], s.b[2]) + s.rb];
        const way = sub(top, eye);
        for (let k = 2; k < length(way) - 3; k += 2) {
          const t = k / length(way);
          expect(eye[2] + way[2] * t, `${s.kind} at ${s.a[0].toFixed(0)}`).toBeGreaterThan(m.height(eye[0] + way[0] * t, eye[1] + way[1] * t));
        }
      }
    });
    it('leaves at least four metres free beside everything on the piste', () => {
      for (let x = 40; x < m.def.end; x += 3) {
        const [low, high] = [-Math.min(m.half(x), m.piste(x) + 5), Math.min(m.half(x, 1), m.piste(x) + 5)];
        if (m.piste(x) < 1) continue;
        const taken = m.solids.filter((o) => o.kind !== 'bridge' && o.kind !== 'crown' && Math.abs(o.a[0] - x) < 5).map((o) => [Math.min(o.a[1], o.b[1]) - m.centre(o.a[0]) - o.ra, Math.max(o.a[1], o.b[1]) - m.centre(o.a[0]) + o.ra] as const).sort((a, b) => a[0] - b[0]);
        let [free, from] = [0, low];
        for (const [a, b] of taken) {
          free = Math.max(free, Math.min(high, a) - from);
          from = Math.max(from, b);
        }
        expect(Math.max(free, high - from), `at ${x}`).toBeGreaterThan(4);
      }
    });
    it('keeps bridges clear of who rides under them', () => {
      for (const s of m.solids.filter((o) => o.kind === 'bridge')) for (const p of [s.a, s.b]) if (Math.abs(p[1] - m.centre(p[0])) < m.piste(p[0])) expect(p[2] - s.ra - m.height(p[0], p[1])).toBeGreaterThan(5);
    });
  });

describe('what is special', () => {
  it('bends of the Ice Serpent are banked: their outer side is higher', () => {
    const m = mountainOf('serpent');
    for (const [x, outer] of [[170, 1], [300, -1], [430, 1], [990, 1], [1115, -1], [1240, 1]] as const) expect(m.height(x, m.centre(x) + 8 * outer) - m.height(x, m.centre(x) - 8 * outer), `at ${x}`).toBeGreaterThan(3);
    expect(m.stretch(235)).toBeGreaterThan(1.3);
    expect(mountainOf('lights').stretch(235)).toBe(1);
  });
  it('the chasm of the Twin Gorge lies deep beside the ledge and comes up to it at its end', () => {
    const m = mountainOf('gorge');
    const deep = (x: number) => m.height(x, m.centre(x)) - m.height(x, m.centre(x) + m.def.trench!.u);
    for (const x of [300, 450, 600, 700]) expect(deep(x), `at ${x}`).toBeGreaterThan(40);
    expect(deep(975)).toBeLessThan(3);
    // Its floor always leads on down: nobody is caught.
    for (let x = 270; x < 960; x += 30) expect(m.height(x + 30, m.centre(x + 30) - 42)).toBeLessThan(m.height(x, m.centre(x) - 42) + 0.8);
  });
  it('rollers have crests and hollows', () => {
    const m = mountainOf('mats');
    expect(m.crest(130)).toBe(0);
    expect(m.crest(144)).toBeCloseTo(1);
    expect(m.crest(60)).toBeUndefined();
  });
});
