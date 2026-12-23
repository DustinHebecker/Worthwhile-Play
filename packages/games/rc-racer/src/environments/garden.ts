import type { Environment } from './types';

/**
 * Garden (open air): a lawn with a paved patio along the start straight and a gravel path across the right-hand bends.
 * Grass is slow, gravel slides, the patio is fast. Flower bed, pots, a tree, a hose and a watering can; a fence along
 * two sides. All original; everything is a primitive built in code. Track built from straights and arcs (radius
 * ≥ 1.3 m), resampled every 0.4 m (design §4); the list starts 1.6 m into the straight for the starting grid.
 */
export const GARDEN: Environment = {
  id: 'garden',
  area: { w: 10.5, d: 10.2, h: 0 },
  colours: { sky: 0xcfe3ef, ground: 0x6f9a4a, wall: 0x000000, barrier: 0x9a7650, road: 0x6f9a4a, surfaces: { floor: 0xb9b5aa, gravel: 0xc8b48c, grass: 0x6f9a4a } },
  tracks: [
    {
      id: 'garden-1',
      width: 1.0,
      gates: 14,
      samplesPerSpan: 4,
      base: 'grass',
      surfaces: [
        { surface: 'floor', rect: [2.4, 0.3, 8.4, 2.0] },
        { surface: 'gravel', rect: [6.6, 3.6, 9.6, 6.2] }
      ],
      pads: [
        { sample: 22, offset: 0.28, kind: 'rocket' },
        { sample: 22, offset: 0, kind: 'turbo' },
        { sample: 22, offset: -0.28, kind: 'spring' },
        { sample: 120, offset: 0.28, kind: 'oil' },
        { sample: 120, offset: 0, kind: 'rocket' },
        { sample: 120, offset: -0.28, kind: 'turbo' },
        { sample: 196, offset: 0.28, kind: 'turbo' },
        { sample: 196, offset: 0, kind: 'oil' },
        { sample: 196, offset: -0.28, kind: 'spring' }
      ],
      points: [
        [4.6, 1.2],
        [5.0, 1.2],
        [5.4, 1.2],
        [5.8, 1.2],
        [6.2, 1.2],
        [6.61, 1.2],
        [7.01, 1.2],
        [7.41, 1.2],
        [7.8, 1.25],
        [8.16, 1.43],
        [8.45, 1.7],
        [8.65, 2.05],
        [8.73, 2.44],
        [8.73, 2.84],
        [8.72, 3.24],
        [8.62, 3.63],
        [8.42, 3.97],
        [8.15, 4.26],
        [7.88, 4.56],
        [7.7, 4.92],
        [7.63, 5.31],
        [7.62, 5.71],
        [7.58, 6.1],
        [7.42, 6.47],
        [7.15, 6.77],
        [6.81, 6.97],
        [6.42, 7.06],
        [6.02, 7.06],
        [5.62, 7.1],
        [5.25, 7.24],
        [4.93, 7.48],
        [4.69, 7.8],
        [4.49, 8.15],
        [4.23, 8.45],
        [3.9, 8.67],
        [3.52, 8.79],
        [3.12, 8.81],
        [2.72, 8.78],
        [2.35, 8.63],
        [2.04, 8.38],
        [1.82, 8.05],
        [1.71, 7.67],
        [1.7, 7.27],
        [1.7, 6.87],
        [1.7, 6.47],
        [1.7, 6.07],
        [1.7, 5.67],
        [1.7, 5.26],
        [1.7, 4.86],
        [1.7, 4.46],
        [1.7, 4.06],
        [1.7, 3.66],
        [1.7, 3.26],
        [1.7, 2.86],
        [1.7, 2.46],
        [1.77, 2.07],
        [1.96, 1.72],
        [2.25, 1.44],
        [2.61, 1.26],
        [3.0, 1.2],
        [3.4, 1.2],
        [3.8, 1.2],
        [4.2, 1.2]
      ]
    }
  ],
  props: [
    // Raised flower bed in the infield with flowers.
    { shape: 'box', x: 4.6, y: 5.0, w: 2.0, d: 1.4, h: 0.25, colour: 0x7a5a3a },
    { shape: 'sphere', x: 4.0, y: 5.2, z: 0.25, w: 0.3, d: 0.3, h: 0.3, colour: 0xd9534f },
    { shape: 'sphere', x: 4.6, y: 4.8, z: 0.25, w: 0.34, d: 0.34, h: 0.34, colour: 0xf0c040 },
    { shape: 'sphere', x: 5.2, y: 5.3, z: 0.25, w: 0.3, d: 0.3, h: 0.3, colour: 0xb565c9 },
    // Flower pots.
    { shape: 'cylinder', x: 3.0, y: 3.2, w: 0.4, d: 0.4, h: 0.35, colour: 0xc0673a },
    { shape: 'sphere', x: 3.0, y: 3.2, z: 0.35, w: 0.36, d: 0.36, h: 0.36, colour: 0x4f9d4a },
    { shape: 'cylinder', x: 6.0, y: 3.0, w: 0.34, d: 0.34, h: 0.3, colour: 0xc0673a },
    { shape: 'sphere', x: 6.0, y: 3.0, z: 0.3, w: 0.3, d: 0.3, h: 0.3, colour: 0xe85d75 },
    // A tree in the top-right corner: trunk and crown.
    { shape: 'cylinder', x: 9.4, y: 9.2, w: 0.3, d: 0.3, h: 1.4, colour: 0x6b4a2b },
    { shape: 'sphere', x: 9.4, y: 9.2, z: 1.2, w: 1.3, d: 1.3, h: 1.3, colour: 0x3f7f3a },
    // Watering can and hose reel outside the track.
    { shape: 'box', x: 8.6, y: 7.6, w: 0.35, d: 0.22, h: 0.28, colour: 0x2e86c1 },
    { shape: 'cylinder', x: 8.9, y: 7.0, w: 0.45, d: 0.45, h: 0.2, colour: 0x3c9a5f },
    // Fence along the top and the left edge.
    { shape: 'box', x: 5.25, y: 10.1, w: 10.4, d: 0.08, h: 0.6, colour: 0xa47c52 },
    { shape: 'box', x: 0.1, y: 5.1, w: 0.08, d: 10.0, h: 0.6, colour: 0xa47c52 },
    // A ball on the lawn and a bucket by the patio.
    { shape: 'sphere', x: 3.2, y: 7.4, w: 0.4, d: 0.4, h: 0.4, colour: 0xf2f2f2 },
    { shape: 'cylinder', x: 9.2, y: 1.0, w: 0.32, d: 0.32, h: 0.3, colour: 0xe0a030 }
  ]
};
