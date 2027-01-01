import { layTrack } from '../../../plan';
import { BATHROOM_THIRD } from '../third/bathroom';
import { beam, row } from '../../things';
import type { BorderItem, Environment, Prop } from '../../types';

/**
 * Bathroom, the only place with running water: through the open shower whose jets wander over the tiles, up the towels and down into
 * the bathtub, which is one long gutter with a current, past the ducks and round the whirl at its drain, over the end of the tub onto
 * the bath mat, round the toilet and the wash basin on wet, slippery tiles where the overflow comes towards the cars. Who dares stays
 * up on the narrow rim of the tub (see docs/design/rc-racer.md §34).
 * The layout of R22, kept for races saved there; never offered for new races.
 */
const WHITE = 0xf7f7f5;
const STEEL = 0xd5dadd;
/** The bathtub from outside [x0, y0, x1, y1], and the height of its rim. */
const TUB = [6.4, 12, 24.9, 18.9] as const;
const RIM = 1.3;
/** Where the front rim begins to slope down to the foot end. */
const SLOPE = 10.4;

const THINGS: readonly BorderItem[] = [
  { shape: 'bottle', w: 0.24, d: 0.2, h: 0.52, colours: [0x5aa469, 0xd9534f, 0x7b5ea7, 0x3f7fc0], often: 3 },
  { shape: 'towel', w: 0.62, d: 0.34, h: 0.26, colours: [0xffffff], often: 4 },
  { shape: 'roll', w: 0.34, d: 0.34, h: 0.3, colours: [0xf8f6f0], often: 3 },
  { shape: 'duck', w: 0.36, d: 0.3, h: 0.36, colours: [0xf4d03f], often: 1 },
  { shape: 'box', w: 0.44, d: 0.26, h: 0.16, colours: [0xf3d9e0, 0xd8ecd8, 0xf2cf45], look: 'gloss', often: 2 }
];
const duck = (w: number): Prop => ({ shape: 'duck', x: 0, y: 0, w, d: w * 0.8, h: w, colour: 0xf4d03f });
/** A jet of the shower: falling streaks and the splash on the ground. */
const JET: readonly Prop[] = [
  ...row(7, (i): Prop => ({ shape: 'cylinder', x: Math.cos(i * 0.9) * (0.2 + (i % 3) * 0.16), y: Math.sin(i * 0.9) * (0.2 + (i % 3) * 0.16), z: 0.05 + (i % 2) * 0.7, w: 0.025, d: 0.025, h: 3.2, colour: 0xd9eef8, look: 'glass' }), 0, 0),
  { shape: 'cylinder', x: 0, y: 0, w: 1.5, d: 1.5, h: 0.014, colour: 0xbfe2f0, look: 'water' }
];

export const BATHROOM_FOURTH: Environment = {
  ...BATHROOM_THIRD,
  id: 'bathroom-fourth',
  area: { w: 30, d: 19.4, h: 5.4 },
  colours: { ...BATHROOM_THIRD.colours, ground: 0xc9dde2, wall: 0xcfe3e8, surfaces: { ...BATHROOM_THIRD.colours.surfaces, water: 0x5fb4d6 } },
  looks: { ...BATHROOM_THIRD.looks, wall: 'tiles' },
  tracks: [
    { legacy: true, ...layTrack({
      id: 'bathroom-4',
      width: 3,
      gates: 22,
      pace: 0.95,
      base: 'tiles',
      layered: true,
      start: [19.2, 2.6],
      corners: [
        [27.2, 2.6, 2.4],
        [27.2, 15.5, 2.5],
        [3, 15.5, 2.3],
        [3, 2.6, 2.3],
        [9.4, 2.6, 2.45],
        [9.4, 8.6, 2.45],
        [15.2, 8.6, 2.45],
        [15.2, 2.6, 2.45]
      ],
      widths: [[[19.2, 2.6], 3.2], [[24, 2.6], 3.4], [[27.2, 6], 3.6], [[27.2, 10.4], 2.8], [[23.4, 15.5], 3.6], [[20, 15.5], 4.8], [[9.4, 15.5], 4.8], [[7, 15.5], 3.4], [[3, 13], 2.8], [[3, 8], 3], [[6, 2.6], 2.8], [[9.4, 5.6], 2.6], [[12.2, 8.6], 2.8], [[15.2, 5.6], 2.6]],
      heights: [[[27.2, 7.4], 0], [[27.2, 11.6], RIM], [[23.6, 15.5], RIM], [[20.4, 15.5], 0.2], [[11, 15.5], 0.2], [[7.4, 15.5], 0.66], [[6.4, 15.5], 0.66], [[6.4, 15.5], 0]],
      bowls: [[[22.6, 15.5], [8.2, 15.5], 0.44]],
      open: [[[27.2, 11.4], [24.6, 15.5], 1], [[6.8, 15.5], [6, 15.5], 0]],
      flows: [[[21.4, 15.5], [10, 15.5], 1.5], [[10.2, 8.4], [14.2, 8.4], -0.9]],
      whirls: [{ x: 11, y: 15.5, r: 1.4, spin: 1.1, pull: 0.5 }],
      floors: [[[27.2, 4.4], [27.2, 7.2], 'water'], [[27.2, 7.4], [27.2, 11.4], 'carpet'], [[5.8, 15.5], [3, 11.6], 'carpet'], [[10.2, 8.4], [14, 8.4], 'water']],
      movers: [
        // Ducks drift to and fro along both sides of the tub; two jets wander through the shower.
        { path: [[11.6, 14.2], [17.4, 14.45]], period: 900, parts: [{ back: 0, radius: 0.36 }], z: 0.4 },
        { path: [[17.6, 16.8], [11.8, 16.6]], period: 780, parts: [{ back: 0, radius: 0.28 }], z: 0.4 },
        { path: [[25.9, 5], [28.5, 6.4]], period: 300, parts: [{ back: 0, radius: 0.75 }], soft: 'water' },
        { path: [[28.4, 4.9], [26, 6.8]], period: 420, phase: 90, parts: [{ back: 0, radius: 0.75 }], soft: 'water' }
      ],
      pads: [[[23, 2.6], 'turbo', 'rocket', 'oil'], [[27.2, 13], 'spikes', 'turbo', 'rocket'], [[3, 9.4], 'tape', 'spring', 'turbo'], [[9.4, 4.6], 'fan', 'oil', 'bumper']],
      ways: [
        {
          // Along the front rim of the tub, as wide as two cars.
          instead: [1, 2],
          corners: [[27.2, 12.45, 1.3], [3, 12.45, 1.9]],
          widths: [[[25.4, 12.45], 1.6], [[24.2, 12.45], 0.84], [[6.8, 12.45], 0.88], [[5, 12.45], 1.8], [[4.6, 12.2], 2.4]],
          heights: [[[10.4, 12.45], RIM], [[6.4, 12.45], 0.5], [[6.4, 12.45], 0]],
          open: [[[25.2, 12.45], [6, 12.45], 0]]
        }
      ]
    }) }
  ],
  makeshift: {
    border: THINGS,
    decks: [
      { from: [27.2, 7.4], to: [27.2, 11.6], look: 'fabric', colour: 0x7fb7d9, under: 'solid', ledge: 0.24, panel: 9 },
      { from: [27.2, 11.6], to: [23.2, 15.5], look: 'gloss', colour: WHITE, under: 'solid', ledge: 0.1, panel: 400, rail: 0xffffff, railHeight: 0.12 },
      { from: [23.2, 15.5], to: [6.4, 15.5], look: 'gloss', colour: WHITE, under: 'none', ledge: 0.06, panel: 400, bare: true }
    ],
    ways: [{ border: [], decks: [{ from: [27.2, 11.6], to: [6.4, 12.45], look: 'gloss', colour: WHITE, under: 'none', ledge: 0.02, panel: 400 }] }],
    movers: [{ parts: [[duck(0.76)]] }, { parts: [[duck(0.58)]] }, { still: true, parts: [JET] }, { still: true, parts: [JET] }],
    post: { shape: 'cylinder', w: 0.09, d: 0.09, h: 1.7, colour: 0xe06a8f, look: 'gloss' },
    pennants: [0x7fb7d9, 0xf4f1ea, 0xe58f65, 0x8a6fb0, 0x7fbf9a],
    mark: 0x3b6f86
  },
  props: [
    // The tub: front and back, both ends, its rounded rim, taps, and the drain.
    { shape: 'box', x: (SLOPE + TUB[2]) / 2, y: 12.2, w: TUB[2] - SLOPE, d: 0.34, h: RIM - 0.03, colour: WHITE, look: 'gloss' },
    beam([TUB[0], 12.2, 0.2], [SLOPE, 12.2, 1], 0.34, 0.5, { colour: WHITE, look: 'gloss' }),
    { shape: 'box', x: (TUB[0] + SLOPE) / 2, y: 12.2, w: SLOPE - TUB[0], d: 0.34, h: 0.44, colour: WHITE, look: 'gloss' },
    { shape: 'box', x: (TUB[0] + SLOPE) / 2, y: 13.08, w: SLOPE - TUB[0], d: 0.12, h: 0.9, colour: WHITE, look: 'gloss' },
    { shape: 'box', x: (TUB[0] + TUB[2]) / 2, y: 18.5, w: TUB[2] - TUB[0], d: 0.8, h: RIM, colour: WHITE, look: 'gloss' },
    { shape: 'box', x: 6.62, y: 15.8, w: 0.36, d: 5.4, h: 0.62, colour: WHITE, look: 'gloss' },
    { shape: 'cylinder', axis: 'x', x: (SLOPE + TUB[2]) / 2, y: 12.06, z: RIM - 0.17, w: TUB[2] - SLOPE, d: 0.18, h: 0.18, colour: 0xffffff, look: 'gloss' },
    { shape: 'cylinder', x: 11, y: 15.5, z: 0.19, w: 0.7, d: 0.7, h: 0.025, colour: 0x6b7178, look: 'metal' },
    { shape: 'cylinder', x: 17, y: 18.4, z: RIM, w: 0.3, d: 0.3, h: 1.3, colour: STEEL, look: 'metal' },
    { shape: 'cylinder', axis: 'y', x: 17, y: 17.7, z: RIM + 1.1, w: 0.26, d: 1.7, h: 0.26, colour: STEEL, look: 'metal' },
    { shape: 'cylinder', x: 17, y: 16.95, z: 0.6, w: 0.2, d: 0.2, h: 1.8, colour: 0xbfe2f0, look: 'glass' },
    { shape: 'cylinder', x: 16, y: 18.4, z: RIM, w: 0.5, d: 0.5, h: 0.4, colour: 0xd9534f, look: 'gloss' },
    { shape: 'cylinder', x: 18, y: 18.4, z: RIM, w: 0.5, d: 0.5, h: 0.4, colour: 0x3f7fc0, look: 'gloss' },
    ...row(4, (i) => ({ shape: 'bottle', x: 20, y: 18.5, z: RIM, w: 0.5, d: 0.4, h: 1.1 + (i % 2) * 0.2, colour: [0x5aa469, 0xf0a03c, 0x7b5ea7, 0x3aa6a0][i] as number }), 0.75, 0),
    ...row(9, (i) => ({ shape: 'sphere', x: 8.6, y: 18.45 + (i % 2) * 0.1, z: RIM - 0.1 + (i % 3) * 0.06, w: 0.6 + (i % 3) * 0.14, d: 0.6 + (i % 3) * 0.14, h: 0.6 + (i % 3) * 0.14, colour: 0xffffff, look: 'gloss' }), 0.62, 0),
    // The shower: tray, glass, pole, head.
    { shape: 'box', x: 27.2, y: 5.9, z: -0.004, w: 4.6, d: 4, h: 0.006, colour: 0xbfd0d6, look: 'tiles' },
    { shape: 'box', x: 25.1, y: 6.7, w: 0.08, d: 2.6, h: 4.2, colour: 0xd3e8ee, look: 'glass' },
    ...row(2, () => ({ shape: 'box', x: 25.1, y: 5.4, w: 0.14, d: 0.14, h: 4.3, colour: STEEL, look: 'metal' }), 0, 2.6),
    { shape: 'cylinder', x: 29.75, y: 5.8, w: 0.14, d: 0.14, h: 4.9, colour: STEEL, look: 'metal' },
    { shape: 'cylinder', axis: 'x', x: 28.5, y: 5.8, z: 4.6, w: 2.6, d: 0.14, h: 0.14, colour: STEEL, look: 'metal' },
    { shape: 'cylinder', x: 27.2, y: 5.8, z: 4.34, w: 1.8, d: 1.8, h: 0.14, colour: STEEL, look: 'metal' },
    // Toilet with brush and paper, wash basin under its mirror, shelf, scales, laundry.
    { shape: 'toilet', x: 6.2, y: 7.4, w: 3.1, d: 2, h: 2.9, colour: WHITE, rot: 0 },
    { shape: 'cylinder', x: 5.2, y: 5.4, w: 0.6, d: 0.6, h: 0.9, colour: 0x8fc1c9, look: 'gloss' },
    { shape: 'cylinder', x: 5.2, y: 5.4, z: 0.8, w: 0.1, d: 0.1, h: 1.2, colour: 0xf4f1ea, look: 'gloss' },
    ...row(3, (i) => ({ shape: 'roll', x: 7.2 + (i === 1 ? 0.35 : i === 2 ? -0.35 : 0), y: 5.4, z: i === 1 || i === 2 ? 0 : 0.5, w: 0.66, d: 0.66, h: 0.5, colour: 0xf8f6f0 }), 0, 0),
    { shape: 'basin', x: 12.3, y: 4.6, w: 2.5, d: 3, h: 2.8, colour: WHITE, rot: Math.PI / 2 },
    { shape: 'box', x: 12.3, y: 0.04, z: 2.6, w: 3.4, d: 0.05, h: 2.2, colour: 0xbfd4dc, look: 'glass' },
    { shape: 'box', x: 20.8, y: 8, w: 1.9, d: 1.7, h: 0.2, colour: 0xf1f3f4, look: 'gloss' },
    { shape: 'box', x: 20.8, y: 8.5, z: 0.2, w: 0.9, d: 0.36, h: 0.02, colour: 0x24272b, look: 'glass' },
    { shape: 'cylinder', x: 22.6, y: 10, w: 2, d: 2, h: 2.2, colour: 0xc9a878, look: 'straw' },
    { shape: 'cylinder', x: 22.6, y: 10, z: 2.2, w: 2.1, d: 2.1, h: 0.16, colour: 0xb5946a, look: 'straw' },
    { shape: 'towel', x: 18.6, y: 10.2, w: 1.6, d: 1, h: 0.7, colour: 0xffffff, rot: 0.3 },
    { shape: 'duck', x: 18.2, y: 6.2, w: 1.1, d: 0.9, h: 1.1, colour: 0xf4d03f, rot: 2.4 },
    // Radiator with towels, windows, door.
    ...row(9, () => ({ shape: 'box', x: 0.14, y: 6, z: 0.5, w: 0.2, d: 0.26, h: 2.3, colour: 0xffffff, look: 'gloss' }), 0, 0.4),
    { shape: 'box', x: 0.3, y: 7, z: 1.4, w: 0.12, d: 1.4, h: 1.5, colour: 0xe58f65, look: 'fabric' },
    { shape: 'window', x: 21, y: 19.36, z: 2.8, w: 3.4, d: 0.08, h: 1.9, colour: 0xeef8fd, look: 'gloss' },
    { shape: 'window', x: 10.5, y: 19.36, z: 2.8, w: 3.4, d: 0.08, h: 1.9, colour: 0xeef8fd, look: 'gloss' },
    { shape: 'box', x: 20.6, y: 0.04, w: 2.4, d: 0.06, h: 4.6, colour: 0xf4f1ea, look: 'wood' },
    { shape: 'sphere', x: 19.7, y: 0.14, z: 2, w: 0.18, d: 0.18, h: 0.18, colour: 0xd8b24a, look: 'gloss' }
  ]
};
