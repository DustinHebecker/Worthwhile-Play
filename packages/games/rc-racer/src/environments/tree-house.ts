import { layTrack } from '../plan';
import type { Vec2 } from '../track';
import { beam, row } from './things';
import type { Environment, Prop } from './types';
import { COVERS, FIRES, fromPlatform, GREAT, HOIST, LOOKOUT, RIDES, SQUARE, TERRACES, village } from './tree-village';
import { BARK, hut, ladder, PLANK, pole, ROPE } from './village';
import { fromRoad, solidOf, strew, winding } from './wild';

/**
 * A village in the trees over a jungle. Owner, 2027-01-01: "Ich würde erwarten, dass man auch in das ein oder andere Haus rein kann/muss. Du
 * hast als Abfahrt weiterhin eine Rutsche, aber ich denke die Bewohner eines Baumdorfs haben keine Kinderrutsche. … ggf. schrittweise auf
 * niedrigere Ebenen springen oder Rampen herrunter fahren. Gerade im Baumhaus bzw. oben fehlen mir noch mehr Details die es belebter
 * aussehen lassen. Vll auch ein flaschenzug-Aufzug?" From the camp on the ground up a ramp on stilts, through the longhouse on the village
 * square, over a rope bridge, right through a giant's trunk, over planks up to the lookout and through the kitchen there; then down in
 * three leaps from terrace to terrace, a last ramp, and home through the jungle. Two risks: a bare log past the lookout, and from the second
 * terrace down a narrow ramp over the river and through a hollow tree (see docs/design/rc-racer.md §44).
 */
const W = 92;
const D = 74;
const RIVER = winding([[-4, 46], [6, 46.5], [14, 49.5], [22, 52.5], [31, 51], [40, 48], [48, 49.8], [56, 48.5], [66, 52], [78, 55], [90, 53], [97, 54]]);
/** Metres at which the way up begins and the last ramp ends, and where one leaps from step to step. */
const [UP, DOWN] = [34, 188];
const LEAPS = [151.5, 160.6, 173] as const;
/** Heights along a bridge from the way up to metre `end`, as shares of it. */
const marks = (end: number, heights: readonly (readonly [number, number])[]): [number, number][] => heights.map(([m, z]) => [(m - UP) / (end - UP), z]);
/** The way down in steps: at the end of each a low kick, then the next one lies so much deeper. Counted in metres of the road. */
const STEPS: readonly [number, number][] = LEAPS.flatMap((m, i): [number, number][] => [[m - 1.2, [LOOKOUT, ...TERRACES][i] as number], [m, ([LOOKOUT, ...TERRACES][i] as number) + 0.16], [m + 0.3, TERRACES[i] as number]]);
/** The last ramp, down to the ground. */
const FOOT: readonly [number, number][] = [[179, TERRACES[2]], [185.5, 0.1]];
/** So much shorter than the road is the way over the log, m. */
const LOG = 3.2;
/** As far as the lookout every way is the same one. */
const RISE: readonly [number, number][] = [[62, SQUARE], [88, SQUARE], [101, SQUARE - 0.9], [111, GREAT], [130, GREAT]];
/** The hollow tree on the ground, and the one high up: middle, direction of the way through. */
const OAK = [43.25, 56.4] as const;
const THROUGH = 0.97;
const GIANT: Vec2 = [59.4, 48.45];
const ACROSS = 0.353;

const PLAN = layTrack({
  id: 'tree-house-6',
  free: true,
  width: 2.8,
  gates: 62,
  pace: 1,
  base: 'earth',
  off: 'leaves',
  layered: true,
  verge: 6.5,
  land: {
    w: W,
    d: D,
    roll: [{ size: 11, high: 0.75, seed: 31 }, { size: 4.5, high: 0.16, seed: 8 }],
    hills: [
      { at: [62, 30], rx: 13, ry: 10, high: -0.9 },
      { at: [18, 20], rx: 13, ry: 9, high: 2.2 },
      { at: [40, 15], rx: 12, ry: 6, high: 1.5 },
      { at: [46, 66], rx: 18, ry: 8, high: 2.3 },
      { at: [14, 62], rx: 10, ry: 9, high: -0.8 },
      { at: [84, 62], rx: 14, ry: 9, high: 2.6 }
    ],
    brooks: [{ line: RIVER, half: 0.9, z: -1.55, soft: 2.2, water: -1.18 }]
  },
  start: [22, 8.5],
  corners: [[18, 9, 0], [34, 7, 0], [52, 8, 0], [70, 8, 0], [84, 14, 0], [88, 28, 0], [84, 42, 0], [73, 50, 0], [60, 50, 0], [50, 43, 0], [42, 34, 0], [31, 34, 0], [25, 37.6, 0], [20, 41.6, 0], [15, 46, 0], [9.5, 54, 0], [13, 66, 0], [30, 67, 0], [46, 62, 0], [60, 65, 0], [69, 55, 0], [62, 38, 0], [56, 24, 0], [42, 23, 0], [30, 27, 0], [16, 28, 0], [7, 18, 0]],
  widths: [[0, 3.6], [30, 3], [60, 2.8], [66, 3.2], [69, 2.2], [79, 2.2], [83, 3.4], [91, 2.2], [110, 2.2], [113, 2.1], [119.6, 2.1], [123, 2.4], [126, 2.3], [131, 2.4], [137, 3.3], [139.5, 3.2], [141, 2.2], [148.8, 2.2], [150.5, 2.9], [156, 3], [166, 3], [175, 2.5], [184, 2.6], [192, 3], [214, 2.4], [232, 2.8], [268, 3], [298, 3]],
  open: [[DOWN, 240.6, 0], [253, UP, 0]],
  // Roots across the path; boards that have warped, a step up to the lookout.
  humps: [[15, 3.4, 0.2], [18.6, 3.4, 0.22], [22.4, 3.4, 0.2], [70, 2.6, 0.12], [80, 2.6, 0.14], [129, 2, 0.1], [133, 2, 0.12], [193, 4, 0.28], [274, 4, 0.26]],
  leaps: [[207, 3, 0.7, 3.5], [310, 3, 0.72, 4]],
  ripples: [[43, 60, 0.035, 0.8], [258, 264, 0.05, 0.75]],
  dents: [[27, 0.7, 0.6, -0.12], [29, -0.6, 0.65, -0.12], [188, 0.6, 0.6, 0.18], [284, 0.5, 0.6, 0.18], [287, -0.5, 0.6, 0.18]],
  bridges: [
    [UP, DOWN, marks(DOWN, [...RISE, [137, LOOKOUT], ...STEPS, ...FOOT])],
    [241, 252.5, 0.35]
  ],
  sways: [[92, 109, 0.13, 210]],
  floors: [[UP, DOWN, 'floor'], [241, 252.5, 'floor'], [185, 191, 'mud'], [200, 236, 'leaves'], [296, 318, 'leaves']],
  obstacles: [[85.5, 1.1, 0.32], [217, -0.85, 0.34], [292, 0.9, 0.32]],
  movers: [{ path: [[60, 19.6], [63.5, 25.2]], period: 250, parts: [{ back: 0, radius: 0.34 }], z: 0.1, swing: 0.5 }],
  pads: [[10, 'turbo', 'rocket', 'oil'], [65.5, 'spikes', 'turbo', 'rocket'], [138.5, 'tape', 'spring', 'turbo'], [256, 'fan', 'oil', 'bumper']],
  ways: [
    {
      // From the great tree over a bare log straight to the first terrace.
      instead: [10, 11],
      corners: [[41, 39.4, 0], [30, 38.4, 0]],
      widths: [[127, 1.9], [131.5, 1.7], [143, 1.7], [148, 2.4]],
      bridges: [[UP, DOWN - LOG, marks(DOWN - LOG, [...RISE, [138, 5.2], ...[...STEPS.slice(2), ...FOOT].map(([m, z]): [number, number] => [m - LOG, z])])]],
      open: [[119, 146, 0]],
      floors: [[UP, DOWN - LOG, 'floor']]
    },
    {
      // From the second terrace down a bridge of its own and through the hollow tree.
      instead: [15, 18],
      corners: [[15.8, 50.8, 0], [22.5, 50.2, 0], [30, 46.6, 0], [37.5, 46.8, 0], [41.5, 53, 0], [45, 60.5, 0]],
      widths: [[169, 2.2], [175, 1.7], [196, 1.7], [202, 1.15], [207, 1.15], [212, 2.2]],
      bridges: [[UP, 200, marks(200, [...RISE, [137, LOOKOUT], ...STEPS.slice(0, 6), [171.5, TERRACES[1]], [197.5, 0.4]])]],
      open: [[200, UP, 0]],
      floors: [[UP, 200, 'floor'], [200.2, 212, 'mud']]
    }
  ]
});
const off = fromRoad(PLAN);
/** Only the roads on the ground: under the village the jungle goes on. */
const offGround = fromRoad(PLAN, (m) => m > UP + 14 && m < 181);
const GREENS = [0x2f7a3a, 0x3f8a3c, 0x4f9a44] as const;
const palm = (r: number): Omit<Prop, 'x' | 'y'> => ({ shape: 'palm', w: 3.4 + r * 1.4, d: 3.4 + r * 1.4, h: 3.6 + r * 3, colour: GREENS[Math.floor(r * 3)] as number });
const fern = (r: number, i: number): Omit<Prop, 'x' | 'y'> => ({ shape: 'fern', w: 1.5 + r * 1.3, d: 1.5 + r * 1.3, h: 0.7 + r * 0.6, colour: GREENS[i % 3] as number });
/** Where a post of the village may stand: on no road, neither on the ground nor above it. */
const free = (x: number, y: number): boolean => offGround(x, y) > 0.5 && off(x, y) > 0.3;

/** Giants: middle, thickness, height of the crown. The third has its platform, the others carry huts of their own. */
const GIANTS = [[76, 27.6, 4.4, 12], [37, 29.4, 3.6, 13], [69.5, 42.5, 2.8, 11], [36.6, 59.4, 2.8, 11.5], [67, 21.5, 2.6, 10.5], [30.6, 42.8, 2.6, 11], [50.5, 34.5, 2.8, 11], [85, 51, 2.6, 11], [13, 36.6, 2.6, 10]] as const;
const inGiant = (x: number, y: number, more = 1.2): boolean => GIANTS.some(([a, b, w]) => Math.hypot(a - x, b - y) < w / 2 + more) || Math.hypot(x - GIANT[0], y - GIANT[1]) < 4 || Math.hypot(x - OAK[0], y - OAK[1]) < 3.4;
/** A palm whose leaves reach neither over a road, where they would hang before the camera, nor through a platform. */
const clear = (p: Prop): boolean => p.shape !== 'palm' || (off(p.x, p.y) > p.w / 2 + 0.7 && fromPlatform(p.x, p.y) > p.w / 2);
/** Not in the giants, not in the camp, and nothing that hides the hoist from the ramp. */
const open = (p: Prop): boolean => !(p.shape !== 'flower' && p.x > HOIST[0] - 4 && p.y > HOIST[1] - 6 && p.y < HOIST[1] + 2) && p.x > 1 && p.y > 1 && p.x < W - 1 && p.y < D - 1 && !inGiant(p.x, p.y) && !(Math.abs(p.x - 35.5) < 5 && Math.abs(p.y - 16) < 3);
/** A crown of leaves round the top of a giant, and lianas that hang from it. */
const crown = (x: number, y: number, w: number, z: number, n: number): Prop[] => [
  ...Array.from({ length: n }, (_, i): Prop => {
    const [a, r] = [i * 2.4, i ? w * (1 + (i % 3) * 0.32) : 0];
    const wide = w * (i ? 1.9 : 2.6);
    return { shape: 'bush', x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, z: z - (i % 2) * 0.9, w: wide, d: wide, h: w * 0.95, colour: GREENS[i % 3] as number };
  }),
  ...Array.from({ length: 5 }, (_, i): Prop => {
    const a = i * 1.26 + x;
    const long = 2.4 + ((i * 7) % 4) * 0.7;
    return pole(x + Math.cos(a) * w * 1.25, y + Math.sin(a) * w * 1.25, z - long + 0.6, long, 0.07, 0x4f7a34);
  })
];
/** Roots like boards that stand out from the foot of a giant. */
const roots = (x: number, y: number, w: number): Prop[] => [0.4, 1.9, 3.3, 4.9].map((a, i): Prop => beam([x + Math.cos(a) * w * 0.95, y + Math.sin(a) * w * 0.95, -0.3], [x + Math.cos(a) * w * 0.4, y + Math.sin(a) * w * 0.4, 1.5 + (i % 2) * 0.5], 0.3, 0.8, { colour: BARK, look: 'wood' }));
/** A hut that hugs a giant: floor round its trunk, struts below, a ladder down. */
const dwelling = (x: number, y: number, w: number, z: number, turn: number): Prop[] => {
  const spot = (r: number, a = turn): readonly [number, number] => [x + Math.cos(a) * r, y + Math.sin(a) * r];
  const [hx, hy] = spot(w / 2 + 1.1);
  const [lx, ly] = spot(w / 2 + 1.3, turn + 1.9);
  return [
    { shape: 'cylinder', x, y, z: z - 0.16, w: w + 3.4, d: w + 3.4, h: 0.16, colour: PLANK, look: 'boards' },
    ...hut(hx, hy, z, turn, 2),
    ...[0, 1, 2, 3, 4, 5].map((i): Prop => beam([...spot(w * 0.45, i * 1.05), z - 1.7], [...spot(w / 2 + 1.5, i * 1.05), z - 0.16], 0.12, 0.12, { colour: 0x7a5c40, look: 'wood' })),
    ...[0.6, 1.7, 2.8, 3.9, 5].map((a) => pole(...spot(w / 2 + 1.6, turn + 0.5 + a), z, 0.7, 0.06)),
    ...ladder([lx + 0.5, ly, -0.5], [lx, ly, z + 0.6])
  ];
};
/** All that is up in the trees; heights count from zero. */
const HIGH: readonly Prop[] = [
  ...village(free),
  // The great tree above and below its tunnel.
  { shape: 'hollow', x: GIANT[0], y: GIANT[1], z: -0.4, w: 5.4, d: 5.4, h: GREAT + 0.2, colour: BARK, rot: ACROSS },
  { shape: 'hollow', x: GIANT[0], y: GIANT[1], z: GREAT - 0.05, w: 5.4, d: 5.4, h: 8, colour: BARK, rot: ACROSS + Math.PI },
  ...crown(GIANT[0], GIANT[1], 5.4, GREAT + 7, 8),
  // Huts in the other giants, each at a height of its own.
  ...GIANTS.slice(2).flatMap(([x, y, w], i) => dwelling(x, y, w, [3.4, 4.6, 3, 5.4, 4, 3.6, 3.2][i] as number, [2.6, -1.1, 0.6, 2.2, -2.2, 2.8, -0.4][i] as number)),
  ...GIANTS.flatMap(([x, y, w, z], i) => crown(x, y, w, z, i < 2 ? 9 : 6))
];

const PROPS: readonly Prop[] = [
  ...GIANTS.flatMap(([x, y, w, z]): Prop[] => [{ shape: 'trunk', x, y, w, d: w, h: z + 1.5, colour: BARK }, ...roots(x, y, w)]),
  { shape: 'hollow', x: OAK[0], y: OAK[1], w: 3.4, d: 3.4, h: 6.6, colour: BARK, rot: THROUGH },
  // The jungle: palms and broad leaves, thickest away from the path; under the village only what stays low.
  ...strew(off, { at: [46, 37], rx: 50, ry: 40, n: 420, seed: 5, clear: 1.5, apart: 2.5, make: palm }).filter(open).filter(clear),
  ...strew(offGround, { at: [46, 37], rx: 50, ry: 40, n: 560, seed: 51, clear: 1.55, apart: 1.7, make: (r, i) => (i % 9 === 0 ? { shape: 'rock', w: 0.7 + r, d: 0.6 + r * 0.7, h: 0.5 + r * 0.7, colour: 0x7d857a } : i % 7 === 0 ? { shape: 'bush', w: 1.2 + r * 1.2, d: 1 + r, h: 0.8 + r * 0.7, colour: 0x3a7a34 } : fern(r, i)) }).filter(open),
  ...strew(offGround, { at: [46, 37], rx: 46, ry: 36, n: 70, seed: 61, clear: 0.5, apart: 3, make: (r) => ({ shape: 'flower', w: 0.5, d: 0.5, h: 0.7 + r * 0.5, colour: [0xe8452f, 0xf28a2e, 0xd6468f, 0xf2c230][Math.floor(r * 4)] as number }) }).filter(open).slice(0, 14),
  ...strew(off, { at: [46, 37], rx: 46, ry: 36, n: 50, seed: 71, clear: 1.2, apart: 6, make: (r) => ({ shape: 'cylinder', axis: 'x', w: 2 + r * 1.6, d: 0.42 + r * 0.2, h: 0.42 + r * 0.2, colour: 0x5f4a34, look: 'wood', rot: r * 3 }) }).filter(open).slice(0, 12),
  ...RIVER.filter((_, i) => i % 3 === 0).map(([x, y], i): Prop => ({ shape: i % 3 ? 'rock' : 'reeds', x, y: y + (i % 2 ? 1.7 : -1.7), w: 0.55 + (i % 3) * 0.2, d: 0.5, h: i % 3 ? 0.4 : 0.9, colour: i % 3 ? 0x7d857a : 0x6d9a4c })).filter((p) => offGround(p.x, p.y) > 0.3 && p.x > 1 && p.x < W - 1 && !inGiant(p.x, p.y, 0.3)),
  // Beyond the border it goes on, tall and close: no end of the world up in the trees.
  ...strew(off, { at: [46, 37], rx: 84, ry: 74, n: 1500, seed: 81, clear: 2.5, apart: 3.3, make: (r, i) => (i % 3 === 0 ? { shape: 'fern', w: 5 + r * 3, d: 5 + r * 3, h: 2.6 + r * 1.6, colour: GREENS[i % 3] as number } : { ...palm(r), h: 5 + r * 3.5 }) }).filter(clear).filter((p) => (p.x < -0.5 || p.y < -0.5 || p.x > W + 0.5 || p.y > D + 0.5) && p.x > -20 && p.y > -20 && p.x < W + 20 && p.y < D + 20),
  // A bough the tyre hangs from, the camp with its tent and fire.
  beam([66.2, 21.6, 4.4], [61.4, 22.8, 4.9], 0.24, 0.24, { colour: BARK, look: 'wood' }),
  beam([33.6, 17.4, 0], [34.8, 17.4, 1.3], 2, 0.05, { colour: 0xe58f45, look: 'fabric' }),
  beam([36, 17.4, 0], [34.8, 17.4, 1.3], 2, 0.05, { colour: 0xd87f38, look: 'fabric' }),
  ...Array.from({ length: 9 }, (_, i): Prop => ({ shape: 'sphere', x: 38.6 + Math.cos(i * 0.7) * 0.5, y: 15.8 + Math.sin(i * 0.7) * 0.5, z: -0.04, w: 0.26, d: 0.26, h: 0.26, colour: 0x8d8f8a, look: 'concrete' })),
  ...row(3, (i): Prop => ({ shape: 'cylinder', axis: 'x', x: 38.6, y: 15.8, z: 0.04, w: 0.7, d: 0.13, h: 0.13, colour: 0x5a4330, look: 'wood', rot: i * 1.05 }), 0, 0)
];
/** Of things under the village nothing stops a car up there: only what stands apart from it counts. */
const SOLID = solidOf(PROPS.filter((p) => p.shape !== 'hollow' && p.shape !== 'fern' && p.shape !== 'bush' && off(p.x, p.y) - Math.max(p.w, p.d) / 2 > (p.shape === 'palm' || p.shape === 'trunk' ? -9 : 0)), offGround);

/** What is left and right of the way through a hollow tree. */
const sides = ([x, y]: Vec2, turn: number, out: number, r: number): [number, number, number][] => [1, -1].flatMap((s) => [-1.9, 0, 1.9].map((a): [number, number, number] => [x + Math.cos(turn) * a * r - Math.sin(turn) * s * out, y + Math.sin(turn) * a * r + Math.cos(turn) * s * out, r]));

export const TREE_HOUSE: Environment = {
  id: 'tree-house',
  area: { w: W, d: D, h: 0 },
  colours: { sky: 0xb4d8cc, ground: 0x55762f, wall: 0xffffff, barrier: 0x7a5636, road: 0x8f6f4a, surfaces: { floor: 0xa87c4c, mud: 0x56402c, leaves: 0x6a6a34, water: 0x3f8f92 } },
  looks: { ground: 'leaves', road: 'earth', barrier: 'wood', stripe: 0xf1e6cf },
  scatter: [
    { kind: 'leaf', count: 700, colour: 0x8a8a3a },
    { kind: 'grass', count: 1200, colour: 0x3f8034 },
    { kind: 'stone', count: 220, colour: 0x7d857a }
  ],
  backdrop: 'trees',
  tracks: [{ ...PLAN, slides: true, ...SOLID, solids: [...(SOLID.solids ?? []), ...sides(OAK, THROUGH, 1.2, 0.42), ...sides(GIANT, ACROSS, 2.05, 0.75)] }],
  makeshift: {
    border: [],
    worn: true,
    high: HIGH,
    post: { shape: 'cylinder', w: 0.1, d: 0.1, h: 2, colour: 0x8a6844, look: 'wood' },
    pennants: [0xe0632f, 0xf2c230, 0x2f8f9a, 0xf1e6cf],
    mark: 0xf1e6cf,
    obstacles: [
      [{ shape: 'barrel', x: 0, y: 0, w: 0.6, d: 0.6, h: 0.7, colour: 0xb08650 }],
      [{ shape: 'rock', x: 0, y: 0, w: 0.74, d: 0.66, h: 0.6, colour: 0x7d857a }],
      [{ shape: 'trunk', x: 0, y: 0, w: 0.6, d: 0.6, h: 0.5, colour: BARK }]
    ],
    decks: [
      { from: UP, to: 62, look: 'boards', colour: PLANK, under: 'posts', post: 0x7a5c40, ledge: 0.12, thick: 0.12, panel: 8, rail: 0x9a6a3c, railLook: 'wood', railHeight: 0.3 },
      { from: 62, to: 90, look: 'boards', colour: 0xba9058, under: 'none', ledge: 0.3, thick: 0.12, panel: 8, rail: 0x9a6a3c, railLook: 'wood', railHeight: 0.3 },
      { from: 90, to: 111, look: 'wood', colour: 0xcaa06a, under: 'none', ledge: 0.03, thick: 0.05, panel: 2, bare: true, glass: true, rope: ROPE },
      { from: 111, to: 128, look: 'boards', colour: 0xba9058, under: 'none', ledge: 0.1, thick: 0.1, panel: 8, rail: 0x9a6a3c, railLook: 'wood', railHeight: 0.3 },
      { from: 128, to: 138, look: 'wood', colour: 0xb98a50, under: 'none', ledge: 0.05, thick: 0.08, panel: 4, bare: true, rope: ROPE },
      { from: 138, to: LEAPS[0] + 0.1, look: 'boards', colour: 0xba9058, under: 'none', ledge: 0.3, thick: 0.14, panel: 8, rail: 0x9a6a3c, railLook: 'wood', railHeight: 0.3 },
      // The terraces: each ends at its edge, and what one sees then is the gap.
      { from: LEAPS[0] + 0.9, to: LEAPS[1] + 0.1, look: 'boards', colour: 0xba9058, under: 'none', ledge: 0.3, thick: 0.14, panel: 8, rail: 0x9a6a3c, railLook: 'wood', railHeight: 0.3 },
      { from: LEAPS[1] + 0.9, to: LEAPS[2] + 0.1, look: 'boards', colour: 0xba9058, under: 'none', ledge: 0.3, thick: 0.14, panel: 8, rail: 0x9a6a3c, railLook: 'wood', railHeight: 0.3 },
      { from: LEAPS[2] + 0.9, to: 178.4, look: 'boards', colour: 0xba9058, under: 'none', ledge: 0.3, thick: 0.14, panel: 8, rail: 0x9a6a3c, railLook: 'wood', railHeight: 0.3 },
      { from: 178.4, to: DOWN, look: 'boards', colour: PLANK, under: 'posts', post: 0x7a5c40, ledge: 0.1, thick: 0.12, panel: 5, rail: 0x9a6a3c, railLook: 'wood', railHeight: 0.3 },
      { from: 241, to: 252.5, look: 'wood', colour: 0x8a6844, under: 'none', ledge: 0.06, thick: 0.26, panel: 3, rail: 0x6b4f35, railLook: 'wood', railHeight: 0.2 }
    ],
    fires: [{ x: 38.6, y: 15.8, z: 1.4, size: 0.42 }, ...FIRES],
    covers: COVERS,
    rides: RIDES,
    movers: [{ still: true, hang: { from: [61.8, 22.6, 4.6], at: 0.72, size: 0.022, colour: ROPE }, parts: [[{ shape: 'wheel', x: 0, y: 0, w: 0.74, d: 0.24, h: 0.74, colour: 0x24262b }]] }],
    ways: [
      { border: [], decks: [{ from: 119, to: 146, look: 'wood', colour: 0x7a5c40, under: 'none', ledge: 0.05, thick: 0.3, panel: 400, bare: true }, { from: 146, to: 157, look: 'boards', colour: 0xba9058, under: 'none', ledge: 0.3, thick: 0.14, panel: 8, rail: 0x9a6a3c, railLook: 'wood', railHeight: 0.3 }] },
      { border: [], decks: [{ from: 165, to: 172, look: 'boards', colour: 0xba9058, under: 'none', ledge: 0.3, thick: 0.14, panel: 8, rail: 0x9a6a3c, railLook: 'wood', railHeight: 0.3 }, { from: 172, to: 200, look: 'boards', colour: PLANK, under: 'posts', post: 0x7a5c40, ledge: 0.06, thick: 0.1, panel: 5, rail: 0x9a6a3c, railLook: 'wood', railHeight: 0.26 }] }
    ]
  },
  props: PROPS
};
