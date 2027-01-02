import { layTrack } from '../../../plan';
import { FACTORY_THIRD } from '../third/factory';
import { legs, row } from '../../things';
import type { BorderItem, Environment, Prop } from '../../types';

/**
 * Factory: everything runs. Two belts side by side, one with the cars and one against them; a turntable that swings every car round
 * while it crosses it; a street of presses that come down one after the other, always in the same time. Who dares goes straight through
 * the stamping mill, where one press fills the whole way (see docs/design/rc-racer.md §34).
 * The layout of R22, kept for races saved there; never offered for new races.
 */
const STEEL = 0x9aa4aa;
const YELLOW = 0xf0c030;
const DARK = 0x3b4248;
const TABLE = { x: 21.2, y: 10, r: 2.9 } as const;
const RAILS: readonly BorderItem[] = [
  { shape: 'box', w: 0.9, d: 0.16, h: 0.26, colours: [YELLOW], look: 'gloss', often: 1 },
  { shape: 'box', w: 0.9, d: 0.16, h: 0.26, colours: [DARK], look: 'gloss', often: 1 }
];
/** The ram of a press, its plate striped so that it can be told from the frame. */
const ram = (r: number): Prop[] => [
  { shape: 'cylinder', x: 0, y: 0, w: r * 2, d: r * 2, h: 0.34, colour: 0xc8402f, look: 'gloss' },
  { shape: 'cylinder', x: 0, y: 0, z: 0.06, w: r * 2.04, d: r * 2.04, h: 0.1, colour: 0xf4f1ea, look: 'gloss' },
  { shape: 'cylinder', x: 0, y: 0, z: 0.34, w: r * 0.7, d: r * 0.7, h: 2.2, colour: 0xd5dadd, look: 'metal' }
];
/** The frame it hangs in, across the road at x (or y). */
const frame = (x: number, y: number, long: number, along: 'x' | 'y'): Prop[] => {
  const [w, d] = along === 'x' ? [long, 0.9] : [0.9, long];
  return [
    { shape: 'box', x, y, z: 2.6, w, d, h: 0.8, colour: 0x3f7fa8, look: 'gloss' },
    { shape: 'box', x, y, z: 3.4, w: w * 0.5, d: d * 0.7, h: 0.4, colour: DARK, look: 'metal' }
  ];
};
const PRESSES = [15.4, 11.8, 8.2] as const;
const feet = { colour: 0x3f7fa8, look: 'gloss' } as const;
const belts = [
  { rect: [10, 17.36, 21, 19.24], v: [-1.3, 0] },
  { rect: [10, 14.96, 21, 16.84], v: [2.2, 0] }
] as const;

export const FACTORY_FOURTH: Environment = {
  ...FACTORY_THIRD,
  id: 'factory-fourth',
  area: { w: 30, d: 21, h: 6.4 },
  tracks: [
    { legacy: true, ...layTrack({
      id: 'factory-4',
      width: 3.4,
      gates: 26,
      pace: 0.98,
      base: 'floor',
      layered: true,
      start: [7.4, 17.1],
      corners: [
        [27, 17.1, 2.4],
        [27, 10.6, 2.3],
        [20.6, 10.6, 2.6],
        [20.6, 2.8, 2.2],
        [2.8, 2.8, 2],
        [2.8, 7.2, 1.7],
        [7.6, 7.2, 1.7],
        [7.6, 12.4, 1.7],
        [2.8, 12.4, 1.7],
        [2.8, 17.1, 2.35]
      ],
      widths: [[[7.4, 17.1], 4.8], [[22, 17.1], 4.8], [[27, 13.8], 3], [[22.2, 10.4], 4.7], [[20.8, 9], 4.7], [[20.6, 5.6], 3.4], [[17, 2.8], 3.8], [[6, 2.8], 3.8], [[2.8, 5], 2.8], [[7.6, 9.8], 2.6], [[2.8, 14.8], 3]],
      belts,
      whirls: [{ ...TABLE, spin: -2.6, pull: 0 }],
      movers: [
        // Three presses in a row, each a third of the time later; and the mill's.
        ...PRESSES.map((x, i) => ({ path: [[x, 3.7 - (i % 2) * 1.8]] as const, period: 156, phase: i * 52, parts: [{ back: 0, radius: 0.82 }], press: { up: 1.5, down: 0.34 } })),
        { path: [[2.8, 9.8]], period: 150, phase: 40, parts: [{ back: 0, radius: 0.6 }], press: { up: 1.5, down: 0.4 } }
      ],
      pads: [[[23.6, 17.1], 'turbo', 'rocket', 'oil'], [[27, 13], 'spikes', 'turbo', 'rocket'], [[18, 2.8], 'tape', 'spring', 'turbo'], [[5.4, 12.4], 'fan', 'oil', 'bumper']],
      ways: [
        {
          // Through the stamping mill.
          instead: [5, 8],
          corners: [],
          widths: [[[2.8, 5.4], 2.4], [[2.8, 8.6], 1.2], [[2.8, 11], 1.2], [[2.8, 14], 2.4]]
        }
      ]
    }) }
  ],
  makeshift: {
    border: RAILS,
    post: { shape: 'cylinder', w: 0.1, d: 0.1, h: 2, colour: 0xb8402f, look: 'gloss' },
    pennants: [YELLOW, DARK, 0xf4f1ea],
    mark: YELLOW,
    movers: [{ parts: [ram(0.82)] }, { parts: [ram(0.82)] }, { parts: [ram(0.82)] }, { parts: [ram(0.6)] }],
    ways: [{ border: [{ shape: 'box', w: 0.8, d: 0.2, h: 0.7, colours: [STEEL, 0x8a949a], look: 'metal', often: 1 }] }],
    covers: [...PRESSES.map((x) => ({ rect: [x - 0.5, 0.7, x + 0.5, 4.9] as const, clearance: 2.6, props: frame(x, 2.8, 4.36, 'y') })), { rect: [1.6, 9.3, 4, 10.3], clearance: 2.6, props: frame(2.8, 9.8, 2.4, 'x') }]
  },
  props: [
    // What the presses stand on.
    ...PRESSES.flatMap((x) => legs([x - 0.45, 0.62, x + 0.45, 4.98], 2.6, 0.2, feet)),
    ...legs([1.6, 9.35, 4, 10.25], 2.6, 0.2, feet),
    // The turntable: a disc with a rim of teeth, arrows showing its turn.
    { shape: 'cylinder', x: TABLE.x, y: TABLE.y, z: -0.004, w: TABLE.r * 2, d: TABLE.r * 2, h: 0.007, colour: 0x7f888e, look: 'metal' },
    { shape: 'cylinder', x: TABLE.x, y: TABLE.y, z: 0, w: 1, d: 1, h: 0.006, colour: YELLOW, look: 'gloss' },
    // Where the discs lie that the presses hit.
    ...PRESSES.map((x, i): Prop => ({ shape: 'cylinder', x, y: 3.7 - (i % 2) * 1.8, z: -0.004, w: 1.7, d: 1.7, h: 0.008, colour: 0xc8402f })),
    { shape: 'cylinder', x: 2.8, y: 9.8, z: -0.004, w: 1.2, d: 1.2, h: 0.008, colour: 0xc8402f },
    // The two belts' middle rail, drums at the ends.
    ...[17.36, 14.96].flatMap((y): Prop[] => [9.9, 21.1].map((x): Prop => ({ shape: 'cylinder', axis: 'y', x, y: y + 0.94, z: -0.12, w: 0.2, d: 1.9, h: 0.15, colour: STEEL, look: 'metal' }))),
    // Machines, tanks and pipes, a robot arm, crates, barrels, big gears on the wall.
    { shape: 'box', x: 13.6, y: 10.4, w: 6, d: 3, h: 2.4, colour: 0x4f7a6a, look: 'gloss' },
    { shape: 'box', x: 13.6, y: 10.4, z: 2.4, w: 5, d: 2.2, h: 0.5, colour: DARK, look: 'metal' },
    ...row(4, (i) => ({ shape: 'cylinder', axis: 'y', x: 11.4, y: 8.84, z: 1, w: 0.9, d: 0.12, h: 0.9, colour: i % 2 ? YELLOW : 0xf4f1ea, look: 'gloss' }), 1.45, 0),
    ...row(2, () => ({ shape: 'cylinder', x: 24.6, y: 3, w: 2.6, d: 2.6, h: 4, colour: STEEL, look: 'metal' }), 3, 0),
    ...row(2, () => ({ shape: 'cylinder', x: 24.6, y: 3, z: 4, w: 2.7, d: 2.7, h: 0.2, colour: 0x7f98a5, look: 'metal' }), 3, 0),
    { shape: 'cylinder', axis: 'x', x: 26.1, y: 3, z: 4.4, w: 5.4, d: 0.4, h: 0.4, colour: 0xc8402f, look: 'gloss' },
    { shape: 'cylinder', x: 24.6, y: 7.2, w: 1.2, d: 1.2, h: 0.6, colour: YELLOW, look: 'gloss' },
    { shape: 'box', x: 25.2, y: 7.2, z: 0.7, w: 2, d: 0.4, h: 0.4, colour: YELLOW, look: 'gloss', pitch: 1 },
    { shape: 'box', x: 26.6, y: 7.2, z: 1.7, w: 1.8, d: 0.32, h: 0.32, colour: YELLOW, look: 'gloss', pitch: -0.5 },
    ...row(5, (i) => ({ shape: 'box', x: 5.2 + (i % 3) * 0.95, y: 9.8, z: i > 2 ? 0.8 : 0, w: 0.85, d: 0.85, h: 0.8, colour: 0xb58a55, look: 'boards' }), 0, 0).filter((p) => p.x < 5.9),
    ...row(5, (i) => ({ shape: 'barrel', x: 10.8, y: 6.4, w: 0.8, d: 0.8, h: 1.1, colour: [0x2f6da3, 0xb8402f, YELLOW][i % 3] as number }), 0.95, 0),
    { shape: 'gear', x: 15.2, y: 10.4, z: 2.9, w: 1.7, d: 1.7, h: 0.3, colour: 0xb08d4a },
    ...row(4, () => ({ shape: 'window', x: 4, y: 20.96, z: 3, w: 3, d: 0.08, h: 1.8, colour: 0xdfeaf0, look: 'metal' }), 6, 0),
    ...row(6, () => ({ shape: 'box', x: 2.5, y: 10.5, z: 6, w: 0.2, d: 21, h: 0.24, colour: 0x6b7178, look: 'metal' }), 5, 0)
  ]
};
