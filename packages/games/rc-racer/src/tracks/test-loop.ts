import type { TrackDef } from '../track';

/** Spike / test track: a flat loop with a long straight, a wide hairpin and an S-bend, about 8 × 6 m. */
export const TEST_LOOP: TrackDef = {
  id: 'test-loop',
  width: 1.0,
  gates: 8,
  points: [
    [0, 0],
    [2.5, 0],
    [5, 0],
    [6.6, 0.6],
    [7.2, 2.0],
    [6.6, 3.4],
    [5.2, 3.7],
    [3.8, 3.3],
    [2.4, 3.6],
    [1.6, 4.9],
    [0.4, 5.8],
    [-0.9, 5.4],
    [-1.6, 4.0],
    [-1.5, 1.8]
  ]
};
