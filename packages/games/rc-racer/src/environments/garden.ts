import { GARDEN_OLD } from './old/garden';
import { fence, group, legs, pads, row } from './things';
import type { Environment, Prop } from './types';

/**
 * Garden: along the patio over a plank, across a wooden bridge over the pond, under the garden table, round the gravel corner
 * and past the gnome on the lawn. Stones, pots, logs and bricks line the way (see docs/design/rc-racer.md §27).
 */
const TABLE = [11.2, 7.6, 14.4, 10.6] as const;
const GNOME: readonly Prop[] = [
  { shape: 'cylinder', x: 0, y: 0, w: 0.5, d: 0.5, h: 0.06, colour: 0x8f8a80, look: 'concrete' },
  { shape: 'cylinder', x: 0.02, y: 0.1, z: 0.05, w: 0.16, d: 0.16, h: 0.14, colour: 0x5a4030, look: 'gloss' },
  { shape: 'cylinder', x: 0.02, y: -0.1, z: 0.05, w: 0.16, d: 0.16, h: 0.14, colour: 0x5a4030, look: 'gloss' },
  { shape: 'cylinder', x: 0, y: 0, z: 0.16, w: 0.38, d: 0.38, h: 0.3, colour: 0x3f6fb0, look: 'gloss' },
  { shape: 'cylinder', x: 0, y: 0, z: 0.24, w: 0.395, d: 0.395, h: 0.05, colour: 0x2f241c, look: 'gloss' },
  { shape: 'sphere', x: 0, y: 0, z: 0.4, w: 0.3, d: 0.3, h: 0.3, colour: 0xe9b58f, look: 'plaster' },
  { shape: 'sphere', x: 0, y: 0.07, z: 0.34, w: 0.26, d: 0.26, h: 0.26, colour: 0xf4f1ea, look: 'plaster' },
  { shape: 'sphere', x: 0, y: 0.17, z: 0.52, w: 0.07, d: 0.07, h: 0.07, colour: 0xd98a6a, look: 'plaster' },
  { shape: 'cone', x: 0, y: 0, z: 0.6, w: 0.32, d: 0.32, h: 0.42, colour: 0xc8382e, look: 'gloss' }
];

export const GARDEN: Environment = {
  ...GARDEN_OLD,
  id: 'garden',
  area: { w: 19, d: 15, h: 0 },
  scatter: [
    { kind: 'grass', count: 640, colour: 0x74a24c },
    { kind: 'daisy', count: 80, colour: 0xf6f6f0 }
  ],
  tracks: [
    {
      id: 'garden-2',
      width: 1.8,
      gates: 16,
      samplesPerSpan: 4,
      pace: 0.88,
      base: 'grass',
      surfaces: [
        { surface: 'floor', rect: [2.2, 0.25, 16.0, 2.75] },
        { surface: 'gravel', rect: [9.3, 4.1, 12.1, 6.5] }
      ],
      ramps: [{ sample: 68, length: 1.2, height: 0.15 }],
      // The bridge over the pond.
      profile: [[134, 0], [156, 0.42], [174, 0.42], [196, 0]],
      obstacles: [{ sample: 528, offset: 0.12, radius: 0.28 }],
      pads: [...pads(22, ['rocket', 'turbo', 'spring']), ...pads(236, ['turbo', 'oil', 'rocket']), ...pads(464, ['oil', 'spring', 'turbo'])],
      points: [
        [5.4, 1.5], [5.799, 1.5], [6.198, 1.5], [6.596, 1.5], [6.995, 1.5], [7.394, 1.5], [7.793, 1.5], [8.191, 1.5],
        [8.59, 1.5], [8.989, 1.5], [9.388, 1.5], [9.787, 1.5], [10.185, 1.5], [10.584, 1.5], [10.983, 1.5], [11.382, 1.5],
        [11.781, 1.5], [12.179, 1.5], [12.578, 1.5], [12.977, 1.5], [13.376, 1.5], [13.774, 1.5], [14.173, 1.5], [14.572, 1.5],
        [14.971, 1.5], [15.369, 1.507], [15.761, 1.58], [16.13, 1.729], [16.462, 1.949], [16.744, 2.229], [16.966, 2.56], [17.117, 2.929],
        [17.192, 3.32], [17.2, 3.718], [17.2, 4.117], [17.2, 4.516], [17.2, 4.915], [17.2, 5.313], [17.2, 5.712], [17.2, 6.111],
        [17.2, 6.51], [17.2, 6.909], [17.2, 7.307], [17.2, 7.706], [17.2, 8.105], [17.2, 8.504], [17.2, 8.902], [17.2, 9.301],
        [17.2, 9.7], [17.2, 10.099], [17.2, 10.498], [17.2, 10.896], [17.18, 11.294], [17.091, 11.682], [16.934, 12.048], [16.713, 12.38],
        [16.437, 12.666], [16.113, 12.898], [15.752, 13.067], [15.367, 13.169], [14.97, 13.2], [14.572, 13.196], [14.179, 13.127], [13.81, 12.979],
        [13.48, 12.757], [13.203, 12.47], [12.992, 12.133], [12.856, 11.759], [12.801, 11.365], [12.8, 10.966], [12.8, 10.567], [12.8, 10.168],
        [12.8, 9.769], [12.8, 9.371], [12.8, 8.972], [12.8, 8.573], [12.8, 8.174], [12.8, 7.776], [12.8, 7.377], [12.796, 6.978],
        [12.725, 6.586], [12.57, 6.22], [12.338, 5.896], [12.041, 5.632], [11.693, 5.439], [11.311, 5.327], [10.914, 5.3], [10.515, 5.3],
        [10.117, 5.322], [9.734, 5.428], [9.383, 5.615], [9.081, 5.875], [8.844, 6.195], [8.683, 6.559], [8.606, 6.949], [8.6, 7.348],
        [8.6, 7.747], [8.6, 8.145], [8.6, 8.544], [8.6, 8.943], [8.6, 9.342], [8.577, 9.739], [8.467, 10.122], [8.272, 10.468],
        [8.002, 10.761], [7.711, 11.033], [7.42, 11.306], [7.129, 11.579], [6.838, 11.852], [6.547, 12.124], [6.256, 12.397], [5.965, 12.67],
        [5.651, 12.914], [5.293, 13.087], [4.906, 13.182], [4.508, 13.2], [4.109, 13.2], [3.711, 13.2], [3.312, 13.2], [2.915, 13.173],
        [2.538, 13.046], [2.208, 12.825], [1.947, 12.524], [1.774, 12.166], [1.702, 11.775], [1.7, 11.377], [1.7, 10.978], [1.7, 10.579],
        [1.7, 10.18], [1.7, 9.781], [1.7, 9.383], [1.7, 8.984], [1.7, 8.585], [1.7, 8.186], [1.7, 7.788], [1.7, 7.389],
        [1.7, 6.99], [1.7, 6.591], [1.7, 6.192], [1.7, 5.794], [1.7, 5.395], [1.7, 4.996], [1.7, 4.597], [1.7, 4.198],
        [1.7, 3.8], [1.7, 3.401], [1.742, 3.005], [1.865, 2.626], [2.064, 2.282], [2.331, 1.986], [2.653, 1.753], [3.017, 1.592],
        [3.406, 1.51], [3.805, 1.5], [4.204, 1.5], [4.602, 1.5], [5.001, 1.5]
      ]
    }
  ],
  makeshift: {
    border: [
      { shape: 'heap', w: 0.3, d: 0.24, h: 0.15, colours: [0xa8a49a, 0x8f8c84, 0xbdb6a6], look: 'concrete', often: 5 },
      { shape: 'heap', w: 0.22, d: 0.2, h: 0.12, colours: [0x9a958a, 0xb5a98f], look: 'concrete', often: 3 },
      { shape: 'pot', w: 0.24, d: 0.24, h: 0.3, colours: [0xc0673a, 0xb35c32], often: 4 },
      { shape: 'cylinder', axis: 'x', w: 0.42, d: 0.14, h: 0.14, colours: [0x7a5a3a, 0x8f6a44], look: 'wood', often: 3 },
      { shape: 'box', w: 0.3, d: 0.15, h: 0.13, colours: [0xb5533c, 0xa84a35], look: 'brick', often: 3 },
      { shape: 'bush', w: 0.3, d: 0.24, h: 0.2, colours: [0x4f8f42, 0x6fa24c], often: 1 },
      { shape: 'cylinder', w: 0.2, d: 0.2, h: 0.2, colours: [0xe0a030, 0x2e86c1], look: 'gloss', often: 1 }
    ],
    board: { look: 'boards', colour: 0xa8794c },
    obstacles: [GNOME],
    covers: [
      {
        rect: TABLE,
        clearance: 0.95,
        props: [
          ...row(7, () => ({ shape: 'box', x: TABLE[0] + 0.23, y: 9.1, z: 1.02, w: 0.42, d: 3, h: 0.07, colour: 0xb08050, look: 'wood' }), 0.457, 0),
          { shape: 'box', x: 12.8, y: 7.85, z: 0.95, w: 3, d: 0.1, h: 0.07, colour: 0x8f6a44, look: 'wood' },
          { shape: 'box', x: 12.8, y: 10.35, z: 0.95, w: 3, d: 0.1, h: 0.07, colour: 0x8f6a44, look: 'wood' },
          { shape: 'pot', x: 13.4, y: 9.6, z: 1.09, w: 0.4, d: 0.4, h: 0.5, colour: 0xe9e4d6 },
          { shape: 'cylinder', x: 12.2, y: 8.5, z: 1.09, w: 0.26, d: 0.26, h: 0.4, colour: 0xf2b8a0, look: 'gloss' },
          { shape: 'cylinder', x: 12.7, y: 8.3, z: 1.09, w: 0.14, d: 0.14, h: 0.2, colour: 0xdff0fb, look: 'glass' }
        ]
      }
    ],
    post: { shape: 'cylinder', w: 0.06, d: 0.06, h: 1.4, colour: 0xcaa860, look: 'wood' },
    pennants: [0xe85a7a, 0xf4f1ea, 0xf2c230, 0x5aa0d8, 0x6fae4e],
    mark: 0xf5efdc
  },
  props: [
    ...legs(TABLE, 0.95, 0.16, { colour: 0x8f6a44, look: 'wood' }),
    // The pond under the bridge, stones around it, water lilies.
    { shape: 'cylinder', x: 17.2, y: 6.95, w: 3.2, d: 3.2, h: 0.012, colour: 0x5f9fb8, look: 'water' },
    { shape: 'heap', x: 15.7, y: 6.2, w: 0.5, d: 0.4, h: 0.22, colour: 0xa8a49a, look: 'concrete' },
    { shape: 'heap', x: 15.6, y: 7.1, w: 0.42, d: 0.5, h: 0.18, colour: 0x8f8c84, look: 'concrete' },
    { shape: 'heap', x: 15.75, y: 7.9, w: 0.5, d: 0.4, h: 0.24, colour: 0xbdb6a6, look: 'concrete' },
    { shape: 'heap', x: 18.72, y: 6.4, w: 0.4, d: 0.5, h: 0.2, colour: 0xa8a49a, look: 'concrete' },
    { shape: 'heap', x: 18.74, y: 7.5, w: 0.42, d: 0.6, h: 0.24, colour: 0x8f8c84, look: 'concrete' },
    // Flower bed, tree and pots in the middle of the lawn.
    { shape: 'box', x: 4.9, y: 6.4, w: 3, d: 2, h: 0.32, colour: 0x8a6440, look: 'boards' },
    { shape: 'box', x: 4.9, y: 6.4, w: 2.8, d: 1.8, h: 0.35, colour: 0x5f4630, look: 'earth' },
    ...[0, 1, 2].flatMap((k) => row(6, (i) => ({ shape: 'flower', x: 3.8, y: 5.8 + k * 0.6, z: 0.33, w: 0.3, d: 0.3, h: 0.5 + ((i * 7 + k * 3) % 4) * 0.08, colour: [0xe85a7a, 0xf2c230, 0xf4f1ea, 0xb06ad0][(i + k) % 4] as number }), 0.44, 0)),
    { shape: 'tree', x: 5.3, y: 9.4, w: 2.6, d: 2.6, h: 4, colour: 0x4b8a3c },
    { shape: 'pot', x: 7, y: 3.6, w: 0.7, d: 0.7, h: 0.9, colour: 0xc0673a },
    { shape: 'pot', x: 3.5, y: 3.6, w: 0.6, d: 0.6, h: 0.75, colour: 0xb35c32 },
    // Bushes, watering can and hose between the parts of the track.
    { shape: 'bush', x: 10.7, y: 8.2, w: 0.9, d: 1.6, h: 0.75, colour: 0x4f8f42 },
    { shape: 'bush', x: 10.6, y: 10.6, w: 1, d: 1.4, h: 0.65, colour: 0x3f7f3a },
    ...group(GARDEN_OLD.props, [8.4, 7.4, 9.1, 7.7], [15.05, 4.3], 1.9),
    ...group(GARDEN_OLD.props, [8.6, 6.7, 9.2, 7.3], [15.05, 10.7], 1.9),
    { shape: 'sphere', x: 8.6, y: 13.4, w: 0.8, d: 0.8, h: 0.8, colour: 0xd23c3c, look: 'gloss' },
    { shape: 'bush', x: 10.4, y: 13.6, w: 1.8, d: 1, h: 0.9, colour: 0x4f8f42 },
    { shape: 'tree', x: 10.2, y: 12.2, w: 1.5, d: 1.5, h: 2.6, colour: 0x5d9a40 },
    ...fence(0.2, 14.9, 18.6, 'x'),
    ...fence(0.12, 0.3, 14.4, 'y')
  ]
};
