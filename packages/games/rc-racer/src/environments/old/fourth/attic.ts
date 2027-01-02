import { layTrack } from '../../../plan';
import { ATTIC_THIRD } from '../third/attic';
import { beam, group, legs, row } from '../../things';
import type { BorderItem, Environment, Prop } from '../../types';

/**
 * Attic: narrow and high. A snail of boards winds up round the chimney, twice round and always inwards; from its middle a beam
 * without anything at its sides leads out over it, where the pendulum of an old clock swings across, and a long board leads down again.
 * Who dares turns off the beam onto a plank that ends in mid-air (see docs/design/rc-racer.md §34).
 * The layout of R22, kept for races saved there; never offered for new races.
 */
const CHIMNEY = [16.4, 14] as const;
const TOP = 2.2;
const WOOD = 0xa8794a;
const JUNK: readonly BorderItem[] = [
  { shape: 'case', w: 0.62, d: 0.24, h: 0.42, colours: [0x8a4a32, 0x4f6a52, 0x3f5672, 0xa8763e], often: 4 },
  { shape: 'carton', w: 0.55, d: 0.4, h: 0.36, colours: [0xc49a62, 0xb58750, 0xcaa36d], often: 3 },
  { shape: 'cylinder', axis: 'x', w: 0.8, d: 0.22, h: 0.22, colours: [0x9c3f3f, 0x3f5f8c], look: 'carpet', often: 2 }
];

export const ATTIC_FOURTH: Environment = {
  ...ATTIC_THIRD,
  id: 'attic-fourth',
  area: { w: 24.6, d: 21.4, h: 6.4 },
  tracks: [
    { legacy: true, ...layTrack({
      id: 'attic-4',
      width: 2.2,
      gates: 30,
      pace: 0.88,
      base: 'floor',
      layered: true,
      start: [11.4, 3],
      corners: [
        [21.8, 3, 2.2],
        [21.8, 18.9, 3.4],
        [11.5, 18.9, 3.2],
        [11.5, 10.8, 2.2],
        [19.2, 10.8, 1.7],
        [19.2, 16.4, 1.7],
        [3, 16.4, 1.7],
        [3, 3, 2]
      ],
      widths: [[[11.4, 3], 2.6], [[19, 3], 2.6], [[21.8, 7], 1.9], [[19.2, 13.6], 1.8], [[13.6, 16.4], 1.55], [[5, 16.4], 1.55], [[3, 12], 1.7], [[3, 6], 2.2]],
      heights: [[[21.8, 5.6], 0], [[16.4, 18.9], 0.86], [[11.5, 14], 1.24], [[15.4, 10.8], 1.6], [[16.4, 16.4], TOP], [[3, 14.4], TOP], [[3, 5.2], 0]],
      open: [[[14.2, 16.4], [5, 16.4], 0]],
      floors: [[[13, 3], [18.6, 3], 'dust']],
      // The pendulum swings across the beam.
      movers: [{ path: [[8.4, 14.9], [8.4, 17.9]], period: 210, parts: [{ back: 0, radius: 0.3 }], z: TOP + 0.08, swing: 0.4 }],
      pads: [[[17.4, 3], 'turbo', 'rocket', 'oil'], [[21.8, 12.6], 'spikes', 'turbo', 'rocket'], [[17.2, 10.8], 'tape', 'spring', 'turbo'], [[6.2, 3], 'fan', 'oil', 'bumper']],
      ways: [
        {
          // Off the beam, along a plank, and down over its end.
          instead: [6, 7],
          corners: [[6.2, 16.4, 1.3], [6.2, 3, 2]],
          widths: [[[6.2, 14], 1.05], [[6.2, 11.2], 1.05], [[6.2, 8], 1.9], [[6.6, 3.2], 2.2]],
          heights: [[[6.2, 11.4], TOP], [[6.2, 11.4], 0]],
          open: [[[7.4, 16.4], [6.2, 11], 0]]
        }
      ]
    }) }
  ],
  makeshift: {
    border: JUNK,
    post: { shape: 'box', w: 0.1, d: 0.1, h: 1.7, colour: 0x7a5636, look: 'wood' },
    pennants: [0xc9a227, 0xf1e6cf, 0x9c3f3f],
    mark: 0xf1e6cf,
    decks: [
      { from: [21.8, 5.6], to: [15.4, 16.4], look: 'boards', colour: WOOD, under: 'posts', post: 0x7a5636, ledge: 0.1, thick: 0.07, panel: 9, rail: 0x8a5a34, railLook: 'wood', railHeight: 0.18 },
      { from: [15.4, 16.4], to: [3, 14.6], look: 'wood', colour: 0x8a5f38, under: 'none', ledge: 0.03, thick: 0.3, panel: 60, bare: true, glass: true },
      { from: [3, 14.6], to: [3, 5.2], look: 'boards', colour: 0xb58750, under: 'posts', post: 0x7a5636, ledge: 0.05, thick: 0.08, panel: 30, rail: 0x8a5a34, railLook: 'wood', railHeight: 0.14 }
    ],
    ways: [{ border: [], decks: [{ from: [8, 16.4], to: [6.2, 11.8], look: 'boards', colour: 0xc79a63, under: 'none', ledge: 0.02, thick: 0.08, panel: 40, bare: true }] }],
    movers: [
      {
        still: true,
        hang: { from: [8.4, 16.4, 5.9], at: 0.3, size: 0.035, colour: 0xc9a227 },
        parts: [[{ shape: 'cylinder', axis: 'x', x: 0, y: 0, w: 0.14, d: 0.7, h: 0.7, colour: 0xd8b24a, look: 'metal' }]]
      }
    ]
  },
  props: [
    // The chimney the snail winds round.
    { shape: 'box', x: CHIMNEY[0] - 1, y: CHIMNEY[1] - 0.3, w: 1.6, d: 1.6, h: 6.4, colour: 0xa8543c, look: 'brick' },
    { shape: 'box', x: CHIMNEY[0] - 1, y: CHIMNEY[1] - 0.3, w: 1.8, d: 1.8, h: 0.3, colour: 0x8f4632, look: 'brick' },
    // Posts and struts that carry the beam and the roof.
    ...[4.9, 10.2].flatMap((x): Prop[] => [
      { shape: 'box', x, y: 17.35, w: 0.28, d: 0.28, h: 6, colour: 0x7a5636, look: 'wood' },
      { shape: 'box', x, y: 16.6, z: TOP - 0.62, w: 0.26, d: 1.7, h: 0.26, colour: 0x7a5636, look: 'wood' }
    ]),
    ...row(4, () => ({ shape: 'box', x: 2, y: 10.7, z: 6.1, w: 0.3, d: 21.4, h: 0.3, colour: 0x7a5636, look: 'wood' }), 6.8, 0),
    // The clock whose pendulum it is.
    { shape: 'box', x: 8.4, y: 20.7, z: 0, w: 2, d: 1, h: 5.4, colour: 0x6b3f24, look: 'wood' },
    { shape: 'cone', x: 8.4, y: 20.7, z: 5.4, w: 2.4, d: 1.4, h: 0.7, colour: 0x5a3218, look: 'wood' },
    { shape: 'cylinder', axis: 'y', x: 8.4, y: 20.16, z: 3.7, w: 1.5, d: 0.1, h: 1.5, colour: 0xf4efdf },
    { shape: 'box', x: 8.4, y: 20.09, z: 4.42, w: 0.08, d: 0.03, h: 0.56, colour: 0x24262b },
    { shape: 'box', x: 8.6, y: 20.09, z: 4.42, w: 0.44, d: 0.03, h: 0.08, colour: 0x24262b },
    beam([8.4, 20.2, 5.9], [8.4, 16.3, 5.9], 0.16, 0.16, { colour: 0x6b3f24, look: 'wood' }),
    // Mattress and boxes where the plank ends, a sea chest, a rocking horse's place, trunks, lamp, pictures.
    { shape: 'towel', x: 7.9, y: 9, w: 1.3, d: 2.4, h: 0.5, colour: 0xffffff },
    ...group(ATTIC_THIRD.props, [0, 0, 17, 5.2], [14, 6.8], 1.1).filter((p) => p.shape !== 'window' && Math.abs(p.x - 14) < 4.6 && p.y > 5 && p.y < 8.6),
    { shape: 'box', x: 10, y: 8.6, w: 1.9, d: 1.1, h: 0.8, colour: 0x7a4a2a, look: 'wood' },
    { shape: 'cylinder', axis: 'x', x: 10, y: 8.6, z: 0.3, w: 1.9, d: 1.1, h: 1.1, colour: 0x8a5a34, look: 'wood' },
    { shape: 'box', x: 10, y: 8.02, z: 0.66, w: 0.3, d: 0.05, h: 0.3, colour: 0xd8b24a, look: 'metal' },
    ...row(3, (i) => ({ shape: 'case', x: 0.7, y: 18.6, z: i * 0.62, w: 1.2, d: 0.4, h: 0.62, colour: [0x8a4a32, 0x3f5672, 0x4f6a52][i] as number, rot: 1.5 + i * 0.1 }), 0, 0),
    ...legs([22.9, 19.4, 24.2, 20.8], 1.4, 0.12, { colour: 0x6b3f24, look: 'wood' }),
    { shape: 'box', x: 23.55, y: 20.1, z: 1.4, w: 1.5, d: 1.6, h: 0.1, colour: 0x8a5a34, look: 'wood' },
    { shape: 'cylinder', x: 23.55, y: 20.1, z: 1.5, w: 0.5, d: 0.5, h: 0.5, colour: 0xc9a227, look: 'gloss' },
    { shape: 'cone', x: 23.55, y: 20.1, z: 2, w: 1.1, d: 1.1, h: 0.7, colour: 0xd98a4b, look: 'fabric' },
    { shape: 'window', x: 24.56, y: 11, z: 2.4, w: 0.08, d: 3, h: 2, colour: 0xf4e6c0, look: 'wood' },
    { shape: 'window', x: 14.6, y: 21.36, z: 3, w: 3, d: 0.08, h: 2, colour: 0xf4e6c0, look: 'wood' },
    { shape: 'window', x: 0.04, y: 8, z: 2.4, w: 0.08, d: 3, h: 2, colour: 0xf4e6c0, look: 'wood' }
  ]
};
