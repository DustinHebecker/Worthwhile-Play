import type { Environment } from './types';

/**
 * Street (open air): asphalt grips, wet leaves on the far side do not, and stacks of kerb stones narrow the road at three
 * places. Everything beside the track is full size, seen from a toy car: a parked car, a lamp post, a house front with
 * its pavement, bins, a tree. All original; everything is a primitive built in code. Track built from straights and arcs
 * (radius ≥ 1.5 m), resampled every 0.4 m (design §4); the list starts 1.6 m into the straight for the starting grid.
 */
export const STREET: Environment = {
  id: 'street',
  area: { w: 10.8, d: 11.2, h: 0 },
  colours: { sky: 0xcbd8e2, ground: 0x6d7278, wall: 0x000000, barrier: 0xe6e3da, road: 0x565b62, block: 0xb9b4a8, surfaces: { leaves: 0xb4682d, water: 0x7f9fb3 } },
  tracks: [
    {
      id: 'street-1',
      width: 1.2,
      gates: 12,
      samplesPerSpan: 4,
      base: 'floor',
      surfaces: [
        { surface: 'leaves', rect: [5.4, 6.0, 8.2, 7.5] },
        { surface: 'water', rect: [0.9, 3.0, 2.1, 3.8] }
      ],
      narrows: [
        { sample: 58, side: 1, depth: 0.22, length: 0.4 },
        { sample: 74, side: -1, depth: 0.22, length: 0.4 },
        { sample: 150, side: 1, depth: 0.2, length: 0.4 }
      ],
      pads: [
        { sample: 18, offset: 0.34, kind: 'rocket' },
        { sample: 18, offset: 0, kind: 'spring' },
        { sample: 18, offset: -0.34, kind: 'turbo' },
        { sample: 104, offset: 0.34, kind: 'turbo' },
        { sample: 104, offset: 0, kind: 'rocket' },
        { sample: 104, offset: -0.34, kind: 'oil' },
        { sample: 182, offset: 0.34, kind: 'spring' },
        { sample: 182, offset: 0, kind: 'oil' },
        { sample: 182, offset: -0.34, kind: 'turbo' }
      ],
      points: [
        [4.59, 1.3],
        [4.99, 1.3],
        [5.39, 1.3],
        [5.79, 1.3],
        [6.19, 1.3],
        [6.59, 1.3],
        [6.99, 1.3],
        [7.39, 1.3],
        [7.78, 1.3],
        [8.17, 1.39],
        [8.53, 1.57],
        [8.82, 1.83],
        [9.04, 2.17],
        [9.15, 2.55],
        [9.17, 2.94],
        [9.17, 3.34],
        [9.17, 3.74],
        [9.17, 4.14],
        [9.17, 4.54],
        [9.17, 4.94],
        [9.17, 5.34],
        [9.08, 5.72],
        [8.89, 6.07],
        [8.62, 6.36],
        [8.28, 6.57],
        [7.9, 6.68],
        [7.5, 6.7],
        [7.1, 6.7],
        [6.71, 6.7],
        [6.31, 6.65],
        [5.94, 6.51],
        [5.62, 6.27],
        [5.34, 5.99],
        [5.04, 5.73],
        [4.69, 5.55],
        [4.3, 5.47],
        [3.9, 5.47],
        [3.5, 5.47],
        [3.1, 5.47],
        [2.7, 5.44],
        [2.33, 5.31],
        [2.0, 5.08],
        [1.74, 4.78],
        [1.57, 4.42],
        [1.5, 4.03],
        [1.5, 3.63],
        [1.5, 3.23],
        [1.5, 2.84],
        [1.54, 2.44],
        [1.69, 2.07],
        [1.93, 1.75],
        [2.24, 1.51],
        [2.61, 1.35],
        [3.0, 1.3],
        [3.4, 1.3],
        [3.8, 1.3],
        [4.2, 1.3]
      ]
    }
  ],
  props: [
    // Parked car beyond the track: body, cabin and wheels.
    { shape: 'box', x: 4.6, y: 8.9, z: 0.3, w: 4.0, d: 1.6, h: 0.55, colour: 0x3f6f9f },
    { shape: 'box', x: 4.4, y: 8.9, z: 0.85, w: 2.1, d: 1.4, h: 0.55, colour: 0x9cc0d6 },
    { shape: 'cylinder', axis: 'y', x: 3.3, y: 8.15, w: 0.62, d: 0.2, h: 0.62, colour: 0x22252a },
    { shape: 'cylinder', axis: 'y', x: 5.9, y: 8.15, w: 0.62, d: 0.2, h: 0.62, colour: 0x22252a },
    // Pavement with a house front: wall, door and windows.
    { shape: 'box', x: 5.4, y: 10.5, w: 10.8, d: 1.2, h: 0.12, colour: 0xa9a59b },
    { shape: 'box', x: 5.4, y: 11.1, z: 0.12, w: 10.8, d: 0.16, h: 3.0, colour: 0xc98f6b },
    { shape: 'box', x: 7.6, y: 11.0, z: 0.12, w: 1.0, d: 0.1, h: 2.1, colour: 0x5b4330 },
    { shape: 'box', x: 2.0, y: 11.0, z: 1.0, w: 1.3, d: 0.1, h: 1.2, colour: 0xaecbd8 },
    { shape: 'box', x: 5.0, y: 11.0, z: 1.0, w: 1.3, d: 0.1, h: 1.2, colour: 0xaecbd8 },
    { shape: 'box', x: 9.7, y: 11.0, z: 1.0, w: 1.3, d: 0.1, h: 1.2, colour: 0xaecbd8 },
    // Lamp post and bins on the pavement.
    { shape: 'cylinder', x: 6.6, y: 10.2, z: 0.12, w: 0.12, d: 0.12, h: 3.0, colour: 0x3b4248 },
    { shape: 'sphere', x: 6.6, y: 10.2, z: 3.0, w: 0.4, d: 0.4, h: 0.4, colour: 0xf6e9b8 },
    { shape: 'box', x: 9.0, y: 10.4, z: 0.12, w: 0.5, d: 0.5, h: 0.95, colour: 0x3f7a54 },
    { shape: 'box', x: 9.65, y: 10.4, z: 0.12, w: 0.5, d: 0.5, h: 0.95, colour: 0x3d5f8c },
    // Traffic island in the infield: a round bed with a tree.
    { shape: 'cylinder', x: 5.2, y: 3.4, w: 1.8, d: 1.8, h: 0.14, colour: 0x7c9a58 },
    { shape: 'cylinder', x: 5.2, y: 3.4, z: 0.14, w: 0.26, d: 0.26, h: 1.3, colour: 0x6b4a2b },
    { shape: 'sphere', x: 5.2, y: 3.4, z: 1.2, w: 1.5, d: 1.5, h: 1.5, colour: 0xc7852f },
    // Drain cover and a lost ball.
    { shape: 'cylinder', x: 3.2, y: 2.9, w: 0.6, d: 0.6, h: 0.02, colour: 0x43474c },
    { shape: 'sphere', x: 7.3, y: 4.4, w: 0.44, d: 0.44, h: 0.44, colour: 0xe04f3f }
  ]
};
