import { layTrack } from '../plan';
import { cat, cereal, chair, cupboards, drawers, dresser, FLAME, jar, mouse, OAK, pan, STEEL, SWEEPER, table, TOAST, toaster, WHITE } from './kitchen-things';
import { KITCHEN_FOURTH } from './old/fourth/kitchen';
import { box } from './room-things';
import { beam, row } from './things';
import type { Vec2 } from '../track';
import type { Environment, Prop } from './types';
import { fromRoad, solidOf, strew } from './wild';

/**
 * A kitchen in which one drives on two floors (owner, 2027-01-01): up over open drawers onto the worktop, across the hob whose burners
 * light in turn, over a toaster that throws up its slices and every car on it, through the sink with its whirl, down an ironing board; then
 * over spilled flour, through a cereal box, under the table where a robot sweeps, and round the dresser. Two risks: along a rolling pin that
 * bridges the corner of the worktop, and through the mouse's home in the plinth of the dresser (see docs/design/rc-racer.md §46).
 */
const [W, D] = [80, 54];
/** Height of the worktop and of the sink's floor. */
const [TOP, SINK] = [3.4, 2.7];
/** The metre of a place on the worktop: along its right side by y, along the back by x. */
const up = (y: number): number => y + 26.2;
const back = (x: number): number => 143.35 - x;
const [UP, LEVEL, END, EDGE] = [up(14), up(27), back(30), back(16.6)];
/** The road along the rolling pin is this much shorter. */
const SHORT = 5.2;
const TOASTER = { x: 50.8, y: 47.6, long: 4, lane: 3.2 } as const;
const BASIN = [43.4, 35] as const;
const BOX = { x: 39.4, y: 35.95, long: 9, wide: 3.7, high: 2.9 } as const;
const TABLE = [30, 13.6, 52, 29.4] as const;
const HOLE = 15.3;
const DRESSER = [10.6, 10.6, 19.4, 15.8] as const;
/** The burners, and when each of them burns. */
const BURNERS = [[71.7, 32.6, 0], [73.5, 32.6, 1], [71.7, 35.6, 1], [73.5, 35.6, 0]] as const;
/** The rolling pin: from the right side of the worktop to the back. */
const PIN: readonly [Vec2, Vec2] = [[69.4, 38.6], [60.4, 44.7]];

/** Up the drawers, over the worktop, toaster and sink, down the ironing board; `less`: what the way round has saved by its first step on the worktop. */
const WORKTOP = (less: number): readonly [number, number, readonly (readonly [number, number])[]] => {
  const at = (m: number): number => ((m > LEVEL ? m - less : m) - UP) / (EDGE - less - UP);
  return [UP, EDGE - less, [[at(LEVEL), TOP], [at(back(TOASTER.x + 2.2)), TOP], [at(back(TOASTER.x + 1.8)), TOP + 0.3], [at(back(TOASTER.x - 1.8)), TOP + 0.3], [at(back(TOASTER.x - 2.2)), TOP], [at(back(BASIN[0] - 0.6)), TOP], [at(back(BASIN[0] - 2)), SINK], [at(back(BASIN[1] + 2)), SINK], [at(back(BASIN[1] + 0.6)), TOP], [at(END), TOP + 0.1], [0.99, 0.05]]];
};

const PLAN = layTrack({
  id: 'kitchen-5',
  free: true,
  width: 3.4,
  gates: 60,
  pace: 0.98,
  base: 'floor',
  off: 'floor',
  layered: true,
  verge: 5,
  land: {
    w: W,
    d: D,
    hills: [
      // A tea towel, flour out of its sack, the rug before the fridge, a cushion that has fallen off its chair.
      { at: [52, 8.6], rx: 5, ry: 3.6, high: 0.8 },
      { at: [25, 35.6], rx: 6, ry: 4, high: 1.1 },
      { at: [10, 38], rx: 5, ry: 4, high: 0.5 },
      { at: [56, 31], rx: 4.4, ry: 4, high: 0.7 },
      { at: [8.6, 17], rx: 5, ry: 4, high: -0.3 },
      { at: [63, 7], rx: 4, ry: 3, high: -0.26 }
    ],
    waters: [{ rect: [2, 11, 14, 22], z: -0.2 }],
    patches: [
      { at: [52, 8.6], rx: 5.4, ry: 3.9, surface: 'carpet' }, { at: [25, 35.6], rx: 6.6, ry: 4.6, surface: 'sand' }, { at: [10, 38], rx: 5.4, ry: 4.6, surface: 'grass' }, { at: [56, 31], rx: 4.6, ry: 4.2, surface: 'carpet' }
    ]
  },
  start: [36, 6.6],
  corners: [[20, 6, 0], [30, 8.4, 0], [41, 5.4, 0], [52, 9, 0], [63, 6.4, 0], [72.6, 9, 0], [72.6, 20, 0], [72.6, 30, 0], [72.6, 41, 0], [71.4, 47.9, 0], [60, 47.6, 0], [50, 47.6, 0], [40, 47.6, 0], [30, 47.6, 0], [20, 47.6, 0], [9, 47, 0], [7, 37, 0], [15, 33, 0], [26, 36.4, 0], [37, 35.4, 0], [48, 37, 0], [58, 33, 0], [58, 24.4, 0], [48, 21, 0], [37, 22, 0], [26, 20.4, 0], [15, 21.6, 0], [6.4, 17, 0], [6.6, 8, 0]],
  widths: [[0, 4], [28, 3.6], [UP, 2.8], [LEVEL, 3], [up(36), 3.2], [back(60), 3], [back(40), 3.2], [END, 2.6], [EDGE, 2.8], [140, 3.6], [166, 2.9], [178, 2.9], [186, 3.6], [240, 3.4], [270, 3.8]],
  // Wooden rulers keep the cars on the worktop.
  open: [[EDGE, UP, 0]],
  // Spaghetti across the worktop, a wooden board, joints of the tiles.
  humps: [[17.4, 1.2, 0.09], [212, 1.4, 0.1], [215, 1.4, 0.1]],
  ripples: [[back(67.4), back(63), 0.04, 0.6]],
  dents: [[22, 0.8, 0.6, -0.1], [207, -0.7, 0.6, -0.1], [231, 0.7, 0.6, -0.1]],
  bridges: [WORKTOP(0)],
  whirls: [{ x: 39.2, y: 47.6, r: 1.5, spin: 1, pull: 0.5 }],
  kicks: [[back(TOASTER.x), 3, { period: 260, on: 0.3 }]],
  // Rice, sugar, crumbs, flour, coffee beans; water in the sink.
  floors: [[2, 17, 'gravel'], [27, 38, 'gravel'], [back(BASIN[0] - 2), back(BASIN[1] + 2), 'water'], [UP, back(44), 'dust'], [143, 152, 'dust'], [153, 166, 'sand'], [189, 204, 'gravel'], [224, 240, 'dust'], [245, 274, 'gravel']],
  obstacles: [[234, 1.2, 0.42], [181, -1.2, 0.4]],
  movers: [
    { path: [[41, 16.4], [41, 27.2]], period: 620, parts: [{ back: 0, radius: 0.66 }] },
    ...BURNERS.map(([x, y, k]) => ({ path: [[x, y], [x, y + 0.01]] as Vec2[], period: 600, phase: k * 300, parts: [{ back: 0, radius: 0.76 }], z: TOP, press: { up: -0.3, down: 0.4 }, soft: 'carpet' as const })),
    ...[-0.7, 0.7].map((a) => ({ path: [[TOASTER.x, TOASTER.y + a], [TOASTER.x, TOASTER.y + a + 0.01]] as Vec2[], period: 260, parts: [{ back: 0, radius: 0.1 }], z: TOP - 0.3, press: { up: 0.6, down: 0.7 }, soft: 'floor' as const }))
  ],
  pads: [[18, 'turbo', 'rocket', 'oil'], [back(56), 'spikes', 'turbo', 'rocket'], [148, 'tape', 'spring', 'turbo'], [220, 'fan', 'oil', 'bumper']],
  ways: [
    {
      // Along the rolling pin.
      instead: [8, 10],
      corners: [[72.6, 35.4, 0], [71, 38.4, 0], [65, 41.6, 0], [59.6, 47.6, 0]],
      widths: [[[70.4, 38], 1.8], [[68.4, 39.3], 0.95], [[61.4, 44], 0.95], [[59.4, 45.3], 1.8]],
      open: [[[67.8, 40.1], [63.4, 43.5], 0]],
      bridges: [WORKTOP(SHORT)]
    },
    {
      // Through the mouse's home.
      instead: [26, 28],
      corners: [[18.4, 20, 0], [15, 16.4, 0], [15, 10.4, 0], [15.8, 5.4, 0]],
      widths: [[[17.4, 18.8], 2.2], [[15.4, 16.6], 1.6], [[15, 10.4], 1.6], [[15.6, 8], 2.2]],
      floors: [[[17.6, 19], [15.6, 7], 'sand']]
    }
  ]
});
const off = fromRoad(PLAN);

const CARTON = cereal(BOX.x, BOX.y, BOX.long, BOX.wide, BOX.high);
const BUFFET = dresser(DRESSER, HOLE, 2.2, 1.5, 10);
const DINNER = table(TABLE, 7);

/** The fitted kitchen: cupboards, worktops, the hob with its oven and hood, toaster, sink, shelves. */
const FITTED: readonly Prop[] = [
  ...cupboards([69.4, 27.2, W, 44.7], TOP, 'x'), ...cupboards([BASIN[0], 44.7, W, D], TOP, 'y'), ...cupboards([29.6, 44.7, BASIN[1], D], TOP, 'y'), ...cupboards([BASIN[1], 44.7, BASIN[0], D], SINK - 0.1, 'y', false), ...drawers(72.6, 14, 27.2, TOP, 3), box(77.2, 20.6, 0, 5.4, 13.2, TOP - 0.3, WHITE), box(77.2, 20.6, TOP - 0.3, 5.6, 13.4, 0.26, OAK),
  box(72.6, 34.1, TOP - 0.02, 4.8, 6, 0.04, { colour: 0x24272c, look: 'gloss' }), ...BURNERS.map(([x, y]): Prop => ({ shape: 'cylinder', x, y, z: TOP - 0.01, w: 1.5, d: 1.5, h: 0.038, colour: 0x4a4f57, look: 'metal' })), box(69.24, 34.1, 0.5, 0.1, 5, 2, { colour: 0x24272c, look: 'glass' }), box(69.1, 34.1, 2.6, 0.14, 4, 0.16, STEEL),
  box(78, 34.1, TOP + 5.4, 4, 6, 0.8, STEEL), box(79, 34.1, TOP + 6.2, 2, 2.4, 5, STEEL), ...toaster(TOASTER.x, TOASTER.y, TOP, TOASTER.long, TOASTER.lane),
  // The sink: its back part, tap, water, plug; the rack beside it with plates.
  box(39.2, 51.65, SINK - 0.1, 8.4, 4.6, TOP - SINK + 0.06, OAK), box(39.2, 44.85, SINK - 0.1, 8.4, 0.3, TOP - SINK + 0.3, STEEL), box(39.2, 47.6, SINK + 0.006, 7, 3.1, 0.02, { colour: 0x7fc4dc, look: 'water' }), { shape: 'cylinder', x: 39.2, y: 47.6, z: SINK + 0.006, w: 0.9, d: 0.9, h: 0.024, colour: 0x565c63, look: 'metal' },
  { shape: 'cylinder', x: 39.2, y: 51, z: TOP, w: 0.5, d: 0.5, h: 3.4, ...STEEL }, { shape: 'cylinder', axis: 'y', x: 39.2, y: 50.2, z: TOP + 3.2, w: 0.4, d: 1.8, h: 0.4, ...STEEL }, { shape: 'cylinder', x: 39.2, y: 49.4, z: SINK + 0.1, w: 0.16, d: 0.16, h: 3.9, colour: 0xd3ebf4, look: 'glass' },
  ...row(6, () => ({ shape: 'cylinder', axis: 'x', x: 30.8, y: 51.4, z: TOP, w: 0.16, d: 2.3, h: 2.3, ...WHITE }), 0.66, 0), { shape: 'bottle', x: 43.2, y: 51.2, z: TOP, w: 1, d: 0.8, h: 2.1, colour: 0x5aa469 }, box(35.6, 51.4, TOP, 1.5, 1, 0.5, { colour: 0xf2c230, look: 'fabric' }),
  // The rolling pin's handles.
  beam([PIN[0][0] + 1.4, PIN[0][1] - 0.95, TOP - 0.5], [PIN[0][0] - 0.2, PIN[0][1] + 0.14, TOP - 0.5], 0.4, 0.4, { colour: 0xa8744a, look: 'wood' }), beam([PIN[1][0] + 0.2, PIN[1][1] - 0.14, TOP - 0.5], [PIN[1][0] - 1.4, PIN[1][1] + 0.95, TOP - 0.5], 0.4, 0.4, { colour: 0xa8744a, look: 'wood' })
];
/** The cupboards as what they are for a car on the floor: walls. */
const BODIES: readonly Prop[] = [...cupboards([69.4, 27.2, W, 44.7], TOP, 'x', false).slice(0, 1), ...cupboards([BASIN[0], 44.7, W, D], TOP, 'y', false).slice(0, 1), ...cupboards([29.6, 44.7, BASIN[1], D], TOP, 'y', false).slice(0, 1), ...cupboards([BASIN[1], 44.7, BASIN[0], D], SINK - 0.1, 'y', false).slice(0, 1)];
/** What stands on the worktop beside the road, and above it. */
const COOKING: readonly Prop[] = [
  ...pan(77.2, 30.6, TOP, 2.6, 0x3a4048, 1.4), ...pan(77.6, 40, TOP, 3, 0xc8382e, 2.4), box(77.4, 23, TOP, 3, 2, 2.4, { colour: 0x3f7fc0, look: 'gloss' }), ...jar(77, 18.6, TOP, 0xe8b43a), ...jar(77.4, 16.6, TOP, 0xf4f1ea, 1.8),
  box(67, 51.6, TOP, 5, 3, 0.24, { colour: 0xe0b878, look: 'wood' }, 0.06), ...([[65.6, 51.4, 0xd9402e], [66.9, 52, 0xd9402e], [68.4, 51.2, 0x7fb03a]] as const).map(([x, y, colour]): Prop => ({ shape: 'sphere', x, y, z: TOP + 0.24, w: 1.2, d: 1.2, h: 1.1, colour, look: 'plain' })), box(72.6, 52.2, TOP, 2, 1.6, 2, OAK), ...[0, 1, 2].map((i) => box(72 + i * 0.6, 52.2, TOP + 2, 0.24, 0.4, 0.9, { colour: 0x2b2e33, look: 'gloss' })),
  ...[54.8, 56.4].map((x, i): Prop => ({ shape: 'bottle', x, y: 51.8, z: TOP, w: 1, d: 1, h: 3 - i * 0.6, colour: i ? 0xc9a227 : 0x3f6f3a })), { shape: 'cylinder', x: 47.4, y: 51.6, z: TOP, w: 2.8, d: 2.8, h: 1.3, colour: 0x7fb7d9, look: 'gloss' }, { shape: 'pot', x: 60.6, y: 52, z: TOP, w: 1.6, d: 1.6, h: 2.4, colour: 0xb5603c }, { shape: 'pot', x: 33, y: 53, z: 9, w: 1.5, d: 1.5, h: 2, colour: 0xb5603c },
  box(61, 52.8, 9, 14, 2, 0.24, OAK), ...row(6, (i) => jar(55.6, 52.8, 9.24, [0xe8b43a, 0xd9402e, 0x7fb03a, 0xf4f1ea, 0x8a5a34, 0x3f7fc0][i] as number, 1.3 + (i % 3) * 0.3)[0] as Prop, 2.1, 0), ...row(5, (i) => ({ shape: 'cylinder', axis: 'y', x: 56, y: 53.6, z: 6, w: 1.6 - i * 0.14, d: 0.3, h: 1.6 - i * 0.14, colour: 0x3a4048, look: 'metal' }), 2.3, 0)
];
/** On the floor: fridge, dresser, chairs, the cat, sacks and what has been dropped. */
const FLOOR: readonly Prop[] = [
  box(3.6, 27, 0, 6.8, 7.6, 12.6, { colour: 0xe3eef0, look: 'gloss' }), box(7.06, 27, 5, 0.1, 7.4, 0.16, { colour: 0x8d979c }), ...[2.6, 7].map((z) => box(7.2, 24.4, z, 0.24, 0.24, 1.8, STEEL)), ...([[25.6, 8, 0xd9402e], [28.4, 9.4, 0xf2c230], [27, 7, 0x3f7fc0], [29.4, 7.2, 0x5aa469]] as const).map(([y, z, colour]) => box(7.05, y, z, 0.1, 0.6, 0.6, { colour, look: 'gloss' })), box(7.05, 27.6, 10, 0.06, 1.8, 1.4, { colour: 0xf7e9b8 }),
  ...chair(41, 11.3, Math.PI / 2), ...chair(27.6, 27.4, 0.1), ...chair(44.6, 31.2, -Math.PI / 2), ...cat(65, 20.4, -2.5), ...mouse(21.6, 13.4, 0.6), ...mouse(8.9, 23.2, -0.4),
  { shape: 'sack', x: 24.6, y: 41, w: 4, d: 3, h: 3.6, colour: 0xe9dfc8 }, { shape: 'sack', x: 28.4, y: 41.6, w: 3, d: 2.4, h: 2.8, colour: 0xc9a878 }, { shape: 'cylinder', x: 64, y: 31.6, w: 4, d: 4, h: 5.6, ...STEEL }, { shape: 'cylinder', x: 64, y: 31.6, z: 5.6, w: 4.2, d: 4.2, h: 0.4, colour: 0x2b2e33, look: 'gloss' },
  { shape: 'cylinder', x: 66, y: 13.4, w: 2.4, d: 2.4, h: 0.6, colour: 0xe58f65, look: 'gloss' }, { shape: 'cylinder', x: 66, y: 13.4, z: 0.5, w: 2, d: 2, h: 0.14, colour: 0x7a5636 }, { shape: 'cylinder', x: 62.6, y: 12.8, w: 2.2, d: 2.2, h: 0.6, colour: 0x7fb7d9, look: 'gloss' },
  ...[[60.6, 38.6, 0xd9402e], [48, 40.6, 0xd9902e], [33, 40.8, 0x7fb03a], [20, 28.4, 0xd9402e], [24, 13.6, 0xe8b43a]].map(([x, y, colour]): Prop => ({ shape: 'sphere', x: x as number, y: y as number, w: 1.7, d: 1.7, h: 1.6, colour: colour as number, look: 'plain' })),
  // The dishwasher stands open.
  box(52, 42.6, 0.5, 4.6, 4, 0.2, STEEL), ...row(5, () => ({ shape: 'cylinder', axis: 'x', x: 50.4, y: 43, z: 0.7, w: 0.14, d: 2, h: 2, ...WHITE }), 0.8, 0), beam([21.4, 0.6, 0], [21, 0.5, 9], 0.3, 0.3, { colour: 0xc9a062, look: 'wood' }), box(21.4, 0.9, 0, 2.6, 0.9, 1, { colour: 0xd9b45a, look: 'straw' }),
  ...strew(off, { at: [40, 26], rx: 36, ry: 22, n: 40, seed: 29, clear: 0.9, apart: 5, make: (r, i) => (i % 3 ? { shape: 'sphere', w: 0.5 + r * 0.3, d: 0.5, h: 0.4, colour: i % 2 ? 0x7fb03a : 0xe0b45a, look: 'plain' } : { shape: 'cylinder', w: 0.9, d: 0.9, h: 0.16, colour: 0xc8402f, look: 'metal' }) }).filter((p) => p.x > 2 && p.x < 69 && p.y > 2 && p.y < 44 && !(p.x > 29 && p.x < 53 && p.y > 7 && p.y < 34) && !(p.x < 21 && p.y > 8 && p.y < 32) && !(p.x > 60 && p.y > 15 && p.y < 35) && !(p.x > 48 && p.y > 39))
];
const ROOM: readonly Prop[] = [
  { shape: 'window', x: 39, y: D - 0.1, z: 7, w: 10, d: 0.16, h: 6, colour: 0xeef8fd, look: 'wood' }, { shape: 'window', x: 0.1, y: 40, z: 6, w: 0.16, d: 9, h: 6, colour: 0xeef8fd, look: 'wood' }, box(61, D - 0.06, TOP, 34, 0.1, 5, { colour: 0x9fc4c0, look: 'tiles' }), box(W - 0.06, 35, TOP, 0.1, 16, 5, { colour: 0x9fc4c0, look: 'tiles' }),
  box(58, 0.1, 0, 7, 0.16, 12.6, { colour: 0xf4f1ea, look: 'wood' }), { shape: 'sphere', x: 55.2, y: 0.5, z: 6, w: 0.5, d: 0.5, h: 0.5, ...STEEL }, { shape: 'cylinder', axis: 'x', x: 0.2, y: 13, z: 9, w: 0.2, d: 4, h: 4, colour: 0xf4efdf }, box(0.36, 13, 11, 0.06, 0.2, 1.5, { colour: 0x24262b }), box(0.36, 13.5, 11, 0.06, 1, 0.2, { colour: 0x24262b })
];
const PROPS: readonly Prop[] = [...COOKING, ...FLOOR, ...ROOM, ...CARTON.walls, ...BUFFET.walls, ...DINNER.legs];

const RULER = { rail: 0xf2c230, railLook: 'wood', railHeight: 0.18 } as const;

export const KITCHEN: Environment = {
  ...KITCHEN_FOURTH,
  id: 'kitchen',
  area: { w: W, d: D, h: 15 },
  colours: { ...KITCHEN_FOURTH.colours, ground: 0xe3dccb, wall: 0xcfe0d4, road: 0x9db39a, surfaces: { water: 0x7fc4dc, carpet: 0xd9705a, dust: 0xb5bda4, sand: 0xf7f3e8, gravel: 0xd9c08a, grass: 0x4f7f9f } },
  // Flour and sugar, rice and beans, crumbs, a rug.
  unnamed: ['sand', 'gravel', 'dust', 'grass'],
  looks: { ...KITCHEN_FOURTH.looks, surfaces: { dust: 'tiles', carpet: 'fabric', sand: 'sand', gravel: 'gravel', grass: 'carpet' } },
  tracks: [{ ...PLAN, slides: true, ...solidOf([...PROPS, ...BODIES], off, 7, true) }],
  makeshift: {
    border: [],
    worn: true,
    covers: [CARTON.cover, BUFFET.cover, DINNER.cover],
    post: { shape: 'cylinder', w: 0.16, d: 0.16, h: 3, ...OAK },
    pennants: [0xd9402e, 0xf1efe8, 0x3f8f5a],
    mark: 0x5f7a5c,
    movers: [SWEEPER, FLAME, FLAME, FLAME, FLAME, TOAST, TOAST],
    decks: [
      { from: UP, to: LEVEL, look: 'boards', colour: 0xc99a62, under: 'none', ledge: 0.05, thick: 0.1, panel: 20, rail: 0xb58350, railLook: 'wood', railHeight: 0.2 },
      { from: LEVEL, to: up(31), look: 'wood', colour: 0xd3a86e, under: 'none', ledge: 0.02, thick: 0.03, panel: 400, ...RULER },
      { from: up(31), to: up(37.2), look: 'gloss', colour: 0x24272c, under: 'none', ledge: 0.02, thick: 0.03, panel: 400, rail: 0xc4cace, railLook: 'metal', railHeight: 0.18 },
      { from: up(37.2), to: back(TOASTER.x + 2.2), look: 'wood', colour: 0xd3a86e, under: 'none', ledge: 0.02, thick: 0.03, panel: 400, ...RULER },
      { from: back(TOASTER.x + 2.2), to: back(TOASTER.x - 2.2), look: 'metal', colour: 0xd3d8db, under: 'none', ledge: 0.02, thick: 0.3, panel: 400, bare: true },
      { from: back(TOASTER.x - 2.2), to: back(BASIN[0]), look: 'wood', colour: 0xd3a86e, under: 'none', ledge: 0.02, thick: 0.03, panel: 400, ...RULER },
      { from: back(BASIN[0]), to: back(BASIN[1]), look: 'metal', colour: 0xc4cace, under: 'none', ledge: 0.1, thick: 0.05, panel: 400, rail: 0xe3e7e9, railLook: 'metal', railHeight: 0.4 },
      { from: back(BASIN[1]), to: END, look: 'wood', colour: 0xd3a86e, under: 'none', ledge: 0.02, thick: 0.03, panel: 400, ...RULER },
      { from: END, to: EDGE, look: 'fabric', colour: 0x6f9fc4, under: 'posts', post: 0xb9bfc4, postLook: 'metal', ledge: 0.1, thick: 0.1, panel: 14, rail: 0xe8e4da, railLook: 'fabric', railHeight: 0.16 }
    ],
    obstacles: [[{ shape: 'sphere', x: 0, y: 0, w: 0.86, d: 0.86, h: 0.8, colour: 0xd9902e, look: 'plain' }], [{ shape: 'cylinder', x: 0, y: 0, w: 0.8, d: 0.8, h: 1.1, colour: 0xc8382e, look: 'metal' }]],
    ways: [{ border: [], decks: [{ from: [72.5, 34.4], to: PIN[0], look: 'wood', colour: 0xd3a86e, under: 'none', ledge: 0.02, thick: 0.03, panel: 400, ...RULER }, { from: PIN[1], to: [54, 47.5], look: 'wood', colour: 0xd3a86e, under: 'none', ledge: 0.02, thick: 0.03, panel: 400, ...RULER }, { from: PIN[0], to: PIN[1], look: 'wood', colour: 0xe0b878, under: 'none', ledge: 0.02, thick: 0.8, panel: 400, bare: true }] }, { border: [], decks: [] }]
  },
  props: [...PROPS, ...FITTED]
};
