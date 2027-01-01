import { layTrack } from '../../../plan';
import type { Vec2 } from '../../../track';
import { GARDEN_THIRD } from '../third/garden';
import { fence, row } from '../../things';
import type { Environment, Prop } from '../../types';

/**
 * The layout of 2026-12-25, kept for races saved there; never offered for new races.
 * Garden: a mown path that swings across an open meadow. No barrier anywhere; whoever leaves the path ploughs through long grass.
 * A lawn sprinkler sweeps its two jets over the path, a hedgehog crosses it, molehills stand in it and a hose makes the cars hop. Who
 * dares jumps from stone to stone over the pond instead of driving round it (see docs/design/rc-racer.md §34).
 */
const SPRINKLER: Vec2 = [27.6, 10.4];
const circle = (r: number): Vec2[] => Array.from({ length: 36 }, (_, i) => [SPRINKLER[0] + Math.cos((i * Math.PI) / 18) * r, SPRINKLER[1] + Math.sin((i * Math.PI) / 18) * r]);
const POND: Vec2 = [24, 21];
const molehill: readonly Prop[] = [{ shape: 'heap', x: 0, y: 0, z: -0.05, w: 1, d: 1, h: 0.58, colour: 0x6b4a2f, look: 'earth' }, { shape: 'heap', x: 0.5, y: 0.3, w: 0.3, d: 0.26, h: 0.12, colour: 0x7a5636, look: 'earth' }];
const splash: readonly Prop[] = [
  { shape: 'cylinder', x: 0, y: 0, w: 1.7, d: 1.7, h: 0.014, colour: 0x9fcfe0, look: 'water' },
  ...row(8, (i): Prop => ({ shape: 'sphere', x: Math.cos(i * 0.8) * (0.25 + (i % 3) * 0.2), y: Math.sin(i * 0.8) * (0.25 + (i % 3) * 0.2), z: 0.1 + (i % 4) * 0.12, w: 0.07, d: 0.07, h: 0.07, colour: 0xd9eef8, look: 'glass' }), 0, 0)
];
const hedgehog: readonly Prop[] = [
  { shape: 'heap', x: -0.08, y: 0, z: 0.05, w: 0.72, d: 0.52, h: 0.42, colour: 0x5a4330, look: 'straw' },
  ...Array.from({ length: 34 }, (_, i): Prop => ({ shape: 'cone', x: -0.1 + Math.cos(i * 2.4) * 0.27 * Math.sqrt(i / 34), y: Math.sin(i * 2.4) * 0.24 * Math.sqrt(i / 34), z: 0.46 - (i / 34) * 0.18, w: 0.045, d: 0.045, h: 0.13, colour: i % 2 ? 0x3f2f22 : 0x8a6a4a })),
  { shape: 'cone', x: 0.34, y: 0, z: 0.06, w: 0.22, d: 0.2, h: 0.2, colour: 0xc9a078, pitch: -1.3 },
  { shape: 'sphere', x: 0.47, y: 0, z: 0.14, w: 0.06, d: 0.06, h: 0.06, colour: 0x1b1c20, look: 'gloss' },
  ...[-1, 1].map((s): Prop => ({ shape: 'sphere', x: 0.3, y: s * 0.08, z: 0.22, w: 0.045, d: 0.045, h: 0.045, colour: 0x1b1c20, look: 'gloss' }))
];
/** Reeds round the pond, thinner where the stones lead over. */
const reeds = Array.from({ length: 46 }, (_, i): Prop => {
  const a = (i / 46) * 2 * Math.PI;
  return { shape: i % 5 === 0 ? 'flower' : 'maize', x: POND[0] + Math.cos(a) * 3.15, y: POND[1] + Math.sin(a) * 2.65, w: 0.36, d: 0.36, h: i % 5 === 0 ? 0.5 : 0.7 + (i % 3) * 0.16, colour: i % 5 === 0 ? 0xf0c93c : 0x5f9348 };
}).filter((p) => Math.abs(p.y - POND[1]) > 1.5 && (p.y > POND[1] || Math.abs(p.x - POND[0]) < 1.7));

export const GARDEN_FOURTH: Environment = {
  ...GARDEN_THIRD,
  id: 'garden-fourth',
  area: { w: 36, d: 25, h: 0 },
  // The mown path is lighter than the lawn.
  colours: { ...GARDEN_THIRD.colours, road: 0x83ae56 },
  scatter: [
    { kind: 'grass', count: 1150, colour: 0x6f9f46 },
    { kind: 'daisy', count: 120, colour: 0xf6f6f0 }
  ],
  tracks: [
    { legacy: true, ...layTrack({
      id: 'garden-4',
      width: 4,
      gates: 26,
      pace: 1.08,
      base: 'grass',
      layered: true,
      verge: 2.2,
      start: [12, 3.6],
      corners: [
        [32, 3.6, 4.6],
        [32, 21, 2.4],
        [28, 21, 1.8],
        [27.4, 16, 2.9],
        [20.6, 16, 2.9],
        [20, 21, 1.9],
        [11, 21, 4],
        [11, 11, 3.6],
        [3.8, 11, 3.4],
        [3.8, 3.6, 3.4]
      ],
      widths: [[[12, 3.6], 4.6], [[26, 3.6], 4.6], [[32, 12], 3.4], [[24, 16], 2.8], [[14, 21], 3.6], [[11, 15], 3], [[3.8, 7.4], 3.6]],
      open: [[[12, 3.6], [12, 3.6], 0]],
      kicks: [[[23.6, 3.6], 0.85], [[11, 16.4], 0.85]],
      obstacles: [[[17.2, 3.6], 1, 0.42], [[20.6, 3.6], -1, 0.42], [[15.4, 21], 0.7, 0.42]],
      movers: [
        { path: circle(4.4), loop: true, period: 430, parts: [{ back: 0, radius: 0.85 }], soft: 'water' },
        { path: circle(4.4), loop: true, period: 430, phase: 215, parts: [{ back: 0, radius: 0.85 }], soft: 'water' },
        { path: [[30, 13], [34, 13.4]], period: 1500, parts: [{ back: 0, radius: 0.36 }] }
      ],
      pads: [[[15, 3.6], 'turbo', 'rocket', 'oil'], [[32, 15.4], 'spikes', 'turbo', 'rocket'], [[17, 21], 'tape', 'spring', 'turbo'], [[3.8, 7.6], 'fan', 'oil', 'bumper']],
      ways: [
        {
          // Flat stones across the pond: three hops.
          instead: [2, 5],
          corners: [],
          widths: [[[27.2, 21], 2.6], [[25.8, 21], 1.3], [[22.2, 21], 1.3], [[20.8, 21], 2.6]],
          heights: [[[26.2, 21], 0], [[25.3, 21], 0.3], [[21.9, 21], 0.3], [[21.9, 21], 0]],
          pits: [[[24.8, 21], [24.4, 21]], [[23.8, 21], [23.4, 21]], [[22.8, 21], [22.4, 21]]],
          floors: [[[26.2, 21], [21.9, 21], 'floor']]
        }
      ]
    }) }
  ],
  makeshift: {
    border: [],
    worn: true,
    post: { shape: 'cylinder', w: 0.1, d: 0.1, h: 1.9, colour: 0x8f6a44, look: 'wood' },
    pennants: [0xe85a7a, 0xf4f1ea, 0xf2c230, 0x5aa0d8],
    mark: 0xf4f1ea,
    obstacles: [molehill, molehill, molehill],
    movers: [
      { parts: [splash], still: true, hang: { from: [SPRINKLER[0], SPRINKLER[1], 0.5], at: 0.12, size: 0.035, colour: 0xcfe8f2 } },
      { parts: [splash], still: true, hang: { from: [SPRINKLER[0], SPRINKLER[1], 0.5], at: 0.12, size: 0.035, colour: 0xcfe8f2 } },
      { parts: [hedgehog] }
    ],
    ways: [{ border: [], decks: [{ from: [26.2, 21], to: [21.9, 21], look: 'concrete', colour: 0xa8a49a, under: 'solid', ledge: 0.1, panel: 400 }] }]
  },
  props: [
    // The pond, its reeds and stones on the shore.
    { shape: 'cylinder', x: POND[0], y: POND[1], w: 6, d: 6, h: 0.012, colour: 0x4f9fc0, look: 'water' },
    ...reeds,
    // Sprinkler, garden hose.
    { shape: 'cylinder', x: SPRINKLER[0], y: SPRINKLER[1], w: 0.6, d: 0.6, h: 0.14, colour: 0xe0632f, look: 'gloss' },
    { shape: 'cylinder', x: SPRINKLER[0], y: SPRINKLER[1], z: 0.14, w: 0.18, d: 0.18, h: 0.36, colour: 0xf2c230, look: 'gloss' },
    { shape: 'cylinder', axis: 'y', x: 23.6, y: 3.9, w: 0.12, d: 6.4, h: 0.12, colour: 0x2f9e5a, look: 'gloss' },
    { shape: 'cylinder', axis: 'x', x: 11, y: 16.4, w: 6, d: 0.12, h: 0.12, colour: 0x2f9e5a, look: 'gloss' },
    // An apple tree with a swing, vegetable beds, shed, wheelbarrow, flower beds and sunflowers.
    { shape: 'tree', x: 16, y: 12.2, w: 5.4, d: 5.4, h: 6.4, colour: 0x4f8f42 },
    ...row(6, (i): Prop => ({ shape: 'sphere', x: 14.4 + ((i * 7) % 5) * 0.8, y: 11 + ((i * 3) % 4) * 0.8, w: 0.24, d: 0.24, h: 0.24, colour: 0xc9384a, look: 'gloss' }), 0, 0),
    ...[0, 1].flatMap((k): Prop[] => [
      { shape: 'box', x: 22 + k * 0, y: 8.2 + k * 2.6, w: 4.6, d: 1.7, h: 0.3, colour: 0x8f6a44, look: 'wood' },
      { shape: 'box', x: 22, y: 8.2 + k * 2.6, z: 0.27, w: 4.3, d: 1.4, h: 0.06, colour: 0x5a4330, look: 'earth' },
      ...row(6, (i): Prop => (k ? { shape: 'bush', x: 20.2, y: 10.8, z: 0.3, w: 0.6, d: 0.6, h: 0.42 + (i % 2) * 0.1, colour: 0x6fae4e } : { shape: 'pumpkin', x: 20.2, y: 8.2, z: 0.3, w: 0.5, d: 0.5, h: 0.4, colour: 0xe8772a }), 0.72, 0)
    ]),
    { shape: 'box', x: 5.6, y: 18.6, w: 4, d: 3.4, h: 2.8, colour: 0xa4643c, look: 'boards' },
    { shape: 'box', x: 5.6, y: 17.75, z: 3.1, w: 2.4, d: 4.6, h: 0.14, colour: 0x6b3f2a, look: 'wood', rot: Math.PI / 2, pitch: 0.5 },
    { shape: 'box', x: 5.6, y: 19.45, z: 3.1, w: 2.4, d: 4.6, h: 0.14, colour: 0x6b3f2a, look: 'wood', rot: -Math.PI / 2, pitch: 0.5 },
    { shape: 'box', x: 5.6, y: 16.87, w: 1.1, d: 0.06, h: 2, colour: 0x5f3f28, look: 'wood' },
    { shape: 'window', x: 7.62, y: 18.6, z: 1.1, w: 0.08, d: 1.2, h: 0.9, colour: 0xdff0fb, look: 'wood' },
    ...row(9, (i): Prop => ({ shape: 'flower', x: 8, y: 7.4, w: 0.62, d: 0.62, h: 1.5 + (i % 3) * 0.3, colour: 0xf2c230 }), 0.8, 0.1),
    ...row(7, (i): Prop => ({ shape: 'pot', x: 17, y: 6.9, w: 0.6, d: 0.6, h: 0.8, colour: i % 2 ? 0xc0673a : 0xb35c32 }), 0, 0).map((p, i): Prop => ({ ...p, x: 17 + (i % 3) * 0.7, y: 6.9 + Math.floor(i / 3) * 0.6 })),
    ...fence(0.2, 24.8, 35.6, 'x')
  ]
};
