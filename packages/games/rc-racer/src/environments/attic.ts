import { ATTIC_OLD } from './old/attic';
import { group, legs, pads, row } from './things';
import type { Environment } from './types';

/**
 * Attic: a jump over old books, through the dust, under the dining table, past a globe and over a sea chest. Boxes, suitcases,
 * books and baskets line the way (see docs/design/rc-racer.md §27).
 */
const TABLE = [7.9, 7.55, 11.3, 11.05] as const;
const old = ATTIC_OLD.props;

export const ATTIC: Environment = {
  ...ATTIC_OLD,
  colours: { ...ATTIC_OLD.colours, surfaces: { dust: 0xb0a48e } },
  id: 'attic',
  area: { w: 15, d: 14.8, h: 3.8 },
  tracks: [
    {
      id: 'attic-2',
      width: 1.8,
      gates: 14,
      samplesPerSpan: 4,
      pace: 0.8,
      base: 'floor',
      surfaces: [
        { surface: 'dust', rect: [11.6, 2.8, 14.5, 5.0] },
        { surface: 'dust', rect: [0.6, 10.4, 3.0, 14.3] },
        { surface: 'dust', rect: [4.4, 5.8, 6.6, 9.0] }
      ],
      ramps: [{ sample: 34, length: 1.1, height: 0.14 }],
      // Over the chest.
      profile: [[452, 0], [476, 0.52], [490, 0.52], [514, 0]],
      obstacles: [{ sample: 372, offset: -0.12, radius: 0.28 }],
      pads: [...pads(12, ['turbo', 'spring', 'oil']), ...pads(144, ['rocket', 'turbo', 'spring']), ...pads(340, ['oil', 'rocket', 'turbo'])],
      points: [
        [4.8, 1.6], [5.199, 1.6], [5.599, 1.6], [5.998, 1.6], [6.398, 1.6], [6.797, 1.6], [7.197, 1.6], [7.596, 1.6],
        [7.995, 1.6], [8.395, 1.6], [8.794, 1.6], [9.194, 1.6], [9.593, 1.6], [9.993, 1.6], [10.392, 1.6], [10.791, 1.6],
        [11.191, 1.6], [11.59, 1.6], [11.986, 1.644], [12.361, 1.78], [12.694, 1.999], [12.967, 2.289], [13.165, 2.635], [13.276, 3.018],
        [13.3, 3.416], [13.3, 3.815], [13.25, 4.211], [13.109, 4.584], [12.885, 4.913], [12.59, 5.182], [12.241, 5.374], [11.857, 5.48],
        [11.459, 5.5], [11.059, 5.5], [10.66, 5.5], [10.261, 5.5], [9.861, 5.5], [9.462, 5.5], [9.062, 5.5], [8.663, 5.5],
        [8.263, 5.5], [7.864, 5.5], [7.465, 5.5], [7.065, 5.5], [6.67, 5.555], [6.299, 5.7], [5.972, 5.928], [5.707, 6.226],
        [5.518, 6.577], [5.417, 6.962], [5.4, 7.361], [5.408, 7.76], [5.491, 8.149], [5.663, 8.509], [5.914, 8.818], [6.231, 9.061],
        [6.595, 9.223], [6.986, 9.296], [7.386, 9.3], [7.785, 9.3], [8.185, 9.3], [8.584, 9.3], [8.983, 9.3], [9.383, 9.3],
        [9.782, 9.3], [10.182, 9.3], [10.581, 9.3], [10.981, 9.3], [11.38, 9.3], [11.779, 9.309], [12.168, 9.398], [12.525, 9.574],
        [12.832, 9.828], [13.071, 10.147], [13.229, 10.513], [13.297, 10.906], [13.3, 11.305], [13.288, 11.704], [13.194, 12.091], [13.012, 12.446],
        [12.753, 12.749], [12.431, 12.983], [12.063, 13.136], [11.669, 13.199], [11.27, 13.2], [10.87, 13.2], [10.471, 13.2], [10.072, 13.2],
        [9.672, 13.2], [9.273, 13.2], [8.873, 13.2], [8.474, 13.2], [8.074, 13.2], [7.675, 13.2], [7.276, 13.2], [6.876, 13.2],
        [6.477, 13.2], [6.077, 13.2], [5.678, 13.2], [5.278, 13.2], [4.879, 13.2], [4.479, 13.2], [4.08, 13.2], [3.681, 13.2],
        [3.282, 13.187], [2.894, 13.095], [2.536, 12.92], [2.225, 12.67], [1.976, 12.359], [1.803, 12], [1.712, 11.612], [1.7, 11.213],
        [1.7, 10.813], [1.7, 10.414], [1.7, 10.014], [1.7, 9.615], [1.7, 9.215], [1.7, 8.816], [1.7, 8.417], [1.7, 8.017],
        [1.7, 7.618], [1.7, 7.218], [1.7, 6.819], [1.7, 6.419], [1.7, 6.02], [1.7, 5.621], [1.7, 5.221], [1.7, 4.822],
        [1.7, 4.422], [1.7, 4.023], [1.7, 3.623], [1.702, 3.224], [1.766, 2.831], [1.92, 2.463], [2.156, 2.142], [2.46, 1.884],
        [2.815, 1.704], [3.203, 1.611], [3.602, 1.6], [4.001, 1.6], [4.401, 1.6]
      ]
    }
  ],
  makeshift: {
    border: [
      { shape: 'carton', w: 0.38, d: 0.28, h: 0.22, colours: [0xc49a62, 0xb58750, 0xcaa36d], often: 4 },
      { shape: 'case', w: 0.42, d: 0.17, h: 0.28, colours: [0x8a4a32, 0x4f6a52, 0x3f5672, 0xa8763e], often: 4 },
      { shape: 'pile', w: 0.32, d: 0.22, h: 0.16, colours: [0xffffff], often: 4 },
      { shape: 'books', w: 0.34, d: 0.17, h: 0.21, colours: [0xffffff], often: 2 },
      { shape: 'cylinder', w: 0.26, d: 0.26, h: 0.18, colours: [0xc9a878, 0xb08d5a], look: 'straw', often: 2 },
      { shape: 'box', w: 0.5, d: 0.13, h: 0.14, colours: [0x6f4d2e, 0x8a5a34], look: 'wood', often: 2 },
      { shape: 'cylinder', axis: 'x', w: 0.44, d: 0.18, h: 0.18, colours: [0x9c3f3f, 0x3f5f8c], look: 'carpet', often: 1 }
    ],
    ramp: 'books',
    board: { look: 'boards', colour: 0x9a7448 },
    obstacles: [
      [
        // A globe on its stand.
        { shape: 'cylinder', x: 0, y: 0, w: 0.5, d: 0.5, h: 0.07, colour: 0x5a3c24, look: 'wood' },
        { shape: 'cylinder', x: 0, y: 0, z: 0.06, w: 0.1, d: 0.1, h: 0.18, colour: 0xb98d3f, look: 'metal' },
        { shape: 'sphere', x: 0, y: 0, z: 0.2, w: 0.5, d: 0.5, h: 0.5, colour: 0x4d86ac, look: 'gloss' },
        { shape: 'heap', x: 0.13, y: 0.1, z: 0.47, w: 0.26, d: 0.26, h: 0.2, colour: 0x8f9a4a },
        { shape: 'heap', x: -0.12, y: -0.12, z: 0.42, w: 0.26, d: 0.24, h: 0.2, colour: 0xb09a5a }
      ]
    ],
    covers: [
      {
        rect: TABLE,
        clearance: 0.95,
        props: [
          { shape: 'box', x: 9.6, y: 9.3, z: 1.02, w: 3.4, d: 3.5, h: 0.1, colour: 0x7a4a2c, look: 'wood' },
          { shape: 'box', x: 9.6, y: 7.72, z: 0.95, w: 3.1, d: 0.08, h: 0.1, colour: 0x6f4627, look: 'wood' },
          { shape: 'box', x: 9.6, y: 10.88, z: 0.95, w: 3.1, d: 0.08, h: 0.1, colour: 0x6f4627, look: 'wood' },
          { shape: 'box', x: 9.4, y: 9.2, z: 1.12, w: 2.2, d: 3.52, h: 0.02, colour: 0xe9dcc0, look: 'fabric' },
          { shape: 'pile', x: 8.6, y: 8.4, z: 1.14, w: 0.6, d: 0.45, h: 0.28, colour: 0xffffff },
          { shape: 'cylinder', x: 10.2, y: 9.8, z: 1.14, w: 0.3, d: 0.3, h: 0.1, colour: 0xb98d3f, look: 'metal' },
          { shape: 'cylinder', x: 10.2, y: 9.8, z: 1.2, w: 0.09, d: 0.09, h: 0.4, colour: 0xf4efdc }
        ]
      }
    ],
    post: { shape: 'cylinder', w: 0.06, d: 0.06, h: 1.4, colour: 0x8a5a34, look: 'wood' },
    pennants: [0xb5533c, 0xe9dcc0, 0x5f7f94, 0xc9a24a],
    mark: 0xf0e6cc
  },
  props: [
    ...legs(TABLE, 1.02, 0.15, { colour: 0x6f4627, look: 'wood' }),
    // The chest under the boards.
    { shape: 'box', x: 1.7, y: 7.3, w: 2.6, d: 1.3, h: 0.46, colour: 0x7a4a2c, look: 'wood' },
    { shape: 'box', x: 1.1, y: 7.3, w: 0.12, d: 1.34, h: 0.47, colour: 0xb98d3f, look: 'metal' },
    { shape: 'box', x: 2.3, y: 7.3, w: 0.12, d: 1.34, h: 0.47, colour: 0xb98d3f, look: 'metal' },
    // Lamp, chair, more boxes, frames, a rolled carpet.
    ...group(old, [3.3, 5, 3.9, 5.4], [3.9, 9.9], 2),
    ...group(old, [6.1, 0.1, 6.7, 0.8], [3.85, 4], 1.7),
    ...group(old, [2.8, 5.9, 3.6, 6.7], [7.2, 7.4], 1.2),
    ...group(old, [0, 7.8, 0.9, 8.4], [6.6, 11.3], 1.2),
    { shape: 'cylinder', axis: 'x', x: 8.6, y: 3.55, w: 3, d: 0.6, h: 0.6, colour: 0x9c3f3f, look: 'carpet' },
    { shape: 'cylinder', axis: 'x', x: 8.6, y: 3.55, z: 0.1, w: 3.02, d: 0.4, h: 0.4, colour: 0xd8b48a, look: 'fabric' },
    { shape: 'case', x: 13.6, y: 7.45, w: 1.1, d: 0.42, h: 0.75, colour: 0x4f6a52, rot: 0.2 },
    { shape: 'case', x: 12.5, y: 7.4, w: 0.9, d: 0.36, h: 0.62, colour: 0x8a4a32, rot: -0.1 },
    ...group(old, [2.2, 8.45, 3.9, 8.55], [5.6, 14.66], 1.9),
    { shape: 'window', x: 9.8, y: 14.75, z: 1.3, w: 1.8, d: 0.08, h: 1.5, colour: 0xffeccb, look: 'wood' },
    ...row(4, () => ({ shape: 'box', x: 0.15, y: 14.7, w: 0.24, d: 0.16, h: 3.8, colour: 0x6f4d2e, look: 'wood' }), 4.9, 0),
    ...row(4, () => ({ shape: 'box', x: 14.88, y: 0.2, w: 0.2, d: 0.24, h: 3.8, colour: 0x6f4d2e, look: 'wood' }), 0, 4.6),
    ...row(4, () => ({ shape: 'box', x: 0.12, y: 0.2, w: 0.2, d: 0.24, h: 3.8, colour: 0x6f4d2e, look: 'wood' }), 0, 4.6)
  ]
};
