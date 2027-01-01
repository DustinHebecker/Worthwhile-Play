import { layTrack } from '../plan';
import type { Vec2 } from '../track';
import { BUILDING_SITE_THIRD } from './old/third/building-site';
import { bricks, crane, digger, DUMPER, iron, offices, ROLLER, scaffold, SHELL, shell, tunnel, worker } from './site-things';
import { beam, placed, row } from './things';
import type { Environment, Prop } from './types';
import { ladder } from './village';
import { fromRoad, lining, puddles, solidOf, strew } from './wild';

/**
 * A building site as large as they are. Owner, 2027-01-01: "Ich möchte, dass die Karten weitläufiger sein, sich natürlicher anfühlen und nur
 * ein Teil der Karte <40% durch die Strecke genutzt wird." Past the offices and over heaps of gravel, up an earth ramp onto the first floor
 * of a shell of concrete, out over the scaffold and off its end into the excavation; there through a sewer pipe, up the far side, through an
 * open container and between the crawlers of the digger, and home under the scaffold. Two risks: a steel girder straight across the pit, and
 * over the heap of spoil instead of round it (see docs/design/rc-racer.md §45).
 */
const W = 92;
const D = 66;
/** Height of the first floor, of the floor of the pit, of the yard by the offices and of the one the digger stands on. */
const [FLOOR, PIT, YARD, NORTH] = [2.7, -2.6, 0.1, 0.2];
/** Metres at which the earth ramp begins and the scaffold ends. */
const [UP, EDGE] = [84, 127];
const mark = (m: number): number => (m - UP) / (EDGE - UP);
const PIPE = { x: 28, y: 38, long: 10, d: 2.5, sunk: 0.6 } as const;
const BOX = { x: 31.5, y: 59, long: 6.6, wide: 2.1 } as const;
const DIGGER: Vec2 = [47.4, 59];
const BUCKET: Vec2 = [39, 50.4];
const CRANE: Vec2 = [57, 17];
const LOAD: Vec2 = [50, 8.2];
const JIB = 11;

const PLAN = layTrack({
  id: 'building-site-5',
  free: true,
  width: 3.4,
  gates: 56,
  pace: 1.02,
  base: 'earth',
  off: 'sand',
  layered: true,
  verge: 6,
  land: {
    w: W,
    d: D,
    roll: [{ size: 14, high: 0.55, seed: 12 }, { size: 5, high: 0.16, seed: 27 }],
    hills: [
      // The spoil from the pit, heaps of gravel, a rise behind the offices.
      { at: [71, 18], rx: 9, ry: 8, high: 3.1 },
      { at: [46, 2], rx: 11, ry: 5, high: 1.3 },
      { at: [84, 54], rx: 12, ry: 9, high: 2.4 },
      { at: [12, 32], rx: 7, ry: 6, high: 1.2 }
    ],
    patches: [
      { at: [28, 38], rx: 13, ry: 10, surface: 'mud' },
      { at: [71, 18], rx: 9, ry: 8, surface: 'earth' },
      { at: [45, 3.5], rx: 12, ry: 5, surface: 'gravel' }
    ],
    flats: [
      { rect: [20, 33, 36, 43], z: PIT, soft: 8 },
      { rect: [55, 30, 77, 42], z: YARD, soft: 4 },
      { rect: [23, 55.5, 55, 62], z: NORTH, soft: 4 },
      { rect: [8, 2, 28, 13], z: YARD, soft: 4 }
    ]
  },
  start: [16, 8],
  corners: [[14, 8, 0], [30, 7.4, 0], [45, 9, 0], [59, 7, 0], [74, 6.6, 0], [85, 12, 0], [87, 24, 0], [81, 34.6, 0], [72, 36, 0], [64, 36, 0], [56, 36, 0], [48, 36.4, 0], [40, 38, 0], [33, 38, 0], [28, 38, 0], [22, 38, 0], [13, 41, 0], [7.5, 49, 0], [13, 58.6, 0], [26, 59, 0], [36, 59, 0], [47, 59, 0], [58, 58.6, 0], [60, 49, 0], [53, 42, 0], [51.6, 34, 0], [47, 25, 0], [35, 20, 0], [21, 22, 0], [8, 20, 0], [5, 12, 0]],
  widths: [[0, 4.2], [18, 3.6], [44, 3.6], [62, 3.2], [79, 2.8], [96, 2.6], [115, 2.6], [124, 3], [130, 3.8], [136, 2.6], [139.5, 1.5], [149, 1.5], [153, 3], [168, 3.2], [188, 3.2], [193, 1.8], [200, 1.8], [203, 2.8], [207, 2.3], [216, 2.3], [221, 3.2], [240, 2.8], [248, 2.8], [262, 3.6], [290, 3.6]],
  open: [[EDGE, UP, 0]],
  // Gravel one goes up and down on, earth the lorries have rutted, a plate of steel over a trench.
  humps: [[17, 6, 0.3], [23.5, 6, 0.36], [30, 6, 0.3], [167, 5, 0.3], [174, 5, 0.34], [180.5, 4, 0.24], [229, 4, 0.24], [268, 6, 0.3], [275, 6, 0.34], [282, 5, 0.26]],
  leaps: [[43, 3, 0.5, 4], [254.5, 3, 0.55, 4]],
  ripples: [[52, 60, 0.045, 0.7], [218, 224, 0.045, 0.75], [292, 299, 0.045, 0.75]],
  dents: [[66, 0.7, 0.7, -0.14], [69, -0.6, 0.75, -0.14], [72, 0.5, 0.7, -0.13], [153, 0.6, 0.7, -0.13], [155.5, -0.5, 0.7, -0.13], [162, 0.6, 0.65, -0.13], [234, -0.6, 0.7, -0.14], [237, 0.5, 0.7, -0.13], [262, 0.8, 0.7, -0.13], [287, -0.8, 0.7, -0.14]],
  bridges: [[UP, EDGE, [[mark(95.3), FLOOR], [mark(115), FLOOR], [mark(125.4), 1.8], [0.99, 2.02]]]],
  floors: [[14, 46, 'gravel'], [UP + 18, EDGE, 'floor'], [134, 139, 'mud'], [139, 149.6, 'floor'], [149.6, 157, 'mud'], [193, 200, 'floor'], [264, 290, 'sand']],
  movers: [
    // A load of bricks on the crane; a dumper that crosses on its way from the heap.
    { path: [[LOAD[0], 4.4], [LOAD[0], 12]], period: 360, parts: [{ back: 0, radius: 0.42 }], z: 0.1, swing: 0.5 },
    { path: [[20.6, 30], [20.6, 14.5]], period: 1500, parts: [{ back: 0, radius: 0.62 }, { back: 1, radius: 0.66 }, { back: 2, radius: 0.66 }] },
    { path: [[31, 27.2], [43, 29.4]], period: 1700, parts: [{ back: 0, radius: 0.7 }, { back: 1.3, radius: 0.6 }] }
  ],
  pads: [[10, 'turbo', 'rocket', 'oil'], [75.5, 'spikes', 'turbo', 'rocket'], [184, 'tape', 'spring', 'turbo'], [259, 'fan', 'oil', 'bumper']],
  ways: [
    {
      // Where the scaffold ends a girder goes on, straight across the pit.
      instead: [11, 16],
      corners: [[49, 38, 0], [40, 40.2, 0], [31, 41.8, 0], [22, 42.8, 0], [13.5, 44, 0]],
      widths: [[125, 0.95], [155, 0.95], [162, 2.4]],
      bridges: [[UP, 161, [95.3, 115, 122.3, 158.5].map((m, i): readonly [number, number] => [(m - UP) / (161 - UP), [FLOOR, FLOOR, 2.08, 0][i] as number])]],
      open: [[116, UP, 0]],
      floors: [[UP + 18, 161, 'floor']]
    },
    {
      // Straight over the spoil.
      instead: [4, 5],
      corners: [[71, 11, 0], [80, 18, 0]],
      widths: [[50, 2.6], [58, 1.8], [66, 1.8], [74, 2.6]],
      leaps: [[63.5, 3, 0.4, 3]]
    }
  ]
});
const off = fromRoad(PLAN);

const TUNNEL = tunnel(BOX.x, BOX.y, 0, BOX.long, BOX.wide, 0x3f7fa8);
const MACHINE = digger(DIGGER, BUCKET, 0);
const ABOVE = digger(DIGGER, BUCKET, NORTH).cover;
const PIPES: Prop = { shape: 'pipe', x: PIPE.x, y: PIPE.y, z: -PIPE.sunk, w: PIPE.long, d: PIPE.d, h: PIPE.d, colour: 0x9fa3a0, look: 'concrete' };
/** The hoarding round the site, here and there a picture on it. */
const HOARDING: readonly Prop[] = [
  ...row(23, (i): Prop => ({ shape: 'box', x: 2, y: 0.3, w: 3.9, d: 0.1, h: 1.9, colour: [0xe9e4d6, 0x3f7fa8, 0xe9e4d6, 0xf0b429][i % 4] as number, look: 'wood' }), 4, 0),
  ...row(23, (i): Prop => ({ shape: 'box', x: 2, y: D - 0.3, w: 3.9, d: 0.1, h: 1.9, colour: [0xe9e4d6, 0xf0b429, 0xe9e4d6, 0x3f7fa8][i % 4] as number, look: 'wood' }), 4, 0),
  ...row(16, (i): Prop => ({ shape: 'box', x: 0.3, y: 2.6, w: 0.1, d: 3.9, h: 1.9, colour: i % 3 ? 0xe9e4d6 : 0x3f7fa8, look: 'wood' }), 0, 4),
  ...row(16, (i): Prop => ({ shape: 'box', x: W - 0.3, y: 2.6, w: 0.1, d: 3.9, h: 1.9, colour: i % 3 ? 0xe9e4d6 : 0xf0b429, look: 'wood' }), 0, 4)
];
/** In and round the pit: iron for the foundation, a pump, ladders, sheet piles, pipes that wait. */
const IN_PIT: readonly Prop[] = [
  ...iron(28, 43.2, 0, 8, 2.6), worker(25, 41.8, 0, 1.2), worker(30.4, 41.9, 0, 2.2, 0xe8d23a), worker(21.8, 34, 0, 0.4),
  ...row(3, (): Prop => ({ shape: 'cylinder', axis: 'x', x: 28.5, y: 32.2, w: 4, d: 1.1, h: 1.1, colour: 0xa9ada9, look: 'concrete' }), 0, 1.14),
  ...row(2, (): Prop => ({ shape: 'cylinder', axis: 'x', x: 28.5, y: 32.77, z: 0.95, w: 4, d: 1.1, h: 1.1, colour: 0xb4b8b3, look: 'concrete' }), 0, 1.14),
  { shape: 'box', x: 34.6, y: 42.4, w: 0.9, d: 0.6, h: 0.6, colour: 0xc8382e, look: 'gloss' }, beam([34.2, 42.4, 0.2], [31.8, 46.5, 2.2], 0.12, 0.12, { colour: 0x2f5fa8 }),
  ...ladder([33, 46.8, 0], [33.4, 49.4, 2.4]),
  { shape: 'cylinder', x: 20.4, y: 42.8, z: 0.02, w: 4.4, d: 4.4, h: 0.006, colour: 0x8a9a92, look: 'water' }
];
/** The yard: offices, a lavatory, heaps, pallets, cones along the road, signs. */
const AROUND: readonly Prop[] = [
  ...offices(12, 2.9),
  { shape: 'box', x: 29, y: 3, w: 1.4, d: 1.4, h: 2.5, colour: 0x2f7fb8, look: 'gloss' }, { shape: 'box', x: 29, y: 3, z: 2.5, w: 1.5, d: 1.5, h: 0.2, colour: 0xf4f1ea, look: 'gloss' }, { shape: 'box', x: 29, y: 3.72, z: 0.15, w: 1, d: 0.04, h: 2.1, colour: 0x5aa0d8, look: 'gloss' },
  ...[[41, 3.4, 4, 3, 1.5, 0x9d9a94], [47, 2.9, 4.6, 3.2, 1.8, 0xa9a59c], [35.8, 12.6, 3.4, 2.4, 1.2, 0xc0a068]].map(([x, y, w, d, h, colour], i): Prop => ({ shape: 'heap', x: x as number, y: y as number, w: w as number, d: d as number, h: h as number, colour: colour as number, look: i < 2 ? 'gravel' : 'sand' })),
  ...bricks(22, 13.4, 0, 3, 0.2), ...bricks(23.8, 13.9, 0, 2, 0.1), ...bricks(60, 45.6, 0, 3), ...bricks(61.8, 46, 0, 2, 0.5),
  ...row(4, (i): Prop => ({ shape: 'box', x: 66, y: 46.5, z: i * 0.16, w: 3.6, d: 1.4, h: 0.13, colour: 0xb58f5c, look: 'wood', rot: i % 2 ? 0.05 : 0 }), 0, 0),
  ...row(5, (i): Prop => ({ shape: 'cylinder', axis: 'x', x: 40, y: 16.4, w: 5, d: 0.3, h: 0.3, colour: i % 2 ? 0x9a5a34 : 0x8a4e2c, look: 'metal' }), 0, 0.34),
  ...lining(PLAN, off, { from: 48, to: 62, side: 1, gap: 0.5, every: 2, make: () => ({ shape: 'pylon', w: 0.46, d: 0.46, h: 0.74, colour: 0xe8622a }) }),
  ...lining(PLAN, off, { from: 222, to: 232, side: 1, gap: 0.5, every: 2, make: () => ({ shape: 'pylon', w: 0.46, d: 0.46, h: 0.74, colour: 0xe8622a }) }),
  ...lining(PLAN, off, { from: 262, to: 288, side: 1, gap: 0.6, every: 3.2, make: (i, turn) => ({ shape: 'jersey', w: 1.9, d: 0.4, h: 0.5, colour: i % 3 ? 0xd6d2c6 : 0xd2553f, rot: turn + Math.PI / 2 }) }),
  worker(36, 4.4, 0, 1.5), worker(52.6, 5, 0, 2.2, 0xe8d23a), worker(28, 11.4, 0, -1.8), worker(53.4, 55, 0, 2.2), worker(38, 56, 0, 1.3, 0xe8d23a), worker(18.4, 25.6, 0, -0.7),
  ...strew(off, { at: [46, 33], rx: 44, ry: 31, n: 90, seed: 23, clear: 0.9, apart: 3.5, make: (r, i) => (i % 3 ? { shape: 'rock', w: 0.5 + r * 0.6, d: 0.45 + r * 0.5, h: 0.3 + r * 0.4, colour: 0x9a8f7c } : { shape: 'heap', w: 1.4 + r * 1.6, d: 1.2 + r, h: 0.6 + r * 0.6, colour: 0xa98b5c, look: 'earth' }) })
    .filter((p) => p.x > 1.5 && p.y > 1.5 && p.x < W - 1.5 && p.y < D - 1.5 && !(p.x > 55 && p.x < 78 && p.y > 29 && p.y < 48) && !(p.x > 17 && p.x < 38 && p.y > 30 && p.y < 48) && !(p.x > 7 && p.x < 32 && p.y < 15) && !(p.x > 22 && p.x < 56 && p.y > 48) && Math.hypot(p.x - CRANE[0], p.y - CRANE[1]) > 3)
];

const PROPS: readonly Prop[] = [
  ...HOARDING, ...IN_PIT, ...AROUND, ...puddles(PLAN), PIPES,
  ...shell(FLOOR - YARD).props, ...scaffold(SHELL.x0 + 1, SHELL.x1 - 1, SHELL.y0 - 0.7, 5.8),
  ...TUNNEL.walls, ...MACHINE.props, ...MACHINE.arm, { shape: 'bucket', x: BUCKET[0], y: BUCKET[1], w: 2.2, d: 2.6, h: 1.5, colour: 0xf0b429, rot: 0.8 },
  ...crane(CRANE, LOAD, JIB)
];
const CARRIED = (p: Prop): boolean => p.shape !== 'worker' && !MACHINE.arm.includes(p) && p.shape !== 'bucket';

export const BUILDING_SITE: Environment = {
  ...BUILDING_SITE_THIRD,
  id: 'building-site',
  area: { w: W, d: D, h: 0 },
  colours: { ...BUILDING_SITE_THIRD.colours, ground: 0xcbb186, road: 0xa98b5c, surfaces: { ...BUILDING_SITE_THIRD.colours.surfaces, sand: 0xd8bd88, mud: 0x6e5236, gravel: 0xa9a59c, earth: 0xa08258, floor: 0xaeb0ab } },
  looks: { ...BUILDING_SITE_THIRD.looks, ground: 'sand', road: 'earth', surfaces: { ...BUILDING_SITE_THIRD.looks.surfaces, floor: 'concrete' } },
  scatter: [
    { kind: 'stone', count: 800, colour: 0xa89a82 },
    { kind: 'grass', count: 260, colour: 0x8d9a58 }
  ],
  tracks: [{ ...PLAN, slides: true, ...solidOf(PROPS.filter(CARRIED), off, 7, true) }],
  makeshift: {
    border: [],
    worn: true,
    covers: [shell(FLOOR).cover, tunnel(BOX.x, BOX.y, NORTH, BOX.long, BOX.wide, 0x3f7fa8).cover, ABOVE],
    post: { shape: 'box', w: 0.1, d: 0.1, h: 1.7, colour: 0xc79a63, look: 'wood' },
    pennants: [0xd23c3c, 0xf4f1ea],
    mark: 0xf26a2e,
    decks: [
      { from: UP, to: 97.5, look: 'earth', colour: 0xa98b5c, under: 'solid', ledge: 0.35, panel: 400, rail: 0xb58f5c, railLook: 'wood', railHeight: 0.24 },
      { from: 97.5, to: 115.6, look: 'concrete', colour: 0xb9b6ae, under: 'none', ledge: 0.02, thick: 0.05, panel: 24, rail: 0xe8622a, railLook: 'metal', railHeight: 0.22 },
      { from: 115.6, to: EDGE, look: 'boards', colour: 0xb58f5c, under: 'posts', post: 0xaeb4b9, postLook: 'metal', ledge: 0.1, thick: 0.1, panel: 5, rail: 0xe8622a, railLook: 'metal', railHeight: 0.24, glass: true }
    ],
    movers: [
      {
        still: true,
        hang: { from: [LOAD[0], LOAD[1], JIB], at: 1.3, size: 0.03, colour: 0x3b4046 },
        parts: [[...bricks(0, 0, 0, 2), ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => beam([(x as number) * 0.48, (y as number) * 0.33, 0.7], [0, 0, 1.3], 0.03, 0.03, { colour: 0x3b4046 }))]]
      },
      { parts: [placed(DUMPER, [0, 0, 0], 0), [], []] },
      { parts: [placed(ROLLER, [0, 0, 0], 0), []] }
    ],
    ways: [
      { border: [], decks: [{ from: 115.6, to: 122, look: 'boards', colour: 0xb58f5c, under: 'none', ledge: 0.1, thick: 0.1, panel: 5 }, { from: 122, to: 161, look: 'metal', colour: 0xb4442e, under: 'none', ledge: 0.02, thick: 0.3, panel: 400 }] },
      { border: [], decks: [] }
    ]
  },
  props: PROPS
};
