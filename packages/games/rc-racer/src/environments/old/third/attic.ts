import { layTrack } from '../../../plan';
import { ATTIC_BORDER } from '../../borders';
import { ATTIC_OLD } from '../attic';
import { group, row } from '../../things';
import type { Environment, Prop } from '../../types';

/**
 * The layout of 2026-12-24, kept for races saved there; never offered for new races.
 * Attic, an adventure on the roof beams: past the globe, up on boxes, along a beam with a drop on both sides, a leap over the gap
 * onto the wardrobe, down the unrolled carpet, through a carpet roll, over the sea chest and across the piano (see
 * docs/design/rc-racer.md §29).
 */
const ROLL = [9.7, 5.2, 12.9, 8.0] as const;
const old = ATTIC_OLD.props;
const BEAM = 0x7a5634;

export const ATTIC_THIRD: Environment = {
  ...ATTIC_OLD,
  id: 'attic-third',
  area: { w: 17, d: 16.2, h: 4.4 },
  colours: { ...ATTIC_OLD.colours, surfaces: { dust: 0xb0a48e } },
  tracks: [
    { legacy: true, ...layTrack({
      id: 'attic-3',
      width: 1.8,
      gates: 18,
      pace: 0.82,
      base: 'floor',
      start: [1.7, 5.6],
      surfaces: [{ surface: 'dust', rect: [13.4, 2.2, 16.2, 5.4] }],
      corners: [
        [1.7, 14.4, 1.8],
        [15.3, 14.4, 1.8],
        [15.3, 10.6, 1.8],
        [6, 10.6, 1.9],
        [6, 6.6, 1.9],
        [15.3, 6.6, 1.9],
        [15.3, 1.7, 1.8],
        [1.7, 1.7, 1.8]
      ],
      heights: [
        [[3.4, 14.4], 0], [[8.4, 14.4], 1.2], [[12, 10.6], 1.2], [[11.2, 10.6], 1.32], [[11.2, 10.6], 0], [[10.1, 10.6], 0], [[10.1, 10.6], 0.95],
        [[8, 10.6], 0.95], [[8.6, 6.6], 0],
        // The sea chest, off its lid.
        [[12.8, 1.7], 0], [[10.6, 1.7], 0.5], [[9.4, 1.7], 0.5], [[9.4, 1.7], 0]
      ],
      open: [[[8.6, 14.4], [13.5, 14.4], 0], [[13.5, 10.6], [11.1, 10.6], 0], [[10.1, 10.6], [8.4, 10.6], 0]],
      pits: [[[11.1, 10.6], [10.1, 10.6]]],
      floors: [[[7.4, 10.6], [8.6, 6.6], 'carpet'], [[2.6, 14.4], [3.4, 14.4], 'dust']],
      obstacles: [[[1.7, 10], -0.12, 0.28]],
      pads: [[[1.7, 7.4], 'turbo', 'spring', 'oil'], [[11, 14.4], 'rocket', 'spikes', 'turbo'], [[13.2, 6.6], 'tape', 'turbo', 'rocket'], [[7.8, 1.7], 'oil', 'fan', 'bumper']]
    }) }
  ],
  makeshift: {
    border: ATTIC_BORDER,
    decks: [
      { from: [3.4, 14.4], to: [8.4, 14.4], look: 'plywood', colour: 0xc49a62, under: 'posts', ledge: 0.32, thick: 0.05, panel: 10, post: 0xb58750, postLook: 'plywood' },
      { from: [8.4, 14.4], to: [11.1, 10.6], look: 'wood', colour: BEAM, under: 'none', ledge: 0.02, thick: 0.3, panel: 400, rail: 0x5a3c24, railLook: 'wood', railHeight: 0.12 },
      { from: [10.1, 10.6], to: [7.8, 10.6], look: 'wood', colour: 0x8a5a34, under: 'prop' },
      { from: [7.8, 10.6], to: [8.6, 6.6], look: 'carpet', colour: 0x9c3f3f, under: 'solid', ledge: 0.04, panel: 400, rail: 0xd8b48a, railLook: 'fabric', railHeight: 0.1 },
      { from: [12.8, 1.7], to: [10.7, 1.7], look: 'boards', colour: 0x9a7448, under: 'posts', ledge: 0.1, thick: 0.06 },
      { from: [10.7, 1.7], to: [9.3, 1.7], look: 'wood', colour: 0x7a4a2c, under: 'prop' }
    ],
    obstacles: [
      [
        { shape: 'cylinder', x: 0, y: 0, w: 0.5, d: 0.5, h: 0.07, colour: 0x5a3c24, look: 'wood' },
        { shape: 'cylinder', x: 0, y: 0, z: 0.06, w: 0.1, d: 0.1, h: 0.18, colour: 0xb98d3f, look: 'metal' },
        { shape: 'sphere', x: 0, y: 0, z: 0.2, w: 0.5, d: 0.5, h: 0.5, colour: 0x4d86ac, look: 'gloss' },
        { shape: 'heap', x: 0.13, y: 0.1, z: 0.47, w: 0.26, d: 0.26, h: 0.2, colour: 0x8f9a4a },
        { shape: 'heap', x: -0.12, y: -0.12, z: 0.42, w: 0.26, d: 0.24, h: 0.2, colour: 0xb09a5a }
      ]
    ],
    covers: [
      {
        // A rolled-up carpet to drive through.
        rect: ROLL,
        clearance: 0.96,
        props: [
          { shape: 'box', x: 11.3, y: 6.6, z: 1.3, w: 3, d: 1.4, h: 0.44, colour: 0x3f5f8c, look: 'carpet' },
          { shape: 'box', x: 11.3, y: 5.8, z: 0.98, w: 3, d: 0.8, h: 0.52, colour: 0x3a5782, look: 'carpet' },
          { shape: 'box', x: 11.3, y: 7.4, z: 0.98, w: 3, d: 0.8, h: 0.52, colour: 0x3a5782, look: 'carpet' },
          ...row(2, () => ({ shape: 'box', x: 9.78, y: 6.6, z: 1.18, w: 0.04, d: 1.7, h: 0.12, colour: 0xd8b48a, look: 'fabric' }), 3.04, 0)
        ]
      }
    ],
    post: { shape: 'cylinder', w: 0.06, d: 0.06, h: 1.4, colour: 0x8a5a34, look: 'wood' },
    pennants: [0xb5533c, 0xe9dcc0, 0x5f7f94, 0xc9a24a],
    mark: 0xf0e6cc
  },
  props: [
    // What the beam rests on, seen from the floor far below.
    ...[[9.4, 14.4], [12.6, 14.4], [15.3, 12.5], [12.6, 10.6]].flatMap(([x, y]): Prop[] => [
      { shape: 'box', x: x as number, y: y as number, w: 0.34, d: 0.34, h: 0.88, colour: 0x6f4d2e, look: 'wood' },
      { shape: 'box', x: x as number, y: y as number, z: 0.6, w: 0.9, d: 0.2, h: 0.12, colour: 0x6f4d2e, look: 'wood', rot: 0.6 }
    ]),
    // The wardrobe whose top is the landing.
    { shape: 'box', x: 9.06, y: 10.6, w: 2, d: 2, h: 0.86, colour: 0x8a5a34, look: 'wood' },
    { shape: 'box', x: 9.06, y: 10.6, z: 0.86, w: 2.04, d: 2.1, h: 0.09, colour: 0x7a4a2c, look: 'wood' },
    ...row(2, () => ({ shape: 'box', x: 8.4, y: 9.58, z: 0.08, w: 1, d: 0.04, h: 0.72, colour: 0x9a6a40, look: 'wood' }), 1.1, 0),
    ...row(2, () => ({ shape: 'sphere', x: 8.84, y: 9.53, z: 0.42, w: 0.08, d: 0.08, h: 0.08, colour: 0xb98d3f, look: 'metal' }), 0.22, 0),
    // Walls of the roll beside the road.
    { shape: 'box', x: 11.3, y: 5.36, w: 3, d: 0.28, h: 1.1, colour: 0x3f5f8c, look: 'carpet' },
    { shape: 'box', x: 11.3, y: 7.84, w: 3, d: 0.28, h: 1.1, colour: 0x3f5f8c, look: 'carpet' },
    // The sea chest and the piano's keys on the floor.
    { shape: 'box', x: 10, y: 1.7, w: 1.36, d: 2.5, h: 0.48, colour: 0x7a4a2c, look: 'wood' },
    { shape: 'box', x: 9.6, y: 1.7, w: 0.14, d: 2.54, h: 0.5, colour: 0xb98d3f, look: 'metal' },
    { shape: 'box', x: 10.4, y: 1.7, w: 0.14, d: 2.54, h: 0.5, colour: 0xb98d3f, look: 'metal' },
    ...row(9, () => ({ shape: 'box', x: 3.9, y: 1.7, w: 0.29, d: 1.76, h: 0.008, colour: 0xf6f2e6, look: 'gloss' }), 0.31, 0),
    ...[0, 1, 3, 4, 5, 7].map((i): Prop => ({ shape: 'box', x: 4.055 + i * 0.31, y: 2.05, z: 0.004, w: 0.17, d: 1.05, h: 0.009, colour: 0x1b1c20, look: 'gloss' })),
    // Lamp, chair, boxes, trunks, frames, windows, posts.
    ...group(old, [3.3, 5, 3.9, 5.4], [3.7, 12.4], 2),
    ...group(old, [6.1, 0.1, 6.7, 0.8], [3.6, 8.6], 1.7),
    ...group(old, [0, 7.8, 0.9, 8.4], [3.7, 5.6], 1.4),
    ...group(old, [2.8, 5.9, 3.6, 6.7], [12.9, 4.2], 1.1),
    { shape: 'case', x: 8.2, y: 4.2, w: 1.2, d: 0.44, h: 0.8, colour: 0x4f6a52, rot: 0.1 },
    { shape: 'case', x: 6.6, y: 4.3, w: 1, d: 0.4, h: 0.68, colour: 0x8a4a32, rot: -0.1 },
    { shape: 'pile', x: 10.2, y: 4.1, w: 0.9, d: 0.6, h: 0.5, colour: 0xffffff, rot: 0.3 },
    { shape: 'cylinder', axis: 'x', x: 11.6, y: 12.5, w: 3.4, d: 0.6, h: 0.6, colour: 0x4f6a52, look: 'carpet' },
    { shape: 'cylinder', axis: 'x', x: 11.6, y: 12.5, z: 0.1, w: 3.42, d: 0.4, h: 0.4, colour: 0xd8b48a, look: 'fabric' },
    ...group(old, [2.2, 8.45, 3.9, 8.55], [6, 16.06], 1.9),
    { shape: 'window', x: 11.4, y: 16.15, z: 1.9, w: 2, d: 0.08, h: 1.6, colour: 0xffeccb, look: 'wood' },
    ...row(4, () => ({ shape: 'box', x: 0.15, y: 16.1, w: 0.24, d: 0.16, h: 4.4, colour: 0x6f4d2e, look: 'wood' }), 5.56, 0),
    ...row(4, () => ({ shape: 'box', x: 16.88, y: 0.2, w: 0.2, d: 0.24, h: 4.4, colour: 0x6f4d2e, look: 'wood' }), 0, 5.2),
    ...row(4, () => ({ shape: 'box', x: 0.12, y: 0.2, w: 0.2, d: 0.24, h: 4.4, colour: 0x6f4d2e, look: 'wood' }), 0, 5.2)
  ]
};
