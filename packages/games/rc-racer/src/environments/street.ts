import { layTrack } from '../plan';
import type { Vec2 } from '../track';
import { STREET_THIRD } from './old/third/street';
import { beam, placed, row, vehicle } from './things';
import { archway, bench, bicycle, CARRIAGE, carWash, house, lamp, stall, station, type House } from './town-things';
import type { Environment, Prop } from './types';
import { person, planter } from './village';
import { fromRoad, lining, solidOf, strew } from './wild';

/**
 * A small town on a hill, as wide as the other places (owner, 2027-01-01). Along the shops of the main street, over the tram line and past
 * the road works, up cobbles to the market by the church, through an archway under a house and down a long flight of steps to the harbour;
 * by the water, through an underpass and the park, then a car wash and a petrol station. Two risks: up a steep alley between the houses
 * instead of round the hill, and straight over a barge that lies across the harbour basin (see docs/design/rc-racer.md §45).
 */
const W = 92;
const D = 68;
const HILL = 2.6;
const TRAM = 38;
const ARCH: Vec2 = [61.3, 45.3];
const WASH = { x: 9.06, y: 27.5, long: 8, wide: 2.5 } as const;
const UNDER = { x: 27.5, y: 59.8, long: 7, wide: 2.8 } as const;
const STOP: Vec2 = [8.9, 16];
/** Metres at which the steps begin and end, and how many there are. */
const [TOP, FOOT, STEPS] = [117.8, 124.6, 8];

/** The height of each step, as shares of the way down. */
const STAIRS: readonly [number, number][] = Array.from({ length: STEPS }, (_, i): [number, number][] => {
  const z = HILL - ((HILL - 0.6) * i) / (STEPS - 1);
  return [[(i + 0.08) / STEPS, z], [(i + 0.9) / STEPS, z]];
}).flat();

/** Cars come up the side street, turn behind the houses and go back. */
const ROUND: readonly Vec2[] = [
  ...Array.from({ length: 34 }, (_, i): Vec2 => [59.2, -9 + i]),
  ...Array.from({ length: 9 }, (_, i): Vec2 => [57.8 + Math.cos((i * Math.PI) / 8) * 1.4, 25 + Math.sin((i * Math.PI) / 8) * 1.4]),
  ...Array.from({ length: 34 }, (_, i): Vec2 => [56.4, 24 - i])
];
const CAR = [{ back: 0, radius: 0.62 }, { back: 0.95, radius: 0.62 }, { back: 1.9, radius: 0.62 }];

const PLAN = layTrack({
  id: 'street-5',
  free: true,
  width: 3.4,
  gates: 56,
  pace: 1.04,
  base: 'floor',
  off: 'earth',
  layered: true,
  verge: 5,
  land: {
    w: W,
    d: D,
    roll: [{ size: 17, high: 0.6, seed: 33 }, { size: 6, high: 0.12, seed: 14 }],
    hills: [{ at: [16, 48], rx: 9, ry: 7, high: 1.2 }, { at: [48, 30], rx: 12, ry: 8, high: 1.4 }],
    flats: [
      { rect: [61, 32, 81, 45], z: HILL, soft: 10 },
      { rect: [56.6, 41, 66, 48.5], z: HILL, soft: 3.2 },
      { rect: [4, 11, 13, 32], z: 0.1, soft: 3 },
      { rect: [54, 56, 63, 60], z: 0.2, soft: 2.5 },
      { rect: [22, 57, 33, 63], z: 0, soft: 4 }
    ],
    brooks: [
      { line: [[-4, 67], [20, 66.8], [46, 66.9], [70, 66.7], [96, 67]], half: 1.5, z: -1.7, soft: 1.4, water: -0.75 },
      { line: [[45.4, 67], [45.2, 62], [45, 57.6]], half: 3.1, z: -1.7, soft: 1.5, water: -0.75 }
    ],
    waters: [{ rect: [12, 40, 26, 52], z: -0.35 }],
    patches: [{ at: [15, 48], rx: 13, ry: 11, surface: 'grass' }, { at: [48, 30], rx: 15, ry: 11, surface: 'grass' }, { at: [74, 26], rx: 18, ry: 7, surface: 'grass', square: true }, { at: [80, 54], rx: 15, ry: 8, surface: 'grass', square: true }]
  },
  start: [17, 9],
  corners: [[14, 9, 0], [28, 8, 0], [42, 9.6, 0], [56, 8, 0], [70, 8.6, 0], [82, 11, 0], [88, 21, 0], [85, 32, 0], [76, 36, 0], [68, 37.2, 0], [62, 39.4, 0], [60.8, 45, 0], [60.8, 51, 0], [60.9, 56, 0], [57, 58.4, 0], [51.6, 54.4, 0], [45.6, 49.4, 0], [37.4, 52, 0], [35, 59.2, 0], [28, 60, 0], [21, 60, 0], [12, 59, 0], [4.4, 52.6, 0], [13.4, 46, 0], [5.6, 39.6, 0], [9.4, 33.4, 0], [9, 28, 0], [9, 22, 0], [8.8, 15, 0], [8.6, 10, 0]],
  widths: [[0, 4.4], [50, 4], [64, 3.4], [84, 3.2], [92, 2.4], [102, 2.2], [119, 2.2], [122, 2.8], [129, 3], [149, 3], [159.5, 2], [169.5, 2], [174, 3], [200, 3], [206, 2.2], [216.5, 2.2], [220.5, 2.8], [230, 3.6]],
  open: [[FOOT, TOP, 0]],
  // Speed bumps, a street that has been dug up, roots in the park.
  humps: [[14, 1.4, 0.11], [32, 1.4, 0.11], [70, 5, 0.3], [138, 4, 0.22], [178, 4, 0.3], [191, 4, 0.34], [197, 4, 0.28]],
  leaps: [[47, 2.6, 0.42, 1.4], [184, 3, 0.45, 3]],
  ripples: [[76, 84, 0.03, 0.55]],
  dents: [[20.5, -1, 0.6, -0.1], [40, 0.9, 0.7, -0.12], [42.5, -0.7, 0.7, -0.12], [54, 0.8, 0.6, -0.11], [142, 0.6, 0.6, -0.11], [145, -0.6, 0.65, -0.11], [200, 0.6, 0.7, 0.18]],
  bridges: [[TOP, FOOT, STAIRS]],
  floors: [[38, 47, 'gravel'], [60, TOP, 'earth'], [FOOT, 158.5, 'tiles'], [173, 203, 'leaves'], [207.5, 216, 'water']],
  movers: [
    // The tram, in two carriages, to its stop in the town and back.
    { path: [[TRAM, -12], [TRAM, 27]], period: 1560, parts: [0, 1.15, 2.3, 3.7, 4.85, 6].map((back) => ({ back, radius: 0.72 })) },
    { path: ROUND, loop: true, period: 1620, phase: 300, parts: CAR },
    { path: ROUND, loop: true, period: 1620, phase: 1110, parts: CAR }
  ],
  pads: [[8, 'turbo', 'rocket', 'oil'], [66, 'spikes', 'turbo', 'rocket'], [133.5, 'tape', 'spring', 'turbo'], [194.5, 'fan', 'oil', 'bumper']],
  ways: [
    {
      // Up the alley.
      instead: [5, 7],
      corners: [[80.4, 12.6, 0], [81, 22, 0], [81.4, 31, 0]],
      widths: [[58, 2.6], [63, 1.7], [76, 1.7], [82, 2.6]],
      floors: [[[79.6, 14], [80.6, 23], 'earth'], [[80.6, 23], [80.4, 33], 'gravel']]
    },
    {
      // Straight over the barge.
      instead: [14, 17],
      corners: [[59.4, 61, 0], [52, 61.4, 0], [45, 60.3, 0], [39, 60, 0]],
      widths: [[[51.6, 60.2], 1.5], [[39, 60], 1.5]],
      bridges: [[TOP, FOOT + 0.3, STAIRS], [[50.4, 59.9], [39.8, 60.1], 0.22]],
      floors: [[[50.4, 59.9], [39.8, 60.1], 'floor']]
    }
  ]
});
const off = fromRoad(PLAN);

const HOUSES: readonly House[] = [
  // The main street, south and north.
  { x: 20.4, y: 2.6, w: 6.4, d: 4, storeys: 2, colour: 0xd9b48f, to: 'n', shop: true }, { x: 27.2, y: 2.5, w: 6, d: 4, storeys: 3, colour: 0xb9c4c0, to: 'n' }, { x: 32.2, y: 2.6, w: 3.6, d: 4, storeys: 2, colour: 0xc98f6b, to: 'n', shop: true },
  { x: 43.8, y: 2.6, w: 5.4, d: 4, storeys: 2, colour: 0xe3cf9a, to: 'n', shop: true }, { x: 50.2, y: 2.6, w: 6, d: 4, storeys: 3, colour: 0xa9b59a, to: 'n' },
  { x: 65, y: 2.4, w: 6, d: 4, storeys: 3, colour: 0xd9a08a, to: 'n', shop: true }, { x: 71.8, y: 2.5, w: 6, d: 4, storeys: 2, colour: 0xcfd6d9, to: 'n' }, { x: 79, y: 2.7, w: 6.4, d: 4, storeys: 2, colour: 0xe3cf9a, to: 'n' },
  { x: 18.6, y: 15, w: 6, d: 4.4, storeys: 2, colour: 0xc9b6cf, to: 's' }, { x: 25, y: 14.8, w: 6, d: 4.4, storeys: 2, colour: 0xe8d8b8, to: 's', shop: true }, { x: 31.4, y: 15, w: 5.6, d: 4.4, storeys: 3, colour: 0xb8cbb0, to: 's' },
  { x: 45, y: 15.8, w: 6, d: 4.4, storeys: 3, colour: 0xd9b48f, to: 's', shop: true }, { x: 51.2, y: 15.4, w: 5.4, d: 4.4, storeys: 2, colour: 0xa8bccb, to: 's' }, { x: 65, y: 14.8, w: 6, d: 4.4, storeys: 2, colour: 0xe0b7a0, to: 's', shop: true }, { x: 71.6, y: 15, w: 5.4, d: 4.4, storeys: 2, colour: 0xcfc08f, to: 's' },
  // The alley, the market, the harbour.
  { x: 77.8, y: 22.4, w: 5, d: 3.4, storeys: 2, colour: 0xd9a08a, to: 'e' }, { x: 83.35, y: 22, w: 5, d: 1.8, storeys: 2, colour: 0xb9c4c0, to: 'w' },
  { x: 72.6, y: 44, w: 6.4, d: 4.4, storeys: 2, colour: 0xe3cf9a, to: 's', shop: true }, { x: 79.6, y: 42.6, w: 6, d: 4.4, storeys: 3, colour: 0xc98f6b, to: 's' }, { x: 54, y: 41.6, w: 5, d: 4, storeys: 2, colour: 0xb8cbb0, to: 'e' },
  { x: 66.6, y: 59.6, w: 6, d: 4, storeys: 2, colour: 0xd9b48f, to: 'w', shop: true }, { x: 36.4, y: 46, w: 6, d: 4, storeys: 2, colour: 0xc9b6cf, to: 'n' }
];
const GATE = archway(ARCH[0], ARCH[1], 0, 8.4, 5.4, 3.6, 0xe0c79a);
const WASHING = carWash(WASH.x, WASH.y, 0, WASH.long, WASH.wide);
const PETROL = station(STOP[0], STOP[1], 0.1);

/** The church on the square: nave, tower with its clock, a steep roof. */
const CHURCH: readonly Prop[] = [
  { shape: 'box', x: 70.4, y: 30.4, w: 7, d: 4.6, h: 4, colour: 0xe6dcc6, look: 'plaster' }, ...[-1, 1].map((s) => beam([70.4, 30.4 + s * 2.6, 3.9], [70.4, 30.4, 6.4], 7.4, 0.16, { colour: 0x5f666d, look: 'brick' })),
  ...row(3, (): Prop => ({ shape: 'box', x: 68.4, y: 32.74, z: 1.2, w: 0.6, d: 0.08, h: 1.9, colour: 0x6f8fb0, look: 'glass' }), 2, 0),
  { shape: 'box', x: 65.6, y: 30.4, w: 3.2, d: 3.2, h: 8.4, colour: 0xe6dcc6, look: 'plaster' }, { shape: 'cone', x: 65.6, y: 30.4, z: 8.4, w: 3.9, d: 3.9, h: 4.4, colour: 0x4f7a6a, look: 'metal' },
  ...[[0, 1.64], [-1.64, 0]].map(([a, b]): Prop => ({ shape: 'cylinder', axis: a ? 'x' : 'y', x: 65.6 + (a as number), y: 30.4 + (b as number), z: 6.4, w: a ? 0.08 : 1.5, d: a ? 1.5 : 0.08, h: 1.5, colour: 0xf4f1ea, look: 'plaster' })), { shape: 'box', x: 65.6, y: 32.06, w: 1.1, d: 0.1, h: 2, colour: 0x6b4a2f, look: 'wood' }
];
/** Stalls on both sides of the way over the market, who buys and who sells. */
const MARKET: readonly Prop[] = [
  ...stall(81.4, 37.4, 0.45 + Math.PI, 0), ...stall(77.4, 38.4, 0.3 + Math.PI, 1), ...stall(73.2, 39.2, 0.15 + Math.PI, 2), ...stall(74.5, 33.1, 0.2, 0),
  person(79.6, 38.6, 0, -1.4, 1.05, 0x2f8f9a), person(75.4, 39.6, 0, -1.2, 1, 0xe0632f), person(70.6, 35, 0, 1.9, 1.02, 0xb4405a), person(69.6, 34.9, 0, 1.3, 0.7, 0x5f8f4a), person(66.2, 35, 0, 1.5, 1.04, 0x2f6fd0),
  ...planter(66.4, 40.6, 0, 0.5), ...bench(69.4, 40.9, 0.1)
];
/** Tram rails and their bed, the zebra crossing, the road works with their plank, parked cars. */
const TRAFFIC: readonly Prop[] = [
  ...[-0.55, 0.55].map((s): Prop => ({ shape: 'box', x: TRAM + s, y: 14, z: 0.002, w: 0.09, d: 28, h: 0.02, colour: 0x8d949b, look: 'metal' })),
  ...row(6, (): Prop => ({ shape: 'box', x: 28.2, y: 6.6, z: 0.016, w: 2.2, d: 0.34, h: 0.004, colour: 0xf4f3ee }), 0, 0.68).map((p) => ({ ...p, y: p.y - 0.3 })),
  ...[[24, 11.75, 0xc8382e, 0], [31.6, 11.75, 0x2f7fb8, 1], [47.2, 5.5, 0xf2c230, 0], [66.4, 11.85, 0x3f7a54, 0], [74.6, 5.4, 0xe9e4d6, 1]].flatMap(([x, y, c, van]) => placed(vehicle(c as number, van === 1), [x as number, y as number, 0], van ? 0.03 : Math.PI - 0.02)),
  ...[[44.6, 6.6], [46.2, 6.3], [48.4, 11.9], [50, 12]].map(([x, y]): Prop => ({ shape: 'pylon', x: x as number, y: y as number, w: 0.44, d: 0.44, h: 0.7, colour: 0xe8622a })),
  { shape: 'heap', x: 50.6, y: 11.9, w: 1.7, d: 1, h: 0.6, colour: 0x8f7a5c, look: 'earth' }, person(36, 12.2, 0, -1.3, 1.05, 0xe0632f), person(35, 12.5, 0, -1.6, 0.72, 0xf2c230), person(41.2, 5.2, 0, 1.7, 1.04, 0x5f8f4a), person(61.8, 12, 0, -2, 1.03, 0xb4405a)
];
/** The harbour: a barge across its basin, boats, bollards; the underpass with a road on top. */
const HARBOUR: readonly Prop[] = [
  { shape: 'box', x: 45.1, y: 60.05, z: -0.05, w: 9.4, d: 2.6, h: 1, colour: 0x7a2f2a, look: 'metal' }, { shape: 'box', x: 45.1, y: 58.72, z: 0.95, w: 9.4, d: 0.08, h: 0.14, colour: 0xf1ede2, look: 'metal' },
  ...[[42.4, 55.9, 0.4, 0x2f6fd0], [47.6, 56, -0.5, 0xf1e6cf], [47, 64, 0.2, 0xd23c3c], [20, 66.9, 0.05, 0x2f8f9a], [66, 66.8, -0.05, 0xf2c230]].flatMap(([x, y, rot, colour]) => placed([{ shape: 'box', x: 0, y: 0, z: 0.7, w: 2.2, d: 0.95, h: 0.4, colour: colour as number, look: 'gloss' }, { shape: 'box', x: 1.25, y: 0, z: 0.78, w: 0.5, d: 0.55, h: 0.3, colour: colour as number, look: 'gloss' }, { shape: 'box', x: -0.3, y: 0, z: 1, w: 0.3, d: 0.9, h: 0.12, colour: 0xa47c52, look: 'wood' }], [x as number, y as number, 0], rot as number)),
  ...[-1, 1].map((s): Prop => ({ shape: 'box', x: UNDER.x, y: UNDER.y + s * (UNDER.wide / 2 + 0.3), w: UNDER.long, d: 0.6, h: 1.9, colour: 0xa9a59c, look: 'concrete' })),
  ...[[24.6, 0x2f8f9a], [26.4, 0xe0632f], [28.4, 0xf2c230], [30.1, 0xb4405a]].map(([x, colour], i): Prop => ({ shape: 'box', x: x as number, y: UNDER.y + UNDER.wide / 2 - 0.02, z: 0.5 + (i % 2) * 0.2, w: 1.1, d: 0.05, h: 0.5, colour: colour as number, look: 'plaster' })),
  person(50.6, 50.6, 0, 1.2, 1.04, 0xe0632f), person(41.4, 48.7, 0, 0.9, 1, 0x2f6fd0), person(42, 48.7, 0, 1, 0.7, 0xf2c230)
];
const BRIDGE: readonly Prop[] = [
  { shape: 'box', x: UNDER.x, y: UNDER.y, z: 1.9, w: UNDER.long + 0.2, d: UNDER.wide + 1.4, h: 0.3, colour: 0xa9a59c, look: 'concrete' },
  ...[-1, 1].map((s): Prop => ({ shape: 'box', x: UNDER.x + s * (UNDER.long / 2), y: UNDER.y, z: 2.2, w: 0.14, d: UNDER.wide + 1.4, h: 0.5, colour: 0xb9b4a8, look: 'concrete' })), ...placed(vehicle(0x3f7a54, false), [UNDER.x + 0.6, UNDER.y + 0.6, 2.2], Math.PI / 2)
];
/** The park with its pond: autumn trees, benches, a swing, children. */
const PARK: readonly Prop[] = [
  ...strew(off, { at: [15, 49], rx: 13, ry: 11, n: 60, seed: 3, clear: 1.5, apart: 2.7, make: (r, i) => ({ shape: 'tree', w: 2.2 + r, d: 2.2 + r, h: 3.4 + r * 1.3, colour: [0xc9822f, 0xb5562a, 0xd9a83a, 0x7f8f3a][i % 4] as number }) }).filter((p) => p.x > 1.5 && Math.hypot(p.x - 19, p.y - 46) > 4.6),
  ...strew(off, { at: [48, 30], rx: 15, ry: 9, n: 46, seed: 8, clear: 1.5, apart: 3, make: (r, i) => ({ shape: i % 4 ? 'tree' : 'bush', w: 2 + r, d: 2 + r, h: i % 4 ? 3.2 + r : 1.1, colour: [0xc9822f, 0x7f8f3a, 0xd9a83a][i % 3] as number }) }).filter((p) => Math.abs(p.x - TRAM) > 2.6 && Math.abs(p.x - 57.8) > 3.6),
  ...strew(off, { at: [80, 55], rx: 12, ry: 8, n: 26, seed: 18, clear: 1.5, apart: 3, make: (r) => ({ shape: 'tree', w: 2.4 + r, d: 2.4 + r, h: 3.6 + r, colour: r > 0.5 ? 0xc9822f : 0x8f8a3a }) }).filter((p) => p.y < 62 && p.x < W - 2),
  ...bench(5.4, 46, -Math.PI / 2), ...bench(13.6, 54.4, 0), person(12.4, 52.2, 0, 2.8, 0.72, 0xe0632f), person(12.9, 51, 0, 2.9, 1.05, 0x3a5a7a)
];
const AROUND: readonly Prop[] = [
  ...[[21, 12.1], [35.4, 5.6], [41, 12.8], [54, 5.4], [62, 5.4], [74.6, 12.9], [66, 35.1], [57.8, 52.6], [20, 57.8], [12.6, 22.4]].flatMap(([x, y]) => lamp(x as number, y as number)),
  ...lining(PLAN, off, { from: 130, to: 162, side: -1, gap: 0.5, every: 2.4, make: () => ({ shape: 'cylinder', w: 0.24, d: 0.24, h: 0.5, colour: 0x3b4046, look: 'metal' }) }).filter((p) => p.x < 52 || p.x > 58),
  ...bicycle(23, 5.2, 0.1, 0xd23c3c), ...bicycle(52.6, 12.6, 0.2, 0x2f7fd1), ...bicycle(69.2, 41.9, 0.1, 0x3f7a54),
  ...[[18, 5.4], [30.2, 5.3], [68.4, 5.2]].map(([x, y]): Prop => ({ shape: 'bin', x: x as number, y: y as number, w: 0.6, d: 0.6, h: 0.9, colour: 0x3f7a54 })),
  ...placed(vehicle(0xe8622a, true), [13.4, 27.6, 0], Math.PI / 2)
];

const PROPS: readonly Prop[] = [...HOUSES.flatMap(house), ...CHURCH, ...MARKET, ...TRAFFIC, ...HARBOUR, ...PARK, ...AROUND, ...GATE.walls, ...WASHING.walls, ...PETROL.props];

export const STREET: Environment = {
  ...STREET_THIRD,
  id: 'street',
  area: { w: W, d: D, h: 0 },
  colours: { ...STREET_THIRD.colours, ground: 0xb5b0a4, road: 0x5c6066, surfaces: { ...STREET_THIRD.colours.surfaces, floor: 0x5c6066, earth: 0x9a958a, grass: 0x7f9f4f, leaves: 0xb9803f, gravel: 0xb8ad98, tiles: 0xc2b394, water: 0x6fb6d0 } },
  // Cobbles drive like a track of earth.
  unnamed: ['earth'],
  looks: { ...STREET_THIRD.looks, ground: 'paving', road: 'asphalt', surfaces: { ...STREET_THIRD.looks.surfaces, floor: 'asphalt', earth: 'gravel', tiles: 'paving' } },
  scatter: [{ kind: 'leaf', count: 900, colour: 0xc46a28 }],
  tracks: [{ ...PLAN, slides: true, ...solidOf(PROPS.filter((p) => p.shape !== 'person'), off, 7, true) }],
  makeshift: {
    border: [],
    worn: true,
    covers: [archway(ARCH[0], ARCH[1], HILL, 8.4, 5.4, 3.6, 0xe0c79a).cover, carWash(WASH.x, WASH.y, 0.1, WASH.long, WASH.wide).cover, PETROL.cover, { rect: [UNDER.x - UNDER.long / 2, UNDER.y - 2, UNDER.x + UNDER.long / 2, UNDER.y + 2], clearance: 1.9, props: BRIDGE }],
    post: { shape: 'cylinder', w: 0.09, d: 0.09, h: 1.9, colour: 0xb9bfc4, look: 'metal' },
    pennants: [0xd23c3c, 0xf4f1ea, 0x2f7fd1],
    mark: 0xf4f3ee,
    decks: [{ from: TOP, to: FOOT, look: 'paving', colour: 0xc9b79a, under: 'solid', ledge: 0.3, panel: 400, rail: 0xb9b4a8, railLook: 'concrete', railHeight: 0.2 }],
    movers: [{ parts: [[], placed(CARRIAGE, [0, 0, 0], 0), [], [], placed(CARRIAGE, [0, 0, 0], 0), []] }, { parts: [vehicle(0xc8382e, false), [], []] }, { parts: [vehicle(0x2f7fb8, true), [], []] }],
    ways: [{ border: [], decks: [] }, { border: [], decks: [{ from: [50.4, 59.9], to: [39.8, 60.1], look: 'metal', colour: 0x8a5a44, under: 'none', ledge: 0.2, thick: 0.1, panel: 8 }] }]
  },
  props: PROPS
};
