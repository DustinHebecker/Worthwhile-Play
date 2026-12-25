import { layTrack } from '../../../plan';
import { KIDS_BORDER } from '../../borders';
import { legs, row } from '../../things';
import type { Environment } from '../../types';

/**
 * The layout of 2026-12-24, kept for races saved there; never offered for new races.
 * Kids' room, an adventure over the furniture: round the plush bear, up the viaduct of the wooden railway that runs over the
 * road, onto the desk, off its edge over the gap onto the bed, down the slide in a banked bend and under the railway back to the
 * start (see docs/design/rc-racer.md §29).
 */
const RAIL = 0xc98f56;
const SLIDE = 0xe0453a;

export const KIDS_ROOM_THIRD: Environment = {
  id: 'kids-room-third',
  area: { w: 22, d: 15.6, h: 4.4 },
  colours: { sky: 0xf1ece2, ground: 0xc9a06e, wall: 0xdfe8e1, barrier: 0xf4f1ea, road: 0xc9a06e, surfaces: { carpet: 0x5b8fb5 } },
  looks: { ground: 'parquet', road: 'parquet', wall: 'wallpaper', barrier: 'wood', stripe: 0xd23c3c },
  tracks: [
    { legacy: true, ...layTrack({
      id: 'kids-room-3',
      width: 1.8,
      gates: 20,
      pace: 0.84,
      base: 'floor',
      layered: true,
      start: [5.4, 1.7],
      corners: [
        [20, 1.7, 1.9],
        [20, 7.5, 1.9],
        [1.9, 7.5, 1.8],
        [1.9, 12.9, 1.8],
        [18.4, 12.9, 1.35],
        [18.4, 10.2, 1.35],
        [11.4, 10.2, 1.5],
        [11.4, 4.5, 1.5],
        [1.9, 4.5, 1.35],
        [1.9, 1.7, 1.35]
      ],
      heights: [
        [[18, 7.5], 0], [[13.4, 7.5], 1], [[1.9, 11], 1], [[8.4, 12.9], 1], [[9.2, 12.9], 1.12], [[9.2, 12.9], 0], [[10.3, 12.9], 0], [[10.3, 12.9], 0.72],
        [[16.9, 12.9], 0.72], [[14, 10.2], 0]
      ],
      open: [[[13.2, 7.5], [9.6, 7.5], 0], [[4.4, 12.9], [9.3, 12.9], -1], [[10.3, 12.9], [16, 12.9], -1]],
      pits: [[[9.3, 12.9], [10.3, 12.9]]],
      banks: [[[17.2, 12.9], [16.6, 10.2], 0.45]],
      floors: [[[10.3, 12.9], [16.9, 12.9], 'carpet'], [[11.4, 6.6], [6, 4.5], 'carpet']],
      obstacles: [[[13.6, 1.7], -0.12, 0.3]],
      pads: [[[8.4, 1.7], 'turbo', 'rocket', 'oil'], [[6.4, 7.5], 'spikes', 'turbo', 'rocket'], [[13, 12.9], 'tape', 'spring', 'turbo'], [[7, 4.5], 'fan', 'oil', 'bumper']]
    }) }
  ],
  makeshift: {
    border: KIDS_BORDER,
    decks: [
      // The wooden railway: up, over the road, to the desk.
      { from: [18, 7.5], to: [1.9, 11], look: 'wood', colour: RAIL, under: 'posts', post: 0x4f9d69, postLook: 'gloss', ledge: 0.14, thick: 0.1, panel: 6, rail: 0x9c6a38, railLook: 'wood', railHeight: 0.1, glass: true },
      { from: [1.9, 11], to: [9.3, 12.9], look: 'plain', colour: 0, under: 'prop' },
      { from: [10.3, 12.9], to: [16.9, 12.9], look: 'fabric', colour: 0xd96b5b, under: 'prop' },
      { from: [16.9, 12.9], to: [13.9, 10.2], look: 'gloss', colour: SLIDE, under: 'posts', post: 0x2f7fd1, postLook: 'gloss', ledge: 0.04, thick: 0.06, rail: 0xf0c040, railHeight: 0.26 }
    ],
    ramp: 'books',
    obstacles: [[{ shape: 'teddy', x: 0, y: 0, w: 0.6, d: 0.6, h: 0.78, colour: 0xa8713f, rot: -0.4 }]],
    post: { shape: 'pencil', w: 0.09, d: 0.09, h: 1.45, colour: 0xe8b020 },
    pennants: [0xd23c3c, 0xf4f1ea, 0x2f7fd1, 0xe8b020, 0x2f9e5a],
    mark: 0xf6f2e6
  },
  props: [
    // The desk: top, legs, drawers, and what stands along the wall.
    { shape: 'box', x: 5, y: 12.95, z: 0.9, w: 8.5, d: 3.9, h: 0.1, colour: 0xc79560, look: 'wood' },
    ...legs([0.8, 11.05, 9.2, 14.85], 0.9, 0.16, { colour: 0xf1ede2 }),
    { shape: 'box', x: 5.6, y: 13, z: 0.1, w: 1.4, d: 2.4, h: 0.78, colour: 0xf1ede2 },
    { shape: 'box', x: 5.6, y: 11.78, z: 0.18, w: 1.26, d: 0.03, h: 0.3, colour: 0x8fc1c9 },
    { shape: 'box', x: 5.6, y: 11.78, z: 0.54, w: 1.26, d: 0.03, h: 0.3, colour: 0x8fc1c9 },
    { shape: 'box', x: 8.9, y: 12.9, z: 0.99, w: 0.5, d: 2.2, h: 0.05, colour: 0x3e7cb1 },
    { shape: 'books', x: 4.6, y: 14.55, z: 1, w: 2.2, d: 0.38, h: 0.56, colour: 0xffffff },
    { shape: 'cylinder', x: 7.6, y: 14.5, z: 1, w: 0.44, d: 0.44, h: 0.06, colour: 0x3a3f44, look: 'gloss' },
    { shape: 'cylinder', x: 7.6, y: 14.5, z: 1.04, w: 0.05, d: 0.05, h: 1, colour: 0x3a3f44, look: 'metal' },
    { shape: 'cone', x: 7.6, y: 14.5, z: 1.86, w: 0.7, d: 0.7, h: 0.44, colour: 0xe8b020, look: 'gloss' },
    { shape: 'sphere', x: 2.7, y: 14.5, z: 1.1, w: 0.5, d: 0.5, h: 0.5, colour: 0x4d8fc4, look: 'gloss' },
    { shape: 'cylinder', x: 6.4, y: 14.55, z: 1, w: 0.28, d: 0.28, h: 0.32, colour: 0x5aa0a8, look: 'gloss' },
    { shape: 'pencil', x: 6.36, y: 14.53, z: 1.06, w: 0.05, d: 0.05, h: 0.5, colour: 0xd23c3c, rot: 0.4 },
    { shape: 'pencil', x: 6.46, y: 14.58, z: 1.06, w: 0.05, d: 0.05, h: 0.58, colour: 0x2f9e5a, rot: 1.1 },
    // The bed: frame, mattress with the blanket as road, pillow, head board.
    { shape: 'box', x: 14.1, y: 13.1, z: 0.2, w: 7.5, d: 2.9, h: 0.2, colour: 0x8a6a4a, look: 'wood' },
    { shape: 'box', x: 14.1, y: 13.1, z: 0.4, w: 7.4, d: 2.8, h: 0.31, colour: 0xd96b5b, look: 'fabric' },
    { shape: 'box', x: 12.6, y: 13.1, z: 0.705, w: 0.6, d: 2.82, h: 0.012, colour: 0xf4e3d0, look: 'fabric' },
    { shape: 'box', x: 15.2, y: 13.1, z: 0.705, w: 0.6, d: 2.82, h: 0.012, colour: 0xf4e3d0, look: 'fabric' },
    { shape: 'box', x: 14.1, y: 14.36, z: 0.72, w: 6.4, d: 0.5, h: 0.3, colour: 0xffffff, look: 'fabric' },
    ...legs([10.4, 11.7, 17.8, 14.5], 0.24, 0.2, { colour: 0x7a5a3c, look: 'wood' }),
    { shape: 'box', x: 14.1, y: 15, z: 0.2, w: 7.6, d: 0.12, h: 1.7, colour: 0x8a6a4a, look: 'wood' },
    // Toys on the floor.
    { shape: 'sphere', x: 16, y: 4.6, w: 1.3, d: 1.3, h: 1.3, colour: 0xe06040, look: 'gloss' },
    { shape: 'box', x: 14.2, y: 4.4, w: 1.5, d: 0.9, h: 0.8, colour: 0x4f9d69, look: 'wood', rot: 0.08 },
    { shape: 'box', x: 14.2, y: 4.4, z: 0.8, w: 1.56, d: 0.96, h: 0.08, colour: 0xe8b020, look: 'wood', rot: 0.08 },
    { shape: 'cylinder', x: 5.2, y: 9.6, w: 1.1, d: 1.1, h: 0.7, colour: 0x9a5fb0, look: 'gloss' },
    { shape: 'cylinder', x: 5.2, y: 9.6, z: 0.7, w: 1.16, d: 1.16, h: 0.07, colour: 0xf4f1ea },
    { shape: 'brick', x: 8.2, y: 9.7, w: 0.8, d: 0.48, h: 0.32, colour: 0xd23c3c, rot: 0.2 },
    { shape: 'brick', x: 8.2, y: 9.7, z: 0.32, w: 0.64, d: 0.48, h: 0.32, colour: 0xe8b020, rot: 0.5 },
    { shape: 'brick', x: 8.2, y: 9.7, z: 0.64, w: 0.48, d: 0.48, h: 0.32, colour: 0x2f7fd1, rot: 0.9 },
    { shape: 'teddy', x: 17.9, y: 4.6, w: 0.7, d: 0.7, h: 0.9, colour: 0xd9c3a0, rot: -2 },
    { shape: 'pile', x: 6.2, y: 5.95, w: 0.9, d: 0.5, h: 0.44, colour: 0xffffff, rot: 0.2 },
    // Shelf, windows, door and pictures.
    { shape: 'box', x: 20.6, y: 15.5, w: 2.4, d: 0.08, h: 3, colour: 0x8f6a44, look: 'wood' },
    ...row(2, () => ({ shape: 'box', x: 19.45, y: 15.25, w: 0.1, d: 0.5, h: 3, colour: 0xa47c52, look: 'wood' }), 2.3, 0),
    ...[0.05, 0.9, 1.65, 2.4].map((z) => ({ shape: 'box' as const, x: 20.6, y: 15.25, z, w: 2.2, d: 0.5, h: 0.07, colour: 0xa47c52, look: 'wood' as const })),
    ...[0.97, 1.72, 2.47].map((z, i) => ({ shape: 'books' as const, x: 20.4 + i * 0.1, y: 15.25, z, w: 1.6, d: 0.34, h: 0.5, colour: 0xffffff })),
    { shape: 'window', x: 5.4, y: 15.56, z: 2, w: 2.8, d: 0.08, h: 1.7, colour: 0xdff0fb, look: 'wood' },
    { shape: 'window', x: 21.96, y: 4.6, z: 1.3, w: 0.08, d: 2.8, h: 2, colour: 0xdff0fb, look: 'wood' },
    { shape: 'box', x: 0.03, y: 6, w: 0.06, d: 1.8, h: 3.6, colour: 0xb98d5e, look: 'wood' },
    { shape: 'sphere', x: 0.12, y: 5.3, z: 1.6, w: 0.13, d: 0.13, h: 0.13, colour: 0xd8b24a, look: 'gloss' },
    { shape: 'box', x: 14, y: 15.56, z: 2.3, w: 1.7, d: 0.05, h: 1.2, colour: 0xf4f1ea, look: 'wood' },
    { shape: 'box', x: 14, y: 15.53, z: 2.4, w: 1.5, d: 0.02, h: 1, colour: 0x7fb7d9 },
    { shape: 'box', x: 10, y: 0.04, z: 1.8, w: 2.2, d: 0.05, h: 1.3, colour: 0xf4f1ea, look: 'wood' },
    { shape: 'box', x: 10, y: 0.07, z: 1.9, w: 2, d: 0.02, h: 1.1, colour: 0xe9c46a }
  ]
};
