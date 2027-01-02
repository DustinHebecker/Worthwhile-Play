import { layTrack } from '../plan';
import { barrels, cabin, coil, DARK, desk, FORKLIFT, furnace, gantry, loader, lorry, oven, press, rack, ram, robot, STEEL, YELLOW } from './factory-things';
import { FACTORY_THIRD } from './old/third/factory';
import { box } from './room-things';
import { worker } from './site-things';
import { beam, placed, row } from './things';
import type { Environment, Prop } from './types';
import { fromRoad, solidOf, strew } from './wild';

/**
 * A works hall one could lose oneself in (owner, 2027-01-01): over the heaps of the raw material, through a tunnel oven, between racks as high
 * as houses, on a belt past the robots and round on a turntable, up a conveyor onto the catwalk, off its end into foam, under three presses
 * in time, and down through the loading dock. Two risks: through a pipe that lies there, and through the stamping mill, where one press
 * fills the whole way (see docs/design/rc-racer.md §46).
 */
const [W, D] = [84, 56];
/** Height of the catwalk; metres at which the conveyor begins, where it is up, where the catwalk ends. */
const TOP = 3.2;
const [UP, LEVEL, EDGE] = [187, 197.5, 230.5];
const mark = (m: number): number => (m - UP) / (EDGE - UP);
const OVEN = { x: 61, y: 48, long: 10, wide: 5.4, lane: 2.8 } as const;
const PIPE = { x: 17.36, y: 39.41, rot: 0.57, long: 7, d: 2.7 } as const;
const TABLE = { x: 27.2, y: 18.8, r: 2.7 } as const;
/** The presses: where they stand on the road, how the road runs there, and how far beside its middle the ram comes down. */
const PRESSES = [{ x: 33.4, y: 36.65, rot: 0.14, off: 0.85 }, { x: 29.4, y: 36.1, rot: 0.13, off: -0.85 }, { x: 25.4, y: 35.35, rot: 0.24, off: 0.85 }] as const;
const MILL = { x: 67.7, y: 18.2, rot: 0.67 } as const;
const ramAt = (p: (typeof PRESSES)[number]): readonly [number, number] => [p.x - Math.sin(p.rot) * p.off, p.y + Math.cos(p.rot) * p.off];
const BELTS = [{ rect: [45, 8.1, 61, 10.4], v: [-2.2, 0] }, { rect: [45, 10.6, 61, 12.9], v: [1.3, 0] }] as const;

const PLAN = layTrack({
  id: 'factory-5',
  free: true,
  width: 3.4,
  gates: 60,
  pace: 1,
  base: 'floor',
  off: 'floor',
  layered: true,
  verge: 5,
  land: {
    w: W,
    d: D,
    hills: [
      { at: [10, 39], rx: 7, ry: 6, high: 1.3 }, { at: [22, 50], rx: 7, ry: 5, high: 1.7 }, { at: [34, 46], rx: 6, ry: 5, high: 1.1 }, { at: [44, 51], rx: 6, ry: 4, high: 0.9 },
      // Foam blocks where the catwalk ends; a pit where a machine has stood.
      { at: [41.4, 37.8], rx: 4.4, ry: 3.2, high: 1.3, top: 0.3 }, { at: [66, 11], rx: 4, ry: 3, high: -0.3 }
    ],
    flats: [{ rect: [11, 3, 22, 16], z: -0.7, soft: 3.4 }],
    patches: [
      { at: [10, 39], rx: 7.4, ry: 6.4, surface: 'gravel' }, { at: [22, 50], rx: 7.4, ry: 5.4, surface: 'sand' }, { at: [34, 46], rx: 6.4, ry: 5.4, surface: 'gravel' }, { at: [44, 51], rx: 6.4, ry: 4.4, surface: 'earth' }, { at: [41.4, 37.8], rx: 4.6, ry: 3.4, surface: 'carpet' }
    ]
  },
  start: [8, 21],
  corners: [[8, 17, 0], [8, 28, 0], [7.6, 39, 0], [15, 50.6, 0], [28, 46.4, 0], [40, 49.6, 0], [51, 48, 0], [62, 48, 0], [74, 48, 0], [77.6, 39, 0], [76.4, 30, 0], [77.6, 19, 0], [71, 10, 0], [60, 10.6, 0], [49, 10.4, 0], [38, 10.6, 0], [28, 12, 0], [24.6, 20.6, 0], [32, 27.6, 0], [41, 27.6, 0], [51, 27.6, 0], [61, 28.4, 0], [60.6, 37.8, 0], [50, 37.8, 0], [40, 37.8, 0], [30, 36, 0], [20, 35, 0], [18.4, 24, 0], [19, 13, 0], [14, 5.4, 0], [8, 6.6, 0]],
  widths: [[0, 4], [20, 3.6], [62, 3.4], [67.5, 2.5], [80, 2.5], [86, 3.4], [98, 2.9], [112, 2.9], [120, 3.4], [134, 5], [152, 5], [160, 3.8], [183, 3.2], [189, 2.6], [212, 2.8], [230, 2.6], [237, 3.8], [256, 3.8], [264, 3.2], [290, 3.6]],
  open: [[EDGE, UP, 0]],
  belts: BELTS,
  whirls: [{ ...TABLE, spin: -2.2, pull: 0 }],
  flows: [[UP + 0.6, LEVEL, 1.1]],
  // Cables under ramps of rubber, rails in the floor, plates of steel.
  humps: [[5, 1.4, 0.1], [68, 1.2, 0.09], [94, 1.4, 0.1], [258, 1.4, 0.1]],
  leaps: [[296, 3, 0.4, 3]],
  dents: [[123, 0.8, 0.6, -0.11], [126.5, -0.7, 0.6, -0.11], [166, 0.7, 0.6, -0.1]],
  bridges: [[UP, EDGE, [[mark(LEVEL), TOP], [0.97, TOP], [0.999, TOP + 0.1]]]],
  floors: [[12, 25, 'gravel'], [32, 41, 'gravel'], [43, 54, 'gravel'], [55, 63, 'earth'], [99, 104, 'dust'], [113, 130, 'sand'], [233, 240, 'carpet'], [241, 257, 'gravel'], [264, 292, 'gravel']],
  movers: [
    // Three presses, each a third of the time later; the mill's; the fork-lift truck.
    ...PRESSES.map((p, i) => ({ path: [ramAt(p)], period: 156, phase: i * 52, parts: [{ back: 0, radius: 0.82 }], press: { up: 1.6, down: 0.34 } })),
    { path: [[MILL.x, MILL.y] as const], period: 150, phase: 40, parts: [{ back: 0, radius: 0.7 }], press: { up: 1.6, down: 0.4 } },
    { path: [[39.4, 5], [39.4, 16.6]], period: 640, parts: [{ back: 0, radius: 0.55 }] }
  ],
  pads: [[6, 'turbo', 'rocket', 'oil'], [88, 'spikes', 'turbo', 'rocket'], [161, 'tape', 'spring', 'turbo'], [266, 'fan', 'oil', 'bumper']],
  ways: [
    {
      // Through the pipe.
      instead: [2, 4],
      corners: [[9, 34, 0], [17.4, 39.6, 0], [26, 44.8, 0]],
      widths: [[[12, 34.8], 2.4], [[17.3, 39.3], 1.6], [[24, 42.8], 2.4]],
      floors: [[[12, 34.8], [24, 42.8], 'mud']]
    },
    {
      // Through the stamping mill.
      instead: [11, 13],
      corners: [[74.6, 23.4, 0], [66.6, 17.4, 0], [59, 11, 0]],
      widths: [[[74, 24.2], 2.4], [[70.8, 20.7], 1.7], [[64.6, 15.7], 1.7], [[61.3, 13.4], 2.4]],
      floors: [[[74.2, 24.6], [61, 13.2], 'gravel']]
    }
  ]
});
const off = fromRoad(PLAN);

const HEAT = oven(OVEN.x, OVEN.y, OVEN.long, OVEN.wide, OVEN.lane);
const FRAMES = PRESSES.map((p) => press(p.x, p.y, p.rot, 4.2));
const STAMP = press(MILL.x, MILL.y, MILL.rot, 1.8);

/** The hall itself: trusses, windows, big gears and signs on the walls, the crane, the catwalk's columns. */
const HALL: readonly Prop[] = [
  ...row(8, () => box(5, D / 2, 13, 0.4, D, 0.6, DARK), 10.6, 0), ...gantry(52, W, D, 10.6),
  ...row(6, () => ({ shape: 'window', x: 9, y: D - 0.1, z: 6.6, w: 7, d: 0.16, h: 4, colour: 0xdfeaf0, look: 'metal' }), 13, 0), ...[14, 42].map((y): Prop => ({ shape: 'window', x: 0.1, y, z: 6.6, w: 0.16, d: 7, h: 4, colour: 0xdfeaf0, look: 'metal' })),
  ...[46, 52, 58].map((x) => box(x, 27.9, 0, 0.3, 0.3, TOP - 0.24, { colour: 0x3f7fa8, look: 'gloss' })), ...[56, 50.4].map((x) => box(x, 37.7, 0, 0.3, 0.3, TOP - 0.24, { colour: 0x3f7fa8, look: 'gloss' })), box(60.4, 33.4, 0, 0.3, 0.3, TOP - 0.24, { colour: 0x3f7fa8, look: 'gloss' })
];
/** Between the roads: the furnace, tanks, machines, robots at the belt. */
const MACHINES: readonly Prop[] = [
  ...furnace(44.6, 20.6), ...[[58, 21], [61.4, 22.4]].flatMap(([x, y]): Prop[] => [{ shape: 'cylinder', x: x as number, y: y as number, w: 3, d: 3, h: 5.4, ...STEEL }, { shape: 'sphere', x: x as number, y: y as number, z: 4, w: 3, d: 3, h: 2.8, ...STEEL }, { shape: 'cylinder', x: x as number, y: y as number, z: 2, w: 3.06, d: 3.06, h: 0.4, colour: 0xc8402f, look: 'gloss' }]),
  ...robot(56.6, 15, -Math.PI / 2, 0xe8722a), ...robot(52, 15, -1.3, 0xf0c030), ...robot(48.4, 5.6, Math.PI / 2, 0xe8722a), ...robot(54, 5.6, 1.7, 0xf0c030),
  box(47, 32.6, 0, 11, 3, 2.3, { colour: 0x4f7a6a, look: 'gloss' }), box(47, 32.6, 2.3, 9, 2.2, 0.5, DARK), ...row(5, (i) => ({ shape: 'cylinder', axis: 'y', x: 43, y: 31, z: 0.9, w: 1, d: 0.16, h: 1, colour: i % 2 ? 0xf0c030 : 0xf4f1ea, look: 'gloss' }), 2, 0), { shape: 'gear', x: 50, y: 32.6, z: 2.8, w: 1.9, d: 1.9, h: 0.4, colour: 0xb08d4a }, ...desk(54.4, 32.4, 0),
  ...coil(36.4, 32.2), ...coil(38.8, 32.2), ...coil(37.6, 32.2, 1.66), ...coil(33.6, 31.6), ...cabin(13.2, 23.4),
  // The belt that carries the gravel up to its hopper; the hopper.
  beam([39, 42.6, 0.4], [51, 42.6, 5.6], 1.2, 0.16, { colour: 0x2b2e33, look: 'rubber' }), ...[42, 46, 50].map((x) => box(x, 42.6, 0, 0.24, 1.2, ((x - 39) * 5.2) / 12 + 0.3, YELLOW)), { shape: 'cone', x: 52.6, y: 42.6, z: 2.2, w: 3.4, d: 3.4, h: 2.4, ...STEEL, pitch: Math.PI } as Prop, box(52.6, 42.6, 4.4, 3.4, 3.4, 1, STEEL), ...[-1, 1].flatMap((a) => [-1, 1].map((s) => box(52.6 + a * 1.5, 42.6 + s * 1.5, 0, 0.24, 0.24, 4.6, STEEL)))
];
/** What is stored and moved, and who works here. */
const STORES: readonly Prop[] = [
  ...rack(80.2, 19, 41.4, 2.4), ...rack(73.1, 30.4, 41.4, 2.4), ...loader(34.4, 41.4, 0, 2.7), ...lorry(29, 5.2, 0, Math.PI),
  ...barrels(81, 9, 4), ...barrels(78.4, 4.6, 3), ...barrels(66.6, 42, 4), ...barrels(3, 52, 4), ...barrels(37, 15.4, 3), ...placed(barrels(0, 0, 2), [13.4, 31, 0], 0.4),
  ...[[68, 24.6, 0.3], [64, 42.4, 0.1], [12.6, 17.4, 0.2], [70, 4.6, 0.1]].flatMap(([x, y, r]): Prop[] => [box(x as number, y as number, 0, 1.7, 1.5, 0.16, { colour: 0xb58a55, look: 'boards' }, r as number), ...[0, 1].map((i): Prop => ({ shape: 'carton', x: x as number, y: (y as number) + (i - 0.5) * 0.1, z: 0.16 + i * 1, w: 1.4 - i * 0.3, d: 1.2, h: 1, colour: i ? 0xb58750 : 0xc49a62, rot: r as number }))]),
  worker(51, 20.6, 0, 2.8), worker(41, 15.6, 0, 0.6, 0xe8d23a), worker(56.6, 31.6, 0, 3, 0xe8d23a), worker(34.6, 34, 0, -0.4), worker(70.6, 34.6, 0, 0.3), worker(63.6, 6, 0, 1.4, 0xe8d23a), worker(24.4, 7.6, -0.6, 2.4), worker(36.6, 43.4, 0, 1.8), worker(58, 44.2, 0, 1.3, 0xe8d23a), worker(12.4, 24, 3.3, 0), worker(66, 21.6, 0, -2.2), worker(4, 24, 0, 0.2),
  ...strew(off, { at: [42, 28], rx: 40, ry: 26, n: 40, seed: 37, clear: 1, apart: 6, make: (r, i) => (i % 3 ? { shape: 'pylon', w: 0.6, d: 0.6, h: 0.9, colour: 0xe8722a } : { shape: 'cylinder', axis: 'x', w: 1.6 + r, d: 0.3, h: 0.3, colour: [0x9aa4aa, 0xc8402f][i % 2] as number, look: 'metal', rot: r * 3 }) }).filter((p) => p.x > 2 && p.x < W - 2 && p.y > 2 && p.y < D - 2 && !(p.x > 36 && p.x < 64 && p.y > 13 && p.y < 36) && !(p.x > 9 && p.x < 17 && p.y > 17 && p.y < 33) && !(p.x > 38 && p.y > 40 && p.y < 45) && !(p.x > 71 && p.y > 18 && p.y < 42) && !(p.x > 22 && p.x < 36 && p.y < 8))
];
/** Flat on the floor: the turntable, where the rams come down, drums at the ends of the belts, lines and stripes. */
const FLOOR: readonly Prop[] = [
  { shape: 'cylinder', x: TABLE.x, y: TABLE.y, z: -0.004, w: TABLE.r * 2, d: TABLE.r * 2, h: 0.03, colour: 0x7f888e, look: 'metal' }, { shape: 'cylinder', x: TABLE.x, y: TABLE.y, z: 0.026, w: 1, d: 1, h: 0.006, ...YELLOW },
  ...PRESSES.map((p): Prop => ({ shape: 'cylinder', x: ramAt(p)[0], y: ramAt(p)[1], z: -0.004, w: 1.7, d: 1.7, h: 0.036, colour: 0xc8402f })), { shape: 'cylinder', x: MILL.x, y: MILL.y, z: -0.004, w: 1.4, d: 1.4, h: 0.036, colour: 0xc8402f },
  ...BELTS.flatMap(({ rect: [x0, y0, x1, y1] }) => [x0, x1].map((x): Prop => ({ shape: 'cylinder', axis: 'y', x, y: (y0 + y1) / 2, z: -0.15, w: 0.24, d: y1 - y0, h: 0.18, ...STEEL }))),
  ...[-1, 1].flatMap((s) => placed([box(0, s * 1.2, -0.1, PIPE.long, 0.24, 0.5, { colour: 0xa9aeb0, look: 'concrete' })], [PIPE.x, PIPE.y, 0], PIPE.rot))
];
const PROPS: readonly Prop[] = [...HALL, ...MACHINES, ...STORES, ...HEAT.walls, ...FRAMES.flatMap((f) => f.feet), ...STAMP.feet];

export const FACTORY: Environment = {
  ...FACTORY_THIRD,
  id: 'factory',
  area: { w: W, d: D, h: 14 },
  colours: { ...FACTORY_THIRD.colours, ground: 0xa9b0b3, wall: 0xb5a79c, road: 0x6f7d86, surfaces: { gravel: 0x9a8f82, sand: 0xd9b86a, earth: 0x8f5f45, carpet: 0x4fa3c0, dust: 0x8b8f8a, mud: 0x6a655c } },
  looks: { ...FACTORY_THIRD.looks, surfaces: { carpet: 'fabric', dust: 'concrete' } },
  tracks: [{ ...PLAN, slides: true, ...solidOf([...PROPS.filter((p) => p.shape !== 'worker'), ...FLOOR], off, 7, true) }],
  makeshift: {
    border: [],
    worn: true,
    band: 0x2b2e33,
    covers: [HEAT.cover, ...FRAMES.map((f) => f.cover), STAMP.cover, { rect: [PIPE.x - 3.4, PIPE.y - 2.8, PIPE.x + 3.4, PIPE.y + 2.8], clearance: 1.4, props: [{ shape: 'pipe', x: PIPE.x, y: PIPE.y, z: -0.17, w: PIPE.long, d: PIPE.d, h: PIPE.d, colour: 0xa9aeb0, look: 'concrete', rot: PIPE.rot }] }],
    post: { shape: 'cylinder', w: 0.2, d: 0.2, h: 3, colour: 0xb8402f, look: 'gloss' },
    pennants: [0xf0c030, 0x3b4248, 0xf4f1ea],
    mark: 0xf0c030,
    movers: [...PRESSES.map(() => ({ parts: [ram(0.82)] })), { parts: [ram(0.7)] }, FORKLIFT],
    decks: [
      { from: UP, to: LEVEL, look: 'rubber', colour: 0x3a3e42, under: 'posts', post: 0xf0c030, postLook: 'gloss', ledge: 0.1, thick: 0.14, panel: 6, rail: 0xf0c030, railLook: 'gloss', railHeight: 0.3 },
      { from: LEVEL, to: EDGE, look: 'metal', colour: 0x8f9aa1, under: 'none', ledge: 0.1, thick: 0.1, panel: 12, rail: 0xf0c030, railLook: 'gloss', railHeight: 0.3 }
    ],
    // The crane carries a coil to and fro above it all.
    rides: [{ from: [52, 14, 6], to: [52, 46, 6], period: 1500, rope: { at: 2.3, top: 11, colour: 0x3b4248 }, parts: [...coil(0, 0, 0, 1.8), box(0, 0, 1.9, 0.5, 0.5, 0.5, YELLOW)] }],
    ways: [{ border: [], decks: [] }, { border: [], decks: [] }]
  },
  props: [...PROPS, ...FLOOR]
};
