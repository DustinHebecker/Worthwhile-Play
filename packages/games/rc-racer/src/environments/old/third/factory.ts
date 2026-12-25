import { layTrack } from '../../../plan';
import { FACTORY_BORDER } from '../../borders';
import { FACTORY_OLD } from '../factory';
import { group, row } from '../../things';
import type { Environment, Prop } from '../../types';

/**
 * The layout of 2026-12-24, kept for races saved there; never offered for new races.
 * Factory, an adventure above the vat: along a conveyor belt, up the ramp to the catwalk with nothing at the sides, over the gap
 * above the vat, down round the steel coil, through the press, under the catwalk across a belt that pulls to the side and off the
 * loading ramp (see docs/design/rc-racer.md §29).
 */
const PRESS = [5.6, 0.12, 8.6, 3.28] as const;
const old = FACTORY_OLD.props;

export const FACTORY_THIRD: Environment = {
  ...FACTORY_OLD,
  id: 'factory-third',
  area: { w: 23, d: 16.4, h: 5.4 },
  tracks: [
    { legacy: true, ...layTrack({
      id: 'factory-3',
      width: 1.8,
      gates: 20,
      pace: 0.84,
      base: 'floor',
      layered: true,
      start: [5.2, 14.6],
      corners: [
        [21.1, 14.6, 1.9],
        [21.1, 8.3, 1.9],
        [2.1, 8.3, 1.9],
        [2.1, 1.7, 1.9],
        [13.4, 1.7, 1.9],
        [13.4, 11.4, 1.5],
        [2.1, 11.4, 1.5],
        [2.1, 14.6, 1.5]
      ],
      belts: [
        { rect: [7.8, 13.72, 11, 15.48], v: [1.5, 0] },
        { rect: [12.52, 4, 14.28, 6], v: [-0.8, 0] }
      ],
      heights: [
        [[19, 8.3], 0], [[14.9, 8.3], 1.02], [[10, 8.3], 1.02], [[9.2, 8.3], 1.14], [[9.2, 8.3], 0], [[8.2, 8.3], 0], [[8.2, 8.3], 0.9], [[4.4, 8.3], 0.9], [[2.1, 3.9], 0],
        [[11.2, 11.4], 0], [[9, 11.4], 0.5], [[7.2, 11.4], 0.5], [[7.2, 11.4], 0]
      ],
      open: [[[15, 8.3], [5, 8.3], 0]],
      pits: [[[9.1, 8.3], [8.2, 8.3]]],
      banks: [[[4.4, 8.3], [2.1, 5.6], -0.45]],
      floors: [[[11.2, 11.4], [7.1, 11.4], 'floor']],
      obstacles: [[[13.4, 14.6], 0.12, 0.28]],
      pads: [[[16.4, 14.6], 'spring', 'turbo', 'oil'], [[12, 8.3], 'rocket', 'turbo', 'spikes'], [[4.6, 1.7], 'tape', 'rocket', 'turbo'], [[8.2, 11.4], 'turbo', 'bumper', 'fan']]
    }) }
  ],
  makeshift: {
    border: FACTORY_BORDER,
    decks: [
      { from: [19, 8.3], to: [15, 8.3], look: 'metal', colour: 0xa3adb2, under: 'posts', post: 0xf0c030, postLook: 'gloss', ledge: 0.06, thick: 0.08, panel: 6, rail: 0xf0c030, railHeight: 0.12 },
      { from: [15, 8.3], to: [9.1, 8.3], look: 'metal', colour: 0x8a949a, under: 'posts', post: 0xf0c030, postLook: 'gloss', ledge: 0.02, thick: 0.08, panel: 4, glass: true },
      { from: [8.2, 8.3], to: [4.4, 8.3], look: 'metal', colour: 0x8a949a, under: 'posts', post: 0xf0c030, postLook: 'gloss', ledge: 0.02, thick: 0.08, panel: 4 },
      { from: [4.4, 8.3], to: [2.1, 3.9], look: 'metal', colour: 0xb9c2c8, under: 'solid', ledge: 0.04, panel: 400, rail: 0x7f8a90, railLook: 'metal', railHeight: 0.22 },
      { from: [11.2, 11.4], to: [9, 11.4], look: 'metal', colour: 0xa3adb2, under: 'posts', ledge: 0.06, thick: 0.06, panel: 6 },
      { from: [9, 11.4], to: [7.1, 11.4], look: 'concrete', colour: 0x8f9599, under: 'prop' }
    ],
    obstacles: [
      [
        { shape: 'barrel', x: 0, y: 0, w: 0.54, d: 0.54, h: 0.74, colour: 0xb8402f },
        { shape: 'gear', x: 0, y: 0, z: 0.74, w: 0.42, d: 0.42, h: 0.1, colour: 0xb08d4a }
      ]
    ],
    covers: [
      {
        // The press over the road: ram, frame, warning bands, lamps.
        rect: PRESS,
        clearance: 0.98,
        props: [
          { shape: 'box', x: 7.1, y: 1.7, z: 1.7, w: 3, d: 3.1, h: 1.2, colour: 0x4d6a80, look: 'gloss' },
          { shape: 'box', x: 7.1, y: 1.7, z: 0.98, w: 2, d: 1.7, h: 0.3, colour: 0x8d979d, look: 'metal' },
          { shape: 'cylinder', x: 7.1, y: 1.7, z: 1.26, w: 0.7, d: 0.7, h: 0.5, colour: 0xc9d1d5, look: 'metal' },
          { shape: 'box', x: 5.58, y: 1.7, z: 1.7, w: 0.03, d: 3, h: 0.18, colour: 0xf0c030 },
          { shape: 'box', x: 8.62, y: 1.7, z: 1.7, w: 0.03, d: 3, h: 0.18, colour: 0xf0c030 },
          { shape: 'sphere', x: 5.58, y: 0.8, z: 2.2, w: 0.24, d: 0.24, h: 0.24, colour: 0x7dff9a, look: 'glow' },
          { shape: 'sphere', x: 5.58, y: 1.2, z: 2.2, w: 0.24, d: 0.24, h: 0.24, colour: 0xff5a3c, look: 'glow' }
        ]
      }
    ],
    post: { shape: 'cylinder', w: 0.07, d: 0.07, h: 1.4, colour: 0xf0c030, look: 'gloss' },
    pennants: [0xf0c030, 0x2f363b],
    mark: 0xf5c832
  },
  props: [
    // The vat under the catwalk: walls and a glowing green bath.
    { shape: 'box', x: 8.4, y: 8.3, w: 5.4, d: 2.9, h: 0.34, colour: 0x5f6a70, look: 'metal' },
    { shape: 'box', x: 8.4, y: 8.3, w: 5.1, d: 2.6, h: 0.36, colour: 0x6fdc5a, look: 'glow' },
    ...row(6, (i) => ({ shape: 'sphere', x: 6.4 + (i % 2) * 0.2, y: 7.5 + ((i * 5) % 4) * 0.5, z: 0.24, w: 0.2 + (i % 3) * 0.08, d: 0.2, h: 0.2, colour: 0xa8f28f, look: 'glow' }), 0.8, 0),
    // Legs of the press, the loading dock.
    ...row(2, () => ({ shape: 'box', x: 7.1, y: 0.24, w: 3, d: 0.24, h: 1.72, colour: 0x3e566a, look: 'gloss' }), 0, 2.92),
    { shape: 'box', x: 8.1, y: 11.4, w: 1.98, d: 2.1, h: 0.48, colour: 0x8f9599, look: 'concrete' },
    { shape: 'box', x: 7.13, y: 11.4, z: 0.3, w: 0.04, d: 2.1, h: 0.14, colour: 0xf0c030, look: 'gloss' },
    // Robot arm, gears, drums, crates.
    ...group(old, [7, 6.4, 8.5, 6.8], [17.4, 11.6], 1.8),
    ...group(old, [4.5, 2.4, 6.2, 3.7], [6.4, 5.2], 1.6),
    ...group(old, [0.9, 7.9, 2.2, 9.4], [17.6, 4.6], 1.5),
    ...group(old, [2.7, 8.3, 3.9, 9.3], [20.6, 4], 1.7),
    ...group(old, [2.7, 8.3, 3.9, 9.3], [16.6, 2], 1.4),
    ...group(old, [6.5, 4, 7.9, 5.2], [10.4, 4.6], 1.4),
    // Pipes, windows and the roller door on the walls.
    { shape: 'cylinder', axis: 'x', x: 11.5, y: 16.15, z: 3.2, w: 22.6, d: 0.4, h: 0.4, colour: 0x7f98a5, look: 'metal' },
    { shape: 'cylinder', axis: 'x', x: 11.5, y: 16.22, z: 3.8, w: 22.6, d: 0.22, h: 0.22, colour: 0xb8402f, look: 'gloss' },
    ...row(6, () => ({ shape: 'cylinder', axis: 'x', x: 2, y: 16.12, z: 3.14, w: 0.16, d: 0.52, h: 0.52, colour: 0x6a7f8b, look: 'metal' }), 3.8, 0),
    ...row(3, () => ({ shape: 'window', x: 0.05, y: 3, z: 2.8, w: 0.08, d: 2.6, h: 1.4, colour: 0xe8f4fa, look: 'metal' }), 0, 4.8),
    { shape: 'box', x: 22.95, y: 5, w: 0.06, d: 4, h: 3.8, colour: 0xa3adb2, look: 'metal' },
    ...row(10, () => ({ shape: 'box', x: 22.9, y: 5, w: 0.05, d: 4, h: 0.05, colour: 0x7f8a90, look: 'metal' }), 0, 0).map((p, i): Prop => ({ ...p, z: 0.3 + i * 0.36 })),
    ...row(2, () => ({ shape: 'box', x: 22.88, y: 2.9, w: 0.18, d: 0.18, h: 4, colour: 0xf0c030, look: 'gloss' }), 0, 4.2)
  ]
};
