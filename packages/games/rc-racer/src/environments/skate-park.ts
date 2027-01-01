import { layTrack } from '../plan';
import { beam, legs, row } from './things';
import type { BorderItem, Environment, Prop } from './types';

/**
 * Skate park: a launcher and the looping right after the start, up onto the deck, a leap from one half of it to the other, down
 * into the half-pipe where a skater rides from side to side, over bumps, under the deck and back round a box to jump off. Two risks:
 * down a rail as narrow as a car, and through a concrete pipe (see docs/design/rc-racer.md §40).
 */
const DECK = 1.7;
/** The second half of the deck lies lower. */
const LOW = 1.2;
const GREY = 0xb4b8ba;
const PLY = 0xcaa06a;
const RED = 0xe2483a;
const BLUE = 0x2f7fc4;
const LIME = 0xb6d23a;

const RIM: readonly BorderItem[] = [
  { shape: 'box', w: 0.9, d: 0.16, h: 0.13, colours: [0xc9ccce, 0xb4b8ba], look: 'concrete', often: 6 },
  { shape: 'box', w: 0.9, d: 0.16, h: 0.13, colours: [RED, BLUE, LIME], look: 'gloss', often: 2 }
];

/** A skateboard along x: a deck with both ends turned up and a grip sheet, two axles, four wheels. */
const board = (colour: number, long = 0.9): Prop[] => [
  { shape: 'box', x: 0, y: 0, z: 0.13, w: long * 0.68, d: long * 0.27, h: 0.024, colour, look: 'gloss' },
  { shape: 'box', x: 0, y: 0, z: 0.154, w: long * 0.68, d: long * 0.26, h: 0.005, colour: 0x24272c },
  ...[-1, 1].map((s) => beam([s * long * 0.33, 0, 0.142], [s * long * 0.52, 0, 0.23], long * 0.25, 0.024, { colour, look: 'gloss' })),
  ...[-1, 1].flatMap((s): Prop[] => [
    { shape: 'box', x: s * long * 0.25, y: 0, z: 0.07, w: 0.07, d: 0.08, h: 0.06, colour: 0xc4c9ce, look: 'metal' },
    { shape: 'cylinder', axis: 'y', x: s * long * 0.25, y: 0, z: 0.036, w: 0.036, d: long * 0.27, h: 0.036, colour: 0xc4c9ce, look: 'metal' },
    ...[-1, 1].map((o): Prop => ({ shape: 'cylinder', axis: 'y', x: s * long * 0.25, y: o * long * 0.125, w: 0.11, d: 0.06, h: 0.11, colour: 0xf4f1ea, look: 'gloss' }))
  ])
];
/** Who rides it: knees bent, sideways on the board, arms out for balance, with a helmet and pads. */
const skater: readonly Prop[] = (() => {
  const [trousers, shirt, skin, shoe] = [0x3b4f73, 0xf2c230, 0xb97f56, 0xf4f1ea];
  const limb = (a: readonly [number, number, number], b: readonly [number, number, number], thick: number, colour: number) => beam(a, b, thick, thick, { colour, look: 'fabric' });
  const ball = (x: number, y: number, z: number, w: number, h: number, colour: number, look: Prop['look'] = 'fabric'): Prop => ({ shape: 'sphere', x, y, z, w, d: w, h, colour, look });
  return [
    ...[-1, 1].flatMap((s): Prop[] => [
      { shape: 'box', x: s * 0.23, y: 0.02, z: 0.16, w: 0.1, d: 0.24, h: 0.08, colour: shoe },
      limb([s * 0.23, -0.02, 0.22], [s * 0.27, 0.12, 0.45], 0.1, trousers),
      ball(s * 0.27, 0.13, 0.39, 0.14, 0.14, 0x24272c, 'gloss'),
      limb([s * 0.27, 0.12, 0.45], [s * 0.08, -0.08, 0.62], 0.13, trousers)
    ]),
    ball(0, -0.08, 0.52, 0.32, 0.24, trousers),
    beam([0, -0.09, 0.62], [0.05, 0.04, 1.02], 0.3, 0.19, { colour: shirt, look: 'fabric' }),
    ball(0.05, 0.03, 0.9, 0.36, 0.2, shirt),
    ...[-1, 1].flatMap((s): Prop[] => [
      limb([0.05 + s * 0.15, 0.03, 1], [0.05 + s * 0.38, 0.07, 0.95], 0.09, shirt),
      limb([0.05 + s * 0.38, 0.07, 0.95], [0.05 + s * 0.58, 0.12, 1.06], 0.07, skin),
      ball(0.05 + s * 0.6, 0.13, 1.03, 0.1, 0.1, skin)
    ]),
    ball(0.07, 0.07, 1.06, 0.21, 0.24, skin),
    ball(0.07, 0.06, 1.15, 0.27, 0.2, BLUE, 'gloss')
  ];
})();
const set = (props: readonly Prop[], x: number, y: number, z = 0): Prop[] => props.map((p) => ({ ...p, x: p.x + x, y: p.y + y, z: (p.z ?? 0) + z }));
/** A wall with sprayed shapes: blocks of colour, a ring, a bolt. */
const mural = (x: number, y: number, long: number, seed: number): Prop[] => [
  { shape: 'box', x: x + long / 2, y, w: long, d: 0.24, h: 1.9, colour: 0xd6d9da, look: 'concrete' },
  ...row(Math.floor(long / 0.9), (i) => ({ shape: 'box', x: x + 0.55, y: y - 0.13, z: 0.24 + ((i * 7 + seed) % 5) * 0.12, w: 0.7, d: 0.02, h: 0.5 + ((i * 3 + seed) % 4) * 0.22, colour: [RED, BLUE, LIME, 0xf2c230, 0x8a4fb0, 0x2fa89a][(i * 5 + seed) % 6] as number, look: 'gloss', pitch: ((i % 3) - 1) * 0.16 }), 0.9, 0),
  ...row(Math.floor(long / 2.6), (i) => ({ shape: 'cylinder', axis: 'y', x: x + 1.5, y: y - 0.14, z: 0.6, w: 0.8, d: 0.03, h: 0.8, colour: i % 2 ? 0x23272d : 0xffffff, look: 'gloss' }), 2.6, 0)
];
/** A ramp beside the course, just to look at: a curved side from three planks. */
const quarter = (x: number, y: number, wide: number, colour: number): Prop[] => [
  beam([x, y, 0], [x + 0.7, y, 0.18], wide, 0.05, { colour, look: 'wood' }),
  beam([x + 0.68, y, 0.17], [x + 1.2, y, 0.6], wide, 0.05, { colour, look: 'wood' }),
  beam([x + 1.18, y, 0.58], [x + 1.4, y, 1.15], wide, 0.05, { colour, look: 'wood' }),
  { shape: 'box', x: x + 1.8, y, w: 0.8, d: wide, h: 1.14, colour: 0x8f9599, look: 'concrete' },
  { shape: 'cylinder', axis: 'y', x: x + 1.42, y, z: 1.12, w: 0.07, d: wide, h: 0.07, colour: 0xd9dee2, look: 'metal' }
];

export const SKATE_PARK: Environment = {
  id: 'skate-park',
  area: { w: 36, d: 27, h: 0 },
  colours: { sky: 0xa8cbe4, ground: 0x86a86a, wall: 0xffffff, barrier: 0x8d949b, road: 0xb9bdbf, surfaces: {} },
  looks: { ground: 'grass', road: 'concrete', barrier: 'metal', stripe: RED },
  scatter: [
    { kind: 'grass', count: 120, colour: 0x789a5c },
    { kind: 'leaf', count: 50, colour: 0xc9a24a }
  ],
  backdrop: 'houses',
  tracks: [
    layTrack({
      id: 'skate-park-5',
      width: 3,
      gates: 44,
      pace: 0.95,
      base: 'floor',
      layered: true,
      // Poured concrete between mounds of grass: waves, leaning bends, a hollow under the deck.
      land: {
        w: 36,
        d: 27,
        roll: [{ size: 8, high: 0.12, seed: 12 }],
        hills: [{ at: [3, 18], rx: 5, ry: 6, high: 1.2 }, { at: [18, 19.6], rx: 7, ry: 2.4, high: 0.7 }, { at: [34.5, 20], rx: 3.5, ry: 6, high: 1.1 }, { at: [24.6, 10.5], rx: 5, ry: 2.4, high: 0.6 }, { at: [17, 5.5], rx: 9, ry: 1.8, high: 0.5 }]
      },
      start: [9.6, 3],
      corners: [
        [33, 3, 2.4],
        [33, 13, 2.3],
        [8, 13, 2.2],
        [8, 22.6, 2.6],
        [29, 22.6, 2.6],
        [29, 8, 2.2],
        [20, 8, 2.2],
        [20, 16.6, 2.2],
        [14, 16.6, 2.2],
        [14, 8, 2.2],
        [3.4, 8, 2.2],
        [3.4, 3, 2.2]
      ],
      widths: [[[9.6, 3], 3], [[16, 3], 2.4], [[24, 3], 2.4], [[28, 3], 3], [[33, 8], 2.8], [[26, 13], 2.6], [[14, 13], 2.4], [[8, 17], 2.6], [[15, 22.6], 4], [[24, 22.6], 4], [[29, 17], 2.6], [[24, 8], 2.8], [[17, 16.6], 2.8], [[8, 8], 2.8]],
      heights: [[[33, 5.6], 0], [[33, 11], DECK], [[23.4, 13], DECK], [[23.4, 13], LOW], [[8, 14.6], LOW], [[8, 19], 0.7], [[10.4, 22.6], 0.5], [[13.8, 22.6], 0.05], [[26, 22.6], 0], [[29, 19], 0], [[29, 15.6], 0.5], [[29, 12], -0.25], [[28, 8.3], 0], [[20, 10.6], 0], [[20, 13.4], -0.5], [[17.6, 16.6], -0.35], [[14, 13.4], -0.45], [[14, 10.4], 0]],
      bridges: [[[33, 5.6], [27, 22.6], 'heights']],
      // A pump track of waves, each a little higher; a box to jump off; waves in the deck.
      humps: [[[26, 8], 2, 0.2], [[23.9, 8], 2, 0.24], [[11.2, 8], 2, 0.22], [[9, 8], 2, 0.27], [[6.8, 8], 2, 0.3], [[29.4, 13], 2.4, 0.2], [[18, 13], 2.6, 0.22], [[31, 3], 1.8, 0.16]],
      leaps: [[[16.6, 16.6], 1.5, 0.42, 1.4]],
      banks: [[[31.4, 3.2], [33, 5.4], 0.22], [[28.2, 22], [29, 19], -0.24], [[4.6, 7.6], [4.6, 3.2], 0.24]],
      pits: [[[23.4, 13], [22, 13]]],
      bowls: [[[14.4, 22.6], [26.6, 22.6], 0.6]],
      flows: [[[14.6, 3], [19, 3], 1.4]],
      loops: [[[19.6, 3], 0.8]],
      // A skater rides from side to side of the half-pipe.
      movers: [{ path: [[22.8, 21], [22.8, 24.2]], period: 170, parts: [{ back: 0, radius: 0.3 }], z: 0.05, swing: 0.74 }],
      pads: [[[12, 3], 'turbo', 'rocket', 'oil'], [[17.6, 13], 'spikes', 'turbo', 'rocket'], [[29, 18.6], 'tape', 'spring', 'turbo'], [[14, 12], 'fan', 'oil', 'bumper']],
      ways: [
        {
          // Down a rail as narrow as a car.
          instead: [2, 3],
          corners: [[11.9, 13, 2], [11.9, 22.6, 2]],
          widths: [[[12, 14.4], 1.6], [[11.9, 16], 0.6], [[11.9, 19], 0.6], [[12.5, 20.6], 1.8]],
          heights: [[[12.2, 14.2], LOW], [[11.9, 19.8], 0.5]],
          open: [[[11.9, 15.4], [11.9, 19.6], 0]]
        },
        // Through the pipe instead of round the box.
        { instead: [6, 9], corners: [[20, 8, 1.4], [20, 10.8, 1.4], [14, 10.8, 1.4], [14, 8, 1.4]], widths: [[[18, 10.8], 0.8], [[16, 10.8], 0.8]] }
      ]
    })
  ],
  makeshift: {
    border: RIM,
    worn: true,
    post: { shape: 'cylinder', w: 0.09, d: 0.09, h: 1.9, colour: 0xb9bfc4, look: 'metal' },
    pennants: [RED, LIME, BLUE, 0xf4f1ea],
    mark: 0xf4f3ee,
    band: LIME,
    loop: { colour: 0xf2a02e, back: 0x2f5fa8 },
    decks: [
      { from: [33, 5.6], to: [33, 11], look: 'concrete', colour: GREY, under: 'solid', ledge: 0.1, panel: 24, rail: BLUE, railLook: 'metal', railHeight: 0.12 },
      { from: [33, 11], to: [23.4, 13], look: 'boards', colour: PLY, under: 'none', ledge: 0.12, thick: 0.1, panel: 12, rail: BLUE, railLook: 'metal', railHeight: 0.16, glass: true },
      { from: [22, 13], to: [8, 14.6], look: 'boards', colour: 0xbf955f, under: 'none', ledge: 0.12, thick: 0.1, panel: 12, rail: RED, railLook: 'metal', railHeight: 0.16, glass: true },
      { from: [8, 14.6], to: [13.8, 22.6], look: 'concrete', colour: GREY, under: 'solid', ledge: 0.1, panel: 24, rail: RED, railLook: 'metal', railHeight: 0.12 },
      { from: [13.8, 22.6], to: [27, 22.6], look: 'concrete', colour: 0xc3c7c9, under: 'solid', ledge: 0.16, panel: 24, rail: 0xd9dee2, railLook: 'metal', railHeight: 0.07 }
    ],
    ways: [
      { border: [], decks: [{ from: [13, 13], to: [11.9, 20.2], look: 'gloss', colour: 0xf2c230, under: 'none', ledge: 0.02, thick: 0.12, panel: 30, bare: true }, { from: [11.9, 20.2], to: [12.1, 21], look: 'concrete', colour: GREY, under: 'solid', ledge: 0.02, panel: 30, bare: true }, { from: [12.1, 21], to: [13.8, 22.6], look: 'concrete', colour: GREY, under: 'prop' }] },
      { border: RIM, worn: true, bare: [{ from: [19.6, 10.8], to: [14.4, 10.8], side: 0 }] }
    ],
    movers: [{ parts: [[...board(RED), ...skater]], tips: true }],
    covers: [{ rect: [15, 10, 19, 11.6], clearance: 0.9, props: [{ shape: 'pipe', x: 17, y: 10.8, z: -0.12, w: 3.6, d: 1.4, h: 1.4, colour: 0xaeb2b4, look: 'concrete' }] }]
  },
  props: [
    // What carries the deck, beside the roads under it.
    ...[[31.2, 11.9], [31.2, 14.1], [27, 11.9], [27, 14.1], [24, 11.9], [24, 14.1]].flatMap(([x, y]): Prop[] => [{ shape: 'box', x: x as number, y: y as number, w: 0.16, d: 0.16, h: DECK - 0.1, colour: 0x8d949b, look: 'metal' }]),
    ...[[17, 12], [17, 14.05], [11, 12], [22, 11.9], [22, 14.1]].map(([x, y]): Prop => ({ shape: 'box', x: x as number, y: y as number, w: 0.16, d: 0.16, h: LOW - 0.1, colour: 0x8d949b, look: 'metal' })),
    // The rail's struts.
    ...[16.2, 18].map((y): Prop => ({ shape: 'box', x: 11.9, y, w: 0.1, d: 0.1, h: y < 17 ? 0.72 : 0.5, colour: 0x8d949b, look: 'metal' })),
    // The launcher: two spinning drums and a light over the lane.
    ...[1.5, 4.5].map((y): Prop => ({ shape: 'box', x: 17.6, y, w: 2.6, d: 0.3, h: 0.36, colour: 0x2b2e33, look: 'gloss' })),
    ...row(3, () => ({ shape: 'cylinder', x: 16.7, y: 1.52, z: 0.36, w: 0.26, d: 0.26, h: 0.12, colour: LIME, look: 'gloss' }), 0.9, 0),
    ...row(3, () => ({ shape: 'cylinder', x: 16.7, y: 4.48, z: 0.36, w: 0.26, d: 0.26, h: 0.12, colour: LIME, look: 'gloss' }), 0.9, 0),
    // Walls with paint, ramps beside the course, boards and helmets left about, benches, bins, lamps, trees.
    ...mural(3, 26.2, 9, 1),
    ...mural(17, 26.2, 11, 3),
    ...quarter(23.6, 18.4, 2.6, PLY),
    ...quarter(6.4, 5.6, 1.1, 0xb58350),
    ...set(board(BLUE), 23.2, 5.6),
    ...set(board(LIME), 5.6, 11.4),
    ...set(board(0x8a4fb0, 1.1), 24.6, 16.2),
    ...[[22.4, 6, RED], [4.8, 11.8, BLUE], [25.8, 15.8, 0xf2c230]].map(([x, y, colour]): Prop => ({ shape: 'sphere', x: x as number, y: y as number, z: -0.12, w: 0.56, d: 0.56, h: 0.56, colour: colour as number, look: 'gloss' })),
    ...[[17, 6.2], [26, 5.6]].flatMap(([x, y]): Prop[] => [
      { shape: 'box', x: x as number, y: y as number, z: 0.42, w: 1.9, d: 0.5, h: 0.08, colour: 0x9a7248, look: 'wood' },
      ...legs([(x as number) - 0.85, (y as number) - 0.2, (x as number) + 0.85, (y as number) + 0.2], 0.42, 0.08, { colour: 0x3b4046, look: 'metal' })
    ]),
    { shape: 'bin', x: 19.2, y: 6.1, w: 0.5, d: 0.5, h: 0.8, colour: 0x3f6f4a },
    ...[[5.6, 14.8], [16.9, 19.2], [31.4, 17.4], [30.6, 5.4]].flatMap(([x, y]): Prop[] => [
      { shape: 'cylinder', x: x as number, y: y as number, w: 0.12, d: 0.12, h: 4.2, colour: 0x3b4046, look: 'metal' },
      { shape: 'box', x: x as number, y: y as number, z: 4.2, w: 1, d: 0.3, h: 0.16, colour: 0xfff3d0, look: 'glow' }
    ]),
    // Music from two boxes.
    ...[31.6, 32.7].flatMap((x): Prop[] => [
      { shape: 'box', x, y: 20.6, w: 0.9, d: 0.7, h: 1.5, colour: 0x24272b, look: 'gloss' },
      ...[0.12, 0.76].map((z): Prop => ({ shape: 'cylinder', axis: 'y', x, y: 20.23, z, w: 0.6, d: 0.06, h: 0.6, colour: 0x565c63, look: 'metal' }))
    ]),
    ...[[1.4, 24, 3.4], [2, 16.4, 2.8], [34.6, 24.6, 3.6], [34.6, 1, 2.6]].map(([x, y, h]): Prop => ({ shape: 'tree', x: x as number, y: y as number, w: (h as number) * 0.6, d: (h as number) * 0.6, h: h as number, colour: 0x6a9a48 }))
  ]
};
