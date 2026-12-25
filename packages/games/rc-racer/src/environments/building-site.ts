import { layTrack } from '../plan';
import type { Vec2 } from '../track';
import { BUILDING_SITE_THIRD } from './old/third/building-site';
import { group, legs, row } from './things';
import type { BorderItem, Environment, Prop } from './types';

/**
 * Building site round one huge digger. Across the wide sand yard, where a load swings from the crane; between the digger's crawlers
 * and out under its boom; round the inside of the bucket that hangs on its arm, whose wall is the only banked bend of all tracks;
 * up a heap, over the road on planks and along the container roofs. Who dares crosses the excavation on a steel girder instead of
 * going round it (see docs/design/rc-racer.md §34).
 */
const YELLOW = 0xf0b429;
const DARK = 0x2b2e33;
const STEEL = 0x6b7178;
const ARM = 0xe2a21c;

/** An arm between two points (x, y, z), as a leaning box. */
function beam([ax, ay, az]: readonly [number, number, number], [bx, by, bz]: readonly [number, number, number], d: number, h: number, look: Pick<Prop, 'colour' | 'look'>): Prop {
  const flat = Math.hypot(bx - ax, by - ay);
  const pitch = Math.atan2(bz - az, flat);
  const rot = Math.atan2(by - ay, bx - ax);
  // The box leans about the middle of its underside.
  return { shape: 'box', x: (ax + bx) / 2 + Math.sin(pitch) * Math.cos(rot) * (h / 2), y: (ay + by) / 2 + Math.sin(pitch) * Math.sin(rot) * (h / 2), z: (az + bz) / 2 - Math.cos(pitch) * (h / 2), w: Math.hypot(flat, bz - az), d, h, rot, pitch, ...look };
}
const at = (from: Vec2, angle: number, ahead: number, left: number): Vec2 => [from[0] + Math.cos(angle) * ahead - Math.sin(angle) * left, from[1] + Math.sin(angle) * ahead + Math.cos(angle) * left];

/** Where the digger turns, and the way its boom points: to the middle of the bucket. */
const PIVOT: Vec2 = [18.2, 13.2];
const BUCKET: Vec2 = [8.6, 11.2];
const AIM = Math.atan2(BUCKET[1] - PIVOT[1], BUCKET[0] - PIVOT[0]);
const upper = (ahead: number, left: number, z: number, w: number, d: number, h: number, look: Pick<Prop, 'colour' | 'look'>, more: Partial<Prop> = {}): Prop => {
  const [x, y] = at(PIVOT, AIM, ahead, left);
  return { shape: 'box', x, y, z, w, d, h, rot: AIM, ...look, ...more };
};
const joint = (ahead: number, z: number, left = 0) => [...at(PIVOT, AIM, ahead, left), z] as const;
const crawler = (y: number): Prop[] => [
  { shape: 'crawler', x: PIVOT[0], y, w: 7.6, d: 1.3, h: 1.45, colour: DARK },
  { shape: 'box', x: PIVOT[0], y, z: 0.5, w: 5.6, d: 1.34, h: 0.45, colour: YELLOW, look: 'gloss' }
];
const PAINT = { colour: YELLOW, look: 'gloss' } as const;
const DIGGER: readonly Prop[] = [
  ...crawler(PIVOT[1] - 2.25),
  ...crawler(PIVOT[1] + 2.25)
];
/** Everything above the road between the crawlers: it turns to glass while a car is under it. */
const UPPER: readonly Prop[] = [
  { shape: 'box', x: PIVOT[0], y: PIVOT[1], z: 1.2, w: 3.6, d: 3.4, h: 0.4, colour: DARK, look: 'metal' },
  { shape: 'cylinder', x: PIVOT[0], y: PIVOT[1], z: 1.6, w: 3.4, d: 3.4, h: 0.3, colour: STEEL, look: 'metal' },
  upper(-0.5, 0, 1.9, 6, 4.4, 0.5, { colour: DARK, look: 'metal' }),
  // Engine house with its grilles, counterweight, exhaust.
  upper(-1.6, 0, 2.4, 3.6, 4.4, 1.7, PAINT),
  upper(-3.6, 0, 2, 0.9, 4.5, 1.9, { colour: DARK, look: 'gloss' }),
  ...[0, 1, 2, 3].map((i) => upper(-1.6, 2.22, 2.7 + i * 0.3, 2.4, 0.06, 0.14, { colour: DARK })),
  ...[0, 1, 2, 3].map((i) => upper(-1.6, -2.22, 2.7 + i * 0.3, 2.4, 0.06, 0.14, { colour: DARK })),
  upper(-1.9, 1.2, 4.1, 0.24, 0.24, 1, { colour: STEEL, look: 'metal' }, { shape: 'cylinder' }),
  // The cab: floor, posts, panes, roof with a flashing light.
  upper(1.3, 1.35, 2.4, 2, 1.6, 0.7, PAINT),
  upper(1.3, 1.35, 3.1, 1.86, 1.48, 1.5, { colour: 0x2f4655, look: 'glass' }),
  ...[[0.36, 0.62], [2.24, 0.62], [0.36, 2.08], [2.24, 2.08]].map(([a, l]) => upper(a as number, l as number, 3.1, 0.13, 0.13, 1.5, PAINT)),
  upper(1.3, 1.35, 4.6, 2.2, 1.8, 0.16, PAINT),
  upper(1.3, 1.35, 4.76, 0.26, 0.26, 0.24, { colour: 0xf2791c, look: 'glow' }, { shape: 'cylinder' }),
  // Boom in two pieces, stick, and the rams that move them.
  beam(joint(1.9, 2.9, -0.5), joint(5.4, 6.1, -0.3), 0.85, 0.95, { colour: ARM, look: 'gloss' }),
  beam(joint(5.2, 6.05, -0.3), joint(8.6, 6.5, -0.1), 0.8, 0.85, { colour: ARM, look: 'gloss' }),
  beam(joint(8, 7, -0.1), joint(11.9, 2.5), 0.62, 0.7, { colour: ARM, look: 'gloss' }),
  beam(joint(2.6, 2.5, -0.5), joint(4.6, 4.7, -0.4), 0.26, 0.26, { colour: DARK, look: 'metal' }),
  beam(joint(4.3, 4.5, -0.4), joint(5.1, 5.6, -0.35), 0.16, 0.16, { colour: 0xd9dee2, look: 'metal' }),
  beam(joint(5.6, 6.9, -0.3), joint(7.9, 7.4, -0.15), 0.24, 0.24, { colour: DARK, look: 'metal' }),
  ...[[5.3, 6.1, -0.3], [8.5, 6.6, -0.1], [11.8, 2.6, 0]].map(([a, z, l]): Prop => ({ shape: 'cylinder', axis: 'y', x: joint(a as number, 0, l)[0], y: joint(a as number, 0, l)[1], z: (z as number) - 0.25, w: 0.5, d: 1.15, h: 0.5, colour: STEEL, look: 'metal' })),
  beam(joint(10.2, 5.4), joint(11.5, 3.4), 0.22, 0.22, { colour: DARK, look: 'metal' }),
  beam(joint(11.4, 3.4), joint(12.5, 1.9), 0.3, 0.2, { colour: STEEL, look: 'metal' })
];

const YARD: readonly BorderItem[] = [
  { shape: 'jersey', w: 1.5, d: 0.3, h: 0.36, colours: [0xd6d2c6, 0xc9c4b6], often: 4 },
  { shape: 'jersey', w: 1.5, d: 0.3, h: 0.36, colours: [0xd2553f], often: 1 }
];
const PIT = [6.9, 17.6, 10.6, 22.4] as const;
const container = (x: number, colour: number): Prop[] => [
  { shape: 'box', x, y: 19.8, w: 2.96, d: 2.7, h: 1.06, colour, look: 'metal' },
  ...row(7, () => ({ shape: 'box', x: x - 1.3, y: 19.8 - 1.36, z: 0.08, w: 0.16, d: 0.06, h: 0.9, colour, look: 'metal' }), 0.43, 0)
];

export const BUILDING_SITE: Environment = {
  ...BUILDING_SITE_THIRD,
  id: 'building-site',
  area: { w: 34, d: 23, h: 0 },
  scatter: [
    { kind: 'stone', count: 700, colour: 0xa89a82 },
    { kind: 'grass', count: 160, colour: 0x8d9a58 }
  ],
  tracks: [
    layTrack({
      id: 'building-site-4',
      width: 3.4,
      gates: 28,
      pace: 0.95,
      base: 'earth',
      layered: true,
      start: [9, 3],
      corners: [
        [31, 3, 3],
        [31, 13.2, 2.6],
        [6.6, 13.2, 1.95],
        [6.6, 9.2, 1.95],
        [25.6, 9.2, 2],
        [25.6, 19.8, 2.4],
        [12.1, 19.8, 1.8],
        [12.1, 16.2, 1.8],
        [6, 16.2, 1.7],
        [6, 19.8, 1.7],
        [2.5, 19.8, 1.75],
        [2.5, 3, 2.4]
      ],
      widths: [[[9, 3], 4.4], [[27, 3], 4.4], [[31, 8], 3], [[23, 13.2], 2.3], [[12, 13.2], 2.3], [[8, 11.3], 2.3], [[14, 9.2], 2.2], [[25.6, 14.8], 2.2], [[22, 19.8], 2.3], [[17.4, 19.8], 2.3], [[9, 16.2], 2.4], [[2.5, 16], 2.7], [[2.5, 6], 3.4]],
      // Up a heap along the crawler, planks over the road, container roofs, off their end.
      heights: [[[17.2, 9.2], 0], [[22.6, 9.2], 1.1], [[17, 19.8], 1.1], [[17, 19.8], 0]],
      open: [[[25.6, 11.4], [25.6, 17.2], 0], [[23, 19.8], [16.8, 19.8], 0], [[14, 3], [27, 3], 0]],
      banks: [[[8.6, 13.2], [8.6, 9.2], -0.62]],
      floors: [[[14, 3], [27.6, 3], 'sand'], [[24, 13.2], [8.2, 9.2], 'floor'], [[17, 9.2], [17, 19.8], 'floor'], [[10.4, 16.2], [7.6, 16.2], 'mud']],
      // A load of bricks swings across the yard.
      movers: [{ path: [[20.6, 0.9], [20.6, 5.1]], period: 330, parts: [{ back: 0, radius: 0.42 }], z: 0.05, swing: 0.5 }],
      pads: [[[13, 3], 'turbo', 'rocket', 'oil'], [[27.4, 13.2], 'spikes', 'turbo', 'rocket'], [[20.6, 19.8], 'tape', 'spring', 'turbo'], [[2.5, 9.4], 'fan', 'oil', 'bumper']],
      ways: [
        {
          // Straight on over the excavation: a girder without anything at its sides.
          instead: [6, 9],
          corners: [],
          widths: [[[11.6, 19.8], 2], [[10.6, 19.8], 0.72], [[6.6, 19.8], 0.72], [[5, 19.8], 2]],
          open: [[[11, 19.8], [6.5, 19.8], 0]],
          heights: [[[11.9, 19.8], 0], [[10.9, 19.8], 0.22], [[6.6, 19.8], 0.22], [[5.6, 19.8], 0]],
          floors: [[[11.4, 19.8], [6, 19.8], 'floor']]
        }
      ]
    })
  ],
  makeshift: {
    border: YARD,
    post: { shape: 'box', w: 0.1, d: 0.1, h: 1.7, colour: 0xc79a63, look: 'wood' },
    pennants: [0xd23c3c, 0xf4f1ea],
    mark: 0xf26a2e,
    decks: [
      { from: [8.6, 13.2], to: [8.6, 9.2], look: 'metal', colour: 0xc9a03a, under: 'none', ledge: 0.02, thick: 0.05, panel: 400, bare: true },
      { from: [17.2, 9.2], to: [25.6, 11.4], look: 'earth', colour: 0xa98b5c, under: 'solid', ledge: 0.3, panel: 400, bare: true, rail: 0xb58f5c, railLook: 'wood' },
      { from: [25.6, 11.4], to: [25.6, 17.4], look: 'boards', colour: 0xb58f5c, under: 'none', ledge: 0.05, thick: 0.1, glass: true },
      { from: [25.6, 17.4], to: [23, 19.8], look: 'boards', colour: 0xb08a58, under: 'posts', ledge: 0.1, rail: 0xe8622a, railLook: 'plain', railHeight: 0.2 },
      { from: [23, 19.8], to: [17, 19.8], look: 'metal', colour: 0x5f8fae, under: 'prop' }
    ],
    ways: [{ border: [], decks: [{ from: [11.9, 19.8], to: [5.6, 19.8], look: 'metal', colour: 0xb4442e, under: 'none', ledge: 0.02, thick: 0.18, panel: 400 }] }],
    movers: [
      {
        still: true,
        hang: { from: [20.6, 3, 9.2], at: 1.3, size: 0.03, colour: 0x3b4046 },
        parts: [
          [
            { shape: 'box', x: 0, y: 0, w: 0.8, d: 0.8, h: 0.08, colour: 0xb58f5c, look: 'wood' },
            { shape: 'box', x: 0, y: 0, z: 0.08, w: 0.72, d: 0.72, h: 0.5, colour: 0xb5533c, look: 'brick' },
            ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => beam([(x as number) * 0.36, (y as number) * 0.36, 0.55], [0, 0, 1.3], 0.03, 0.03, { colour: 0x3b4046 }))
          ]
        ]
      }
    ],
    covers: [{ rect: [14.6, 10.8, 22.6, 15.6], clearance: 1.2, props: UPPER }]
  },
  props: [
    ...DIGGER,
    { shape: 'bucket', x: BUCKET[0], y: BUCKET[1], w: 4.4, d: 6.4, h: 2.1, colour: YELLOW },
    // Containers under the road.
    ...container(21.5, 0x3f7fa8),
    ...container(18.47, 0xb4442e),
    { shape: 'box', x: 24.3, y: 19.8, w: 1.3, d: 1.6, h: 0.96, colour: 0x8d949b, look: 'metal' },
    ...legs([24.5, 14.6, 26.7, 17.2], 0.98, 0.14, { colour: 0xb9bfc4, look: 'metal' }),
    // The excavation: dark ground, sheet piles, water at the bottom.
    { shape: 'box', x: (PIT[0] + PIT[2]) / 2, y: (PIT[1] + PIT[3]) / 2, w: PIT[2] - PIT[0], d: PIT[3] - PIT[1], h: 0.012, colour: 0x3a2c1f, look: 'mud' },
    { shape: 'box', x: 8.75, y: 20, w: 2.9, d: 3.8, h: 0.018, colour: 0x566b73, look: 'water' },
    ...row(10, (i) => ({ shape: 'box', x: 6.84, y: 17.7, w: 0.1, d: 0.46, h: i > 3 && i < 6 ? 0.1 : 0.4 + (i % 2) * 0.08, colour: 0x8a5a3a, look: 'metal' }), 0, 0.5),
    ...row(10, (i) => ({ shape: 'box', x: 10.66, y: 17.7, w: 0.1, d: 0.46, h: i > 3 && i < 6 ? 0.1 : 0.4 + (i % 2) * 0.08, colour: 0x8a5a3a, look: 'metal' }), 0, 0.5),
    // The tower crane whose load swings over the yard.
    ...legs([28.4, 5.6, 29.6, 6.8], 10, 0.14, { colour: 0xe8b020, look: 'gloss' }),
    ...row(12, (i) => ({ shape: 'box', x: 29, y: 5.68 + (i % 2) * 1.04, z: 0.4, w: 1.6, d: 0.07, h: 0.07, colour: 0xe8b020, look: 'gloss', pitch: i % 2 ? 0.6 : -0.6 }), 0, 0).map((p, i): Prop => ({ ...p, z: 0.4 + i * 0.8 })),
    { shape: 'box', x: 24.6, y: 4.6, z: 9.3, w: 11.6, d: 0.5, h: 0.4, colour: 0xe8b020, look: 'gloss', rot: 0.36 },
    { shape: 'box', x: 30.6, y: 6.8, z: 9, w: 1.6, d: 0.9, h: 0.9, colour: 0x8d949b, look: 'concrete', rot: 0.36 },
    // The yard: heaps, pipes, mixer, pallets, a lorry, portable toilet.
    { shape: 'heap', x: 13.4, y: 6.2, w: 3, d: 1.7, h: 1.3, colour: 0xc0a068, look: 'sand' },
    { shape: 'heap', x: 28.2, y: 9.4, w: 2.4, d: 3, h: 1.4, colour: 0x9d9a94, look: 'gravel' },
    ...row(3, () => ({ shape: 'cylinder', axis: 'x', x: 18.4, y: 6, w: 3.4, d: 0.7, h: 0.7, colour: 0xc3c7c9, look: 'concrete' }), 0, 0.74),
    { shape: 'cylinder', axis: 'x', x: 18.4, y: 6.37, z: 0.62, w: 3.4, d: 0.7, h: 0.7, colour: 0xc3c7c9, look: 'concrete' },
    ...group(BUILDING_SITE_THIRD.props, [5, 8.6, 7.5, 10.4], [24.4, 6.5], 1.2),
    { shape: 'box', x: 5.6, y: 6.2, w: 1.5, d: 1.5, h: 2.7, colour: 0x2f7fb8, look: 'gloss' },
    { shape: 'box', x: 5.6, y: 6.2, z: 2.7, w: 1.6, d: 1.6, h: 0.2, colour: 0xf4f1ea, look: 'gloss' },
    { shape: 'box', x: 5.6, y: 5.44, z: 0.15, w: 1.1, d: 0.04, h: 2.3, colour: 0x5aa0d8, look: 'gloss' },
    ...row(6, (i) => ({ shape: 'pylon', x: 14.5, y: i % 2 ? 0.35 : 5.6, w: 0.5, d: 0.5, h: 0.8, colour: 0xe8622a }), 2.2, 0),
    ...row(4, (i) => ({ shape: 'box', x: 29.4, y: 17.6, z: i * 0.16, w: 3.2, d: 1.4, h: 0.12, colour: 0xb58f5c, look: 'wood', rot: i % 2 ? 0.05 : 0 }), 0, 0)
  ]
};
