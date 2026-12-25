import { layTrack } from '../../../plan';
import { STREET_BORDER } from '../../borders';
import { STREET_OLD } from '../street';
import { group } from '../../things';
import type { Environment, Prop } from '../../types';

/**
 * The layout of 2026-12-24, kept for races saved there; never offered for new races.
 * Street, an adventure through a parked car: up a plank into the open boot, past the seats and off the bonnet, round the skate
 * park's banked bend, over the hole of the road works and back under the same car (see docs/design/rc-racer.md §29).
 */
const old = STREET_OLD.props;
const BODY = 0x3f6f9f;
const DARK = 0x2b2e33;

export const STREET_THIRD: Environment = {
  ...STREET_OLD,
  id: 'street-third',
  area: { w: 23.4, d: 16.2, h: 0 },
  scatter: [{ kind: 'leaf', count: 420, colour: 0xc46a28 }],
  tracks: [
    { legacy: true, ...layTrack({
      id: 'street-3',
      width: 1.8,
      gates: 20,
      pace: 0.84,
      base: 'floor',
      layered: true,
      start: [17, 1.7],
      corners: [
        [1.9, 1.7, 1.9],
        [1.9, 7.9, 1.9],
        [20.9, 7.9, 3],
        [20.9, 14, 3],
        [10.4, 14, 1.9],
        [10.4, 4.8, 1.5],
        [20.9, 4.8, 1.5],
        [20.9, 1.7, 1.5]
      ],
      heights: [
        // Humps, the car, the plank over the hole.
        [[9.4, 1.7], 0], [[8.7, 1.7], 0.14], [[8, 1.7], 0], [[6.6, 1.7], 0], [[5.9, 1.7], 0.14], [[5.2, 1.7], 0],
        [[3.4, 7.9], 0], [[7.4, 7.9], 0.98], [[13.2, 7.9], 0.98], [[14.6, 7.9], 1.12], [[14.6, 7.9], 0],
        [[16.9, 14], 0], [[15.2, 14], 0.42], [[15.2, 14], 0]
      ],
      open: [[[13.4, 7.9], [14.8, 7.9], 0]],
      pits: [[[15.1, 14], [14.2, 14]]],
      banks: [[[18.3, 7.9], [18, 14], -0.55]],
      floors: [[[10.4, 12.4], [10.4, 9.8], 'leaves'], [[11, 4.9], [13.4, 4.8], 'water']],
      obstacles: [[[16.4, 4.8], 0.12, 0.3]],
      pads: [[[14.6, 1.7], 'turbo', 'rocket', 'spring'], [[10, 7.9], 'spikes', 'spring', 'turbo'], [[12.9, 14], 'tape', 'turbo', 'rocket'], [[14.4, 4.8], 'fan', 'bumper', 'turbo']]
    }) }
  ],
  makeshift: {
    border: STREET_BORDER,
    board: { look: 'wood', colour: 0xb08a58 },
    decks: [
      { from: [3.4, 7.9], to: [7.2, 7.9], look: 'wood', colour: 0xb08a58, under: 'posts', ledge: 0.1, thick: 0.06, rail: 0x8f6a44, railLook: 'wood', railHeight: 0.08 },
      { from: [7.2, 7.9], to: [13.2, 7.9], look: 'carpet', colour: 0x4a4f57, under: 'none', ledge: 0.3, thick: 0.1, bare: true, glass: true },
      { from: [13.2, 7.9], to: [14.7, 7.9], look: 'gloss', colour: BODY, under: 'none', ledge: 0.5, thick: 0.5, panel: 400 },
      { from: [18, 7.9], to: [17.7, 14], look: 'concrete', colour: 0xb9b4a8, under: 'solid', ledge: 0.03, panel: 12, rail: 0x7f868c, railLook: 'metal', railHeight: 0.1 }
    ],
    obstacles: [[{ shape: 'sphere', x: 0, y: 0, w: 0.62, d: 0.62, h: 0.62, colour: 0xe04f3f, look: 'gloss' }]],
    covers: [
      {
        // Roof, rear window and windscreen over the drive through the car.
        rect: [8.2, 6.2, 12.9, 9.6],
        clearance: 1.98,
        props: [
          { shape: 'box', x: 10.4, y: 7.9, z: 2.1, w: 3.8, d: 3, h: 0.14, colour: BODY, look: 'gloss' },
          { shape: 'box', x: 12.5, y: 7.9, z: 2, w: 0.5, d: 2.9, h: 0.16, colour: 0x24303a, look: 'glass' }
        ]
      }
    ],
    post: { shape: 'cylinder', w: 0.06, d: 0.06, h: 1.4, colour: 0xc8382e, look: 'gloss' },
    pennants: [0xf2c230, 0xf4f1ea, 0xc8382e, 0x3d5f8c],
    mark: 0xf4f3ee
  },
  props: [
    // The car beside its floor: sides with doors, wheels, seats, steering wheel, pillars, open boot lid, lights.
    ...[6.42, 9.38].flatMap((y): Prop[] => [
      { shape: 'box', x: 10.6, y, z: 0.9, w: 7.6, d: 0.36, h: 0.62, colour: BODY, look: 'gloss' },
      { shape: 'box', x: 10.6, y: y < 8 ? 6.22 : 9.58, z: 1.24, w: 7.4, d: 0.05, h: 0.06, colour: 0xd5dadd, look: 'metal' },
      { shape: 'wheel', x: 7.7, y, w: 1.3, d: 0.4, h: 1.3, colour: 0x22252a },
      { shape: 'wheel', x: 13.3, y, w: 1.3, d: 0.4, h: 1.3, colour: 0x22252a },
      ...[8.6, 10.4, 12.2].map((x): Prop => ({ shape: 'box', x, y, z: 1.5, w: 0.12, d: 0.08, h: 0.62, colour: BODY, look: 'gloss' })),
      { shape: 'box', x: 14.44, y, z: 1.1, w: 0.1, d: 0.3, h: 0.26, colour: 0xfff3c4, look: 'glow' },
      { shape: 'box', x: 6.76, y, z: 1.1, w: 0.1, d: 0.3, h: 0.26, colour: 0xff4a35, look: 'glow' }
    ]),
    { shape: 'cylinder', axis: 'x', x: 12, y: 9, z: 1.86, w: 0.06, d: 0.5, h: 0.5, colour: DARK, look: 'rubber' },
    { shape: 'box', x: 6.9, y: 7.9, z: 2.05, w: 1.6, d: 2.8, h: 0.08, colour: BODY, look: 'gloss' },
    // Skate park beside its bend, road works with barriers round the hole.
    { shape: 'box', x: 14.65, y: 14, w: 0.98, d: 2, h: 0.012, colour: 0x15171a },
    ...[12.7, 15.35].map((y): Prop => ({ shape: 'box', x: 14.55, y, z: 0.4, w: 1.5, d: 0.08, h: 0.2, colour: 0xe8622a, look: 'gloss' })),
    ...[13.85, 15.25].flatMap((x) => [12.7, 15.35].map((y): Prop => ({ shape: 'box', x, y, w: 0.1, d: 0.1, h: 0.62, colour: 0xf4f3ee }))),
    { shape: 'pylon', x: 13.4, y: 12.4, w: 0.5, d: 0.5, h: 0.75, colour: 0xe8622a },
    { shape: 'heap', x: 16.6, y: 12.2, w: 1.5, d: 0.9, h: 0.6, colour: 0x6b5a48, look: 'earth' },
    // Tree on its island, bins, bench, lamp, hydrant, houses' pavement.
    ...group(old, [4.2, 2.4, 6.2, 4.4], [5.6, 11.6], 1.6),
    ...group(old, [8.7, 10.1, 9.95, 10.7], [1.6, 12.6], 1.3),
    ...group(old, [2.9, 10.3, 4.1, 10.7], [5, 14.8], 1.5),
    { shape: 'cylinder', x: 8.3, y: 14.6, w: 0.16, d: 0.16, h: 3.8, colour: 0x3b4248, look: 'metal' },
    { shape: 'sphere', x: 8.3, y: 14.6, z: 3.7, w: 0.6, d: 0.6, h: 0.6, colour: 0xfff1c0, look: 'glow' },
    { shape: 'cylinder', x: 8.2, y: 12.2, w: 0.3, d: 0.3, h: 0.66, colour: 0xc8382e, look: 'gloss' },
    { shape: 'carton', x: 5, y: 4.9, w: 0.9, d: 0.7, h: 0.6, colour: 0xc39a68, rot: 0.3 },
    { shape: 'carton', x: 5.05, y: 4.9, z: 0.6, w: 0.6, d: 0.5, h: 0.4, colour: 0xb58a58, rot: 0.9 },
    { shape: 'cylinder', x: 7.4, y: 4.4, w: 1, d: 1, h: 0.02, colour: 0x43474c, look: 'metal' },
    { shape: 'heap', x: 17, y: 11, w: 1.8, d: 1, h: 0.4, colour: 0xb4682d, look: 'leaves' }
  ]
};
