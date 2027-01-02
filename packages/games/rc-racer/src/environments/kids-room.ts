import { layTrack } from '../plan';
import type { Vec2 } from '../track';
import { KIDS_ROOM_THIRD } from './old/third/kids-room';
import { bed, bookStair, box, brick, bricks, cardboardGate, dollhouse, playTunnel, railway, TRAIN_LOOK } from './room-things';
import { along, legs, vehicle, placed } from './things';
import type { Environment, Prop } from './types';
import { person } from './village';
import { fromRoad, solidOf, strew } from './wild';

/**
 * A kids' room as wide as a toy car sees it (owner, 2027-01-01). Over the play mat, where the wooden railway crosses, right through the
 * doll's house, up and down over blankets and cushions, up a heap of books onto the bed, whose mattress throws every car up, off its foot
 * onto a pillow and home through a tunnel of cloth. Two risks: under the bed instead of over it, and through the cardboard castle over the
 * long-haired rug instead of through the doll's house (see docs/design/rc-racer.md §45).
 */
const [W, D] = [72, 50];
/** Height one lies at. */
const BED_TOP = 3;
const BED = [15.4, 36, 42, 48.6] as const;
const HOUSE = { x: 66.6, y: 23.6, long: 9.6, wide: 7, lane: 2.7 } as const;
const TUNNEL = { x: 6.1, y: 22.2, long: 9, d: 2.9 } as const;
const GATE: Vec2 = [57.95, 15.4];
/** Metres at which the books begin and the mattress ends. */
const [UP, EDGE] = [90.5, 130.3];
const mark = (m: number): number => (m - UP) / (EDGE - UP);
const RAILS: readonly Vec2[] = along([[20, 3, 2.4], [38, 3, 2.4], [38, 24, 2.4], [20, 24, 2.4]]);
const TRAIN = [{ back: 0, radius: 0.5 }, { back: 1.3, radius: 0.48 }, { back: 2.5, radius: 0.48 }, { back: 3.7, radius: 0.48 }];

const PLAN = layTrack({
  id: 'kids-room-5',
  free: true,
  width: 3.2,
  gates: 44,
  pace: 0.98,
  base: 'floor',
  off: 'carpet',
  layered: true,
  verge: 5,
  land: {
    w: W,
    d: D,
    hills: [
      // A blanket somebody has dropped, cushions, the pillow at the foot of the bed.
      { at: [61, 34.6], rx: 7, ry: 4.6, high: 0.9 },
      { at: [55, 32], rx: 4, ry: 6, high: 1 },
      { at: [49, 36], rx: 4.4, ry: 5, high: 0.9 },
      { at: [56, 41], rx: 7, ry: 5, high: 1.5 },
      { at: [9.6, 41.6], rx: 5.4, ry: 5, high: 1.1, top: 0.3 },
      { at: [30, 32], rx: 5, ry: 2.6, high: 0.5 },
      { at: [10, 31], rx: 5, ry: 3.4, high: 0.5 },
      { at: [50, 22], rx: 6, ry: 5, high: 0.4 }
    ],
    patches: [
      { at: [56, 36], rx: 13, ry: 10, surface: 'carpet' },
      { at: [56.6, 20], rx: 5.4, ry: 8, surface: 'sand' },
      { at: [29, 13.5], rx: 23, ry: 12.5, surface: 'grass', square: true }
    ]
  },
  start: [13, 7],
  corners: [[11, 7, 0], [20, 6.2, 0], [27, 10, 0], [34, 6.2, 0], [41, 10, 0], [49, 5.4, 0], [56.4, 8.6, 0], [63.6, 7.6, 0], [67, 14, 0], [66.6, 20, 0], [66.6, 26.4, 0], [66.4, 31.4, 0], [61.6, 36, 0], [56, 33.4, 0], [52, 35, 0], [47.6, 42.2, 0], [40, 42.4, 0], [32, 41, 0], [24, 42, 0], [16, 41.6, 0], [8.6, 41.4, 0], [5.4, 34.6, 0], [6, 27, 0], [6.2, 21, 0], [6, 14.6, 0], [5.6, 8.6, 0]],
  widths: [[0, 4], [40, 3.6], [54, 3], [60.5, 2.1], [73, 2.1], [78, 3.2], [92, 2.8], [129, 2.8], [134, 3.6], [142, 3], [148, 1.7], [160, 1.7], [165.5, 3]],
  // The blanket is rolled up along both sides of the way over the bed.
  open: [[EDGE, UP, 0]],
  // Crayons under the mat, a blanket in folds, the bars of a xylophone.
  humps: [[14, 1.2, 0.1], [17, 1.2, 0.1], [50, 1.4, 0.12]],
  leaps: [[33, 3, 0.5, 2.5]],
  ripples: [[41, 47, 0.04, 0.75]],
  dents: [[140, 0.5, 0.6, 0.16]],
  bridges: [[UP, EDGE, [[mark(99.5), BED_TOP], [mark(128.6), BED_TOP], [0.99, BED_TOP + 0.12]]]],
  kicks: [[104, 1.8], [112, 2], [120, 1.8]],
  // Play gravel for the lorries, rugs with long hair (grass, sand), the blanket.
  floors: [[18, 33, 'gravel'], [39, 54, 'gravel'], [64, 75, 'grass'], [79, UP, 'grass'], [UP, EDGE, 'carpet'], [131, 141, 'sand'], [155, 169, 'gravel']],
  obstacles: [[30, -1.15, 0.42], [171, 1, 0.4]],
  movers: [0, 1].map((i) => ({ path: RAILS, loop: true, period: 2500, phase: i * 1250, parts: TRAIN, z: 0.02 })),
  pads: [[9, 'turbo', 'rocket', 'oil'], [56, 'spikes', 'turbo', 'rocket'], [84, 'tape', 'spring', 'turbo'], [165, 'fan', 'oil', 'bumper']],
  ways: [
    {
      // Through the gate of the cardboard castle and over the long-haired rug.
      instead: [7, 11],
      corners: [[58.4, 9.6, 0], [58, 17, 0], [56.6, 24, 0], [59, 29.6, 0]],
      widths: [[[58.3, 13], 1.8], [[58.5, 18], 1.8]],
      floors: [[[58, 10.6], [58.4, 16], 'gravel'], [[58.2, 16], [60.4, 32], 'sand']]
    },
    {
      // Under the bed: dark, and full of what has been forgotten there.
      instead: [15, 20],
      corners: [[45.4, 36.6, 0], [40.6, 39, 0], [32, 39.6, 0], [22, 39.4, 0], [14, 39.2, 0], [7.6, 38.6, 0]],
      widths: [[[42, 39.2], 2], [[30, 39.6], 1.7], [[15, 39.3], 2]],
      obstacles: [[[35, 39.6], 0.5, 0.34], [[26, 39.5], -0.5, 0.34]],
      floors: [[[51, 35.2], [41.4, 38.8], 'carpet'], [[41, 39.4], [38, 39.5], 'dust'], [[38, 39.5], [12, 39.1], 'sand']]
    }
  ]
});
const off = fromRoad(PLAN);

const DOLLS = dollhouse(HOUSE.x, HOUSE.y, 0, HOUSE.long, HOUSE.wide, HOUSE.lane);
const SLEEP = bed(BED, BED_TOP);
const CLOTH = playTunnel(TUNNEL.x, TUNNEL.y, 0, TUNNEL.long, TUNNEL.d);
const COLOURS = [0xd23c3c, 0xe8b020, 0x2f7fd1, 0x2f9e5a] as const;

/** The town of bricks within the railway: houses, trees on studs, people, parked cars. */
const TOWN: readonly Prop[] = [
  ...railway(RAILS),
  ...[[24.6, 12.6, 4], [29.6, 14.2, 3], [34, 12, 5], [25.4, 19.4, 3], [31.6, 20, 4]].flatMap(([x, y, n], i) => bricks(x as number, y as number, Array.from({ length: n as number }, (_, k) => COLOURS[(k + i) % 4] as number), 4, 3)),
  ...[[27.4, 16.8], [32.6, 16.4], [35.2, 17.2], [23.2, 15.8]].flatMap(([x, y]): Prop[] => [...brick(x as number, y as number, 0, 2, 2, 0x8a5a34, 0.3), { shape: 'cone', x: x as number, y: y as number, z: 0.3, w: 1.5, d: 1.5, h: 2, colour: 0x2f9e5a, look: 'gloss' }]),
  person(27.6, 12.8, 0, -1.2, 1, 0xd23c3c), person(33, 14.4, 0, 2, 1, 0x2f7fd1), person(28.6, 19.2, 0, 0.4, 1, 0xe8b020), ...placed(vehicle(0xe8b020, false), [30.4, 17.4, 0], 0.2), ...placed(vehicle(0x2f9e5a, true), [26, 15.2, 0], 1.2)
];
/** What children leave about: a big teddy, a ball, crayons, marbles, a castle, a chest, a spinning top, dominoes. */
const TOYS: readonly Prop[] = [
  { shape: 'teddy', x: 45.4, y: 13, w: 3.4, d: 3.4, h: 4.6, colour: 0xa8713f, rot: -2.1 }, { shape: 'sphere', x: 48.6, y: 17.6, w: 3, d: 3, h: 3, colour: 0xe06040, look: 'gloss' },
  ...cardboardGate(GATE[0], GATE[1], 0, 2.5, Math.PI / 2), ...[[54.6, 17.6, 2.6, 2.2, 2.4], [62.4, 14.2, 1.6, 2, 1.8], [54.2, 13.4, 1.8, 1.8, 1.5]].map(([x, y, w, d, h], i) => box(x as number, y as number, 0, w as number, d as number, h as number, { colour: i % 2 ? 0xb58a58 : 0xc39a68 }, 0.1 * i)),
  ...[[48, 27.4, 0.3, 0xd23c3c], [45.8, 25.8, 1.1, 0x2f7fd1], [14, 12.4, 0.5, 0xe8b020], [12.8, 14.6, 1.4, 0x2f9e5a]].map(([x, y, rot, colour]): Prop => ({ shape: 'pencil', axis: 'x', x: x as number, y: y as number, w: 4.4, d: 0.5, h: 0.5, colour: colour as number, rot: rot as number })),
  ...Array.from({ length: 9 }, (_, i) => box(44 + i * 0.62, 21 + Math.sin(i * 0.5) * 0.6, 0, 0.18, 0.7, 1.4, { colour: 0xf4f1ea, look: 'gloss' }, Math.cos(i * 0.5) * 0.4)),
  ...[[15.4, 17.8, 0x5aa0d8], [16.4, 19, 0xd23c3c], [14.4, 19.4, 0x2f9e5a], [47.2, 24.6, 0x8a5fa8]].map(([x, y, colour]): Prop => ({ shape: 'sphere', x: x as number, y: y as number, w: 0.8, d: 0.8, h: 0.8, colour: colour as number, look: 'glass' })),
  // A chest with toys that look out of it, a shelf, a wardrobe; a desk one sees from below, its chair.
  box(47.6, 47.2, 0, 5, 3, 2.2, { colour: 0xe8b020, look: 'wood' }), { shape: 'teddy', x: 46.6, y: 46.8, z: 1.9, w: 1.7, d: 1.7, h: 2.2, colour: 0xd9c3a0, rot: -1.6 }, { shape: 'sphere', x: 48.8, y: 46.8, z: 1.7, w: 1.6, d: 1.6, h: 1.6, colour: 0x2f7fd1, look: 'gloss' },
  ...legs([58.4, 43.6, 70.6, 49], 6, 0.6, { colour: 0xd9b27a, look: 'wood' }), box(64.5, 46.3, 6, 13, 6, 0.4, { colour: 0xe3c79a, look: 'wood' }), { shape: 'books', x: 61.4, y: 47.4, z: 6.4, w: 4, d: 1.6, h: 2, colour: 0xffffff },
  ...legs([61.6, 39.8, 64.8, 43], 3.4, 0.34, { colour: 0xd23c3c, look: 'wood' }), box(63.2, 41.4, 3.4, 3.6, 3.6, 0.3, { colour: 0xd23c3c, look: 'wood' }), box(63.2, 43.1, 3.7, 3.6, 0.3, 3, { colour: 0xd23c3c, look: 'wood' }),
  box(4.4, 47.4, 0, 7.6, 4.4, 11, { colour: 0xe9dcc2, look: 'wood' }), ...[-0.3, 0.3].map((s): Prop => ({ shape: 'sphere', x: 4.4 + s * 1.4, y: 45.1, z: 5.2, w: 0.4, d: 0.4, h: 0.4, colour: 0xd8b24a, look: 'gloss' })),
  // Cushions on the blanket; on the xylophone its bars.
  ...[[59.4, 38.6, 3, 2.6, 0.5, 0xe85a7a], [53.6, 42.4, 3, 2.8, 1, 0xf2c230], [54.2, 27.6, 2.6, 2.4, 0.2, 0x2f8f9a]].map(([x, y, w, d, rot, colour]) => box(x as number, y as number, 0, w as number, d as number, 0.7, { colour: colour as number, look: 'fabric' }, rot as number)),
  ...strew(off, { at: [36, 24], rx: 34, ry: 23, n: 60, seed: 71, clear: 0.9, apart: 4, make: (r, i) => ({ shape: 'box', w: 0.6 + r * 0.6, d: 0.6, h: 0.5, colour: COLOURS[i % 4] as number, look: 'gloss', rot: r * 3 }) }).filter((p) => p.x > 2 && p.x < W - 2 && p.y > 2 && p.y < 34 && !(p.x > 18 && p.x < 40 && p.y < 27) && !(p.x > 62 && p.y > 17 && p.y < 30))
];
/** The walls: windows, a door, pictures, the skirting of the room. */
const ROOM: readonly Prop[] = [
  ...[[20, D - 0.1, 9, 0.16], [56, D - 0.1, 9, 0.16]].map(([x, y, w, d]): Prop => ({ shape: 'window', x: x as number, y: y as number, z: 6.4, w: w as number, d: d as number, h: 5.4, colour: 0xdff0fb, look: 'wood' })),
  { shape: 'window', x: W - 0.1, y: 24, z: 6, w: 0.16, d: 10, h: 5.6, colour: 0xdff0fb, look: 'wood' }, box(0.1, 15, 0, 0.16, 6.4, 11, { colour: 0xb98d5e, look: 'wood' }), { shape: 'sphere', x: 0.5, y: 12.6, z: 5.2, w: 0.5, d: 0.5, h: 0.5, colour: 0xd8b24a, look: 'gloss' },
  ...[[36, 0x7fb7d9], [41.6, 0xe9c46a], [47.2, 0xd98a8a]].map(([x, colour]) => box(x as number, D - 0.08, 7.4, 3.8, 0.1, 3, { colour: colour as number }))
];
const PROPS: readonly Prop[] = [...TOWN, ...TOYS, ...ROOM, ...DOLLS.walls, ...SLEEP.props, ...CLOTH.walls];
/** The heap of books one drives up: it bears the road, so it is none of the things a car runs into. */
const STAIR = bookStair([51.5, 36.9], [44.4, 42.1], BED_TOP - 0.1, 2.5);

export const KIDS_ROOM: Environment = {
  ...KIDS_ROOM_THIRD,
  id: 'kids-room',
  area: { w: W, d: D, h: 14 },
  colours: { ...KIDS_ROOM_THIRD.colours, road: 0x6f7682, surfaces: { carpet: 0x5b8fb5, floor: 0x6f7682, dust: 0x9a8f80, sand: 0xe6d3b4, grass: 0x86b27a, gravel: 0xf2d0a0 } },
  // Rugs with long hair, soft and uneven; gravel of wood to play with.
  unnamed: ['sand', 'grass', 'gravel'],
  looks: { ...KIDS_ROOM_THIRD.looks, road: 'carpet', surfaces: { gravel: 'gravel', floor: 'carpet', carpet: 'fabric', sand: 'carpet', grass: 'carpet' } },
  tracks: [{ ...PLAN, slides: true, ...solidOf(PROPS.filter((p) => p.shape !== 'person'), off, 7, true) }],
  makeshift: {
    border: [],
    worn: true,
    // Big buttons where the mattress throws a car up.
    high: [[39.4, 42], [31.5, 41.4], [23.5, 41.8]].flatMap(([x, y]): Prop[] => [{ shape: 'cylinder', x: x as number, y: y as number, z: BED_TOP + 0.004, w: 1.9, d: 1.9, h: 0.01, colour: 0xe85a7a, look: 'fabric' }, { shape: 'cylinder', x: x as number, y: y as number, z: BED_TOP + 0.01, w: 1.3, d: 1.3, h: 0.01, colour: 0xf4f1ea, look: 'fabric' }]),
    covers: [DOLLS.cover, SLEEP.cover, CLOTH.cover],
    post: { shape: 'pencil', w: 0.2, d: 0.2, h: 3, colour: 0xe8b020 },
    pennants: [0xd23c3c, 0xf4f1ea, 0x2f7fd1, 0xe8b020, 0x2f9e5a],
    mark: 0xf6f2e6,
    movers: [TRAIN_LOOK, TRAIN_LOOK],
    decks: [
      { from: UP, to: 99.5, look: 'plain', colour: 0xe8b020, under: 'none', ledge: 0.06, thick: 0.06, panel: 15, rail: 0x2f7fd1, railLook: 'plain', railHeight: 0.18 },
      { from: 99.5, to: EDGE, look: 'fabric', colour: 0xbfd6ea, under: 'none', ledge: 0.1, thick: 0.1, panel: 12, rail: 0x5f8fc4, railLook: 'fabric', railHeight: 0.3 }
    ],
    obstacles: [brick(0, 0, 0, 1, 1, 0x2f9e5a, 0.6), [{ shape: 'sphere', x: 0, y: 0, w: 0.76, d: 0.76, h: 0.76, colour: 0xe06040, look: 'gloss' }], ...[0xb0aca4, 0x9d988e].map((colour): Prop[] => [{ shape: 'sphere', x: 0, y: 0, w: 0.68, d: 0.68, h: 0.56, colour, look: 'straw' }])],
    ways: [{ border: [], decks: [] }, { border: [], decks: [] }]
  },
  props: [...PROPS, ...STAIR]
};
