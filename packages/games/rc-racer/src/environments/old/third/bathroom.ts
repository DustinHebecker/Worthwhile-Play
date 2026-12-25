import { layTrack } from '../../../plan';
import { BATHROOM_BORDER } from '../../borders';
import { BATHROOM_OLD } from '../bathroom';
import { group, row } from '../../things';
import type { Environment } from '../../types';

/**
 * The layout of 2026-12-24, kept for races saved there; never offered for new races.
 * Bathroom, an adventure on the bathtub: up a ramp of towels onto the rim, round the full tub with the water on the inside, down
 * the end of the rim and off onto the bath mat, round the wash basin as a banked bend and through the paper roll (see
 * docs/design/rc-racer.md §29).
 */
const ROLL = [7.4, 3.25, 11, 5.95] as const;
const TUB = 0xf7f7f5;

export const BATHROOM_THIRD: Environment = {
  ...BATHROOM_OLD,
  id: 'bathroom-third',
  area: { w: 20.8, d: 15, h: 4.4 },
  tracks: [
    { legacy: true, ...layTrack({
      id: 'bathroom-3',
      width: 1.7,
      gates: 20,
      pace: 0.82,
      base: 'tiles',
      start: [5.6, 1.7],
      corners: [
        [18.9, 1.7, 1.8],
        [18.9, 12.9, 1.9],
        [3.8, 12.9, 1.9],
        [3.8, 7.5, 1.9],
        [15.6, 7.5, 1.45],
        [15.6, 4.6, 1.45],
        [1.9, 4.6, 1.4],
        [1.9, 1.7, 1.4]
      ],
      heights: [[[18.9, 3.9], 0], [[18.9, 8.9], 1.05], [[8.6, 7.5], 1.05], [[11.2, 7.5], 0.46], [[11.2, 7.5], 0]],
      open: [[[16.2, 12.9], [11.2, 7.5], 1], [[8.8, 7.5], [11.2, 7.5], -1]],
      banks: [[[13.9, 7.5], [13.9, 4.6], 0.5]],
      floors: [[[18.9, 3.9], [18.9, 8.9], 'carpet'], [[11.2, 7.5], [13.7, 7.5], 'carpet'], [[14.9, 1.7], [16.6, 1.7], 'water'], [[5.2, 4.6], [3.6, 4.6], 'water']],
      obstacles: [[[12, 1.7], 0.1, 0.27]],
      pads: [[[8, 1.7], 'turbo', 'spring', 'rocket'], [[12, 12.9], 'spikes', 'turbo', 'spring'], [[7, 7.5], 'rocket', 'tape', 'turbo'], [[12.4, 4.6], 'bumper', 'fan', 'oil']]
    }) }
  ],
  makeshift: {
    border: BATHROOM_BORDER,
    decks: [
      { from: [18.9, 3.9], to: [18.9, 8.9], look: 'fabric', colour: 0x7fb7d9, under: 'solid', ledge: 0.3, panel: 8 },
      { from: [18.9, 8.9], to: [8.6, 7.5], look: 'gloss', colour: TUB, under: 'solid', ledge: 0.06, panel: 400, rail: 0xffffff, railHeight: 0.1 },
      { from: [8.6, 7.5], to: [11.2, 7.5], look: 'gloss', colour: TUB, under: 'solid', ledge: 0.06, panel: 400 },
      { from: [13.7, 7.5], to: [13.7, 4.6], look: 'gloss', colour: 0xf2f6f7, under: 'none', ledge: 0.03, thick: 0.05, panel: 400, rail: 0xd5dadd, railHeight: 0.16 }
    ],
    obstacles: [[{ shape: 'duck', x: 0, y: 0, w: 0.58, d: 0.5, h: 0.6, colour: 0xf4d03f, rot: 2.6 }]],
    covers: [
      {
        // A giant paper roll on its side: the road runs through its core.
        rect: ROLL,
        clearance: 0.96,
        props: [
          { shape: 'box', x: 9.2, y: 4.6, z: 1.3, w: 3.6, d: 1.3, h: 0.5, colour: 0xf8f6f0, look: 'fabric' },
          { shape: 'box', x: 9.2, y: 3.85, z: 0.98, w: 3.6, d: 0.8, h: 0.56, colour: 0xf1eee6, look: 'fabric' },
          { shape: 'box', x: 9.2, y: 5.35, z: 0.98, w: 3.6, d: 0.8, h: 0.56, colour: 0xf1eee6, look: 'fabric' },
          ...row(2, () => ({ shape: 'box', x: 7.38, y: 4.6, z: 1.2, w: 0.03, d: 1.5, h: 0.12, colour: 0xb58a5a }), 3.64, 0)
        ]
      }
    ],
    post: { shape: 'cylinder', w: 0.07, d: 0.07, h: 1.4, colour: 0xe06a8f, look: 'gloss' },
    pennants: [0x7fb7d9, 0xf4f1ea, 0xe58f65, 0x8a6fb0, 0x7fbf9a],
    mark: 0x3b6f86
  },
  props: [
    // Water and foam in the tub, its end wall, taps, floating ducks.
    { shape: 'box', x: 10.7, y: 10.3, z: 0.3, w: 11.8, d: 3.3, h: 0.42, colour: 0x8ec9de, look: 'water' },
    { shape: 'box', x: 14.1, y: 8.62, w: 5.6, d: 0.24, h: 1.05, colour: TUB, look: 'gloss' },
    { shape: 'box', x: 16.7, y: 10.2, w: 0.5, d: 3.5, h: 1.05, colour: TUB, look: 'gloss' },
    ...row(9, (i) => ({ shape: 'sphere', x: 5.6, y: 9.2 + ((i * 5) % 7) * 0.32, z: 0.5, w: 0.5 + (i % 3) * 0.16, d: 0.5, h: 0.5, colour: 0xffffff, look: 'gloss' }), 0.42, 0),
    { shape: 'duck', x: 11.2, y: 10.6, z: 0.62, w: 0.8, d: 0.64, h: 0.8, colour: 0xf4d03f, rot: 0.6 },
    { shape: 'duck', x: 13.4, y: 9.4, z: 0.62, w: 0.5, d: 0.4, h: 0.5, colour: 0xf4d03f, rot: 2.4 },
    { shape: 'cylinder', x: 16.7, y: 10.9, z: 1, w: 0.14, d: 0.14, h: 0.9, colour: 0xd5dadd, look: 'metal' },
    { shape: 'cylinder', axis: 'x', x: 16.3, y: 10.9, z: 1.8, w: 0.9, d: 0.13, h: 0.13, colour: 0xd5dadd, look: 'metal' },
    { shape: 'cylinder', x: 16.7, y: 10.2, z: 1, w: 0.22, d: 0.22, h: 0.24, colour: 0xd9534f, look: 'gloss' },
    { shape: 'cylinder', x: 16.7, y: 11.5, z: 1, w: 0.22, d: 0.22, h: 0.24, colour: 0x3f7fc0, look: 'gloss' },
    // Outside of the roll beside the road.
    { shape: 'box', x: 9.2, y: 3.42, z: 0, w: 3.6, d: 0.3, h: 1.1, colour: 0xf1eee6, look: 'fabric' },
    { shape: 'box', x: 9.2, y: 5.78, z: 0, w: 3.6, d: 0.3, h: 1.1, colour: 0xf1eee6, look: 'fabric' },
    // Tap over the basin, toilet, laundry basket, bottles, scales.
    { shape: 'cylinder', x: 13, y: 6.05, w: 0.2, d: 0.2, h: 1.3, colour: 0xd5dadd, look: 'metal' },
    { shape: 'cylinder', axis: 'x', x: 13.5, y: 6.05, z: 1.2, w: 1.1, d: 0.16, h: 0.16, colour: 0xd5dadd, look: 'metal' },
    ...group(BATHROOM_OLD.props, [6.35, 0.2, 6.95, 0.7], [1.5, 10.2], 2.1),
    { shape: 'cylinder', x: 1.2, y: 13.6, w: 1.1, d: 1.1, h: 1.3, colour: 0xc9a878, look: 'straw' },
    { shape: 'cylinder', x: 1.2, y: 13.6, z: 1.3, w: 1.18, d: 1.18, h: 0.1, colour: 0xb5946a, look: 'straw' },
    { shape: 'box', x: 1.5, y: 7.2, w: 1.1, d: 1.1, h: 0.14, colour: 0xf1f3f4, look: 'gloss' },
    { shape: 'box', x: 1.5, y: 7.55, z: 0.14, w: 0.5, d: 0.2, h: 0.02, colour: 0x24272b, look: 'glass' },
    { shape: 'bottle', x: 6.4, y: 6, w: 0.34, d: 0.26, h: 0.8, colour: 0x5aa469 },
    { shape: 'bottle', x: 6, y: 6.05, w: 0.3, d: 0.24, h: 0.66, colour: 0xd9534f },
    { shape: 'towel', x: 14.2, y: 3.15, w: 0.9, d: 0.5, h: 0.42, colour: 0xffffff },
    // Mirror, windows, door.
    { shape: 'box', x: 10, y: 14.96, z: 2, w: 3, d: 0.04, h: 1.6, colour: 0xbfd4dc, look: 'glass' },
    { shape: 'window', x: 16, y: 14.96, z: 2, w: 2, d: 0.08, h: 1.6, colour: 0xeef8fd, look: 'gloss' },
    { shape: 'window', x: 0.04, y: 8.6, z: 2, w: 0.08, d: 2, h: 1.6, colour: 0xeef8fd, look: 'gloss' },
    { shape: 'box', x: 20.77, y: 10, w: 0.06, d: 1.9, h: 3.6, colour: 0xf4f1ea, look: 'wood' },
    { shape: 'sphere', x: 20.7, y: 9.3, z: 1.6, w: 0.13, d: 0.13, h: 0.13, colour: 0xd8b24a, look: 'gloss' }
  ]
};
