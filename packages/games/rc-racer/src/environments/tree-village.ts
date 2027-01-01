/**
 * The life in the village of the tree house (data). Real villages in trees have a hearth on a slab of clay, a common kitchen, rain barrels
 * under the eaves, ladders, hanging walkways, hoists for everything that is heavy, hammocks, gardens in boxes: all of that is here.
 * Heights count from zero.
 */
import { beam } from './things';
import type { Fire, Prop, Ride } from './types';
import { baskets, disc, footbridge, hut, ladder, lanterns, longhouse, person, planter, pole, rainBarrel, ROPE, washing } from './village';

/** Heights of the village square, of the great tree with the way through it, of the lookout, and of the three terraces down from it. */
export const [SQUARE, GREAT, LOOKOUT] = [5, 5.6, 6.3] as const;
export const TERRACES = [5.05, 3.85, 2.45] as const;

/** Where the hoist goes up and down: right of the ramp, where everybody who drives up sees it. */
export const HOIST = [87.8, 15.6] as const;

const WOOD = { colour: 0x8a6844, look: 'wood' } as const;
const box = (x: number, y: number, z: number, w: number, d: number, h: number, colour = 0x8a6844, look: Prop['look'] = 'wood', rot = 0): Prop => ({ shape: 'box', x, y, z, w, d, h, colour, look, rot });
const round = (x: number, y: number, z: number, w: number, h: number, colour: number, look: Prop['look'] = 'wood'): Prop => ({ shape: 'cylinder', x, y, z, w, d: w, h, colour, look });

/** The longhouse on the square, where everybody meets, and the kitchen on the lookout: the road runs through both. */
const MEETING = longhouse({ at: [86.55, 27.3, SQUARE], long: 8.6, wide: 5, along: 'y', doors: [[-0.35, 2.75], [-0.15, 2.75]], high: 2.3, rise: 1.5 });
const KITCHEN = longhouse({ at: [34.9, 34.5, LOOKOUT], long: 6.6, wide: 4.8, along: 'x', doors: [[0.15, 2.75], [-0.05, 2.75]], high: 2.3, rise: 1.4 });
export const COVERS = [MEETING.cover, KITCHEN.cover];

/** In the longhouse: hammocks on one side, mats, a drum and a bench on the other, lamps under the roof. */
function meeting(): Prop[] {
  const at = MEETING.inside;
  const z = SQUARE;
  const [h1, h2, mat, drum, bench] = [at(-2.5, -1.95), at(0.6, -1.95), at(-2.9, 1.95), at(-1.1, 2), at(1.6, 2.1)];
  return [
    ...MEETING.walls,
    box(86.55, 27.3, z - 0.26, 5.4, 9.2, 0.2, 0xa87c4c, 'boards'),
    ...[h1, h2].map(([x, y], i): Prop => ({ shape: 'hammock', x, y, z, w: 2.5, d: 0.8, h: 1.35, colour: i ? 0x2f8f9a : 0xe0632f, rot: Math.PI / 2 })),
    ...[0, 0.5].map((s, i) => box(mat[0], mat[1] + s * 1.6, z, 0.8, 0.5, 0.1, i ? 0xb4405a : 0xf2c230, 'fabric')),
    round(drum[0], drum[1], z, 0.6, 0.62, 0xa4623a), round(drum[0], drum[1], z + 0.62, 0.62, 0.03, 0xf1e6cf, 'fabric'),
    person(drum[0] + 0.1, drum[1] + 0.75, z, -Math.PI / 2, 1.05, 0x5f8f4a),
    box(bench[0], bench[1], z, 0.4, 2, 0.34), person(bench[0] - 0.05, bench[1] - 0.5, z + 0.05, Math.PI, 0.98, 0xf2c230, true), person(bench[0] - 0.05, bench[1] + 0.35, z + 0.12, Math.PI, 0.72, 0xb4405a, true),
    ...[-2.4, 0, 2.4].map((a): Prop => ({ shape: 'sphere', x: at(a, -0.3)[0], y: at(a, -0.3)[1], z: z + 2.05, w: 0.3, d: 0.3, h: 0.34, colour: 0xffc76a, look: 'glow' }))
  ];
}

/** In the kitchen: the hearth on its slab of clay with a pot over it, shelves, herbs to dry, a table. */
function kitchen(): Prop[] {
  const at = KITCHEN.inside;
  const z = LOOKOUT;
  const [hearth, cook, shelf, table] = [at(1.3, -1.85), at(0.2, -1.85), at(-1.9, -2.15), at(0.6, 1.95)];
  return [
    ...KITCHEN.walls,
    box(34.9, 34.5, z - 0.26, 7.2, 5.4, 0.2, 0xa87c4c, 'boards'),
    box(hearth[0], hearth[1], z, 1.3, 0.85, 0.24, 0xa8694a, 'concrete'),
    ...[0.5, 2.6, 4.7].map((a) => beam([hearth[0] + Math.cos(a) * 0.45, hearth[1] + Math.sin(a) * 0.34, z + 0.24], [hearth[0], hearth[1], z + 1.3], 0.05, 0.05, { colour: 0x5b4128, look: 'wood' })),
    { shape: 'sphere', x: hearth[0], y: hearth[1], z: z + 0.6, w: 0.52, d: 0.52, h: 0.42, colour: 0x33373c, look: 'metal' },
    person(cook[0], cook[1], z, 0, 1.08, 0xf1e6cf),
    ...[0.5, 0.95, 1.4].map((up) => box(shelf[0], shelf[1], z + up, 1.7, 0.3, 0.05)),
    ...[0, 1, 2, 3, 4, 5].map((i): Prop => ({ shape: 'pot', x: shelf[0] - 0.6 + (i % 3) * 0.6, y: shelf[1], z: z + (i < 3 ? 0.55 : 1), w: 0.3, d: 0.3, h: 0.28, colour: [0xb5623c, 0x2f8f9a, 0xe8d9b0][i % 3] as number })),
    box(table[0], table[1], z + 0.62, 1.9, 0.6, 0.06), ...[-0.8, 0.8].map((s) => box(table[0] + s, table[1], z, 0.1, 0.5, 0.62)),
    ...[-0.5, 0.1, 0.6].map((s, i) => round(table[0] + s, table[1], z + 0.68, 0.34, 0.12, [0xf1e6cf, 0xc9384a, 0x7fae3c][i] as number, 'plaster')),
    person(table[0] - 1.5, table[1] + 0.05, z, -0.2, 0.74, 0x2f8f9a),
    ...[-2.2, -1.2, 2.2].flatMap((a, i): Prop[] => [{ shape: 'bush', x: at(a, i % 2 ? 1.3 : -1.3)[0], y: at(a, i % 2 ? 1.3 : -1.3)[1], z: z + 1.75, w: 0.34, d: 0.34, h: 0.42, colour: [0x5f8f4a, 0x8f9a44, 0x4f7a34][i] as number }])
  ];
}

/** The square round the first giant: huts, the fire with its benches, washing, a hammock, boxes of herbs, who stands and looks. */
const ON_SQUARE: readonly Prop[] = [
  ...hut(79.6, 21.6, SQUARE, 1, 2.6, false), ...hut(81.2, 32.2, SQUARE, -0.6, 2.6, false), ...hut(71.8, 20.6, SQUARE, 0.7, 2.3, false), ...hut(70.2, 32.6, SQUARE, 0.4, 2.3, false),
  round(81.4, 26.9, SQUARE, 0.9, 0.34, 0x6a6e70, 'concrete'),
  ...[0.4, 2, 3.6, 5.2].map((a): Prop => ({ shape: 'cylinder', axis: 'x', x: 81.4 + Math.cos(a) * 1.3, y: 26.9 + Math.sin(a) * 1.3, z: SQUARE, w: 0.9, d: 0.32, h: 0.32, colour: 0x7a5c40, look: 'wood', rot: a + 1.57 })),
  person(81.4 + Math.cos(2) * 1.3, 26.9 + Math.sin(2) * 1.3, SQUARE + 0.02, 2 + Math.PI, 1, 0x2f8f9a, true), person(81.4 + Math.cos(3.6) * 1.3, 26.9 + Math.sin(3.6) * 1.3, SQUARE + 0.09, 3.6 + Math.PI, 0.75, 0xe0632f, true),
  ...lanterns([83.5, 23.2, SQUARE + 2.5], [78, 26.6, SQUARE + 2.9], 5), ...lanterns([83.5, 31.4, SQUARE + 2.5], [78, 28.6, SQUARE + 2.9], 5),
  ...[[83.3, 20.9], [87.7, 20]].map(([x, y]) => pole(x as number, y as number, SQUARE, 2.9, 0.1)), ...lanterns([83.3, 20.9, SQUARE + 2.85], [87.7, 20, SQUARE + 2.85], 5),
  ...[[80.2, 34.6], [82.6, 36.9]].map(([x, y]) => pole(x as number, y as number, SQUARE, 1.9, 0.08)), ...washing([80.2, 34.6, SQUARE + 1.8], [82.6, 36.9, SQUARE + 1.8], 5),
  ...[[78.3, 17.5], [80.5, 18.3]].map(([x, y]) => pole(x as number, y as number, SQUARE, 1.2, 0.1)), { shape: 'hammock', x: 79.4, y: 17.9, z: SQUARE, w: 2.3, d: 0.8, h: 1.1, colour: 0xb4405a, rot: 0.35 },
  ...planter(82.5, 20, SQUARE, 1.1), ...planter(83.6, 34, SQUARE, 1.75), ...baskets(82.1, 30.1, SQUARE, 2, 0.1, 0.6),
  ...rainBarrel(78.7, 23.7, SQUARE, [79.2, 22.9]),
  person(83.2, 22.4, SQUARE, -0.4, 1.06, 0xe0632f), person(83.4, 35.3, SQUARE, 0.5, 0.72, 0xf2c230), person(HOIST[0], HOIST[1] + 2.7, SQUARE, -Math.PI / 2, 1.08, 0x5f8f4a),
  { shape: 'parrot', x: 79.6, y: 21.6, z: SQUARE + 2.85, w: 0.4, d: 0.3, h: 0.62, colour: 0xd23c3c, rot: -0.8 },
  // The hoist on a landing of its own: two posts, an arm with its wheel, a crank.
  ...[-0.7, 0.7].flatMap((s) => [pole(HOIST[0] + s, HOIST[1] + 1.8, SQUARE - 0.1, 3.1, 0.16), beam([HOIST[0] + s, HOIST[1] + 1.8, SQUARE + 1.9], [HOIST[0] + s, HOIST[1] + 0.1, SQUARE + 2.9], 0.1, 0.1, WOOD)]),
  box(HOIST[0], HOIST[1] + 0.9, SQUARE + 2.9, 1.7, 2, 0.1, 0x7a5c40), { shape: 'cylinder', axis: 'x', x: HOIST[0], y: HOIST[1], z: SQUARE + 2.5, w: 0.12, d: 0.5, h: 0.5, colour: 0x3b4046, look: 'metal' },
  { shape: 'cylinder', axis: 'x', x: HOIST[0], y: HOIST[1] + 1.9, z: SQUARE + 0.7, w: 1.4, d: 0.26, h: 0.26, colour: 0x9a7a55, look: 'wood' }
];

/** Round the great tree: a bench to work at, boxes of herbs, somebody who waves; the line baskets travel on, a walkway to the next giant. */
const AT_GREAT: readonly Prop[] = [
  ...hut(58.9, 43, GREAT, 2, 2.2, false), ...hut(54.3, 50.6, GREAT, -1.1, 2.3, false),
  box(55.9, 43.7, GREAT + 0.55, 1.5, 0.6, 0.07), ...[-0.6, 0.6].map((s) => box(55.9 + s, 43.7, GREAT, 0.1, 0.5, 0.55)), box(56.2, 43.7, GREAT + 0.62, 0.7, 0.14, 0.1, 0xd9b27a),
  person(55.9, 43.1, GREAT, Math.PI / 2, 1.06, 0xb4405a), person(61.4, 45.4, GREAT, 1.9, 1, 0x2f8f9a), ...planter(56.9, 50.9, GREAT, 0.1), ...baskets(52.5, 48.6, GREAT, 2, 0.35, 0.55),
  ...footbridge([54.6, 41.5, GREAT], [51.9, 37.3, 4.05]),
  pole(67, 32.9, SQUARE, 2.9, 0.14), pole(61.2, 43, GREAT, 2.4, 0.14), beam([67, 32.9, SQUARE + 2.8], [61.2, 43, GREAT + 2.3], 0.03, 0.03, { colour: ROPE, look: 'fabric' })
];

/** The lookout: the kitchen, huts, a platform above it all with somebody who keeps watch, a telescope, flags. */
const AT_LOOKOUT: readonly Prop[] = [
  ...kitchen(),
  ...hut(41.9, 29, LOOKOUT, 2, 2.3, false), ...hut(32.9, 28.4, LOOKOUT, 1.2, 2.2, false), ...rainBarrel(39.1, 32, LOOKOUT, [38.5, 32.6], 2),
  ...disc(37, 29.4, LOOKOUT + 2.9, 5.6, () => false, 0), ...hut(38.6, 28.4, LOOKOUT + 2.9, 0.4, 1.7, false), ...ladder([39.9, 31.9, LOOKOUT], [39.1, 31.2, LOOKOUT + 3.4]),
  person(37.6, 31.7, LOOKOUT + 2.9, 1.2, 1.04, 0xe0632f), { shape: 'parrot', x: 38.6, y: 28.4, z: LOOKOUT + 5.2, w: 0.4, d: 0.3, h: 0.62, colour: 0x2f9a4a, rot: 1 },
  beam([43.3, 32.2, LOOKOUT + 0.75], [43.9, 32.9, LOOKOUT + 1], 0.16, 0.16, { colour: 0xc9a24a, look: 'metal' }), pole(43.5, 32.5, LOOKOUT, 0.8, 0.07), person(42.9, 31.7, LOOKOUT, 0.85, 0.8, 0xf2c230),
  ...[[41, 26.2], [30.9, 31.2]].flatMap(([x, y], i): Prop[] => [pole(x as number, y as number, LOOKOUT, 2.6, 0.08), box((x as number) + 0.45, y as number, LOOKOUT + 1.8, 0.85, 0.03, 0.6, i ? 0xe0632f : 0x2f8f9a, 'fabric')]),
  ...baskets(40.3, 32.2, LOOKOUT, 2, 0.62, -0.05),
  // The line down to the camp, and the walkway to the giant in the west.
  pole(38.2, 24.8, LOOKOUT, 2.3, 0.14), pole(36.6, 17.9, -0.5, 2.6, 0.14), beam([38.2, 24.8, LOOKOUT + 2.2], [36.6, 17.9, 2], 0.03, 0.03, { colour: ROPE, look: 'fabric' }),
  ...footbridge([30.7, 30.3, LOOKOUT], [16, 35.4, 3.25])
];

/** The terraces one leaps down: a market, a carpenter and a home, a place to fish from. */
const ON_TERRACES: readonly Prop[] = (() => {
  const [a, b, c] = TERRACES;
  return [
    // A stall under an awning.
    ...[[21.3, 35.4], [23.3, 34.1]].flatMap(([x, y]) => [pole(x as number, y as number, a, 1.7, 0.08), pole((x as number) + 0.65, (y as number) + 1, a, 1.95, 0.08)]),
    beam([22.1, 34.5, a + 1.66], [22.95, 35.85, a + 1.98], 2.7, 0.04, { colour: 0xe0632f, look: 'fabric' }),
    ...baskets(21.9, 36.2, a, 4, 0.55, -0.36), person(22, 34.8, a, 1, 1.05, 0x2f8f9a), person(21.9, 37.6, a, -0.9, 1, 0xf2c230),
    // A hut with its washing, a bench with a plank half planed.
    ...hut(13.7, 41.7, b, 0.9, 2.1, false), ...[[12.2, 43.8], [12.6, 46.2]].map(([x, y]) => pole(x as number, y as number, b, 1.8, 0.08)), ...washing([12.2, 43.8, b + 1.7], [12.6, 46.2, b + 1.7], 4, 2),
    person(15.6, 41.5, b, 1.1, 0.72, 0xb4405a), box(20.3, 45.9, b + 0.5, 1.9, 0.5, 0.08, 0xd9b27a, 'wood', 0.5), ...[-0.7, 0.7].map((s) => box(20.3 + s * 0.88, 45.9 + s * 0.48, b, 0.1, 0.5, 0.5, 0x7a5c40, 'wood', 0.5)),
    person(20.9, 45.2, b, 2.1, 1.06, 0x5f8f4a), ...[0, 1, 2].map((i) => box(18.9, 47.2, b + i * 0.1, 2, 0.34, 0.09, i % 2 ? 0xb98a50 : 0xc99a60, 'wood', 0.1 * i)), ...lanterns([14.9, 42.2, b + 1.9], [20.3, 46.9, b + 2], 6), pole(20.3, 46.9, b, 2.05, 0.08),
    // Fish on a rack; somebody sits at the edge with a rod.
    ...[[8.6, 50], [8.3, 52.2]].map(([x, y]) => pole(x as number, y as number, c, 1.3, 0.08)), beam([8.6, 50, c + 1.25], [8.3, 52.2, c + 1.25], 0.05, 0.05, WOOD),
    ...[0, 1, 2, 3, 4].map((i) => box(8.54 - i * 0.05, 50.35 + i * 0.37, c + 0.78, 0.05, 0.16, 0.44, i % 2 ? 0x9fb4bc : 0xb9c6c9, 'metal')),
    person(8.1, 53.2, c - 0.3, Math.PI, 1, 0xe0632f, true), beam([7.9, 53.2, c + 0.3], [6.2, 53.4, c + 1.2], 0.03, 0.03, WOOD), ...baskets(13.5, 53.6, c, 2, 0.2, 0.6), person(13.7, 51.9, c, -2.6, 0.76, 0x5f8f4a)
  ];
})();

/** The platforms: middle, height, width, number of posts. */
const PLATFORMS: readonly (readonly [number, number, number, number, number])[] = [
  [77.6, 27.6, SQUARE, 23.6, 8], [HOIST[0] + 0.1, HOIST[1] + 2.6, SQUARE, 3.4, 3], [57, 47.1, GREAT, 12.2, 8], [37, 30.9, LOOKOUT, 13.2, 8],
  [24.9, 37.1, TERRACES[0], 8.4, 6], [16.6, 43.7, TERRACES[1], 9.8, 7], [11.2, 51.7, TERRACES[2], 7, 6]
];
/** How far a point lies from the nearest platform, m: nothing may grow up through one. */
export const fromPlatform = (x: number, y: number): number => Math.min(...PLATFORMS.map(([a, b, , w]) => Math.hypot(a - x, b - y) - w / 2));

/** All of it, with the platforms it stands on. `free`: where a post may stand. */
export const village = (free: (x: number, y: number) => boolean): Prop[] => [
  ...PLATFORMS.flatMap(([x, y, z, w, posts]) => disc(x, y, z, w, free, posts)),
  ...meeting(), ...ON_SQUARE, ...AT_GREAT, ...AT_LOOKOUT, ...ON_TERRACES
];

const crate = (x: number, y: number, z: number, s: number, colour: number): Prop => ({ shape: 'box', x, y, z, w: s, d: s, h: s, colour, look: 'wood' });
const basket: readonly Prop[] = [{ shape: 'barrel', x: 0, y: 0, z: -0.95, w: 0.5, d: 0.5, h: 0.42, colour: 0xb08650 }, { shape: 'sphere', x: 0, y: 0, z: -0.68, w: 0.42, d: 0.42, h: 0.3, colour: 0xe8a02f }, { shape: 'cylinder', x: 0, y: 0, z: -0.55, w: 0.03, d: 0.03, h: 0.55, colour: ROPE }];
/** The hoist and its counterweight, a basket between the square and the great tree, and somebody who rides down the line to the camp. */
export const RIDES: readonly Ride[] = [
  {
    from: [...HOIST, -0.2], to: [...HOIST, SQUARE - 0.1], period: 1080, rope: { at: 1.3, top: SQUARE + 2.9, colour: ROPE },
    parts: [
      box(0, 0, -0.1, 1.5, 1.3, 0.1, 0xb08650, 'boards'), crate(-0.3, 0.1, 0, 0.55, 0xa47c52), crate(0.35, -0.2, 0, 0.45, 0x8f6a44), crate(-0.25, 0.1, 0.55, 0.36, 0xb98a50),
      ...[[-0.7, -0.6], [0.7, -0.6], [-0.7, 0.6], [0.7, 0.6]].map(([x, y]) => beam([x as number, y as number, 0], [0, 0, 1.3], 0.03, 0.03, { colour: ROPE, look: 'fabric' }))
    ]
  },
  { from: [HOIST[0], HOIST[1] + 1, SQUARE - 1.1], to: [HOIST[0], HOIST[1] + 1, 0.2], period: 1080, rope: { at: 0.7, top: SQUARE + 2.9, colour: ROPE }, parts: [{ shape: 'sack', x: 0, y: 0, w: 0.6, d: 0.5, h: 0.75, colour: 0xd9c9a0, look: 'fabric' }] },
  { from: [67, 32.9, SQUARE + 2.78], to: [61.2, 43, GREAT + 2.28], period: 1500, phase: 0.3, parts: basket },
  { from: [38.2, 24.8, LOOKOUT + 2.18], to: [36.6, 17.9, 1.98], period: 1320, phase: 0.6, parts: [person(0, 0, -1.3, -1.85, 1, 0xf2c230, true), { shape: 'cylinder', x: 0, y: 0, z: -0.5, w: 0.03, d: 0.03, h: 0.5, colour: ROPE }] }
];

export const FIRES: readonly Fire[] = [{ x: 81.4, y: 26.9, z: SQUARE + 0.34, size: 0.5 }, { x: KITCHEN.inside(1.3, -1.85)[0], y: KITCHEN.inside(1.3, -1.85)[1], z: LOOKOUT + 0.24, size: 0.26 }];
