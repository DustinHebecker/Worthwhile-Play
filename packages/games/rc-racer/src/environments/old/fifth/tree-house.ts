import { layTrack } from '../../../plan';
import type { Vec2 } from '../../../track';
import { beam, row } from '../../things';
import type { Environment, Prop } from '../../types';
import { fromRoad, solidOf, strew, winding } from '../../wild';

/**
 * A village in the trees over a jungle. Owner, 2027-01-01: "Baumhaus könnte ein riesen Baumhaus über einen Jungle sein. Mit unterkünften,
 * etc." From the camp on the ground up a ramp on stilts to the village square round a giant tree, over a long rope bridge, right through
 * the next giant's trunk, over planks up to the lookout and off its edge onto the slide; then home on the ground, through palms and
 * ferns, twice over the river and under the village. Two risks: over a bare log past the lookout, and off the slide on a branch of its own
 * and through a hollow tree (see docs/design/rc-racer.md §42).
 * The layout of 2027-01-01, kept for races saved there; never offered for new races.
 */
const W = 92;
const D = 74;
const RIVER = winding([[-4, 46], [6, 46.5], [14, 49.5], [22, 52.5], [31, 51], [40, 48], [48, 49.8], [56, 48.5], [66, 52], [78, 55], [90, 53], [97, 54]]);
const ROPE = 0xc9b184;
const BARK = 0x6a4b32;
const BAMBOO = 0xc9ab6a;
const PLANK = 0xb08650;
/** Heights of the village square, of the great tree with the way through it, of the lookout. */
const [SQUARE, GREAT, LOOKOUT] = [5, 5.6, 6.3];
/** Metres at which the way up begins and the slide ends. */
const [UP, DOWN] = [34, 183];
const at = (m: number): number => (m - UP) / (DOWN - UP);
/** The hollow tree on the ground, and the one high up: middle, direction of the way through. */
const OAK = [32.4, 57.3] as const;
const THROUGH = 0.24;
const GIANT: Vec2 = [59.4, 48.45];
const ACROSS = 0.353;

const PLAN = layTrack({
  id: 'tree-house-5',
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
  widths: [[0, 3.6], [30, 3], [60, 2.8], [66, 3.6], [84, 3.6], [91, 2.2], [110, 2.2], [113, 2.1], [119.6, 2.1], [123, 2.4], [126, 2.3], [131, 2.4], [139, 3.4], [148, 3.2], [154, 2.5], [180, 2.5], [190, 3], [214, 2.4], [232, 2.8], [268, 3], [298, 3]],
  open: [[DOWN, 240.6, 0], [253, UP, 0]],
  // Roots across the path; boards that have warped, a step up to the lookout.
  humps: [[15, 3.4, 0.2], [18.6, 3.4, 0.22], [22.4, 3.4, 0.2], [70, 2.6, 0.12], [80, 2.6, 0.14], [129, 2, 0.1], [133, 2, 0.12], [193, 4, 0.28], [274, 4, 0.26]],
  leaps: [[150.5, 3, 0.5, 4], [207, 3, 0.7, 3.5], [310, 3, 0.72, 4]],
  ripples: [[43, 60, 0.035, 0.8], [258, 264, 0.05, 0.75]],
  dents: [[27, 0.7, 0.6, -0.12], [29, -0.6, 0.65, -0.12], [188, 0.6, 0.6, 0.18], [284, 0.5, 0.6, 0.18], [287, -0.5, 0.6, 0.18]],
  bridges: [
    [UP, DOWN, [[at(62), SQUARE], [at(88), SQUARE], [at(101), SQUARE - 0.9], [at(111), GREAT], [at(130), GREAT], [at(137), LOOKOUT], [at(150), LOOKOUT], [at(159), 4.1], [at(163.5), 3.45], [at(170.5), 2.35], [at(175.5), 1]]],
    [241, 252.5, 0.35]
  ],
  sways: [[92, 109, 0.13, 210]],
  // Where a way leaves or joins the slide it is flat: no edge lies across the mouth.
  bowls: [[160, 164.4, 0.4], [171.5, 181, 0.4]],
  floors: [[UP, DOWN, 'floor'], [241, 252.5, 'floor'], [185, 191, 'mud'], [200, 236, 'leaves'], [296, 318, 'leaves']],
  obstacles: [[74.5, -1.05, 0.32], [217, -0.85, 0.34], [292, 0.9, 0.32]],
  movers: [{ path: [[60, 19.6], [63.5, 25.2]], period: 250, parts: [{ back: 0, radius: 0.34 }], z: 0.1, swing: 0.5 }],
  pads: [[10, 'turbo', 'rocket', 'oil'], [78, 'spikes', 'turbo', 'rocket'], [143, 'tape', 'spring', 'turbo'], [256, 'fan', 'oil', 'bumper']],
  ways: [
    {
      // From the great tree over a bare log straight to the slide.
      instead: [10, 11],
      corners: [[40, 39, 0], [30, 39.5, 0]],
      widths: [[127, 1.9], [131.5, 1.2], [148, 1.2], [155, 2.4]],
      bridges: [[UP, 176, [[(62 - UP) / 142, SQUARE], [(88 - UP) / 142, SQUARE], [(101 - UP) / 142, SQUARE - 0.9], [(111 - UP) / 142, GREAT], [(130.5 - UP) / 142, GREAT], [(140 - UP) / 142, 5.05], [(151 - UP) / 142, 4.97], [(153.2 - UP) / 142, 4.51], [(155.8 - UP) / 142, 4.01], [(159 - UP) / 142, 3.62], [(163 - UP) / 142, 3.2], [(168 - UP) / 142, 2.1]]]],
      bowls: [[157, 174, 0.4]],
      open: [[119, 153, 0]],
      floors: [[UP, 176, 'floor']]
    },
    {
      // Through the hollow tree.
      instead: [15, 17],
      corners: [[17, 52.5, 0], [27, 56.2, 0], [37, 58.2, 0]],
      widths: [[166, 2.4], [[24, 54.6], 1.5], [[30, 56.6], 1.15], [[34.8, 57.8], 1.15], [[39.6, 59.4], 2.4]],
      bridges: [[150, 179, [[1 / 29, LOOKOUT + 0.3], [9 / 29, 4.1], [13.5 / 29, 3.42], [20.1 / 29, 2.28], [22.4 / 29, 1.66], [25 / 29, 0.5]]]],
      bowls: [[169.5, 177.5, 0.4]],
      open: [[179, 150, 0]],
      floors: [[150, 179, 'floor'], [179.2, [38, 58.8], 'leaves']]
    }
  ]
});
const off = fromRoad(PLAN);
/** Only the roads on the ground: under the village the jungle goes on. */
const offGround = fromRoad(PLAN, (m) => m > UP + 14 && m < 168);
const GREENS = [0x2f7a3a, 0x3f8a3c, 0x4f9a44] as const;
const palm = (r: number): Omit<Prop, 'x' | 'y'> => ({ shape: 'palm', w: 3.4 + r * 1.4, d: 3.4 + r * 1.4, h: 3.6 + r * 3, colour: GREENS[Math.floor(r * 3)] as number });
const fern = (r: number, i: number): Omit<Prop, 'x' | 'y'> => ({ shape: 'fern', w: 1.5 + r * 1.3, d: 1.5 + r * 1.3, h: 0.7 + r * 0.6, colour: GREENS[i % 3] as number });
const pole = (x: number, y: number, z: number, h: number, w = 0.14, colour = 0x8a6844): Prop => ({ shape: 'cylinder', x, y, z, w, d: w, h, colour, look: 'wood' });

/** Giants: middle, thickness, height of the crown. The third has its platform, the others carry huts of their own. */
const GIANTS = [[76, 27.6, 4.4, 12], [37, 29.4, 3.6, 13], [69.5, 42.5, 2.8, 11], [44, 54.6, 2.8, 11.5], [67, 21.5, 2.6, 10.5], [27.4, 45.6, 2.6, 11], [50.5, 34.5, 2.8, 11], [85, 51, 2.6, 11], [13, 36.6, 2.6, 10]] as const;
const inGiant = (x: number, y: number, more = 1.2): boolean => GIANTS.some(([a, b, w]) => Math.hypot(a - x, b - y) < w / 2 + more) || Math.hypot(x - GIANT[0], y - GIANT[1]) < 4 || Math.hypot(x - OAK[0], y - OAK[1]) < 3.4;
const open = (p: Prop): boolean => p.x > 1 && p.y > 1 && p.x < W - 1 && p.y < D - 1 && !inGiant(p.x, p.y) && !(Math.abs(p.x - 35.5) < 5 && Math.abs(p.y - 16) < 3);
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
/** A hut of bamboo under a roof of leaves, its door towards `turn`, on a floor of its own. */
const hut = (x: number, y: number, z: number, turn: number, w = 2.3, floor = true): Prop[] => {
  const out = (r: number, side = 0): readonly [number, number] => [x + Math.cos(turn) * r - Math.sin(turn) * side, y + Math.sin(turn) * r + Math.cos(turn) * side];
  const door = out(w / 2);
  const panes = [out(w * 0.36, w * 0.36), out(w * 0.36, -w * 0.36)];
  const lamp = out(w * 0.8, w * 0.34);
  return [
    ...(floor ? [{ shape: 'cylinder', x, y, z: z - 0.16, w: w * 1.7, d: w * 1.7, h: 0.16, colour: PLANK, look: 'boards' } satisfies Prop] : []),
    { shape: 'cylinder', x, y, z, w, d: w, h: 1.55, colour: BAMBOO, look: 'boards' },
    { shape: 'cone', x, y, z: z + 1.4, w: w * 1.55, d: w * 1.55, h: w * 0.62, colour: 0xa8873c, look: 'straw' },
    { shape: 'box', x: door[0], y: door[1], z, w: 0.12, d: 0.7, h: 1.2, colour: 0x4a3322, look: 'wood', rot: turn },
    ...panes.map(([a, b]): Prop => ({ shape: 'box', x: a, y: b, z: z + 0.65, w: 0.16, d: 0.4, h: 0.42, colour: 0xffd98a, look: 'glow', rot: turn + (b > y ? 0.78 : -0.78) })),
    { shape: 'sphere', x: lamp[0], y: lamp[1], z: z + 0.95, w: 0.22, d: 0.22, h: 0.26, colour: 0xffc76a, look: 'glow' },
    pole(lamp[0], lamp[1], z, 1, 0.05)
  ];
};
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
    ...[-0.22, 0.22].map((o): Prop => beam([lx + 0.5, ly + o, -0.5], [lx, ly + o, z + 0.6], 0.07, 0.07, { colour: 0x9a7a55, look: 'wood' })),
    ...Array.from({ length: Math.floor(z / 0.5) }, (_, i): Prop => ({ shape: 'box', x: lx + 0.5 - (0.5 * (i + 0.5)) / Math.floor(z / 0.5), y: ly, z: i * 0.5 + 0.2, w: 0.06, d: 0.5, h: 0.05, colour: 0x9a7a55, look: 'wood' }))
  ];
};
const disc = (x: number, y: number, z: number, w: number): Prop[] => [
  { shape: 'cylinder', x, y, z: z - 0.24, w, d: w, h: 0.2, colour: PLANK, look: 'boards' },
  { shape: 'cylinder', x, y, z: z - 0.5, w: w * 0.9, d: w * 0.9, h: 0.26, colour: 0x7a5c40, look: 'wood' },
  ...Array.from({ length: 8 }, (_, i): Prop => pole(x + Math.cos(i * 0.785 + 0.3) * w * 0.4, y + Math.sin(i * 0.785 + 0.3) * w * 0.4, -1, z + 0.6, 0.26, 0x7a5c40)).filter((p) => offGround(p.x, p.y) > 0.5)
];

/** All that is up in the trees; heights count from zero. */
const HIGH: readonly Prop[] = [
  // The square round the first giant: huts, a fire bowl, baskets, a bench of logs, a string of lanterns.
  ...disc(77.6, 27.6, SQUARE, 23.6),
  ...hut(79.6, 21.6, SQUARE, 1, 2.6, false), ...hut(81.2, 32.2, SQUARE, -0.6, 2.6, false), ...hut(71.8, 20.6, SQUARE, 0.7, 2.3, false), ...hut(70.2, 32.6, SQUARE, 0.4, 2.3, false),
  { shape: 'cylinder', x: 81.9, y: 26.9, z: SQUARE, w: 0.9, d: 0.9, h: 0.34, colour: 0x6a6e70, look: 'concrete' },
  ...[0.4, 2, 3.6, 5.2].map((a): Prop => ({ shape: 'cylinder', axis: 'x', x: 81.9 + Math.cos(a) * 1.3, y: 26.9 + Math.sin(a) * 1.3, z: SQUARE, w: 0.9, d: 0.32, h: 0.32, colour: 0x7a5c40, look: 'wood', rot: a + 1.57 })),
  ...[[79.4, 18.2], [80.1, 18.5], [82, 34.6]].flatMap(([x, y], i): Prop[] => [{ shape: 'barrel', x: x as number, y: y as number, z: SQUARE, w: 0.5, d: 0.5, h: 0.55, colour: 0xb08650 }, { shape: 'sphere', x: x as number, y: y as number, z: SQUARE + 0.42, w: 0.36, d: 0.36, h: 0.3, colour: [0xe8a02f, 0x7fae3c, 0xc9384a][i] as number }]),
  // The great tree above its tunnel, the floor round it.
  ...disc(57, 47.1, GREAT, 12.2),
  { shape: 'hollow', x: GIANT[0], y: GIANT[1], z: -0.4, w: 5.4, d: 5.4, h: GREAT + 0.2, colour: BARK, rot: ACROSS },
  { shape: 'hollow', x: GIANT[0], y: GIANT[1], z: GREAT - 0.05, w: 5.4, d: 5.4, h: 8, colour: BARK, rot: ACROSS + Math.PI },
  ...crown(GIANT[0], GIANT[1], 5.4, GREAT + 7, 8),
  ...hut(58.4, 43.3, GREAT, 2, 2.2, false), ...hut(54.3, 50.6, GREAT, -1.1, 2.3, false),
  // The lookout: a hut, a telescope, flags.
  ...disc(37, 31.4, LOOKOUT, 16),
  ...hut(41.6, 29.4, LOOKOUT, 2, 2.4, false), ...hut(32, 30, LOOKOUT, 1.2, 2.2, false),
  beam([36.8, 31.2, LOOKOUT + 0.7], [37.4, 31.8, LOOKOUT + 0.95], 0.16, 0.16, { colour: 0xc9a24a, look: 'metal' }), pole(37, 31.4, LOOKOUT, 0.75, 0.07),
  ...[[44.4, 31.6], [30, 33.6]].flatMap(([x, y], i): Prop[] => [pole(x as number, y as number, LOOKOUT, 2.6, 0.08), { shape: 'box', x: (x as number) + 0.45, y: y as number, z: LOOKOUT + 1.8, w: 0.85, d: 0.03, h: 0.6, colour: i ? 0xe0632f : 0x2f8f9a, look: 'fabric' }]),
  // Huts in the other giants, each at a height of its own.
  ...GIANTS.slice(2).flatMap(([x, y, w], i) => dwelling(x, y, w, [3.4, 4.6, 3, 5.4, 4, 3.6, 3.2][i] as number, [2.6, -1.1, 0.6, 2.2, -2.2, 2.8, -0.4][i] as number)),
  ...GIANTS.flatMap(([x, y, w, z], i) => crown(x, y, w, z, i < 2 ? 9 : 6))
];

const PROPS: readonly Prop[] = [
  ...GIANTS.flatMap(([x, y, w, z]): Prop[] => [{ shape: 'trunk', x, y, w, d: w, h: z + 1.5, colour: BARK }, ...roots(x, y, w)]),
  { shape: 'hollow', x: OAK[0], y: OAK[1], w: 3.4, d: 3.4, h: 6.6, colour: BARK, rot: THROUGH },
  // The jungle: palms and broad leaves, thickest away from the path; under the village only what stays low.
  ...strew(off, { at: [46, 37], rx: 50, ry: 40, n: 420, seed: 5, clear: 1.5, apart: 2.5, make: palm }).filter(open),
  ...strew(offGround, { at: [46, 37], rx: 50, ry: 40, n: 560, seed: 51, clear: 1.55, apart: 1.7, make: (r, i) => (i % 9 === 0 ? { shape: 'rock', w: 0.7 + r, d: 0.6 + r * 0.7, h: 0.5 + r * 0.7, colour: 0x7d857a } : i % 7 === 0 ? { shape: 'bush', w: 1.2 + r * 1.2, d: 1 + r, h: 0.8 + r * 0.7, colour: 0x3a7a34 } : fern(r, i)) }).filter(open),
  ...strew(offGround, { at: [46, 37], rx: 46, ry: 36, n: 70, seed: 61, clear: 0.5, apart: 3, make: (r) => ({ shape: 'flower', w: 0.5, d: 0.5, h: 0.7 + r * 0.5, colour: [0xe8452f, 0xf28a2e, 0xd6468f, 0xf2c230][Math.floor(r * 4)] as number }) }).filter(open).slice(0, 14),
  ...strew(off, { at: [46, 37], rx: 46, ry: 36, n: 50, seed: 71, clear: 1.2, apart: 6, make: (r) => ({ shape: 'cylinder', axis: 'x', w: 2 + r * 1.6, d: 0.42 + r * 0.2, h: 0.42 + r * 0.2, colour: 0x5f4a34, look: 'wood', rot: r * 3 }) }).filter(open).slice(0, 12),
  ...RIVER.filter((_, i) => i % 3 === 0).map(([x, y], i): Prop => ({ shape: i % 3 ? 'rock' : 'reeds', x, y: y + (i % 2 ? 1.7 : -1.7), w: 0.55 + (i % 3) * 0.2, d: 0.5, h: i % 3 ? 0.4 : 0.9, colour: i % 3 ? 0x7d857a : 0x6d9a4c })).filter((p) => offGround(p.x, p.y) > 0.3 && p.x > 1 && p.x < W - 1 && !inGiant(p.x, p.y, 0.3)),
  // Beyond the border it goes on, tall and close: no end of the world up in the trees.
  ...strew(off, { at: [46, 37], rx: 84, ry: 74, n: 1500, seed: 81, clear: 2.5, apart: 3.3, make: (r, i) => (i % 3 === 0 ? { shape: 'fern', w: 5 + r * 3, d: 5 + r * 3, h: 2.6 + r * 1.6, colour: GREENS[i % 3] as number } : { ...palm(r), h: 5 + r * 3.5 }) }).filter((p) => (p.x < -0.5 || p.y < -0.5 || p.x > W + 0.5 || p.y > D + 0.5) && p.x > -20 && p.y > -20 && p.x < W + 20 && p.y < D + 20),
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

export const TREE_HOUSE_FIFTH: Environment = {
  id: 'tree-house-fifth',
  area: { w: W, d: D, h: 0 },
  colours: { sky: 0xb4d8cc, ground: 0x55762f, wall: 0xffffff, barrier: 0x7a5636, road: 0x8f6f4a, surfaces: { floor: 0xa87c4c, mud: 0x56402c, leaves: 0x6a6a34, water: 0x3f8f92 } },
  looks: { ground: 'leaves', road: 'earth', barrier: 'wood', stripe: 0xf1e6cf },
  scatter: [
    { kind: 'leaf', count: 700, colour: 0x8a8a3a },
    { kind: 'grass', count: 1200, colour: 0x3f8034 },
    { kind: 'stone', count: 220, colour: 0x7d857a }
  ],
  backdrop: 'trees',
  tracks: [{ ...PLAN, legacy: true, ...SOLID, solids: [...(SOLID.solids ?? []), ...sides(OAK, THROUGH, 1.2, 0.42), ...sides(GIANT, ACROSS, 2.05, 0.75)] }],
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
      { from: 138, to: 151, look: 'boards', colour: 0xba9058, under: 'none', ledge: 0.3, thick: 0.12, panel: 8, rail: 0x9a6a3c, railLook: 'wood', railHeight: 0.3 },
      { from: 151, to: DOWN, look: 'gloss', colour: 0xd8403a, under: 'posts', post: 0x8a6844, ledge: 0.05, thick: 0.05, panel: 400, rail: 0xf2c230, railHeight: 0.24 },
      { from: 241, to: 252.5, look: 'wood', colour: 0x8a6844, under: 'none', ledge: 0.06, thick: 0.26, panel: 3, rail: 0x6b4f35, railLook: 'wood', railHeight: 0.2 }
    ],
    fires: [{ x: 38.6, y: 15.8, z: 1.4, size: 0.42 }, { x: 81.9, y: 26.9, z: SQUARE + 0.34, size: 0.5 }],
    movers: [{ still: true, hang: { from: [61.8, 22.6, 4.6], at: 0.72, size: 0.022, colour: ROPE }, parts: [[{ shape: 'wheel', x: 0, y: 0, w: 0.74, d: 0.24, h: 0.74, colour: 0x24262b }]] }],
    ways: [
      { border: [], decks: [{ from: 119, to: 153, look: 'wood', colour: 0x7a5c40, under: 'none', ledge: 0.05, thick: 0.3, panel: 400, bare: true }, { from: 153, to: 176, look: 'gloss', colour: 0xd8403a, under: 'none', ledge: 0.05, thick: 0.05, panel: 400, rail: 0xf2c230, railHeight: 0.24 }] },
      { border: [], decks: [{ from: 150, to: 179, look: 'gloss', colour: 0xe0702f, under: 'posts', post: 0x8a6844, ledge: 0.05, thick: 0.05, panel: 400, rail: 0xf2c230, railHeight: 0.24 }] }
    ]
  },
  props: PROPS
};
