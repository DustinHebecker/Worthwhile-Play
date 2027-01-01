import { layTrack } from '../../../plan';
import { FIELD_THIRD } from '../third/field';
import { hall } from '../../halls';
import { beam, fence, placed, row } from '../../things';
import type { Environment, Prop } from '../../types';
import { fromRoad, solidOf, strew, winding } from '../../wild';

/**
 * The layout of 2027-01-01, kept for races saved there; never offered for new races.
 * A farm among hills: the widest and fastest place. Owner, 2027-01-01: "Ein Feld wie ein realistisches Maisfeld mit Bauernhof, Traktor
 * etc." From the farmyard through the barn, past the silos and the pasture over long waves of ground, where a tractor crosses with its
 * trailer; through a ford, off the brow of the windmill's hill into maize that stands higher than a car can see; down a sunken lane and
 * between hay bales back over the brook. Two risks: down the stony bed of the brook, and a narrow lane straight through the maize
 * (see docs/design/rc-racer.md §42).
 */
const W = 100;
const D = 70;
const BROOK = winding([[104, 31], [94, 29.5], [87, 30.5], [78, 28.5], [69, 30.5], [60, 27.6], [50, 28], [40, 25.5], [31, 27.5], [22, 26], [14, 27.2], [6, 25], [-4, 26]]);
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

const PLAN = layTrack({
  id: 'field-5',
  free: true,
  width: 3.4,
  gates: 52,
  pace: 1.14,
  base: 'earth',
  off: 'grass',
  layered: true,
  verge: 6.5,
  land: {
    w: W,
    d: D,
    roll: [{ size: 17, high: 0.7, seed: 21 }, { size: 6, high: 0.15, seed: 5 }],
    hills: [
      // The ridge between the road out and the road back, the windmill's hill, the rise before the sunken lane.
      { at: [56, 19], rx: 27, ry: 7.5, high: 2.6 },
      { at: [84, 45], rx: 15, ry: 13, high: 3.8 },
      { at: [38, 60], rx: 17, ry: 10, high: 2.4 },
      { at: [91, 13], rx: 12, ry: 9, high: 1.6 },
      { at: [8, 46], rx: 9, ry: 12, high: 1.3 },
      { at: [22, 44], rx: 9, ry: 7, high: -1 }
    ],
    // Ploughed soil under the maize.
    patches: [{ at: [47, 46], rx: 13, ry: 13, surface: 'mud' }, { at: [62, 46], rx: 12, ry: 12.5, surface: 'mud' }],
    // The yard, the barn.
    flats: [{ rect: [9, 0, 28, 13.6], z: 0.1, soft: 2.5 }, { rect: [29, 2.4, 40, 12], z: 0.1, soft: 2.5 }],
    brooks: [{ line: BROOK, half: 0.9, z: -0.9, soft: 2.6, water: -0.82 }]
  },
  start: [20, 8.5],
  corners: [[18, 8.4, 0], [36, 6, 0], [56, 8, 0], [76, 10, 0], [91, 18, 0], [89, 33, 0], [83, 46, 0], [71, 47, 0], [63.5, 41.5, 0], [55.5, 37, 0], [45.5, 36, 0], [37, 44, 0], [42, 58, 0], [32, 66, 0], [14, 62, 0], [7, 47, 0], [16, 35, 0], [14.4, 21.5, 0], [6.5, 17, 0], [8, 9.6, 0]],
  widths: [[0, 4.4], [50, 4], [68, 3.9], [98, 3.9], [118, 3.9], [134, 2.8], [150, 3], [168, 2.8], [186, 4.2], [205, 3.5], [224, 3.4]],
  open: [[[14.2, 23.2], [15.2, 31.3], 0]],
  // Long waves on the way out, a brow, ruts; a kicker of earth before the bales.
  humps: [[24.5, 7, 0.32], [31.5, 7, 0.36], [38, 6, 0.28], [222, 4, 0.24]],
  leaps: [[99.5, 3, 0.66, 4], [183, 2.8, 0.5, 3.5]],
  ripples: [[52, 62, 0.05, 0.8], [226, 233, 0.045, 0.7]],
  dents: [[41, 0.9, 0.7, -0.13], [43.5, -0.7, 0.75, -0.14], [46.5, 0.2, 0.7, -0.13], [154, 0.6, 0.6, -0.12], [157, -0.5, 0.65, -0.12], [209, 0.5, 0.7, -0.14], [212, -0.6, 0.7, -0.13]],
  // The sunken lane: worn a metre deep into the hill by centuries of carts.
  heights: [[0, 0], [158, 0], [164, -0.95], [177, -0.95], [182, 0]],
  bridges: [[[15.2, 31.3], [14.2, 23.2], 0.3]],
  floors: [[246, 9.4, 'floor'], [9.4, 19.4, 'dust'], [[15.2, 31.3], [14.2, 23.2], 'floor'], [208, 216, 'mud']],
  obstacles: [[191, 1, 0.5], [195.5, -0.9, 0.5], [200, 0.9, 0.5]],
  movers: [{ path: [[47, 1.5], [47, 17.5]], period: 1040, parts: [{ back: 0, radius: 0.55 }, { back: 0.6, radius: 0.5 }, { back: 1.8, radius: 0.55 }, { back: 2.5, radius: 0.55 }] }],
  pads: [[7, 'turbo', 'rocket', 'oil'], [91, 'spikes', 'turbo', 'rocket'], [140, 'tape', 'spring', 'turbo'], [188, 'fan', 'oil', 'bumper']],
  ways: [
    {
      // Down the bed of the brook, over its stones, instead of up to the windmill.
      instead: [5, 9],
      corners: [[86, 29.5, 0], [76, 29, 0], [66, 29.6, 0], [58, 32, 0]],
      widths: [[73, 2.8], [[84, 29.6], 1.9], [[64, 30], 1.9], [[54, 33.6], 2.6]],
      floors: [[[86.4, 28], [60.5, 31], 'gravel']],
      dents: [[[80, 29.3], 0.4, 0.5, 0.16], [[74, 29.3], -0.4, 0.55, 0.18], [[69, 29.5], 0.4, 0.5, 0.16]]
    },
    {
      // Straight through the maize.
      instead: [9, 11],
      corners: [[55, 42, 0], [45.5, 47.5, 0]],
      widths: [[[59, 41], 2.2], [[55, 42.4], 1.3], [[46, 47.4], 1.3], [[42, 53], 2.4]],
      humps: [[[51, 44.4], 3, 0.24]],
      floors: [[[52, 44], [48, 46.4], 'mud']]
    }
  ]
});
const off = fromRoad(PLAN);
const LEAF = [0x5b9440, 0x6a9e48, 0x4f8638] as const;
const inMaize = (x: number, y: number): boolean => ((x - 55) / 20.5) ** 4 + ((y - 46.5) / 14) ** 4 < 1 && (x < 70 || y < 42);
/** The maize stands in rows, close by the track and its lane as dense as it grows, thinner where nobody sees into it. */
const CROP: readonly Prop[] = Array.from({ length: 36 * 36 }, (_, i): Prop => {
  const [k, r] = [i % 36, Math.floor(i / 36)];
  return { shape: 'corn', x: Math.round((33.5 + k * 1.2 + (r % 2) * 0.5) * 100) / 100, y: Math.round((32.4 + r * 0.8) * 100) / 100, w: 1.24, d: 0.3, h: 1.9 + ((i * 13) % 5) * 0.07, colour: [0x5f8f38, 0x6a9a3e, 0x557f33][(i * 7) % 3] as number };
}).filter((p, i) => {
  const e = Math.min(off(p.x - 0.6, p.y), off(p.x, p.y), off(p.x + 0.6, p.y));
  return inMaize(p.x, p.y) && e > 0.3 && (e < 4 || (Math.floor(i / 36) % 2 === 0 && e < 12));
});
/** The barn the road runs through. */
const BARN = hall({ at: [34.5, 7.25], long: 9, wide: 6.4, along: 'x', high: 3.1, rise: 2.4, floor: 0.1, wall: { colour: 0xa63c2c, look: 'boards' }, roof: { colour: 0x6c6f73, look: 'metal' }, base: { colour: 0x9a8a6c, look: 'boards' }, frame: 0xf1ede2, doors: 0xa63c2c });
const bale = (x: number, y: number, z: number, rot = 0): Prop => ({ shape: 'bale', x, y, z, w: 1.1, d: 0.62, h: 0.56, colour: (x * 7 + y * 3) % 2 > 1 ? 0xd8b04c : 0xcfa544, look: 'straw', rot });
const YARD: readonly Prop[] = [
  // Cobbles, the farmhouse with its door and windows, a bench before it.
  { shape: 'box', x: 18.8, y: 6.9, z: -0.3, w: 18.4, d: 13, h: 0.306, colour: 0xa39c8e, look: 'paving' },
  { shape: 'box', x: 20.5, y: 0.6, w: 10, d: 3.8, h: 3.2, colour: 0xe9dfc8, look: 'plaster' },
  beam([20.5, -1.7, 3.1], [20.5, 0.6, 5.2], 10.8, 0.16, { colour: 0x8f4030, look: 'brick' }),
  beam([20.5, 2.9, 3.1], [20.5, 0.6, 5.2], 10.8, 0.16, { colour: 0x8f4030, look: 'brick' }),
  { shape: 'box', x: 23.4, y: 0.6, z: 4.4, w: 0.8, d: 0.8, h: 1.7, colour: 0x9a4a38, look: 'brick' },
  { shape: 'box', x: 20.5, y: 2.54, w: 1.1, d: 0.1, h: 2, colour: 0x3f6a4a, look: 'boards' },
  ...[16.8, 18.7, 22.3, 24.2].map((x): Prop => ({ shape: 'window', x, y: 2.52, z: 1, w: 1, d: 0.12, h: 1.1, colour: 0xbfe0ee, look: 'wood' })),
  { shape: 'box', x: 18.2, y: 3.1, z: 0.38, w: 1.6, d: 0.4, h: 0.08, colour: 0x8a6844, look: 'wood' },
  ...[17.6, 18.8].map((x): Prop => ({ shape: 'box', x, y: 3.1, w: 0.08, d: 0.36, h: 0.38, colour: 0x8a6844, look: 'wood' })),
  // Two silos, the dung heap with its fork, a trough, milk churns.
  ...[[41.4, 1.7, 1.15, 6.2], [43.9, 1.5, 0.95, 5]].flatMap(([x, y, r, h]): Prop[] => [
    { shape: 'cylinder', x: x as number, y: y as number, w: (r as number) * 2, d: (r as number) * 2, h: h as number, colour: 0xc3c8cc, look: 'metal' },
    ...[1, 2, 3, 4].map((k): Prop => ({ shape: 'cylinder', x: x as number, y: y as number, z: (k * (h as number)) / 5, w: (r as number) * 2 + 0.06, d: (r as number) * 2 + 0.06, h: 0.07, colour: 0x9aa1a6, look: 'metal' })),
    { shape: 'cone', x: x as number, y: y as number, z: h as number, w: (r as number) * 2.1, d: (r as number) * 2.1, h: 0.9, colour: 0x8f979c, look: 'metal' }
  ]),
  { shape: 'heap', x: 11.6, y: 2.4, z: 0.1, w: 2.6, d: 2, h: 1.1, colour: 0x4f3a24, look: 'straw' },
  beam([12.4, 2.9, 0.5], [12.7, 3.3, 1.7], 0.05, 0.05, { colour: 0xc9a878, look: 'wood' }),
  ...row(3, (i): Prop => ({ shape: 'barrel', x: 14, y: 2.6, w: 0.42, d: 0.42, h: 0.75, colour: i % 2 ? 0xb9bfc4 : 0xa9b0b5 }), 0.55, 0.1),
  { shape: 'box', x: 27.4, y: 12.5, w: 2, d: 0.6, h: 0.5, colour: 0x8c949b, look: 'metal' },
  // A tractor that rests, a hay waggon, bales stacked beside the barn.
  ...placed(TRACTOR, [15.4, 13, 0], 0.3),
  ...placed(TRAILER, [21.6, 12.9, 0], 0.1),
  ...[0, 1, 2, 3].flatMap((k) => [0, 1].map((j) => bale(31.4 + k * 1.16, 11.3 + j * 0.66, 0))), ...[0, 1, 2].map((k) => bale(32 + k * 1.16, 11.6, 0.56)), bale(32.8, 11.6, 1.12),
  ...[0, 1, 2].map((k) => bale(31.6 + k * 1.2, 9.95, 0)), bale(32.2, 9.95, 0.56),
  ...[0, 1, 2, 3, 4].map((k): Prop => ({ shape: 'box', x: 34.4 + k * 0.55, y: 10.36, z: 0.7, w: 0.05, d: 0.05, h: 1.5, colour: 0xc9a878, look: 'wood', rot: k })),
  // Hens in the yard.
  ...[[13, 5], [13.6, 4.4], [24.8, 3.6], [25.6, 4.1], [17.4, 11.6], [18.1, 12]].flatMap(([x, y], i): Prop[] => [
    { shape: 'sphere', x: x as number, y: y as number, z: 0.06, w: 0.26, d: 0.2, h: 0.2, colour: i % 3 ? 0xf4f1ea : 0xa4623a, look: 'fabric' },
    { shape: 'sphere', x: (x as number) + 0.12, y: y as number, z: 0.2, w: 0.1, d: 0.1, h: 0.12, colour: i % 3 ? 0xf4f1ea : 0xa4623a, look: 'fabric' },
    { shape: 'box', x: (x as number) + 0.12, y: y as number, z: 0.31, w: 0.06, d: 0.02, h: 0.04, colour: 0xd23c3c }
  ])
];
/** The pasture behind the barn, its herd, the gate to it. */
const PASTURE: readonly Prop[] = [
  ...fence(27.6, 21.6, 16.8, 'x'), ...fence(27.6, 14, 7.6, 'y'), ...fence(44.4, 14, 7.6, 'y'), ...fence(27.6, 14, 16.8, 'x'),
  ...[[30.4, 17.2, 0.4], [33.6, 19.3, 2.6], [36.2, 16.4, -0.3], [39.4, 18.8, 3.4], [41.8, 16.6, 1.2], [34.8, 15.4, 5]].map(([x, y, rot], i): Prop => ({ shape: 'cow', x: x as number, y: y as number, w: 1.7, d: 0.75, h: 1.15, colour: [0xf3efe6, 0xf3efe6, 0xa4623a][i % 3] as number, rot: rot as number })),
  { shape: 'box', x: 38, y: 20.6, w: 2, d: 0.5, h: 0.4, colour: 0x8c949b, look: 'metal' }
];
/** A harvester at the edge of the maize, where it has begun to cut. */
const HARVESTER: readonly Prop[] = placed([
  { shape: 'box', x: -0.5, y: 0, z: 0.7, w: 3, d: 1.5, h: 1.3, colour: 0xe0b52c, look: 'gloss' },
  { shape: 'box', x: -0.9, y: 0, z: 2, w: 1.9, d: 1.4, h: 0.3, colour: 0xc99e20, look: 'gloss' },
  { shape: 'box', x: 1.15, y: 0, z: 1.05, w: 0.8, d: 1.3, h: 1.25, colour: 0x2f4655, look: 'glass' },
  { shape: 'box', x: 1.15, y: 0, z: 2.3, w: 1, d: 1.5, h: 0.1, colour: 0xe0b52c, look: 'gloss' },
  ...[-0.85, 0.85].flatMap((y): Prop[] => [{ shape: 'wheel', x: 0.8, y, w: 1.3, d: 0.42, h: 1.3, colour: 0x24262b }, { shape: 'wheel', x: -1.5, y: y * 0.85, w: 0.8, d: 0.28, h: 0.8, colour: 0x24262b }]),
  { shape: 'box', x: 2.5, y: 0, z: 0.14, w: 0.7, d: 3.4, h: 0.3, colour: 0xb5392c, look: 'gloss' },
  { shape: 'cylinder', axis: 'y', x: 2.75, y: 0, z: 0.35, w: 0.7, d: 3.3, h: 0.7, colour: 0xd2452f, look: 'metal' },
  beam([-0.4, 0.8, 2.1], [-0.5, 2.6, 2.7], 0.24, 0.24, { colour: 0xe0b52c, look: 'gloss' })
], [70.6, 54.2, 0], 3.4);

const PROPS: readonly Prop[] = [
  ...CROP,
  ...BARN.walls,
  ...YARD,
  ...PASTURE,
  ...HARVESTER,
  // The windmill on its hill.
  { shape: 'cylinder', x: 88.5, y: 52, w: 3.2, d: 3.2, h: 4.4, colour: 0xe9e2d0, look: 'plaster' },
  { shape: 'cone', x: 88.5, y: 52, z: 4.4, w: 3.7, d: 3.7, h: 1.7, colour: 0x7a4a33, look: 'wood' },
  { shape: 'box', x: 88.5, y: 50.38, w: 0.9, d: 0.08, h: 1.5, colour: 0x6b4a2f, look: 'wood' },
  ...[0.4, 1.97, 3.54, 5.11].map((a): Prop => beam([88.5 + Math.cos(a) * 0.3, 50.1, 4.3 + Math.sin(a) * 0.3], [88.5 + Math.cos(a) * 3, 50.1, 4.3 + Math.sin(a) * 3], 0.06, 0.55, { colour: 0xf4f1ea, look: 'fabric' })),
  // A barn, a stack of bales, a scarecrow, a waggon wheel, fences along the yard.
  { shape: 'box', x: 27, y: 52, w: 6.4, d: 4.4, h: 3.2, colour: 0xa8452f, look: 'boards' },
  { shape: 'box', x: 27, y: 50.9, z: 3.55, w: 3, d: 7, h: 0.16, colour: 0x5b5f66, look: 'metal', rot: Math.PI / 2, pitch: 0.5 },
  { shape: 'box', x: 27, y: 53.1, z: 3.55, w: 3, d: 7, h: 0.16, colour: 0x5b5f66, look: 'metal', rot: -Math.PI / 2, pitch: 0.5 },
  { shape: 'box', x: 27, y: 49.77, w: 2, d: 0.07, h: 2.2, colour: 0xf4f1ea, look: 'boards' },
  ...row(4, (i): Prop => ({ shape: 'bale', x: 21.4, y: 49.6, z: i === 3 ? 0.84 : 0, w: 1.3, d: 0.9, h: 0.84, colour: 0xd8b04c, look: 'straw' }), 0, 1).map((p, i): Prop => (i === 3 ? { ...p, y: 50.6 } : p)),
  ...strew(off, { at: [24, 30], rx: 13, ry: 5, n: 14, seed: 41, clear: 1.5, apart: 4, make: (r, i) => ({ shape: 'bale', w: 1.1, d: 0.9, h: 0.9, colour: i % 2 ? 0xd8b04c : 0xcfa544, look: 'straw', rot: r * 3 }) }),
  { shape: 'box', x: 64, y: 23.6, w: 0.09, d: 0.09, h: 1.9, colour: 0x8f6a44, look: 'wood' },
  { shape: 'box', x: 64, y: 23.6, z: 1.25, w: 1.5, d: 0.08, h: 0.08, colour: 0x8f6a44, look: 'wood' },
  { shape: 'box', x: 64, y: 23.6, z: 0.75, w: 0.6, d: 0.24, h: 0.65, colour: 0x4a6fa8, look: 'fabric' },
  { shape: 'sphere', x: 64, y: 23.6, z: 1.42, w: 0.36, d: 0.36, h: 0.38, colour: 0xe8d3a0, look: 'fabric' },
  { shape: 'cone', x: 64, y: 23.6, z: 1.72, w: 0.6, d: 0.6, h: 0.35, colour: 0xc9a24a, look: 'straw' },
  // Woods on the far hills, hedges between the fields, poplars by the brook, stones in it.
  ...strew(off, { at: [78, 62], rx: 20, ry: 7, n: 70, seed: 7, clear: 2.4, apart: 2.6, make: (r, i) => (i % 2 ? { shape: 'fir', w: 2 + r, d: 2 + r, h: 4.2 + r * 2.4, colour: 0x2f6b3c } : { shape: 'tree', w: 2.6 + r * 1.4, d: 2.6 + r * 1.4, h: 3.6 + r * 2, colour: LEAF[i % 3] as number }) }),
  ...strew(off, { at: [95, 24], rx: 5, ry: 9, n: 14, seed: 13, clear: 2, apart: 2.8, make: (r, i) => ({ shape: 'tree', w: 2.6 + r, d: 2.6 + r, h: 3.8 + r * 1.6, colour: LEAF[i % 3] as number }) }),
  ...BROOK.filter((_, i) => i % 7 === 3).map(([x, y], i): Prop => ({ shape: 'tree', x: x + 0.6, y: y + (i % 2 ? 3.3 : -3.3), w: 1.5, d: 1.5, h: 4.6 + (i % 3) * 0.5, colour: 0x7aa04c })).filter((p) => off(p.x, p.y) > 1.2 && p.x > 2 && p.x < W - 2),
  ...BROOK.filter((_, i) => i % 3 === 0).map(([x, y], i): Prop => ({ shape: i % 2 ? 'rock' : 'reeds', x, y: y + (i % 4 < 2 ? 1.6 : -1.7), w: 0.6 + (i % 3) * 0.2, d: 0.6, h: i % 2 ? 0.4 : 0.9, colour: i % 2 ? 0x9a9b94 : 0x7d9a4c })).filter((p) => off(p.x, p.y) > 0.3),
  ...strew(off, { at: [50, 35], rx: 52, ry: 37, n: 120, seed: 29, clear: 1.2, apart: 3.6, make: (r, i) => (i % 3 === 0 ? { shape: 'rock', w: 0.6 + r, d: 0.6 + r * 0.6, h: 0.45 + r * 0.6, colour: 0xa09a8a } : { shape: 'bush', w: 1.2 + r * 1.5, d: 1 + r, h: 0.7 + r * 0.7, colour: LEAF[i % 3] as number }) }).filter((p) => p.x > 0.5 && p.y > 0.5 && p.x < W && p.y < D && !inMaize(p.x, p.y) && !(p.x > 27 && p.x < 45 && p.y < 22) && !(p.x < 29 && p.y < 14) && !(p.x > 20 && p.x < 32 && p.y > 47 && p.y < 56) && !(Math.abs(p.x - 47) < 3 && p.y < 20)),
  ...strew(off, { at: [50, 35], rx: 50, ry: 35, n: 70, seed: 37, clear: 0.4, apart: 3, make: (r) => ({ shape: 'flower', w: 0.4, d: 0.4, h: 0.5 + r * 0.4, colour: [0xd23c3c, 0x4a6fc8, 0xf4f1ea, 0xd23c3c][Math.floor(r * 4)] as number }) }).filter((p) => !inMaize(p.x, p.y)).slice(0, 36)
];

export const FIELD_FIFTH: Environment = {
  ...FIELD_THIRD,
  id: 'field-fifth',
  area: { w: W, d: D, h: 0 },
  colours: { ...FIELD_THIRD.colours, ground: 0x93a04a, road: 0xa98355, surfaces: { ...FIELD_THIRD.colours.surfaces, gravel: 0xb3aa98, mud: 0x6b4a33, floor: 0xa39c8e, dust: 0x9a8a6c, water: 0x5fa0b8 } },
  looks: { ...FIELD_THIRD.looks, ground: 'grass', road: 'earth' },
  scatter: [
    { kind: 'grass', count: 900, colour: 0xa39a4a },
    { kind: 'straw', count: 300, colour: 0xd9b65c },
    { kind: 'stone', count: 260, colour: 0x9a958a }
  ],
  tracks: [{ ...PLAN, legacy: true, ...solidOf(PROPS.filter((p) => p.shape !== 'corn'), off) }],
  makeshift: {
    border: [],
    covers: [BARN.cover],
    worn: true,
    post: { shape: 'cylinder', w: 0.1, d: 0.1, h: 1.9, colour: 0x8f6a44, look: 'wood' },
    pennants: [0xd23c3c, 0xf4f1ea, 0xf2c230, 0x4a6fa8],
    mark: 0xf4f1ea,
    obstacles: [0, 1, 2].map((i): readonly Prop[] => [{ shape: 'bale', x: 0, y: 0, w: 1, d: 0.8, h: 0.8, colour: 0xd8b04c, look: 'straw', rot: i * 0.9 }]),
    decks: [{ from: [15.2, 31.3], to: [14.2, 23.2], look: 'boards', colour: 0xa87c4c, under: 'posts', post: 0x6b4a2f, ledge: 0.1, thick: 0.1, panel: 3, rail: 0x8f6a44, railLook: 'wood', railHeight: 0.24 }],
    movers: [{ parts: [TRACTOR, [], TRAILER, []] }],
    ways: [{ border: [], decks: [] }, { border: [], decks: [] }]
  },
  props: PROPS
};
