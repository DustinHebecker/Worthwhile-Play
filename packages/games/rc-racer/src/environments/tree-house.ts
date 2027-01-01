import { layTrack } from '../plan';
import { beam, row } from './things';
import type { Environment, Prop } from './types';
import { fromRoad, solidOf, strew, winding } from './wild';

/**
 * Tree house in the woods: a forest path over roots and hills. From the top of the highest one a rope bridge leads over the valley, and over
 * the path back, into the tree house; a slide goes down from it. Then deep into the woods, over a brook by a log bridge, under the rope
 * bridge, and home. Two risks: straight up the steep side of the hill, and through a hollow oak (see docs/design/rc-racer.md §42).
 */
const W = 92;
const D = 74;
const TOP = 2.7;
const PLANK = 0xb98a5a;
const ROPE = 0xcbb184;
const BARK = 0x6b4f35;
const OAK = [32.4, 57.3] as const;
/** The way through it runs in this direction. */
const THROUGH = 0.24;
const HOUSE = [46, 41.6] as const;
const BROOK = winding([[96, 54], [84, 53], [74, 55], [66, 53.4], [58, 51], [50, 48.5], [43, 50], [36, 48], [28, 52], [20, 52.5], [10, 47], [-4, 46]]);

const PLAN = layTrack({
  id: 'tree-house-5',
  free: true,
  width: 2.8,
  gates: 60,
  pace: 1,
  base: 'earth',
  off: 'leaves',
  layered: true,
  verge: 6.5,
  land: {
    w: W,
    d: D,
    roll: [{ size: 11, high: 0.75, seed: 31 }, { size: 4.5, high: 0.16, seed: 8 }],
    hills: [
      { at: [82, 33], rx: 15, ry: 14, high: 4.1, top: 0.15 },
      { at: [62, 30], rx: 13, ry: 10, high: -0.9 },
      { at: [18, 20], rx: 13, ry: 9, high: 2.2 },
      { at: [40, 15], rx: 12, ry: 6, high: 1.5 },
      { at: [46, 66], rx: 18, ry: 8, high: 2.3 },
      { at: [14, 62], rx: 10, ry: 9, high: -0.8 }
    ],
    brooks: [{ line: BROOK, half: 0.5, z: -1.55, soft: 2, water: -1.18 }],
    flats: [{ rect: [41, 35, 51, 44], z: -0.2, soft: 4 }]
  },
  start: [22, 8.5],
  corners: [[18, 9, 0], [34, 7, 0], [52, 9, 0], [70, 7, 0], [85, 14, 0], [88, 30, 0], [76, 39, 0], [60, 38, 0], [46, 38, 0], [32, 39, 0], [20, 42, 0], [9, 52, 0], [13, 66, 0], [30, 67, 0], [46, 62, 0], [60, 65, 0], [69, 55, 0], [62, 38, 0], [56, 24, 0], [42, 23, 0], [30, 29, 0], [16, 28, 0], [7, 18, 0]],
  widths: [[0, 3.6], [40, 3], [78, 3.2], [95, 2.3], [113, 2.3], [121, 3], [129, 2.8], [150, 2.4], [170, 3], [196, 2.3], [215, 2.8], [250, 3], [280, 3]],
  open: [[[18.6, 41.4], [15.9, 46.4], 0], [[11.4, 52.6], [64.6, 60.6], 0], [[66.4, 50.6], [78.45, 36.05], 0]],
  humps: [[15, 3.4, 0.2], [18.6, 3.4, 0.22], [22.4, 3.4, 0.2], [174, 4, 0.28], [256, 4, 0.26]],
  leaps: [[47, 3.2, 0.85, 3], [188, 3, 0.7, 3.5], [292, 3, 0.72, 4]],
  ripples: [[58, 65, 0.045, 0.7], [240, 246, 0.05, 0.75]],
  dents: [[34, 0.7, 0.6, -0.12], [36, -0.6, 0.65, -0.12], [162, 0.6, 0.6, 0.18], [165, -0.6, 0.6, 0.2], [183, 0.4, 0.7, -0.12], [223, -0.5, 0.6, -0.12], [226, 0.6, 0.65, -0.13], [266, 0.5, 0.6, 0.18], [269, -0.5, 0.6, 0.18]],
  // From hill to hill: the rope bridge, the platform in the tree, the slide.
  bridges: [
    [[78.4, 36.1], [18.6, 41.4], [[0.04, 3.52], [0.1, 3.7], [0.27, 2.95], [0.435, TOP], [0.668, TOP], [0.727, TOP - 0.1]]],
    [[15.9, 46.4], [11.4, 52.6], 0.25],
    [[64.6, 60.6], [66.4, 50.6], 0.3]
  ],
  sways: [[[74, 37.6], [53, 37.7], 0.13, 210]],
  bowls: [[[36, 38.3], [21, 40.6], 0.4]],
  floors: [[[78.4, 36.1], [18.6, 41.4], 'floor'], [[64.6, 60.6], [66.4, 50.6], 'floor'], [[15.9, 46.4], [11.4, 52.6], 'floor'], [161, 166, 'mud']],
  obstacles: [[28.5, 0.95, 0.3], [205, -0.85, 0.34], [275, 0.9, 0.32]],
  movers: [{ path: [[60, 19.6], [63.5, 25.2]], period: 250, parts: [{ back: 0, radius: 0.34 }], z: 0.1, swing: 0.5 }],
  pads: [[10, 'turbo', 'rocket', 'oil'], [84, 'spikes', 'turbo', 'rocket'], [168, 'tape', 'spring', 'turbo'], [232, 'fan', 'oil', 'bumper']],
  ways: [
    {
      // Straight up the steep side of the hill, and off its edge.
      instead: [4, 5],
      corners: [[77, 15, 0], [80, 27, 0]],
      widths: [[[72, 10.5], 2.6], [[76.4, 15], 1.7], [[79, 26], 1.7], [[78.4, 32.5], 2.6]],
      leaps: [[[78.6, 23.4], 2.4, 0.5, 2.6]],
      dents: [[[77, 17.2], 0.3, 0.5, 0.15], [[78, 20], -0.3, 0.5, 0.16]],
      // From its edge over planks onto the rope bridge.
      bridges: [[[77.4, 33.3], [64, 38.3], [[0.15, 3.4], [0.24, 3.47], [0.32, 3.53], [0.4, 3.58], [0.48, 3.58], [0.58, 3.49], [0.82, 3.235], [0.97, 3.08]]]],
      sways: [[[71, 37.8], [53, 37.7], 0.13, 210]],
      floors: [[[74.5, 12.4], [79, 29.4], 'leaves'], [[77.4, 33.3], [64, 38.3], 'floor']]
    },
    {
      // Through the hollow oak.
      instead: [11, 13],
      corners: [[17, 52.5, 0], [27, 56.2, 0], [37, 58.2, 0]],
      widths: [[[16, 47.6], 2.4], [[24, 54.6], 1.5], [[30, 56.6], 1.15], [[34.8, 57.8], 1.15], [[39.6, 59.4], 2.4]],
      // Off the slide on a branch of its own.
      bridges: [[[31.5, 39.5], [20.7, 44.1], [[0.02, 1.81], [0.4, 0.93], [0.75, 0.15], [0.95, -0.34]]], [[17.9, 48.4], [22.4, 54.6], 0.2]],
      bowls: [[[31.5, 39.5], [22.5, 42.5], 0.4]],
      open: [[[20.7, 44.1], [26.5, 40.6], 0]],
      floors: [[[31.5, 39.5], [20.7, 44.1], 'floor'], [[17.9, 48.4], [22.4, 54.6], 'floor'], [[22.6, 54.7], [38, 58.8], 'leaves']]
    }
  ]
});
const off = fromRoad(PLAN);
const GREENS = [0x3f7a3a, 0x4c8741, 0x5b9146] as const;
const fir = (r: number): Omit<Prop, 'x' | 'y'> => ({ shape: 'fir', w: 2 + r * 1.3, d: 2 + r * 1.3, h: 4.6 + r * 3.4, colour: r > 0.5 ? 0x2c6338 : 0x35703f });
const beech = (r: number, i: number): Omit<Prop, 'x' | 'y'> => ({ shape: 'tree', w: 3 + r * 2, d: 3 + r * 2, h: 4.8 + r * 2.6, colour: GREENS[i % 3] as number });
/** Clear of the clearing with the tree house. */
const wood = (p: Prop): boolean => p.x > 1 && p.y > 1 && p.x < W - 1 && p.y < D - 1 && !(Math.abs(p.x - 46) < 8 && Math.abs(p.y - 40) < 7) && Math.hypot(p.x - OAK[0], p.y - OAK[1]) > 3.6;
const [HX, HY] = HOUSE;
const pole = (x: number, y: number, z: number, h: number, w = 0.14): Prop => ({ shape: 'cylinder', x, y, z, w, d: w, h, colour: 0x8a6844, look: 'wood' });

const PROPS: readonly Prop[] = [
  // The woods.
  ...strew(off, { at: [46, 37], rx: 50, ry: 40, n: 420, seed: 5, clear: 1.85, apart: 2.7, make: (r, i) => (i % 5 === 0 ? beech(r, i) : fir(r)) }).filter(wood),
  ...strew(off, { at: [46, 37], rx: 48, ry: 38, n: 210, seed: 51, clear: 0.9, apart: 2.3, make: (r, i) => (i % 4 === 0 ? { shape: 'rock', w: 0.7 + r, d: 0.6 + r * 0.7, h: 0.5 + r * 0.7, colour: 0x8d9088 } : i % 4 === 1 ? { shape: 'mushroom', w: 0.3 + r * 0.5, d: 0.3 + r * 0.5, h: 0.35 + r * 0.5, colour: r > 0.5 ? 0xd23c3c : 0xc9742e } : { shape: 'bush', w: 0.9 + r, d: 0.8 + r * 0.8, h: 0.5 + r * 0.5, colour: 0x4f8038 }) }).filter(wood),
  ...strew(off, { at: [46, 37], rx: 46, ry: 36, n: 60, seed: 61, clear: 1.2, apart: 5, make: (r) => ({ shape: 'cylinder', axis: 'x', w: 2 + r * 1.6, d: 0.42 + r * 0.2, h: 0.42 + r * 0.2, colour: 0x6b5138, look: 'wood', rot: r * 3 }) }).filter(wood).slice(0, 16),
  ...BROOK.filter((_, i) => i % 3 === 0).map(([x, y], i): Prop => ({ shape: i % 3 ? 'rock' : 'reeds', x, y: y + (i % 2 ? 1.3 : -1.3), w: 0.55 + (i % 3) * 0.2, d: 0.5, h: i % 3 ? 0.4 : 0.9, colour: i % 3 ? 0x8d9088 : 0x6d9a4c })).filter((p) => off(p.x, p.y) > 0.3 && p.x > 1 && p.x < W - 1),
  // The hollow oak, its crown.
  { shape: 'hollow', x: OAK[0], y: OAK[1], w: 3.4, d: 3.4, h: 6.6, colour: BARK, rot: THROUGH },
  ...[[0, 0, 5.6, 5], [1.9, 1.2, 5, 3.4], [-1.9, 0.8, 5.1, 3.4], [0.4, -1.9, 5, 3.2]].map(([x, y, z, w]): Prop => ({ shape: 'bush', x: OAK[0] + (x as number), y: OAK[1] + (y as number), z: z as number, w: w as number, d: w as number, h: 2.4, colour: 0x4c8741 })),
  // The tree house: its trunk, the platform with its posts, a hut, lanterns, a ladder.
  { shape: 'trunk', x: HX, y: HY, w: 1.7, d: 1.7, h: 8, colour: 0x7a5c40 },
  ...[[0, 0.6, 7, 6], [2.6, 1, 6.4, 4], [-2.6, 1.2, 6.5, 4.2], [0.6, 3, 6.4, 3.8]].map(([x, y, z, w]): Prop => ({ shape: 'bush', x: HX + (x as number), y: HY + (y as number), z: z as number, w: w as number, d: w as number, h: 2.8, colour: 0x5b9146 })),
  { shape: 'box', x: 46, y: 41.6, z: TOP + 0.06, w: 9.6, d: 4.4, h: 0.1, colour: 0xa87744, look: 'boards' },
  ...[[41.6, 43.4], [50.4, 43.4], [41.6, 36.2], [50.4, 36.2], [46, 36.2]].map(([x, y]) => pole(x as number, y as number, 0, TOP + 0.1, 0.2)),
  { shape: 'box', x: 49, y: 42.2, z: TOP + 0.16, w: 3, d: 2.6, h: 1.7, colour: 0x8f5b38, look: 'boards' },
  beam([47.2, 42.2, TOP + 1.8], [49, 42.2, TOP + 2.7], 3.2, 0.08, { colour: 0xb5533c, look: 'boards' }),
  beam([50.8, 42.2, TOP + 1.8], [49, 42.2, TOP + 2.7], 3.2, 0.08, { colour: 0xc05a40, look: 'boards' }),
  { shape: 'window', x: 49, y: 40.87, z: TOP + 0.75, w: 0.9, d: 0.08, h: 0.7, colour: 0xffe9b0, look: 'wood' },
  ...row(5, (): Prop => pole(41.3, 43.7, TOP + 0.1, 0.7, 0.07), 2.35, 0),
  { shape: 'box', x: 46, y: 43.75, z: TOP + 0.74, w: 9.6, d: 0.07, h: 0.07, colour: 0x8a6844, look: 'wood' },
  ...[-0.24, 0.24].map((o) => beam([41.9, 46.3 + o * 0, 0], [41.9 + o, 43.8, TOP + 0.3], 0.07, 0.07, { colour: 0x9a7a55, look: 'wood' })),
  { shape: 'sphere', x: 43.4, y: 40, z: TOP + 1, w: 0.26, d: 0.26, h: 0.3, colour: 0xffd98a, look: 'glow' },
  pole(43.4, 40, TOP + 0.1, 0.9, 0.06),
  // Posts of the slide and of the rope bridge; the tree the tyre hangs from; a camp with a tent and a fire.
  ...[[36.2, 37.1, 2.5], [36.5, 40.6, 2.5], [30, 38.1, 1.7], [30.5, 41.4, 1.7], [25, 39.3, 0.9], [25.7, 42.5, 0.9]].map(([x, y, h]): Prop => ({ shape: 'cylinder', x: x as number, y: y as number, w: 0.12, d: 0.12, h: (h as number) + 0.4, colour: 0xf2c230, look: 'gloss' })),
  { shape: 'trunk', x: 57.9, y: 25.9, w: 0.9, d: 0.9, h: 5.4, colour: BARK },
  beam([57.9, 25.9, 4.4], [63, 21.4, 4.9], 0.2, 0.2, { colour: BARK, look: 'wood' }),
  { shape: 'bush', x: 57.5, y: 26.1, z: 5, w: 3, d: 2.8, h: 2, colour: 0x4c8741 },
  beam([33.6, 17.4, 0], [34.8, 17.4, 1.3], 2, 0.05, { colour: 0xe58f45, look: 'fabric' }),
  beam([36, 17.4, 0], [34.8, 17.4, 1.3], 2, 0.05, { colour: 0xd87f38, look: 'fabric' }),
  ...Array.from({ length: 9 }, (_, i): Prop => ({ shape: 'sphere', x: 38.6 + Math.cos(i * 0.7) * 0.5, y: 15.8 + Math.sin(i * 0.7) * 0.5, z: -0.04, w: 0.26, d: 0.26, h: 0.26, colour: 0x8d8f8a, look: 'concrete' })),
  ...[0, 1, 2].map((i): Prop => ({ shape: 'cylinder', axis: 'x', x: 38.6, y: 15.8, z: 0.04, w: 0.7, d: 0.13, h: 0.13, colour: 0x5a4330, look: 'wood', rot: i * 1.05 }))
];

export const TREE_HOUSE: Environment = {
  id: 'tree-house',
  area: { w: W, d: D, h: 0 },
  colours: { sky: 0xa9cfe2, ground: 0x6f7f42, wall: 0xffffff, barrier: 0x7a5636, road: 0x9a7650, surfaces: { floor: 0xa87c4c, mud: 0x5e4230, leaves: 0x8a7440, water: 0x4f8fa8 } },
  looks: { ground: 'leaves', road: 'earth', barrier: 'wood', stripe: 0xf1e6cf },
  scatter: [
    { kind: 'leaf', count: 1000, colour: 0xb5793a },
    { kind: 'grass', count: 800, colour: 0x5f8a3c },
    { kind: 'stone', count: 220, colour: 0x8d8f86 }
  ],
  backdrop: 'trees',
  tracks: [{ ...PLAN, ...solidOf(PROPS.filter((p) => p.shape !== 'hollow'), off), solids: [...(solidOf(PROPS.filter((p) => p.shape !== 'hollow'), off).solids ?? []), ...[1, -1].flatMap((s) => [-0.8, 0, 0.8].map((a): [number, number, number] => [OAK[0] + Math.cos(THROUGH) * a - Math.sin(THROUGH) * s * 1.2, OAK[1] + Math.sin(THROUGH) * a + Math.cos(THROUGH) * s * 1.2, 0.42]))] }],
  makeshift: {
    border: [],
    worn: true,
    post: { shape: 'cylinder', w: 0.1, d: 0.1, h: 1.8, colour: 0x8a6844, look: 'wood' },
    pennants: [0xe85a7a, 0xf2c230, 0x5aa0d8, 0xf4f1ea],
    mark: 0xf1e6cf,
    obstacles: [0, 1, 2].map((i): readonly Prop[] => (i === 1 ? [{ shape: 'cylinder', x: 0, y: 0, w: 0.66, d: 0.66, h: 0.46, colour: 0x8a6844, look: 'wood' }] : [{ shape: 'rock', x: 0, y: 0, w: 0.66, d: 0.6, h: 0.6, colour: 0x8d9088 }])),
    decks: [
      { from: [78.4, 36.1], to: [53, 37.7], look: 'wood', colour: 0xcaa06a, under: 'none', ledge: 0.03, thick: 0.05, panel: 2, bare: true, glass: true, rope: ROPE },
      { from: [53, 37.7], to: [37, 38.2], look: 'boards', colour: PLANK, under: 'none', ledge: 0.4, thick: 0.09, panel: 8, rail: 0x9a6a3c, railLook: 'wood', railHeight: 0.3, glass: true },
      { from: [37, 38.2], to: [18.6, 41.4], look: 'gloss', colour: 0xd8403a, under: 'none', ledge: 0.05, thick: 0.05, panel: 400, rail: 0xf2c230, railHeight: 0.24 },
      { from: [15.9, 46.4], to: [11.4, 52.6], look: 'wood', colour: 0x8a6844, under: 'none', ledge: 0.06, thick: 0.26, panel: 3, rail: 0x6b4f35, railLook: 'wood', railHeight: 0.2 },
      { from: [64.6, 60.6], to: [66.4, 50.6], look: 'wood', colour: 0x8a6844, under: 'none', ledge: 0.06, thick: 0.26, panel: 3, rail: 0x6b4f35, railLook: 'wood', railHeight: 0.2 }
    ],
    fires: [{ x: 38.6, y: 15.8, z: 1.4, size: 0.42 }],
    movers: [{ still: true, hang: { from: [61.8, 22.6, 4.6], at: 0.72, size: 0.022, colour: ROPE }, parts: [[{ shape: 'wheel', x: 0, y: 0, w: 0.74, d: 0.24, h: 0.74, colour: 0x24262b }]] }],
    ways: [{ border: [], decks: [{ from: [77.4, 33.3], to: [64, 38.3], look: 'wood', colour: 0xcaa06a, under: 'none', ledge: 0.03, thick: 0.05, panel: 2, bare: true }] }, { border: [], decks: [{ from: [31.5, 39.5], to: [20.7, 44.1], look: 'gloss', colour: 0xd8403a, under: 'none', ledge: 0.05, thick: 0.05, panel: 400, rail: 0xf2c230, railHeight: 0.24 }, { from: [17.9, 48.4], to: [22.4, 54.6], look: 'wood', colour: 0x7a5c40, under: 'none', ledge: 0.05, thick: 0.3, panel: 400, bare: true }] }]
  },
  props: PROPS
};
