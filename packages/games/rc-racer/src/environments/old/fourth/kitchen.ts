import { layTrack } from '../../../plan';
import { beam, legs, row } from '../../things';
import type { BorderItem, Environment, MoverLook, Prop } from '../../types';

/**
 * Kitchen: up over open drawers onto the worktop, across the gas hob whose burners light in turn, over a toaster that throws up its
 * slices (and any car on it) now and then, up on cookery books to the hanging shelf, down again and through the sink with its whirl,
 * down an ironing board, back under the worktop and between the legs of the table, where a robot sweeps. Three risks: along a
 * rolling pin, down the drain, through the freezer (see docs/design/rc-racer.md §40).
 * The layout of R28, kept for races saved there; never offered for new races.
 */
const TOP = 2.2;
const SHELF = 3.3;
const SINK = 1.7;
const WHITE = 0xf1efe8;
const OAK = 0xc99a62;
const STEEL = 0xc4cace;
const ICE = 0xd3ebf4;

const THINGS: readonly BorderItem[] = [
  { shape: 'cylinder', axis: 'x', w: 0.95, d: 0.09, h: 0.09, colours: [0xc99a62, 0xb58350], look: 'wood', often: 3 },
  { shape: 'cylinder', w: 0.28, d: 0.28, h: 0.36, colours: [0xc8382e, 0x3f8f5a, 0xe0a030], look: 'metal', often: 3 },
  { shape: 'box', w: 0.5, d: 0.3, h: 0.16, colours: [0xf2c230, 0x8fc45a], look: 'fabric', often: 2 },
  { shape: 'box', w: 0.42, d: 0.2, h: 0.5, colours: [0x3f7fc0, 0xe58f65, 0xf4f1ea], look: 'gloss', often: 3 },
  { shape: 'sphere', w: 0.27, d: 0.27, h: 0.27, colours: [0xd9402e, 0xe8b43a], look: 'plain', often: 1 }
];

/** A gas burner that is lit: a ring of small flames and a glowing disc. Out it sinks into the hob. */
const FLAME: MoverLook = {
  still: true,
  parts: [[
    { shape: 'cylinder', x: 0, y: 0, z: 0.012, w: 0.8, d: 0.8, h: 0.03, colour: 0xf2702a, look: 'glow' },
    ...Array.from({ length: 12 }, (_, i): Prop => ({ shape: 'cone', x: Math.cos((i * Math.PI) / 6) * 0.5, y: Math.sin((i * Math.PI) / 6) * 0.5, z: 0.01, w: 0.13, d: 0.13, h: i % 2 ? 0.2 : 0.15, colour: 0x4f9ff0, look: 'glow' }))
  ]]
};
const TOAST: MoverLook = { still: true, parts: [[{ shape: 'box', x: 0, y: 0, z: -0.42, w: 0.95, d: 0.14, h: 0.8, colour: 0xd29a52, look: 'straw' }, { shape: 'box', x: 0, y: 0, z: -0.44, w: 1, d: 0.1, h: 0.84, colour: 0x9a6230 }]] };
const SWEEPER: MoverLook = {
  parts: [[
    { shape: 'cylinder', x: 0, y: 0, z: 0.05, w: 1.1, d: 1.1, h: 0.2, colour: 0x2b2e33, look: 'gloss' },
    { shape: 'cylinder', x: 0, y: 0, z: 0.25, w: 0.84, d: 0.84, h: 0.03, colour: 0x565c63, look: 'gloss' },
    { shape: 'cylinder', x: -0.12, y: 0, z: 0.27, w: 0.26, d: 0.26, h: 0.05, colour: 0x3fd08a, look: 'glow' },
    { shape: 'box', x: 0.4, y: 0, z: 0.08, w: 0.32, d: 0.7, h: 0.1, colour: 0x8d949b, look: 'plain' },
    ...[-0.42, 0.42].map((y): Prop => ({ shape: 'cylinder', x: 0.36, y, z: 0, w: 0.34, d: 0.34, h: 0.03, colour: 0xf4f1ea, look: 'straw' }))
  ]]
};
/** A cupboard's front: doors with their handles along x. */
const doors = (x0: number, x1: number, y: number, h: number, n: number): Prop[] =>
  row(n, () => ({ shape: 'box', x: x0 + (x1 - x0) / (2 * n), y, z: 0.16, w: (x1 - x0) / n - 0.08, d: 0.07, h: h - 0.2, colour: 0x7fa3a0, look: 'gloss' }), (x1 - x0) / n, 0).flatMap((p): Prop[] => [p, { shape: 'box', x: p.x, y: y - 0.06, z: h - 0.4, w: 0.5, d: 0.05, h: 0.06, colour: STEEL, look: 'metal' }]);
/** One drawer pulled out under the way up, front to the left. */
const drawer = (y: number, h: number): Prop[] => [
  { shape: 'box', x: 34, y, w: 2.7, d: 1.56, h, colour: WHITE, look: 'gloss' },
  { shape: 'box', x: 32.6, y, z: Math.max(0, h - 0.62), w: 0.08, d: 1.56, h: 0.6, colour: 0x7fa3a0, look: 'gloss' },
  { shape: 'box', x: 32.53, y, z: Math.max(0.1, h - 0.34), w: 0.05, d: 0.5, h: 0.06, colour: STEEL, look: 'metal' }
];
const jar = (x: number, z: number, colour: number, h = 0.7): Prop[] => [
  { shape: 'cylinder', x, y: 25.1, z, w: 0.56, d: 0.56, h, colour, look: 'gloss' },
  { shape: 'cylinder', x, y: 25.1, z: z + h, w: 0.6, d: 0.6, h: 0.12, colour: OAK, look: 'wood' }
];
const pan = (x: number, y: number, z: number, w: number, colour: number, turn: 1 | -1): Prop[] => [
  { shape: 'cylinder', x, y, z, w, d: w, h: 0.34, colour, look: 'gloss' },
  { shape: 'cylinder', axis: 'x', x: x + turn * w * 0.95, y, z: z + 0.2, w: w * 0.95, d: 0.12, h: 0.12, colour: 0x2b2e33 }
];

export const KITCHEN_FOURTH: Environment = {
  id: 'kitchen-fourth',
  area: { w: 37, d: 26, h: 6.4 },
  colours: { sky: 0xdfe8ea, ground: 0xd8c9ae, wall: 0xc9dcd2, barrier: STEEL, road: 0xc9bda8, surfaces: { water: 0x7fc4dc, tiles: ICE, carpet: 0x8a4a3a } },
  looks: { ground: 'tiles', road: 'tiles', barrier: 'metal', wall: 'plaster', surfaces: { tiles: 'gloss' }, stripe: 0xd23c3c },
  tracks: [
    { legacy: true, ...layTrack({
      id: 'kitchen-4',
      width: 3,
      gates: 46,
      pace: 0.95,
      base: 'floor',
      layered: true,
      start: [10, 2.4],
      corners: [
        [34, 2.4, 2.4],
        [34, 23, 2.4],
        [3, 23, 2.4],
        [3, 13.4, 2.3],
        [11, 13.4, 2.2],
        [11, 21, 2.2],
        [24, 21, 2.2],
        [24, 13.6, 2.1],
        [14.6, 13.6, 1.8],
        [14.6, 10, 1.8],
        [28.4, 10, 1.95],
        [28.4, 6, 1.95],
        [3.8, 6, 1.75],
        [3.8, 2.4, 1.75]
      ],
      widths: [[[10, 2.4], 3], [[28, 2.4], 3], [[34, 10], 2.6], [[34, 18.6], 3.2], [[29, 23], 2.8], [[21, 23], 2], [[16.4, 23], 2], [[13.4, 23], 3], [[8, 23], 2.8], [[3, 18], 2.4], [[8, 13.4], 2.4], [[11, 17], 2.4], [[17, 21], 2.4], [[24, 17], 2.4], [[19, 13.6], 2.4], [[14.6, 11.8], 2.4], [[22, 10], 2.8], [[28.4, 8], 2.4], [[16, 6], 2.7], [[5.8, 6], 2.6], [[3.8, 4.2], 2.5]],
      heights: [[[34, 5], 0], [[34, 15], TOP], [[30.8, 23], TOP], [[29.9, 23], TOP + 0.25], [[28.9, 23], TOP + 0.25], [[28, 23], TOP], [[27, 23], TOP], [[20.8, 23], SHELF], [[16.4, 23], SHELF], [[16.4, 23], TOP], [[10.8, 23], TOP], [[9.2, 23], SINK], [[6.4, 23], SINK], [[3.8, 22.4], TOP], [[3, 20.2], TOP], [[8.8, 13.4], 0]],
      open: [[[20.6, 23], [16.4, 23], 1]],
      whirls: [{ x: 7.9, y: 23, r: 1.3, spin: 1, pull: 0.5 }],
      floors: [[[9.4, 23], [6.2, 23], 'water']],
      kicks: [[[29.3, 23], 3, { period: 260, on: 0.3 }]],
      movers: [
        { path: [[22.4, 8], [22.4, 11.3]], period: 580, parts: [{ back: 0, radius: 0.56 }] },
        ...([[33.2, 17.8, 0], [34.8, 17.8, 1], [33.2, 19.5, 1], [34.8, 19.5, 0]] as const).map(([x, y, k]) => ({ path: [[x, y], [x, y + 0.01]] as [number, number][], period: 600, phase: k * 300, parts: [{ back: 0, radius: 0.66 }], z: TOP, press: { up: -0.3, down: 0.4 }, soft: 'carpet' as const })),
        { path: [[29.4, 22.5], [29.4, 22.51]], period: 260, parts: [{ back: 0, radius: 0.1 }], z: TOP - 0.3, press: { up: 0.6, down: 0.7 }, soft: 'floor' },
        { path: [[29.4, 23.5], [29.4, 23.51]], period: 260, parts: [{ back: 0, radius: 0.1 }], z: TOP - 0.3, press: { up: 0.6, down: 0.7 }, soft: 'floor' }
      ],
      pads: [[[15, 2.4], 'turbo', 'rocket', 'oil'], [[34, 12], 'spikes', 'turbo', 'rocket'], [[15, 21], 'tape', 'spring', 'turbo'], [[20, 6], 'fan', 'oil', 'bumper']],
      ways: [
        // Along a rolling pin, across the corner of the worktop.
        { instead: [1, 1], corners: [[34, 17, 3.2], [21.6, 23, 4]], widths: [[[33, 17.4], 1.9], [[31, 18.5], 0.66], [[25.4, 21.1], 0.66], [[23.8, 21.9], 1.6]], heights: [[[32, 18], TOP], [[23.7, 21.95], TOP + 0.59], [[20.7, 23], SHELF]], open: [[[31.8, 18.1], [25, 21.3], 0]] },
        // Down the drain.
        { instead: [2, 3], corners: [[7.4, 23, 2.6], [7.4, 13.4, 1.35]], widths: [[[7.8, 21.6], 2.3], [[7.4, 19.2], 0.9], [[7.4, 15.4], 0.86], [[8, 13.8], 1.8]], heights: [[[7.4, 21.4], SINK], [[7.4, 15], 0.38], [[8.8, 13.4], 0]] },
        // Through the fridge.
        { instead: [5, 6], corners: [[11, 17.3, 1.4], [24, 17.3, 1.4]], widths: [[[13.6, 17.3], 1.4], [[15, 17.3], 1], [[21, 17.3], 1], [[22.4, 17.3], 1.4]], floors: [[[14, 17.3], [21.6, 17.3], 'tiles']] }
      ]
    }) }
  ],
  makeshift: {
    border: THINGS,
    post: { shape: 'cylinder', w: 0.08, d: 0.08, h: 1.8, colour: OAK, look: 'wood' },
    pennants: [0xd9402e, WHITE, 0x3f8f5a],
    mark: 0x8a5a34,
    decks: [
      { from: [34, 5], to: [34, 15], look: 'boards', colour: OAK, under: 'none', ledge: 0.06, thick: 0.1, panel: 17, rail: 0xb58350, railLook: 'wood', railHeight: 0.14 },
      { from: [34, 15], to: [34, 16.9], look: 'wood', colour: OAK, under: 'none', ledge: 0.3, thick: 0.12, panel: 400 },
      // The glass top of the hob, the steel of the toaster, the worktop between them.
      { from: [34, 16.9], to: [34, 20.4], look: 'gloss', colour: 0x24272c, under: 'none', ledge: 0.1, thick: 0.12, panel: 400 },
      { from: [34, 20.4], to: [30.9, 23], look: 'wood', colour: OAK, under: 'none', ledge: 0.3, thick: 0.12, panel: 400 },
      { from: [30.9, 23], to: [27.9, 23], look: 'metal', colour: 0xd3d8db, under: 'none', ledge: 0.02, thick: 0.3, panel: 400, bare: true },
      { from: [27.9, 23], to: [27, 23], look: 'wood', colour: OAK, under: 'none', ledge: 0.3, thick: 0.12, panel: 400 },
      { from: [27, 23], to: [20.8, 23], look: 'plain', colour: 0xb5533c, under: 'none', ledge: 0.06, thick: 0.1, panel: 12, rail: 0xf3ecd9, railLook: 'plain', railHeight: 0.1 },
      { from: [20.8, 23], to: [16.4, 23], look: 'wood', colour: 0x9a6a3c, under: 'none', ledge: 0.1, thick: 0.12, panel: 400, bare: true, glass: true },
      { from: [16.4, 23], to: [10.9, 23], look: 'wood', colour: OAK, under: 'none', ledge: 0.3, thick: 0.12, panel: 400, glass: true },
      { from: [10.9, 23], to: [3.8, 22.4], look: 'metal', colour: STEEL, under: 'none', ledge: 0.04, thick: 0.06, panel: 400, rail: 0xe3e7e9, railLook: 'metal', railHeight: 0.34 },
      { from: [3.8, 22.4], to: [3, 20.2], look: 'wood', colour: OAK, under: 'none', ledge: 0.3, thick: 0.12, panel: 400 },
      { from: [3, 20.2], to: [8.8, 13.4], look: 'fabric', colour: 0x6f9fc4, under: 'posts', post: 0xb9bfc4, postLook: 'metal', ledge: 0.06, thick: 0.06, panel: 400, rail: 0xe8e4da, railLook: 'fabric', railHeight: 0.12 }
    ],
    ways: [
      { border: [], decks: [{ from: [34, 15.4], to: [32.4, 17.8], look: 'wood', colour: OAK, under: 'prop' }, { from: [32.4, 17.8], to: [23.6, 22], look: 'wood', colour: 0xe0b878, under: 'none', ledge: 0.02, thick: 0.4, panel: 400, bare: true, glass: true }, { from: [23.6, 22], to: [20.4, 23], look: 'wood', colour: OAK, under: 'prop' }] },
      { border: [], decks: [{ from: [9.6, 23], to: [7.7, 21.5], look: 'metal', colour: STEEL, under: 'prop' }, { from: [7.7, 21.5], to: [7.4, 14.6], look: 'metal', colour: 0x9aa3a8, under: 'none', ledge: 0.01, thick: 0.05, panel: 400, bare: true }, { from: [7.4, 14.6], to: [8.8, 13.4], look: 'metal', colour: 0x9aa3a8, under: 'prop' }] },
      { border: THINGS, bare: [{ from: [13.6, 17.3], to: [21.9, 17.3], side: 0 }] }
    ],
    movers: [SWEEPER, FLAME, FLAME, FLAME, FLAME, TOAST, TOAST],
    covers: [
      // The worktop over the way back, the top of the table, the freezer, the drain.
      { rect: [10.9, 18.9, 26.6, 26], clearance: TOP - 0.2, props: [{ shape: 'box', x: 18.75, y: 22.45, z: TOP - 0.17, w: 15.7, d: 7.1, h: 0.14, colour: 0xc08f58, look: 'wood' }] },
      {
        rect: [15.2, 7.2, 28, 12.8],
        clearance: 2.5,
        props: [
          { shape: 'box', x: 21.6, y: 10, z: 2.5, w: 12.8, d: 5.6, h: 0.14, colour: 0xa8744a, look: 'wood' },
          { shape: 'box', x: 21.6, y: 10, z: 2.64, w: 6, d: 5.7, h: 0.02, colour: 0xd9402e, look: 'fabric' },
          { shape: 'cylinder', x: 21.6, y: 10, z: 2.66, w: 1.7, d: 1.7, h: 0.3, colour: WHITE, look: 'gloss' },
          ...([[21.2, 9.8, 0xd9402e], [22, 10.2, 0xe8b43a], [21.7, 9.5, 0x7fb03a]] as const).map(([x, y, colour]): Prop => ({ shape: 'sphere', x, y, z: 2.84, w: 0.6, d: 0.6, h: 0.6, colour, look: 'plain' })),
          ...[17.6, 25.6].map((x): Prop => ({ shape: 'cylinder', x, y: 10, z: 2.64, w: 1.5, d: 1.5, h: 0.06, colour: WHITE, look: 'gloss' }))
        ]
      },
      { rect: [14, 15.8, 21.6, 18.8], clearance: 1.25, props: [{ shape: 'box', x: 17.8, y: 17.3, z: 1.25, w: 7.6, d: 2.8, h: 0.5, colour: WHITE, look: 'gloss' }, { shape: 'box', x: 17.8, y: 15.86, z: 1.45, w: 2, d: 0.06, h: 0.12, colour: STEEL, look: 'metal' }] },
      { rect: [6.6, 15, 8.2, 20.2], clearance: 1.1, props: [{ shape: 'pipe', x: 7.4, y: 17.6, z: 0.17, w: 4.6, d: 1.4, h: 1.4, colour: 0xe3e7e9, look: 'gloss', rot: Math.PI / 2, pitch: 0.208 }] }
    ]
  },
  props: [
    // Drawers, each pulled out under a board: the way up.
    ...[8, 9.6, 11.2, 12.8, 14.4].flatMap((y) => drawer(y, ((y - 5.9) * TOP) / 10 - 0.02)),
    { shape: 'box', x: 36.3, y: 10, w: 1.4, d: 10, h: TOP, colour: WHITE, look: 'gloss' },
    // Cupboards below the worktop on the right and behind, its top, and the hood over the hob.
    { shape: 'box', x: 34.5, y: 20.6, w: 4.9, d: 10.6, h: TOP - 0.18, colour: WHITE, look: 'gloss' },
    { shape: 'box', x: 34.6, y: 20.5, z: TOP - 0.17, w: 4.8, d: 11, h: 0.13, colour: 0xc08f58, look: 'wood' },
    { shape: 'box', x: 29.3, y: 23.6, w: 5.4, d: 4.6, h: TOP - 0.18, colour: WHITE, look: 'gloss' },
    { shape: 'box', x: 29.4, y: 23.5, z: TOP - 0.17, w: 5.6, d: 4.9, h: 0.13, colour: 0xc08f58, look: 'wood' },
    ...doors(26.7, 32, 21.24, TOP - 0.2, 3),
    { shape: 'box', x: 18, y: 24.4, w: 16, d: 3, h: TOP - 0.2, colour: 0xe0d6c0, look: 'wood' },
    ...[33.25, 34.75].flatMap((x) => [17.85, 19.45].map((y): Prop => ({ shape: 'cylinder', x, y, z: TOP + 0.002, w: 1.2, d: 1.2, h: 0.012, colour: 0x4a4f57, look: 'metal' }))),
    { shape: 'box', x: 36.2, y: 18.6, z: TOP + 2.6, w: 1.5, d: 3.4, h: 0.4, colour: STEEL, look: 'metal' },
    { shape: 'box', x: 36.5, y: 18.6, z: TOP + 3, w: 0.8, d: 1.2, h: 1.2, colour: STEEL, look: 'metal' },
    // Doors that stand open before the way under the worktop, pots behind it.
    ...[13, 17.2, 21.4].map((x): Prop => ({ shape: 'box', x, y: 19.28, z: 0.1, w: 0.08, d: 0.72, h: TOP - 0.4, colour: 0x7fa3a0, look: 'gloss' })),
    // The toaster: chrome sides, lever, slots.
    ...[21.36, 24.64].map((y): Prop => ({ shape: 'box', x: 29.4, y, z: TOP, w: 3, d: 0.3, h: 0.95, colour: 0xe3e7e9, look: 'metal' })),
    { shape: 'box', x: 30.95, y: 24.64, z: TOP + 0.5, w: 0.16, d: 0.2, h: 0.16, colour: 0x2b2e33, look: 'gloss' },
    ...[22.5, 23.5].map((y): Prop => ({ shape: 'box', x: 29.4, y, z: TOP + 0.246, w: 0.9, d: 0.26, h: 0.012, colour: 0x24272c })),
    // Cookery books that carry the way up to the shelf.
    ...[0.25, 0.5, 0.62].map((h, i): Prop => ({ shape: 'books', x: 25.2 - i * 1.7, y: 23, z: TOP - 0.03, w: 1.5, d: 1.9, h, colour: 0x3e7cb1 })),
    // The shelf: brackets, jars, hooks with ladles.
    ...[16.8, 20.4].map((x) => beam([x, 25.95, TOP + 0.5], [x, 24.1, SHELF - 0.14], 0.12, 0.1, { colour: 0x6b4a2f, look: 'wood' })),
    { shape: 'box', x: 18.6, y: 25, z: SHELF - 0.12, w: 5, d: 1.8, h: 0.1, colour: 0x9a6a3c, look: 'wood' },
    ...([[16.8, 0xe8b43a, 0.7], [17.6, 0xd9402e, 0.9], [18.5, 0x7fb03a, 0.6], [19.3, 0xf4f1ea, 0.8], [20.2, 0x8a5a34, 0.7]] as const).flatMap(([x, colour, h]) => jar(x, SHELF - 0.02, colour, h)),
    // Sink: its cupboard, the tap, water at the bottom, a sponge, a bottle, plates in the rack.
    { shape: 'box', x: 5.3, y: 23.5, w: 2.2, d: 4.8, h: SINK - 0.12, colour: WHITE, look: 'gloss' },
    { shape: 'box', x: 9, y: 23.5, w: 0.9, d: 4.8, h: SINK - 0.12, colour: WHITE, look: 'gloss' },
    ...doors(4.3, 6.3, 21.05, SINK - 0.1, 1),
    ...doors(8.56, 9.46, 21.05, SINK - 0.1, 1),
    { shape: 'box', x: 7.8, y: 23, z: SINK + 0.006, w: 2.9, d: 2.5, h: 0.016, colour: 0x7fc4dc, look: 'water' },
    { shape: 'cylinder', x: 7.9, y: 23, z: SINK + 0.004, w: 0.6, d: 0.6, h: 0.02, colour: 0x565c63, look: 'metal' },
    { shape: 'box', x: 6.3, y: 25.3, z: TOP - 0.17, w: 9.4, d: 1.3, h: 0.15, colour: 0xc08f58, look: 'wood' },
    { shape: 'cylinder', x: 7.9, y: 25.4, z: TOP, w: 0.26, d: 0.26, h: 1.7, colour: STEEL, look: 'metal' },
    { shape: 'cylinder', axis: 'y', x: 7.9, y: 24.5, z: TOP + 1.6, w: 0.2, d: 1.8, h: 0.2, colour: STEEL, look: 'metal' },
    { shape: 'cylinder', x: 7.9, y: 23.65, z: SINK + 0.02, w: 0.1, d: 0.1, h: 2, colour: ICE, look: 'glass' },
    { shape: 'bottle', x: 10.2, y: 25.3, z: TOP, w: 0.5, d: 0.4, h: 1, colour: 0x5aa469 },
    ...row(4, () => ({ shape: 'cylinder', axis: 'x', x: 11.6, y: 25.4, z: TOP, w: 0.08, d: 1.1, h: 1.1, colour: WHITE, look: 'gloss' }), 0.34, 0),
    { shape: 'box', x: 2.9, y: 24.2, w: 2.6, d: 3.4, h: TOP - 0.18, colour: WHITE, look: 'gloss' },
    // On the worktop before the way: board and knife rack, a pan, onions, a mixing bowl.
    { shape: 'box', x: 13.6, y: 20.2, z: TOP - 0.03, w: 2.2, d: 1.3, h: 0.1, colour: 0xe0b878, look: 'wood', rot: 0.1 },
    ...[13.2, 13.8].map((x): Prop => ({ shape: 'sphere', x, y: 20.2, z: TOP + 0.05, w: 0.5, d: 0.5, h: 0.5, colour: 0xd9902e, look: 'plain' })),
    ...pan(17.4, 20.2, TOP - 0.03, 1.5, 0x3a4048, 1),
    { shape: 'cylinder', x: 22.4, y: 20.1, z: TOP - 0.03, w: 1.5, d: 1.5, h: 0.7, colour: 0x7fb7d9, look: 'gloss' },
    // The handles of the rolling pin.
    beam([33, 17.45, TOP - 0.24], [32.2, 17.85, TOP - 0.24], 0.22, 0.22, { colour: 0xa8744a, look: 'wood' }),
    // Freezer: walls, inside a bag of peas and ice cubes; frost before its opening.
    ...[15.98, 18.62].map((y): Prop => ({ shape: 'box', x: 17.8, y, w: 7.6, d: 0.16, h: 1.26, colour: WHITE, look: 'gloss' })),
    ...[16.3, 18.3].flatMap((y) => row(5, (i) => ({ shape: 'box', x: 14.9, y: y + (i % 2) * 0.04, w: 0.5, d: 0.34, h: 0.3 + (i % 3) * 0.14, colour: [0x8fc45a, ICE, 0x3f7fc0][i % 3] as number, look: 'gloss' }), 1.45, 0)),
    // Table legs, a chair, crumbs, a bowl for the cat, a bin, a broom.
    ...legs([15.9, 7.62, 26.6, 8.1], 2.5, 0.3, { colour: 0x8a5a34, look: 'wood' }),
    ...[16.6, 26.6].map((x): Prop => ({ shape: 'box', x, y: 12.0, w: 0.3, d: 0.3, h: 2.5, colour: 0x8a5a34, look: 'wood' })),
    ...legs([8.6, 9, 11, 11.4], 1.5, 0.16, { colour: 0xa8744a, look: 'wood' }),
    { shape: 'box', x: 9.8, y: 10.2, z: 1.5, w: 2.6, d: 2.6, h: 0.14, colour: 0xb58350, look: 'wood' },
    ...[9, 10.6].map((y): Prop => ({ shape: 'box', x: 8.62, y: y + 0.1, z: 1.6, w: 0.14, d: 0.14, h: 1.9, colour: 0xa8744a, look: 'wood' })),
    { shape: 'box', x: 8.62, y: 9.9, z: 2.7, w: 0.12, d: 1.9, h: 0.6, colour: 0xb58350, look: 'wood' },
    { shape: 'cylinder', x: 30.4, y: 13.6, w: 1.5, d: 1.5, h: 2, colour: STEEL, look: 'metal' },
    { shape: 'cylinder', x: 30.4, y: 13.6, z: 2, w: 1.56, d: 1.56, h: 0.14, colour: 0x2b2e33, look: 'gloss' },
    { shape: 'cylinder', x: 28.6, y: 17.4, w: 1, d: 1, h: 0.24, colour: 0xe58f65, look: 'gloss' },
    { shape: 'cylinder', x: 28.6, y: 17.4, z: 0.2, w: 0.8, d: 0.8, h: 0.06, colour: 0x7a5636 },
    // Window over the sink, clock, door, tiles behind the worktop, a pan on the wall.
    { shape: 'window', x: 7.9, y: 25.96, z: 3.5, w: 5, d: 0.08, h: 2, colour: 0xeef8fd, look: 'wood' },
    { shape: 'box', x: 24, y: 25.97, z: TOP, w: 5.4, d: 0.04, h: 1.5, colour: 0x9fc4c0, look: 'tiles' },
    { shape: 'cylinder', axis: 'y', x: 24, y: 25.93, z: 4.3, w: 1.5, d: 0.08, h: 1.5, colour: 0xf4efdf },
    { shape: 'box', x: 24, y: 25.87, z: 5.02, w: 0.07, d: 0.03, h: 0.54, colour: 0x24262b },
    { shape: 'box', x: 24.18, y: 25.87, z: 5.02, w: 0.42, d: 0.03, h: 0.07, colour: 0x24262b },
    { shape: 'box', x: 0.05, y: 8, w: 0.08, d: 2.6, h: 5, colour: 0xa8744a, look: 'wood' },
    { shape: 'window', x: 36.96, y: 8, z: 3.2, w: 0.08, d: 3.4, h: 2.2, colour: 0xeef8fd, look: 'wood' }
  ],
};
