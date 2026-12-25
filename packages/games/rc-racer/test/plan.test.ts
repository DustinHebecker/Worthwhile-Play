import { beforeEach, describe, expect, it } from 'vitest';
import { layTrack, sampleOf, type Plan } from '../src/plan';
import { compileTrack, type TrackDef, type Vec2 } from '../src/track';

/** An oblong of 10 × 6 m, against the clock, with corners of 1 m: 32 − 8 + 2π = 30.28 m round. */
const plan: Plan = { id: 'p', width: 2, gates: 8, start: [2, 0], corners: [[10, 0, 1], [10, 6, 1], [0, 6, 1], [0, 0, 1]], pads: [] };
const LONG = 24 + 2 * Math.PI;
const N = Math.round(LONG / 0.4);
/** Samples (0.1 m) from the start to a place `metres` further on. */
const after = (metres: number) => Math.round((metres / LONG) * N * 4);

// Plans are laid inside the tests, never while the file loads: a plan that cannot be laid must fail a test, not the whole file.
describe('the line of a plan', () => {
  let points: TrackDef['points'];
  let samplesPerSpan: number | undefined;
  beforeEach(() => {
    ({ points, samplesPerSpan } = layTrack(plan));
  });

  it('starts at the start, runs through straights and arcs in even steps, in whole millimetres', () => {
    expect(points).toHaveLength(N);
    expect(samplesPerSpan).toBe(4);
    expect(points[0]).toEqual([2, 0]);
    points.forEach((p, i) => {
      const q = points[(i + 1) % N]!;
      expect(Math.hypot(q[0] - p[0], q[1] - p[1])).toBeGreaterThan(0.39);
      expect(Math.hypot(q[0] - p[0], q[1] - p[1])).toBeLessThan(0.402);
      for (const v of p) expect(v).toBe(Math.round(v * 1000) / 1000);
    });
    // In the bends one metre from their centre, else on a side.
    for (const [x, y] of points) {
      const [u, v] = [Math.min(x, 10 - x), Math.min(y, 6 - y)];
      if (u < 1 && v < 1) expect(Math.hypot(1 - u, 1 - v)).toBeCloseTo(1, 2);
      else expect(Math.min(u, v)).toBeCloseTo(0, 2);
    }
    // The way it is drawn: along the front to the right first.
    expect(points[5]![0]).toBeCloseTo(2 + (5 * LONG) / N, 2);
  });

  it('starts wherever it is told, also on another side', () => {
    const other = layTrack({ ...plan, start: [6, 6] }).points;
    expect(other[0]![0]).toBeCloseTo(6, 1);
    expect(other[0]![1]).toBe(6);
    expect(other[3]![0]).toBeLessThan(5);
    expect(other).toHaveLength(N);
  });

  it('a corner on a straight side changes nothing, whatever its radius', () => {
    const more = layTrack({ ...plan, corners: [[6, 0, 2], ...plan.corners] }).points;
    expect(more).toHaveLength(N);
    more.forEach((p, i) => expect(Math.hypot(p[0] - points[i]![0], p[1] - points[i]![1])).toBeLessThan(0.012));
  });

  it('bends that are not square keep their radius', () => {
    const slant = layTrack({ ...plan, corners: [[10, 0, 1], [14, 6, 1.2], [0, 6, 1], [0, 0, 1]] }).points;
    // The corner at (14, 6): its circle touches the back and the slanting side.
    const angle = Math.atan2(6, 4);
    const [cx, cy] = [14 - 1.2 / Math.tan(angle / 2), 6 - 1.2];
    const bend = slant.filter((p) => p[0] > cx && p[1] > 5.2);
    expect(bend.length).toBeGreaterThan(2);
    for (const p of bend) expect(Math.hypot(p[0] - cx, p[1] - cy)).toBeCloseTo(1.2, 2);
  });

  it('a plan turned by any angle is the same track, turned: also its corner on a straight side', () => {
    for (const turn of [0.5, 2, -1.1]) {
      const by = (x: number, y: number): [number, number] => [x * Math.cos(turn) - y * Math.sin(turn), x * Math.sin(turn) + y * Math.cos(turn)];
      const turned = layTrack({ ...plan, start: by(2, 0), corners: [[6, 0, 0.7] as const, ...plan.corners].map(([x, y, r]) => [...by(x, y), r] as const) }).points;
      expect(turned).toHaveLength(N);
      turned.forEach((p, i) => {
        const [x, y] = by(...(points[i] as [number, number]));
        expect(Math.hypot(p[0] - x, p[1] - y)).toBeLessThan(0.015);
      });
    }
  });

  it('refuses bends for which there is no room', () => {
    expect(() => layTrack({ ...plan, corners: [[10, 0, 7], [10, 6, 1], [0, 6, 1], [0, 0, 1]] })).toThrow('corner 0');
    expect(() => layTrack({ ...plan, corners: [[10, 0, 3.5], [10, 6, 3.5], [0, 6, 1], [0, 0, 1]] })).toThrow('corners 0 and 1');
  });
});

describe('places on it', () => {
  let all: TrackDef;
  beforeEach(() => {
    all = layTrack({
      ...plan,
      heights: [[[4, 0], 0], [[6, 0], 0.5], [[6, 0], 0], [[8, 6], 0.2]],
      open: [[[3, 0], [5, 0], 1], [[1, 0], [3, 0], -1]],
      pits: [[[6, 0], [7, 0]]],
      banks: [[[9, 6], [4, 6], 0.3]],
      bowls: [[[8, 6], [5, 6], 0.4]],
      flows: [[[7, 6], [3, 6], -1]],
      floors: [[[3, 0], [4, 0], 'sand']],
      ramps: [[[8, 0], 1.2, 0.3]],
      kicks: [[[5, 6], 1.7]],
      obstacles: [[[3, 6], 0.4, 0.25]],
      widths: [[[2, 0], 2], [[8, 0], 3]],
      pads: [[[4, 0], 'turbo', 'oil', 'rocket']]
    });
  });


  it('become samples of the line; the same place twice is a step', () => {
    expect(all.profile!.map(([, z]) => z)).toEqual([0, 0.5, 0, 0.2]);
    expect(all.profile!.slice(0, 3).map(([s]) => s)).toEqual([after(2), after(4), after(4) + 1]);
    // (8, 6): the front from 2 to 9, a bend, 4 m up, a bend, and 1 m back.
    expect(Math.abs(all.profile![3]![0] - after(7 + Math.PI / 2 + 4 + Math.PI / 2 + 1))).toBeLessThanOrEqual(1);
    expect(all.floors).toEqual([{ from: after(1), to: after(2), surface: 'sand' }]);
    expect(all.ramps).toEqual([{ sample: after(6), length: 1.2, height: 0.3 }, { sample: expect.any(Number) as number, length: 0, height: 0, kick: 1.7 }]);
    expect(all.obstacles).toEqual([{ sample: expect.any(Number) as number, offset: 0.4, radius: 0.25 }]);
    // Whoever stops at the far face of a gap has not made it.
    expect(all.pits).toEqual([{ from: after(4), to: after(5) + 2 }]);
    expect(all.banks![0]!.tan).toBe(0.3);
    expect(all.bowls![0]!.tan).toBe(0.4);
    expect(all.flows![0]!.v).toBe(-1);
    expect(all.widths).toEqual([[0, 2], [after(6), 3]]);
    // 5, 3 and 4 m long.
    for (const [s, long] of [[all.banks![0]!, 5], [all.bowls![0]!, 3], [all.flows![0]!, 4]] as const) expect(Math.abs(s.to - s.from - after(long))).toBeLessThanOrEqual(1);
  });

  it('a stretch over the start line ends behind the last sample', () => {
    const m = all.points.length * 4;
    expect(all.open).toEqual([{ from: after(1), to: after(3), side: 1 }, { from: m - after(1), to: m + after(1), side: -1 }]);
  });

  it('metres count from the start, forwards, backwards and round', () => {
    const { points } = all;
    const m = points.length * 4;
    expect(sampleOf(points, 2)).toBe(20);
    expect(sampleOf(points, -1)).toBe(m - 10);
    expect(sampleOf(points, m / 10 + 3)).toBe(30);
    expect(sampleOf(points, points[7] as Vec2)).toBe(28);
  });

  it('pads lie in threes across the road, as far apart as it is wide there', () => {
    expect(all.pads!.map((p) => [p.sample, p.kind])).toEqual([[after(2), 'turbo'], [after(2), 'oil'], [after(2), 'rocket']]);
    // Between 2 and 3 m wide: the narrower end counts.
    expect(all.pads!.map((p) => Math.round(p.offset * 1000) / 1000)).toEqual([0.56, 0, -0.56]);
    const wide = layTrack({ ...plan, widths: [[[2, 0], 3], [[6, 0], 2]], pads: [[[8, 0], 'turbo', 'oil', 'rocket'], [[4, 0], 'turbo', 'oil', 'rocket']] });
    expect(wide.pads!.map((p) => Math.round(p.offset * 1000) / 1000)).toEqual([0.56, 0, -0.56, 0.56, 0, -0.56]);
    expect(layTrack({ ...plan, pads: [[[4, 0], 'turbo', 'oil', 'rocket']] }).pads![0]!.offset).toBeCloseTo(0.56, 9);
  });

  it('a plain plan has nothing on it, and keeps what it says of itself', () => {
    const bare = layTrack({ ...plan, pace: 0.9, base: 'sand', layered: true });
    expect(bare).toMatchObject({ id: 'p', width: 2, gates: 8, pace: 0.9, base: 'sand', layered: true, open: [], pits: [], banks: [], floors: [], ramps: [], obstacles: [], pads: [] });
    for (const k of ['profile', 'widths', 'bowls', 'flows', 'ways', 'heights', 'kicks', 'corners', 'start']) expect(bare, k).not.toHaveProperty(k);
  });
});

describe('another way in a plan', () => {
  let way: TrackDef;
  let t: Omit<TrackDef, 'ways'>;
  beforeEach(() => {
    way = layTrack({
      ...plan,
      widths: [[[2, 0], 2], [[10, 3], 3]],
      heights: [[[4, 0], 0.1], [[10, 3], 0.7], [[2, 6], 0.2]],
      open: [[[3, 0], [4, 0], 1], [[10, 2], [10, 4], 0]],
      pits: [[[10, 2.5], [10, 3]]],
      banks: [[[4, 6], [2, 6], 0.2]],
      bowls: [[[4, 6], [3, 6], 0.1]],
      flows: [[[4, 6], [2.4, 6], 1]],
      floors: [[[3, 0], [4, 0], 'sand'], [[10, 2], [10, 3], 'mud']],
      ramps: [[[4, 6], 1, 0.2], [[10, 4], 1, 0.4]],
      kicks: [[[3, 6], 1.1]],
      obstacles: [[[3.4, 6], 0, 0.2], [[10, 3], 0, 0.3]],
      ways: [{ instead: [0, 1], corners: [[7, 0, 1], [7, 6, 1]], widths: [[[7, 3], 1]], heights: [[[7, 2], 0], [[7, 3], 0.4]], floors: [[[7, 2], [7, 3], 'dust']], obstacles: [[[7, 4], 0.1, 0.1]], ramps: [[[7, 4.4], 0.5, 0.1]], kicks: [[[7, 1.6], 0.9]], pits: [[[7, 3.4], [7, 3.6]]] }]
    });
    t = way.ways![0]!;
  });

  const at = (x: number, y: number) => sampleOf(t.points, [x, y]);

  it('is a whole track with other corners: shorter by what it cuts off', () => {
    expect(way.ways).toHaveLength(1);
    expect(t.id).toBe('p~1');
    expect(t.points).toHaveLength(Math.round((LONG - 6) / 0.4));
    expect(t.points.some((p) => p[0] > 7.001)).toBe(false);
    expect(t.pads).toBeUndefined();
  });

  it('has everything of the road it shares and of its own, in driving order, and nothing of the rest', () => {
    expect(t.widths).toEqual([[0, 2], [at(7, 3), 1]]);
    expect(t.profile).toEqual([[at(4, 0), 0.1], [at(7, 2), 0], [at(7, 3), 0.4], [at(2, 6), 0.2]]);
    expect(t.open).toEqual([{ from: at(3, 0), to: at(4, 0), side: 1 }]);
    expect(t.pits).toEqual([{ from: at(7, 3.4), to: at(7, 3.6) + 2 }]);
    expect(t.banks).toEqual([{ from: at(4, 6), to: at(2, 6), tan: 0.2 }]);
    expect(t.bowls).toEqual([{ from: at(4, 6), to: at(3, 6), tan: 0.1 }]);
    expect(t.flows).toEqual([{ from: at(4, 6), to: at(2.4, 6), v: 1 }]);
    expect(t.floors!.map((f) => f.surface)).toEqual(['sand', 'dust']);
    expect(t.ramps).toEqual([{ sample: at(4, 6), length: 1, height: 0.2 }, { sample: at(7, 4.4), length: 0.5, height: 0.1 }, { sample: at(3, 6), length: 0, height: 0, kick: 1.1 }, { sample: at(7, 1.6), length: 0, height: 0, kick: 0.9 }]);
    expect(t.obstacles).toEqual([{ sample: at(3.4, 6), offset: 0, radius: 0.2 }, { sample: at(7, 4), offset: 0.1, radius: 0.1 }]);
  });

  it('is as wide as the road where nothing else is said', () => {
    const plain = layTrack({ ...plan, width: 2.4, ways: [{ instead: [0, 1], corners: [[7, 0, 1], [7, 6, 1]] }] }).ways![0]!;
    expect(plain.widths).toEqual([[0, 2.4]]);
    expect(new Set(compileTrack(plain).half)).toEqual(new Set([1.2]));
  });
});
