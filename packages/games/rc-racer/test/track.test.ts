import { describe, expect, it } from 'vitest';
import { compileTrack, groundHeight, type TrackDef } from '../src/track';

const square: TrackDef = { id: 'sq', width: 1, gates: 4, points: [[0, 0], [4, 0], [4, 4], [0, 4]] };

describe('compileTrack', () => {
  it('gives a track without pads or surface patches empty lists and the floor as base', () => {
    const t = compileTrack(square);
    expect(t.pads).toEqual([]);
    expect(t.surfaces).toEqual([]);
    expect(t.base).toBe('floor');
    const withPads = compileTrack({ ...square, pads: [{ sample: 3, offset: 0.1, kind: 'oil' }], surfaces: [{ surface: 'carpet', rect: [0, 0, 1, 1] }], base: 'carpet' });
    expect(withPads.pads).toEqual([{ sample: 3, offset: 0.1, kind: 'oil' }]);
    expect(withPads.surfaces).toEqual([{ surface: 'carpet', rect: [0, 0, 1, 1] }]);
    expect(withPads.base).toBe('carpet');
  });

  it('puts the start half a metre (at most half the width) behind the first sample, facing along the track', () => {
    for (const width of [1, 0.6]) {
      const t = compileTrack({ ...square, width });
      const c = t.centre[0]!;
      const d = t.tangent[0]!;
      const back = Math.min(0.5, width / 2);
      expect(t.start.x).toBeCloseTo(c[0] - d[0] * back, 12);
      expect(t.start.y).toBeCloseTo(c[1] - d[1] * back, 12);
      expect([t.start.dx, t.start.dy]).toEqual([d[0], d[1]]);
      // Behind the line: the start lies against the driving direction.
      expect((t.start.x - c[0]) * d[0] + (t.start.y - c[1]) * d[1]).toBeCloseTo(-back, 12);
    }
  });

  it('compiles narrowings into tapered outlines with three wall faces each, on the stated side', () => {
    const plain = compileTrack(square);
    expect(plain.narrows).toEqual([]);
    expect(plain.ramps).toEqual([]);
    // A long straight along +x, so the outline can be read off directly.
    const long: TrackDef = { ...square, points: [[0, 0], [2, 0], [4, 0], [6, 0], [8, 0], [8, 4], [0, 4]] };
    const at = 16; // (4, 0), driving +x
    const t = compileTrack({ ...long, narrows: [{ sample: at, side: 1, depth: 0.2, length: 0.4 }, { sample: at, side: -1, depth: 0.1, length: 0.6 }] });
    const near = (a: readonly (readonly [number, number])[], b: number[][]) => a.forEach((p, i) => [0, 1].forEach((k) => expect(p[k as 0 | 1]).toBeCloseTo(b[i]![k]!, 9)));
    near(t.narrows[0]!, [[3.6, 0.5], [3.8, 0.3], [4.2, 0.3], [4.4, 0.5]]);
    near(t.narrows[1]!, [[3.6, -0.5], [3.7, -0.4], [4.3, -0.4], [4.4, -0.5]]);
    const faces = t.walls.slice(t.centre.length * 2);
    expect(faces).toHaveLength(6);
    t.narrows.forEach((n, k) => [0, 1, 2].forEach((i) => expect(faces[k * 3 + i]).toEqual({ ax: n[i]![0], ay: n[i]![1], bx: n[i + 1]![0], by: n[i + 1]![1] })));
  });

  it('gives a ramp its top edge across the whole road; the ground rises evenly to it and is flat elsewhere', () => {
    const long: TrackDef = { ...square, points: [[0, 0], [2, 0], [4, 0], [6, 0], [8, 0], [8, 4], [0, 4]], ramps: [{ sample: 16, length: 0.8, height: 0.1 }] };
    const t = compileTrack(long);
    const r = t.ramps[0]!;
    expect([r.edge.ax, r.edge.bx, r.dir[0]]).toEqual([4, 4, 1]);
    expect([r.edge.ay, r.edge.by]).toEqual([0.5, -0.5]);
    expect(groundHeight(t, 4, 0.2)).toBeCloseTo(0.1, 12);
    expect(groundHeight(t, 3.6, -0.3)).toBeCloseTo(0.05, 12);
    expect(groundHeight(t, 3.19, 0)).toBe(0);
    expect(groundHeight(t, 4.01, 0)).toBe(0);
    expect(groundHeight(t, 3.6, 0.6)).toBe(0);
    expect(groundHeight(compileTrack(square), 1, 0)).toBe(0);
  });
});
