import { layTrack } from '../plan';
import type { Vec2 } from '../track';
import { STREET_THIRD } from './old/third/street';
import { legs, row } from './things';
import type { BorderItem, Environment, Prop } from './types';

/**
 * Street: a race through traffic. Three cars drive their round: over the pavement race at the zebra crossing, once round the
 * roundabout, and back. The race goes with them round the roundabout, up onto the square, down its steps and through a half-pipe.
 * Who dares goes straight on over the roundabout's island and jumps the fountain (see docs/design/rc-racer.md §34).
 */
const HUB: Vec2 = [13.4, 17.4];
/** Up on the right-hand lane, once round the hub against the clock, and back: a closed round, its return out of sight. */
const RING = 3.5;
const LANE = 1.3;
const ROUND: readonly Vec2[] = (() => {
  const from = -Math.acos(LANE / RING);
  const foot = HUB[1] + Math.sin(from) * RING;
  const up = Array.from({ length: 40 }, (_, i): Vec2 => [HUB[0] + LANE, -9 + ((foot + 9) * i) / 40]);
  const turn = Math.PI - 2 * from;
  const ring = Array.from({ length: 49 }, (_, i): Vec2 => [HUB[0] + Math.cos(from + (turn * i) / 48) * RING, HUB[1] + Math.sin(from + (turn * i) / 48) * RING]);
  return [...up, ...ring, ...up.map(([, y]): Vec2 => [HUB[0] - LANE, y]).reverse()];
})();
const CAR = [{ back: 0, radius: 0.62 }, { back: 0.95, radius: 0.62 }, { back: 1.9, radius: 0.62 }];
/** A car seen along +x; the first part carries all of it (the other two only keep things away). */
const vehicle = (colour: number, van: boolean): readonly (readonly Prop[])[] => [
  [
    { shape: 'box', x: -0.95, y: 0, z: 0.24, w: 3.2, d: 1.3, h: 0.5, colour, look: 'gloss' },
    ...(van
      ? ([
          { shape: 'box', x: -1.35, y: 0, z: 0.72, w: 2.3, d: 1.26, h: 0.92, colour, look: 'gloss' },
          { shape: 'box', x: 0.02, y: 0, z: 0.72, w: 0.5, d: 1.2, h: 0.62, colour: 0x2f4655, look: 'glass' }
        ] satisfies Prop[])
      : ([
          { shape: 'box', x: -1.1, y: 0, z: 0.72, w: 1.7, d: 1.14, h: 0.42, colour: 0x2f4655, look: 'glass' },
          { shape: 'box', x: -1.1, y: 0, z: 1.13, w: 1.5, d: 1.1, h: 0.07, colour, look: 'gloss' }
        ] satisfies Prop[])),
    ...[-1.95, 0.05].flatMap((x) => [-0.6, 0.6].map((y): Prop => ({ shape: 'wheel', x, y, w: 0.6, d: 0.2, h: 0.6, colour: 0x24262b }))),
    ...[-0.42, 0.42].flatMap((y): Prop[] => [
      { shape: 'box', x: 0.66, y, z: 0.44, w: 0.05, d: 0.26, h: 0.14, colour: 0xfff3c4, look: 'glow' },
      { shape: 'box', x: -2.56, y, z: 0.46, w: 0.05, d: 0.26, h: 0.12, colour: 0xd23c3c, look: 'glow' }
    ])
  ],
  [],
  []
];
const KERB: readonly BorderItem[] = [{ shape: 'box', w: 0.9, d: 0.18, h: 0.13, colours: [0xb9b4a8, 0xc9c5ba, 0xaeb2b4], look: 'concrete', often: 1 }];
const zebra = (x: number, y: number, n: number): Prop[] => row(n, () => ({ shape: 'box', x, y, z: 0.003, w: 0.36, d: 3, h: 0.004, colour: 0xf4f3ee }), 0.72, 0);
const STEPS = 7;
const house = (x: number, y: number, w: number, d: number, h: number, colour: number): Prop[] => [
  { shape: 'box', x, y, w, d, h, colour, look: 'plaster' },
  { shape: 'box', x, y, z: h, w: w + 0.3, d: d + 0.3, h: 0.2, colour: 0x8a5a44, look: 'brick' },
  ...row(Math.floor(w / 1.5), () => ({ shape: 'window', x: x - w / 2 + 0.95, y: y - d / 2 - 0.02, z: 1.4, w: 0.9, d: 0.08, h: 1.1, colour: 0xbfe0f0, look: 'gloss' }), 1.5, 0)
];

export const STREET: Environment = {
  ...STREET_THIRD,
  id: 'street',
  area: { w: 34, d: 25.4, h: 0 },
  colours: { ...STREET_THIRD.colours, surfaces: { ...STREET_THIRD.colours.surfaces, floor: 0x5c6066 } },
  looks: { ...STREET_THIRD.looks, surfaces: { ...STREET_THIRD.looks.surfaces, floor: 'asphalt' } },
  scatter: [{ kind: 'leaf', count: 500, colour: 0xc46a28 }],
  tracks: [
    layTrack({
      id: 'street-4',
      width: 3,
      gates: 28,
      pace: 1,
      base: 'floor',
      layered: true,
      start: [18.6, 3],
      corners: [
        [31, 3, 2],
        [31, 9.8, 1.9],
        [24, 9.8, 1.9],
        [24, 17.4, 1.9],
        [18.2, 17.4, 1.75],
        [17.9, 21.9, 2.6],
        [8.9, 21.9, 2.6],
        [8.6, 17.4, 1.75],
        [3.8, 17.4, 2.2],
        [3.8, 3, 2.2]
      ],
      widths: [[[18.6, 3], 3], [[27, 3], 3], [[31, 6.4], 2.6], [[24, 13], 2.8], [[21.6, 17.4], 2.8], [[13.4, 21.9], 3.4], [[6, 17.4], 2.8], [[3.8, 12.8], 4.6], [[3.8, 7.6], 4.6], [[7, 3], 3]],
      // The square lies higher; its steps go down one by one.
      heights: [[[31, 4.8], 0], [[31, 8], 0.91], [[24, 11.6], 0.91], ...Array.from({ length: STEPS }, (_, i): [Vec2, number][] => [[[24, 11.7 + i * 0.4], 0.91 - i * 0.13], [[24, 11.7 + i * 0.4], 0.78 - i * 0.13]]).flat()],
      bowls: [[[3.8, 14], [3.8, 6.4], 0.5]],
      open: [[[28.6, 9.8], [26.4, 9.8], 1]],
      movers: [0, 1, 2].map((i) => ({ path: ROUND, loop: true, period: 1560, phase: i * 520, parts: CAR })),
      pads: [[[23.4, 3], 'turbo', 'rocket', 'oil'], [[27.4, 9.8], 'spikes', 'turbo', 'rocket'], [[5.8, 17.4], 'tape', 'spring', 'turbo'], [[9, 3], 'fan', 'oil', 'bumper']],
      ways: [
        {
          // Straight over the island: a flight of slabs up, over the basin of the fountain, down again.
          instead: [4, 7],
          corners: [],
          widths: [[[19, 17.4], 2.6], [[16.4, 17.4], 1.3], [[10.6, 17.4], 1.3], [[8, 17.4], 2.6]],
          heights: [[[16.4, 17.4], 0], [[14.4, 17.4], 0.52], [[14.4, 17.4], 0], [[12.8, 17.4], 0], [[12.8, 17.4], 0.26], [[10.8, 17.4], 0]],
          pits: [[[14.3, 17.4], [12.8, 17.4]]]
        }
      ]
    })
  ],
  makeshift: {
    border: KERB,
    post: { shape: 'cylinder', w: 0.09, d: 0.09, h: 1.9, colour: 0xb9bfc4, look: 'metal' },
    pennants: [0xd23c3c, 0xf4f1ea, 0x2f7fd1],
    mark: 0xf4f3ee,
    decks: [
      { from: [31, 4.8], to: [24, 14.3], look: 'paving', colour: 0xc9b79a, under: 'solid', ledge: 0.24, panel: 400, rail: 0xb9b4a8, railLook: 'concrete', railHeight: 0.16 },
      { from: [3.8, 14.2], to: [3.8, 6.2], look: 'concrete', colour: 0xb9bcbd, under: 'solid', ledge: 0.12, panel: 24, rail: 0x3f7fa8, railLook: 'metal', railHeight: 0.07 }
    ],
    movers: [{ parts: vehicle(0xc8382e, false) }, { parts: vehicle(0xf2c230, true) }, { parts: vehicle(0x2f7fb8, false) }],
    ways: [{ border: [], decks: [{ from: [16.4, 17.4], to: [10.8, 17.4], look: 'paving', colour: 0xd6c8ae, under: 'solid', ledge: 0.1, panel: 6 }] }]
  },
  props: [
    // The road: from below the picture to the roundabout and round its island.
    { shape: 'box', x: 13.4, y: 5.4, z: -0.004, w: 5.4, d: 18, h: 0.006, colour: 0x5c6066, look: 'asphalt' },
    { shape: 'cylinder', x: HUB[0], y: HUB[1], z: -0.004, w: 13.4, d: 13.4, h: 0.0065, colour: 0x5c6066, look: 'asphalt' },
    ...row(6, () => ({ shape: 'box', x: 13.4, y: 5.2, z: 0.002, w: 0.09, d: 0.8, h: 0.003, colour: 0xf4f3ee }), 0, 1.4),
    ...zebra(11.4, 3, 6),
    // The island: a ring of stone, lawn, and the fountain in the middle.
    { shape: 'cylinder', x: HUB[0], y: HUB[1], w: 5.6, d: 5.6, h: 0.02, colour: 0x79a352, look: 'grass' },
    { shape: 'cylinder', x: HUB[0], y: HUB[1], w: 2.1, d: 2.1, h: 0.03, colour: 0x6fb6d0, look: 'water' },
    ...Array.from({ length: 18 }, (_, i): Prop => ({ shape: 'box', x: HUB[0] + Math.cos((i * Math.PI) / 9) * 1.15, y: HUB[1] + Math.sin((i * Math.PI) / 9) * 1.15, w: 0.2, d: 0.4, h: 0.24, colour: 0xd6d2c6, look: 'concrete', rot: (i * Math.PI) / 9 })).filter((p) => Math.abs(p.y - HUB[1]) > 0.72),
    ...[-1, 1].flatMap((s): Prop[] => [
      { shape: 'cylinder', x: HUB[0], y: HUB[1] + s * 0.86, w: 0.24, d: 0.24, h: 0.7, colour: 0xd6d2c6, look: 'concrete' },
      { shape: 'cylinder', x: HUB[0], y: HUB[1] + s * 0.86, z: 0.7, w: 0.06, d: 0.06, h: 0.9, colour: 0xd9eef8, look: 'glass' },
      { shape: 'flower', x: HUB[0] + 1.5, y: HUB[1] + s * 1.7, w: 0.4, d: 0.4, h: 0.5, colour: 0xe85a7a },
      { shape: 'flower', x: HUB[0] - 1.5, y: HUB[1] + s * 1.7, w: 0.4, d: 0.4, h: 0.5, colour: 0xf2c230 }
    ]),
    // Houses, street lamps, trees, benches on the square, bins, a bicycle stand.
    ...house(20.2, 9.4, 4.4, 3.6, 4.6, 0xd9b48f),
    ...house(8, 9.2, 3.4, 5.4, 5.4, 0xb9c4c0),
    ...house(28.6, 18.6, 5.4, 5.6, 5, 0xc98f6b),
    ...[[9.9, 5.4], [17, 5.4], [21.6, 14.6], [6.6, 14.8]].flatMap(([x, y]): Prop[] => [
      { shape: 'cylinder', x: x as number, y: y as number, w: 0.12, d: 0.12, h: 4, colour: 0x3b4046, look: 'metal' },
      { shape: 'sphere', x: x as number, y: y as number, z: 3.9, w: 0.5, d: 0.5, h: 0.5, colour: 0xfff3d0, look: 'glow' }
    ]),
    ...[[26, 5.6], [28.4, 5.6]].map(([x, y]): Prop => ({ shape: 'tree', x: x as number, y: y as number, w: 2, d: 2, h: 3.6, colour: 0xc9822f })),
    ...[[27.4, 13], [30, 13]].flatMap(([x, y]): Prop[] => [
      { shape: 'box', x: x as number, y: y as number, z: 0.4, w: 1.5, d: 0.5, h: 0.08, colour: 0x8f6a44, look: 'wood' },
      { shape: 'box', x: x as number, y: (y as number) + 0.26, z: 0.55, w: 1.5, d: 0.07, h: 0.4, colour: 0x8f6a44, look: 'wood' },
      ...legs([(x as number) - 0.7, (y as number) - 0.22, (x as number) + 0.7, (y as number) + 0.22], 0.4, 0.08, { colour: 0x3b4046, look: 'metal' })
    ]),
    { shape: 'cylinder', x: 6.6, y: 5.5, w: 0.7, d: 0.7, h: 1.1, colour: 0x3f7a54, look: 'metal' },
    { shape: 'cylinder', x: 22, y: 5.4, w: 0.7, d: 0.7, h: 1.1, colour: 0x3f7a54, look: 'metal' },
    { shape: 'box', x: 1, y: 10, z: 0.2, w: 0.3, d: 6, h: 2, colour: 0x8a5fa8, look: 'plaster' }
  ]
};
