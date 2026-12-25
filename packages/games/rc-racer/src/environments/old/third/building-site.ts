import { layTrack } from '../../../plan';
import { BUILDING_SITE_OLD } from '../building-site';
import { group, legs, row } from '../../things';
import { BUILDING_BORDER } from '../../borders';
import type { Environment, Prop } from '../../types';

/**
 * The layout of 2026-12-24, kept for races saved there; never offered for new races.
 * Building site, an adventure round a digger (owner, 2026-12-24: "auf der Baustelle einen Bagger befahren, ggf. Ist die Schaufel
 * eine Steilkurve und über Rampen wird auf das Dach gesprungen"). Under the scaffold, up planks onto the digger, past its cab, down
 * the boom with nothing at the sides, round its bucket as a banked bend, off a sand ramp onto the roof of the site hut, through a
 * concrete pipe and over a beam across the excavation (see docs/design/rc-racer.md §29).
 */
const SCAFFOLD = [8.4, 0.2, 11.6, 3.2] as const;
const PIPE = [9.2, 15.0, 13.4, 17.4] as const;
const old = BUILDING_SITE_OLD.props;
const YELLOW = 0xe3a81c;
const DARK = 0x2b2e33;
const STEEL = 0x6b7178;

/** The digger under the road: crawlers, body with the deck as road, cab and counterweight beside it, boom down to the bucket. */
const DIGGER: readonly Prop[] = [
  ...[7.55, 10.45].flatMap((y): Prop[] => [
    { shape: 'box', x: 12.1, y, w: 5.2, d: 0.62, h: 0.62, colour: DARK, look: 'rubber' },
    ...row(6, (): Prop => ({ shape: 'cylinder', axis: 'y', x: 9.95, y, z: 0.1, w: 0.44, d: 0.66, h: 0.44, colour: STEEL, look: 'metal' }), 0.86, 0)
  ]),
  { shape: 'cylinder', x: 12.1, y: 9, z: 0.3, w: 1.9, d: 1.9, h: 0.4, colour: STEEL, look: 'metal' },
  { shape: 'box', x: 12.02, y: 9, z: 0.6, w: 4.3, d: 2.7, h: 0.46, colour: YELLOW, look: 'gloss' },
  // Cab to the left of the road, engine cover and exhaust to the right.
  { shape: 'box', x: 10.75, y: 7.42, z: 1.08, w: 1.5, d: 0.72, h: 1.25, colour: 0x2c3a46, look: 'glass' },
  { shape: 'box', x: 10.75, y: 7.42, z: 2.32, w: 1.66, d: 0.86, h: 0.12, colour: YELLOW, look: 'gloss' },
  ...[10.04, 11.46].flatMap((x) => [7.1, 7.74].map((y): Prop => ({ shape: 'box', x, y, z: 1.08, w: 0.1, d: 0.1, h: 1.25, colour: YELLOW, look: 'gloss' }))),
  { shape: 'box', x: 12.7, y: 10.62, z: 0.62, w: 2.8, d: 0.8, h: 1.05, colour: 0xd29a15, look: 'gloss' },
  ...row(5, (): Prop => ({ shape: 'box', x: 11.9, y: 10.62, z: 1.67, w: 0.12, d: 0.6, h: 0.04, colour: DARK }), 0.4, 0),
  { shape: 'cylinder', x: 13.7, y: 10.7, z: 1.6, w: 0.16, d: 0.16, h: 0.7, colour: DARK, look: 'metal' },
  // Rams beside the boom.
  ...[7.84, 10.16].map((y): Prop => ({ shape: 'cylinder', axis: 'x', x: 8.9, y, z: 0.5, w: 2.4, d: 0.16, h: 0.16, colour: 0xc7ccd1, look: 'metal' }))
];

export const BUILDING_SITE_THIRD: Environment = {
  ...BUILDING_SITE_OLD,
  id: 'building-site-third',
  area: { w: 22.6, d: 18, h: 0 },
  scatter: [
    { kind: 'stone', count: 560, colour: 0xa89a82 },
    { kind: 'grass', count: 110, colour: 0x8d9a58 }
  ],
  tracks: [
    { legacy: true, ...layTrack({
      id: 'building-site-3',
      width: 1.8,
      gates: 20,
      pace: 0.86,
      base: 'sand',
      start: [5.6, 1.7],
      corners: [
        [20.6, 1.7, 2],
        [20.6, 9, 1.9],
        [4.7, 9, 1.89],
        [4.7, 12.8, 1.89],
        [20.6, 12.8, 1.69],
        [20.6, 16.2, 1.69],
        [1.9, 16.2, 1.9],
        [1.9, 1.7, 1.9]
      ],
      heights: [
        // Planks up to the digger, its deck, the boom, the bucket on the ground.
        [[18.4, 9], 0], [[14.3, 9], 1.08], [[9.8, 9], 1.08], [[6.3, 9], 0.12], [[4.7, 9], 0], [[4.7, 12.8], 0],
        // Sand ramp, gap, roof of the hut, its edge.
        [[6, 12.8], 0], [[8.9, 12.8], 0.72], [[8.9, 12.8], 0], [[9.8, 12.8], 0], [[9.8, 12.8], 0.36], [[14.7, 12.8], 0.36], [[14.7, 12.8], 0],
        // The beam over the excavation.
        [[1.9, 12.6], 0], [[1.9, 10.6], 0.42], [[1.9, 6.4], 0.42], [[1.9, 4.4], 0]
      ],
      open: [[[9.6, 9], [6.6, 9], 0], [[9.8, 12.8], [14.9, 12.8], 0], [[1.9, 10.4], [1.9, 6.6], 0]],
      pits: [[[9, 12.8], [9.8, 12.8]]],
      // Clockwise round the bucket: its outer side is to the left.
      banks: [[[5.6, 9], [5.6, 12.8], 0.62]],
      floors: [
        [[3, 1.7], [18.6, 1.7], 'floor'], [[18.4, 9], [6.2, 9], 'floor'], [[6.2, 9], [5.6, 12.8], 'floor'], [[5.6, 12.8], [9, 12.8], 'floor'], [[10.1, 12.8], [14.8, 12.8], 'floor'],
        [[18.6, 16.2], [14.6, 16.2], 'gravel'], [[13.6, 16.2], [9, 16.2], 'floor'], [[1.9, 12.6], [1.9, 4.4], 'floor']
      ],
      obstacles: [[[16.9, 1.7], 0.12, 0.28]],
      pads: [[[7.2, 1.7], 'spring', 'turbo', 'rocket'], [[12.9, 9], 'spikes', 'rocket', 'turbo'], [[17.6, 12.8], 'turbo', 'tape', 'spring'], [[1.9, 14], 'fan', 'bumper', 'oil']]
    }) }
  ],
  makeshift: {
    border: BUILDING_BORDER,
    board: { look: 'boards', colour: 0xb08a58 },
    decks: [
      { from: [18.4, 9], to: [14.4, 9], look: 'boards', colour: 0xb08a58, under: 'posts', rail: 0xb08a58, railLook: 'wood' },
      { from: [14.4, 9], to: [9.7, 9], look: 'gloss', colour: YELLOW, under: 'none', ledge: 0.12, thick: 0.05, rail: DARK },
      { from: [9.7, 9], to: [6.2, 9], look: 'gloss', colour: 0xd29a15, under: 'none', ledge: 0.04, thick: 0.36, panel: 9 },
      { from: [6.2, 9], to: [5.6, 12.8], look: 'metal', colour: 0x8d949b, under: 'none', ledge: 0.03, thick: 0.05, rail: 0x5a5f66, railLook: 'metal', railHeight: 0.4 },
      { from: [6, 12.8], to: [9, 12.8], look: 'boards', colour: 0xb08a58, under: 'solid' },
      { from: [10, 12.8], to: [14.8, 12.8], look: 'metal', colour: 0x3f7fa8, under: 'prop' },
      { from: [1.9, 12.6], to: [1.9, 4.4], look: 'boards', colour: 0xa67f4c, under: 'none', ledge: 0.03, thick: 0.12 }
    ],
    obstacles: [
      [
        { shape: 'cylinder', x: 0, y: 0, w: 0.5, d: 0.5, h: 0.46, colour: 0x2c2f34, look: 'gloss' },
        { shape: 'cylinder', x: 0, y: 0, z: 0.44, w: 0.54, d: 0.54, h: 0.05, colour: 0x3b4046, look: 'gloss' },
        { shape: 'cylinder', x: 0, y: 0, z: 0.47, w: 0.44, d: 0.44, h: 0.03, colour: 0xb9b4a8, look: 'concrete' },
        { shape: 'box', x: 0.08, y: 0.05, z: 0.42, w: 0.05, d: 0.04, h: 0.55, colour: 0x8f6a44, look: 'wood', rot: 0.4 }
      ]
    ],
    covers: [
      {
        rect: SCAFFOLD,
        clearance: 0.95,
        props: [
          ...row(6, () => ({ shape: 'box', x: 10, y: 0.47, z: 0.98, w: 3.5, d: 0.46, h: 0.06, colour: 0xb58f5c, look: 'boards' }), 0, 0.49),
          ...row(2, () => ({ shape: 'cylinder', axis: 'x', x: 10, y: 0.3, z: 1.75, w: 3.4, d: 0.07, h: 0.07, colour: 0xb9bfc4, look: 'metal' }), 0, 2.8),
          { shape: 'box', x: 9.3, y: 2, z: 1.05, w: 0.7, d: 0.5, h: 0.4, colour: 0xb5533c, look: 'brick' },
          { shape: 'cylinder', x: 10.7, y: 1, z: 1.05, w: 0.4, d: 0.4, h: 0.36, colour: YELLOW, look: 'gloss' }
        ]
      },
      {
        // The concrete pipe, open at both ends: rings of slabs round the road.
        rect: PIPE,
        clearance: 0.92,
        props: [
          { shape: 'box', x: 11.3, y: 16.2, z: 1.26, w: 4.2, d: 1.1, h: 0.12, colour: 0xc3c7c9, look: 'concrete' },
          { shape: 'box', x: 11.3, y: 15.4, z: 0.94, w: 4.2, d: 0.6, h: 0.36, colour: 0xb9bdbf, look: 'concrete' },
          { shape: 'box', x: 11.3, y: 17, z: 0.94, w: 4.2, d: 0.6, h: 0.36, colour: 0xb9bdbf, look: 'concrete' }
        ]
      }
    ],
    post: { shape: 'box', w: 0.08, d: 0.08, h: 1.4, colour: 0xc79a63, look: 'wood' },
    pennants: [0xd23c3c, 0xf4f1ea],
    mark: 0xf26a2e
  },
  props: [
    ...legs(SCAFFOLD, 2.3, 0.1, { colour: 0xb9bfc4, look: 'metal' }),
    ...DIGGER,
    // Site hut whose roof is the road: walls, door, windows, roof with a rim below the driving height.
    { shape: 'box', x: 12.35, y: 12.8, z: 0.02, w: 4.86, d: 2.2, h: 0.28, colour: 0x3f7fa8, look: 'metal' },
    { shape: 'box', x: 12.26, y: 12.8, z: 0.28, w: 4.94, d: 2.36, h: 0.08, colour: 0x9fb2bd, look: 'metal' },
    ...row(3, () => ({ shape: 'box', x: 11.2, y: 11.69, z: 0.07, w: 0.6, d: 0.03, h: 0.2, colour: 0xcfe6f2, look: 'glow' }), 1.2, 0),
    // The pipe's lower half.
    { shape: 'box', x: 11.3, y: 15.06, w: 4.2, d: 0.14, h: 1.1, colour: 0xc3c7c9, look: 'concrete' },
    { shape: 'box', x: 11.3, y: 17.34, w: 4.2, d: 0.14, h: 1.1, colour: 0xc3c7c9, look: 'concrete' },
    // The excavation beside the beam: dark ground, water, sheet piles, a ladder.
    { shape: 'box', x: 1.7, y: 8.5, w: 3, d: 4.6, h: 0.01, colour: 0x5a4632, look: 'mud' },
    { shape: 'box', x: 1.7, y: 8.5, w: 2.2, d: 3.4, h: 0.016, colour: 0x7a9aa5, look: 'water' },
    ...row(8, (i) => ({ shape: 'box', x: 3.28, y: 6.5, w: 0.1, d: 0.5, h: 0.3 + (i % 2) * 0.06, colour: 0x8a5a3a, look: 'metal' }), 0, 0.57),
    // Mixer, cable drum, pipes, bricks, sand, gravel and planks in the yard.
    ...group(old, [5.5, 8.7, 6.4, 9.6], [6.4, 5.4], 1.7),
    ...group(old, [2.6, 5, 3.8, 6.2], [9.6, 5.2], 1.6),
    ...group(old, [5.6, 2.9, 7.2, 3.5], [13, 5.6], 1.7),
    ...group(old, [3.8, 2.7, 5.2, 3.9], [16.4, 5.3], 1.6),
    { shape: 'heap', x: 17.4, y: 11, w: 2.6, d: 1.1, h: 0.7, colour: 0x9d9a94, look: 'gravel' },
    { shape: 'heap', x: 7.6, y: 10.95, w: 1.8, d: 1, h: 0.7, colour: 0xc0a068, look: 'sand' },
    ...row(4, (i) => ({ shape: 'box', x: 7.4 + (i % 2) * 0.05, y: 14.5, z: i * 0.12, w: 3, d: 0.5, h: 0.1, colour: 0xb58f5c, look: 'wood' }), 0, 0),
    { shape: 'pylon', x: 6.25, y: 10.9, w: 0.42, d: 0.42, h: 0.75, colour: 0xe8622a },
    { shape: 'pylon', x: 3.7, y: 5.6, w: 0.5, d: 0.5, h: 0.75, colour: 0xe8622a },
    { shape: 'pylon', x: 17.4, y: 14.5, w: 0.5, d: 0.5, h: 0.75, colour: 0xe8622a }
  ]
};
