import { layTrack } from '../../../plan';
import type { Vec2 } from '../../../track';
import { FIELD_THIRD } from '../third/field';
import { fence, row } from '../../things';
import type { BorderItem, Environment, Prop } from '../../types';

/**
 * The layout of 2026-12-25, kept for races saved there; never offered for new races.
 * Field: the fastest and widest course. A long straight of beaten earth, twice as wide as anywhere else, with a tractor and its
 * trailer trundling along it; a leap over the ditch at full speed; then suddenly the maize, taller than any car, and in it a maze: the
 * way round is broad, two paths trodden through the stalks are short, narrow and full of surprises (see docs/design/rc-racer.md §34).
 */
const MAIZE: readonly BorderItem[] = [
  { shape: 'maize', w: 0.42, d: 0.42, h: 1.5, colours: [0x6f9a3f, 0x7ea648, 0x648d38], often: 3 },
  { shape: 'maize', w: 0.38, d: 0.38, h: 1.25, colours: [0x86ab4c, 0x739c42], often: 1 }
];
/** The tractor goes up the straight on one side and comes back on the other. */
const LAP: readonly Vec2[] = [[12, 2.6], [31, 2.6], [32.6, 3.6], [32.6, 5.4], [31, 6.4], [12, 6.4], [10.6, 5.4], [10.6, 3.6]];
const GREEN = 0x3f7f3a;
const TRACTOR: readonly Prop[] = [
  { shape: 'box', x: 0.2, y: 0, z: 0.42, w: 1.2, d: 0.5, h: 0.5, colour: GREEN, look: 'gloss' },
  { shape: 'box', x: 0.82, y: 0, z: 0.5, w: 0.05, d: 0.4, h: 0.34, colour: 0x24262b },
  { shape: 'cylinder', x: 0.4, y: 0.16, z: 0.9, w: 0.08, d: 0.08, h: 0.5, colour: 0x24262b, look: 'metal' },
  { shape: 'box', x: -0.55, y: 0, z: 0.9, w: 0.62, d: 0.64, h: 0.55, colour: 0x2f4655, look: 'glass' },
  { shape: 'box', x: -0.55, y: 0, z: 1.44, w: 0.78, d: 0.78, h: 0.08, colour: GREEN, look: 'gloss' },
  { shape: 'box', x: -0.5, y: 0, z: 0.4, w: 0.7, d: 0.6, h: 0.5, colour: GREEN, look: 'gloss' },
  ...[-0.44, 0.44].flatMap((y): Prop[] => [
    { shape: 'wheel', x: -0.5, y, w: 1, d: 0.26, h: 1, colour: 0x24262b },
    { shape: 'wheel', x: 0.55, y: y * 0.85, w: 0.56, d: 0.18, h: 0.56, colour: 0x24262b }
  ])
];
const TRAILER: readonly Prop[] = [
  { shape: 'box', x: 0.95, y: 0, z: 0.34, w: 0.7, d: 0.08, h: 0.07, colour: 0x3b4046, look: 'metal' },
  { shape: 'box', x: -0.1, y: 0, z: 0.36, w: 1.6, d: 1, h: 0.1, colour: 0x8f6a44, look: 'wood' },
  ...[-0.5, 0.5].map((y): Prop => ({ shape: 'box', x: -0.1, y, z: 0.44, w: 1.6, d: 0.05, h: 0.3, colour: 0xb4442e, look: 'wood' })),
  ...[-0.42, 0.42].flatMap((y) => [-0.55, 0.35].map((x): Prop => ({ shape: 'wheel', x, y: y * 1.2, w: 0.46, d: 0.14, h: 0.46, colour: 0x24262b }))),
  ...[-0.55, 0, 0.5].map((x): Prop => ({ shape: 'bale', axis: 'y', x: x - 0.08, y: 0, z: 0.46, w: 0.5, d: 0.86, h: 0.5, colour: 0xe0c566 }))
];

export const FIELD_FOURTH: Environment = {
  ...FIELD_THIRD,
  id: 'field-fourth',
  area: { w: 40, d: 26.4, h: 0 },
  scatter: [
    { kind: 'straw', count: 1100, colour: 0xe3cc78 },
    { kind: 'grass', count: 700, colour: 0xa3a852 },
    { kind: 'stone', count: 160, colour: 0x9a8a70 }
  ],
  tracks: [
    { legacy: true, ...layTrack({
      id: 'field-4',
      width: 4,
      gates: 32,
      pace: 1.16,
      base: 'earth',
      layered: true,
      verge: 1.6,
      start: [10, 4.5],
      corners: [
        [36.4, 4.5, 5],
        [36.4, 22.8, 5],
        [19.6, 22.8, 2.2],
        [19.6, 17.4, 2.1],
        [13.6, 17.4, 2.1],
        [13.6, 22.8, 2.2],
        [4, 22.8, 2.4],
        [4, 15.2, 2.2],
        [9.4, 12, 2],
        [4, 9, 2],
        [4, 4.5, 2.2]
      ],
      widths: [[[10, 4.5], 5.6], [[30, 4.5], 5.6], [[36.4, 13], 4.2], [[27, 22.8], 4.2], [[22.6, 22.8], 2.8], [[16.6, 17.4], 2.4], [[9, 22.8], 2.6], [[4, 18.6], 2.4], [[9, 12], 2.4], [[4.6, 4.5], 4]],
      // A bank of earth in front of the ditch, a lower one behind it.
      heights: [[[31.6, 22.8], 0], [[28.6, 22.8], 0.78], [[28.6, 22.8], 0], [[27.1, 22.8], 0], [[27.1, 22.8], 0.16], [[25, 22.8], 0]],
      pits: [[[28.5, 22.8], [27.1, 22.8]]],
      open: [[[4, 5.4], [36.4, 9], 0], [[36.4, 15], [36.2, 18.4], 0]],
      floors: [[[36.4, 10], [36.4, 12.6], 'mud'], [[4, 14.4], [4.4, 14], 'mud']],
      movers: [{ path: LAP, loop: true, period: 2480, parts: [{ back: 0, radius: 0.55 }, { back: 0.6, radius: 0.5 }, { back: 1.8, radius: 0.55 }, { back: 2.5, radius: 0.55 }] }],
      pads: [[[14, 4.5], 'turbo', 'rocket', 'oil'], [[36.4, 16], 'spikes', 'turbo', 'rocket'], [[16.6, 17.4], 'tape', 'spring', 'turbo'], [[4, 19], 'fan', 'oil', 'bumper']],
      ways: [
        {
          // Straight on through the stalks, over the roots.
          instead: [2, 5],
          corners: [[20.2, 22.8, 1.8], [17.6, 21, 1.8], [15, 22.8, 1.8]],
          widths: [[[19, 21.8], 1.1], [[15, 22.6], 1.1], [[12.6, 22.8], 2.4]],
          floors: [[[18.6, 21.7], [14.6, 22.8], 'mud']],
          kicks: [[[17.9, 21.35], 0.9], [[16, 21.9], 0.9]]
        },
        {
          // Past the scarecrow.
          instead: [8, 8],
          corners: [],
          widths: [[[4, 13.6], 1.1], [[4, 10.6], 1.1]],
          kicks: [[[4, 13.2], 0.9], [[4, 11.2], 0.9]],
          floors: [[[4, 13.4], [4, 10.8], 'mud']]
        }
      ]
    }) }
  ],
  makeshift: {
    border: MAIZE,
    worn: true,
    post: { shape: 'box', w: 0.12, d: 0.12, h: 2.2, colour: 0x8f6a44, look: 'wood' },
    pennants: [0xe8772a, 0xf4f1ea, 0xe0b53a],
    mark: 0xf4f1ea,
    movers: [{ parts: [TRACTOR, [], TRAILER, []] }],
    decks: [
      { from: [31.6, 22.8], to: [28.6, 22.8], look: 'earth', colour: 0x9a7448, under: 'solid', ledge: 0.4, panel: 400, bare: true },
      { from: [27.1, 22.8], to: [25, 22.8], look: 'earth', colour: 0x9a7448, under: 'solid', ledge: 0.4, panel: 400, bare: true }
    ],
    ways: [{ border: MAIZE }, { border: MAIZE }]
  },
  props: [
    // The maize: rows and rows in every loop of the maze and behind it.
    ...Array.from({ length: 330 }, (_, i): Prop => {
      const x = 6 + (i % 22) * 0.66;
      const y = 9 + Math.floor(i / 22) * 1.05;
      return { shape: 'maize', x: x + ((i * 7) % 5) * 0.05, y: y + ((i * 11) % 7) * 0.05, w: 0.44, d: 0.44, h: 1.3 + ((i * 13) % 6) * 0.07, colour: [0x6f9a3f, 0x7ea648, 0x648d38][i % 3] as number };
    }).filter(({ x, y }) => clear(x, y)),
    // The ditch with its water and reeds.
    { shape: 'box', x: 27.8, y: 22.8, w: 1.5, d: 7.4, h: 0.012, colour: 0x5a4330, look: 'mud' },
    { shape: 'box', x: 27.8, y: 22.8, w: 1, d: 7.4, h: 0.018, colour: 0x5f9fb8, look: 'water' },
    ...row(5, (i) => ({ shape: 'maize', x: 27.8 + (i % 2 ? 0.6 : -0.6), y: 18.7, w: 0.3, d: 0.3, h: 0.7, colour: 0x7f9a4a }), 0, 0.38),
    // Roots across the two short ways.
    ...[[17.9, 21.35, 0.7], [16, 21.9, -0.7], [4, 13.2, 0], [4, 11.2, 0]].map(([x, y, rot]): Prop => ({ shape: 'cylinder', axis: rot ? 'y' : 'x', x: x as number, y: y as number, z: -0.03, w: rot ? 0.1 : 1.1, d: rot ? 1 : 0.1, h: 0.1, colour: 0x7a5636, look: 'wood', rot: (rot as number) * -1 })),
    // The scarecrow, bales, barn, windmill, fence.
    { shape: 'box', x: 5.3, y: 12.1, w: 0.12, d: 0.12, h: 2.4, colour: 0x8f6a44, look: 'wood' },
    { shape: 'box', x: 5.3, y: 12.1, z: 1.5, w: 0.96, d: 0.1, h: 0.1, colour: 0x8f6a44, look: 'wood' },
    { shape: 'box', x: 5.3, y: 12.1, z: 1, w: 0.5, d: 0.3, h: 0.8, colour: 0x3f5f8c, look: 'fabric' },
    { shape: 'sphere', x: 5.3, y: 12.1, z: 1.85, w: 0.5, d: 0.5, h: 0.5, colour: 0xe0c566, look: 'straw' },
    { shape: 'cone', x: 5.3, y: 12.1, z: 2.26, w: 0.8, d: 0.8, h: 0.5, colour: 0x8a5a34, look: 'fabric' },
    ...row(4, (i) => ({ shape: 'bale', axis: i % 2 ? 'x' : 'y', x: 24, y: 9.4 + (i % 2) * 2.4, w: 1.5, d: 1.5, h: 1.5, colour: i % 2 ? 0xe0c566 : 0xd8bb58 }), 2.1, 0),
    { shape: 'box', x: 28.6, y: 15.4, w: 5, d: 3.6, h: 3, colour: 0xa83f2e, look: 'boards' },
    { shape: 'box', x: 28.6, y: 14.4, z: 3.15, w: 2.6, d: 5.6, h: 0.16, colour: 0x5a4a42, look: 'wood', rot: Math.PI / 2, pitch: 0.55 },
    { shape: 'box', x: 28.6, y: 16.4, z: 3.15, w: 2.6, d: 5.6, h: 0.16, colour: 0x5a4a42, look: 'wood', rot: -Math.PI / 2, pitch: 0.55 },
    { shape: 'box', x: 28.6, y: 13.57, w: 1.8, d: 0.06, h: 2.2, colour: 0xf4f1ea, look: 'wood' },
    ...fence(1, 26, 38, 'x')
  ]
};

/** Is a stalk clear of the roads through the maize? */
function clear(x: number, y: number): boolean {
  const roads: readonly (readonly [number, number, number, number, number])[] = [
    [36, 22.8, 19.6, 22.8, 2.4], [19.6, 22.8, 19.6, 17.4, 1.75], [19.6, 17.4, 13.6, 17.4, 1.75], [13.6, 17.4, 13.6, 22.8, 1.75], [13.6, 22.8, 4, 22.8, 1.8], [4, 22.8, 4, 9, 1.75], [4, 15.2, 9.4, 12, 1.9], [9.4, 12, 4, 9, 1.9],
    [19.6, 22.8, 17.6, 21, 1.1], [17.6, 21, 15.2, 22.8, 1.1], [5.4, 12.1, 6.8, 12.1, 0.7]
  ];
  return roads.every(([ax, ay, bx, by, r]) => {
    const [ex, ey] = [bx - ax, by - ay];
    const t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey)));
    return Math.hypot(x - ax - ex * t, y - ay - ey * t) > r;
  });
}
