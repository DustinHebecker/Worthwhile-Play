import { layTrack } from '../plan';
import type { Vec2 } from '../track';
import { bale, BARN_COVER, BARN_PROPS, LOFT, RAMP } from './barn';
import { FIELD_THIRD } from './old/third/field';
import { beam, placed, row } from './things';
import type { Environment, Prop } from './types';
import { fromRoad, lining, puddles, solidOf, strew, winding } from './wild';

/**
 * A maize field. Owner, 2027-01-01: "das Maisfeld sollte 50% oder mehr der Karte ausmachen. Variationen sind trotzdem möglich (Strecke geht
 * durch ein Erdloch ggf. mit dazugehörigem Tier, Bodenbeschaffenheit, gelände, Stoppelfeld, Mähdrescher der fährt, vereinzelter Baum im Feld,
 * etc )." From the farm track through a barn of two floors, over the stubble where the harvester works, into the maize: down to the brook and
 * through it, over the brow by the windmill, through a fox's earth under the one old tree, so narrow that one drives in single file, out past the pumpkins and over a plank bridge
 * home. Two risks: up the ramp to the hay loft and out of its door, and a deer track through the maize and the brook (see docs/design/rc-racer.md §43).
 */
const W = 100;
const D = 70;
const BROOK = winding([[104, 37], [94, 36.4], [86, 37], [78, 36.4], [70, 35.4], [62, 34], [56, 30.6], [48, 28.6], [40, 27.4], [31, 28], [22, 27.2], [14, 28.6], [6, 28], [-4, 29]]);
const BURROW: Vec2 = [51.4, 56];
/** The fox's earth: a low, long mound with a narrow way through it. */
const EARTH: Prop = { shape: 'burrow', x: BURROW[0], y: BURROW[1], z: 0.3, w: 11.4, d: 8.6, h: 2.5, colour: 0x7f9440 };
const MILL: Vec2 = [79.5, 52];
const GREEN = 0x3f7f3a;
const TRACTOR: readonly Prop[] = [
  { shape: 'box', x: 0.2, y: 0, z: 0.42, w: 1.2, d: 0.5, h: 0.5, colour: GREEN, look: 'gloss' },
  { shape: 'box', x: 0.82, y: 0, z: 0.5, w: 0.05, d: 0.4, h: 0.34, colour: 0x24262b },
  { shape: 'cylinder', x: 0.4, y: 0.16, z: 0.9, w: 0.08, d: 0.08, h: 0.5, colour: 0x24262b, look: 'metal' },
  { shape: 'box', x: -0.55, y: 0, z: 0.9, w: 0.62, d: 0.64, h: 0.55, colour: 0x2f4655, look: 'glass' },
  { shape: 'box', x: -0.55, y: 0, z: 1.44, w: 0.78, d: 0.78, h: 0.08, colour: GREEN, look: 'gloss' },
  { shape: 'box', x: -0.5, y: 0, z: 0.4, w: 0.7, d: 0.6, h: 0.5, colour: GREEN, look: 'gloss' },
  ...[-0.44, 0.44].flatMap((y): Prop[] => [
    { shape: 'wheel', x: -0.5, y, w: 1, d: 0.26, h: 1, colour: 0x24262b },
    { shape: 'wheel', x: 0.55, y: y * 0.85, w: 0.56, d: 0.18, h: 0.56, colour: 0x24262b }
  ])
];
const TRAILER: readonly Prop[] = [
  { shape: 'box', x: 0, y: 0, z: 0.45, w: 1.7, d: 0.95, h: 0.1, colour: 0x8f6a44, look: 'wood' },
  ...[-0.42, 0.42].map((y): Prop => ({ shape: 'box', x: 0, y, z: 0.55, w: 1.7, d: 0.06, h: 0.3, colour: 0xa47c52, look: 'wood' })),
  { shape: 'bale', x: -0.3, y: 0, z: 0.55, w: 0.95, d: 0.72, h: 0.5, colour: 0xd8b04c, look: 'straw' },
  { shape: 'box', x: 1.05, y: 0, z: 0.45, w: 0.6, d: 0.07, h: 0.06, colour: 0x3b3f45 },
  ...[-0.5, 0.5].map((y): Prop => ({ shape: 'wheel', x: -0.2, y, w: 0.62, d: 0.16, h: 0.62, colour: 0x24262b }))
];

const HARVESTER: readonly Prop[] = [
  { shape: 'box', x: -3.1, y: 0, z: 0.7, w: 3, d: 1.5, h: 1.3, colour: 0xe0b52c, look: 'gloss' },
  { shape: 'box', x: -3.5, y: 0, z: 2, w: 1.9, d: 1.4, h: 0.3, colour: 0xc99e20, look: 'gloss' },
  { shape: 'box', x: -1.45, y: 0, z: 1.05, w: 0.8, d: 1.3, h: 1.25, colour: 0x2f4655, look: 'glass' },
  { shape: 'box', x: -1.45, y: 0, z: 2.3, w: 1, d: 1.5, h: 0.1, colour: 0xe0b52c, look: 'gloss' },
  ...[-0.85, 0.85].flatMap((y): Prop[] => [{ shape: 'wheel', x: -1.8, y, w: 1.3, d: 0.42, h: 1.3, colour: 0x24262b }, { shape: 'wheel', x: -4.1, y: y * 0.85, w: 0.8, d: 0.28, h: 0.8, colour: 0x24262b }]),
  { shape: 'box', x: -0.1, y: 0, z: 0.14, w: 0.7, d: 2.7, h: 0.3, colour: 0xb5392c, look: 'gloss' },
  { shape: 'cylinder', axis: 'y', x: 0.15, y: 0, z: 0.35, w: 0.7, d: 2.6, h: 0.7, colour: 0xd2452f, look: 'metal' },
  beam([-3, 0.8, 2.1], [-3.1, 2.6, 2.7], 0.24, 0.24, { colour: 0xe0b52c, look: 'gloss' })
];


const PLAN = layTrack({
  id: 'field-6',
  free: true,
  width: 3.4,
  gates: 64,
  pace: 1.14,
  base: 'earth',
  off: 'earth',
  layered: true,
  verge: 4,
  land: {
    w: W,
    d: D,
    roll: [{ size: 17, high: 0.6, seed: 21 }, { size: 6, high: 0.16, seed: 5 }],
    hills: [
      // The swell the harvester works on, the windmill's hill, the rises in the far corner and behind the burrow.
      { at: [68, 8], rx: 18, ry: 8, high: 1.5 },
      { at: [84, 48], rx: 14, ry: 10, high: 3.4 },
      { at: [95, 20], rx: 9, ry: 11, high: 1.5 },
      { at: [28, 62], rx: 14, ry: 10, high: 1.7 },
      { at: [7, 48], rx: 8, ry: 11, high: 1.2 },
      { at: [64, 23], rx: 9, ry: 6, high: 1.1 }
    ],
    // Grass round the pumpkins, the fox's mound and the mill; the maize, which holds a car up; the rest is stubble.
    patches: [
      { at: BURROW, rx: 5.7, ry: 1, surface: 'earth', square: true },
      { at: BURROW, rx: 7, ry: 5.4, surface: 'grass', square: true },
      { at: MILL, rx: 3.4, ry: 3.4, surface: 'grass' },
      { at: [18, 22], rx: 15, ry: 5, surface: 'grass', square: true },
      { at: [74, 26], rx: 27, ry: 11.5, surface: 'maize', square: true },
      { at: [57, 52], rx: 43, ry: 19, surface: 'maize', square: true }
    ],
    flats: [{ rect: [6, 6, 47.5, 17.5], z: 0.1, soft: 3 }, { rect: [45, 51, 58, 61], z: 0.3, soft: 3 }],
    brooks: [{ line: BROOK, half: 0.9, z: -0.95, soft: 3.1, water: -0.84 }]
  },
  start: [13, 10],
  corners: [[10, 10.1, 0], [24, 10.1, 0], [39, 10.3, 0], [48.6, 10.3, 0], [52.6, 3.2, 0], [60, 3.4, 0], [67, 9.6, 0], [77, 11, 0], [88, 10, 0], [94, 20, 0], [89, 30.5, 0], [78, 30, 0], [69, 24.5, 0], [59, 24, 0], [53.6, 30, 0], [55.4, 39.4, 0], [66, 42.4, 0], [79, 42, 0], [91, 48, 0], [89, 61, 0], [74, 63, 0], [61, 56, 0], [56.5, 56, 0], [51.5, 56, 0], [46.5, 56, 0], [41.5, 56.4, 0], [32, 62, 0], [16, 62, 0], [7, 51, 0], [13, 39, 0], [28, 37, 0], [31, 27, 0], [18, 22, 0], [5, 20.6, 0], [2.5, 12, 0]],
  widths: [[0, 4.2], [18, 2.9], [34, 2.9], [44, 4], [76, 4], [88, 3], [126, 3], [135, 3.4], [152, 3], [176, 3.4], [209, 3], [217, 2.1], [220, 1.5], [232.4, 1.5], [237, 2.8], [250, 3.8], [288, 3], [300, 2.8], [311, 2.8], [320, 3.4]],
  // In two parts that meet beside the loft: what holds on both ends only would also open the ramp and the loft.
  open: [[310, 30, 0], [30, 301, 0]],
  // Long waves over the stubble, a brow by the mill, ruts and potholes in the maize, washboard.
  humps: [[6, 3, 0.1], [338, 4, 0.2], [60, 7, 0.34], [67.5, 7, 0.38], [74.5, 6, 0.28], [103, 4, 0.22], [108, 4, 0.26], [193, 5, 0.34], [211, 3, 0.14], [324, 4, 0.22]],
  leaps: [[172.5, 3, 0.5, 4], [247, 2.8, 0.5, 3.5]],
  ripples: [[92, 99, 0.045, 0.75], [276, 284, 0.05, 0.8]],
  dents: [[114, 0.8, 0.7, -0.14], [117, -0.7, 0.75, -0.14], [120, 0.3, 0.7, -0.13], [152, 0.6, 0.6, -0.12], [155, -0.5, 0.65, -0.13], [200, -0.5, 0.7, -0.14], [203, 0.6, 0.7, -0.13], [291, 0.5, 0.7, -0.14], [331, -0.6, 0.7, -0.13]],
  bridges: [[301, 310, 0.3]],
  floors: [[18, 32.6, 'dust'], [32.6, 56, 'gravel'], [129.6, 137, 'gravel'], [148, 161, 'mud'], [196, 207, 'mud'], [301, 310, 'floor']],
  obstacles: [[258, 1.25, 0.5], [266.5, -1.25, 0.5], [274, 1.1, 0.5]],
  movers: [
    // The harvester, up and down the stubble, its reel over the edge of the track; the fox beside the way into its earth.
    { path: [[58, 13.6], [84, 13.6]], period: 2400, parts: [{ back: 0, radius: 1.25 }, { back: 2, radius: 0.9 }, { back: 3.6, radius: 0.85 }] },
    { path: [[57.9, 58], [57.9, 61]], period: 900, parts: [{ back: 0, radius: 0.3 }] }
  ],
  pads: [[9, 'turbo', 'rocket', 'oil'], [84, 'spikes', 'turbo', 'rocket'], [163, 'tape', 'spring', 'turbo'], [240, 'fan', 'oil', 'bumper'], [314, 'rocket', 'turbo', 'oil']],
  ways: [
    {
      // Up the ramp to the hay loft, along it, and out of its door.
      instead: [2, 5],
      corners: [[27, 13.6, 0], [33, 14.5, 0], [41, 14.2, 0], [49, 14.3, 0], [58, 12, 0]],
      widths: [[10, 2.6], [[30.5, 14.2], 1.8], [[46, RAMP], 1.8], [[54, 13], 2.6]],
      bridges: [[[31.4, 14.3], [47.4, RAMP], [[(LOFT.from - 31.4) / 16, LOFT.z], [0.9, LOFT.z], [0.985, LOFT.z + 0.5]]]],
      open: [[[47.4, RAMP], [31.4, 14.3], 0]],
      floors: [[[31.4, 14.3], [47.4, RAMP], 'floor'], [[47.4, RAMP], [54, 13], 'dust']]
    },
    {
      // Where the deer go: through the maize and the brook, instead of round the bend.
      instead: [13, 15],
      corners: [[65, 26.4, 0], [64.4, 33, 0], [59.8, 35.6, 0], [60.8, 41, 0]],
      widths: [[108, 2.6], [[66, 29], 1.5], [[60.4, 37.4], 1.5], [[62.6, 41], 2.6]],
      floors: [[[66, 27.4], [65.6, 31.6], 'mud'], [[65.6, 31.6], [61.4, 35], 'gravel'], [[61.4, 35], [62, 40.6], 'mud']]
    }
  ]
});
const off = fromRoad(PLAN);

/** Where nothing is sown: the farm with the barn, the stubble, the pumpkins, a strip on the left, the burrow, the windmill. */
const FREE: readonly (readonly [number, number, number, number])[] = [[0, 0, 47, 17.9], [47, 0, 83.5, 15.4], [0, 17.9, 24, 27], [0, 46, 4.4, 59]];
const round = (x: number, y: number, [a, b]: Vec2, r: number): boolean => Math.hypot(x - a, y - b) < r;
const BANK = BROOK.filter((_, i) => i % 2 === 0);
const sown = (x: number, y: number): boolean =>
  x > 0 && y > 0 && x < W && y < D && FREE.every(([x0, y0, x1, y1]) => x < x0 || x > x1 || y < y0 || y > y1) && !round(x, y, MILL, 3.4) && !(Math.abs(x - BURROW[0]) < 7 && Math.abs(y - BURROW[1]) < 5.4) && !BANK.some((p) => round(x, y, p, 2.1));
/** How far a piece of a row, a metre or so long, stands from the nearest road. */
const aside = (p: Prop): number => Math.min(off(p.x - 0.6, p.y), off(p.x, p.y), off(p.x + 0.6, p.y));
/** The maize stands in rows as dense as it grows along the track; behind them it is one green mass. */
const ROW = 0.8;
const PIECE = 1.24;
const CROP: readonly Prop[] = Array.from({ length: Math.floor(D / ROW) * Math.floor(W / PIECE) }, (_, i): Prop => {
  const [k, r] = [i % Math.floor(W / PIECE), Math.floor(i / Math.floor(W / PIECE))];
  return { shape: 'corn', x: Math.round((0.6 + k * PIECE + (r % 2) * 0.5) * 100) / 100, y: Math.round((0.4 + r * ROW) * 100) / 100, w: PIECE, d: 0.3, h: 1.9 + ((i * 13) % 5) * 0.07, colour: [0x5f8f38, 0x6a9a3e, 0x557f33][(i * 7) % 3] as number };
}).filter((p) => {
  if (!sown(p.x, p.y)) return false;
  const e = aside(p);
  // Also where it ends at open ground that is seen from the track.
  return e > 0.3 && (e < 1.55 || (e < 7 && ![[-0.9, 0], [0.9, 0], [0, -0.9], [0, 0.9]].every(([a, b]) => sown(p.x + (a as number), p.y + (b as number)))));
});
const SIZE = 1;
const MASS: readonly Vec2[] = Array.from({ length: W * D }, (_, i): Vec2 => [i % W, Math.floor(i / W)]).filter(([x, y]) => [[0, 0], [SIZE, 0], [0, SIZE], [SIZE, SIZE]].every(([a, b]) => sown(x + (a as number), y + (b as number)) && off(x + (a as number), y + (b as number)) > 1.4));
/** Share of the place that is under maize. */
export const MAIZE = (MASS.length + CROP.length * PIECE * ROW) / (W * D);

const YARD: readonly Prop[] = [
  // Two silos, the dung heap with its fork, milk churns, a trough.
  ...[[24.2, 2.2, 1.3, 6.4], [27.3, 2, 1.05, 5.2]].flatMap(([x, y, r, h]): Prop[] => [
    { shape: 'cylinder', x: x as number, y: y as number, w: (r as number) * 2, d: (r as number) * 2, h: h as number, colour: 0xc3c8cc, look: 'metal' },
    ...[1, 2, 3, 4].map((k): Prop => ({ shape: 'cylinder', x: x as number, y: y as number, z: (k * (h as number)) / 5, w: (r as number) * 2 + 0.06, d: (r as number) * 2 + 0.06, h: 0.07, colour: 0x9aa1a6, look: 'metal' })),
    { shape: 'cone', x: x as number, y: y as number, z: h as number, w: (r as number) * 2.1, d: (r as number) * 2.1, h: 0.9, colour: 0x8f979c, look: 'metal' }
  ]),
  { shape: 'heap', x: 17, y: 3.4, z: 0.1, w: 3, d: 2.2, h: 1.2, colour: 0x4f3a24, look: 'straw' },
  beam([18, 4, 0.5], [18.3, 4.4, 1.8], 0.05, 0.05, { colour: 0xc9a878, look: 'wood' }),
  { shape: 'box', x: 21.4, y: 16.2, w: 2.2, d: 0.6, h: 0.5, colour: 0x8c949b, look: 'metal' },
  // A tractor that rests, a hay waggon, a tank of diesel on its stand, bales.
  ...placed(TRACTOR, [13, 15.4, 0], 0.3),
  ...placed(TRAILER, [17.4, 15.6, 0], 0.1),
  { shape: 'cylinder', axis: 'x', x: 10.6, y: 4.2, z: 0.9, w: 2, d: 1, h: 1, colour: 0xc9562c, look: 'metal' },
  ...[-0.7, 0.7].map((s): Prop => ({ shape: 'box', x: 10.6 + s, y: 4.2, w: 0.12, d: 0.9, h: 1, colour: 0x5b5f66, look: 'metal' })),
  ...[0, 1, 2].map((k) => bale(23.6 + k * 1.16, 17.6, 0)), ...[0, 1].map((k) => bale(24.2 + k * 1.16, 17.6, 0.56)),
  ...row(8, (i): Prop => ({ shape: 'box', x: 6, y: 5.9, w: 0.14, d: 0.14, h: 1, colour: i % 2 ? 0x8f6a44 : 0xa47c52, look: 'wood' }), 2, 0),
  { shape: 'box', x: 13, y: 5.9, z: 0.7, w: 14, d: 0.07, h: 0.12, colour: 0x9a7448, look: 'wood' }
];
const ROLL = (r: number, i: number): Omit<Prop, 'x' | 'y'> => ({ shape: 'bale', w: 1.1, d: 0.95, h: 0.95, colour: i % 2 ? 0xd8b04c : 0xcfa544, look: 'straw', rot: r * 3 });
/** The stubble: short straw in rows along the track, bales the harvester left. */
const STUBBLE: readonly Prop[] = [
  ...Array.from({ length: 30 * 22 }, (_, i): Prop => ({ shape: 'stubble', x: 48.6 + (i % 30) * 1.24, y: 0.5 + Math.floor(i / 30) * 0.8, w: 1.2, d: 0.2, h: 0.2, colour: 0xd9b65c })).filter((p) => p.x < 86 && !sown(p.x, p.y) && aside(p) > 0.35 && aside(p) < 4.5),
  ...Array.from({ length: 9 * 44 }, (_, i): Prop => ({ shape: 'stubble', x: 0.8 + (i % 9) * 1.24, y: 35 + Math.floor(i / 9) * 0.8, w: 1.2, d: 0.2, h: 0.2, colour: 0xcfae58 })).filter((p) => !sown(p.x, p.y) && aside(p) > 0.35 && aside(p) < 3.5),
  ...strew(off, { at: [66, 7], rx: 17, ry: 6.5, n: 40, seed: 41, clear: 1, apart: 3.4, make: ROLL }).filter((p) => Math.abs(p.x - 74) > 2.4 && p.y > 1 && !sown(p.x, p.y)),
  ...strew(off, { at: [6, 52], rx: 5, ry: 15, n: 16, seed: 43, clear: 0.9, apart: 3.4, make: ROLL }).filter((p) => p.x > 1 && p.y < 69)
];
/** What lies about the fox's mound: bushes, earth it has dug out, a cub that looks out. */
const MOUND: readonly Prop[] = [
  { shape: 'fox', x: BURROW[0] + 6.3, y: BURROW[1] - 1.7, w: 0.5, d: 0.24, h: 0.3, colour: 0xd0662c, rot: -0.3 },
  ...[3, -3].map((s, i): Prop => ({ shape: 'bush', x: BURROW[0] + s, y: BURROW[1] + (i ? 4 : -4.4), w: 1.6, d: 1.3, h: 1, colour: 0x5a8a3c })),
  ...row(7, (i): Prop => ({ shape: 'rock', x: BURROW[0] + 6 + ((i * 5) % 7) * 0.24, y: BURROW[1] - 2.4 + ((i * 3) % 4) * 0.4, w: 0.34, d: 0.3, h: 0.2, colour: 0x8a7350 }), 0, 0)
];
const OAK: Prop = { shape: 'tree', x: BURROW[0], y: BURROW[1], z: 2.6, w: 7.4, d: 7.4, h: 7.6, colour: 0x4f8638 };
/** Pumpkins in rows between the barn and the brook. */
const PUMPKINS: readonly Prop[] = [
  ...Array.from({ length: 12 * 5 }, (_, i): Prop => ({ shape: 'pumpkin', x: 8 + (i % 12) * 1.9 + ((i * 7) % 5) * 0.12, y: 24.6 - Math.floor(i / 12) * 1.9 + ((i * 3) % 4) * 0.1, w: 0.5 + (i % 3) * 0.08, d: 0.5 + (i % 3) * 0.08, h: 0.42, colour: i % 4 ? 0xe8772a : 0xd9642a })).filter((p) => off(p.x, p.y) > 0.5 && off(p.x, p.y) < 5),
  ...Array.from({ length: 10 * 5 }, (_, i): Prop => ({ shape: 'fern', x: 8.9 + (i % 10) * 2.1, y: 24.2 - Math.floor(i / 10) * 1.9, w: 1, d: 1, h: 0.34, colour: 0x5a8a3c })).filter((p) => off(p.x, p.y) > 0.7 && off(p.x, p.y) < 4)
];
const LEAF = [0x5b9440, 0x6a9e48, 0x4f8638] as const;

const PROPS: readonly Prop[] = [
  ...CROP,
  ...BARN_PROPS,
  ...YARD,
  ...STUBBLE,
  ...MOUND,
  ...PUMPKINS,
  ...puddles(PLAN),
  // The windmill on its hill, a scarecrow in the stubble.
  { shape: 'cylinder', x: MILL[0], y: MILL[1], w: 3.2, d: 3.2, h: 4.4, colour: 0xe9e2d0, look: 'plaster' },
  { shape: 'cone', x: MILL[0], y: MILL[1], z: 4.4, w: 3.7, d: 3.7, h: 1.7, colour: 0x7a4a33, look: 'wood' },
  { shape: 'box', x: MILL[0], y: MILL[1] - 1.62, w: 0.9, d: 0.08, h: 1.5, colour: 0x6b4a2f, look: 'wood' },
  ...[0.4, 1.97, 3.54, 5.11].map((a): Prop => beam([MILL[0] + Math.cos(a) * 0.3, MILL[1] - 1.9, 4.3 + Math.sin(a) * 0.3], [MILL[0] + Math.cos(a) * 3, MILL[1] - 1.9, 4.3 + Math.sin(a) * 3], 0.06, 0.55, { colour: 0xf4f1ea, look: 'fabric' })),
  { shape: 'box', x: 57.6, y: 14.6, w: 0.09, d: 0.09, h: 1.9, colour: 0x8f6a44, look: 'wood' },
  { shape: 'box', x: 57.6, y: 14.6, z: 1.25, w: 1.5, d: 0.08, h: 0.08, colour: 0x8f6a44, look: 'wood' },
  { shape: 'box', x: 57.6, y: 14.6, z: 0.75, w: 0.6, d: 0.24, h: 0.65, colour: 0x4a6fa8, look: 'fabric' },
  { shape: 'sphere', x: 57.6, y: 14.6, z: 1.42, w: 0.36, d: 0.36, h: 0.38, colour: 0xe8d3a0, look: 'fabric' },
  { shape: 'cone', x: 57.6, y: 14.6, z: 1.72, w: 0.6, d: 0.6, h: 0.35, colour: 0xc9a24a, look: 'straw' },
  // Poplars, reeds and stones along the brook; hedges at the edge of the stubble and behind the farm.
  ...BROOK.filter((_, i) => i % 8 === 3).map(([x, y], i): Prop => ({ shape: 'tree', x: x + 0.6, y: y + (i % 2 ? 2.6 : -2.6), w: 1.5, d: 1.5, h: 4.6 + (i % 3) * 0.5, colour: 0x7aa04c })).filter((p) => off(p.x, p.y) > 1.2 && p.x > 2 && p.x < W - 2),
  ...BROOK.filter((_, i) => i % 3 === 0).map(([x, y], i): Prop => ({ shape: i % 2 ? 'rock' : 'reeds', x, y: y + (i % 4 < 2 ? 1.5 : -1.6), w: 0.6 + (i % 3) * 0.2, d: 0.6, h: i % 2 ? 0.4 : 0.9, colour: i % 2 ? 0x9a9b94 : 0x7d9a4c })).filter((p) => off(p.x, p.y) > 0.3),
  ...row(13, (i): Prop => ({ shape: 'bush', x: 46, y: 1 + ((i * 3) % 2) * 0.3, w: 2.2, d: 1.5, h: 1.3 + (i % 3) * 0.3, colour: LEAF[i % 3] as number }), 3, 0).filter((p) => off(p.x, p.y) > 1.1),
  ...strew(off, { at: [6, 4], rx: 6, ry: 4, n: 14, seed: 13, clear: 2, apart: 2.4, make: (r, i) => ({ shape: 'tree', w: 2.4 + r, d: 2.4 + r, h: 3.6 + r * 1.6, colour: LEAF[i % 3] as number }) }).filter((p) => p.x > 1 && p.y > 1 && p.y < 5 && p.x < 8.6),
  // Stakes with a string along the pumpkins, stones on the bare bits of the track.
  ...lining(PLAN, off, { from: 312, to: 328, side: 1, gap: 0.5, every: 2, make: () => ({ shape: 'box', w: 0.07, d: 0.07, h: 0.8, colour: 0xa47c52, look: 'wood' }) }),
  ...lining(PLAN, off, { from: 57, to: 82, side: -1, gap: 0.4, every: 2.3, make: (i) => ({ shape: 'rock', w: 0.36 + (i % 3) * 0.1, d: 0.3, h: 0.2, colour: 0xa09a8a }) })
];

export const FIELD: Environment = {
  ...FIELD_THIRD,
  id: 'field',
  area: { w: W, d: D, h: 0 },
  colours: { ...FIELD_THIRD.colours, ground: 0xcfae5e, road: 0x94704a, surfaces: { ...FIELD_THIRD.colours.surfaces, grass: 0x8fa64c, gravel: 0xb3aa98, mud: 0x6b4a33, maize: 0x6b4a33, floor: 0xa87c4c, dust: 0xa8926a, sand: 0xd8b85e, water: 0x5fa0b8 } },
  looks: { ...FIELD_THIRD.looks, ground: 'straw', road: 'earth', surfaces: { ...FIELD_THIRD.looks.surfaces, sand: 'straw', floor: 'boards' } },
  scatter: [
    { kind: 'straw', count: 700, colour: 0xe0c070 },
    { kind: 'stone', count: 220, colour: 0x9a958a }
  ],
  tracks: [{ ...PLAN, slides: true, ...solidOf([...PROPS, EARTH].filter((p) => p.shape !== 'corn' && p.shape !== 'stubble' && p.shape !== 'fern' && p.shape !== 'hen' && p.shape !== 'fox'), off, 7, true) }],
  makeshift: {
    border: [],
    covers: [BARN_COVER, { rect: [BURROW[0] - 5.7, BURROW[1] - 2.6, BURROW[0] + 5.7, BURROW[1] + 2.6], clearance: 1.5, props: [EARTH] }],
    worn: true,
    crown: 0x7f9a44,
    crop: { at: MASS, size: SIZE, high: 1.95, colour: 0x6a8a3a },
    high: [OAK],
    post: { shape: 'cylinder', w: 0.1, d: 0.1, h: 1.9, colour: 0x8f6a44, look: 'wood' },
    pennants: [0xe0b52c, 0xf4f1ea, 0x5f8f38, 0xd2452f],
    mark: 0xf4f1ea,
    obstacles: [0, 1, 2].map((i): readonly Prop[] => [{ shape: 'bale', x: 0, y: 0, w: 1, d: 0.8, h: 0.8, colour: 0xd8b04c, look: 'straw', rot: i * 0.9 }]),
    decks: [{ from: 301, to: 310, look: 'boards', colour: 0xa87c4c, under: 'posts', post: 0x6b4a2f, ledge: 0.1, thick: 0.1, panel: 3, rail: 0x8f6a44, railLook: 'wood', railHeight: 0.24 }],
    movers: [{ parts: [HARVESTER, [], []] }, { parts: [[{ shape: 'fox', x: 0, y: 0, w: 0.95, d: 0.4, h: 0.52, colour: 0xc9582a }]] }],
    ways: [
      { border: [], decks: [{ from: [31.4, 14.3], to: [47.4, RAMP], look: 'boards', colour: 0xb98a50, under: 'posts', post: 0x7a5638, ledge: 0.06, thick: 0.1, panel: 4, rail: 0x8f6a44, railLook: 'wood', railHeight: 0.26 }] },
      { border: [], decks: [] }
    ]
  },
  props: PROPS
};
