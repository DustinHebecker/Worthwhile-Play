import { FIELD_OLD } from './old/field';
import { group, pads, row } from './things';
import type { Environment, Prop } from './types';

/**
 * Field: a board over a log, under the hay wagon, down to the big pumpkin, through the mud, over a row of straw bales. Straw,
 * logs, stones and pumpkins line the way (see docs/design/rc-racer.md §27).
 */
const WAGON = [17.2, 6.2, 20.6, 10.8] as const;
const old = FIELD_OLD.props;
/** A wagon wheel seen from the front: its axle runs along x. */
const wheel = (x: number, y: number): Prop[] => [
  { shape: 'cylinder', axis: 'x', x, y, w: 0.26, d: 1.1, h: 1.1, colour: 0x24272b, look: 'rubber' },
  { shape: 'cylinder', axis: 'x', x, y, z: 0.28, w: 0.28, d: 0.54, h: 0.54, colour: 0xc8382e, look: 'gloss' }
];

export const FIELD: Environment = {
  ...FIELD_OLD,
  id: 'field',
  area: { w: 21, d: 16.8, h: 0 },
  scatter: [
    { kind: 'straw', count: 800, colour: 0xe3cc78 },
    { kind: 'grass', count: 300, colour: 0xa3a852 },
    { kind: 'stone', count: 120, colour: 0x9a8a70 }
  ],
  tracks: [
    {
      id: 'field-2',
      width: 1.9,
      gates: 16,
      samplesPerSpan: 4,
      pace: 0.86,
      base: 'earth',
      surfaces: [
        { surface: 'mud', rect: [9.2, 7.9, 12.2, 10.6] },
        { surface: 'mud', rect: [2.9, 13.6, 5.5, 16.0] }
      ],
      ramps: [{ sample: 58, length: 1.2, height: 0.16 }],
      // Over the bales.
      profile: [[484, 0], [508, 0.55], [526, 0.55], [550, 0]],
      obstacles: [{ sample: 302, offset: 0.12, radius: 0.32 }],
      pads: [...pads(22, ['turbo', 'rocket', 'spring'], 0.55), ...pads(196, ['oil', 'turbo', 'rocket'], 0.55), ...pads(400, ['spring', 'oil', 'turbo'], 0.55)],
      points: [
        [6.4, 1.9], [6.8, 1.9], [7.199, 1.9], [7.599, 1.9], [7.998, 1.9], [8.398, 1.9], [8.797, 1.9], [9.197, 1.9],
        [9.596, 1.9], [9.996, 1.9], [10.395, 1.9], [10.795, 1.9], [11.195, 1.9], [11.594, 1.9], [11.994, 1.9], [12.393, 1.9],
        [12.793, 1.9], [13.192, 1.9], [13.592, 1.9], [13.991, 1.9], [14.391, 1.9], [14.79, 1.9], [15.19, 1.9], [15.589, 1.9],
        [15.989, 1.9], [16.389, 1.9], [16.787, 1.917], [17.178, 1.998], [17.55, 2.142], [17.893, 2.346], [18.198, 2.604], [18.456, 2.909],
        [18.659, 3.252], [18.803, 3.624], [18.883, 4.015], [18.9, 4.414], [18.9, 4.814], [18.9, 5.213], [18.9, 5.613], [18.9, 6.012],
        [18.9, 6.412], [18.9, 6.811], [18.9, 7.211], [18.9, 7.61], [18.9, 8.01], [18.9, 8.41], [18.9, 8.809], [18.9, 9.209],
        [18.9, 9.608], [18.9, 10.008], [18.9, 10.407], [18.9, 10.807], [18.9, 11.206], [18.9, 11.606], [18.9, 12.005], [18.9, 12.405],
        [18.89, 12.804], [18.818, 13.196], [18.675, 13.569], [18.468, 13.91], [18.202, 14.208], [17.887, 14.452], [17.533, 14.636], [17.151, 14.753],
        [16.755, 14.799], [16.355, 14.8], [15.956, 14.8], [15.556, 14.8], [15.158, 14.775], [14.773, 14.67], [14.419, 14.487], [14.111, 14.234],
        [13.862, 13.922], [13.683, 13.565], [13.529, 13.197], [13.375, 12.828], [13.22, 12.46], [13.066, 12.091], [12.912, 11.723], [12.757, 11.354],
        [12.603, 10.985], [12.449, 10.617], [12.279, 10.256], [12.045, 9.932], [11.752, 9.662], [11.411, 9.455], [11.036, 9.321], [10.641, 9.263],
        [10.243, 9.285], [9.857, 9.385], [9.498, 9.56], [9.181, 9.803], [8.919, 10.103], [8.722, 10.45], [8.561, 10.815], [8.399, 11.181],
        [8.238, 11.546], [8.076, 11.912], [7.915, 12.277], [7.753, 12.643], [7.592, 13.008], [7.43, 13.374], [7.267, 13.738], [7.055, 14.076],
        [6.776, 14.362], [6.445, 14.583], [6.074, 14.73], [5.681, 14.796], [5.281, 14.8], [4.882, 14.8], [4.482, 14.8], [4.083, 14.8],
        [3.683, 14.788], [3.294, 14.701], [2.932, 14.535], [2.612, 14.297], [2.349, 13.997], [2.154, 13.649], [2.036, 13.268], [2, 12.871],
        [2, 12.471], [2, 12.072], [2, 11.672], [2, 11.273], [2, 10.873], [2, 10.473], [2, 10.074], [2, 9.674],
        [2, 9.275], [2, 8.875], [2, 8.476], [2, 8.076], [2, 7.677], [2, 7.277], [2, 6.878], [2, 6.478],
        [2, 6.078], [2, 5.679], [2, 5.279], [2, 4.88], [2, 4.48], [2.003, 4.081], [2.058, 3.686], [2.181, 3.306],
        [2.367, 2.953], [2.612, 2.638], [2.907, 2.37], [3.245, 2.156], [3.614, 2.005], [4.004, 1.919], [4.402, 1.9], [4.802, 1.9],
        [5.201, 1.9], [5.601, 1.9], [6, 1.9]
      ]
    }
  ],
  makeshift: {
    border: [
      { shape: 'box', w: 0.42, d: 0.22, h: 0.2, colours: [0xe0c566, 0xd8bb58, 0xcfae4c], look: 'straw', often: 6 },
      { shape: 'bale', axis: 'x', w: 0.3, d: 0.24, h: 0.24, colours: [0xe0c566, 0xd8bb58], often: 2 },
      { shape: 'cylinder', axis: 'x', w: 0.46, d: 0.15, h: 0.15, colours: [0x7a5a3a, 0x8f6a44], look: 'wood', often: 3 },
      { shape: 'heap', w: 0.28, d: 0.24, h: 0.14, colours: [0x9a8a70, 0xa8a49a], look: 'concrete', often: 3 },
      { shape: 'pumpkin', w: 0.24, d: 0.24, h: 0.2, colours: [0xe8772a, 0xd9952b], often: 2 },
      { shape: 'cylinder', w: 0.2, d: 0.2, h: 0.28, colours: [0xc7ccd1], look: 'metal', often: 1 }
    ],
    board: { look: 'boards', colour: 0xa8804e },
    obstacles: [[{ shape: 'pumpkin', x: 0, y: 0, w: 0.68, d: 0.68, h: 0.56, colour: 0xe8772a }]],
    covers: [
      {
        rect: WAGON,
        clearance: 0.95,
        props: [
          // The wagon: beams, platform, side boards, a load of bales.
          { shape: 'box', x: 18.9, y: 8.5, z: 1.03, w: 3, d: 4.6, h: 0.1, colour: 0x9a7248, look: 'boards' },
          ...row(2, () => ({ shape: 'box', x: 18.1, y: 8.5, z: 0.95, w: 0.14, d: 4.5, h: 0.09, colour: 0x6f4d2e, look: 'wood' }), 1.6, 0),
          ...row(2, () => ({ shape: 'box', x: 17.44, y: 8.5, z: 1.13, w: 0.07, d: 4.6, h: 0.4, colour: 0xc8382e, look: 'boards' }), 2.92, 0),
          ...row(3, (i) => ({ shape: 'bale', axis: 'x', x: 18.9, y: 7, z: 1.13, w: 2.4, d: 1.2, h: 1.2, colour: i % 2 ? 0xd8bb58 : 0xe0c566 }), 0, 1.45),
          ...row(2, () => ({ shape: 'bale', axis: 'x', x: 18.9, y: 7.7, z: 2.1, w: 2.2, d: 1.1, h: 1.1, colour: 0xe0c566 }), 0, 1.45)
        ]
      }
    ],
    post: { shape: 'box', w: 0.07, d: 0.07, h: 1.4, colour: 0x8f6a44, look: 'wood' },
    pennants: [0xe8772a, 0xf4f1ea, 0x7f9a3a, 0xc8382e],
    worn: true,
    mark: 0xf3e6c0
  },
  props: [
    ...wheel(17.32, 7.1), ...wheel(20.48, 7.1), ...wheel(17.32, 10), ...wheel(20.48, 10),
    // Bales under the boards.
    ...row(2, () => ({ shape: 'box', x: 1.45, y: 8.8, w: 1.05, d: 1.5, h: 0.5, colour: 0xe0c566, look: 'straw' }), 1.1, 0),
    // Maize in the middle, the scarecrow, a tractor, round bales.
    ...[0, 1, 2, 3].flatMap((k) => row(9, (i) => ({ shape: 'maize', x: 6.2 + (k % 2) * 0.2, y: 4.2 + k * 0.62, w: 0.45, d: 0.45, h: 1.7 + ((i * 5 + k * 3) % 5) * 0.12, colour: [0x7f9a3a, 0x9aa84a, 0x8ca544][(i + k) % 3] as number }), 0.62, 0)),
    ...group(old, [6.8, 3.8, 8.4, 4.2], [4.6, 11.6], 1.25),
    ...group(old, [10, 9.4, 12.1, 10.9], [15.2, 5.2], 1.7),
    { shape: 'bale', axis: 'x', x: 16, y: 11, w: 1.5, d: 1.5, h: 1.5, colour: 0xe0c566 },
    { shape: 'bale', axis: 'y', x: 5, y: 9, w: 1.4, d: 1.4, h: 1.4, colour: 0xd8bb58 },
    { shape: 'bale', axis: 'x', x: 10.4, y: 14, w: 1.6, d: 1.4, h: 1.4, colour: 0xe0c566 },
    { shape: 'pumpkin', x: 10, y: 12.4, w: 0.7, d: 0.7, h: 0.55, colour: 0xe8772a },
    { shape: 'pumpkin', x: 10.8, y: 12.6, w: 0.5, d: 0.5, h: 0.4, colour: 0xd9952b },
    { shape: 'pumpkin', x: 4.2, y: 4.4, w: 0.8, d: 0.8, h: 0.62, colour: 0xe8772a }
  ]
};
