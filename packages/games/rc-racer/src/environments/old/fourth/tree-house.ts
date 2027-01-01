import { layTrack } from '../../../plan';
import type { Vec2 } from '../../../track';
import { beam, row } from '../../things';
import type { BorderItem, Environment, Prop } from '../../types';

/**
 * The layout of 2026-12-27, kept for races saved there; never offered for new races.
 * Tree house: up into the trees and down again. Between roots and under the house to the old oak, one and a half times round its
 * trunk upwards, over a rope bridge that sways, through the tree house, down a slide and over a brook. The road runs over or under
 * itself in four places. Three risks lead off it: through the hollow oak, over a bare branch, and off the balcony onto a trampoline
 * (see docs/design/rc-racer.md §39).
 */
const TOP = 2.8;
const BARK = 0x7d5f42;
const PLANK = 0xc08d56;
const LEAF = 0x4f8a3a;
const ROPE = 0xd8c08a;
/** The oak the road winds round, and the tree that carries the house. */
const OAK: Vec2 = [25, 11.3];
const HOUSE: Vec2 = [9.9, 19.5];
/** The floor of the house [x0, y0, x1, y1]. */
const FLOOR = [4.7, 13.8, 11.8, 23.3] as const;

const WOODS: readonly BorderItem[] = [
  { shape: 'cylinder', axis: 'x', w: 1.3, d: 0.2, h: 0.2, colours: [0x8a6844, 0x6f5236, 0x9a7a55], look: 'wood', often: 6 },
  { shape: 'sphere', w: 0.3, d: 0.3, h: 0.3, colours: [0x9aa08f, 0x8b8f86, 0x7f8a72], look: 'concrete', often: 3 },
  { shape: 'mushroom', w: 0.34, d: 0.34, h: 0.36, colours: [0xd23c3c, 0xc9742e], often: 1 },
  { shape: 'bush', w: 0.44, d: 0.32, h: 0.3, colours: [0x5f9a44, 0x74a84a], often: 1 }
];
/** The crown of a tree: clumps of leaves in two rings and some on top. */
const crown = ([x, y]: Vec2, z: number, r: number): Prop[] =>
  ([[7, 0.7, 0, 0.7], [5, 0.4, 0.42, 0.68], [2, 0.16, 0.8, 0.6]] as const).flatMap(([n, out, up, size], k) =>
    Array.from({ length: n }, (_, i): Prop => {
      const a = (i / n) * 2 * Math.PI + k;
      return { shape: 'bush', x: x + Math.cos(a) * r * out, y: y + Math.sin(a) * r * out, z: z + r * up + (i % 3) * 0.2, w: r * size, d: r * size, h: r * size * 0.74, colour: [LEAF, 0x5f9a3f, 0x68a546][(i + k) % 3] as number };
    })
  );
const pole = (x: number, y: number, z: number, h: number, size = 0.14): Prop => ({ shape: 'box', x, y, z, w: size, d: size, h, colour: 0x8a6844, look: 'wood' });
/** Boards along x or y from one point to another. */
const wall = (x: number, y: number, long: number, along: 'x' | 'y', h: number, z = TOP): Prop => ({ shape: 'box', x: along === 'x' ? x + long / 2 : x, y: along === 'x' ? y : y + long / 2, z, w: along === 'x' ? long : 0.08, d: along === 'x' ? 0.08 : long, h, colour: 0xb07c48, look: 'boards' });

export const TREE_HOUSE_FOURTH: Environment = {
  id: 'tree-house-fourth',
  area: { w: 36, d: 30, h: 0 },
  colours: { sky: 0xa9d3ea, ground: 0x6b9a4a, wall: 0xffffff, barrier: 0x8a5f38, road: 0xa88860, surfaces: { water: 0x5fa8c8 } },
  looks: { ground: 'grass', road: 'earth', barrier: 'wood', stripe: 0x7a5030 },
  scatter: [
    { kind: 'grass', count: 280, colour: 0x5f9442 },
    { kind: 'leaf', count: 90, colour: 0xb98a3a },
    { kind: 'daisy', count: 40, colour: 0xf7f3e2 }
  ],
  backdrop: 'trees',
  tracks: [
    { legacy: true, ...layTrack({
      id: 'tree-house-4',
      width: 2.4,
      gates: 44,
      pace: 0.95,
      base: 'earth',
      layered: true,
      verge: 1.5,
      start: [22, 2.6],
      corners: [
        [13.6, 2.6, 2.2],
        [11.4, 6, 2],
        [3.4, 6, 2.2],
        [3.4, 17.4, 2.2],
        [14, 17.4, 2],
        [14, 8.4, 2],
        [28.5, 8.4, 3.5],
        [28.5, 15.4, 3.5],
        [21.5, 15.4, 3.5],
        [21.5, 8.4, 3.5],
        [28.5, 8.4, 3.5],
        [28.5, 15.4, 3.5],
        [6.6, 15.4, 1.8],
        [6.6, 21.6, 1.8],
        [12.6, 21.6, 1.8],
        [12.6, 27.2, 1.8],
        [20.2, 27.2, 2.2],
        [20.2, 21.6, 2.2],
        [32, 21.6, 2.3],
        [32, 2.6, 2.3]
      ],
      widths: [[[22, 2.6], 3], [[12.4, 4.4], 2.3], [[3.4, 10], 2.6], [[8.6, 17.4], 2], [[14, 12], 2.4], [[19, 8.4], 2], [[19.6, 15.4], 1.8], [[16, 15.4], 1.6], [[12, 15.4], 1.6], [[9, 15.4], 2], [[6.6, 18.5], 2.2], [[10, 21.6], 2], [[16, 27.2], 2], [[20.2, 24], 2.2], [[26, 21.6], 2.8], [[32, 17], 2.8], [[32, 9], 3]],
      // Three roots, up round the oak, level through the trees, down the slide, a ramp before the brook.
      heights: [...[9.2, 10.8, 12.4].flatMap((y): [Vec2, number][] => [[[3.4, y - 0.5], 0], [[3.4, y], 0.13], [[3.4, y + 0.6], 0]]), [[23.6, 8.4], 0], [[20, 15.4], TOP], [[12.6, 22.8], TOP], [[20.2, 24], 0], [[32, 17.4], 0], [[32, 15.4], 0.4], [[32, 15.4], 0]],
      pits: [[[32, 15.4], [32, 14.3]]],
      bowls: [[[12.6, 23.4], [20.2, 24], 0.42]],
      sways: [[[20.4, 15.4], [14.6, 15.4], 0.16, 200]],
      floors: [[[20.6, 15.4], [20.2, 23.8], 'floor']],
      // A tyre swings on its rope across the way.
      movers: [{ path: [[30.7, 8.6], [33.3, 8.6]], period: 230, parts: [{ back: 0, radius: 0.34 }], z: 0.08, swing: 0.45 }],
      pads: [[[17.4, 2.6], 'turbo', 'rocket', 'oil'], [[17, 8.4], 'spikes', 'turbo', 'rocket'], [[6.6, 18.5], 'tape', 'spring', 'turbo'], [[24.6, 21.6], 'fan', 'oil', 'bumper']],
      ways: [
        {
          // Under the winding road and through the hollow oak onto it.
          instead: [5, 7],
          corners: [[14, 11.3, 2.2], [28.5, 11.3, 1.9], [28.5, 15.4, 2.2]],
          widths: [[[17, 11.3], 1.6], [[23, 11.3], 1.05], [[26.2, 11.3], 1.05], [[28.3, 12.4], 1.6]],
          heights: [[[24.4, 11.3], 0], [[27.2, 11.35], 0.36], [[28.5, 12.8], 0.52], [[25, 15.4], 0.84]]
        },
        {
          // Over a branch without anything at its sides instead of through the house.
          instead: [12, 14],
          corners: [[12.6, 15.4, 1.3]],
          widths: [[[12.6, 17], 0.62], [[12.6, 20], 0.62]],
          open: [[[12.6, 16.6], [12.6, 20.6], 0]]
        },
        {
          // Off the balcony, onto the trampoline, and on to the foot of the slide.
          instead: [14, 17],
          corners: [],
          widths: [[[13.7, 21.6], 1.15], [[15, 21.6], 2.2], [[18.2, 21.6], 2.4]],
          heights: [[[13.8, 21.6], TOP], [[13.8, 21.6], 0.13], [[18, 21.6], 0.13], [[18, 21.6], 0]],
          // Beside the trampoline is lawn.
          open: [[[13.9, 21.6], [18.6, 21.6], 0]],
          kicks: [[[17.7, 21.6], 3]],
          floors: [[[11, 21.6], [18.2, 21.6], 'floor']]
        }
      ]
    }) }
  ],
  makeshift: {
    border: WOODS,
    worn: true,
    post: { shape: 'cylinder', w: 0.1, d: 0.1, h: 1.8, colour: 0x8a6844, look: 'wood' },
    pennants: [0xe85a7a, 0xf2c230, 0x5aa0d8, 0xf4f1ea],
    mark: 0xf1e6cf,
    decks: [
      { from: [3.4, 8.6], to: [3.4, 13.1], look: 'earth', colour: 0x9a7a55, under: 'solid', ledge: 0.1, panel: 400 },
      // The winding road in two halves (metres from the start): the upper one lies over the lower one.
      { from: 56.8, to: 74.6, look: 'boards', colour: PLANK, under: 'posts', post: 0x8a6844, ledge: 0.08, thick: 0.07, panel: 7, rail: 0x9a6a3c, railLook: 'wood', railHeight: 0.17 },
      { from: 74.6, to: 95.4, look: 'boards', colour: 0xb58350, under: 'none', ledge: 0.08, thick: 0.07, panel: 7, rail: 0x9a6a3c, railLook: 'wood', railHeight: 0.17, glass: true },
      { from: [20.4, 15.4], to: [14.6, 15.4], look: 'wood', colour: 0xcaa06a, under: 'none', ledge: 0.03, thick: 0.05, panel: 2, bare: true, glass: true, rope: ROPE },
      { from: [14.6, 15.4], to: [12.6, 22.6], look: 'boards', colour: PLANK, under: 'none', ledge: 0.14, thick: 0.08, panel: 8, rail: 0x9a6a3c, railLook: 'wood', railHeight: 0.3, glass: true },
      { from: [12.6, 22.6], to: [20.2, 24], look: 'gloss', colour: 0xd8403a, under: 'none', ledge: 0.05, thick: 0.05, panel: 400, rail: 0xf2c230, railHeight: 0.24 },
      { from: [32, 17.4], to: [32, 15.4], look: 'boards', colour: PLANK, under: 'posts', post: 0x8a6844, ledge: 0.04, thick: 0.05, panel: 4, rail: 0x9a6a3c, railLook: 'wood', railHeight: 0.12 }
    ],
    ways: [
      { border: WOODS, worn: true, bare: [{ from: [23, 11.3], to: [27.2, 11.3], side: 0 }], decks: [{ from: [23, 11.3], to: [25, 15.4], look: 'boards', colour: PLANK, under: 'none', ledge: 0.04, thick: 0.06, panel: 7, rail: 0x9a6a3c, railLook: 'wood', railHeight: 0.17 }] },
      { border: [], decks: [{ from: [14, 15.4], to: [12.6, 21], look: 'wood', colour: 0x6f5236, under: 'none', ledge: 0.02, thick: 0.34, panel: 400, bare: true, glass: true }, { from: [12.6, 21], to: [12.6, 23.4], look: 'wood', colour: 0x6f5236, under: 'prop' }] },
      { border: [], decks: [{ from: [11, 21.6], to: [13.1, 21.6], look: 'boards', colour: PLANK, under: 'prop' }, { from: [13.1, 21.6], to: [13.8, 21.6], look: 'boards', colour: PLANK, under: 'none', ledge: 0.1, thick: 0.08, panel: 8, bare: true }, { from: [13.9, 21.6], to: [18, 21.6], look: 'rubber', colour: 0x23272d, under: 'solid', ledge: 0, panel: 400, bare: true }] }
    ],
    fires: [{ x: 22.4, y: 5.6, z: 0.08, size: 0.42 }],
    movers: [
      {
        still: true,
        hang: { from: [32, 8.6, 4.6], at: 0.72, size: 0.022, colour: ROPE },
        parts: [[{ shape: 'wheel', x: 0, y: 0, w: 0.74, d: 0.24, h: 0.74, colour: 0x24262b }]]
      }
    ],
    covers: [
      // The floor of the house with its joists: a road runs under it.
      {
        rect: FLOOR,
        clearance: TOP - 0.26,
        props: [
          { shape: 'box', x: 9.5, y: 18.5, z: TOP - 0.1, w: 4.5, d: 4.4, h: 0.09, colour: 0xa87744, look: 'boards' },
          { shape: 'box', x: 5.05, y: 18.5, z: TOP - 0.1, w: 0.7, d: 9.5, h: 0.09, colour: 0xa87744, look: 'boards' },
          { shape: 'box', x: 8.3, y: 14.1, z: TOP - 0.1, w: 7, d: 0.6, h: 0.09, colour: 0xa87744, look: 'boards' },
          { shape: 'box', x: 8.1, y: 22.95, z: TOP - 0.1, w: 6.6, d: 0.7, h: 0.09, colour: 0xa87744, look: 'boards' },
          ...row(4, () => ({ shape: 'box', x: 8.25, y: 14.4, z: TOP - 0.26, w: 7.1, d: 0.14, h: 0.16, colour: 0x7a5a3a, look: 'wood' }), 0, 2.75)
        ]
      },
      // Its roof: two slopes of planks, open to the balcony.
      {
        rect: [4.3, 13.4, 9.4, 23.7],
        clearance: TOP + 1.3,
        props: [beam([4.2, 18.55, TOP + 1.35], [6.7, 18.55, TOP + 2.4], 10.4, 0.07, { colour: 0xb5533c, look: 'boards' }), beam([9.4, 18.55, TOP + 1.3], [6.7, 18.55, TOP + 2.4], 10.4, 0.07, { colour: 0xc05a40, look: 'boards' })]
      },
      { rect: [OAK[0] - 4.4, OAK[1] - 4.4, OAK[0] + 4.4, OAK[1] + 4.4], clearance: 5.8, props: crown(OAK, 5.9, 4) },
      { rect: [HOUSE[0] - 3.4, HOUSE[1] - 3.4, HOUSE[0] + 3.4, HOUSE[1] + 3.4], clearance: 5.4, props: crown(HOUSE, 5.5, 3.2) }
    ]
  },
  props: [
    { shape: 'hollow', x: OAK[0], y: OAK[1], w: 3, d: 3, h: 6.8, colour: BARK },
    { shape: 'trunk', x: HOUSE[0], y: HOUSE[1], w: 1.6, d: 1.6, h: 6.4, colour: 0x8a6a4a },
    // Branches that hold the bridge and the house.
    beam([OAK[0] - 0.8, 12.4, 2], [21, 14.2, 2.7], 0.24, 0.24, { colour: BARK, look: 'wood' }),
    beam([HOUSE[0] + 0.5, 19, 1.7], [12.6, 17, 2.45], 0.24, 0.24, { colour: 0x8a6a4a, look: 'wood' }),
    beam([HOUSE[0] - 0.5, 19.4, 1.6], [6.6, 19.6, 2.5], 0.26, 0.26, { colour: 0x8a6a4a, look: 'wood' }),
    ...[[5, 14.1], [5, 19.8], [5, 23], [11.5, 14.1], [11.5, 19.2], [11.4, 23]].map(([x, y]) => pole(x as number, y as number, 0, TOP - 0.1, 0.18)),
    // The house: low walls of planks, posts, a table and a lamp inside.
    wall(4.86, 13.9, 9.4, 'y', 0.62),
    wall(4.86, 13.9, 4.5, 'x', 0.62),
    wall(4.86, 23.24, 4.4, 'x', 0.62),
    wall(7.95, 17.2, 2.7, 'y', 0.5),
    ...[[4.86, 13.95], [4.86, 18.55], [4.86, 23.2], [9.2, 13.95], [9.2, 23.2], [7.95, 17.2], [7.95, 19.9]].map(([x, y]) => pole(x as number, y as number, TOP, 1.45)),
    { shape: 'case', x: 8.6, y: 17.2, z: TOP, w: 0.7, d: 0.3, h: 0.45, colour: 0x3f6f8a, rot: 1.4 },
    { shape: 'carton', x: 8.7, y: 18.5, z: TOP, w: 0.6, d: 0.5, h: 0.45, colour: 0xc49a62, rot: 0.3 },
    // A ladder up to the house, and the frame of the slide.
    ...[-0.24, 0.24].map((o) => beam([2.6, 21 + o, 0], [4.7, 21 + o, TOP], 0.07, 0.07, { colour: 0x9a7a55, look: 'wood' })),
    ...row(8, (i) => ({ shape: 'box', x: 2.75, y: 21, z: 0.2 + i * 0.36, w: 0.06, d: 0.5, h: 0.05, colour: 0x9a7a55, look: 'wood' }), 0.27, 0),
    ...([[11.4, 25.2, 2.3], [12.1, 28.1, 1.95], [16, 28.4, 1.2], [16, 26, 1.2], [20.8, 28.2, 0.5]] as const).map(([x, y, h]): Prop => ({ shape: 'cylinder', x, y, w: 0.1, d: 0.1, h, colour: 0xf2c230, look: 'gloss' })),
    // The padded edge of the trampoline, which lies in the lawn.
    ...[20.22, 22.98].map((y): Prop => ({ shape: 'box', x: 15.95, y, w: 4.3, d: 0.24, h: 0.13, colour: 0x3f7fc0, look: 'fabric' })),
    // The brook with its stones and a plank on the far bank.
    { shape: 'box', x: 33, y: 14.75, z: -0.004, w: 6.2, d: 1.36, h: 0.012, colour: 0x5fa8c8, look: 'water' },
    ...row(9, (i) => ({ shape: 'sphere', x: 30.05 + (i % 2) * 0.1, y: 14.05, z: -0.1, w: 0.36 + (i % 3) * 0.08, d: 0.4, h: 0.4, colour: i % 2 ? 0x9aa08f : 0x868c80, look: 'concrete' }), 0, 0.17),
    ...row(5, (i) => ({ shape: 'sphere', x: 34, y: i % 2 ? 15.5 : 14, z: -0.12, w: 0.4 + (i % 3) * 0.1, d: 0.4, h: 0.4, colour: i % 2 ? 0x9aa08f : 0x868c80, look: 'concrete' }), 0.42, 0),
    // The tree the tyre hangs from.
    { shape: 'trunk', x: 29.2, y: 6.6, w: 0.8, d: 0.8, h: 4.8, colour: BARK },
    beam([29.2, 6.6, 4.1], [33, 9.2, 4.7], 0.2, 0.2, { colour: BARK, look: 'wood' }),
    { shape: 'bush', x: 29, y: 6.2, z: 4.6, w: 2.4, d: 2.2, h: 1.7, colour: 0x5f9a3f },
    // The clearing: a tent, a ring of stones for a fire, stumps to sit on, a ball, a kite, toadstools, bushes and firs.
    beam([17.2, 5.6, 0], [18.3, 5.6, 1.25], 1.9, 0.05, { colour: 0xe58f45, look: 'fabric' }),
    beam([19.4, 5.6, 0], [18.3, 5.6, 1.25], 1.9, 0.05, { colour: 0xd87f38, look: 'fabric' }),
    ...Array.from({ length: 9 }, (_, i): Prop => ({ shape: 'sphere', x: 22.4 + Math.cos(i * 0.7) * 0.5, y: 5.6 + Math.sin(i * 0.7) * 0.5, z: -0.04, w: 0.26, d: 0.26, h: 0.26, colour: 0x8d8f8a, look: 'concrete' })),
    ...[0, 1, 2].map((i): Prop => ({ shape: 'cylinder', axis: 'x', x: 22.4, y: 5.6, z: 0.04, w: 0.7, d: 0.13, h: 0.13, colour: 0x5a4330, look: 'wood', rot: i * 1.05 })),
    ...[[21.2, 6.3], [23.6, 6.2]].map(([x, y]): Prop => ({ shape: 'cylinder', x: x as number, y: y as number, w: 0.6, d: 0.6, h: 0.42, colour: 0x9a7a55, look: 'wood' })),
    ...([[6.6, 9.4, 0.9, 0xd23c3c], [7.6, 10.4, 0.6, 0xd23c3c], [6.2, 11, 0.5, 0xc9742e], [17.6, 13, 0.7, 0xd23c3c], [18.4, 13.6, 0.45, 0xc9742e], [30.6, 25.2, 0.9, 0xd23c3c]] as const).map(([x, y, w, colour]): Prop => ({ shape: 'mushroom', x, y, w, d: w, h: w * 1.1, colour })),
    ...([[8.8, 12.6, 1.6], [11, 9.6, 1.4], [24.6, 25.4, 2.2], [27.2, 18.6, 1.6], [1, 25, 2], [8, 27, 2.4]] as const).map(([x, y, w]): Prop => ({ shape: 'bush', x, y, w, d: w * 0.7, h: w * 0.5, colour: 0x5f9442 })),
    ...([[34.6, 27.6, 3.8], [1.2, 28.4, 4.4], [27.6, 28.2, 4], [5.6, 2, 3.2], [35, 19, 3]] as const).map(([x, y, h]): Prop => ({ shape: 'tree', x, y, w: h * 0.6, d: h * 0.6, h, colour: LEAF })),
    { shape: 'sphere', x: 20.4, y: 10.1, w: 0.5, d: 0.5, h: 0.5, colour: 0xf4f1ea, look: 'gloss' },
    { shape: 'cylinder', axis: 'y', x: 9.2, y: 3.2, w: 0.8, d: 2.4, h: 0.8, colour: 0x8a6844, look: 'wood' }
  ]
};
