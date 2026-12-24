import { BUILDING_SITE_OLD } from './old/building-site';
import { group, legs, pads, row } from './things';
import type { Environment } from './types';

/**
 * Building site: under the scaffold, over sand and sheets of plywood, up onto a stack of pallets and off its edge, past a bucket
 * and through gravel. Bricks, sandbags, slabs and planks line the way (see docs/design/rc-racer.md §27).
 */
const SCAFFOLD = [9.4, 0.12, 12.6, 3.08] as const;
const old = BUILDING_SITE_OLD.props;

export const BUILDING_SITE: Environment = {
  ...BUILDING_SITE_OLD,
  id: 'building-site',
  area: { w: 18, d: 17, h: 0 },
  scatter: [
    { kind: 'stone', count: 520, colour: 0xa89a82 },
    { kind: 'grass', count: 110, colour: 0x8d9a58 }
  ],
  tracks: [
    {
      id: 'building-site-2',
      width: 1.8,
      gates: 16,
      samplesPerSpan: 4,
      pace: 0.88,
      base: 'sand',
      surfaces: [
        { surface: 'floor', rect: [2.8, 0.55, 14.6, 2.65] },
        { surface: 'floor', rect: [12.2, 5.35, 15.0, 7.45] },
        { surface: 'gravel', rect: [9.5, 7.3, 11.9, 9.6] },
        { surface: 'floor', rect: [3.4, 14.15, 15.0, 16.25] },
        { surface: 'floor', rect: [5.55, 6.2, 7.65, 9.0] }
      ],
      // Up onto the pallets, off their edge.
      profile: [[340, 0], [360, 0.42], [378, 0.42], [379, 0]],
      obstacles: [{ sample: 428, offset: -0.12, radius: 0.28 }],
      pads: [...pads(18, ['spring', 'turbo', 'rocket']), ...pads(306, ['oil', 'rocket', 'turbo']), ...pads(570, ['turbo', 'oil', 'spring'])],
      points: [
        [4.6, 1.6], [5.001, 1.6], [5.402, 1.6], [5.803, 1.6], [6.204, 1.6], [6.605, 1.6], [7.006, 1.6], [7.407, 1.6],
        [7.808, 1.6], [8.209, 1.6], [8.61, 1.6], [9.011, 1.6], [9.412, 1.6], [9.813, 1.6], [10.214, 1.6], [10.615, 1.6],
        [11.016, 1.6], [11.417, 1.6], [11.818, 1.6], [12.219, 1.6], [12.62, 1.6], [13.021, 1.6], [13.422, 1.6], [13.823, 1.6],
        [14.224, 1.6], [14.625, 1.604], [15.019, 1.676], [15.387, 1.834], [15.711, 2.068], [15.975, 2.369], [16.167, 2.72], [16.276, 3.105],
        [16.3, 3.505], [16.3, 3.906], [16.3, 4.307], [16.3, 4.708], [16.251, 5.105], [16.111, 5.479], [15.887, 5.811], [15.591, 6.081],
        [15.241, 6.274], [14.856, 6.381], [14.456, 6.4], [14.055, 6.4], [13.654, 6.4], [13.253, 6.4], [12.852, 6.4], [12.451, 6.4],
        [12.05, 6.418], [11.664, 6.523], [11.313, 6.716], [11.017, 6.984], [10.792, 7.315], [10.65, 7.689], [10.6, 8.086], [10.6, 8.487],
        [10.624, 8.887], [10.738, 9.27], [10.938, 9.617], [11.213, 9.907], [11.549, 10.125], [11.926, 10.258], [12.324, 10.3], [12.725, 10.3],
        [13.126, 10.3], [13.527, 10.3], [13.928, 10.3], [14.329, 10.3], [14.73, 10.305], [15.122, 10.382], [15.486, 10.549], [15.8, 10.796],
        [16.049, 11.11], [16.216, 11.473], [16.295, 11.866], [16.3, 12.267], [16.3, 12.668], [16.3, 13.069], [16.299, 13.47], [16.239, 13.865],
        [16.093, 14.238], [15.869, 14.569], [15.576, 14.843], [15.231, 15.045], [14.85, 15.166], [14.451, 15.2], [14.05, 15.2], [13.649, 15.2],
        [13.248, 15.2], [12.847, 15.2], [12.446, 15.2], [12.045, 15.2], [11.644, 15.2], [11.243, 15.2], [10.842, 15.2], [10.441, 15.2],
        [10.04, 15.2], [9.639, 15.2], [9.238, 15.2], [8.837, 15.2], [8.436, 15.2], [8.035, 15.2], [7.634, 15.2], [7.233, 15.2],
        [6.832, 15.2], [6.431, 15.2], [6.03, 15.2], [5.629, 15.2], [5.228, 15.2], [4.827, 15.2], [4.426, 15.2], [4.025, 15.2],
        [3.624, 15.2], [3.224, 15.179], [2.838, 15.074], [2.484, 14.886], [2.181, 14.625], [1.943, 14.303], [1.782, 13.937], [1.706, 13.544],
        [1.7, 13.143], [1.7, 12.742], [1.7, 12.341], [1.7, 11.94], [1.701, 11.539], [1.766, 11.144], [1.927, 10.778], [2.174, 10.463],
        [2.491, 10.22], [2.859, 10.062], [3.254, 10.001], [3.655, 10], [4.056, 10], [4.457, 10], [4.858, 10], [5.258, 9.979],
        [5.641, 9.866], [5.985, 9.661], [6.267, 9.377], [6.47, 9.033], [6.581, 8.648], [6.6, 8.248], [6.6, 7.847], [6.6, 7.446],
        [6.6, 7.045], [6.561, 6.647], [6.424, 6.271], [6.199, 5.941], [5.899, 5.676], [5.543, 5.495], [5.152, 5.407], [4.752, 5.4],
        [4.351, 5.4], [3.95, 5.4], [3.549, 5.4], [3.148, 5.393], [2.758, 5.305], [2.401, 5.124], [2.101, 4.859], [1.876, 4.529],
        [1.739, 4.153], [1.7, 3.755], [1.7, 3.354], [1.707, 2.953], [1.799, 2.564], [1.99, 2.213], [2.268, 1.925], [2.611, 1.72],
        [2.997, 1.614], [3.397, 1.6], [3.798, 1.6], [4.199, 1.6]
      ]
    }
  ],
  makeshift: {
    border: [
      { shape: 'box', w: 0.3, d: 0.15, h: 0.12, colours: [0xb5533c, 0xa84a35], look: 'brick', often: 5 },
      { shape: 'box', w: 0.3, d: 0.15, h: 0.24, colours: [0xb5533c, 0xc2654a], look: 'brick', often: 2 },
      { shape: 'sack', w: 0.42, d: 0.24, h: 0.17, colours: [0xc9b78f, 0xb8a67c], often: 4 },
      { shape: 'box', w: 0.34, d: 0.2, h: 0.13, colours: [0xb9b4a8, 0xa5a199], look: 'concrete', often: 3 },
      { shape: 'box', w: 0.6, d: 0.14, h: 0.14, colours: [0xb58f5c, 0xa67f4c], look: 'wood', often: 2 },
      { shape: 'cylinder', axis: 'x', w: 0.44, d: 0.17, h: 0.17, colours: [0xd4d7d8, 0xd0632f], look: 'concrete', often: 2 },
      { shape: 'cylinder', w: 0.22, d: 0.22, h: 0.22, colours: [0x2c2f34, 0xe3a81c], look: 'gloss', often: 1 },
      { shape: 'pylon', w: 0.24, d: 0.24, h: 0.34, colours: [0xe8622a], often: 1 }
    ],
    board: { look: 'boards', colour: 0xb08a58 },
    obstacles: [
      [
        { shape: 'cylinder', x: 0, y: 0, w: 0.5, d: 0.5, h: 0.46, colour: 0x2c2f34, look: 'gloss' },
        { shape: 'cylinder', x: 0, y: 0, z: 0.44, w: 0.54, d: 0.54, h: 0.05, colour: 0x3b4046, look: 'gloss' },
        { shape: 'cylinder', x: 0, y: 0, z: 0.47, w: 0.44, d: 0.44, h: 0.03, colour: 0xb9b4a8, look: 'concrete' },
        { shape: 'box', x: 0.08, y: 0.05, z: 0.42, w: 0.05, d: 0.04, h: 0.55, colour: 0x8f6a44, look: 'wood', rot: 0.4 }
      ]
    ],
    covers: [
      {
        rect: SCAFFOLD,
        clearance: 0.95,
        props: [
          ...row(6, () => ({ shape: 'box', x: 11, y: 0.37, z: 0.98, w: 3.5, d: 0.46, h: 0.06, colour: 0xb58f5c, look: 'boards' }), 0, 0.49),
          ...row(2, () => ({ shape: 'cylinder', axis: 'x', x: 11, y: 0.22, z: 1.75, w: 3.4, d: 0.07, h: 0.07, colour: 0xb9bfc4, look: 'metal' }), 0, 2.76),
          ...row(2, () => ({ shape: 'cylinder', axis: 'y', x: 9.5, y: 1.6, z: 1.75, w: 0.07, d: 2.9, h: 0.07, colour: 0xb9bfc4, look: 'metal' }), 3, 0),
          { shape: 'box', x: 10.3, y: 2, z: 1.05, w: 0.7, d: 0.5, h: 0.4, colour: 0xb5533c, look: 'brick' },
          { shape: 'cylinder', x: 11.7, y: 1, z: 1.05, w: 0.4, d: 0.4, h: 0.36, colour: 0xe3a81c, look: 'gloss' }
        ]
      }
    ],
    post: { shape: 'box', w: 0.08, d: 0.08, h: 1.4, colour: 0xc79a63, look: 'wood' },
    pennants: [0xd23c3c, 0xf4f1ea],
    mark: 0xf26a2e
  },
  props: [
    ...legs(SCAFFOLD, 2.3, 0.1, { colour: 0xb9bfc4, look: 'metal' }),
    // Digger, mixer, cable drum, pipes and pallet from the yard.
    ...group(old, [6.7, 7.4, 9.8, 8.8], [6.1, 12.65], 1.4),
    ...group(old, [5.5, 8.7, 6.4, 9.6], [9.0, 12.7], 1.7),
    ...group(old, [2.6, 5, 3.8, 6.2], [12.6, 12.75], 1.5),
    ...group(old, [5.6, 2.9, 7.2, 3.5], [13.2, 4.15], 1.6),
    ...group(old, [3.8, 2.7, 5.2, 3.9], [9.4, 4.4], 1.5),
    { shape: 'heap', x: 3.5, y: 7.65, w: 2.4, d: 1.7, h: 1, colour: 0xc0a068, look: 'sand' },
    { shape: 'cylinder', x: 3.3, y: 7.6, z: 0.7, w: 0.07, d: 0.07, h: 1.3, colour: 0x8f6a44, look: 'wood' },
    { shape: 'heap', x: 14.3, y: 8.35, w: 2.2, d: 1.2, h: 0.75, colour: 0x9d9a94, look: 'gravel' },
    ...row(4, (i) => ({ shape: 'box', x: 8.6 + (i % 2) * 0.05, y: 8.4, z: i * 0.12, w: 0.5, d: 3, h: 0.1, colour: 0xb58f5c, look: 'wood' }), 0, 0),
    { shape: 'pylon', x: 8.5, y: 6, w: 0.5, d: 0.5, h: 0.75, colour: 0xe8622a },
    { shape: 'pylon', x: 17.5, y: 8.3, w: 0.5, d: 0.5, h: 0.75, colour: 0xe8622a },
    { shape: 'pylon', x: 0.5, y: 7.6, w: 0.5, d: 0.5, h: 0.75, colour: 0xe8622a }
  ]
};
