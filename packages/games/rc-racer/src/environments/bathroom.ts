import { layTrack } from '../plan';
import { TUB_INSIDE } from '../gfx/rooms';
import { basket, bathtub, brush, JET, shower, STEEL, washer, washStand, WHITE } from './bath-things';
import { BATHROOM_THIRD } from './old/third/bathroom';
import { box } from './room-things';
import { legs, row } from './things';
import type { Environment, Prop } from './types';
import { fromRoad, solidOf, strew } from './wild';

/**
 * A bathroom as wide as a toy car sees it (owner, 2027-01-01), and the only place with running water: past the washing machine, through
 * the flooded tray of the shower under its jets, over the folds of the bath mat, up a board onto the rim of a tub on feet and down into
 * it, with the current past the ducks, up its far end and off it onto a heap of towels, round the toilet and home under the wash stand,
 * through a slit in its curtain. Two risks: under the tub, where nobody has swept, and through a laundry basket that has fallen over
 * (see docs/design/rc-racer.md §46).
 */
const [W, D] = [76, 52];
/** The tub: middle, length, width, underside, rim. */
const TUB = { x: 39, y: 43, w: 25, d: 6.8, up: 1.25, rim: 3.05 } as const;
const FLOOR = TUB.up + (TUB.rim - TUB.up) * TUB_INSIDE.floor;
const STAND = { x: 7.9, y: 13.6, wide: 11.6, long: 10.4, high: 5.4, gap: 2.8 } as const;
const BASKET = { x: 67.95, y: 27.6, long: 6.6, d: 3.4 } as const;
const SHOWER = { x: 67.4, y: 10.6 } as const;
/** The road runs straight through the tub: the metre of a place by its x. Where the board begins, the slopes of the tub, and its far rim. */
const at = (x: number): number => 157.6 - x;
const HALF = TUB.w / 2;
const [UP, IN, LOW, RISE, OUT, EDGE] = [at(61), at(TUB.x + HALF * TUB_INSIDE.rim), at(TUB.x + HALF * TUB_INSIDE.foot), at(TUB.x - HALF * TUB_INSIDE.foot), at(TUB.x - HALF * TUB_INSIDE.rim), at(TUB.x - HALF - 0.1)];
const mark = (m: number): number => (m - UP) / (EDGE - UP);

const PLAN = layTrack({
  id: 'bathroom-5',
  free: true,
  width: 3.4,
  gates: 48,
  pace: 1,
  base: 'tiles',
  off: 'tiles',
  layered: true,
  verge: 5,
  land: {
    w: W,
    d: D,
    hills: [
      // Folds of the bath mat, the heap of towels where one comes off the tub, a flannel, a wet towel by the machine.
      { at: [58.6, 24.6], rx: 6, ry: 2.4, high: 0.6 },
      { at: [55.6, 29.4], rx: 7, ry: 2.2, high: 0.8 },
      { at: [58.6, 33.6], rx: 5.4, ry: 2, high: 0.55 },
      { at: [17.6, 42.6], rx: 7, ry: 5.4, high: 1.5, top: 0.3 },
      { at: [33, 11.4], rx: 5, ry: 4, high: 0.7 },
      { at: [21, 30], rx: 4, ry: 3.4, high: 0.5 },
      // Where the floor has sunk water stands.
      { at: [47, 15.4], rx: 7, ry: 5, high: -0.34 },
      { at: [31, 22.6], rx: 6, ry: 5, high: -0.3 }
    ],
    flats: [{ rect: [61, 4.6, 73.6, 16], z: -0.34, soft: 1.6 }],
    waters: [{ rect: [59, 3, 75, 18], z: -0.25 }, { rect: [38, 8, 56, 22], z: -0.2 }, { rect: [24, 16, 38, 29], z: -0.19 }],
    patches: [
      { at: [56, 29], rx: 10, ry: 8, surface: 'carpet' },
      { at: [17.6, 42.6], rx: 7.4, ry: 5.8, surface: 'carpet' },
      { at: [33, 11.4], rx: 5.4, ry: 4.2, surface: 'carpet' }
    ]
  },
  start: [17, 5.8],
  corners: [[15, 5.6, 0], [24, 6.6, 0], [32.6, 11, 0], [43, 15.6, 0], [52.6, 12.6, 0], [61, 8, 0], [69.4, 9.6, 0], [68, 18.4, 0], [61, 24.2, 0], [56.6, 29, 0], [59, 34.8, 0], [66, 36.4, 0], [66, 43, 0], [56, 43, 0], [46, 43, 0], [34, 43, 0], [22, 43, 0], [13.4, 42.4, 0], [9.4, 36.4, 0], [13.4, 30.4, 0], [23, 30, 0], [32.4, 28, 0], [32, 21, 0], [23, 19.6, 0], [14, 24.4, 0], [7.8, 22, 0], [7.6, 15.6, 0], [7.6, 10, 0], [8.4, 5.4, 0]],
  widths: [[0, 4.2], [40, 3.8], [52, 3.4], [190, 3.6], [202, 2.3], [218, 2.3], [224, 3.8]],
  // The tub has sides.
  open: [[EDGE, UP, 0]],
  humps: [[10, 1.4, 0.1], [14, 1.4, 0.1]],
  bridges: [[UP, EDGE, [[mark(IN - 0.7), TUB.rim + 0.1], [mark(IN), TUB.rim + 0.1], [mark(LOW), FLOOR + 0.04], [mark(RISE), FLOOR + 0.04], [mark(OUT), TUB.rim + 0.1], [0.999, TUB.rim + 0.16]]]],
  // The current in the tub, and the whirl over its drain.
  flows: [[LOW, RISE - 1, 1.4]],
  whirls: [{ x: 32.6, y: 43, r: 1.4, spin: 1, pull: 0.5 }],
  floors: [[IN, LOW, 'tiles'], [LOW, RISE, 'water']],
  obstacles: [[36, -1.3, 0.5], [189, 1.3, 0.45]],
  movers: [
    { path: [[35.4, 41.6], [43.6, 41.9]], period: 900, parts: [{ back: 0, radius: 0.5 }], z: FLOOR },
    { path: [[44.4, 44.4], [36.6, 44.2]], period: 780, parts: [{ back: 0, radius: 0.4 }], z: FLOOR },
    { path: [[64.4, 8], [70, 11]], period: 420, parts: [{ back: 0, radius: 0.95 }], soft: 'water' },
    { path: [[70.6, 8.2], [66.6, 13.6]], period: 560, phase: 90, parts: [{ back: 0, radius: 0.95 }], soft: 'water' }
  ],
  pads: [[8, 'turbo', 'rocket', 'oil'], [50, 'spikes', 'turbo', 'rocket'], [84, 'tape', 'spring', 'turbo'], [160, 'fan', 'oil', 'bumper']],
  ways: [
    {
      // Between the feet of the tub: dark, and dusty.
      instead: [12, 16],
      corners: [[64, 39.4, 0], [57.6, 37.4, 0], [50.4, 41.4, 0], [43, 43.6, 0], [36, 42, 0], [29.6, 43, 0], [21.4, 38.6, 0]],
      widths: [[[53, 40], 2], [[40, 42.8], 1.7], [[28, 41.8], 2]],
      // Fluff lies there in balls and in drifts.
      obstacles: [[[45, 42.9], 0.5, 0.3], [[36, 42.2], -0.5, 0.3]],
      floors: [[[51, 41], [44, 43], 'dust'], [[44, 43], [35, 42.3], 'sand'], [[35, 42.3], [28, 41.8], 'dust']]
    },
    {
      // Through the basket, over what has fallen out of it.
      instead: [8, 10],
      corners: [[68.4, 24.6, 0], [67.8, 30, 0], [67.6, 34, 0]],
      widths: [[[67.6, 23.6], 2], [[67.2, 31.6], 2]],
      obstacles: [[[67.3, 29.2], 0.55, 0.3]],
      humps: [[[67.3, 25.4], 1.4, 0.14], [[67.3, 28], 1.6, 0.18], [[67.2, 30.4], 1.4, 0.12]],
      floors: [[[67.9, 22], [67.3, 33.4], 'carpet'], [[67.3, 33.4], [66.6, 36], 'water']]
    }
  ]
});
const off = fromRoad(PLAN);

const BATH = bathtub(TUB.x, TUB.y, TUB.w, TUB.d, TUB.up, TUB.rim);
const BASIN = washStand(STAND.x, STAND.y, STAND.wide, STAND.long, STAND.high, STAND.gap, 0x6f9fc4);
const WICKER = basket(BASKET.x, BASKET.y, 0, BASKET.long, BASKET.d);
const duck = (x: number, y: number, w: number, rot: number, z = 0): Prop => ({ shape: 'duck', x, y, z, w, d: w * 0.8, h: w, colour: 0xf4d03f, rot });
const bottle = (x: number, y: number, h: number, colour: number, z = 0): Prop => ({ shape: 'bottle', x, y, z, w: h * 0.44, d: h * 0.34, h, colour });

/** Along the south wall: the washing machine with what waits for it, a heater with towels; the shower in its corner. */
const WET: readonly Prop[] = [
  ...washer(38, 4, 7.4, 8.4), box(38, 3.8, 8.4, 3, 2, 1.6, { colour: 0xf2c230, look: 'gloss' }), bottle(35.4, 3.6, 2.6, 0x3f7fc0, 8.4),
  ...[[45, 4.6, 0xd9534f, 0.4], [47, 3.4, 0x8a6fb0, 1.2], [46.4, 6, 0xf4f1ea, 2], [44.6, 2.8, 0x5aa469, 0]].map(([x, y, colour, rot]): Prop => ({ shape: 'heap', x: x as number, y: y as number, w: 2.6, d: 2.2, h: 1, colour: colour as number, look: 'fabric', rot: rot as number })),
  ...shower(SHOWER.x, SHOWER.y, 11), box(58.6, 3, 0, 0.16, 5.4, 10, { colour: 0xd3e8ee, look: 'glass' }), box(58.6, 15.4, 0, 0.16, 5.6, 10, { colour: 0xd3e8ee, look: 'glass' }), ...[0.3, 5.7, 12.6, 18.2].map((y) => box(58.6, y, 0, 0.3, 0.3, 10.2, STEEL)), box(58.6, 9.2, 10, 0.3, 18.2, 0.3, STEEL),
  bottle(73.6, 3, 3.4, 0x5aa469), bottle(73.8, 5, 2.8, 0xf0a03c), bottle(72, 2.4, 3, 0x7b5ea7), box(73.4, 15.8, 0, 2, 1.3, 0.7, { colour: 0xf3d9e0, look: 'gloss' }), duck(62.2, 14.4, 1.6, 0.6),
  ...row(12, () => box(3.6 + 11, 0.5, 2, 0.5, 0.5, 6, WHITE), 0.9, 0), box(18, 1, 5.4, 5, 0.3, 3.4, { colour: 0xe58f65, look: 'fabric' })
];
/** In the corner behind the towels and on the floor of the room. */
const DRY: readonly Prop[] = [
  { shape: 'toilet', x: 5.2, y: 47, w: 7.4, d: 4.8, h: 7, ...WHITE, rot: 0 }, { shape: 'cylinder', x: 2, y: 41.6, w: 1.5, d: 1.5, h: 2.2, colour: 0x8fc1c9, look: 'gloss' }, { shape: 'cylinder', x: 2, y: 41.6, z: 2, w: 0.24, d: 0.24, h: 3, ...WHITE },
  ...[[2.2, 31.4, 0], [3.9, 31.6, 0], [3, 33, 0], [3, 32, 1.5]].map(([x, y, z]): Prop => ({ shape: 'roll', x: x as number, y: y as number, z: z as number, w: 1.7, d: 1.7, h: 1.5, colour: 0xf8f6f0 })),
  box(45.6, 27, 0, 4.8, 4.2, 0.5, { colour: 0xf1f3f4, look: 'gloss' }, 0.2), box(45.4, 28.2, 0.5, 2.2, 0.9, 0.04, { colour: 0x24272b, look: 'glass' }, 0.2),
  ...legs([40.4, 20, 45, 24], 3.6, 0.4, { colour: 0xa8744a, look: 'wood' }), box(42.7, 22, 3.6, 5, 4.4, 0.3, { colour: 0xb98a58, look: 'wood' }), { shape: 'towel', x: 42.4, y: 22, z: 3.9, w: 3, d: 2.2, h: 1.4, colour: 0xffffff },
  duck(39.4, 33.6, 3, -2.2), duck(36.6, 35.2, 1.5, 0.4), ...brush(23.4, 12.4, 0.5, 0xd9534f), ...brush(49.6, 20.6, 2.3, 0x3f7fc0), ...brush(26.6, 36, -0.3, 0x5aa469),
  box(50.4, 36.8, 0, 2.4, 1.5, 0.9, { colour: 0xf2cf45, look: 'fabric' }, 0.5), bottle(33.4, 35, 3.2, 0x3aa6a0), { shape: 'cylinder', axis: 'x', x: 30.6, y: 34.2, z: 0, w: 3, d: 0.8, h: 0.8, colour: 0xd9534f, look: 'gloss', rot: 0.6 },
  { shape: 'cylinder', x: 72.6, y: 44.6, w: 3.4, d: 3.4, h: 4.4, ...STEEL }, { shape: 'cylinder', x: 72.6, y: 44.6, z: 4.4, w: 3.5, d: 3.5, h: 0.3, colour: 0x2b2e33, look: 'gloss' },
  // What has slid out of the basket.
  ...[[70.6, 32.4, 0x7fb7d9, 0.3], [72.8, 26.4, 0xe58f65, 1], [70.4, 23.6, 0xf4f1ea, 2]].map(([x, y, colour, rot]): Prop => ({ shape: 'heap', x: x as number, y: y as number, w: 2.4, d: 2, h: 0.9, colour: colour as number, look: 'fabric', rot: rot as number })),
  ...strew(off, { at: [38, 27], rx: 33, ry: 20, n: 34, seed: 19, clear: 0.9, apart: 5, make: (r, i) => i % 3 ? { shape: 'sphere', w: 0.5 + r * 0.7, d: 0.5 + r * 0.7, h: 0.3 + r * 0.5, colour: 0xffffff, look: 'glass' } : { shape: 'cylinder', axis: 'x', w: 1.8, d: 0.12, h: 0.12, colour: [0x7fb7d9, 0xe06a8f, 0x7fbf9a][(i / 3) % 3] as number, look: 'gloss', rot: r * 3 } }).filter((p) => p.x > 15 && p.y < 38)
];
/** The walls: a mirror over the wash stand, windows, a door, a shelf behind the tub with bottles. */
const ROOM: readonly Prop[] = [
  box(0.1, STAND.y, 8, 0.16, 9, 6, { colour: 0xbfd4dc, look: 'glass' }), { shape: 'window', x: 24, y: D - 0.1, z: 7, w: 9, d: 0.16, h: 5.4, colour: 0xeef8fd, look: 'gloss' }, { shape: 'window', x: W - 0.1, y: 30, z: 7, w: 0.16, d: 9, h: 5.4, colour: 0xeef8fd, look: 'gloss' }, box(0.1, 27, 0, 0.16, 6, 12, { colour: 0xf4f1ea, look: 'wood' }),
  box(42, 50.6, 5, 16, 2.4, 0.3, { colour: 0xb98a58, look: 'wood' }), ...row(8, (i) => bottle(35.6, 50.6, 2 + (i % 3) * 0.5, [0x5aa469, 0xf0a03c, 0x7b5ea7, 0x3aa6a0][i % 4] as number, 5.3), 1.8, 0)
];
/** The water and the foam in the tub: with the tub out of the way of who drives under it. */
const FOAM: readonly Prop[] = [
  box(TUB.x, TUB.y, FLOOR + 0.02, 15.6, 4.1, 0.03, { colour: 0x7fc8e0, look: 'water' }), { shape: 'cylinder', x: 32.6, y: 43, z: FLOOR + 0.05, w: 0.9, d: 0.9, h: 0.02, ...STEEL },
  ...row(12, (i): Prop => ({ shape: 'sphere', x: 33, y: i % 2 ? 40.8 : 45.2, z: FLOOR + 0.1, w: 0.7 + (i % 3) * 0.2, d: 0.7 + (i % 3) * 0.2, h: 0.7 + (i % 3) * 0.16, colour: 0xffffff, look: 'gloss' }), 1.1, 0)
];
const PROPS: readonly Prop[] = [...WET, ...DRY, ...ROOM, ...BATH.feet, ...BASIN.walls, ...WICKER.walls];

export const BATHROOM: Environment = {
  ...BATHROOM_THIRD,
  id: 'bathroom',
  area: { w: W, d: D, h: 15 },
  colours: { ...BATHROOM_THIRD.colours, ground: 0xc6d9dc, wall: 0xcfe3e8, road: 0x6d9db0, surfaces: { ...BATHROOM_THIRD.colours.surfaces, tiles: 0xc6d9dc, water: 0x5fb4d6, carpet: 0xe7a9b4, dust: 0x8f8d88, sand: 0x7f7c76 } },
  // Fluff.
  unnamed: ['sand'],
  looks: { ...BATHROOM_THIRD.looks, wall: 'tiles', road: 'tiles', surfaces: { ...BATHROOM_THIRD.looks.surfaces, carpet: 'carpet', tiles: 'tiles' } },
  tracks: [{ ...PLAN, slides: true, ...solidOf(PROPS, off, 7, true) }],
  makeshift: {
    border: [],
    worn: true,
    covers: [{ ...BATH.cover, props: [...BATH.cover.props, ...FOAM] }, BASIN.cover, WICKER.cover],
    post: { shape: 'cylinder', w: 0.16, d: 0.16, h: 3, colour: 0xe06a8f, look: 'gloss' },
    pennants: [0x7fb7d9, 0xf4f1ea, 0xe58f65, 0x8a6fb0, 0x7fbf9a],
    mark: 0x3b6f86,
    movers: [{ parts: [[duck(0, 0, 1, 0)]] }, { parts: [[duck(0, 0, 0.8, 0)]] }, { still: true, parts: [JET] }, { still: true, parts: [JET] }],
    decks: [
      { from: UP, to: IN, look: 'boards', colour: 0xb98a58, under: 'none', ledge: 0.06, thick: 0.12, panel: 12, rail: 0x9a6b43, railLook: 'wood', railHeight: 0.16 },
      // Towels hang over the rim at both ends: so one sees the slope, white on white.
      { from: IN, to: LOW, look: 'fabric', colour: 0x5f9fc8, under: 'none', ledge: 0.02, thick: 0.05, panel: 400, bare: true, glass: true },
      { from: LOW, to: RISE, look: 'gloss', colour: 0xf7f7f5, under: 'none', ledge: 0.02, thick: 0.05, panel: 400, bare: true, glass: true },
      { from: RISE, to: EDGE, look: 'fabric', colour: 0xe58f65, under: 'none', ledge: 0.02, thick: 0.05, panel: 9, bare: true, glass: true }
    ],
    obstacles: [[{ shape: 'sphere', x: 0, y: 0, w: 1, d: 1, h: 1, colour: 0xf2cf45, look: 'fabric' }], [duck(0, 0, 0.96, 0.8)], ...[0xa9a7a0, 0xb5b2aa, 0xf4f1ea].map((colour): Prop[] => [{ shape: 'sphere', x: 0, y: 0, w: 0.6, d: 0.6, h: 0.5, colour, look: 'straw' }])],
    ways: [{ border: [], decks: [] }, { border: [], decks: [] }]
  },
  props: PROPS
};
