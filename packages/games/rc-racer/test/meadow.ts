/** Test helper: a small level meadow with a road round it, on which everything can be worked out by hand. */
import { layTrack, type Plan } from '../src/plan';
import { compileTrack, type CompiledTrack } from '../src/track';

/** The road runs along y = 10 towards +x from x = 10 to 50; it is two metres wide, left of it is +y. */
export const ROAD = 10;
/** A bridge on the front side, from x = 36 to 42; its height is set by `bridged`. */
const BRIDGE = [26, 32] as const;
export const ON_BRIDGE = 39;

/** `more`: what else lies on the road, or stands beside it. */
export const meadow = (more: Partial<Plan> = {}): CompiledTrack =>
  compileTrack(
    layTrack({
      id: 'meadow', width: 2, gates: 12, pace: 1, verge: 3, base: 'earth', off: 'grass', start: [10, ROAD], widths: [[0, 2]],
      corners: [[54, 10, 4], [54, 38, 4], [6, 38, 4], [6, 10, 4]], pads: [],
      open: [[0, BRIDGE[0], 0], [BRIDGE[1], 0, 0]],
      bridges: [[...BRIDGE, [[0.1, 1], [0.9, 1]]]],
      land: {
        w: 60, d: 48,
        // A pond right of the road, and deep water under the bridge's left side, as far as the meadow is level elsewhere.
        hills: [{ at: [24, 5.5], rx: 4, ry: 3, high: -1 }, { at: [39, 14], rx: 3, ry: 2.5, high: -1 }],
        waters: [{ rect: [18, 1, 30, 8.8], z: -0.1 }, { rect: [35, 11, 43, 18], z: -0.1 }],
        patches: [{ at: [15, 13], rx: 2, ry: 1, surface: 'sand' }, { at: [45, 13], rx: 2, ry: 1, surface: 'floor' }]
      },
      ...more
    })
  );

/** The sample of the front side next to `x`. */
export const front = (t: CompiledTrack, x: number): number => t.centre.reduce((best, c, i, all) => (c[1] < ROAD + 0.01 && Math.abs(c[0] - x) < Math.abs(all[best]![0] - x) ? i : best), 0);

/** The same with its bridge at a height, with or without railings. */
export const bridged = (t: CompiledTrack, z: number, railed: boolean): CompiledTrack => ({
  ...t,
  height: t.height.map((h, i) => (t.raised![i] ? z : h)),
  openLeft: t.openLeft.map((o, i) => (t.raised![i] ? !railed : o)),
  openRight: t.openRight.map((o, i) => (t.raised![i] ? !railed : o))
});
