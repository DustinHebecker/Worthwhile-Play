import { layTrack } from '../plan';
import { cases, chimney, chest, clock, den, dummy, globe, gramophone, lamp, mirror, rocker, wardrobe } from './attic-things';
import { ATTIC_THIRD } from './old/third/attic';
import { box } from './room-things';
import { beam, legs, placed, row } from './things';
import type { Environment, MoverLook, Prop } from './types';
import { fromRoad, solidOf, strew } from './wild';

/**
 * An attic as long as the house (owner, 2027-01-01). Over old furniture under dust sheets, round by the leaky corner of the roof, through a
 * wardrobe between the coats, up a heap of suitcases onto the tie beam, along it past the pendulum of a clock, off its end onto a pile of
 * mattresses, and back over rolled-up carpets and floor boards that have sunk. Two risks: through a den of blankets, and straight through
 * the chimney, whose soot doors stand open (see docs/design/rc-racer.md §46).
 */
const [W, D] = [80, 44];
/** Height of the tie beam. */
const TOP = 3.2;
const ROBE = { x: 46, y: 8.4, deep: 8, wide: 13, high: 9.4, lane: 2.5 } as const;
const DEN = { x: 12.9, y: 22.4, long: 9.6, wide: 4.4, high: 2.7 } as const;
const STACK = { x: 65.6, y: 14.1, wide: 6.4, long: 5.4, high: 14, gap: 2.4, up: 1.5 } as const;
/** The beam runs straight against x: the metre of a place on it. Where the suitcases begin, where they end, where the beam breaks off. */
const at = (x: number): number => 222.4 - x;
const [UP, LEVEL, EDGE] = [at(61), at(51.4), at(31.4)];
const mark = (m: number): number => (m - UP) / (EDGE - UP);
/** Where the pendulum swings across it. */
const SWING = 45;

const PLAN = layTrack({
  id: 'attic-5',
  free: true,
  width: 3.2,
  gates: 56,
  pace: 0.96,
  base: 'floor',
  off: 'floor',
  layered: true,
  verge: 5,
  land: {
    w: W,
    d: D,
    hills: [
      // Furniture under dust sheets; the pile of mattresses; where the floor has sunk.
      { at: [42, 39], rx: 6, ry: 4, high: 1.1 },
      { at: [31, 35.4], rx: 5, ry: 4, high: 0.8 },
      { at: [25, 21.8], rx: 5, ry: 4, high: 1.4, top: 0.3 },
      { at: [17, 37.6], rx: 4, ry: 3.4, high: 0.5 },
      { at: [7, 29], rx: 5, ry: 5, high: -0.36 },
      { at: [56, 26], rx: 6, ry: 4, high: -0.3 },
      { at: [27, 11], rx: 6, ry: 4, high: 0.6 }
    ],
    waters: [{ rect: [1, 23, 12, 35], z: -0.24 }],
    patches: [
      { at: [42, 39], rx: 6.4, ry: 4.2, surface: 'carpet' }, { at: [31, 35.4], rx: 5.4, ry: 4.2, surface: 'carpet' }, { at: [17, 37.6], rx: 4.4, ry: 3.6, surface: 'carpet' },
      { at: [25, 21.8], rx: 5.4, ry: 4.4, surface: 'carpet' }, { at: [57, 27.2], rx: 9, ry: 3.4, surface: 'grass', square: true }, { at: [66, 36], rx: 8, ry: 4.6, surface: 'tiles' }, { at: [27, 11], rx: 6, ry: 4, surface: 'carpet' }
    ]
  },
  start: [60, 37.8],
  corners: [[61, 38.4, 0], [51, 35.2, 0], [40, 40.4, 0], [28, 33.6, 0], [15, 39.4, 0], [6.4, 32, 0], [8, 22, 0], [7, 13, 0], [15, 5.6, 0], [25, 13.6, 0], [35, 7.6, 0], [46, 8.4, 0], [56, 8.2, 0], [69, 6.6, 0], [74, 14.4, 0], [71, 21.6, 0], [62, 21.6, 0], [52, 21.6, 0], [42, 21.6, 0], [32, 21.4, 0], [23.4, 21.8, 0], [22, 28.4, 0], [30, 31, 0], [41, 29, 0], [52, 26, 0], [63, 28.8, 0], [73.6, 28, 0], [74, 37.4, 0]],
  widths: [[0, 4], [20, 3.4], [46, 3.2], [100, 3.2], [106, 2.4], [118, 2.4], [124, 3.4], [148, 3.2], [158, 2.8], [168, 2.3], [188, 2.3], [194, 3.6], [204, 3.2], [254, 3.6]],
  // Nothing at the sides of the beam.
  open: [[LEVEL, UP, 0]],
  humps: [[210, 1.7, 0.2], [214, 1.7, 0.24], [218, 1.7, 0.2], [72, 1.4, 0.1], [75, 1.4, 0.1]],
  ripples: [[242, 250, 0.035, 0.7]],
  dents: [[9, 0.8, 0.6, -0.1], [222, -0.7, 0.6, -0.1], [226, 0.6, 0.6, -0.1]],
  bridges: [[UP, EDGE, [[mark(LEVEL), TOP], [0.95, TOP], [0.999, TOP + 0.1]]]],
  // Dust, nuts laid out to dry, sawdust between the joists.
  floors: [[0, 14, 'dust'], [24, 41, 'gravel'], [62, 84, 'gravel'], [108, 117, 'carpet'], [124, 142, 'gravel'], [142, 152, 'dust'], [209, 219, 'carpet'], [222, 240, 'sand'], [240, 262, 'dust']],
  obstacles: [[229, 1.1, 0.42], [96, -1.2, 0.4]],
  movers: [{ path: [[SWING, 19.4], [SWING, 23.8]], period: 230, parts: [{ back: 0, radius: 0.42 }], z: TOP + 0.08, swing: 0.5 }],
  pads: [[6, 'turbo', 'rocket', 'oil'], [84, 'spikes', 'turbo', 'rocket'], [144, 'tape', 'spring', 'turbo'], [206, 'fan', 'oil', 'bumper']],
  ways: [
    {
      // Through the den, over the cushions in it.
      instead: [4, 8],
      corners: [[13, 38, 0], [12, 30, 0], [13.6, 22.4, 0], [12, 15, 0], [11, 7, 0]],
      widths: [[[12.3, 30.4], 2.2], [[13, 22.4], 2], [[12.2, 14.6], 2.2]],
      humps: [[[13.1, 24.4], 1.6, 0.2], [[13, 21], 1.6, 0.24]],
      obstacles: [[[13.1, 26], 0.55, 0.34], [[13.1, 18.8], -0.55, 0.34]],
      floors: [[[12.4, 30.4], [13, 22], 'sand'], [[13, 22], [12.2, 14.6], 'carpet']]
    },
    {
      // Through the chimney: soot on the floor, no light.
      instead: [13, 15],
      corners: [[64.6, 7.2, 0], [66, 11.6, 0], [65.5, 17, 0], [64.4, 21.2, 0]],
      widths: [[[62.4, 9.3], 2.2], [[65.6, 13], 1.7], [[65.4, 17.2], 1.7], [[64.2, 20], 2.2]],
      floors: [[[65.4, 11.2], [65.3, 18.4], 'mud']]
    }
  ]
});
const off = fromRoad(PLAN);

const COATS = wardrobe(ROBE.x, ROBE.y, ROBE.deep, ROBE.wide, ROBE.high, ROBE.lane);
const TENT = den(DEN.x, DEN.y, DEN.long, DEN.wide, DEN.high);
const FLUE = chimney(STACK.x, STACK.y, STACK.wide, STACK.long, STACK.high, STACK.gap, STACK.up);
const LUGGAGE = cases([61, 21.6], [50.4, 21.6], TOP - 0.1, 2.5);
const oak = { colour: 0x7a5636, look: 'wood' } as const;
const carton = (x: number, y: number, w: number, h: number, rot: number, z = 0): Prop => ({ shape: 'carton', x, y, z, w, d: w * 0.8, h, colour: [0xc49a62, 0xb58750, 0xcaa36d][Math.round(x + y) % 3] as number, rot });
const suitcase = (x: number, y: number, rot: number, i: number, z = 0): Prop => ({ shape: 'case', x, y, z, w: 3, d: 0.9, h: 2, colour: [0x8a4a32, 0x4f6a52, 0x3f5672, 0xa8763e][i % 4] as number, rot });

/** What carries the roof and the tie beam: rafters, posts, struts. */
const FRAME: readonly Prop[] = [
  ...[6, 16, 26, 36, 56, 70].flatMap((x) => [beam([x, 0.2, 5.6], [x, 13, 13.6], 0.5, 0.6, oak), beam([x, D - 0.2, 5.6], [x, D - 13, 13.6], 0.5, 0.6, oak)]),
  ...[49.6, 34.4].flatMap((x) => [box(x, 21.6, 0, 0.7, 0.7, TOP - 0.7, oak), ...[-1, 1].map((e) => beam([x + e * 0.2, 21.6, 1.2], [x + e * 1.9, 21.6, TOP - 0.7], 0.4, 0.4, oak))]),
  ...clock(SWING, 17.4, 11.6), beam([SWING, 18, 10.3], [SWING, 21.8, 10.3], 0.3, 0.3, oak)
];
/** Along the walls and between the roads: what nobody wanted to throw away. */
const JUNK: readonly Prop[] = [
  ...chest(29.4, 3, 6, 2.6, 4, 0x8a5a34), ...globe(28, 3, 4), ...row(3, (i) => ({ shape: 'books', x: 31, y: 3, z: 4, w: 1.4, d: 1.8, h: 1 + (i % 2) * 0.3, colour: 0x3e7cb1 }), 0, 0).slice(0, 1), ...mirror(20.4, 2.6, 0.1), ...dummy(35.6, 3.4), ...lamp(57.6, 3),
  ...rocker(21.6, 16.2, 0.5), ...placed([box(0, 0, 0.5, 7, 2.6, 1.2, { colour: 0x3f6f78, look: 'fabric' }), box(0, 1.2, 1.2, 7, 0.8, 2.2, { colour: 0x3f6f78, look: 'fabric' }), ...[-3.3, 3.3].map((a) => box(a, 0, 0.5, 0.8, 2.8, 2.1, { colour: 0x356069, look: 'fabric' })), box(-1.4, 0.2, 1.7, 1.6, 1.4, 0.5, { colour: 0xd9b04c, look: 'fabric' }, 0.3)], [31, 15.8, 0], 0),
  ...chest(57.6, 32.2, 4.6, 2, 2.6, 0x6b3f24, 2), ...gramophone(57.8, 32.2, 2.6), ...globe(66.4, 33), ...legs([53, 11.6, 58, 16], 3.4, 0.4, oak), box(55.5, 13.8, 3.4, 5.4, 4.8, 0.3, { colour: 0x8a5a34, look: 'wood' }), carton(54.6, 13, 2.4, 1.8, 0.2, 3.7), carton(56.8, 14.6, 1.8, 1.4, 0.7, 3.7),
  ...[[3.4, 40.4, 0], [6.8, 41.4, 1], [4.6, 40.8, 4]].map(([x, y, i]) => suitcase(x as number, y as number, 0.2 - (i as number) * 0.15, i as number, (i as number) > 2 ? 2 : 0)), suitcase(77.4, 6, 1.5, 2), suitcase(77.6, 10, 1.6, 0), suitcase(77.4, 7.8, 1.4, 3, 2),
  ...[[76.6, 23, 2.6, 2, 0.1, 0], [77, 26, 2.2, 1.8, 0.4, 0], [76.8, 23.2, 2, 1.6, 0.5, 2], [77.4, 41, 2.8, 2.2, 0.2, 0], [3, 4, 3, 2.4, 0.1, 0], [3.2, 4.2, 2.2, 1.8, 0.6, 2.4], [6.4, 3, 2.2, 1.7, 0.3, 0], [68.8, 33.4, 2, 1.6, 0.7, 0]].map(([x, y, w, h, r, z]) => carton(x as number, y as number, w as number, h as number, r as number, z as number)),
  // The bucket under the leak, and what drips into it; skis and a sledge against the wall; balls of wool.
  { shape: 'cylinder', x: 3.4, y: 30.6, w: 1.9, d: 1.9, h: 1.7, colour: 0x9aa4aa, look: 'metal' }, { shape: 'cylinder', x: 3.4, y: 30.6, z: 1.72, w: 1.7, d: 1.7, h: 0.02, colour: 0x7fb4c8, look: 'water' }, ...[3, 5.4, 8].map((z): Prop => ({ shape: 'sphere', x: 3.4, y: 30.6, z, w: 0.14, d: 0.14, h: 0.24, colour: 0xbfe2f0, look: 'glass' })),
  ...[0, 1].map((i) => beam([24 + i * 1.2, D - 1.6, 0], [24.4 + i * 1.2, D - 0.4, 8], 0.5, 0.14, { colour: 0xc8402f, look: 'gloss' })), ...[[48, 42, 0xa8503c], [46.6, 42.6, 0x3f6f78], [47.4, 41.4, 0xd9b04c]].map(([x, y, colour]): Prop => ({ shape: 'sphere', x: x as number, y: y as number, w: 1.3, d: 1.3, h: 1.3, colour: colour as number, look: 'fabric' })),
  // Rolled carpets beside the road, where one drives over them.
  ...[28.6, 32.6].map((x, i): Prop => ({ shape: 'cylinder', axis: 'y', x: x + 2, y: 33.1, w: 1.1, d: 1.4, h: 1.1, colour: i ? 0x3f5f8c : 0x9c3f3f, look: 'carpet' })),
  ...strew(off, { at: [40, 22], rx: 38, ry: 20, n: 36, seed: 23, clear: 0.9, apart: 5, make: (r, i) => (i % 3 ? { shape: 'books', w: 1, d: 0.8, h: 0.3 + r * 0.4, colour: 0xffffff, rot: r * 3 } : { shape: 'sphere', w: 0.7, d: 0.7, h: 0.7, colour: [0xd23c3c, 0xc9a227, 0x3f7fc0][(i / 3) % 3] as number, look: 'gloss' }) }).filter((p) => p.x > 2 && p.x < W - 2 && p.y > 2 && p.y < D - 2 && Math.hypot(p.x - SWING, p.y - 17.4) > 3 && !(p.x > 36 && p.x < 51 && p.y < 16) && !(p.x > 26 && p.x < 36 && p.y > 13 && p.y < 19))
];
/** The gables with their windows, and low in the slope of the roof a few panes more. */
const ROOM: readonly Prop[] = [
  ...[0.1, W - 0.1].map((x): Prop => ({ shape: 'window', x, y: 22, z: 5.6, w: 0.16, d: 8, h: 5.6, colour: 0xf4e6c0, look: 'wood' })),
  // A kite, a map and a garland somebody has hung up once.
  box(0.2, 32.6, 6, 0.1, 4, 4, { colour: 0xd23c3c, look: 'fabric' }), box(0.24, 32.6, 7.8, 0.1, 4, 0.3, { colour: 0xf2c230, look: 'fabric' }), box(0.24, 32.6, 6, 0.1, 0.3, 4, { colour: 0xf2c230, look: 'fabric' }), box(W - 0.1, 33.6, 6, 0.1, 6, 3.6, { colour: 0x6fa3b8 }), box(W - 0.16, 34.4, 7, 0.1, 2.4, 1.6, { colour: 0xd9b04c }),
  ...[21, 62].map((x): Prop => ({ shape: 'window', x, y: D - 0.1, z: 6, w: 6, d: 0.16, h: 4, colour: 0xf4e6c0, look: 'wood' })), { shape: 'window', x: 31, y: 0.1, z: 7, w: 6, d: 0.16, h: 4, colour: 0xf4e6c0, look: 'wood' }
];
const PROPS: readonly Prop[] = [...FRAME, ...JUNK, ...ROOM, ...COATS.walls, ...TENT.walls, ...FLUE.walls];
const PENDULUM: MoverLook = { still: true, hang: { from: [SWING, 21.6, 10.3], at: 0.42, size: 0.07, colour: 0xc9a227 }, parts: [[{ shape: 'cylinder', axis: 'x', x: 0, y: 0, w: 0.2, d: 0.96, h: 0.96, colour: 0xd8b24a, look: 'metal' }]] };

export const ATTIC: Environment = {
  ...ATTIC_THIRD,
  id: 'attic',
  area: { w: W, d: D, h: 14 },
  colours: { ...ATTIC_THIRD.colours, sky: 0xdfe3da, ground: 0x8d745c, wall: 0xc3cdc6, road: 0xd2aa72, surfaces: { grass: 0x8c3f3a, tiles: 0x3f6a78, dust: 0xb3a183, carpet: 0xe9e2d2, sand: 0xd9bd86, gravel: 0xb98a5a, water: 0x8fb4bc, mud: 0x3f3b38 } },
  // Nuts, sawdust, soot, carpets.
  unnamed: ['gravel', 'sand', 'mud', 'grass', 'tiles'],
  looks: { ...ATTIC_THIRD.looks, surfaces: { grass: 'carpet', tiles: 'carpet', dust: 'boards', carpet: 'fabric', sand: 'sand', gravel: 'gravel', mud: 'dust' } },
  tracks: [{ ...PLAN, slides: true, ...solidOf(PROPS, off, 7, true) }],
  makeshift: {
    border: [],
    worn: true,
    covers: [COATS.cover, TENT.cover, FLUE.cover],
    post: { shape: 'box', w: 0.2, d: 0.2, h: 3, colour: 0x7a5636, look: 'wood' },
    pennants: [0xc9a227, 0xf1e6cf, 0x9c3f3f],
    mark: 0xf1e6cf,
    movers: [PENDULUM],
    decks: [
      { from: UP, to: LEVEL, look: 'boards', colour: 0xb58750, under: 'none', ledge: 0.04, thick: 0.1, panel: 16, rail: 0x8a5a34, railLook: 'wood', railHeight: 0.2 },
      { from: LEVEL, to: EDGE, look: 'wood', colour: 0x8a5f38, under: 'none', ledge: 0.05, thick: 0.7, panel: 400, bare: true }
    ],
    obstacles: [[carton(0, 0, 0.9, 0.7, 0.3)], [{ shape: 'sphere', x: 0, y: 0, w: 0.8, d: 0.8, h: 0.8, colour: 0xd23c3c, look: 'gloss' }], ...[0xd9b04c, 0x8a5f7a].map((colour): Prop[] => [{ shape: 'sphere', x: 0, y: 0, w: 0.68, d: 0.68, h: 0.5, colour, look: 'fabric' }])],
    ways: [{ border: [], decks: [] }, { border: [], decks: [] }]
  },
  props: [...PROPS, ...LUGGAGE]
};
