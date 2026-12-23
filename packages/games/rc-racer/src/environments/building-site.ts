import type { Environment } from './types';

/**
 * Building site (open air): sand slows the cars, sheets of plywood are the fast lines, and on the long left straight a
 * ramp sends every car that is quick enough through the air. Pallets, bricks, pipes, a cable drum, cones, a mixer and a
 * small digger. All original; everything is a primitive built in code. Track built from straights and arcs (radius
 * ≥ 1.4 m), resampled every 0.4 m (design §4); the list starts 1.6 m into the straight for the starting grid.
 */
export const BUILDING_SITE: Environment = {
  id: 'building-site',
  area: { w: 10.4, d: 10.2, h: 0 },
  colours: { sky: 0xdfe7ea, ground: 0xc9ab78, wall: 0x000000, barrier: 0xd9952b, road: 0xd8bd8c, block: 0x7a5230, surfaces: { floor: 0xb58f5c, gravel: 0x9d9a94 } },
  tracks: [
    {
      id: 'building-site-1',
      width: 1.1,
      gates: 14,
      samplesPerSpan: 4,
      base: 'sand',
      surfaces: [
        // Plywood along the start straight and on the run-up and landing of the ramp; gravel in the inner bend.
        { surface: 'floor', rect: [2.6, 0.6, 7.6, 2.0] },
        { surface: 'floor', rect: [0.9, 3.0, 2.3, 7.4] },
        { surface: 'gravel', rect: [4.4, 4.6, 6.4, 6.6] }
      ],
      ramps: [{ sample: 180, length: 0.6, height: 0.1 }],
      pads: [
        { sample: 22, offset: 0.3, kind: 'turbo' },
        { sample: 22, offset: 0, kind: 'oil' },
        { sample: 22, offset: -0.3, kind: 'rocket' },
        { sample: 84, offset: 0.3, kind: 'spring' },
        { sample: 84, offset: 0, kind: 'rocket' },
        { sample: 84, offset: -0.3, kind: 'turbo' },
        { sample: 140, offset: 0.3, kind: 'oil' },
        { sample: 140, offset: 0, kind: 'turbo' },
        { sample: 140, offset: -0.3, kind: 'spring' }
      ],
      points: [
        [4.61, 1.3],
        [5.01, 1.3],
        [5.41, 1.3],
        [5.82, 1.3],
        [6.22, 1.3],
        [6.62, 1.3],
        [7.02, 1.3],
        [7.43, 1.31],
        [7.82, 1.4],
        [8.16, 1.6],
        [8.44, 1.89],
        [8.62, 2.25],
        [8.7, 2.64],
        [8.7, 3.04],
        [8.7, 3.44],
        [8.7, 3.85],
        [8.66, 4.25],
        [8.5, 4.62],
        [8.25, 4.93],
        [7.92, 5.15],
        [7.54, 5.28],
        [7.14, 5.3],
        [6.74, 5.3],
        [6.33, 5.31],
        [5.94, 5.41],
        [5.59, 5.6],
        [5.31, 5.89],
        [5.11, 6.23],
        [5.01, 6.62],
        [5.0, 7.03],
        [4.99, 7.43],
        [4.9, 7.82],
        [4.7, 8.16],
        [4.41, 8.44],
        [4.05, 8.62],
        [3.66, 8.7],
        [3.26, 8.7],
        [2.86, 8.69],
        [2.47, 8.59],
        [2.12, 8.39],
        [1.85, 8.1],
        [1.67, 7.74],
        [1.6, 7.34],
        [1.6, 6.94],
        [1.6, 6.54],
        [1.6, 6.13],
        [1.6, 5.73],
        [1.6, 5.33],
        [1.6, 4.93],
        [1.6, 4.52],
        [1.6, 4.12],
        [1.6, 3.72],
        [1.6, 3.32],
        [1.6, 2.92],
        [1.61, 2.51],
        [1.72, 2.13],
        [1.94, 1.79],
        [2.24, 1.53],
        [2.6, 1.36],
        [3.0, 1.3],
        [3.4, 1.3],
        [3.8, 1.3],
        [4.21, 1.3]
      ]
    }
  ],
  props: [
    // Pallet with bricks in the infield.
    { shape: 'box', x: 4.4, y: 3.3, w: 1.2, d: 0.8, h: 0.14, colour: 0xb08a58 },
    { shape: 'box', x: 4.4, y: 3.3, z: 0.14, w: 1.0, d: 0.6, h: 0.45, colour: 0xb5533c },
    { shape: 'box', x: 4.25, y: 3.3, z: 0.59, w: 0.6, d: 0.5, h: 0.2, colour: 0xa84a35 },
    // Pipes, lying side by side with one on top.
    { shape: 'cylinder', axis: 'x', x: 6.4, y: 3.05, w: 1.6, d: 0.24, h: 0.24, colour: 0xd4d7d8 },
    { shape: 'cylinder', axis: 'x', x: 6.4, y: 3.3, w: 1.6, d: 0.24, h: 0.24, colour: 0xc3c7c9 },
    { shape: 'cylinder', axis: 'x', x: 6.4, y: 3.17, z: 0.2, w: 1.6, d: 0.24, h: 0.24, colour: 0xd4d7d8 },
    // Cable drum: two discs and a core.
    { shape: 'cylinder', x: 3.2, y: 5.6, w: 0.9, d: 0.9, h: 0.08, colour: 0xa47c52 },
    { shape: 'cylinder', x: 3.2, y: 5.6, z: 0.08, w: 0.5, d: 0.5, h: 0.45, colour: 0x2f3b45 },
    { shape: 'cylinder', x: 3.2, y: 5.6, z: 0.53, w: 0.9, d: 0.9, h: 0.08, colour: 0xa47c52 },
    // Digger outside the bend: tracks, body, cab, arm and bucket.
    { shape: 'box', x: 7.6, y: 7.7, w: 1.5, d: 0.3, h: 0.3, colour: 0x33373c },
    { shape: 'box', x: 7.6, y: 8.5, w: 1.5, d: 0.3, h: 0.3, colour: 0x33373c },
    { shape: 'box', x: 7.6, y: 8.1, z: 0.3, w: 1.3, d: 0.9, h: 0.4, colour: 0xe3a81c },
    { shape: 'box', x: 7.35, y: 7.95, z: 0.7, w: 0.6, d: 0.5, h: 0.6, colour: 0x9cc7e0 },
    { shape: 'box', x: 8.7, y: 8.1, z: 0.75, w: 1.3, d: 0.16, h: 0.16, colour: 0xe3a81c },
    { shape: 'box', x: 9.3, y: 8.1, w: 0.16, d: 0.16, h: 0.85, colour: 0xe3a81c },
    { shape: 'box', x: 9.3, y: 8.1, w: 0.4, d: 0.5, h: 0.25, colour: 0x5a5f66 },
    // Mixer: stand and drum.
    { shape: 'box', x: 5.9, y: 9.2, w: 0.5, d: 0.5, h: 0.35, colour: 0x4a5056 },
    { shape: 'sphere', x: 5.9, y: 9.2, z: 0.3, w: 0.7, d: 0.7, h: 0.7, colour: 0xd0632f },
    // Cones and a heap of sand.
    { shape: 'cone', x: 9.7, y: 0.6, w: 0.32, d: 0.32, h: 0.5, colour: 0xe8622a },
    { shape: 'cone', x: 9.8, y: 1.3, w: 0.32, d: 0.32, h: 0.5, colour: 0xe8622a },
    { shape: 'cone', x: 0.5, y: 0.6, w: 0.32, d: 0.32, h: 0.5, colour: 0xe8622a },
    { shape: 'cone', x: 9.4, y: 6.6, w: 1.4, d: 1.4, h: 0.7, colour: 0xb99a66 }
  ]
};
