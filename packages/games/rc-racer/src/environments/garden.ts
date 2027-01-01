import { layTrack } from '../plan';
import type { Vec2 } from '../track';
import { GARDEN_THIRD } from './old/third/garden';
import { beam, row } from './things';
import type { Environment, Prop } from './types';
import { fromRoad, solidOf, strew, winding } from './wild';

/**
 * Garden on a slope: a trodden path that swings round a pond, over a hill and off its crest, across a brook on a humpback bridge,
 * through an orchard and along the flank of a second hill. Nothing lines it; beside it is long grass anybody may cut through. Two risks:
 * a plank over the pond instead of the way round by the hill, and over a hillock through the orchard (see docs/design/rc-racer.md §42).
 */
const W = 80;
const D = 60;
const POND: Vec2 = [46, 24];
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
  id: 'garden-5',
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
      { at: POND, rx: 11, ry: 8, high: -1.9 },
      { at: [45, 53], rx: 12, ry: 7, high: 1.5 },
      // The hillock in the orchard.
      { at: [22.5, 38], rx: 5.5, ry: 5, high: 1.5 },
      { at: [70, 6], rx: 9, ry: 5, high: 0.9 }
    ],
    // The brook runs from the pond to the back of the garden.
    brooks: [{ line: winding([[44.5, 25], [41, 28.5], [38.6, 32.5], [38, 37], [39.6, 43], [37.4, 48], [35.4, 53], [37.5, 58], [38, 64]]), half: 0.5, z: -1.15, soft: 1.5, water: WATER }],
    flats: [{ rect: [29, 13.5, 35.5, 20], z: 0.35, soft: 4 }],
    waters: [{ rect: [37, 16, 56, 31], z: WATER }]
  },
  start: [20, 8],
  corners: [[20, 7, 0], [36, 7, 0], [52, 9, 0], [68, 11, 0], [75, 24, 0], [71, 38, 0], [60, 45, 0], [50, 40, 0], [43, 33, 0], [34.4, 33, 0], [32, 37, 0], [31.6, 42, 0], [30.2, 48.5, 0], [24, 55, 0], [12, 53, 0], [7, 41, 0], [14, 31, 0], [13, 19, 0], [8, 9, 0]],
  widths: [[0, 3.8], [36, 3.2], [58, 2.8], [80, 3.6], [98, 3], [108, 2.3], [113, 2.3], [124, 3], [142, 3.8], [160, 3], [178, 2.6], [190, 3.2]],
  // All but the railing of the bridge.
  open: [[113.3, 107.3, 0]],
  // Roots across the path, a kicker where the hill falls away, a bump before the orchard.
  humps: [[26, 4, 0.2], [29.5, 4, 0.24], [127, 5, 0.3], [170, 4, 0.22], [186, 3.6, 0.2]],
  leaps: [[86.5, 3, 0.72, 3.5], [150.5, 2.4, 0.42, 2]],
  ripples: [[59, 66, 0.045, 0.75]],
  dents: [[44, 0.7, 0.62, -0.11], [46, -0.5, 0.7, -0.12], [48.2, 0.5, 0.55, -0.1], [134, -0.8, 0.7, 0.24], [137, 0.7, 0.8, 0.26], [140.5, -0.3, 0.7, 0.24], [162, 0.6, 0.6, -0.11], [164, -0.6, 0.65, -0.12]],
  bridges: [[107.3, 113.3, 0.42]],
  banks: [[140, 158, 0.1]],
  floors: [[107.3, 113.3, 'floor'], [115, 121, 'mud']],
  movers: [
    { path: circle(5), loop: true, period: 470, parts: [{ back: 0, radius: 0.85 }], soft: 'water' },
    { path: circle(5), loop: true, period: 470, phase: 235, parts: [{ back: 0, radius: 0.85 }], soft: 'water' },
    { path: [[7.6, 46.4], [12.6, 44.8]], period: 1500, parts: [{ back: 0, radius: 0.36 }] }
  ],
  pads: [[14, 'turbo', 'rocket', 'oil'], [71, 'spikes', 'turbo', 'rocket'], [103, 'tape', 'spring', 'turbo'], [154, 'fan', 'oil', 'bumper']],
  ways: [
    {
      // Down to the pond and over it on a plank, instead of up the hill.
      instead: [3, 8],
      corners: [[61, 13, 0], [55, 19.5, 0], [49.5, 23.5, 0], [43, 26, 0], [37, 28.5, 0]],
      widths: [[36, 2.6], [43, 1.6], [[51, 22.4], 0.95], [[40, 27.2], 0.95], [[37, 28.9], 1.8]],
      bridges: [[[52, 21.6], [39, 27.7], 0.12]],
      floors: [[36, [52, 21.6], 'grass'], [[52, 21.6], [39, 27.7], 'floor']]
    },
    {
      // Over the hillock, and off its far side.
      instead: [12, 15],
      corners: [[28, 43.5, 0], [21.5, 38.5, 0], [15, 35, 0]],
      widths: [[121, 2.2], [128, 1.5], [136, 1.5], [142, 2.2]],
      leaps: [[130, 3, 0.45, 2.5]],
      dents: [[126, 0.3, 0.5, 0.16], [134.5, -0.3, 0.5, -0.14]],
      floors: [[119, 143, 'grass']]
    }
  ]
});

const off = fromRoad(PLAN);
const LEAF = [0x4f8f42, 0x5f9a44, 0x447f3c] as const;
const tree = (r: number, i: number, big = 1): Omit<Prop, 'x' | 'y'> => ({ shape: 'tree', w: (2.4 + r * 1.6) * big, d: (2.4 + r * 1.6) * big, h: (3.2 + r * 2) * big, colour: LEAF[i % 3] as number });
/** Apple trees in rows, as in an orchard, with fruit in the grass. */
const ORCHARD = [[17.6, 45.4], [22, 47.4], [17, 41.6], [25.4, 46.2], [21.6, 43], [26.4, 33.4], [20.6, 32.8], [15.4, 47.6]].map(([x, y], i): Prop => ({ ...tree(0.3, i, 0.92), x: x as number, y: y as number, colour: 0x5a9a48 }));
const reeds = Array.from({ length: 64 }, (_, i): Prop => {
  const a = i * 0.0982 * Math.PI;
  const [x, y] = i < 40 ? [POND[0] + Math.cos(a * 0.51) * (5.1 + (i % 3) * 0.3), POND[1] + Math.sin(a * 0.51) * (3.7 + (i % 2) * 0.3)] : [38.6 + (i % 2 ? 1.25 : -1.25) + Math.sin(i) * 0.4, 32 + (i - 40) * 1.1];
  return { shape: 'reeds', x, y, w: 0.7, d: 0.7, h: 0.8 + (i % 4) * 0.14, colour: 0x6d9a4c };
}).filter((p) => off(p.x, p.y) > 0.5);

const PROPS: readonly Prop[] = [
  ...ORCHARD,
  ...ORCHARD.flatMap((t, k) => row(3, (i): Prop => ({ shape: 'sphere', x: t.x + Math.cos(k + i * 2.1) * 1.1, y: t.y + Math.sin(k + i * 2.1) * 1.1, w: 0.2, d: 0.2, h: 0.2, colour: 0xc9384a, look: 'gloss' }), 0, 0)),
  ...reeds,
  // Woods: on the big hill's back, along the far side, a few single trees.
  ...strew(off, { at: [66, 50], rx: 12, ry: 8, n: 60, seed: 3, clear: 2.4, apart: 2.5, make: (r, i) => (i % 3 ? { shape: 'fir', w: 1.9 + r, d: 1.9 + r, h: 4 + r * 2.4, colour: 0x2f6b3c } : tree(r, i)) }),
  ...strew(off, { at: [5, 56], rx: 9, ry: 5, n: 30, seed: 11, clear: 1.8, apart: 2.2, make: tree }),
  ...strew(off, { at: [56, 30], rx: 9, ry: 6, n: 14, seed: 19, clear: 2.2, apart: 4, make: tree }),
  ...strew(off, { at: [40, 30], rx: 42, ry: 32, n: 110, seed: 23, clear: 1.3, apart: 3.4, make: (r, i) => (i % 4 === 0 ? { shape: 'rock', w: 0.7 + r * 0.9, d: 0.6 + r * 0.6, h: 0.5 + r * 0.6, colour: 0x9a9b94 } : { shape: 'bush', w: 1.1 + r * 1.3, d: 0.9 + r, h: 0.6 + r * 0.7, colour: LEAF[i % 3] as number }) }).filter((p) => Math.hypot((p.x - POND[0]) / 7, (p.y - POND[1]) / 5) > 1 && !(p.x > 27.5 && p.x < 37 && p.y > 12 && p.y < 21.5)),
  ...strew(off, { at: [40, 30], rx: 40, ry: 30, n: 60, seed: 31, clear: 0.4, apart: 3, make: (r) => ({ shape: 'flower', w: 0.45, d: 0.45, h: 0.6 + r * 0.5, colour: [0xf2c230, 0xe85a7a, 0xf4f1ea, 0x9a6fc0][Math.floor(r * 4)] as number }) }).slice(0, 34),
  // The plank's posts, the bridge's rails.
  ...[[52.2, 21.2], [50.4, 23.2], [48.5, 25.2]].flatMap(([x, y]): Prop[] => [{ shape: 'cylinder', x: x as number, y: y as number, w: 0.16, d: 0.16, h: 1.5, colour: 0x6b4a2f, look: 'wood' }]).filter((p) => off(p.x, p.y) > 0.05),
  // Shed, greenhouse beds, a table, a washing line and a wheelbarrow on the level place.
  { shape: 'box', x: 33.4, y: 18, w: 4, d: 3.2, h: 2.6, colour: 0xa4643c, look: 'boards' },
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
  ...row(4, (i): Prop => ({ shape: 'box', x: 60.4, y: 37.2, w: 0.7, d: 0.7, h: 1, colour: [0xf2c230, 0x8fb7d9, 0xf4f1ea, 0xe58f65][i] as number, look: 'wood' }), 1.15, 0.25),
  { shape: 'cylinder', axis: 'x', x: 22, y: 50.1, w: 3.4, d: 0.56, h: 0.56, colour: 0x8a6844, look: 'wood', rot: 0.5 },
  { shape: 'cylinder', axis: 'x', x: 67.6, y: 28.6, w: 2.8, d: 0.5, h: 0.5, colour: 0x7a5c3c, look: 'wood', rot: 1.3 },
  beam([14.4, 47.4, 2.2], [17, 45.8, 2.3], 0.09, 0.09, { colour: 0x8a6844, look: 'wood' })
];

export const GARDEN: Environment = {
  ...GARDEN_THIRD,
  id: 'garden',
  area: { w: W, d: D, h: 0 },
  colours: { ...GARDEN_THIRD.colours, ground: 0x6fa044, road: 0xb08a5c, surfaces: { ...GARDEN_THIRD.colours.surfaces, grass: 0x8fba5c, floor: 0xa87c4c, mud: 0x6b4a33, water: 0x4f9fc0 } },
  looks: { ...GARDEN_THIRD.looks, ground: 'grass', road: 'earth' },
  scatter: [
    { kind: 'grass', count: 1500, colour: 0x5f9440 },
    { kind: 'daisy', count: 130, colour: 0xf6f6f0 },
    { kind: 'stone', count: 200, colour: 0x9a958a }
  ],
  tracks: [{ ...PLAN, ...solidOf(PROPS, off) }],
  makeshift: {
    border: [],
    worn: true,
    post: { shape: 'cylinder', w: 0.1, d: 0.1, h: 1.9, colour: 0x8f6a44, look: 'wood' },
    pennants: [0xe85a7a, 0xf4f1ea, 0xf2c230, 0x5aa0d8],
    mark: 0xf4f1ea,
    decks: [{ from: 107.3, to: 113.3, look: 'boards', colour: 0xa87c4c, under: 'posts', post: 0x6b4a2f, ledge: 0.1, thick: 0.1, panel: 3, rail: 0x8f6a44, railLook: 'wood', railHeight: 0.24 }],
    movers: [
      { parts: [splash], still: true },
      { parts: [splash], still: true },
      { parts: [hedgehog] }
    ],
    ways: [{ border: [], decks: [{ from: [52, 21.6], to: [39, 27.7], look: 'wood', colour: 0xb88a58, under: 'none', ledge: 0.03, thick: 0.08, panel: 400, bare: true }] }, { border: [], decks: [] }]
  },
  props: PROPS
};
