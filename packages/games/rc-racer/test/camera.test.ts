import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fieldOf, gazeOf, roadUnder, viewFloor, viewOf } from '../src/gfx/camera';
import { groundZ } from '../src/land';
import { trackById } from '../src/rules';
import { windowAround, type CompiledTrack } from '../src/track';

// Compiles every track there is: seconds here, far more under mutation instrumentation (ADR 0021).
vi.setConfig({ testTimeout: 120_000 });

describe('the camera behind a car that drops off an edge', () => {
  let t: CompiledTrack;
  beforeEach(() => {
    t = trackById('bathroom-4');
  });
  /** The last sample of the end of the bathtub, before the road drops to the mat. */
  const edge = () => t.height.findIndex((h, i) => i > 380 && h > 0.6 && t.height[i + 1]! < 0.1);

  it('knows the road under it: the end of the tub while it is over it, the mat after that', () => {
    const e = edge();
    expect(e).toBeGreaterThan(380);
    const at = (s: number, off = 0) => roadUnder(t, t.centre[s]![0] - t.tangent[s]![1] * off, t.centre[s]![1] + t.tangent[s]![0] * off, windowAround(t, e), 0);
    expect(at(e - 6)).toBeCloseTo(0.66, 2);
    expect(at(e - 6, 1.2)).toBeCloseTo(0.66, 2);
    expect(at(e + 6)).toBe(0);
    // Beside the tub there is nothing to stay above.
    expect(at(e - 6, 2.6)).toBe(0);
    expect(at(e - 6, -2.6)).toBe(0);
  });

  it('never goes below the ground of the car, and is not lifted by a road that is not its own', () => {
    const e = edge();
    const [x, y] = t.centre[e + 6]!;
    expect(roadUnder(t, x, y, windowAround(t, e), 0.4)).toBe(0.4);
    // Up on the tub, but the car is somewhere else on the track.
    const [u, v] = t.centre[e - 6]!;
    expect(roadUnder(t, u, v, windowAround(t, 40), 0)).toBe(0);
    expect(roadUnder({ ...t, hilly: false }, u, v, windowAround(t, e), 0.1)).toBe(0.1);
    expect(roadUnder({ ...t, pit: t.pit.map(() => true) }, u, v, windowAround(t, e), 0.1)).toBe(0.1);
  });

  it('stays above the land, also far beside the road, and above a bridge on top of it', () => {
    const g = trackById('garden-5');
    // The top of the hill, on the road and five metres beside it: the land there, not the height of the road.
    const top = g.height.indexOf(Math.max(...g.height));
    for (const off of [0, 5, -5]) {
      const [x, y] = [g.centre[top]![0] - g.tangent[top]![1] * off, g.centre[top]![1] + g.tangent[top]![0] * off];
      const land = groundZ(g.ground!, x, y);
      expect(land).toBeGreaterThan(0.5);
      expect(roadUnder(g, x, y, windowAround(g, top), 0), `${off}`).toBe(land);
      expect(roadUnder(g, x, y, windowAround(g, top), land + 1)).toBe(land + 1);
    }
    // Up in the village the boards count, five metres above the jungle.
    const v = trackById('tree-house-5');
    const [x, y] = v.centre[700]!;
    expect(groundZ(v.ground!, x, y)).toBeLessThan(1);
    expect(roadUnder(v, x, y, windowAround(v, 700), 0)).toBeCloseTo(v.height[700]!, 1);
  });
});

describe('the view of a car in the air', () => {
  it('keeps to the ground for a hop, and goes up with the car above that, without a jump in between', () => {
    expect(viewFloor(0.2, 0.2)).toBe(0.2);
    expect(viewFloor(0.2, 0.5)).toBe(0.2);
    expect(viewFloor(0.2, 0.55)).toBeCloseTo(0.2, 9);
    // Over the gap in the skate park, two metres up: the car stays in the middle of the picture.
    expect(viewFloor(-0.4, 1.5)).toBeCloseTo(1.15, 9);
    expect(viewFloor(-0.4, 1.6) - viewFloor(-0.4, 1.5)).toBeCloseTo(0.1, 9);
  });
});

// Owner, 2026-12-28: "Der Spieler sollte immer die möglichkeit haben mit normalen Reflexen auf Hindernisse zu reagieren."
describe('where the camera looks', () => {
  const on = (id: string, i: number, turn = 0) => {
    const t = trackById(id);
    const [c, g] = [t.centre[i]!, t.tangent[i]!];
    return { t, x: c[0], y: c[1], h: Math.atan2(g[1], g[0]) + turn, part: windowAround(t, i) };
  };
  const off = (id: string, i: number, turn = 0, speed = 5.5) => {
    const { t, x, y, h, part } = on(id, i, turn);
    return gazeOf(t, x, y, h, speed, part) - h;
  };
  /** The sample next to a place. */
  const near = (id: string, x: number, y: number) => trackById(id).centre.reduce((best, c, i, all) => (Math.hypot(c[0] - x, c[1] - y) < Math.hypot(all[best]![0] - x, all[best]![1] - y) ? i : best), 0);

  it('straight on along a straight, into the bend before it begins, further with speed', () => {
    // The long straight of the field, then its left-hand bend.
    expect(Math.abs(off('field-5', near('field-5', 18, 4.5)))).toBeLessThan(0.05);
    const before = near('field-5', 84, 14);
    expect(off('field-5', before)).toBeGreaterThan(0.1);
    expect(off('field-5', before, 0, 2)).toBeLessThan(off('field-5', before));
    // A right-hand bend: to the right.
    expect(off('car-park-5', near('car-park-5', 30.4, 16))).toBeLessThan(0.7);
  });

  it('never far from where the car points, and only at the car when it has turned round', () => {
    for (const id of ['tree-house-5', 'kitchen-4', 'street-4']) for (let i = 0; i < trackById(id).centre.length; i += 7) expect(Math.abs(off(id, i))).toBeLessThanOrEqual(0.7 + 1e-9);
    const i = near('field-5', 18, 4.5);
    expect(off('field-5', i, Math.PI)).toBe(0);
    expect(off('field-5', i, 1.6)).toBe(0);
    // Crosswise it comes back little by little.
    expect(Math.abs(off('field-5', i, 1.2))).toBeGreaterThan(0.3);
    expect(Math.abs(off('field-5', i, 1.45))).toBeLessThan(0.3);
  });

  it('with a wider view on an upright phone', () => {
    const across = (aspect: number) => (Math.atan(Math.tan((fieldOf(aspect, 0) * Math.PI) / 360) * aspect) * 360) / Math.PI;
    expect(fieldOf(844 / 390, 0)).toBe(58);
    expect(fieldOf(844 / 390, 8)).toBe(66);
    expect(across(3 / 4)).toBeCloseTo(48, 0);
    expect(across(390 / 844)).toBeGreaterThan(46);
    expect(fieldOf(0.2, 0)).toBe(88);
  });

  it('from further away and more slowly with reduced motion, from higher up on an upright phone', () => {
    const plain = viewOf('chase', false, false);
    const [calm, tall] = [viewOf('chase', false, true), viewOf('chase', true, false)];
    expect(calm.back).toBeGreaterThan(plain.back);
    expect(calm.up).toBeGreaterThan(plain.up);
    expect(calm.follow).toBe(plain.follow / 2);
    expect(tall.up).toBeGreaterThan(2 * plain.up);
    expect(tall.ahead).toBeGreaterThan(plain.ahead);
    expect(tall.follow).toBe(plain.follow);
    // From above nothing but the pace changes.
    expect(viewOf('overhead', true, true)).toEqual({ ...viewOf('overhead', false, false), follow: viewOf('overhead', false, false).follow / 2 });
    expect(viewOf('high', false, false).up).toBeGreaterThan(plain.up);
  });
});
