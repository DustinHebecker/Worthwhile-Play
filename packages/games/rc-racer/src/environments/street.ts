import { STREET_OLD } from './old/street';
import { group, pads, row } from './things';
import type { Environment } from './types';

/**
 * Street: up a plank onto the kerb and off its far end, through a puddle, all the way under a parked car, past a lost football
 * and over wet leaves. Boxes, kerb stones, cans, cones and crates line the way (see docs/design/rc-racer.md §27).
 */
const CAR = [6.6, 11.75, 13.4, 14.95] as const;
const old = STREET_OLD.props;

export const STREET: Environment = {
  ...STREET_OLD,
  id: 'street',
  area: { w: 20, d: 15.4, h: 0 },
  scatter: [{ kind: 'leaf', count: 420, colour: 0xc46a28 }],
  tracks: [
    {
      id: 'street-2',
      width: 1.9,
      gates: 16,
      samplesPerSpan: 4,
      pace: 0.82,
      base: 'floor',
      surfaces: [
        { surface: 'water', rect: [6.5, 7.0, 8.3, 8.5] },
        { surface: 'leaves', rect: [11.1, 5.8, 13.4, 8.5] }
      ],
      // Up the kerb, off its end.
      profile: [[28, 0], [42, 0.26], [70, 0.26], [71, 0]],
      obstacles: [{ sample: 446, offset: 0.12, radius: 0.3 }],
      pads: [...pads(12, ['turbo', 'rocket', 'spring'], 0.55), ...pads(268, ['spring', 'oil', 'turbo'], 0.55), ...pads(540, ['rocket', 'turbo', 'oil'], 0.55)],
      points: [
        [15.2, 1.7], [14.8, 1.7], [14.399, 1.7], [13.999, 1.7], [13.598, 1.7], [13.198, 1.7], [12.797, 1.7], [12.397, 1.7],
        [11.996, 1.7], [11.596, 1.7], [11.195, 1.7], [10.795, 1.7], [10.394, 1.7], [9.994, 1.7], [9.593, 1.7], [9.193, 1.7],
        [8.792, 1.7], [8.392, 1.7], [7.991, 1.7], [7.591, 1.7], [7.19, 1.7], [6.79, 1.7], [6.389, 1.7], [5.989, 1.7],
        [5.588, 1.7], [5.188, 1.7], [4.787, 1.7], [4.387, 1.7], [3.986, 1.7], [3.586, 1.7], [3.187, 1.729], [2.806, 1.848],
        [2.463, 2.053], [2.177, 2.333], [1.964, 2.671], [1.837, 3.05], [1.8, 3.447], [1.8, 3.848], [1.801, 4.248], [1.859, 4.644],
        [2.008, 5.015], [2.239, 5.34], [2.54, 5.603], [2.894, 5.788], [3.282, 5.886], [3.682, 5.9], [4.082, 5.9], [4.483, 5.9],
        [4.883, 5.9], [5.284, 5.9], [5.684, 5.9], [6.083, 5.925], [6.464, 6.044], [6.804, 6.254], [7.081, 6.542], [7.279, 6.889],
        [7.384, 7.275], [7.4, 7.674], [7.39, 8.074], [7.298, 8.463], [7.112, 8.816], [6.844, 9.113], [6.511, 9.333], [6.134, 9.465],
        [5.736, 9.5], [5.335, 9.5], [4.935, 9.5], [4.534, 9.5], [4.134, 9.5], [3.733, 9.5], [3.333, 9.501], [2.939, 9.568],
        [2.574, 9.73], [2.26, 9.977], [2.017, 10.295], [1.861, 10.662], [1.801, 11.057], [1.8, 11.458], [1.82, 11.857], [1.926, 12.242],
        [2.119, 12.592], [2.389, 12.887], [2.72, 13.111], [3.094, 13.251], [3.491, 13.3], [3.891, 13.3], [4.292, 13.3], [4.692, 13.3],
        [5.093, 13.3], [5.493, 13.3], [5.894, 13.3], [6.294, 13.3], [6.695, 13.3], [7.095, 13.3], [7.496, 13.3], [7.896, 13.3],
        [8.297, 13.3], [8.697, 13.3], [9.098, 13.3], [9.498, 13.3], [9.899, 13.3], [10.299, 13.3], [10.7, 13.3], [11.1, 13.3],
        [11.501, 13.3], [11.901, 13.3], [12.302, 13.3], [12.702, 13.3], [13.103, 13.3], [13.503, 13.3], [13.904, 13.3], [14.304, 13.3],
        [14.705, 13.3], [15.105, 13.3], [15.506, 13.3], [15.906, 13.3], [16.307, 13.297], [16.702, 13.236], [17.077, 13.098], [17.417, 12.887],
        [17.708, 12.614], [17.939, 12.287], [18.101, 11.922], [18.187, 11.531], [18.2, 11.131], [18.192, 10.731], [18.115, 10.339], [17.958, 9.971],
        [17.727, 9.645], [17.432, 9.374], [17.088, 9.171], [16.709, 9.045], [16.312, 9], [15.911, 9], [15.511, 9], [15.11, 9],
        [14.71, 9], [14.309, 9], [13.909, 9], [13.512, 8.955], [13.136, 8.819], [12.803, 8.598], [12.53, 8.306], [12.333, 7.959],
        [12.222, 7.575], [12.2, 7.176], [12.205, 6.775], [12.281, 6.383], [12.446, 6.019], [12.692, 5.704], [13.004, 5.455], [13.366, 5.286],
        [13.758, 5.206], [14.158, 5.2], [14.559, 5.2], [14.959, 5.2], [15.36, 5.2], [15.76, 5.2], [16.161, 5.2], [16.561, 5.2],
        [16.958, 5.159], [17.334, 5.022], [17.663, 4.796], [17.926, 4.495], [18.106, 4.139], [18.193, 3.749], [18.2, 3.349], [18.179, 2.949],
        [18.06, 2.568], [17.846, 2.232], [17.549, 1.964], [17.193, 1.783], [16.802, 1.703], [16.401, 1.7], [16.001, 1.7], [15.6, 1.7]
      ]
    }
  ],
  makeshift: {
    border: [
      { shape: 'carton', w: 0.38, d: 0.26, h: 0.2, colours: [0xc39a68, 0xb58a58, 0xd6b98a], often: 5 },
      { shape: 'box', w: 0.42, d: 0.16, h: 0.15, colours: [0xb9b4a8, 0xc9c5ba], look: 'concrete', often: 4 },
      { shape: 'cylinder', w: 0.16, d: 0.16, h: 0.2, colours: [0xc8382e, 0x3f7a54, 0xb9bfc4], look: 'metal', often: 3 },
      { shape: 'pylon', w: 0.24, d: 0.24, h: 0.34, colours: [0xe8622a], often: 2 },
      { shape: 'box', w: 0.4, d: 0.28, h: 0.2, colours: [0x3d5f8c, 0xc8382e, 0x3f7a54], look: 'gloss', often: 2 },
      { shape: 'box', w: 0.3, d: 0.15, h: 0.13, colours: [0xb5654a], look: 'brick', often: 2 },
      { shape: 'heap', w: 0.3, d: 0.26, h: 0.14, colours: [0xb4682d], look: 'leaves', often: 1 }
    ],
    raised: [{ from: 28, to: 42, by: 'board' }, { from: 42, to: 70, by: 'none' }],
    board: { look: 'wood', colour: 0xb08a58 },
    obstacles: [[{ shape: 'sphere', x: 0, y: 0, w: 0.62, d: 0.62, h: 0.62, colour: 0xe04f3f, look: 'gloss' }]],
    covers: [
      {
        rect: CAR,
        clearance: 0.9,
        props: [
          // The car: floor, body, bonnet, cabin with roof and pillars, lights, bumpers.
          { shape: 'box', x: 10, y: 13.35, z: 0.9, w: 6.6, d: 2.7, h: 0.1, colour: 0x2b2e33, look: 'rubber' },
          { shape: 'box', x: 10, y: 13.35, z: 0.98, w: 6.8, d: 3, h: 0.7, colour: 0x3f6f9f, look: 'gloss' },
          { shape: 'box', x: 10, y: 13.35, z: 1.64, w: 6.4, d: 2.86, h: 0.2, colour: 0x3f6f9f, look: 'gloss' },
          { shape: 'box', x: 9.7, y: 13.35, z: 1.82, w: 3.6, d: 2.5, h: 0.8, colour: 0x24303a, look: 'glass' },
          { shape: 'box', x: 9.7, y: 13.35, z: 2.6, w: 3.2, d: 2.4, h: 0.12, colour: 0x3f6f9f, look: 'gloss' },
          ...row(3, () => ({ shape: 'box', x: 8, y: 12.12, z: 1.82, w: 0.12, d: 0.05, h: 0.8, colour: 0x3f6f9f, look: 'gloss' }), 1.7, 0),
          ...row(3, () => ({ shape: 'box', x: 8, y: 14.6, z: 1.82, w: 0.12, d: 0.05, h: 0.8, colour: 0x3f6f9f, look: 'gloss' }), 1.7, 0),
          ...row(2, () => ({ shape: 'box', x: 13.36, y: 12.3, z: 1.3, w: 0.08, d: 0.5, h: 0.26, colour: 0xfff3c4, look: 'glow' }), 0, 2.1),
          ...row(2, () => ({ shape: 'box', x: 6.64, y: 12.3, z: 1.3, w: 0.08, d: 0.45, h: 0.26, colour: 0xff4a35, look: 'glow' }), 0, 2.1)
        ]
      }
    ],
    post: { shape: 'cylinder', w: 0.06, d: 0.06, h: 1.4, colour: 0xc8382e, look: 'gloss' },
    pennants: [0xf2c230, 0xf4f1ea, 0xc8382e, 0x3d5f8c],
    mark: 0xf4f3ee
  },
  props: [
    // The car's wheels stand beside the road.
    ...row(2, () => ({ shape: 'wheel', x: 7.9, y: 11.83, w: 1.3, d: 0.36, h: 1.3, colour: 0x22252a }), 4.2, 0),
    ...row(2, () => ({ shape: 'wheel', x: 7.9, y: 14.8, w: 1.3, d: 0.36, h: 1.3, colour: 0x22252a }), 4.2, 0),
    // The kerb the road climbs: slabs, their edge, a lamp post and a hydrant on it.
    { shape: 'box', x: 9.8, y: 1.83, w: 2.72, d: 3.5, h: 0.255, colour: 0xb5b0a4, look: 'paving' },
    { shape: 'cylinder', x: 9.2, y: 3.3, z: 0.25, w: 0.16, d: 0.16, h: 3.6, colour: 0x3b4248, look: 'metal' },
    { shape: 'cylinder', x: 9.2, y: 3.3, z: 0.25, w: 0.34, d: 0.34, h: 0.3, colour: 0x2f353a, look: 'metal' },
    { shape: 'sphere', x: 9.2, y: 3.3, z: 3.8, w: 0.6, d: 0.6, h: 0.6, colour: 0xfff1c0, look: 'glow' },
    { shape: 'cylinder', x: 10.6, y: 3.3, z: 0.25, w: 0.3, d: 0.3, h: 0.6, colour: 0xc8382e, look: 'gloss' },
    { shape: 'sphere', x: 10.6, y: 3.3, z: 0.75, w: 0.32, d: 0.32, h: 0.32, colour: 0xc8382e, look: 'gloss' },
    // Island with an autumn tree, bins, bench, drain cover.
    ...group(old, [4.2, 2.4, 6.2, 4.4], [9.85, 7.2], 1.35),
    ...group(old, [8.7, 10.1, 9.95, 10.7], [4.3, 11.4], 1.25),
    ...group(old, [2.9, 10.3, 4.1, 10.7], [15.6, 11.2], 1.4),
    { shape: 'cylinder', x: 5.2, y: 3.8, w: 1, d: 1, h: 0.02, colour: 0x43474c, look: 'metal' },
    { shape: 'carton', x: 4.2, y: 7.7, w: 0.9, d: 0.7, h: 0.6, colour: 0xc39a68, rot: 0.3 },
    { shape: 'carton', x: 4.25, y: 7.7, z: 0.6, w: 0.6, d: 0.5, h: 0.4, colour: 0xb58a58, rot: 0.9 },
    { shape: 'carton', x: 15.8, y: 7.1, w: 0.9, d: 0.7, h: 0.6, colour: 0xd6b98a, rot: 0.2 },
    { shape: 'pylon', x: 14.8, y: 3.4, w: 0.55, d: 0.55, h: 0.8, colour: 0xe8622a },
    { shape: 'heap', x: 13.5, y: 11.15, w: 1.6, d: 0.7, h: 0.4, colour: 0xb4682d, look: 'leaves' }
  ]
};
