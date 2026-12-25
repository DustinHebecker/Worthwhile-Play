import { layTrack } from '../../../plan';
import { GARDEN_BORDER } from '../../borders';
import { GARDEN_OLD } from '../garden';
import { fence, group, row } from '../../things';
import type { Environment, Prop } from '../../types';

/**
 * The layout of 2026-12-24, kept for races saved there; never offered for new races.
 * Garden, an adventure round the pond: over planks across the water with nothing at the sides, through the greenhouse, over
 * molehills, under the tree bridge, round the wheelbarrow as a banked bend, off a log over the brook and across the tree bridge
 * itself (see docs/design/rc-racer.md §29).
 */
const HOUSE = [3.4, 13.45, 6.7, 16.15] as const;
const WOOD = 0xa8794c;
const GNOME: readonly Prop[] = [
  { shape: 'cylinder', x: 0, y: 0, w: 0.5, d: 0.5, h: 0.06, colour: 0x8f8a80, look: 'concrete' },
  { shape: 'cylinder', x: 0.02, y: 0.1, z: 0.05, w: 0.16, d: 0.16, h: 0.14, colour: 0x5a4030, look: 'gloss' },
  { shape: 'cylinder', x: 0.02, y: -0.1, z: 0.05, w: 0.16, d: 0.16, h: 0.14, colour: 0x5a4030, look: 'gloss' },
  { shape: 'cylinder', x: 0, y: 0, z: 0.16, w: 0.38, d: 0.38, h: 0.3, colour: 0x3f6fb0, look: 'gloss' },
  { shape: 'cylinder', x: 0, y: 0, z: 0.24, w: 0.395, d: 0.395, h: 0.05, colour: 0x2f241c, look: 'gloss' },
  { shape: 'sphere', x: 0, y: 0, z: 0.4, w: 0.3, d: 0.3, h: 0.3, colour: 0xe9b58f, look: 'plaster' },
  { shape: 'sphere', x: 0.07, y: 0, z: 0.34, w: 0.26, d: 0.26, h: 0.26, colour: 0xf4f1ea, look: 'plaster' },
  { shape: 'sphere', x: 0.17, y: 0, z: 0.52, w: 0.07, d: 0.07, h: 0.07, colour: 0xd98a6a, look: 'plaster' },
  { shape: 'cone', x: 0, y: 0, z: 0.6, w: 0.32, d: 0.32, h: 0.42, colour: 0xc8382e, look: 'gloss' }
];

export const GARDEN_THIRD: Environment = {
  ...GARDEN_OLD,
  id: 'garden-third',
  area: { w: 22, d: 16.8, h: 0 },
  scatter: [
    { kind: 'grass', count: 620, colour: 0x74a24c },
    { kind: 'daisy', count: 80, colour: 0xf6f6f0 }
  ],
  tracks: [
    { legacy: true, ...layTrack({
      id: 'garden-3',
      width: 1.8,
      gates: 20,
      pace: 0.89,
      base: 'grass',
      layered: true,
      start: [9, 1.7],
      corners: [
        [1.9, 1.7, 1.9],
        [1.9, 14.8, 1.9],
        [8.2, 14.8, 1.9],
        [8.2, 5.2, 1.9],
        [20.1, 5.2, 1.9],
        [20.1, 14.8, 1.9],
        [14, 14.8, 1.9],
        [14, 1.7, 1.9]
      ],
      heights: [
        [[1.9, 4], 0], [[1.9, 5.2], 0.25], [[1.9, 10.4], 0.25], [[1.9, 11.6], 0],
        // Molehills.
        [[8.2, 12.2], 0], [[8.2, 11.5], 0.13], [[8.2, 10.8], 0], [[8.2, 10.1], 0.13], [[8.2, 9.4], 0], [[8.2, 8.7], 0.13], [[8.2, 8], 0],
        // The log over the brook, the bridge between the trees.
        [[20.1, 8.3], 0], [[20.1, 10.1], 0.44], [[20.1, 10.1], 0], [[14, 12.4], 0], [[14, 8.2], 1], [[14, 3.8], 1], [[10.6, 1.7], 0]
      ],
      open: [[[1.9, 5.2], [1.9, 10.4], 0], [[20.1, 10], [20.1, 11.1], 0], [[14, 7.6], [14, 4], 0]],
      pits: [[[20.1, 10.2], [20.1, 10.9]]],
      banks: [[[17.6, 5.2], [20.1, 7.7], -0.5]],
      floors: [
        [[10.4, 1.7], [3.6, 1.7], 'floor'], [[1.9, 4], [1.9, 11.6], 'floor'], [[8.2, 7.6], [11.8, 5.2], 'gravel'], [[17.4, 5.2], [20.1, 7.9], 'floor'],
        [[20.1, 8.3], [20.1, 10.2], 'floor'], [[14, 12.4], [10.6, 1.7], 'floor']
      ],
      obstacles: [[[5.2, 1.7], 0.12, 0.28]],
      pads: [[[7.4, 1.7], 'rocket', 'turbo', 'spring'], [[8.2, 13.1], 'turbo', 'spikes', 'rocket'], [[16, 5.2], 'tape', 'spring', 'turbo'], [[14, 10.4], 'bumper', 'fan', 'oil']]
    }) }
  ],
  makeshift: {
    border: GARDEN_BORDER,
    decks: [
      { from: [1.9, 4], to: [1.9, 11.6], look: 'boards', colour: WOOD, under: 'posts', ledge: 0.02, thick: 0.07, panel: 3 },
      { from: [8.2, 12.2], to: [8.2, 8], look: 'earth', colour: 0x7a5a3c, under: 'solid', ledge: 0.02, bare: true },
      { from: [17.4, 5.2], to: [20.1, 7.9], look: 'gloss', colour: 0x3f8a4a, under: 'none', ledge: 0.03, thick: 0.05, rail: 0x2f6a39, railHeight: 0.24 },
      { from: [20.1, 8.3], to: [20.1, 10.2], look: 'boards', colour: 0x8f6a44, under: 'posts', ledge: 0.02, thick: 0.1, panel: 4 },
      { from: [14, 12.4], to: [10.6, 1.7], look: 'boards', colour: WOOD, under: 'posts', post: 0x7a5a3a, ledge: 0.06, thick: 0.08, panel: 3, rail: 0x8f6a44, railLook: 'wood', glass: true }
    ],
    obstacles: [GNOME],
    covers: [
      {
        // The greenhouse: ribs and panes.
        rect: HOUSE,
        clearance: 0.98,
        props: [
          ...row(4, () => ({ shape: 'box', x: HOUSE[0] + 0.06, y: 14.8, z: 0.98, w: 0.08, d: 2.7, h: 0.08, colour: 0xf4f3ee, look: 'gloss' }), 1.06, 0),
          { shape: 'box', x: 5.05, y: 14.8, z: 1.06, w: 3.3, d: 2.7, h: 0.03, colour: 0xcfe8ee, look: 'glass' },
          { shape: 'box', x: 5.05, y: 14.8, z: 1.09, w: 3.4, d: 0.1, h: 0.1, colour: 0xf4f3ee, look: 'gloss' }
        ]
      }
    ],
    post: { shape: 'cylinder', w: 0.06, d: 0.06, h: 1.4, colour: 0xcaa860, look: 'wood' },
    pennants: [0xe85a7a, 0xf4f1ea, 0xf2c230, 0x5aa0d8, 0x6fae4e],
    mark: 0xf5efdc
  },
  props: [
    // Pond with stones and water lilies round the planks.
    { shape: 'heap', x: 2.6, y: 7.8, w: 5, d: 5, h: 0.02, colour: 0x5f9fb8, look: 'water' },
    ...[[4.6, 5.9], [5.1, 7], [5.2, 8.2], [4.8, 9.4], [4, 10.3], [0.5, 5.6], [0.45, 10]].map(([x, y], i) => ({ shape: 'heap' as const, x: x as number, y: y as number, w: 0.6 + (i % 3) * 0.12, d: 0.5, h: 0.24, colour: [0xa8a49a, 0x8f8c84, 0xbdb6a6][i % 3] as number, look: 'concrete' as const })),
    ...[[3.6, 7], [4, 8.6], [3.5, 9.3]].map(([x, y]) => ({ shape: 'cylinder' as const, x: x as number, y: y as number, z: 0.02, w: 0.5, d: 0.5, h: 0.015, colour: 0x4f9d4a })),
    { shape: 'flower', x: 3.65, y: 7.05, z: 0.02, w: 0.3, d: 0.3, h: 0.2, colour: 0xf4b8d0 },
    { shape: 'duck', x: 4.2, y: 7.7, z: 0.02, w: 0.6, d: 0.46, h: 0.5, colour: 0x8a6a4a, rot: 1 },
    // Greenhouse walls beside the road.
    ...[13.52, 16.08].flatMap((y) => [
      { shape: 'box' as const, x: 5.05, y, w: 3.3, d: 0.06, h: 0.16, colour: 0xf4f3ee, look: 'gloss' as const },
      { shape: 'box' as const, x: 5.05, y, z: 0.16, w: 3.3, d: 0.03, h: 0.86, colour: 0xcfe8ee, look: 'glass' as const },
      ...row(4, () => ({ shape: 'box', x: HOUSE[0] + 0.06, y, w: 0.08, d: 0.08, h: 1, colour: 0xf4f3ee, look: 'gloss' }), 1.06, 0)
    ]),
    // The brook under the jump.
    { shape: 'box', x: 20.4, y: 10.75, w: 3, d: 0.8, h: 0.012, colour: 0x5f9fb8, look: 'water' },
    { shape: 'heap', x: 18.8, y: 10.3, w: 0.5, d: 0.4, h: 0.22, colour: 0xa8a49a, look: 'concrete' },
    { shape: 'heap', x: 18.7, y: 11.2, w: 0.45, d: 0.4, h: 0.2, colour: 0x8f8c84, look: 'concrete' },
    // Handles and wheel of the wheelbarrow round the banked bend.
    { shape: 'cylinder', axis: 'x', x: 17.6, y: 3.9, z: 0.34, w: 2, d: 0.09, h: 0.09, colour: 0x8f6a44, look: 'wood' },
    { shape: 'wheel', x: 21.4, y: 4.3, w: 0.8, d: 0.2, h: 0.8, colour: 0x24272b },
    // Trees that hold the bridge, flower bed, bushes, pots.
    { shape: 'tree', x: 16.3, y: 8.6, w: 2.6, d: 2.6, h: 4.4, colour: 0x4b8a3c },
    { shape: 'tree', x: 11.6, y: 8.4, w: 2.4, d: 2.4, h: 4, colour: 0x5d9a40 },
    { shape: 'box', x: 5.6, y: 3.9, w: 2.6, d: 1.2, h: 0.3, colour: 0x8a6440, look: 'boards' },
    { shape: 'box', x: 5.6, y: 3.9, w: 2.4, d: 1, h: 0.33, colour: 0x5f4630, look: 'earth' },
    ...[0, 1].flatMap((k) => row(5, (i) => ({ shape: 'flower', x: 4.7, y: 3.65 + k * 0.5, z: 0.31, w: 0.28, d: 0.28, h: 0.45 + ((i * 7 + k * 3) % 4) * 0.08, colour: [0xe85a7a, 0xf2c230, 0xf4f1ea, 0xb06ad0][(i + k) % 4] as number }), 0.45, 0)),
    { shape: 'pot', x: 10.6, y: 3.6, w: 0.7, d: 0.7, h: 0.9, colour: 0xc0673a },
    { shape: 'bush', x: 17.6, y: 1.8, w: 2.6, d: 1.1, h: 0.9, colour: 0x4f8f42 },
    { shape: 'bush', x: 11.2, y: 12.6, w: 1.4, d: 1.6, h: 0.8, colour: 0x3f7f3a },
    ...group(GARDEN_OLD.props, [8.4, 7.4, 9.1, 7.7], [17.3, 12.4], 1.9),
    ...group(GARDEN_OLD.props, [8.6, 6.7, 9.2, 7.3], [6.2, 11.4], 1.9),
    { shape: 'sphere', x: 11.2, y: 15.4, w: 0.8, d: 0.8, h: 0.8, colour: 0xd23c3c, look: 'gloss' },
    ...fence(0.2, 16.7, 21.6, 'x'),
    ...fence(0.12, 0.3, 16.2, 'y')
  ]
};
