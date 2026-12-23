import type { Environment } from './types';

/**
 * Kids' room (owner Q4): a large playroom, 9.4 × 6.4 m, parquet floor. The track runs along the window side, sweeps
 * round past the toy box, through a chicane over the rug (carpet: slower, a little more grip) in front of the bed and
 * back past the bookshelf. All original; everything is a primitive built in code.
 *
 * The centreline was built from straights and arcs (radius ≥ 1.25 m, straights between reversing arcs) and resampled
 * every 0.4 m, so the validation tests hold by construction (see docs/design/rc-racer.md §4). The list starts 1.6 m
 * into the long straight, so the start/finish line has a straight run-up for the starting grid.
 */
export const KIDS_ROOM: Environment = {
  id: 'kids-room',
  area: { w: 9.4, d: 6.4, h: 2.4 },
  colours: { sky: 0xf1ece2, ground: 0xc9a06e, wall: 0xdfe8e1, barrier: 0xf4f1ea, road: 0x8a909c, surfaces: { carpet: 0x5b8fb5 } },
  tracks: [
    {
      id: 'kids-room-1',
      width: 1.0,
      gates: 12,
      samplesPerSpan: 4,
      base: 'floor',
      surfaces: [{ surface: 'carpet', rect: [3.2, 2.7, 6.4, 4.75] }],
      // Three rows of booster pads, three different boosters per row, so the line picks the booster.
      pads: [
        { sample: 20, offset: 0.28, kind: 'turbo' },
        { sample: 20, offset: 0, kind: 'rocket' },
        { sample: 20, offset: -0.28, kind: 'oil' },
        { sample: 95, offset: 0.28, kind: 'spring' },
        { sample: 95, offset: 0, kind: 'turbo' },
        { sample: 95, offset: -0.28, kind: 'rocket' },
        { sample: 150, offset: 0.28, kind: 'oil' },
        { sample: 150, offset: 0, kind: 'spring' },
        { sample: 150, offset: -0.28, kind: 'turbo' }
      ],
      points: [
        [3.81, 1.05],
        [4.21, 1.05],
        [4.61, 1.05],
        [5.02, 1.05],
        [5.42, 1.05],
        [5.82, 1.05],
        [6.22, 1.05],
        [6.62, 1.05],
        [7.03, 1.05],
        [7.43, 1.08],
        [7.8, 1.22],
        [8.12, 1.47],
        [8.34, 1.8],
        [8.45, 2.18],
        [8.46, 2.59],
        [8.46, 2.99],
        [8.44, 3.39],
        [8.3, 3.76],
        [8.05, 4.08],
        [7.71, 4.29],
        [7.33, 4.39],
        [6.92, 4.4],
        [6.53, 4.35],
        [6.16, 4.18],
        [5.85, 3.93],
        [5.53, 3.69],
        [5.16, 3.53],
        [4.76, 3.49],
        [4.36, 3.5],
        [3.97, 3.59],
        [3.63, 3.8],
        [3.32, 4.06],
        [2.98, 4.27],
        [2.59, 4.39],
        [2.19, 4.4],
        [1.8, 4.34],
        [1.44, 4.15],
        [1.15, 3.87],
        [0.97, 3.52],
        [0.9, 3.12],
        [0.9, 2.72],
        [0.9, 2.32],
        [0.97, 1.92],
        [1.16, 1.57],
        [1.45, 1.29],
        [1.8, 1.11],
        [2.2, 1.05],
        [2.6, 1.05],
        [3.0, 1.05],
        [3.41, 1.05]
      ]
    },
    {
      id: 'kids-room-1-r1',
      // R1 layout (start/finish line 1.6 m earlier): only for saves made with R1 (migrateState v1 → v2).
      legacy: true,
      width: 1.0,
      gates: 12,
      samplesPerSpan: 4,
      base: 'floor',
      surfaces: [{ surface: 'carpet', rect: [3.2, 2.7, 6.4, 4.75] }],
      points: [
        [2.2, 1.05],
        [2.6, 1.05],
        [3.0, 1.05],
        [3.41, 1.05],
        [3.81, 1.05],
        [4.21, 1.05],
        [4.61, 1.05],
        [5.02, 1.05],
        [5.42, 1.05],
        [5.82, 1.05],
        [6.22, 1.05],
        [6.62, 1.05],
        [7.03, 1.05],
        [7.43, 1.08],
        [7.8, 1.22],
        [8.12, 1.47],
        [8.34, 1.8],
        [8.45, 2.18],
        [8.46, 2.59],
        [8.46, 2.99],
        [8.44, 3.39],
        [8.3, 3.76],
        [8.05, 4.08],
        [7.71, 4.29],
        [7.33, 4.39],
        [6.92, 4.4],
        [6.53, 4.35],
        [6.16, 4.18],
        [5.85, 3.93],
        [5.53, 3.69],
        [5.16, 3.53],
        [4.76, 3.49],
        [4.36, 3.5],
        [3.97, 3.59],
        [3.63, 3.8],
        [3.32, 4.06],
        [2.98, 4.27],
        [2.59, 4.39],
        [2.19, 4.4],
        [1.8, 4.34],
        [1.44, 4.15],
        [1.15, 3.87],
        [0.97, 3.52],
        [0.9, 3.12],
        [0.9, 2.72],
        [0.9, 2.32],
        [0.97, 1.92],
        [1.16, 1.57],
        [1.45, 1.29],
        [1.8, 1.11]
      ]
    }
  ],
  props: [
    // Bed against the top wall: frame, mattress, pillow, blanket.
    { shape: 'box', x: 7.4, y: 5.75, w: 2.2, d: 1.25, h: 0.32, colour: 0x8a6a4a },
    { shape: 'box', x: 7.4, y: 5.75, z: 0.32, w: 2.1, d: 1.15, h: 0.16, colour: 0xf3f3f0 },
    { shape: 'box', x: 8.2, y: 5.75, z: 0.48, w: 0.4, d: 0.85, h: 0.1, colour: 0xffffff },
    { shape: 'box', x: 7.1, y: 5.75, z: 0.48, w: 1.4, d: 1.17, h: 0.05, colour: 0xd96b5b },
    // Bookshelf against the top wall on the left, with books.
    { shape: 'box', x: 1.8, y: 6.2, w: 1.4, d: 0.3, h: 1.6, colour: 0xa47c52 },
    { shape: 'box', x: 1.4, y: 6.17, z: 0.45, w: 0.45, d: 0.24, h: 0.28, colour: 0x3e7cb1 },
    { shape: 'box', x: 2.1, y: 6.17, z: 0.95, w: 0.5, d: 0.24, h: 0.26, colour: 0xe0a030 },
    // Toy box in the bottom-right corner.
    { shape: 'box', x: 8.9, y: 0.32, w: 0.7, d: 0.5, h: 0.45, colour: 0x4f9d69, rot: 0.1 },
    // Building blocks in the infield: a small tower and loose bricks.
    { shape: 'box', x: 4.2, y: 2.1, w: 0.16, d: 0.16, h: 0.16, colour: 0xd23c3c },
    { shape: 'box', x: 4.2, y: 2.1, z: 0.16, w: 0.16, d: 0.16, h: 0.16, colour: 0xe8b020, rot: 0.3 },
    { shape: 'box', x: 4.2, y: 2.1, z: 0.32, w: 0.16, d: 0.16, h: 0.16, colour: 0x2f7fd1, rot: 0.6 },
    { shape: 'box', x: 3.3, y: 2.0, w: 0.3, d: 0.15, h: 0.1, colour: 0x2f9e5a, rot: 0.9 },
    { shape: 'box', x: 6.6, y: 2.3, w: 0.16, d: 0.16, h: 0.16, colour: 0xe8b020, rot: 0.5 },
    { shape: 'box', x: 5.3, y: 2.5, w: 0.3, d: 0.15, h: 0.1, colour: 0xd23c3c, rot: 0.2 },
    // Balls: one in the infield, one by the bed, one in the left corner.
    { shape: 'sphere', x: 2.4, y: 2.8, w: 0.45, d: 0.45, h: 0.45, colour: 0xe06040 },
    { shape: 'sphere', x: 5.2, y: 5.7, w: 0.3, d: 0.3, h: 0.3, colour: 0x5aa0d8 },
    { shape: 'sphere', x: 0.3, y: 5.9, w: 0.35, d: 0.35, h: 0.35, colour: 0xf0c040 },
    // A toy drum in the bottom-left corner.
    { shape: 'cylinder', x: 0.4, y: 0.4, w: 0.4, d: 0.4, h: 0.35, colour: 0x9a5fb0 }
  ]
};
