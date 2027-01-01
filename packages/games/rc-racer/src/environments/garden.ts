import { layTrack } from '../plan';
import type { Vec2 } from '../track';
import { GARDEN_THIRD } from './old/third/garden';
import { hall } from './halls';
import { beam, row } from './things';
import type { Environment, Makeshift, Prop } from './types';
import { fromRoad, lining, puddles, solidOf, strew, winding } from './wild';

/**
 * Garden on a slope. Owner, 2027-01-01: "Garten trotzdem nicht nur Wiese sondern z.b. durch einen geräteschuppen, Treibhaus, Zaun fahren
 * etc. Kompost, Sitzecke, Terrasse etc. könnten weitere Elemente sein." From the terrace before the house through the tool shed, round
 * the pond with its seat, under a rose arch, over a hill and off its crest, across a brook on a humpback bridge, through the gate in the
 * fence, over the compost heap, back through the other gate and through the greenhouse: in by its door, out through a broken pane in the
 * corner. Beside it is long grass anybody may cut through. Two risks: a plank over the pond, and a hole in the orchard's fence and over the
 * hillock behind it (see docs/design/rc-racer.md §43).
 */
const W = 80;
const D = 60;
const POND: Vec2 = [66.5, 23];
const WATER = -0.8;
const SPRINKLER: Vec2 = [24, 12.5];
const circle = (r: number): Vec2[] => Array.from({ length: 36 }, (_, i) => [SPRINKLER[0] + Math.cos((i * Math.PI) / 18) * r, SPRINKLER[1] + Math.sin((i * Math.PI) / 18) * r]);

const splash: readonly Prop[] = [
  { shape: 'cylinder', x: 0, y: 0, z: 0.02, w: 1.7, d: 1.7, h: 0.014, colour: 0x9fcfe0, look: 'water' },
  ...row(8, (i): Prop => ({ shape: 'sphere', x: Math.cos(i * 0.8) * (0.25 + (i % 3) * 0.2), y: Math.sin(i * 0.8) * (0.25 + (i % 3) * 0.2), z: 0.1 + (i % 4) * 0.12, w: 0.07, d: 0.07, h: 0.07, colour: 0xd9eef8, look: 'glass' }), 0, 0)
];
const hedgehog: readonly Prop[] = [
  { shape: 'heap', x: -0.08, y: 0, z: 0.05, w: 0.72, d: 0.52, h: 0.42, colour: 0x5a4330, look: 'straw' },
  ...Array.from({ length: 34 }, (_, i): Prop => ({ shape: 'cone', x: -0.1 + Math.cos(i * 2.4) * 0.27 * Math.sqrt(i / 34), y: Math.sin(i * 2.4) * 0.24 * Math.sqrt(i / 34), z: 0.46 - (i / 34) * 0.18, w: 0.045, d: 0.045, h: 0.13, colour: i % 2 ? 0x3f2f22 : 0x8a6a4a })),
  { shape: 'cone', x: 0.34, y: 0, z: 0.06, w: 0.22, d: 0.2, h: 0.2, colour: 0xc9a078, pitch: -1.3 },
  { shape: 'sphere', x: 0.47, y: 0, z: 0.14, w: 0.06, d: 0.06, h: 0.06, colour: 0x1b1c20, look: 'gloss' },
  ...[-1, 1].map((s): Prop => ({ shape: 'sphere', x: 0.3, y: s * 0.08, z: 0.22, w: 0.045, d: 0.045, h: 0.045, colour: 0x1b1c20, look: 'gloss' }))
];

const PLAN = layTrack({
  id: 'garden-6',
  free: true,
  width: 3,
  gates: 44,
  pace: 1.02,
  base: 'earth',
  off: 'grass',
  layered: true,
  verge: 6.5,
  land: {
    w: W,
    d: D,
    roll: [{ size: 13, high: 0.5, seed: 4 }, { size: 5, high: 0.14, seed: 9 }],
    hills: [
      { at: [63, 42], rx: 17, ry: 13, high: 3.6 },
      { at: [22, 24], rx: 13, ry: 10, high: 2.1 },
      { at: POND, rx: 8, ry: 8, high: -2 },
      { at: [45, 53], rx: 12, ry: 7, high: 1.5 },
      // The hillock in the orchard.
      { at: [22.5, 38], rx: 5.5, ry: 5, high: 1.5 },
      { at: [70, 6], rx: 9, ry: 5, high: 0.9 }
    ],
    // The brook runs from the pond to the back of the garden.
    brooks: [{ line: winding([[64, 24.5], [58, 27.5], [51, 27], [45, 27.5], [40.5, 29], [38.6, 32.5], [38, 37], [39.6, 43], [37.4, 48], [35.4, 53], [37.5, 58], [38, 64]]), half: 0.5, z: -1.15, soft: 1.5, water: WATER }],
    // The yard, the terrace, the shed, the greenhouse, the seat by the pond.
    flats: [
      { rect: [29, 13.5, 35.5, 20], z: 0.35, soft: 4 },
      { rect: [12, 0, 29.5, 10.6], z: 0.2, soft: 2.5 },
      { rect: [34.6, 4.6, 42.6, 10.6], z: 0.2, soft: 2.5 },
      { rect: [8.4, 14.6, 16.2, 24], z: 0.2, soft: 2.5 },
      { rect: [51.5, 18.4, 56.5, 23.4], z: 0.1, soft: 2.5 }
    ],
    waters: [{ rect: [58, 15, 74.5, 31], z: WATER }]
  },
  start: [20, 8],
  corners: [[20, 7, 0], [36, 7, 0], [52, 9, 0], [67, 8.5, 0], [77.5, 15, 0], [77, 30, 0], [70, 41, 0], [59, 45, 0], [50, 40, 0], [43, 33, 0], [34.4, 33, 0], [32, 37, 0], [31.6, 42, 0], [30.2, 48.5, 0], [24, 55, 0], [12, 53, 0], [7, 41, 0], [14, 31.5, 0], [13.1, 24, 0], [11.8, 19, 0], [9.9, 14.4, 0], [9.2, 7.4, 0]],
  widths: [[0, 3.8], [36, 3.2], [66.6, 2.8], [88.6, 3.6], [106.6, 3], [116.6, 2.3], [121.6, 2.3], [132.6, 3], [150.6, 3.8], [168.6, 3], [182.6, 2.8], [[12.9, 23.5], 1.9], [[11.6, 19.3], 2.8], [[10.2, 15.1], 1.9], [[11.4, 9.6], 3.2]],
  // All but the railing of the bridge.
  open: [[121.9, 115.9, 0]],
  // Roots across the path, a kicker where the hill falls away, a bump before the orchard.
  humps: [[27.5, 4, 0.2], [31, 4, 0.24], [131.6, 5, 0.3], [148.6, 5, 0.42], [178.6, 4, 0.22]],
  leaps: [[95.1, 3, 0.72, 3.5], [159.1, 2.4, 0.42, 2]],
  ripples: [[67.6, 74.6, 0.045, 0.75]],
  dents: [[44, 0.7, 0.62, -0.11], [46, -0.5, 0.7, -0.12], [48.2, 0.5, 0.55, -0.1], [142.1, -0.8, 0.7, 0.24], [144.1, 0.7, 0.7, 0.24], [170.6, 0.6, 0.6, -0.11], [172.6, -0.6, 0.65, -0.12]],
  bridges: [[115.9, 121.9, 0.42]],
  banks: [[148.6, 166.6, 0.1]],
  floors: [[199.6, 9.4, 'floor'], [14.6, 21.2, 'dust'], [115.9, 121.9, 'floor'], [123.6, 129.6, 'mud'], [146, 151.2, 'leaves'], [187.2, 195, 'gravel']],
  movers: [
    { path: circle(5), loop: true, period: 470, parts: [{ back: 0, radius: 0.85 }], soft: 'water' },
    { path: circle(5), loop: true, period: 470, phase: 235, parts: [{ back: 0, radius: 0.85 }], soft: 'water' },
    { path: [[7.6, 46.4], [12.6, 44.8]], period: 1500, parts: [{ back: 0, radius: 0.36 }] }
  ],
  pads: [[14, 'turbo', 'rocket', 'oil'], [79.6, 'spikes', 'turbo', 'rocket'], [111.6, 'tape', 'spring', 'turbo'], [162.6, 'fan', 'oil', 'bumper']],
  ways: [
    {
      // Over the pond on a plank, instead of round it.
      instead: [3, 5],
      corners: [[64, 13, 0], [66.5, 23, 0], [70, 33, 0]],
      widths: [[38, 2.6], [46, 1.6], [[65.9, 17.6], 0.95], [[68.2, 28.4], 0.95], [[70, 33.5], 1.8]],
      bridges: [[[65.8, 17.4], [68.2, 28.6], 0.12]],
      floors: [[42, [63.4, 12.6], 'grass'], [[63.4, 12.6], [65.8, 17.4], 'mud'], [[65.8, 17.4], [68.2, 28.6], 'floor'], [[68.2, 28.6], [70, 33.6], 'mud'], [[70, 33.6], [70.6, 37], 'grass']]
    },
    {
      // Over the hillock, and off its far side.
      instead: [15, 16],
      corners: [[19.5, 50, 0], [20.5, 42, 0], [18, 35, 0]],
      widths: [[[21, 51], 2.2], [[20.4, 46], 1.5], [[19.5, 38], 1.5], [[16, 32.5], 2.2]],
      leaps: [[[20.2, 40], 3, 0.45, 2.5]],
      floors: [[[20.8, 50], [17, 33.6], 'grass']]
    }
  ]
});

const off = fromRoad(PLAN);
/** Nothing grows wild in the pond and the brook, in the houses and on the paved places. */
const KEPT: readonly (readonly [number, number, number, number])[] = [[58.5, 15, 74, 31], [37.5, 25, 60, 30.5], [8, 14, 16.4, 24.6], [34.6, 4, 42.6, 11.8], [10.5, 0, 30.5, 11.5], [27, 12, 37, 26], [51, 17.6, 57.2, 24.2], [16.5, 55.8, 24.5, 59]];
const wildly = (p: Prop): boolean => p.x > 0.6 && p.y > 0.6 && p.x < W - 0.6 && p.y < D - 0.6 && KEPT.every(([x0, y0, x1, y1]) => p.x < x0 || p.x > x1 || p.y < y0 || p.y > y1);
const LEAF = [0x4f8f42, 0x5f9a44, 0x447f3c] as const;
const tree = (r: number, i: number, big = 1): Omit<Prop, 'x' | 'y'> => ({ shape: 'tree', w: (2.4 + r * 1.6) * big, d: (2.4 + r * 1.6) * big, h: (3.2 + r * 2) * big, colour: LEAF[i % 3] as number });
/** Apple trees in rows, as in an orchard, with fruit in the grass. */
const ORCHARD = [[17.6, 47.6], [22, 47.8], [17, 41.6], [26, 48], [21.6, 43], [26.4, 33.4], [20.6, 32.8], [14.6, 48]].map(([x, y], i): Prop => ({ ...tree(0.3, i, 0.92), x: x as number, y: y as number, colour: 0x5a9a48 }));
const reeds = Array.from({ length: 64 }, (_, i): Prop => {
  const a = i * 0.0982 * Math.PI;
  const [x, y] = i < 40 ? [POND[0] + Math.cos(a * 0.51) * (4.5 + (i % 3) * 0.3), POND[1] + Math.sin(a * 0.51) * (4.5 + (i % 2) * 0.3)] : [38.6 + (i % 2 ? 1.25 : -1.25) + Math.sin(i) * 0.4, 32 + (i - 40) * 1.1];
  return { shape: 'reeds', x, y, w: 0.7, d: 0.7, h: 0.8 + (i % 4) * 0.14, colour: 0x6d9a4c };
}).filter((p) => off(p.x, p.y) > 0.5);

const WOOD = { colour: 0x8a6844, look: 'wood' } as const;
/** The tool shed the road runs through, its tools on the walls. */
const SHED = hall({ at: [38.6, 7.55], long: 6, wide: 4.7, along: 'x', high: 2.5, rise: 1.3, floor: 0.2, wall: { colour: 0xa4643c, look: 'boards' }, roof: { colour: 0x6b3f2a, look: 'wood' }, base: { colour: 0x8d7a62, look: 'boards' }, frame: 0x6b4a2f, doors: 0x8a5230 });
const TOOLS: readonly Prop[] = [
  // Rakes, spades and a broom hang along one wall, a shelf with pots and a bench along the other.
  ...row(6, (i): Prop => ({ shape: 'box', x: 36.4, y: 9.76, z: 0.62, w: 0.05, d: 0.05, h: 1.4, colour: 0xc9a878, look: 'wood', rot: i * 0.3 }), 0.62, 0),
  ...row(6, (i): Prop => ({ shape: 'box', x: 36.4, y: 9.74, z: i % 3 === 1 ? 0.36 : 0.5, w: i % 3 === 0 ? 0.44 : 0.26, d: 0.05, h: i % 3 === 1 ? 0.34 : 0.14, colour: [0x3f7a4a, 0x8c949b, 0xc9384a][i % 3] as number, look: 'metal' }), 0.62, 0),
  { shape: 'box', x: 38.8, y: 5.42, z: 0.95, w: 3.6, d: 0.24, h: 0.06, ...WOOD },
  { shape: 'box', x: 38.8, y: 5.42, z: 1.6, w: 3.6, d: 0.24, h: 0.06, ...WOOD },
  ...row(6, (i): Prop => ({ shape: 'pot', x: 37.3, y: 5.42, z: 1.01, w: 0.24, d: 0.24, h: 0.24 + (i % 2) * 0.06, colour: i % 3 ? 0xb5623c : 0x5f8fb0 }), 0.58, 0),
  ...row(5, (i): Prop => ({ shape: i % 2 ? 'bottle' : 'box', x: 37.4, y: 5.42, z: 1.66, w: 0.2, d: 0.18, h: 0.3, colour: [0x3f7a4a, 0xf2c230, 0xd23c3c][i % 3] as number, look: 'gloss' }), 0.7, 0),
  { shape: 'window', x: 40.9, y: 5.28, z: 1, w: 0.9, d: 0.16, h: 0.8, colour: 0xdff0fb, look: 'wood' },
  { shape: 'window', x: 40.9, y: 9.82, z: 1, w: 0.9, d: 0.16, h: 0.8, colour: 0xdff0fb, look: 'wood' },
  // Outside: the mower, a water butt, a ladder against the wall.
  { shape: 'box', x: 36.6, y: 11.4, z: 0.14, w: 0.9, d: 0.6, h: 0.26, colour: 0xd2452f, look: 'gloss' },
  { shape: 'cylinder', x: 36.6, y: 11.4, z: 0.4, w: 0.34, d: 0.34, h: 0.2, colour: 0x2b2e33, look: 'metal' },
  ...[[-0.34, -0.34], [-0.34, 0.34], [0.34, -0.34], [0.34, 0.34]].map(([x, y]): Prop => ({ shape: 'wheel', x: 36.6 + (x as number), y: 11.4 + (y as number), w: 0.26, d: 0.1, h: 0.26, colour: 0x24262b })),
  beam([36.2, 11.4, 0.35], [35.3, 11.4, 1.05], 0.5, 0.04, { colour: 0x3b4046, look: 'metal' }),
  { shape: 'barrel', x: 41, y: 10.7, w: 0.8, d: 0.8, h: 1.1, colour: 0x3f6f9a }
];
/**
 * The greenhouse the road runs through, tomatoes on both sides. Owner, 2027-01-01: "setze wände auf beide Seiten, eine mit offener tür und
 * eine mit einer kaputten Scheibe in der Ecke, sodass man durchfahren kann, aber auf beiden Seiten quasi eine Fahrbahnverengung hat."
 */
const GLASS = hall({ at: [12.15, 19.3], long: 8.4, wide: 6.5, ends: [{ at: -1.85, wide: 2.7, high: 1.5, kind: 'broken' }, { at: 0.75, wide: 2.3, high: 1.75, kind: 'door' }], along: 'y', high: 2.1, rise: 1.3, floor: 0.2, wall: { colour: 0xcfe8ea, look: 'glass' }, roof: { colour: 0xd6eef0, look: 'glass' }, base: { colour: 0xb9b0a0, look: 'paving' }, frame: 0xf4f6f4, panes: true });
/** What fell out of the broken pane, and the football that did it. */
const SPLINTERS: readonly Prop[] = [
  ...row(9, (i): Prop => ({ shape: 'box', x: 9.1 + ((i * 5) % 9) * 0.27, y: 14.5 + ((i * 7) % 5) * 0.2, z: 0.012, w: 0.16 + (i % 3) * 0.05, d: 0.1, h: 0.008, colour: 0xdff4f6, look: 'glass', rot: i * 1.3 }), 0, 0),
  { shape: 'sphere', x: 13.6, y: 13.9, w: 0.34, d: 0.34, h: 0.34, colour: 0xf4f1ea, look: 'gloss' },
  ...row(5, (i): Prop => ({ shape: 'sphere', x: 13.6 + Math.cos(i * 1.256) * 0.13, y: 13.9 + Math.sin(i * 1.256) * 0.13, z: 0.13, w: 0.1, d: 0.1, h: 0.1, colour: 0x24262b, look: 'gloss' }), 0, 0)
];
const PLANTS: readonly Prop[] = [9.3, 14.95].flatMap((x, k) => [
  { shape: 'box', x, y: 19.9, w: 0.6, d: 5.6, h: 0.26, colour: 0x8f6a44, look: 'wood' } satisfies Prop,
  ...row(9, (i): Prop => ({ shape: 'maize', x, y: 16.6, z: 0.24, w: 0.5, d: 0.5, h: 1.1 + ((i + k) % 3) * 0.16, colour: 0x4f9040 }), 0, 0.68),
  ...row(9, (i): Prop => ({ shape: 'sphere', x: x + (k ? -0.2 : 0.2), y: 16.7, z: 0.5 + (i % 3) * 0.22, w: 0.15, d: 0.15, h: 0.15, colour: i % 4 ? 0xd8392b : 0xe8a02f, look: 'gloss' }), 0, 0.68)
]);
/** Pales with two rails; `gaps` are left out. */
const pales = (x: number, y: number, long: number, along: 'x' | 'y'): Prop[] => {
  const flat = along === 'x';
  const rail = (z: number): Prop => ({ shape: 'box', x: flat ? x + long / 2 : x, y: flat ? y : y + long / 2, z, w: flat ? long : 0.07, d: flat ? 0.07 : long, h: 0.1, colour: 0xe4ded0, look: 'wood' });
  const n = Math.floor(long / 0.4);
  return [{ ...rail(0), h: 0.2, colour: 0xd6cfbf }, rail(0.36), rail(0.78), ...row(n, (i): Prop => ({ shape: 'box', x: flat ? x + 0.2 : x, y: flat ? y : y + 0.2, w: flat ? 0.24 : 0.05, d: flat ? 0.05 : 0.24, h: 1.02 + (i % 2) * 0.07, colour: i % 5 ? 0xf1ede2 : 0xe4ded0, look: 'wood' }), flat ? 0.4 : 0, flat ? 0 : 0.4)];
};
const gate = (x: number, y: number, turn: number): Prop[] => [
  { shape: 'box', x, y, w: 0.24, d: 0.24, h: 1.5, colour: 0x8a6844, look: 'wood' },
  { shape: 'sphere', x, y, z: 1.48, w: 0.28, d: 0.28, h: 0.26, colour: 0x6b4a2f, look: 'wood' },
  ...[0.3, 0.75].map((z): Prop => ({ shape: 'box', x: x + Math.cos(turn) * 0.75, y: y + Math.sin(turn) * 0.75, z, w: 1.4, d: 0.06, h: 0.1, colour: 0xb5533c, look: 'wood', rot: turn })),
  ...[0.3, 0.6, 0.9, 1.2].map((a, i): Prop => ({ shape: 'box', x: x + Math.cos(turn) * a, y: y + Math.sin(turn) * a, z: i ? 0.12 : 0, w: 0.2, d: 0.05, h: 1, colour: 0xc4623f, look: 'wood', rot: turn }))
];
/** The fence between the lawn and the kitchen garden: two gates for the road, and a hole in the orchard's for who finds it. */
const FENCES: readonly Prop[] = [
  ...pales(0.6, 45.6, 5.6, 'x'), ...gate(6.4, 45.75, Math.PI),
  ...pales(13, 45.6, 5.6, 'x'), ...pales(21.8, 45.6, 5.6, 'x'), ...gate(27.6, 45.75, Math.PI), ...gate(33.6, 45.75, 0), ...pales(33.9, 45.6, 1.6, 'x'),
  ...pales(25.6, 33.6, 11.6, 'y'),
  // What is left of the boards at the hole.
  beam([18.62, 45.6, 0.8], [19, 45.5, 0.34], 0.05, 0.1, { colour: 0xe4ded0, look: 'wood' }),
  { shape: 'box', x: 19.1, y: 46.6, w: 1, d: 0.22, h: 0.03, colour: 0xe4ded0, look: 'wood', rot: 0.5 },
  { shape: 'box', x: 22, y: 44.6, w: 0.9, d: 0.2, h: 0.03, colour: 0xf1ede2, look: 'wood', rot: -0.7 }
];
/** Compost in slatted bins, and what fell off them across the road. */
const COMPOST: readonly Prop[] = [
  ...[18, 20.3, 22.6].flatMap((x, k): Prop[] => [
    ...[0.06, 0.34, 0.62, 0.9].flatMap((z): Prop[] => [
      { shape: 'box', x, y: 56.7, z: z * (k === 1 ? 0.7 : 1), w: 2, d: 0.06, h: 0.16, ...WOOD },
      { shape: 'box', x, y: 58.5, z, w: 2, d: 0.06, h: 0.16, ...WOOD },
      ...[-1, 1].map((s): Prop => ({ shape: 'box', x: x + s, y: 57.6, z, w: 0.06, d: 1.8, h: 0.16, ...WOOD }))
    ]),
    { shape: 'heap', x, y: 57.6, z: k === 1 ? -0.1 : 0.1, w: 1.7, d: 1.5, h: [0.95, 0.7, 1.15][k] as number, colour: [0x5b4128, 0x6f8a3c, 0x4a3421][k] as number, look: 'earth' }
  ]),
  // A barrow and a fork beside it.
  beam([15, 56.9, 0.3], [16.1, 57.1, 0.42], 0.7, 0.34, { colour: 0x3f7a4a, look: 'gloss' }),
  { shape: 'wheel', x: 16.5, y: 57.2, w: 0.44, d: 0.12, h: 0.44, colour: 0x24262b },
  beam([23.9, 56.9, 0], [24.1, 56.9, 1.5], 0.05, 0.05, { colour: 0xc9a878, look: 'wood' })
];
const chair = (x: number, y: number, rot: number, colour: number): Prop[] => [
  { shape: 'box', x, y, z: 0.42, w: 0.5, d: 0.5, h: 0.07, colour, look: 'wood', rot },
  ...[-0.2, 0.2].flatMap((a) => [-0.2, 0.2].map((b): Prop => ({ shape: 'box', x: x + Math.cos(rot) * a - Math.sin(rot) * b, y: y + Math.sin(rot) * a + Math.cos(rot) * b, w: 0.06, d: 0.06, h: 0.42, colour, look: 'wood', rot }))),
  { shape: 'box', x: x - Math.cos(rot) * 0.24, y: y - Math.sin(rot) * 0.24, z: 0.48, w: 0.06, d: 0.5, h: 0.5, colour, look: 'wood', rot }
];
/** A round table with chairs and a parasol. */
const table = (x: number, y: number, r: number, shade: number): Prop[] => [
  { shape: 'cylinder', x, y, z: 0.7, w: r * 2, d: r * 2, h: 0.07, ...WOOD },
  { shape: 'cylinder', x, y, w: 0.14, d: 0.14, h: 2.5, colour: 0xd9d4c6, look: 'wood' },
  { shape: 'cone', x, y, z: 2.2, w: 3, d: 3, h: 0.7, colour: shade, look: 'fabric' },
  ...[0.5, 2.1, 3.7, 5.2].flatMap((a) => chair(x + Math.cos(a) * (r + 0.45), y + Math.sin(a) * (r + 0.45), a + Math.PI, 0xa47c52)),
  ...[0.9, 2.6, 4.4].map((a, i): Prop => ({ shape: 'cylinder', x: x + Math.cos(a) * r * 0.55, y: y + Math.sin(a) * r * 0.55, z: 0.77, w: 0.11, d: 0.11, h: 0.2, colour: [0xe8772a, 0xf2c230, 0xe85a7a][i] as number, look: 'glass' }))
];
/** The house, and the terrace before it that the race starts on. */
const TERRACE: readonly Prop[] = [
  { shape: 'box', x: 20.4, y: 5.4, z: -0.3, w: 18.2, d: 10.8, h: 0.306, colour: 0xcdbfa6, look: 'paving' },
  { shape: 'box', x: 20.4, y: -2.2, w: 17, d: 4.6, h: 4.2, colour: 0xf0e4cc, look: 'plaster' },
  beam([20.4, -4.9, 4.1], [20.4, -2.2, 6.1], 18, 0.16, { colour: 0xa84b34, look: 'brick' }),
  beam([20.4, 0.5, 4.1], [20.4, -2.2, 6.1], 18, 0.16, { colour: 0xa84b34, look: 'brick' }),
  { shape: 'box', x: 20.4, y: 0.14, z: 0.1, w: 3.4, d: 0.08, h: 2.5, colour: 0xf7f5ee, look: 'wood' },
  ...[19.6, 21.2].map((x): Prop => ({ shape: 'window', x, y: 0.2, z: 0.25, w: 1.4, d: 0.1, h: 2.2, colour: 0xbfe0ee, look: 'wood' })),
  ...[13.6, 16.6, 24.4, 27.4].flatMap((x): Prop[] => [
    { shape: 'window', x, y: 0.16, z: 1.1, w: 1.3, d: 0.12, h: 1.4, colour: 0xbfe0ee, look: 'wood' },
    ...[-0.95, 0.95].map((o): Prop => ({ shape: 'box', x: x + o, y: 0.16, z: 1.05, w: 0.5, d: 0.07, h: 1.5, colour: 0x4f7f5c, look: 'boards' })),
    { shape: 'box', x, y: 0.3, z: 0.86, w: 1.4, d: 0.3, h: 0.24, colour: 0xb5623c },
    ...row(4, (i): Prop => ({ shape: 'flower', x: x - 0.45, y: 0.3, z: 1.05, w: 0.3, d: 0.3, h: 0.36, colour: [0xe85a7a, 0xf4f1ea, 0xd23c3c, 0xf2c230][i] as number }), 0.3, 0)
  ]),
  ...table(15.6, 3, 0.75, 0xe8a24a),
  // The grill, two loungers, tubs with little trees at the corners.
  { shape: 'cylinder', x: 27.2, y: 2.3, w: 0.1, d: 0.1, h: 0.7, colour: 0x3b4046, look: 'metal' },
  { shape: 'sphere', x: 27.2, y: 2.3, z: 0.6, w: 0.9, d: 0.9, h: 0.7, colour: 0x2b2e33, look: 'gloss' },
  ...[23.2, 24.9].flatMap((x): Prop[] => [
    { shape: 'box', x, y: 3.1, z: 0.28, w: 0.75, d: 1.5, h: 0.1, colour: 0xf4f1ea, look: 'fabric' },
    beam([x, 2.35, 0.34], [x, 1.7, 0.95], 0.75, 0.1, { colour: 0xf4f1ea, look: 'fabric' }),
    { shape: 'box', x, y: 2.9, w: 0.7, d: 1.6, h: 0.28, ...WOOD }
  ]),
  ...[[12.1, 4.3], [28.9, 4.3], [13.2, 11.5], [28.6, 10.3]].flatMap(([x, y]): Prop[] => [
    { shape: 'pot', x: x as number, y: y as number, w: 0.8, d: 0.8, h: 0.7, colour: 0xb5623c },
    { shape: 'bush', x: x as number, y: y as number, z: 0.66, w: 0.95, d: 0.95, h: 1, colour: 0x4f8f42 }
  ])
];
/** A seat by the pond: a paved circle with a table, a bench, lanterns on poles. */
const SEAT: readonly Prop[] = [
  { shape: 'cylinder', x: 54, y: 20.9, z: -0.2, w: 5, d: 5, h: 0.21, colour: 0xc4b59c, look: 'paving' },
  ...table(54.3, 20.7, 0.7, 0xc9384a),
  { shape: 'box', x: 52.2, y: 21.6, z: 0.42, w: 0.5, d: 1.8, h: 0.08, ...WOOD, rot: 0.3 },
  { shape: 'box', x: 52, y: 21.55, z: 0.5, w: 0.07, d: 1.8, h: 0.55, ...WOOD, rot: 0.3 },
  ...[0.9, 2.6, 4.2, 5.8].flatMap((a): Prop[] => [
    { shape: 'cylinder', x: 54 + Math.cos(a) * 2.7, y: 20.9 + Math.sin(a) * 2.7, w: 0.07, d: 0.07, h: 1.7, colour: 0x3b4046, look: 'metal' },
    { shape: 'sphere', x: 54 + Math.cos(a) * 2.7, y: 20.9 + Math.sin(a) * 2.7, z: 1.66, w: 0.28, d: 0.28, h: 0.28, colour: 0xffe2a0, look: 'glow' }
  ])
];
/** A rose arch over the path. */
const [AX, AY] = [76.1, 29];
const POSTS: readonly Prop[] = [-1, 1].flatMap((s) => [-0.5, 0.5].map((o): Prop => ({ shape: 'cylinder', x: AX + s * 2.3, y: AY + o, w: 0.12, d: 0.12, h: 2.3, colour: 0xf4f6f4, look: 'wood' })));
const ARCH: NonNullable<Makeshift['covers']>[number] = {
  rect: [AX - 2.7, AY - 0.9, AX + 2.7, AY + 0.9],
  clearance: 2,
  props: [
    ...[-0.5, 0.5].map((o): Prop => ({ shape: 'box', x: AX, y: AY + o, z: 2.28, w: 5, d: 0.1, h: 0.12, colour: 0xf4f6f4, look: 'wood' })),
    ...row(7, (i): Prop => ({ shape: 'bush', x: AX - 2.4, y: AY, z: 2.2 + Math.sin((i * Math.PI) / 6) * 0.4, w: 1, d: 1.3, h: 0.6, colour: 0x447f3c }), 0.8, 0),
    ...row(16, (i): Prop => ({ shape: 'sphere', x: AX - 2.5, y: AY + ((i * 7) % 5) * 0.26 - 0.52, z: 2.44 + Math.sin((i * Math.PI) / 15) * 0.42 + (i % 3) * 0.08, w: 0.2, d: 0.2, h: 0.18, colour: i % 3 ? 0xe85a7a : 0xf7c9d2, look: 'fabric' }), 0.33, 0)
  ]
};

const FLOWERS = [0xf2c230, 0xe85a7a, 0xf4f1ea, 0xd23c3c, 0x9a6fc0] as const;
const line = (from: number, to: number, side: 1 | -1, gap: number, every: number, make: (i: number, turn: number) => Omit<Prop, 'x' | 'y'>): Prop[] => lining(PLAN, off, { from, to, side, gap, every, make });
/** What people put beside a path: edging stones, a bed of sunflowers, tubs, lanterns, a low hedge, a fence of hazel, a gnome. */
const EDGES: readonly Prop[] = [
  ...line(26, 41, -1, 0.3, 0.62, (i) => ({ shape: 'rock', w: 0.42, d: 0.34, h: 0.24, colour: i % 3 ? 0xb4aea2 : 0x9f998e })),
  ...line(44, 52, -1, 0.75, 0.9, (i) => ({ shape: 'flower', w: 0.6, d: 0.6, h: 1.5 + (i % 3) * 0.25, colour: 0xf2c230 })),
  ...line(66, 76, -1, 0.9, 2.5, () => ({ shape: 'cylinder', w: 0.07, d: 0.07, h: 1.2, colour: 0x3b4046, look: 'metal' })),
  ...line(66, 76, -1, 0.9, 2.5, () => ({ shape: 'sphere', z: 1.15, w: 0.24, d: 0.24, h: 0.26, colour: 0xffe2a0, look: 'glow' })),
  ...line(101, 112, 1, 0.5, 0.75, (i) => ({ shape: 'bush', w: 0.8, d: 0.7, h: 0.5 + (i % 2) * 0.06, colour: 0x3f7f3a })),
  ...line(128, 138, 1, 0.45, 0.5, (i, turn) => ({ shape: 'box', w: 0.05, d: 0.34, h: 0.5 + (i % 3) * 0.07, colour: i % 2 ? 0x8f6a44 : 0xa47c52, look: 'wood', rot: turn })),
  ...line(131, 137, -1, 0.7, 1.1, (i) => ({ shape: 'flower', w: 0.45, d: 0.45, h: 0.8, colour: FLOWERS[i % 5] as number })),
  ...line(171, 181, 1, 0.35, 0.7, (i) => ({ shape: 'rock', w: 0.4, d: 0.32, h: 0.22, colour: i % 3 ? 0xb4aea2 : 0x9f998e })),
  ...line(172, 180, -1, 0.9, 1.6, () => ({ shape: 'pot', w: 0.55, d: 0.55, h: 0.5, colour: 0xb5623c })),
  ...line(172, 180, -1, 0.9, 1.6, (i) => ({ shape: 'flower', z: 0.42, w: 0.5, d: 0.5, h: 0.5, colour: FLOWERS[(i * 2) % 5] as number })),
  // The gnome by the seat's lanterns.
  ...[[74.6, 37.4]].flatMap(([x, y]): Prop[] => [
    { shape: 'cylinder', x: x as number, y: y as number, w: 0.36, d: 0.36, h: 0.4, colour: 0x3f6fa8, look: 'gloss' },
    { shape: 'sphere', x: x as number, y: y as number, z: 0.38, w: 0.3, d: 0.3, h: 0.3, colour: 0xe8c09a, look: 'gloss' },
    { shape: 'cone', x: x as number, y: y as number, z: 0.62, w: 0.32, d: 0.32, h: 0.42, colour: 0xd23c3c, look: 'gloss' }
  ])
];

const PROPS: readonly Prop[] = [
  ...ORCHARD,
  ...ORCHARD.flatMap((t, k) => row(3, (i): Prop => ({ shape: 'sphere', x: t.x + Math.cos(k + i * 2.1) * 1.1, y: t.y + Math.sin(k + i * 2.1) * 1.1, w: 0.2, d: 0.2, h: 0.2, colour: 0xc9384a, look: 'gloss' }), 0, 0)),
  ...reeds,
  // Woods: on the big hill's back, along the far side, a few single trees.
  ...[
    ...strew(off, { at: [66, 51], rx: 13, ry: 8, n: 60, seed: 3, clear: 2.4, apart: 2.5, make: (r, i) => (i % 3 ? { shape: 'fir', w: 1.9 + r, d: 1.9 + r, h: 4 + r * 2.4, colour: 0x2f6b3c } : tree(r, i)) }),
    ...strew(off, { at: [5, 56], rx: 9, ry: 5, n: 30, seed: 11, clear: 1.8, apart: 2.2, make: tree }),
    ...strew(off, { at: [52, 34], rx: 10, ry: 5, n: 14, seed: 19, clear: 2.2, apart: 4, make: tree }),
    ...strew(off, { at: [40, 30], rx: 42, ry: 32, n: 110, seed: 23, clear: 1.3, apart: 3.4, make: (r, i) => (i % 4 === 0 ? { shape: 'rock', w: 0.7 + r * 0.9, d: 0.6 + r * 0.6, h: 0.5 + r * 0.6, colour: 0x9a9b94 } : { shape: 'bush', w: 1.1 + r * 1.3, d: 0.9 + r, h: 0.6 + r * 0.7, colour: LEAF[i % 3] as number }) }),
    ...strew(off, { at: [40, 30], rx: 40, ry: 30, n: 60, seed: 31, clear: 0.4, apart: 3, make: (r) => ({ shape: 'flower', w: 0.45, d: 0.45, h: 0.6 + r * 0.5, colour: [0xf2c230, 0xe85a7a, 0xf4f1ea, 0x9a6fc0][Math.floor(r * 4)] as number }) }).slice(0, 30)
  ].filter(wildly),
  ...EDGES,
  // The plank's posts, the bridge's rails.
  ...[[65.2, 19.4], [66, 23], [67, 26.6]].flatMap(([x, y]): Prop[] => [{ shape: 'cylinder', x: x as number, y: y as number, w: 0.16, d: 0.16, h: 1.5, colour: 0x6b4a2f, look: 'wood' }]).filter((p) => off(p.x, p.y) > 0.05),
  ...SHED.walls,
  ...TOOLS,
  ...GLASS.walls,
  ...SPLINTERS,
  ...puddles(PLAN),
  ...PLANTS,
  ...FENCES,
  ...COMPOST,
  ...TERRACE,
  ...SEAT,
  ...POSTS,
  // A summer house, beds, a table, a washing line and a wheelbarrow on the level place.
  { shape: 'box', x: 33.4, y: 18, w: 4, d: 3.2, h: 2.6, colour: 0x6f97ab, look: 'boards' },
  { shape: 'box', x: 33.4, y: 17.2, z: 2.9, w: 2.3, d: 4.6, h: 0.14, colour: 0x6b3f2a, look: 'wood', rot: Math.PI / 2, pitch: 0.5 },
  { shape: 'box', x: 33.4, y: 18.8, z: 2.9, w: 2.3, d: 4.6, h: 0.14, colour: 0x6b3f2a, look: 'wood', rot: -Math.PI / 2, pitch: 0.5 },
  { shape: 'box', x: 32.8, y: 16.38, w: 1.1, d: 0.06, h: 1.9, colour: 0x5f3f28, look: 'wood' },
  { shape: 'window', x: 34.4, y: 16.38, z: 1, w: 1, d: 0.08, h: 0.8, colour: 0xdff0fb, look: 'wood' },
  ...[0, 1].flatMap((k): Prop[] => [
    { shape: 'box', x: 30.2, y: 15.4 + k * 2.4, w: 1.5, d: 2, h: 0.3, colour: 0x8f6a44, look: 'wood' },
    { shape: 'box', x: 30.2, y: 15.4 + k * 2.4, z: 0.27, w: 1.3, d: 1.8, h: 0.06, colour: 0x5a4330, look: 'earth' },
    ...row(3, (i): Prop => (k ? { shape: 'bush', x: 30.2, y: 17.2, z: 0.3, w: 0.6, d: 0.55, h: 0.42 + (i % 2) * 0.1, colour: 0x6fae4e } : { shape: 'pumpkin', x: 30.2, y: 14.8, z: 0.3, w: 0.5, d: 0.5, h: 0.4, colour: 0xe8772a }), 0, 0.62)
  ]),
  { shape: 'cylinder', x: 27.2, y: 20, w: 0.1, d: 0.1, h: 2, colour: 0xb9bfc4, look: 'metal' },
  { shape: 'cylinder', x: 27.2, y: 25.6, w: 0.1, d: 0.1, h: 2, colour: 0xb9bfc4, look: 'metal' },
  ...row(5, (i): Prop => ({ shape: 'box', x: 27.2, y: 20.8, z: 1, w: 0.03, d: 0.7, h: 0.9, colour: [0xf4f1ea, 0x5aa0d8, 0xe85a7a, 0xf2c230, 0xf4f1ea][i] as number, look: 'fabric' }), 0, 0.95),
  // Sprinkler, hive boxes on the hill, a fallen log beside the path, a swing in the orchard.
  { shape: 'cylinder', x: SPRINKLER[0], y: SPRINKLER[1], w: 0.6, d: 0.6, h: 0.14, colour: 0xe0632f, look: 'gloss' },
  { shape: 'cylinder', x: SPRINKLER[0], y: SPRINKLER[1], z: 0.14, w: 0.18, d: 0.18, h: 0.36, colour: 0xf2c230, look: 'gloss' },
  ...row(4, (i): Prop => ({ shape: 'box', x: 60.4, y: 37.2, w: 0.7, d: 0.7, h: 1, colour: [0xf2c230, 0x8fb7d9, 0xf4f1ea, 0xe58f65][i] as number, look: 'wood' }), 0.84, 0),
  { shape: 'cylinder', axis: 'x', x: 24.6, y: 49.2, w: 3, d: 0.56, h: 0.56, colour: 0x8a6844, look: 'wood', rot: 0.5 },
  { shape: 'cylinder', axis: 'x', x: 67.6, y: 28.6, w: 2.8, d: 0.5, h: 0.5, colour: 0x7a5c3c, look: 'wood', rot: 1.3 }
];
const COVERS = [SHED.cover, GLASS.cover, ARCH];

export const GARDEN: Environment = {
  ...GARDEN_THIRD,
  id: 'garden',
  area: { w: W, d: D, h: 0 },
  colours: { ...GARDEN_THIRD.colours, ground: 0x6fa044, road: 0xb08a5c, surfaces: { ...GARDEN_THIRD.colours.surfaces, grass: 0x8fba5c, floor: 0xc4b59c, gravel: 0xb9b0a0, dust: 0xa08a6c, leaves: 0x5b4128, mud: 0x6b4a33, water: 0x4f9fc0 } },
  looks: { ...GARDEN_THIRD.looks, ground: 'grass', road: 'earth' },
  scatter: [
    { kind: 'grass', count: 1000, colour: 0x5f9440 },
    { kind: 'daisy', count: 80, colour: 0xf6f6f0 },
    { kind: 'stone', count: 200, colour: 0x9a958a }
  ],
  tracks: [{ ...PLAN, slides: true, ...solidOf(PROPS, off) }],
  makeshift: {
    border: [],
    worn: true,
    post: { shape: 'cylinder', w: 0.1, d: 0.1, h: 1.9, colour: 0x8f6a44, look: 'wood' },
    pennants: [0xe85a7a, 0xf4f1ea, 0xf2c230, 0x5aa0d8],
    mark: 0xf4f1ea,
    covers: COVERS,
    panes: GLASS.panes,
    decks: [{ from: 115.9, to: 121.9, look: 'boards', colour: 0xa87c4c, under: 'posts', post: 0x6b4a2f, ledge: 0.1, thick: 0.1, panel: 3, rail: 0x8f6a44, railLook: 'wood', railHeight: 0.24 }],
    movers: [
      { parts: [splash], still: true },
      { parts: [splash], still: true },
      { parts: [hedgehog] }
    ],
    ways: [{ border: [], decks: [{ from: [65.8, 17.4], to: [68.2, 28.6], look: 'wood', colour: 0xb88a58, under: 'none', ledge: 0.03, thick: 0.08, panel: 400, bare: true }] }, { border: [], decks: [] }]
  },
  props: PROPS
};
