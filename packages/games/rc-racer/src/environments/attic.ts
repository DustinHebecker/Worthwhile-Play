import type { Environment } from './types';

/**
 * Attic: old floorboards with thick dust in the bends, and two beams that narrow the far straight one after the other.
 * Trunks, boxes, a rolled-up carpet, a lamp, picture frames and a chair. All original; everything is a primitive built
 * in code. Track built from straights and arcs (radius ≥ 1.35 m), resampled every 0.4 m (design §4); the list starts 1.6 m
 * into the straight for the starting grid.
 */
export const ATTIC: Environment = {
  id: 'attic',
  area: { w: 7.2, d: 8.6, h: 2.2 },
  colours: { sky: 0xe6d9c3, ground: 0x9a7448, wall: 0xc7a878, barrier: 0x6f4d2e, road: 0xb08a5a, block: 0x573c24, surfaces: { dust: 0xc9c0b0 } },
  tracks: [
    {
      id: 'attic-1',
      width: 1.0,
      gates: 12,
      samplesPerSpan: 4,
      base: 'floor',
      surfaces: [
        { surface: 'dust', rect: [5.0, 4.2, 6.9, 7.2] },
        { surface: 'dust', rect: [0.7, 0.8, 2.6, 2.6] }
      ],
      narrows: [
        { sample: 144, side: 1, depth: 0.15, length: 0.2 },
        { sample: 156, side: -1, depth: 0.15, length: 0.2 }
      ],
      pads: [
        { sample: 16, offset: 0.28, kind: 'turbo' },
        { sample: 16, offset: 0, kind: 'spring' },
        { sample: 16, offset: -0.28, kind: 'oil' },
        { sample: 54, offset: 0.28, kind: 'rocket' },
        { sample: 54, offset: 0, kind: 'turbo' },
        { sample: 54, offset: -0.28, kind: 'spring' },
        { sample: 112, offset: 0.28, kind: 'oil' },
        { sample: 112, offset: 0, kind: 'rocket' },
        { sample: 112, offset: -0.28, kind: 'turbo' }
      ],
      points: [
        [1.35, 4.85],
        [1.35, 4.45],
        [1.35, 4.05],
        [1.35, 3.66],
        [1.35, 3.26],
        [1.35, 2.86],
        [1.36, 2.46],
        [1.45, 2.08],
        [1.66, 1.74],
        [1.95, 1.48],
        [2.31, 1.31],
        [2.7, 1.25],
        [3.1, 1.25],
        [3.49, 1.25],
        [3.89, 1.25],
        [4.28, 1.32],
        [4.63, 1.49],
        [4.92, 1.77],
        [5.12, 2.11],
        [5.21, 2.5],
        [5.21, 2.89],
        [5.21, 3.29],
        [5.29, 3.68],
        [5.48, 4.03],
        [5.73, 4.33],
        [5.98, 4.64],
        [6.17, 4.99],
        [6.25, 5.38],
        [6.25, 5.77],
        [6.25, 6.17],
        [6.21, 6.57],
        [6.07, 6.93],
        [5.82, 7.24],
        [5.5, 7.47],
        [5.12, 7.59],
        [4.73, 7.61],
        [4.33, 7.61],
        [3.93, 7.61],
        [3.53, 7.61],
        [3.14, 7.61],
        [2.74, 7.61],
        [2.35, 7.56],
        [1.98, 7.4],
        [1.68, 7.15],
        [1.47, 6.82],
        [1.36, 6.43],
        [1.35, 6.04],
        [1.35, 5.64],
        [1.35, 5.24]
      ]
    }
  ],
  props: [
    // Trunk with its lid in the infield, a box and a lamp on it.
    { shape: 'box', x: 3.1, y: 3.4, w: 0.9, d: 0.55, h: 0.4, colour: 0x7a4a2c },
    { shape: 'box', x: 3.1, y: 3.4, z: 0.4, w: 0.94, d: 0.59, h: 0.1, colour: 0xb98d3f },
    { shape: 'cylinder', x: 3.6, y: 5.2, w: 0.16, d: 0.16, h: 0.4, colour: 0xb98d3f },
    { shape: 'cone', x: 3.6, y: 5.2, z: 0.36, w: 0.44, d: 0.44, h: 0.3, colour: 0xe8d3a0 },
    // Rolled-up carpet against the right wall and boxes in the top-left corner.
    { shape: 'cylinder', axis: 'y', x: 6.9, y: 2.0, w: 0.36, d: 1.8, h: 0.36, colour: 0x9c3f3f },
    { shape: 'box', x: 0.5, y: 8.15, w: 0.7, d: 0.6, h: 0.6, colour: 0xc49a62 },
    { shape: 'box', x: 0.45, y: 8.15, z: 0.6, w: 0.55, d: 0.5, h: 0.45, colour: 0xb58750 },
    { shape: 'box', x: 3.2, y: 6.3, w: 0.7, d: 0.6, h: 0.45, colour: 0xcaa36d },
    // Picture frames leaning on the top wall.
    { shape: 'box', x: 3.4, y: 8.53, w: 0.9, d: 0.06, h: 0.7, colour: 0x8d6a2f },
    { shape: 'box', x: 3.4, y: 8.49, z: 0.08, w: 0.74, d: 0.02, h: 0.54, colour: 0x5f8a9a },
    // Chair in the bottom-right corner: seat, back and legs.
    { shape: 'box', x: 6.4, y: 0.45, z: 0.4, w: 0.5, d: 0.5, h: 0.06, colour: 0x8a5a34 },
    { shape: 'box', x: 6.62, y: 0.45, z: 0.46, w: 0.06, d: 0.5, h: 0.6, colour: 0x8a5a34 },
    { shape: 'box', x: 6.2, y: 0.25, w: 0.06, d: 0.06, h: 0.4, colour: 0x6f4627 },
    { shape: 'box', x: 6.6, y: 0.25, w: 0.06, d: 0.06, h: 0.4, colour: 0x6f4627 },
    { shape: 'box', x: 6.2, y: 0.65, w: 0.06, d: 0.06, h: 0.4, colour: 0x6f4627 },
    { shape: 'box', x: 6.6, y: 0.65, w: 0.06, d: 0.06, h: 0.4, colour: 0x6f4627 }
  ]
};
