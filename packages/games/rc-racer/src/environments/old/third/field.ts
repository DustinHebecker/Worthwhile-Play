import { layTrack } from '../../../plan';
import { FIELD_BORDER } from '../../borders';
import { FIELD_OLD } from '../field';
import { group, row } from '../../things';
import type { Environment, Prop } from '../../types';

/**
 * The layout of 2026-12-24, kept for races saved there; never offered for new races.
 * Field, an adventure along the brook: between the wheels of the tractor, over the water four ways (a leap from a log ramp, a
 * plank bridge, a ford and the hay wagon that stands in it) and round a bowl of straw (see docs/design/rc-racer.md §29).
 */
const TRACTOR = [11.4, 0.2, 15.2, 3.6] as const;
const old = FIELD_OLD.props;
const GREEN = 0x3f8a4a;
/** A wheel whose axle runs along y, with a coloured hub. */
const wheel = (x: number, y: number, size: number): Prop => ({ shape: 'wheel', x, y, w: size, d: size * 0.3, h: size, colour: 0x24272b });

export const FIELD_THIRD: Environment = {
  ...FIELD_OLD,
  id: 'field-third',
  area: { w: 24, d: 18, h: 0 },
  colours: { ...FIELD_OLD.colours, surfaces: { ...FIELD_OLD.colours.surfaces, water: 0x5f9fb8 } },
  scatter: [
    { kind: 'straw', count: 800, colour: 0xe3cc78 },
    { kind: 'grass', count: 320, colour: 0xa3a852 },
    { kind: 'stone', count: 120, colour: 0x9a8a70 }
  ],
  tracks: [
    { legacy: true, ...layTrack({
      id: 'field-3',
      width: 1.9,
      gates: 20,
      pace: 0.87,
      base: 'earth',
      start: [6.6, 1.9],
      corners: [
        [21.9, 1.9, 2.4],
        [21.9, 15.9, 2.4],
        [16, 15.9, 2.1],
        [13, 6, 2],
        [7.4, 6, 2],
        [7.4, 15.9, 2.1],
        [1.95, 15.9, 2.1],
        [1.95, 1.9, 2.2]
      ],
      heights: [
        [[21.9, 7.8], 0], [[21.9, 9.8], 0.48], [[21.9, 9.8], 0],
        [[15.12, 13], 0], [[14.7, 11.6], 0.24], [[14.28, 10.2], 0.24], [[13.86, 8.8], 0],
        [[4, 15.9], 0], [[1.95, 12], 1], [[1.95, 9.3], 1], [[1.95, 8.6], 1.1], [[1.95, 8.6], 0]
      ],
      open: [[[21.9, 9.7], [21.9, 11.2], 0], [[14.85, 12.1], [14.1, 9.6], 0], [[1.95, 12], [1.95, 8.4], 0]],
      pits: [[[21.9, 9.9], [21.9, 11]]],
      // Right-hand bends: the outer side is on the left.
      banks: [[[13.4, 7.5], [7.4, 8], 0.5]],
      floors: [
        [[21.9, 7.8], [21.9, 9.9], 'floor'], [[21.9, 14], [18.6, 15.9], 'mud'], [[15.12, 13], [13.86, 8.8], 'floor'], [[13.2, 6.9], [7.4, 8], 'earth'],
        [[7.4, 9.9], [7.4, 11.4], 'water'], [[7.4, 12.2], [7.4, 13.6], 'mud'], [[4, 15.9], [1.95, 8.5], 'floor']
      ],
      obstacles: [[[17.8, 1.9], 0.12, 0.32]],
      pads: [[[9.4, 1.9], 'turbo', 'rocket', 'spring'], [[21.9, 5.4], 'spikes', 'turbo', 'rocket'], [[10.2, 6], 'spring', 'tape', 'turbo'], [[5, 15.9], 'fan', 'bumper', 'oil']]
    }) }
  ],
  makeshift: {
    border: FIELD_BORDER,
    worn: true,
    decks: [
      { from: [21.9, 7.8], to: [21.9, 9.9], look: 'boards', colour: 0x8f6a44, under: 'posts', ledge: 0.06, thick: 0.1, panel: 3 },
      { from: [15.12, 13], to: [13.86, 8.8], look: 'boards', colour: 0xa8804e, under: 'posts', ledge: 0.03, thick: 0.07, panel: 3 },
      { from: [13.4, 7.5], to: [7.4, 8], look: 'straw', colour: 0xd8bb58, under: 'solid', ledge: 0.04, panel: 9, rail: 0xe0c566, railLook: 'straw', railHeight: 0.24 },
      { from: [4, 15.9], to: [1.95, 12.1], look: 'straw', colour: 0xe0c566, under: 'solid', ledge: 0.36, panel: 9 },
      { from: [1.95, 12.1], to: [1.95, 8.4], look: 'boards', colour: 0x9a7248, under: 'none', ledge: 0.1, thick: 0.16, panel: 4 }
    ],
    obstacles: [[{ shape: 'pumpkin', x: 0, y: 0, w: 0.68, d: 0.68, h: 0.56, colour: 0xe8772a }]],
    covers: [
      {
        // The tractor over the start straight: belly, bonnet, cab, exhaust, lamps.
        rect: TRACTOR,
        clearance: 1,
        props: [
          { shape: 'box', x: 13.2, y: 1.9, z: 1, w: 3.8, d: 0.9, h: 0.3, colour: 0x2f363b, look: 'metal' },
          { shape: 'box', x: 14.3, y: 1.9, z: 1.28, w: 1.9, d: 1.1, h: 0.85, colour: GREEN, look: 'gloss' },
          { shape: 'box', x: 15.26, y: 1.9, z: 1.36, w: 0.05, d: 0.9, h: 0.65, colour: 0x24272b, look: 'rubber' },
          { shape: 'box', x: 12.5, y: 1.9, z: 1.28, w: 1.7, d: 1.4, h: 0.6, colour: GREEN, look: 'gloss' },
          { shape: 'box', x: 12.4, y: 1.9, z: 1.88, w: 1.4, d: 1.3, h: 1.2, colour: 0x2c3a46, look: 'glass' },
          { shape: 'box', x: 12.4, y: 1.9, z: 3.08, w: 1.7, d: 1.6, h: 0.13, colour: GREEN, look: 'gloss' },
          { shape: 'cylinder', x: 14.4, y: 1.5, z: 2.1, w: 0.12, d: 0.12, h: 1, colour: 0x3b4248, look: 'metal' },
          ...row(2, () => ({ shape: 'sphere', x: 15.26, y: 1.6, z: 1.9, w: 0.2, d: 0.2, h: 0.2, colour: 0xfff3c4, look: 'glow' }), 0, 0.6),
          { shape: 'cylinder', axis: 'y', x: 12.4, y: 1.9, z: 1, w: 0.2, d: 3.2, h: 0.2, colour: 0x3b4248, look: 'metal' },
          { shape: 'cylinder', axis: 'y', x: 14.6, y: 1.9, z: 1, w: 0.16, d: 3, h: 0.16, colour: 0x3b4248, look: 'metal' }
        ]
      }
    ],
    post: { shape: 'box', w: 0.07, d: 0.07, h: 1.4, colour: 0x8f6a44, look: 'wood' },
    pennants: [0xe8772a, 0xf4f1ea, 0x7f9a3a, 0xc8382e],
    mark: 0xf3e6c0
  },
  props: [
    wheel(12.4, 0.42, 1.9), wheel(12.4, 3.38, 1.9), wheel(14.6, 0.46, 1.2), wheel(14.6, 3.34, 1.2),
    // The brook through the whole field, stones on its banks.
    { shape: 'box', x: 12, y: 10.6, w: 24, d: 1.3, h: 0.0005, colour: 0x5f9fb8, look: 'water' },
    ...row(12, (i) => ({ shape: 'heap', x: 3.9 + (i > 5 ? 0.7 : 0) + (i > 8 ? 1.6 : 0), y: 9.8 + (i % 2) * 1.6, w: 0.5 + (i % 3) * 0.12, d: 0.4, h: 0.22, colour: [0x9a8a70, 0xa8a49a, 0x8f8c84][i % 3] as number, look: 'concrete' }), 1.35, 0).filter((p) => Math.abs(p.x - 7.4) > 1.5 && Math.abs(p.x - 14.4) > 1.7 && Math.abs(p.x - 21.9) > 1.6),
    // Wheels, side rails and shaft of the hay wagon in the water.
    ...[0.62, 3.28].flatMap((x) => [9.2, 11.4].flatMap((y): Prop[] => [
      { shape: 'cylinder', axis: 'x', x, y, w: 0.2, d: 1, h: 1, colour: 0x8f6a44, look: 'wood' },
      { shape: 'cylinder', axis: 'x', x, y, z: 0.36, w: 0.24, d: 0.28, h: 0.28, colour: 0xc8382e, look: 'gloss' }
    ])),
    // Maize, scarecrow, bales, pumpkins.
    ...[0, 1, 2].flatMap((k) => row(8, (i) => ({ shape: 'maize', x: 16.6 + (k % 2) * 0.2, y: 4.8 + k * 0.7, w: 0.45, d: 0.45, h: 1.7 + ((i * 5 + k * 3) % 5) * 0.12, colour: [0x7f9a3a, 0x9aa84a, 0x8ca544][(i + k) % 3] as number }), 0.52, 0)),
    ...group(old, [6.8, 3.8, 8.4, 4.2], [4.7, 5], 1.3),
    { shape: 'bale', axis: 'x', x: 18.6, y: 13, w: 1.6, d: 1.5, h: 1.5, colour: 0xe0c566 },
    { shape: 'bale', axis: 'y', x: 10.8, y: 13.2, w: 1.5, d: 1.5, h: 1.5, colour: 0xd8bb58 },
    { shape: 'bale', axis: 'x', x: 11, y: 15.6, w: 1.6, d: 1.4, h: 1.4, colour: 0xe0c566 },
    { shape: 'bale', axis: 'x', x: 4.7, y: 8, w: 1.5, d: 1.4, h: 1.4, colour: 0xd8bb58 },
    { shape: 'pumpkin', x: 10.4, y: 4, w: 0.7, d: 0.7, h: 0.55, colour: 0xe8772a },
    { shape: 'pumpkin', x: 11.2, y: 4.1, w: 0.5, d: 0.5, h: 0.4, colour: 0xd9952b },
    { shape: 'pumpkin', x: 4.6, y: 13, w: 0.8, d: 0.8, h: 0.62, colour: 0xe8772a },
  ]
};
