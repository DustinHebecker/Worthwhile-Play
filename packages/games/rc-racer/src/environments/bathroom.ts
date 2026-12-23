import type { Environment } from './types';

/**
 * Bathroom: slippery tiles, a bath mat over the chicane (grips) and two puddles (very slippery). Bathtub, toilet,
 * towels, bottles and rubber ducks. All original; everything is a primitive built in code. Track width 0.9 m, built from
 * straights and arcs (radius ≥ 1.1 m), resampled every 0.35 m (design §4); the list starts 1.4 m into the straight.
 */
export const BATHROOM: Environment = {
  id: 'bathroom',
  area: { w: 7.0, d: 5.9, h: 2.4 },
  colours: { sky: 0xeef3f4, ground: 0xdfe6e8, wall: 0xcfe0e3, barrier: 0x5aa0b5, road: 0xe9eef0, surfaces: { carpet: 0x8a6fb0, water: 0x8ec5e0 } },
  tracks: [
    {
      id: 'bathroom-1',
      width: 0.9,
      gates: 10,
      samplesPerSpan: 4,
      base: 'tiles',
      surfaces: [
        { surface: 'carpet', rect: [2.2, 3.0, 4.6, 4.4] },
        { surface: 'water', rect: [4.6, 0.5, 5.2, 1.2] },
        { surface: 'water', rect: [0.5, 2.3, 1.1, 2.9] }
      ],
      pads: [
        { sample: 20, offset: 0.24, kind: 'turbo' },
        { sample: 20, offset: 0, kind: 'oil' },
        { sample: 20, offset: -0.24, kind: 'rocket' },
        { sample: 118, offset: 0.24, kind: 'spring' },
        { sample: 118, offset: 0, kind: 'rocket' },
        { sample: 118, offset: -0.24, kind: 'turbo' }
      ],
      points: [
        [3.41, 0.85],
        [3.76, 0.85],
        [4.11, 0.85],
        [4.46, 0.85],
        [4.82, 0.85],
        [5.16, 0.89],
        [5.48, 1.04],
        [5.74, 1.28],
        [5.91, 1.59],
        [5.97, 1.93],
        [5.97, 2.28],
        [5.93, 2.63],
        [5.79, 2.95],
        [5.55, 3.21],
        [5.24, 3.38],
        [4.9, 3.45],
        [4.55, 3.45],
        [4.2, 3.51],
        [3.89, 3.67],
        [3.64, 3.92],
        [3.46, 4.22],
        [3.27, 4.51],
        [3.0, 4.74],
        [2.67, 4.87],
        [2.32, 4.9],
        [1.97, 4.9],
        [1.63, 4.84],
        [1.32, 4.67],
        [1.08, 4.41],
        [0.94, 4.09],
        [0.9, 3.74],
        [0.9, 3.39],
        [0.9, 3.04],
        [0.9, 2.69],
        [0.9, 2.33],
        [0.9, 1.98],
        [0.95, 1.63],
        [1.1, 1.32],
        [1.34, 1.07],
        [1.65, 0.91],
        [2.0, 0.85],
        [2.35, 0.85],
        [2.7, 0.85],
        [3.06, 0.85]
      ]
    }
  ],
  props: [
    // Bathtub along the top wall: outer shell and the water inside.
    { shape: 'box', x: 5.6, y: 5.6, w: 2.4, d: 0.56, h: 0.55, colour: 0xf7f7f5 },
    { shape: 'box', x: 5.6, y: 5.6, z: 0.55, w: 2.1, d: 0.36, h: 0.02, colour: 0x9fd3e6 },
    // Toilet in the bottom-right corner: bowl and cistern.
    { shape: 'cylinder', x: 6.6, y: 0.45, w: 0.42, d: 0.42, h: 0.4, colour: 0xf7f7f5 },
    { shape: 'box', x: 6.85, y: 0.45, w: 0.18, d: 0.45, h: 0.75, colour: 0xf2f2ef },
    // Towels, bottles and rubber ducks in the infield.
    { shape: 'box', x: 2.6, y: 2.0, w: 0.5, d: 0.35, h: 0.18, colour: 0xe58f65 },
    { shape: 'box', x: 2.6, y: 2.0, z: 0.18, w: 0.45, d: 0.32, h: 0.12, colour: 0x7fb7d9 },
    { shape: 'cylinder', x: 3.4, y: 1.9, w: 0.12, d: 0.12, h: 0.32, colour: 0x5aa469 },
    { shape: 'cylinder', x: 3.6, y: 2.05, w: 0.1, d: 0.1, h: 0.26, colour: 0xd9534f },
    { shape: 'sphere', x: 4.2, y: 2.2, w: 0.2, d: 0.2, h: 0.2, colour: 0xf4d03f },
    { shape: 'sphere', x: 4.32, y: 2.2, z: 0.12, w: 0.12, d: 0.12, h: 0.12, colour: 0xf4d03f },
    { shape: 'sphere', x: 1.9, y: 3.6, w: 0.2, d: 0.2, h: 0.2, colour: 0xf4d03f },
    { shape: 'sphere', x: 2.02, y: 3.6, z: 0.12, w: 0.12, d: 0.12, h: 0.12, colour: 0xf4d03f }
  ]
};
