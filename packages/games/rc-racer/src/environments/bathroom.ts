import { BATHROOM_OLD } from './old/bathroom';
import { group, legs, pads, row } from './things';
import type { Environment } from './types';

/**
 * Bathroom: over a bath board on slippery tiles, past the rubber duck, up a bridge of bath boards, over the mat, through a puddle
 * and under the wash stand. Towels, bottles, sponges and paper rolls line the way (see docs/design/rc-racer.md §27).
 */
const STAND = [13.35, 4.3, 16.25, 7.7] as const;

export const BATHROOM: Environment = {
  ...BATHROOM_OLD,
  id: 'bathroom',
  area: { w: 16.5, d: 13, h: 4 },
  tracks: [
    {
      id: 'bathroom-2',
      width: 1.7,
      gates: 14,
      samplesPerSpan: 4,
      pace: 0.8,
      base: 'tiles',
      surfaces: [
        { surface: 'carpet', rect: [6.9, 3.9, 9.7, 5.9] },
        { surface: 'water', rect: [11.4, 10.6, 13.2, 12.2] },
        { surface: 'water', rect: [0.8, 8.0, 2.2, 9.3] }
      ],
      ramps: [{ sample: 52, length: 1.1, height: 0.14 }],
      profile: [[236, 0], [254, 0.36], [262, 0.36], [280, 0]],
      obstacles: [{ sample: 140, offset: 0.1, radius: 0.27 }],
      pads: [...pads(14, ['turbo', 'spring', 'rocket'], 0.47), ...pads(200, ['oil', 'turbo', 'spring'], 0.47), ...pads(364, ['rocket', 'oil', 'turbo'], 0.47)],
      points: [
        [11.8, 1.5], [11.401, 1.5], [11.002, 1.5], [10.603, 1.5], [10.204, 1.5], [9.805, 1.5], [9.406, 1.5], [9.007, 1.5],
        [8.608, 1.5], [8.209, 1.5], [7.81, 1.5], [7.411, 1.5], [7.012, 1.5], [6.613, 1.5], [6.214, 1.5], [5.815, 1.5],
        [5.416, 1.5], [5.017, 1.5], [4.618, 1.5], [4.219, 1.5], [3.82, 1.5], [3.421, 1.5], [3.023, 1.51], [2.636, 1.603],
        [2.284, 1.788], [1.988, 2.055], [1.768, 2.386], [1.636, 2.762], [1.6, 3.158], [1.6, 3.557], [1.6, 3.956], [1.6, 4.355],
        [1.6, 4.754], [1.6, 5.153], [1.6, 5.552], [1.6, 5.951], [1.6, 6.35], [1.6, 6.749], [1.6, 7.148], [1.6, 7.547],
        [1.6, 7.946], [1.6, 8.345], [1.6, 8.744], [1.6, 9.143], [1.6, 9.542], [1.606, 9.941], [1.69, 10.33], [1.868, 10.686],
        [2.128, 10.987], [2.454, 11.215], [2.826, 11.356], [3.222, 11.4], [3.621, 11.4], [4.02, 11.4], [4.419, 11.4], [4.817, 11.385],
        [5.202, 11.283], [5.549, 11.088], [5.837, 10.814], [6.049, 10.478], [6.172, 10.099], [6.2, 9.702], [6.2, 9.303], [6.2, 8.904],
        [6.2, 8.505], [6.2, 8.106], [6.2, 7.707], [6.2, 7.308], [6.2, 6.909], [6.2, 6.51], [6.247, 6.115], [6.39, 5.743],
        [6.621, 5.419], [6.924, 5.161], [7.281, 4.986], [7.671, 4.905], [8.07, 4.9], [8.469, 4.9], [8.868, 4.901], [9.26, 4.968],
        [9.624, 5.129], [9.937, 5.374], [10.18, 5.69], [10.337, 6.055], [10.399, 6.449], [10.4, 6.848], [10.4, 7.247], [10.4, 7.646],
        [10.4, 8.045], [10.4, 8.443], [10.4, 8.842], [10.4, 9.241], [10.4, 9.64], [10.418, 10.039], [10.526, 10.422], [10.725, 10.766],
        [11.003, 11.051], [11.342, 11.259], [11.723, 11.376], [12.12, 11.4], [12.519, 11.4], [12.918, 11.4], [13.317, 11.396], [13.708, 11.322],
        [14.071, 11.16], [14.387, 10.917], [14.637, 10.608], [14.809, 10.248], [14.893, 9.859], [14.9, 9.46], [14.9, 9.061], [14.9, 8.662],
        [14.9, 8.263], [14.9, 7.864], [14.9, 7.465], [14.9, 7.066], [14.9, 6.667], [14.9, 6.268], [14.9, 5.87], [14.9, 5.471],
        [14.9, 5.072], [14.9, 4.673], [14.9, 4.274], [14.9, 3.875], [14.9, 3.476], [14.9, 3.077], [14.845, 2.683], [14.694, 2.314],
        [14.457, 1.995], [14.148, 1.743], [13.787, 1.576], [13.396, 1.503], [12.997, 1.5], [12.598, 1.5], [12.199, 1.5]
      ]
    }
  ],
  makeshift: {
    border: [
      { shape: 'towel', w: 0.36, d: 0.24, h: 0.2, colours: [0xffffff], often: 4 },
      { shape: 'bottle', w: 0.15, d: 0.13, h: 0.32, colours: [0x5aa469, 0xd9534f, 0x7b5ea7, 0x3f7fc0], often: 4 },
      { shape: 'bottle', w: 0.18, d: 0.14, h: 0.24, colours: [0xf0a03c, 0x3aa6a0, 0xe06a8f], often: 3 },
      { shape: 'roll', w: 0.22, d: 0.22, h: 0.2, colours: [0xf8f6f0], often: 4 },
      { shape: 'box', w: 0.28, d: 0.18, h: 0.13, colours: [0xf2cf45, 0x7fc4a0, 0xf08fa0], look: 'fabric', often: 3 },
      { shape: 'box', w: 0.22, d: 0.15, h: 0.1, colours: [0xf3d9e0, 0xd8ecd8], look: 'gloss', often: 2 },
      { shape: 'duck', w: 0.24, d: 0.2, h: 0.24, colours: [0xf4d03f], often: 1 }
    ],
    board: { look: 'wood', colour: 0xc99a60 },
    obstacles: [[{ shape: 'duck', x: 0, y: 0, w: 0.58, d: 0.5, h: 0.6, colour: 0xf4d03f, rot: 0.6 }]],
    covers: [
      {
        rect: STAND,
        clearance: 0.95,
        props: [
          // Shelf, basin with rim and water, tap, tooth mug.
          { shape: 'box', x: 14.8, y: 6, z: 0.95, w: 2.9, d: 3.4, h: 0.14, colour: 0xb98d5e, look: 'wood' },
          { shape: 'cylinder', x: 14.7, y: 6.1, z: 1.07, w: 1.9, d: 1.9, h: 0.5, colour: 0xf7f7f5, look: 'gloss' },
          { shape: 'cylinder', x: 14.7, y: 6.1, z: 1.55, w: 1.6, d: 1.6, h: 0.03, colour: 0x9fd3e6, look: 'water' },
          { shape: 'cylinder', x: 15.9, y: 6.1, z: 1.07, w: 0.1, d: 0.1, h: 1, colour: 0xd5dadd, look: 'metal' },
          { shape: 'cylinder', axis: 'x', x: 15.6, y: 6.1, z: 1.98, w: 0.7, d: 0.09, h: 0.09, colour: 0xd5dadd, look: 'metal' },
          { shape: 'bottle', x: 13.8, y: 4.7, z: 1.08, w: 0.26, d: 0.2, h: 0.6, colour: 0x3aa6a0 },
          { shape: 'cylinder', x: 14.4, y: 4.65, z: 1.08, w: 0.24, d: 0.24, h: 0.32, colour: 0xe06a8f, look: 'gloss' }
        ]
      }
    ],
    post: { shape: 'cylinder', w: 0.07, d: 0.07, h: 1.4, colour: 0xe06a8f, look: 'gloss' },
    pennants: [0x7fb7d9, 0xf4f1ea, 0xe58f65, 0x8a6fb0, 0x7fbf9a],
    mark: 0x3b6f86
  },
  props: [
    ...legs(STAND, 0.95, 0.12, { colour: 0x8f6a44, look: 'wood' }),
    // Bathtub: shell, water, foam, tap.
    { shape: 'box', x: 12.45, y: 7.6, w: 1.5, d: 3.6, h: 1.05, colour: 0xf7f7f5, look: 'gloss' },
    { shape: 'box', x: 12.45, y: 7.6, z: 1.04, w: 1.2, d: 3.2, h: 0.03, colour: 0x9fd3e6, look: 'water' },
    ...row(5, (i) => ({ shape: 'sphere', x: 12.2 + (i % 2) * 0.4, y: 6.3, z: 0.95, w: 0.4 - i * 0.04, d: 0.4 - i * 0.04, h: 0.4 - i * 0.04, colour: 0xffffff }), 0, 0.5),
    { shape: 'cylinder', x: 12.45, y: 9.2, z: 1, w: 0.09, d: 0.09, h: 0.6, colour: 0xd5dadd, look: 'metal' },
    { shape: 'cylinder', axis: 'y', x: 12.45, y: 9, z: 1.52, w: 0.08, d: 0.44, h: 0.08, colour: 0xd5dadd, look: 'metal' },
    // Toilet, laundry basket, towels, bathroom scales, bottles.
    ...group(BATHROOM_OLD.props, [6.35, 0.2, 6.95, 0.7], [3.9, 8.8], 2),
    { shape: 'cylinder', x: 3.9, y: 6.2, w: 0.95, d: 0.95, h: 1.15, colour: 0xc9a878, look: 'straw' },
    { shape: 'cylinder', x: 3.9, y: 6.2, z: 1.15, w: 1.02, d: 1.02, h: 0.1, colour: 0xb5946a, look: 'straw' },
    { shape: 'towel', x: 3.9, y: 4.3, w: 1.1, d: 0.8, h: 0.56, colour: 0xffffff },
    { shape: 'box', x: 8.3, y: 7.8, w: 1.1, d: 1.1, h: 0.14, colour: 0xf1f3f4, look: 'gloss' },
    { shape: 'box', x: 8.3, y: 8.15, z: 0.14, w: 0.5, d: 0.2, h: 0.02, colour: 0x24272b, look: 'glass' },
    { shape: 'bottle', x: 7.9, y: 10.2, w: 0.34, d: 0.26, h: 0.8, colour: 0x5aa469 },
    { shape: 'bottle', x: 8.4, y: 10.5, w: 0.3, d: 0.24, h: 0.66, colour: 0xd9534f },
    { shape: 'bottle', x: 8.75, y: 10, w: 0.28, d: 0.24, h: 0.72, colour: 0x7b5ea7 },
    { shape: 'roll', x: 8.1, y: 11.5, w: 0.5, d: 0.5, h: 0.46, colour: 0xf8f6f0 },
    { shape: 'roll', x: 8.6, y: 11.6, w: 0.5, d: 0.5, h: 0.46, colour: 0xf8f6f0 },
    { shape: 'roll', x: 8.35, y: 11.55, z: 0.46, w: 0.5, d: 0.5, h: 0.46, colour: 0xf8f6f0 },
    { shape: 'bottle', x: 6.6, y: 3.1, w: 0.26, d: 0.2, h: 0.5, colour: 0xf0a03c },
    // Mirror, windows, door.
    { shape: 'box', x: 16.46, y: 6.1, z: 2.1, w: 0.04, d: 1.9, h: 1.5, colour: 0xbfd4dc, look: 'glass' },
    { shape: 'window', x: 5, y: 12.96, z: 1.8, w: 2, d: 0.08, h: 1.6, colour: 0xeef8fd, look: 'gloss' },
    { shape: 'window', x: 0.04, y: 6.4, z: 1.8, w: 0.08, d: 2, h: 1.6, colour: 0xeef8fd, look: 'gloss' },
    { shape: 'box', x: 9.4, y: 12.97, w: 1.8, d: 0.06, h: 3.4, colour: 0xf4f1ea, look: 'wood' },
    { shape: 'sphere', x: 8.7, y: 12.9, z: 1.6, w: 0.13, d: 0.13, h: 0.13, colour: 0xd8b24a, look: 'gloss' }
  ]
};
