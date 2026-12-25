import { beforeEach, describe, expect, it } from 'vitest';
import { roadUnder } from '../src/gfx/camera';
import { trackById } from '../src/rules';
import { windowAround, type CompiledTrack } from '../src/track';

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
});
