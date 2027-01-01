import { layTrack } from '../plan';
import type { Vec2 } from '../track';
import { along, beam, fence, placed, row, vehicle } from './things';
import type { BorderItem, Environment, MoverLook, Prop } from './types';

/**
 * Multi-storey car park: over a car trailer at the kerb, in at the bottom between moving cars, up the winding ramp onto the roof,
 * past an accident whose cars burn, and with a leap over the light well down to the floor between, past a car that pulls out, a
 * dustbin that rolls about and two shutters. Three risks: under a lorry, off the roof a bay earlier, and through a gap in the
 * railing onto cartons (see docs/design/rc-racer.md §39).
 */
const ONE = 1.5;
const ROOF = 3;
const GREY = 0xb3b7ba;
const POST = 0x8f9599;
const YELLOW = 0xf2c230;
const DARK = 0x2b2e33;

const KERB: readonly BorderItem[] = [
  { shape: 'box', w: 0.9, d: 0.18, h: 0.14, colours: [YELLOW, DARK], look: 'concrete', often: 7 },
  { shape: 'jersey', w: 1.3, d: 0.3, h: 0.36, colours: [0xd6d2c6, 0xd2553f], often: 2 },
  { shape: 'pylon', w: 0.3, d: 0.3, h: 0.42, colours: [0xe8622a], often: 1 }
];

/** Two cars go round and round: up the right-hand side, straight on where the course turns off, and out behind the building. */
const ROUND: readonly Vec2[] = along([[34.95, -8, 1.4], [34.95, 17.7, 2.4], [15.3, 17.7, 2], [15.3, 26, 2], [44, 26, 2], [44, -8, 2]]);
const CAR = [{ back: 0, radius: 0.62 }, { back: 0.95, radius: 0.62 }, { back: 1.9, radius: 0.62 }];
const drives = (colour: number): MoverLook => ({ parts: [vehicle(colour, false), [], []] });

/** A car standing about, its middle at (x, y). */
const parked = (x: number, y: number, z: number, rot: number, colour: number, van = false): Prop[] => placed(vehicle(colour, van).map((p) => ({ ...p, x: p.x + 0.95 })), [x, y, z], rot);
/** A concrete floor with a darker edge, the underside at `z`. */
const slab = (x0: number, y0: number, x1: number, y1: number, z: number): Prop => ({ shape: 'box', x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: z - 0.12, w: x1 - x0, d: y1 - y0, h: 0.11, colour: GREY, look: 'concrete' });
const pillar = (x: number, y: number, z: number, h: number): Prop[] => [
  { shape: 'box', x, y, z, w: 0.3, d: 0.3, h: h + (z ? 0 : 0.1), colour: POST, look: 'concrete' },
  { shape: 'box', x, y, z: z + 0.1, w: 0.32, d: 0.32, h: 0.34, colour: YELLOW }
];
/** White lines of parking bays: `n` strokes across, `step` apart. */
const bays = (x: number, y: number, z: number, n: number, step: number, long: number): Prop[] => row(n, () => ({ shape: 'box', x, y, z, w: 0.06, d: long, h: 0.005, colour: 0xf4f3ee }), step, 0);
const bin = (x: number, y: number, z: number, colour: number, rot = 0): Prop => ({ shape: 'bin', x, y, z, w: 0.5, d: 0.5, h: 0.8, colour, rot });
const railing = (x: number, y: number, z: number, long: number, way: 'x' | 'y'): Prop[] => [
  { shape: 'box', x: way === 'x' ? x + long / 2 : x, y: way === 'x' ? y : y + long / 2, z: z + 0.42, w: way === 'x' ? long : 0.06, d: way === 'x' ? 0.06 : long, h: 0.06, colour: 0x3f7fa8, look: 'metal' },
  ...row(Math.max(2, Math.round(long / 1.2) + 1), () => ({ shape: 'box', x, y, z, w: 0.06, d: 0.06, h: 0.42, colour: 0x3f7fa8, look: 'metal' }), way === 'x' ? long / Math.max(1, Math.round(long / 1.2)) : 0, way === 'x' ? 0 : long / Math.max(1, Math.round(long / 1.2)))
];
/** The two cars of the accident on the roof: middle and direction. */
const WRECKS = [[17.6, 17, 0.42], [20.5, 16.95, 2.75]] as const;
const wreck = (k: 0 | 1, colour: number, more: readonly Prop[]): Prop[] => [...parked(0, 0, 0, WRECKS[k][2], colour), ...more];

const SHUTTER: MoverLook = {
  still: true,
  parts: [[...row(3, (i): Prop => ({ shape: 'box', x: 0, y: 0, z: 0.02, w: 0.09, d: 1.3, h: 0.2, colour: i % 2 ? YELLOW : DARK, look: 'metal' }), 0, 0).map((p, i): Prop => ({ ...p, z: 0.14 + i * 0.21 })), { shape: 'box', x: 0, y: 0, z: 0, w: 0.12, d: 1.3, h: 0.13, colour: YELLOW }]]
};

export const CAR_PARK: Environment = {
  id: 'car-park',
  area: { w: 37, d: 23.4, h: 0 },
  colours: { sky: 0xb9cfe0, ground: 0x767b80, wall: 0xffffff, barrier: POST, road: 0x5c6066, surfaces: { dust: 0x3a3b3e } },
  looks: { ground: 'asphalt', road: 'asphalt', barrier: 'concrete', stripe: YELLOW },
  backdrop: 'houses',
  props: [
    // The core of the winding ramp.
    { shape: 'cylinder', x: 7.4, y: 14.8, w: 3.2, d: 3.2, h: ROOF + 1.5, colour: 0xc4c8ca, look: 'concrete' },
    { shape: 'cylinder', x: 7.4, y: 14.8, z: ROOF + 1.5, w: 3.5, d: 3.5, h: 0.2, colour: 0x3f7fa8, look: 'gloss' },
    { shape: 'cylinder', axis: 'y', x: 7.4, y: 13.14, z: ROOF + 0.35, w: 1, d: 0.08, h: 1, colour: 0x2f6fb8, look: 'gloss' },
    // Pillars of the bottom floor and of the floor between.
    ...[[12.2, 9.6], [17.4, 9.6], [28.6, 9.6], [32, 9.4], [12.2, 13.4], [17.4, 13.6], [21.7, 13.6], [28.6, 13.6]].flatMap(([x, y]) => pillar(x as number, y as number, 0, ONE - 0.12)),
    ...[[12.2, 5.4], [18, 5.4], [24.4, 5.4], [30, 5.4]].flatMap(([x, y]) => pillar(x as number, y as number, 0, ONE - 0.1)),
    ...[[12.2, 12.2], [21.6, 12.2], [25.4, 12.2], [28.6, 12.2]].flatMap(([x, y]) => pillar(x as number, y as number, ONE, ROOF - ONE - 0.12)),
    ...[[12.6, 21.6], [18, 21.6], [23.4, 21.6], [28.6, 21.6], [33, 21.6], [18, 15.6], [31.6, 14.9], [27, 15.1]].flatMap(([x, y]) => pillar(x as number, y as number, 0, ROOF - 0.12)),
    // Bottom floor: bays with cars, a row of dustbins, a heap of tyres.
    ...parked(15.6, 14.7, 0, 0, 0x3f8f6a),
    ...parked(20.1, 14.8, 0, Math.PI, 0xe6e8ea, true),
    ...parked(29.4, 14, 0, 0, 0x6a5fa8),
    ...parked(27, 8.3, 0, Math.PI, 0xe08a2e),
    ...parked(21.4, 7.6, 0, 0.1, 0x4a4f57),
    ...row(4, (i) => bin(13, 7.6, 0, [0x3f6f4a, 0x3f6f4a, 0x2f5f9a, 0xd9b21e][i] as number, 0.1 - (i % 2) * 0.25), 0.66, 0),
    ...row(3, (i) => ({ shape: 'cylinder', x: 32.6, y: 7.6, z: i * 0.2, w: 0.64, d: 0.64, h: 0.2, colour: 0x24262b, look: 'rubber' }), 0, 0).map((p, i): Prop => ({ ...p, z: i * 0.2, x: 31.9 + (i % 2) * 0.05 })),
    // The wheels of the lorry the short way leads under.
    ...[26.6, 27.4, 30.2].flatMap((x) => [10.7, 12.1].map((y): Prop => ({ shape: 'wheel', x, y, w: 0.56, d: 0.22, h: 0.56, colour: 0x24262b }))),
    // Floor between: parked cars, a pay machine, a trolley of cartons.
    ...bays(13.2, 10.6, ONE, 5, 1.9, 3),
    ...parked(14.2, 10.7, ONE, -Math.PI / 2, 0xc8382e),
    ...[bin(12.75, 8.95, ONE, 0xd9b21e, -0.2), bin(12.7, 9.6, ONE, 0x2f5f9a, 0.5)],
    { shape: 'sack', x: 13.2, y: 9.3, z: ONE, w: 0.44, d: 0.34, h: 0.3, colour: 0x3b3f45 },
    { shape: 'box', x: 12.7, y: 10.3, z: ONE, w: 0.5, d: 0.4, h: 1, colour: 0x2f6fb8, look: 'gloss' },
    { shape: 'box', x: 12.7, y: 10.08, z: ONE + 0.6, w: 0.34, d: 0.03, h: 0.24, colour: 0xbfe0f0, look: 'glow' },
    ...railing(12.2, 12.4, ONE, 9.4, 'x'),
    ...railing(25.2, 12.4, ONE, 3.4, 'x'),
    // The roof: bays, cars, lamps, a hut with the lift, railings.
    ...bays(12.4, 14.7, ROOF, 3, 3.6, 1.7),
    ...parked(14.2, 14.7, ROOF, 0, 0xe6e8ea),
    ...parked(17.8, 14.7, ROOF, Math.PI, 0x3f8f6a),
    ...railing(11.4, 21.9, ROOF, 21.6, 'x'),
    ...railing(33, 13.9, ROOF, 8, 'y'),
    ...railing(12, 13.7, ROOF, 9.4, 'x'),
    ...[[13, 21.3], [26, 21.3], [32.6, 21.3]].flatMap(([x, y]): Prop[] => [
      { shape: 'cylinder', x: x as number, y: y as number, z: ROOF, w: 0.1, d: 0.1, h: 2.4, colour: 0x3b4046, look: 'metal' },
      { shape: 'box', x: x as number, y: (y as number) - 0.35, z: ROOF + 2.35, w: 0.24, d: 0.9, h: 0.1, colour: 0xfff3d0, look: 'glow' }
    ]),
    // The car trailer at the kerb: wheels, drawbar; the deck is the road itself.
    ...[23.6, 24.4].flatMap((x) => [1.72, 3.88].map((y): Prop => ({ shape: 'wheel', x, y, w: 0.6, d: 0.2, h: 0.6, colour: 0x24262b }))),
    ...[1.74, 3.86].map((y): Prop => ({ shape: 'box', x: 24.9, y, z: 0.44, w: 3.8, d: 0.08, h: 0.16, colour: 0xc8382e, look: 'gloss' })),
    // Beside the gap in the railing: cartons.
    ...([[13.3, 5.3, 0, 0.1], [14.1, 5.35, 0, 0.5], [13.6, 5.3, 0.5, -0.2]] as const).map(([x, y, z, rot]): Prop => ({ shape: 'carton', x, y, z, w: 0.7, d: 0.6, h: 0.5, colour: 0xc49a62, rot })),
    // The street in front: pavement, lamps, trees, a fence behind the building.
    { shape: 'box', x: 18.5, y: 0.05, z: -0.002, w: 37, d: 1, h: 0.05, colour: 0xc9b79a, look: 'paving' },
    ...row(5, () => ({ shape: 'tree', x: 4, y: -0.6, w: 1.7, d: 1.7, h: 3, colour: 0x5f9a44 }), 7.4, 0),
    ...fence(1, 23.2, 11.5, 'x'),
    { shape: 'box', x: 1.1, y: 9.4, z: 0, w: 0.3, d: 3, h: 1.6, colour: 0xb5533c, look: 'brick' },
    ...row(3, (i) => bin(1.7, 8.6, 0, i % 2 ? 0x2f5f9a : 0x3f6f4a, 1.6), 0, 0.7)
  ],
  tracks: [
    layTrack({
      id: 'car-park-5',
      width: 3,
      gates: 44,
      pace: 0.95,
      base: 'floor',
      layered: true,
      // The floor is no plate: it sinks into a basement and rises again, with drains and broken asphalt.
      land: { w: 37, d: 23.4, roll: [{ size: 7, high: 0.07, seed: 3 }] },
      start: [14.6, 2.8],
      corners: [
        [34.2, 2.8, 2.7],
        [34.2, 17, 2.6],
        [24, 17, 2.6],
        [24, 11.4, 2.6],
        [4, 11.4, 3.4],
        [4, 18.2, 3.4],
        [10.8, 18.2, 3.4],
        [10.8, 11.4, 3.4],
        [4, 11.4, 3.4],
        [4, 18.2, 3.4],
        [30.4, 18.2, 2.8],
        [30.4, 7.2, 2.6],
        [3.4, 7.2, 2.1],
        [3.4, 2.8, 2.1]
      ],
      widths: [[[14.6, 2.8], 3.4], [[18.6, 2.8], 3.2], [[21, 2.8], 1.9], [[27, 2.8], 1.9], [[30, 2.8], 3.2], [[34.2, 9], 3], [[29, 17], 3], [[24, 14.2], 2.8], [[20, 11.4], 3], [[12, 11.4], 2.4], [[12.4, 18.2], 2.4], [[16, 18.2], 4.2], [[25, 18.2], 4.2], [[30.4, 14], 2.6], [[30.4, 9.6], 3], [[22, 7.2], 3], [[8, 7.2], 2.6], [[8.8, 2.8], 4.2]],
      heights: [[[19.8, 2.8], 0], [[23, 2.8], 0.62], [[26.8, 2.8], 0.62], [[26.8, 2.8], 0], [[33, 16.6], 0], [[28.6, 17], -0.72], [[24, 12.6], -0.72], [[17.4, 11.4], 0], [[12.5, 11.4], 0], [[12.5, 18.2], ROOF], [[17, 18.2], ROOF], [[20.6, 18.2], ROOF + 0.3], [[24.5, 18.2], ROOF - 0.05], [[28, 18.2], ROOF + 0.15], [[30.4, 15.4], ROOF - 0.05], [[30.4, 13], ROOF + 0.22], [[30.4, 13], ONE], [[28, 7.2], ONE], [[23, 7.2], ONE + 0.35], [[18, 7.2], ONE - 0.1], [[16.4, 7.2], ONE], [[13.6, 7.2], 1.36], [[5.2, 7.2], 0]],
      bridges: [[[19.8, 2.8], [26.8, 2.8], 'heights'], [[12.4, 11.4], [5.2, 7.2], 'heights']],
      // Speed bumps, a drain, potholes where lorries turn; waves in the roof where the rain stands.
      humps: [[[11, 2.8], 0.9, 0.1], [[17.6, 2.8], 0.9, 0.1], [[34.2, 6.4], 0.9, 0.11]],
      ripples: [[[34.2, 11], [34, 14], 0.05, 0.6]],
      dents: [[[32, 3], 0.6, 0.5, -0.1], [[34.2, 8.4], -0.6, 0.5, -0.11], [[34.2, 9.6], 0.5, 0.55, -0.12], [[21, 11.4], -0.5, 0.5, -0.1], [[23.4, 18.2], 0.9, 0.6, -0.09], [[26, 7.2], -0.5, 0.5, -0.09], [[4.6, 3.2], 0.3, 0.5, -0.1], [[7.4, 2.8], -0.7, 0.55, -0.11]],
      pits: [[[30.4, 13], [30.4, 11]]],
      // Soot and foam round the accident.
      floors: [[[16, 18.2], [21, 18.2], 'dust']],
      obstacles: [[[15.7, 18.2], -1.3, 0.42], ...WRECKS.flatMap(([x, y, rot]) => [-1, 0, 1].map((k): readonly [Vec2, number, number] => [[x + Math.cos(rot) * k, 18.2], y + Math.sin(rot) * k - 18.2, 0.68]))],
      movers: [
        ...[0, 1].map((i) => ({ path: ROUND, loop: true, period: 2700, phase: 300 + i * 1350, parts: CAR })),
        // All of it stands where one can see it coming (`sight.slow.test.ts`): a car pulls out of its bay and back in, well behind the
        // place where one comes down from the roof; a dustbin rolls to and fro at the far end of the roof; two shutters before the ramp take turns.
        { path: [[16.05, 11.6], [16.05, 8.7]], period: 520, parts: CAR, z: ONE },
        { path: [[27.4, 19.4], [27.4, 18.3]], period: 340, parts: [{ back: 0, radius: 0.27 }], z: ROOF },
        ...[10.74, 12.06].map((y, i): { path: Vec2[]; period: number; phase: number; parts: { back: number; radius: number }[]; press: { up: number; down: number } } => ({ path: [[13.5, y], [13.5, y + 0.01]], period: 360, phase: i * 180, parts: [{ back: 0, radius: 0.6 }], press: { up: 0.56, down: 0.34 } }))
      ],
      pads: [[[17.2, 2.8], 'turbo', 'rocket', 'oil'], [[14.8, 11.4], 'spikes', 'turbo', 'rocket'], [[14.4, 18.2], 'tape', 'spring', 'turbo'], [[23, 7.2], 'fan', 'oil', 'bumper']],
      ways: [
        // Straight on under a lorry instead of round the bays.
        { instead: [1, 3], corners: [[34.2, 11.4, 1.8]], widths: [[[31.6, 11.4], 1.6], [[30, 11.4], 0.86], [[26.5, 11.4], 0.86], [[25, 11.4], 2]], heights: [[[32, 11.4], 0], [[28, 11.4], -0.3], [[24.8, 11.4], -0.64], [[22.6, 11.4], -0.56]] },
        // Off the roof a bay earlier: a longer leap.
        { instead: [10, 11], corners: [[23.4, 18.2, 1.8], [23.4, 7.2, 1.8]], widths: [[[23.4, 15.4], 1.8], [[23.4, 9.6], 2]], heights: [[[22.2, 18.2], ROOF + 0.14], [[22.8, 17.8], ROOF + 0.045], [[23.4, 16.4], ROOF - 0.07], [[23.4, 13.8], ROOF], [[23.4, 13.8], ONE], [[23.3, 8.4], ONE + 0.22], [[22.7, 7.6], ONE + 0.25], [[21.6, 7.2], ONE + 0.205]], pits: [[[23.4, 13.8], [23.4, 11.2]]] },
        // Through a gap in the railing down onto cartons.
        { instead: [12, 13], corners: [[10.4, 7.2, 2.1], [10.4, 2.8, 2.1]], widths: [[[10.4, 6], 2], [[10.4, 4.7], 3.2]], heights: [[[12.4, 7.2], 1.166], [[10.4, 5.7], 0.84], [[10.4, 5.7], 0.3], [[10.4, 4.6], 0]], bridges: [[[12.4, 11.4], [10.4, 5.7], 'heights']] }
      ]
    })
  ],
  makeshift: {
    border: KERB,
    line: 0xf4f3ee,
    post: { shape: 'cylinder', w: 0.09, d: 0.09, h: 1.9, colour: 0xb9bfc4, look: 'metal' },
    pennants: [0x2f7fd1, 0xf4f1ea, YELLOW],
    mark: 0xf4f3ee,
    bare: [{ from: [32.6, 2.8], to: [34.2, 4.6], side: -1 }, { from: [15.8, 11.4], to: [13.2, 11.4], side: -1 }],
    decks: [
      { from: [19.8, 2.8], to: [26.8, 2.8], look: 'metal', colour: 0x9aa3aa, under: 'none', ledge: 0.04, thick: 0.1, panel: 6, rail: 0xc8382e, railHeight: 0.12 },
      // The winding ramp in two halves (metres from the start), the upper one over the lower one.
      { from: 57.4, to: 78.6, look: 'concrete', colour: GREY, under: 'posts', post: POST, postLook: 'concrete', ledge: 0.12, thick: 0.12, panel: 20, rail: YELLOW, railHeight: 0.22 },
      { from: 78.6, to: 99.6, look: 'concrete', colour: GREY, under: 'none', ledge: 0.12, thick: 0.12, panel: 20, rail: YELLOW, railHeight: 0.22, glass: true },
      { from: 99.6, to: [30.4, 13], look: 'concrete', colour: 0xaab0b3, under: 'none', ledge: 0.3, thick: 0.12, panel: 24, glass: true },
      { from: [30.4, 11.1], to: [13.6, 7.2], look: 'concrete', colour: 0xa3a9ac, under: 'none', ledge: 0.3, thick: 0.12, panel: 24, glass: true },
      { from: [13.6, 7.2], to: [5.2, 7.2], look: 'concrete', colour: GREY, under: 'posts', post: POST, postLook: 'concrete', ledge: 0.12, thick: 0.12, panel: 20, rail: YELLOW, railHeight: 0.22 }
    ],
    ways: [
      { border: [], bare: [] },
      { border: [], decks: [{ from: [22, 18.2], to: [23.4, 13.8], look: 'concrete', colour: 0xaab0b3, under: 'none', ledge: 0.06, thick: 0.12, panel: 24, rail: 0xd2553f, railHeight: 0.2, glass: true }, { from: [23.4, 11.1], to: [22, 7.2], look: 'concrete', colour: 0xa3a9ac, under: 'none', ledge: 0.06, thick: 0.12, panel: 24, rail: 0xd2553f, railHeight: 0.2, glass: true }] },
      { border: [], decks: [{ from: [12.6, 7.2], to: [10.4, 5.9], look: 'boards', colour: 0xb58f5c, under: 'prop' }, { from: [10.4, 5.9], to: [10.4, 5.7], look: 'boards', colour: 0xb58f5c, under: 'none', ledge: 0.02, thick: 0.05, panel: 5, bare: true }] }
    ],
    movers: [drives(0x3f8fc0), drives(0xf2c230), drives(0x7a4a9a), { still: true, parts: [[bin(0, 0, 0, 0x3f6f4a)]] }, SHUTTER, SHUTTER],
    obstacles: [
      [
        ...([[-0.2, 0.18], [0.16, 0.26], [0.24, -0.2]] as const).map(([x, y]): Prop => ({ shape: 'pylon', x, y, w: 0.3, d: 0.3, h: 0.46, colour: 0xe8622a })),
        { shape: 'box', x: -0.3, y: -0.06, z: 0.02, w: 0.05, d: 0.5, h: 0.05, colour: 0xd23c3c },
        { shape: 'box', x: -0.3, y: -0.06, z: 0.07, w: 0.04, d: 0.4, h: 0.32, colour: 0xf4f1ea, look: 'gloss' },
        { shape: 'box', x: -0.33, y: -0.06, z: 0.2, w: 0.02, d: 0.32, h: 0.07, colour: 0xd23c3c, look: 'glow' }
      ],
      // The accident: a bonnet up, a wheel on the ground, a fire extinguisher.
      [],
      wreck(0, 0xb8322a, [beam([0.8, 0.5, 0.74], [1.2, 0.7, 1.2], 1, 0.05, { colour: 0x8a2a24, look: 'gloss' }), { shape: 'cylinder', x: 1.5, y: -0.5, w: 0.56, d: 0.56, h: 0.18, colour: 0x24262b, look: 'rubber' }]),
      [],
      [],
      wreck(1, 0x2f5f9a, [{ shape: 'cylinder', x: -0.2, y: -0.9, w: 0.2, d: 0.2, h: 0.5, colour: 0xd23c3c, look: 'gloss' }]),
      [],
    ],
    fires: [
      { x: 18.6, y: 17.4, z: ROOF + 0.74, size: 0.8 },
      { x: 17.1, y: 16.8, z: ROOF + 1.1, size: 0.6 },
      { x: 19.6, y: 17.3, z: ROOF + 0.74, size: 0.68 },
      { x: 13.99, y: 7.62, z: 0.78, size: 0.34 }
    ],
    covers: [
      { rect: [12, 8.4, 21.8, 12.6], clearance: ONE - 0.14, props: [slab(12, 8.9, 21.8, 12.6, ONE)] },
      { rect: [25, 8.4, 28.9, 12.6], clearance: ONE - 0.14, props: [slab(25, 8.9, 28.8, 12.6, ONE)] },
      { rect: [11.4, 13.6, 22.3, 22], clearance: ROOF - 0.14, props: [slab(11.4, 13.6, 22.3, 16.2, ROOF), slab(11.4, 20, 33.2, 22, ROOF)] },
      { rect: [24.5, 13.6, 33.2, 22], clearance: ROOF - 0.14, props: [slab(24.5, 13.8, 29, 16.4, ROOF), slab(31.8, 13.8, 33.2, 20.2, ROOF)] },
      // The lorry over the short way: its bed, its cab beside it, wheels left and right.
      {
        rect: [25.8, 10.2, 31, 12.6],
        clearance: 0.5,
        props: [
          { shape: 'box', x: 28.4, y: 11.4, z: 0.5, w: 4.8, d: 1.7, h: 0.14, colour: DARK, look: 'metal' },
          { shape: 'box', x: 28.1, y: 11.4, z: 0.64, w: 4, d: 1.7, h: 0.66, colour: 0x3f9a6a, look: 'gloss' },
          { shape: 'box', x: 30.5, y: 11.4, z: 0.5, w: 0.7, d: 1.6, h: 0.78, colour: 0xe6e8ea, look: 'gloss' }
        ]
      }
    ]
  }
};
