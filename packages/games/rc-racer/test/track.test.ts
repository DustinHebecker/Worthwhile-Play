import { describe, expect, it } from 'vitest';
import { compileTrack, type TrackDef } from '../src/track';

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
});
