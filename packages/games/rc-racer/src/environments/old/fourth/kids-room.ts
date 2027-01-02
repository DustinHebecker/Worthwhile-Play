import { layTrack } from '../../../plan';
import type { Vec2 } from '../../../track';
import { along, group, legs, row, tower } from '../../things';
import { KIDS_ROOM_THIRD } from '../third/kids-room';
import type { BorderItem, Environment, Prop } from '../../types';

/**
 * Kids' room: a wide figure of eight on the play carpet with a crossroads in the middle, twice crossed by the toy railway whose
 * trains really run, and over the bed, whose mattress throws every car up. No banked bend, no water. Who dares drives under the bed
 * instead of over it: shorter, but narrow, dark and full of forgotten boxes (see docs/design/rc-racer.md §34).
 * The layout of R22, kept for races saved there; never offered for new races.
 */
/** Where the bed's legs stand: clear of the way under it. */
const LEGS = [10.4, 15.35, 20.7, 19.5] as const;
/** The railway: a round of rails through the two loops of the eight, a train every fifteen seconds or so at each crossing. */
const RAILS: readonly Vec2[] = along([[5.4, 4.75, 1.2], [19.9, 4.75, 1.2], [19.9, 13.85, 1.2], [5.4, 13.85, 1.2]]);
const TRAIN = [
  { back: 0, radius: 0.24 },
  { back: 0.62, radius: 0.23 },
  { back: 1.2, radius: 0.23 },
  { back: 1.78, radius: 0.23 }
];
const BLOCKS: readonly BorderItem[] = [
  { shape: 'brick', w: 0.4, d: 0.2, h: 0.16, colours: [0xd23c3c, 0xe8b020, 0x2f7fd1, 0x2f9e5a], often: 6 },
  { shape: 'brick', w: 0.4, d: 0.2, h: 0.32, colours: [0xe8b020, 0x2f7fd1, 0xd23c3c], often: 2 }
];
const wheels = (r: number): Prop[] => [-0.14, 0.14].flatMap((x) => [-0.1, 0.1].map((y): Prop => ({ shape: 'wheel', x, y, z: 0.02, w: r, d: 0.05, h: r, colour: 0x2b2e33 })));
const wagon = (colour: number, load: readonly Prop[]): Prop[] => [
  ...wheels(0.12),
  { shape: 'box', x: 0, y: 0, z: 0.1, w: 0.46, d: 0.26, h: 0.06, colour: 0x8a5a34, look: 'wood' },
  { shape: 'box', x: 0, y: 0.12, z: 0.16, w: 0.46, d: 0.03, h: 0.12, colour, look: 'wood' },
  { shape: 'box', x: 0, y: -0.12, z: 0.16, w: 0.46, d: 0.03, h: 0.12, colour, look: 'wood' },
  { shape: 'box', x: 0.215, y: 0, z: 0.16, w: 0.03, d: 0.22, h: 0.12, colour, look: 'wood' },
  { shape: 'box', x: -0.215, y: 0, z: 0.16, w: 0.03, d: 0.22, h: 0.12, colour, look: 'wood' },
  ...load
];
const LOCO: readonly Prop[] = [
  ...wheels(0.16),
  { shape: 'box', x: 0, y: 0, z: 0.1, w: 0.52, d: 0.24, h: 0.07, colour: 0x2f9e5a, look: 'wood' },
  { shape: 'cylinder', axis: 'x', x: 0.09, y: 0, z: 0.17, w: 0.32, d: 0.2, h: 0.2, colour: 0xd23c3c, look: 'wood' },
  { shape: 'cylinder', x: 0.18, y: 0, z: 0.35, w: 0.07, d: 0.07, h: 0.13, colour: 0x2b2e33, look: 'gloss' },
  { shape: 'sphere', x: 0.05, y: 0, z: 0.34, w: 0.08, d: 0.08, h: 0.08, colour: 0xe8b020, look: 'gloss' },
  { shape: 'box', x: -0.16, y: 0, z: 0.17, w: 0.18, d: 0.24, h: 0.24, colour: 0x2f7fd1, look: 'wood' },
  { shape: 'box', x: -0.16, y: 0, z: 0.41, w: 0.24, d: 0.3, h: 0.03, colour: 0xe8b020, look: 'wood' }
];
const TRAIN_LOOK = {
  parts: [
    LOCO,
    wagon(0xe8b020, [{ shape: 'sphere', x: -0.08, y: 0, z: 0.2, w: 0.17, d: 0.17, h: 0.17, colour: 0xd23c3c, look: 'gloss' }, { shape: 'sphere', x: 0.1, y: 0, z: 0.2, w: 0.17, d: 0.17, h: 0.17, colour: 0x5aa0d8, look: 'gloss' }]),
    wagon(0x2f7fd1, [{ shape: 'brick', x: 0, y: 0, z: 0.17, w: 0.36, d: 0.18, h: 0.16, colour: 0x2f9e5a }]),
    wagon(0xd23c3c, [{ shape: 'teddy', x: 0, y: 0, z: 0.17, w: 0.24, d: 0.24, h: 0.32, colour: 0xd9c3a0 }])
  ]
} as const;
/** Sleepers and the two rails, piece by piece along the line. */
const railway = (): Prop[] =>
  RAILS.flatMap((p, i): Prop[] => {
    const q = RAILS[(i + 1) % RAILS.length] as Vec2;
    const [x, y, rot] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, Math.atan2(q[1] - p[1], q[0] - p[0])];
    const w = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const side = (o: number): Prop => ({ shape: 'box', x: x - Math.sin(rot) * o, y: y + Math.cos(rot) * o, z: 0.004, w: w + 0.02, d: 0.04, h: 0.026, colour: 0xd9a566, look: 'wood', rot });
    return [side(0.1), side(-0.1), { shape: 'box', x, y, w: 0.09, d: 0.32, h: 0.012, colour: 0xb07f45, look: 'wood', rot }];
  });

export const KIDS_ROOM_FOURTH: Environment = {
  ...KIDS_ROOM_THIRD,
  id: 'kids-room-fourth',
  area: { w: 28.4, d: 20.1, h: 5.2 },
  colours: { ...KIDS_ROOM_THIRD.colours, surfaces: { carpet: 0x5b8fb5, floor: 0x6f7682, dust: 0x9a8f80 } },
  looks: { ...KIDS_ROOM_THIRD.looks, surfaces: { floor: 'carpet' } },
  tracks: [
    { legacy: true, ...layTrack({
      id: 'kids-room-4',
      width: 3.2,
      gates: 24,
      pace: 0.9,
      base: 'floor',
      layered: true,
      crossing: true,
      start: [9, 2.4],
      // Against the clock along the front, through the crossroads, over the bed and through the crossroads again.
      corners: [
        [24.6, 2.4, 2],
        [24.6, 6.9, 2],
        [17.4, 6.9, 1.9],
        [9.4, 11.7, 1.9],
        [2.7, 11.7, 2],
        [2.7, 17.4, 2.2],
        [25.7, 17.4, 2.8],
        [25.7, 11.7, 2.4],
        [17.4, 11.7, 1.9],
        [9.4, 6.9, 1.9],
        [2.7, 6.9, 2],
        [2.7, 2.4, 2]
      ],
      widths: [[[9, 2.4], 3.4], [[20, 2.4], 3.4], [[24.6, 5], 2.6], [[12, 10.14], 2.4], [[2.7, 14.2], 2.5], [[4.6, 17.4], 2.6], [[8.4, 17.4], 3], [[22.2, 17.4], 3], [[25.7, 13.6], 3], [[12, 8.46], 2.4], [[4, 6.9], 2.6]],
      // A pile of books up to the bed; at its end the mattress simply stops.
      heights: [[[4.6, 17.4], 0], [[8.4, 17.4], 0.95], [[22.2, 17.4], 0.95], [[22.2, 17.4], 0]],
      kicks: [[[11.2, 17.4], 1.7], [[15, 17.4], 2], [[18.8, 17.4], 1.7]],
      open: [[[9, 17.4], [22.5, 17.4], -1], [[4.4, 2.4], [22.6, 2.4], 1], [[22.9, 6.9], [17.6, 6.9], 0], [[9, 11.7], [4.4, 11.7], -1], [[22.9, 11.7], [17.6, 11.7], 0], [[9, 6.9], [4.4, 6.9], 0]],
      floors: [[[9, 2.4], [2.7, 13.8], 'floor'], [[25.7, 13.8], [8.8, 2.4], 'floor']],
      obstacles: [[[17.6, 2.4], 0.35, 0.42]],
      movers: [
        { path: RAILS, loop: true, period: 2160, parts: TRAIN, z: 0.02 },
        { path: RAILS, loop: true, period: 2160, phase: 1080, parts: TRAIN, z: 0.02 }
      ],
      pads: [[[13, 2.4], 'turbo', 'rocket', 'oil'], [[5.6, 11.7], 'spikes', 'turbo', 'rocket'], [[25.7, 14.2], 'tape', 'spring', 'turbo'], [[5.8, 6.9], 'fan', 'oil', 'bumper']],
      ways: [
        {
          // Under the bed: in at its foot, out at its head.
          instead: [5, 7],
          corners: [[2.7, 15, 1.3], [8, 15, 1.4], [10, 16.8, 1.4], [22.6, 16.8, 1.2], [22.6, 11.7, 1.5]],
          widths: [[[5.4, 15], 1.3], [[20.6, 16.8], 1.2], [[22.6, 14.4], 1.4]],
          obstacles: [[[13, 16.8], 0.46, 0.18], [[15.8, 16.8], -0.46, 0.18], [[18.6, 16.8], 0.46, 0.18]],
          floors: [[[12, 16.8], [14.6, 16.8], 'dust']]
        }
      ]
    }) }
  ],
  makeshift: {
    border: BLOCKS,
    post: { shape: 'pencil', w: 0.11, d: 0.11, h: 1.7, colour: 0xe8b020 },
    pennants: [0xd23c3c, 0xf4f1ea, 0x2f7fd1, 0xe8b020, 0x2f9e5a],
    mark: 0xf6f2e6,
    line: 0xf6f2e6,
    movers: [TRAIN_LOOK, TRAIN_LOOK],
    decks: [
      { from: [4.6, 17.4], to: [8.4, 17.4], look: 'plain', colour: 0, under: 'books', ledge: 0.2 },
      { from: [8.4, 17.4], to: [22.2, 17.4], look: 'fabric', colour: 0x5f8fc4, under: 'none', ledge: 0.35, thick: 0.34, panel: 24, bare: true, glass: true }
    ],
    ways: [{ border: [{ shape: 'carton', w: 0.4, d: 0.24, h: 0.3, colours: [0xc39a68, 0xb58a58], often: 2 }, { shape: 'case', w: 0.42, d: 0.2, h: 0.3, colours: [0x8a4a32, 0x4f6a52], often: 1 }] }],
    obstacles: [
      [{ shape: 'teddy', x: 0, y: 0, w: 1, d: 1, h: 1.3, colour: 0xa8713f, rot: -2.6 }],
      [{ shape: 'carton', x: 0, y: 0, w: 0.4, d: 0.34, h: 0.36, colour: 0xc39a68, rot: 0.3 }],
      [{ shape: 'pile', x: 0, y: 0, w: 0.36, d: 0.3, h: 0.34, colour: 0xffffff }],
      [{ shape: 'sphere', x: 0, y: 0, w: 0.4, d: 0.4, h: 0.4, colour: 0xe06040, look: 'gloss' }]
    ]
  },
  props: [
    // The play carpet with a town drawn on it, and the railway.
    { shape: 'box', x: 13.6, y: 6.9, z: -0.004, w: 25.8, d: 13.4, h: 0.005, colour: 0x86b27a, look: 'carpet' },
    ...railway(),
    // Houses, trees and a block tower inside the loops.
    ...tower(13.4, 5.1, [0xd23c3c, 0xe8b020, 0x2f7fd1]),
    ...tower(7.2, 9.3, [0x2f9e5a, 0xd23c3c, 0xe8b020, 0x2f7fd1]),
    ...tower(21.8, 9.3, [0x2f7fd1, 0xe8b020, 0x2f9e5a]),
    // The bed: legs, frame, head and foot board, pillow, blanket hanging down.
    ...legs(LEGS, 0.62, 0.24, { colour: 0x7a5a3c, look: 'wood' }),
    { shape: 'box', x: 7.98, y: 17.4, z: 0.2, w: 0.14, d: 0.3, h: 0.1, colour: 0x8a6a4a, look: 'wood' },
    { shape: 'box', x: 15.3, y: 19.5, z: 0.3, w: 14.2, d: 0.14, h: 1.7, colour: 0x8a6a4a, look: 'wood' },
    { shape: 'box', x: 20.4, y: 19.21, z: 0.96, w: 2.6, d: 0.5, h: 0.34, colour: 0xffffff, look: 'fabric' },
    { shape: 'box', x: 12.2, y: 19.21, z: 0.96, w: 2, d: 0.5, h: 0.3, colour: 0xf3c9d2, look: 'fabric' },
    { shape: 'teddy', x: 16.4, y: 19.23, z: 0.96, w: 0.56, d: 0.5, h: 0.72, colour: 0xd9c3a0, rot: -1.6 },
    ...group(KIDS_ROOM_THIRD.props, [19.3, 15.1, 22, 15.6], [2.2, 19.75], 1),
    { shape: 'window', x: 6, y: 20.06, z: 2.2, w: 3.2, d: 0.08, h: 2, colour: 0xdff0fb, look: 'wood' },
    { shape: 'window', x: 28.36, y: 9, z: 1.6, w: 0.08, d: 3.4, h: 2.2, colour: 0xdff0fb, look: 'wood' },
    { shape: 'box', x: 0.03, y: 9.4, w: 0.06, d: 2.2, h: 4.2, colour: 0xb98d5e, look: 'wood' },
    { shape: 'sphere', x: 0.14, y: 8.6, z: 1.9, w: 0.16, d: 0.16, h: 0.16, colour: 0xd8b24a, look: 'gloss' },
    ...row(3, (i) => ({ shape: 'box', x: 12, y: 20.06, z: 2.8, w: 1.4, d: 0.04, h: 1.1, colour: [0x7fb7d9, 0xe9c46a, 0xd98a8a][i] as number }), 2.6, 0)
  ]
};
