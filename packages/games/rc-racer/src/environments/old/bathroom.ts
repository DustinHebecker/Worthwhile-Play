import type { Environment } from '../types';

/**
 * The first layout, kept for races saved there. Bathroom: slippery tiles, a bath mat over the chicane (grips) and two puddles (very slippery). Bathtub, toilet,
 * towels, bottles and rubber ducks. All original; everything is a primitive built in code. Track width 0.9 m, built from
 * straights and arcs (radius ≥ 1.1 m), resampled every 0.35 m (design §4); the list starts 1.4 m into the straight.
 */
export const BATHROOM_OLD: Environment = {
  id: 'bathroom-old',
  area: { w: 7.0, d: 5.9, h: 2.4 },
  colours: { sky: 0xeef3f4, ground: 0xbcc9cd, wall: 0xaecbd1, barrier: 0x5aa0b5, road: 0x8fb4bf, surfaces: { carpet: 0x8a6fb0, water: 0x8ec5e0 } },
  looks: { ground: 'tiles', road: 'tiles', wall: 'tiles', barrier: 'gloss', stripe: 0xf7f7f5 },
  tracks: [
    {
      id: 'bathroom-1',
      legacy: true,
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
    // Bathtub along the top wall: shell, water with foam, tap.
    { shape: 'box', x: 5.6, y: 5.6, w: 2.4, d: 0.56, h: 0.55, colour: 0xf7f7f5, look: 'gloss' },
    { shape: 'box', x: 5.6, y: 5.6, z: 0.54, w: 2.1, d: 0.4, h: 0.02, colour: 0x9fd3e6, look: 'water' },
    { shape: 'sphere', x: 4.8, y: 5.55, z: 0.5, w: 0.22, d: 0.22, h: 0.22, colour: 0xffffff },
    { shape: 'sphere', x: 5.0, y: 5.66, z: 0.5, w: 0.16, d: 0.16, h: 0.16, colour: 0xffffff },
    { shape: 'sphere', x: 5.25, y: 5.56, z: 0.5, w: 0.18, d: 0.18, h: 0.18, colour: 0xffffff },
    { shape: 'sphere', x: 6.2, y: 5.65, z: 0.5, w: 0.2, d: 0.2, h: 0.2, colour: 0xffffff },
    { shape: 'sphere', x: 6.4, y: 5.56, z: 0.5, w: 0.14, d: 0.14, h: 0.14, colour: 0xffffff },
    { shape: 'cylinder', x: 4.55, y: 5.7, z: 0.5, w: 0.05, d: 0.05, h: 0.3, colour: 0xd5dadd, look: 'metal' },
    { shape: 'cylinder', axis: 'x', x: 4.65, y: 5.7, z: 0.76, w: 0.22, d: 0.04, h: 0.04, colour: 0xd5dadd, look: 'metal' },
    // Toilet in the bottom-right corner: bowl, seat, cistern.
    { shape: 'cylinder', x: 6.6, y: 0.45, w: 0.4, d: 0.4, h: 0.38, colour: 0xf7f7f5, look: 'gloss' },
    { shape: 'cylinder', x: 6.6, y: 0.45, z: 0.38, w: 0.44, d: 0.44, h: 0.05, colour: 0xffffff, look: 'gloss' },
    { shape: 'box', x: 6.87, y: 0.45, w: 0.2, d: 0.46, h: 0.78, colour: 0xf2f2ef, look: 'gloss' },
    { shape: 'cylinder', x: 6.87, y: 0.45, z: 0.78, w: 0.08, d: 0.08, h: 0.02, colour: 0xc7ccd1, look: 'metal' },
    // Towels, bottles and rubber ducks in the infield.
    { shape: 'box', x: 2.6, y: 2.0, w: 0.5, d: 0.35, h: 0.07, colour: 0xe58f65, look: 'fabric' },
    { shape: 'box', x: 2.6, y: 2.0, z: 0.07, w: 0.5, d: 0.34, h: 0.07, colour: 0xf0b48e, look: 'fabric' },
    { shape: 'box', x: 2.6, y: 2.0, z: 0.14, w: 0.46, d: 0.32, h: 0.07, colour: 0x7fb7d9, look: 'fabric' },
    { shape: 'box', x: 2.6, y: 2.0, z: 0.21, w: 0.45, d: 0.32, h: 0.07, colour: 0xa9d2ea, look: 'fabric' },
    { shape: 'cylinder', x: 3.4, y: 1.9, w: 0.12, d: 0.12, h: 0.26, colour: 0x5aa469, look: 'gloss' },
    { shape: 'cylinder', x: 3.4, y: 1.9, z: 0.26, w: 0.054, d: 0.054, h: 0.06, colour: 0xf4f3ee, look: 'gloss' },
    { shape: 'cylinder', x: 3.6, y: 2.05, w: 0.1, d: 0.1, h: 0.2, colour: 0xd9534f, look: 'gloss' },
    { shape: 'cylinder', x: 3.6, y: 2.05, z: 0.2, w: 0.045, d: 0.045, h: 0.06, colour: 0xf4f3ee, look: 'gloss' },
    { shape: 'cylinder', x: 3.25, y: 2.12, w: 0.09, d: 0.09, h: 0.22, colour: 0x7b5ea7, look: 'gloss' },
    { shape: 'cylinder', x: 3.25, y: 2.12, z: 0.22, w: 0.041, d: 0.041, h: 0.06, colour: 0xf4f3ee, look: 'gloss' },
    { shape: 'duck', x: 4.2, y: 2.2, w: 0.3, d: 0.24, h: 0.28, colour: 0xf4d03f, rot: 0.4 },
    { shape: 'duck', x: 1.9, y: 3.6, w: 0.26, d: 0.2, h: 0.24, colour: 0xf4d03f, rot: -0.8 },
    { shape: 'duck', x: 4.55, y: 2.0, w: 0.2, d: 0.16, h: 0.18, colour: 0xf4d03f, rot: 2.2 },
    // Wash basin with mirror and cabinet, a window, a laundry basket.
    { shape: 'box', x: 2.4, y: 5.68, w: 1.0, d: 0.4, h: 0.5, colour: 0xb98d5e, look: 'wood' },
    { shape: 'box', x: 2.4, y: 5.66, z: 0.5, w: 1.06, d: 0.44, h: 0.1, colour: 0xf7f7f5, look: 'gloss' },
    { shape: 'cylinder', x: 2.4, y: 5.75, z: 0.6, w: 0.04, d: 0.04, h: 0.2, colour: 0xd5dadd, look: 'metal' },
    { shape: 'box', x: 2.4, y: 5.88, z: 1.0, w: 0.9, d: 0.03, h: 0.8, colour: 0xbfd4dc, look: 'glass' },
    { shape: 'window', x: 6.97, y: 3.4, z: 1.2, w: 0.06, d: 1.0, h: 0.9, colour: 0xeef8fd, look: 'gloss' },
    { shape: 'cylinder', x: 0.32, y: 5.55, w: 0.44, d: 0.44, h: 0.55, colour: 0xc9a878, look: 'straw' },
  ]
};
