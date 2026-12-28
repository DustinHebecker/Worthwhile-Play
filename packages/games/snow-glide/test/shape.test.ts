import { describe, expect, it } from 'vitest';
import type { Knot } from '../src/math';
import type { Mountain, Solid } from '../src/mountain';
import { edge, each, wood } from '../src/mountains/build';
import { plain, SLANTED as slanted } from './plain';

/** What a feature adds to the even slope at a place. */
const adds = (more: Parameters<typeof plain>[0], x: number, y: number): number => plain(more).height(x, y) - plain().height(x, y);

describe('widths', () => {
  it('are taken as they are, or measured across a slanting way with bends', () => {
    const straight = plain();
    expect([straight.stretch(300), straight.half(300), straight.half(300, 4), straight.piste(300)]).toEqual([1, 20, 20, 10]);
    // Slope 0.75: a way of 1.25 m per metre of x.
    const m = plain({ centre: slanted, bends: 6 });
    expect(m.stretch(800)).toBeCloseTo(1.25, 6);
    expect(m.half(800)).toBeCloseTo(25, 6);
    expect(m.piste(800)).toBeCloseTo(12.5, 6);
    expect(plain({ centre: slanted }).stretch(800)).toBe(1);
  });
  it('may differ from side to side', () => {
    const m = plain({ left: [[0, 12], [1000, 12]] });
    [20, 20, 12].forEach((w, i) => expect(m.half(300, [undefined, -3, 3][i])).toBeCloseTo(w, 9));
  });
});

describe('banked bends', () => {
  const centre: readonly Knot[] = [[-200, 0], [200, 0], [330, 40], [460, 0], [600, 0], [700, 0], [1000, 0]];
  const m = plain({ centre, bends: 10 });
  const flat = plain({ centre });
  const tilt = (x: number, u: number) => m.height(x, m.centre(x) + u) - flat.height(x, flat.centre(x) + u);
  it('rise towards the outer side, evenly, by curvature', () => {
    // At the top of the swing to the left the way curves to the right: the left side is the outer one.
    const curvature = (m.centre(343) - 2 * m.centre(330) + m.centre(317)) / 169;
    expect(curvature).toBeLessThan(-0.005);
    expect(tilt(330, 6)).toBeCloseTo(-10 * curvature * 6, 2);
    expect(tilt(330, -6)).toBeCloseTo(10 * curvature * 6, 2);
  });
  it('stay level where the way runs straight, and level off beyond the sides', () => {
    expect(tilt(800, 9)).toBeCloseTo(0, 6);
    const w = m.half(330);
    expect(tilt(330, w * 1.4)).toBeCloseTo(tilt(330, w * 1.2), 2);
  });
});

describe('rollers', () => {
  const waves = [{ from: 100, to: 184, long: 28, high: 1.2 }];
  it('go up and down in whole waves between their ends', () => {
    const m = plain({ waves });
    expect([m.crest(99), m.crest(185)]).toEqual([undefined, undefined]);
    for (const [x, share] of [[100, 0], [107, 0.5], [114, 1], [121, 0.5], [128, 0], [142, 1], [170, 1], [184, 0]] as const) {
      expect(m.crest(x)).toBeCloseTo(share, 6);
      expect(adds({ waves }, x, 0)).toBeCloseTo(1.2 * share, 6);
    }
  });
  it('fade out at the sides of the way', () => {
    expect(adds({ waves }, 114, 17)).toBeCloseTo(1.2, 6);
    expect(adds({ waves }, 114, 22)).toBeCloseTo(0.6, 1);
    expect(adds({ waves }, 114, 27)).toBeCloseTo(0, 6);
  });
});

describe('a chasm', () => {
  const trench = { u: -42, half: 20, deep: [[200, 0], [210, 40], [400, 40], [500, 0]] as readonly Knot[] };
  it('has a level floor, steep sides and leaves the piste alone', () => {
    const at = (x: number, y: number) => adds({ trench }, x, y);
    for (const y of [-42, -32, -52]) expect(at(300, y)).toBeCloseTo(-40, 6);
    for (const y of [-19, 0, -66]) expect(at(300, y)).toBeCloseTo(0, 6);
    expect(at(450, -42)).toBeCloseTo(-20, 6);
    expect(at(190, -42)).toBe(0);
  });
});

describe('what is put down', () => {
  const built = (theme: 'snow' | 'mats'): { readonly m: Mountain; readonly all: readonly Solid[] } => {
    const m = plain({ theme, place: (b) => {
      b.tree(100, 5, 1);
      b.block(200, 3, 0.8, 2);
      b.bridge(300, 12, 2, 0, -30, -10);
      b.bridge(400, 12, 2, 0);
    } });
    return { m, all: m.solids };
  };
  it('firs are one cone from the ground up', () => {
    const { m, all } = built('snow');
    const trees = all.filter((s) => s.a[0] === 100);
    expect(trees).toHaveLength(1);
    expect(trees[0]).toMatchObject({ kind: 'tree', ra: 0.95, rb: 0.1 });
    expect(trees[0]!.a[2] - m.height(100, 5)).toBeCloseTo(0.6);
    expect(trees[0]!.b[2] - m.height(100, 5)).toBeGreaterThan(6.1);
  });
  it('other trees have a thin stem and a crown above the riders', () => {
    const { m, all } = built('mats');
    const [stem, crown] = all.filter((s) => s.a[0] === 100);
    const ground = m.height(100, 5);
    expect(stem).toMatchObject({ kind: 'tree', ra: 0.42, rb: 0.3 });
    expect(crown).toMatchObject({ kind: 'crown', ra: 1.9, rb: 1.6 });
    expect(stem!.a[2]).toBeCloseTo(ground);
    const high = (stem!.b[2] - ground) / 0.62;
    expect(high).toBeGreaterThan(6.1);
    expect(high).toBeLessThan(8.9);
    expect(crown!.a[2] - ground).toBeCloseTo(high * 0.68);
    expect(crown!.b[2] - ground).toBeCloseTo(high * 0.8);
  });
  it('blocks lie across the way, resting on the ground', () => {
    const { m, all } = built('snow');
    const [s] = all.filter((o) => o.kind === 'block');
    const z = m.height(200, 3) + 0.64;
    expect(s).toMatchObject({ a: [200, 2, z], b: [200, 4, z], ra: 0.8, rb: 0.8 });
  });
  it('bridges reach from side to side, or as far as told', () => {
    const { all } = built('snow');
    const ends = (x: number) => all.filter((s) => s.kind === 'bridge' && s.a[0] === x).flatMap((s) => [s.a[1], s.b[1]]);
    expect([Math.min(...ends(300)), Math.max(...ends(300))]).toEqual([-30, -10]);
    expect([Math.min(...ends(400)), Math.max(...ends(400))]).toEqual([-44, 44]);
    expect(ends(300)).toHaveLength(16);
  });
});

describe('details of the ground and of rock', () => {
  it('a raised edge marks the piste, only where there is one', () => {
    const none = plain({ piste: [[0, 0], [1000, 0]] });
    const wide = plain({ piste: [[0, 16], [1000, 16]] });
    // Between two widths of piste the edge of one of them is all that differs at its own place.
    for (const side of [-1, 1]) {
      const rise = plain().height(300, side * 10.8) - wide.height(300, side * 10.8);
      const beside = plain().height(300, side * 8) - wide.height(300, side * 8);
      expect(rise - beside).toBeGreaterThan(0.1);
      expect(Math.abs(none.height(300, 0) - none.height(300.2, 0))).toBeLessThan(0.15);
    }
  });
  it('a rib rises between its ends and its sides', () => {
    const ribs = [{ from: 200, to: 300, u: -5, half: 6, high: 4 }];
    const at = (x: number, y: number) => adds({ ribs }, x, y);
    expect(at(250, -5)).toBeGreaterThan(2.9);
    expect(at(250, -5)).toBeLessThan(5.1);
    expect([at(199, -5), at(301, -5), at(250, 1.1), at(250, -11.1)]).toEqual([0, 0, 0, 0]);
    expect(at(205, -5)).toBeLessThan(at(215, -5));
    expect(at(295, -5)).toBeLessThan(at(285, -5));
  });
  it('trees and rock have the size asked for', () => {
    const put = (theme: 'snow' | 'mats') => plain({ theme, place: (b) => {
      b.tree(100, 0, 2);
      b.crag(200, 4, 6, 20);
    } });
    const [fir, crag] = put('snow').solids as [Solid, Solid];
    const ground = put('snow');
    expect(fir.ra).toBeCloseTo(1.9);
    expect(fir.a[2] - ground.height(100, 0)).toBeCloseTo(1.2);
    expect(crag).toMatchObject({ kind: 'crag', ra: 6 });
    expect(crag.rb).toBeCloseTo(0.48);
    expect(crag.a).toEqual([200, 4, ground.height(200, 4) - 1]);
    expect(crag.b[2]).toBeCloseTo(ground.height(200, 4) + 20);
    for (const k of [0, 1] as const) expect(Math.abs(crag.b[k] - crag.a[k])).toBeLessThanOrEqual(2.1);
    const [stem, crown] = put('mats').solids as [Solid, Solid];
    [stem.ra, stem.rb, crown.ra, crown.rb].forEach((r, i) => expect(r).toBeCloseTo([0.84, 0.6, 3.8, 3.2][i]!));
  });
  it('a bridge is thick at its ends, sags in the middle and stands askew', () => {
    const m = plain({ place: (b) => b.bridge(400, 12, 2, 8, -40, 40) });
    const parts = m.solids;
    expect(parts).toHaveLength(8);
    const middle = m.height(400, 0) + 12;
    parts.forEach((s, i) => {
      const [t, next] = [(i / 8) * 2 - 1, ((i + 1) / 8) * 2 - 1];
      expect(s.ra).toBeCloseTo(2 * (0.75 + 0.5 * Math.abs(t)));
      expect(s.rb).toBeCloseTo(2 * (0.75 + 0.5 * Math.abs(next)));
      expect(s.a[0]).toBeCloseTo(400 + t * 8);
      expect(s.a[1]).toBeCloseTo(t * 40);
      // Rough by a metre at most.
      expect(Math.abs(s.a[2] - middle - (Math.abs(t) - 0.4) * 5)).toBeLessThanOrEqual(1);
      if (i > 0) expect(s.a).toEqual(parts[i - 1]!.b);
    });
    expect(new Set(parts.map((s) => (s.a[2] - middle).toFixed(2))).size).toBeGreaterThan(4);
  });
});

describe('building blocks of mountains', () => {
  it('an edge falls as deep as asked', () => {
    const m = plain({ grade: [[0, 0.1], ...edge(100, 45, 0.1), [1000, 0.1]] });
    expect(m.height(100, 0) - m.height(112, 0)).toBeGreaterThan(43);
    expect(m.height(100, 0) - m.height(112, 0)).toBeLessThan(47);
    expect(edge(100, 51, 0.2)).toEqual([[100, 0.1], [100.5, 1], [104, 5.6], [109, 5.6], [113, 0.2]]);
  });
  it('a wood keeps clear of the piste and to the sides asked for', () => {
    const u: number[] = [];
    plain({ place: (b) => wood(b, 100, 300, 3, 8, [-1]) }).solids.forEach((s) => u.push(s.a[1]));
    expect(u.length).toBeGreaterThan(30);
    expect(Math.max(...u)).toBeLessThan(-13.2);
    expect(Math.min(...u)).toBeGreaterThan(-64.1);
  });
  it('rows of numbers become calls', () => {
    const got: number[] = [];
    each([[1, 2], [3, 4]], (a, b) => got.push(a * 10 + b));
    expect(got).toEqual([12, 34]);
  });
});
