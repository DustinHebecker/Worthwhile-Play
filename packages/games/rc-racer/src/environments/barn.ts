/**
 * A barn of two floors. Owner, 2027-01-01: "Eine Scheune kann realistischer werden (2 Stockwerke, Stroh und heuballen, hüner, Leiter,
 * Durchfahrt, ggf. optionale Rampe.)" The road runs through its right half; in the left half a ramp climbs to the hay loft, whose door
 * stands open at the far end.
 */
import { beam, row } from './things';
import type { Makeshift, Prop } from './types';

/** Its walls: x from … to, y from … to; height of the walls and of the ridge above them. */
export const BARN = { x0: 31, x1: 46, y0: 7.6, y1: 16.8, high: 4.7, rise: 2.8 } as const;
/** Middle of the road through it and of the ramp and the loft beside it, and where the loft begins; height of its floor. */
export const PASSAGE = 10.1;
export const RAMP = 14.3;
export const LOFT = { from: 39.2, z: 2.1 } as const;

const RED = { colour: 0xa63c2c, look: 'boards' } as const;
const TRIM = { colour: 0xf1ede2, look: 'wood' } as const;
const TIMBER = { colour: 0x7a5638, look: 'wood' } as const;
const STRAW = { look: 'straw' } as const;
const mid = (a: number, b: number): number => Math.round(((a + b) / 2) * 1000) / 1000;

/** A wall across the barn at `x`, from y to y, from height to height. */
const across = (x: number, y0: number, y1: number, z0: number, z1: number, more: Pick<Prop, 'colour' | 'look'> = RED): Prop => ({ shape: 'box', x, y: mid(y0, y1), z: z0, w: 0.14, d: y1 - y0, h: z1 - z0, ...more });
const post = (x: number, y: number, h: number, size = 0.2): Prop => ({ shape: 'box', x, y, w: size, d: size, h, ...TIMBER });
export const bale = (x: number, y: number, z: number, rot = 0): Prop => ({ shape: 'bale', x, y, z, w: 1.1, d: 0.62, h: 0.56, colour: (x * 7 + y * 3) % 2 > 1 ? 0xd8b04c : 0xcfa544, ...STRAW, rot });

const { x0, x1, y0, y1, high, rise } = BARN;
const ridge = mid(y0, y1);

/** The two long walls, and the end walls with their doors: below for the road and the ramp, above for the hay. */
const WALLS: readonly Prop[] = [
  { shape: 'box', x: mid(x0, x1), y: ridge, z: -0.3, w: x1 - x0, d: y1 - y0, h: 0.306, colour: 0x9a8a6c, look: 'boards' },
  ...[y0, y1].map((y): Prop => ({ shape: 'box', x: mid(x0, x1), y, w: x1 - x0, d: 0.14, h: high, ...RED })),
  // The near end: the road's gate, the ramp's gate.
  across(x0, y0, 8.25, 0, 2.9), across(x0, 11.95, 13.1, 0, 2.9), across(x0, 15.5, y1, 0, 2.9), across(x0, y0, y1, 2.9, high),
  // The far end: the road's gate, the loft's door.
  across(x1, y0, 8, 0, 2.9), across(x1, 11.95, y1, 0, 1.9), across(x1, 11.95, 13.1, 1.9, high), across(x1, 15.5, y1, 1.9, high), across(x1, y0, 11.95, 2.9, high),
  // White boards round the gates.
  ...[[x0 - 0.1, 8.17], [x1 + 0.1, 7.92]].flatMap(([x, y]): Prop[] => [across(x as number, y as number, 12.05, 2.85, 3.03, TRIM), ...[y as number, 12.03].map((y) => across(x as number, y - 0.08, y + 0.08, 0, 2.9, TRIM))]),
  across(x0 - 0.1, 13, 15.6, 2.85, 3.03, TRIM), ...[13.02, 15.58].map((y) => across(x0 - 0.1, y - 0.08, y + 0.08, 0, 2.9, TRIM)),
  ...[13.02, 15.58].map((y) => across(x1 + 0.1, y - 0.08, y + 0.08, 2, 4.7, TRIM)),
  // The leaves of the gates, folded back outside, each with its white cross.
  ...[[x0 - 0.22, 7], [x0 - 0.22, 16.9]].flatMap(([x, y]): Prop[] => [across(x as number, (y as number) - 0.95, (y as number) + 0.95, 0, 2.8), ...[0.35, 2.3].map((z) => across((x as number) - Math.sign(38 - (x as number)) * 0.08, (y as number) - 0.95, (y as number) + 0.95, z, z + 0.14, TRIM))]),
  ...row(5, (i): Prop => ({ shape: 'window', x: x0 + 2, y: y0 - 0.08, z: 1.3, w: 0.9, d: 0.1, h: 0.8, colour: i % 2 ? 0xbfe0ee : 0xa9cfe0, look: 'wood' }), 2.7, 0)
];

/** The frame: posts beside the road that carry the loft, its floor, a railing, the ladder. */
const FRAME: readonly Prop[] = [
  ...[33.2, 36, 39.2, 42.4, 45.6].flatMap((x): Prop[] => [post(x, 12.55, high), post(x, y0 + 0.2, high)]),
  ...[33.2, 36, 39.2, 42.4, 45.6].map((x): Prop => ({ shape: 'box', x, y: ridge, z: high - 0.2, w: 0.18, d: y1 - y0, h: 0.2, ...TIMBER })),
  { shape: 'box', x: mid(LOFT.from + 0.9, x1), y: mid(12.45, y1), z: LOFT.z - 0.24, w: x1 - LOFT.from - 0.9, d: y1 - 12.45, h: 0.1, colour: 0xa87c4c, look: 'boards' },
  ...[LOFT.z + 0.28, LOFT.z + 0.62].map((z): Prop => ({ shape: 'box', x: mid(LOFT.from, x1), y: 12.55, z, w: x1 - LOFT.from, d: 0.06, h: 0.09, ...TIMBER })),
  // The ladder leans against the loft.
  ...[-0.22, 0.22].map((s) => beam([41 + s, 11.95, 0], [41 + s, 12.42, LOFT.z + 0.75], 0.06, 0.07, { colour: 0xc9a878, look: 'wood' })),
  ...Array.from({ length: 9 }, (_, i): Prop => ({ shape: 'box', x: 41, y: Math.round((11.99 + i * 0.045) * 1000) / 1000, z: 0.3 + i * 0.3, w: 0.44, d: 0.05, h: 0.045, colour: 0xc9a878, look: 'wood' })),
  // The beam with its pulley above the loft's door.
  { shape: 'box', x: x1 + 0.6, y: RAMP, z: 4.9, w: 1.6, d: 0.16, h: 0.18, ...TIMBER },
  { shape: 'cylinder', axis: 'y', x: x1 + 1.2, y: RAMP, z: 4.58, w: 0.34, d: 0.1, h: 0.34, colour: 0x3b4046, look: 'metal' },
  // Lanterns on two of the beams.
  ...[36, 42.4].map((x): Prop => ({ shape: 'sphere', x, y: PASSAGE, z: high - 0.55, w: 0.3, d: 0.3, h: 0.34, colour: 0xffd98a, look: 'glow' }))
];

/** Straw, hay, sacks and milk churns; what stands on the ground keeps clear of the road and of the ramp. */
const STORES: readonly Prop[] = [
  // Bales against the right wall, two and three high.
  ...[0, 1, 2].map((k) => bale(34.7 + k * 1.14, 7.98, 0.1)), ...[0, 1].map((k) => bale(35.2 + k * 1.14, 7.98, 0.66)), bale(35.8, 7.98, 1.22),
  bale(43, 7.98, 0.1), bale(43, 7.98, 0.66),
  // Under the loft, behind its posts, from end to end: nobody drives in there.
  { shape: 'barrel', x: 45.72, y: 12.95, z: 0.1, w: 0.5, d: 0.5, h: 0.8, colour: 0x3f6f9a },
  ...[0, 1, 2, 3, 4].flatMap((k) => [0, 1].map((j) => bale(40.2 + k * 1.14, 13, 0.1 + j * 0.56))),
  ...row(3, (i): Prop => ({ shape: 'sack', x: 37.2, y: 12.9, z: 0.1, w: 0.5, d: 0.42, h: 0.62, colour: i % 2 ? 0xd9c9a0 : 0xcdbb90, look: 'fabric' }), 0.55, 0),
  ...row(2, (i): Prop => ({ shape: 'barrel', x: 33.9, y: 12.9, z: 0.1, w: 0.4, d: 0.4, h: 0.72, colour: i ? 0xb9bfc4 : 0xa9b0b5 }), 0.5, 0),
  // Hay on the loft, loose and in bales.
  { shape: 'heap', x: 41.4, y: 16, z: LOFT.z - 0.14, w: 3.4, d: 1.3, h: 1.1, colour: 0xd6b04e, ...STRAW },
  { shape: 'heap', x: 44.6, y: 16.1, z: LOFT.z - 0.14, w: 2, d: 1.1, h: 0.8, colour: 0xc9a544, ...STRAW },
  ...[0, 1, 2].map((k) => bale(40.6 + k * 1.14, 12.95, LOFT.z - 0.12)), bale(44.8, 12.95, LOFT.z - 0.12),
  // Straw that lies about: on the floor, and where one lands behind the loft's door.
  ...row(44, (i): Prop => ({ shape: 'box', x: 31.8 + ((i * 17) % 44) * 0.31, y: 8.7 + ((i * 13) % 11) * 0.28, z: 0.01 + (i % 4) * 0.003, w: 0.34 + ((i * 7) % 5) * 0.07, d: 0.035 + (i % 3) * 0.015, h: 0.006, colour: i % 3 ? 0xd8b85e : 0xe6cd7c, ...STRAW, rot: i * 1.9 }), 0, 0)
];

/** Hens: on the floor, on the bales, and before the barn. */
const HENS: readonly Prop[] = ([[33, 8.1, 0, 0.4], [36.9, 12.1, 0, -1.2], [35.8, 7.98, 1.78, 1.5], [41.6, 7.9, 0, 2.2], [42.4, 12.9, 1.22, -0.6], [29.4, 7.2, 0, 1], [28.3, 7.9, 0, 3.6], [26.4, 16, 0, 2.4], [28.8, 16.4, 0, -2], [47.8, 12.6, 0, 0.3]] as const)
  .map(([x, y, z, rot], i): Prop => ({ shape: 'hen', x, y, z, w: 0.42, d: 0.24, h: 0.42, colour: [0xf4f1ea, 0xa4623a, 0xf4f1ea, 0x6b4a33][i % 4] as number, rot }));

export const BARN_PROPS: readonly Prop[] = [...WALLS, ...FRAME, ...STORES, ...HENS];

const TILES = { colour: 0x8a4a38, look: 'brick' } as const;
/** The roof and the gables: they turn to glass while they hide the car. */
export const BARN_COVER: NonNullable<Makeshift['covers']>[number] = {
  rect: [x0 - 0.5, y0 - 0.5, x1 + 0.5, y1 + 0.5],
  clearance: high - 0.1,
  props: [
    ...[y0 - 0.45, y1 + 0.45].map((y) => beam([mid(x0, x1), y, high - 0.1], [mid(x0, x1), ridge, high + rise + 0.14], x1 - x0 + 0.9, 0.12, TILES)),
    { shape: 'box', x: mid(x0, x1), y: ridge, z: high + rise + 0.1, w: x1 - x0 + 0.9, d: 0.2, h: 0.14, ...TIMBER },
    ...[x0 + 0.02, x1 - 0.02].flatMap((x) => Array.from({ length: 6 }, (_, k): Prop => ({ shape: 'box', x, y: ridge, z: high + 0.1 + (k * rise) / 6, w: 0.1, d: (y1 - y0) * (1 - (k + 0.35) / 6), h: rise / 6, ...RED }))),
    ...[x0 - 0.06, x1 + 0.06].map((x): Prop => ({ shape: 'window', x, y: ridge, z: high + 0.7, w: 0.1, d: 0.9, h: 0.9, colour: 0xbfe0ee, look: 'wood' }))
  ]
};
