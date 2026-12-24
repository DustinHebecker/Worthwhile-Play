import type { Environment } from './types';

/**
 * Kids' room (owner, 2026-12-24: "makeshift Strecke ... Rampen aus Büchern, Begrenzungen aus Büchern, Spielzeug, Kisten ... unterm
 * Bett, übern Schreibtisch und ein Hindernis aus nem Kuscheltier"). A track children would lay out: over a jump of books, under
 * the bed, round a plush bear, up a ramp of books onto the desk, across it and down over more books, twice over the rug.
 *
 * Layout from straights and arcs (radius ≥ 1.35 m), a point every 0.4 m, four samples per point (sample = 4 × point).
 */
export const KIDS_ROOM: Environment = {
  id: 'kids-room',
  area: { w: 18, d: 13.4, h: 4 },
  colours: { sky: 0xf1ece2, ground: 0xc9a06e, wall: 0xdfe8e1, barrier: 0xf4f1ea, road: 0xc9a06e, surfaces: { carpet: 0x5b8fb5 } },
  looks: { ground: 'parquet', road: 'parquet', wall: 'wallpaper', barrier: 'wood', stripe: 0xd23c3c },
  tracks: [
    {
      id: 'kids-room-2',
      width: 1.8,
      gates: 16,
      samplesPerSpan: 4,
      pace: 0.82,
      base: 'floor',
      surfaces: [{ surface: 'carpet', rect: [0.35, 3.0, 7.1, 8.2] }],
      ramps: [{ sample: 56, length: 1.2, height: 0.15 }],
      // Up to the desk, level across it, down round the corner.
      profile: [[336, 0], [378, 0.9], [428, 0.9], [484, 0]],
      obstacles: [{ sample: 270, offset: -0.12, radius: 0.3 }],
      // Three rows of booster pads, three different boosters per row, so the line picks the booster.
      pads: [
        { sample: 20, offset: 0.5, kind: 'turbo' },
        { sample: 20, offset: 0, kind: 'rocket' },
        { sample: 20, offset: -0.5, kind: 'oil' },
        { sample: 168, offset: 0.5, kind: 'spring' },
        { sample: 168, offset: 0, kind: 'turbo' },
        { sample: 168, offset: -0.5, kind: 'rocket' },
        { sample: 416, offset: 0.5, kind: 'oil' },
        { sample: 416, offset: 0, kind: 'spring' },
        { sample: 416, offset: -0.5, kind: 'turbo' }
      ],
      points: [
        [4.8, 1.45], [5.201, 1.45], [5.602, 1.45], [6.002, 1.45], [6.403, 1.45], [6.804, 1.45], [7.205, 1.45], [7.605, 1.45],
        [8.006, 1.45], [8.407, 1.45], [8.808, 1.45], [9.209, 1.45], [9.609, 1.45], [10.01, 1.45], [10.411, 1.45], [10.812, 1.45],
        [11.213, 1.45], [11.613, 1.45], [12.014, 1.45], [12.415, 1.45], [12.816, 1.45], [13.216, 1.45], [13.617, 1.45], [14.018, 1.45],
        [14.419, 1.45], [14.82, 1.45], [15.216, 1.505], [15.586, 1.656], [15.907, 1.894], [16.158, 2.205], [16.326, 2.568], [16.398, 2.961],
        [16.4, 3.362], [16.4, 3.763], [16.4, 4.163], [16.4, 4.564], [16.4, 4.965], [16.4, 5.366], [16.4, 5.766], [16.4, 6.167],
        [16.4, 6.568], [16.4, 6.969], [16.4, 7.37], [16.4, 7.77], [16.4, 8.171], [16.4, 8.572], [16.4, 8.973], [16.4, 9.374],
        [16.4, 9.774], [16.356, 10.172], [16.216, 10.546], [15.986, 10.873], [15.683, 11.134], [15.325, 11.311], [14.934, 11.394], [14.533, 11.4],
        [14.133, 11.4], [13.733, 11.376], [13.353, 11.253], [13.019, 11.034], [12.754, 10.735], [12.578, 10.377], [12.502, 9.984], [12.5, 9.583],
        [12.5, 9.183], [12.5, 8.782], [12.5, 8.381], [12.5, 7.98], [12.5, 7.579], [12.5, 7.179], [12.5, 6.778], [12.5, 6.377],
        [12.5, 5.976], [12.465, 5.578], [12.328, 5.203], [12.097, 4.877], [11.788, 4.624], [11.423, 4.461], [11.028, 4.4], [10.627, 4.4],
        [10.228, 4.425], [9.848, 4.549], [9.514, 4.769], [9.251, 5.07], [9.076, 5.429], [9.002, 5.821], [9, 6.222], [9, 6.623],
        [9, 7.024], [9, 7.425], [9, 7.825], [9, 8.226], [9, 8.627], [9, 9.028], [9, 9.428], [9, 9.829],
        [8.939, 10.224], [8.776, 10.589], [8.522, 10.898], [8.196, 11.129], [7.821, 11.265], [7.422, 11.3], [7.021, 11.3], [6.621, 11.3],
        [6.22, 11.3], [5.819, 11.3], [5.418, 11.3], [5.018, 11.3], [4.617, 11.3], [4.216, 11.3], [3.815, 11.3], [3.414, 11.3],
        [3.014, 11.298], [2.621, 11.222], [2.263, 11.045], [1.964, 10.78], [1.746, 10.445], [1.624, 10.064], [1.6, 9.665], [1.6, 9.264],
        [1.6, 8.864], [1.6, 8.463], [1.664, 8.068], [1.828, 7.704], [2.084, 7.397], [2.411, 7.168], [2.787, 7.033], [3.186, 7],
        [3.587, 7], [3.987, 7], [4.388, 6.987], [4.772, 6.878], [5.109, 6.665], [5.373, 6.364], [5.541, 6.002], [5.6, 5.607],
        [5.556, 5.21], [5.4, 4.843], [5.143, 4.537], [4.807, 4.32], [4.423, 4.211], [4.023, 4.2], [3.622, 4.2], [3.221, 4.2],
        [2.821, 4.194], [2.433, 4.097], [2.091, 3.892], [1.824, 3.595], [1.655, 3.233], [1.6, 2.837], [1.649, 2.441], [1.811, 2.076],
        [2.072, 1.774], [2.411, 1.562], [2.796, 1.459], [3.197, 1.45], [3.598, 1.45], [3.998, 1.45], [4.399, 1.45]
      ]
    }
  ],
  makeshift: {
    border: [
      { shape: 'pile', w: 0.32, d: 0.22, h: 0.17, colours: [0xffffff], often: 5 },
      { shape: 'books', w: 0.34, d: 0.17, h: 0.21, colours: [0xffffff], often: 3 },
      { shape: 'brick', w: 0.32, d: 0.16, h: 0.12, colours: [0xd23c3c, 0xe8b020, 0x2f7fd1, 0x2f9e5a], often: 3 },
      { shape: 'brick', w: 0.24, d: 0.16, h: 0.2, colours: [0xe8b020, 0x2f7fd1, 0xd23c3c], often: 2 },
      { shape: 'box', w: 0.17, d: 0.17, h: 0.17, colours: [0xd98a4b, 0x5aa0a8, 0xc7566b, 0xe3c169], look: 'wood', often: 3 },
      { shape: 'carton', w: 0.36, d: 0.26, h: 0.22, colours: [0xc39a68, 0xb58a58], often: 2 },
      { shape: 'cylinder', w: 0.19, d: 0.19, h: 0.2, colours: [0x9a5fb0, 0x4f9d69], look: 'gloss', often: 1 },
      { shape: 'sphere', w: 0.2, d: 0.2, h: 0.2, colours: [0xe06040, 0x5aa0d8, 0xf0c040], look: 'gloss', often: 1 }
    ],
    raised: [{ from: 336, to: 376, by: 'books' }, { from: 376, to: 430, by: 'none' }, { from: 430, to: 484, by: 'books' }],
    ramp: 'books',
    obstacles: [[{ shape: 'teddy', x: 0, y: 0, w: 0.6, d: 0.6, h: 0.78, colour: 0xa8713f, rot: 1.2 }]],
    covers: [
      {
        rect: [14.9, 5.3, 17.9, 9.9],
        clearance: 0.95,
        props: [
          // The bed: slatted frame, mattress, pillow, blanket hanging over a little.
          { shape: 'box', x: 16.4, y: 7.6, z: 0.95, w: 3, d: 4.6, h: 0.16, colour: 0x9a7650, look: 'wood' },
          { shape: 'box', x: 16.4, y: 7.6, z: 1.1, w: 2.86, d: 4.44, h: 0.3, colour: 0xf3f3f0, look: 'fabric' },
          { shape: 'box', x: 16.4, y: 9.15, z: 1.38, w: 1.7, d: 0.9, h: 0.24, colour: 0xffffff, look: 'fabric' },
          { shape: 'box', x: 16.4, y: 6.9, z: 1.38, w: 2.96, d: 3.1, h: 0.1, colour: 0xd96b5b, look: 'fabric' },
          // Head and foot boards, above the road.
          { shape: 'box', x: 16.4, y: 9.84, z: 0.95, w: 2.8, d: 0.09, h: 0.95, colour: 0x8a6a4a, look: 'wood' },
          { shape: 'box', x: 16.4, y: 5.36, z: 0.95, w: 2.8, d: 0.09, h: 0.5, colour: 0x8a6a4a, look: 'wood' },
          { shape: 'box', x: 16.4, y: 8.35, z: 1.4, w: 2.98, d: 0.4, h: 0.12, colour: 0xf4e3d0, look: 'fabric' }
        ]
      }
    ],
    post: { shape: 'pencil', w: 0.09, d: 0.09, h: 1.45, colour: 0xe8b020 },
    pennants: [0xd23c3c, 0xf4f1ea, 0x2f7fd1, 0xe8b020, 0x2f9e5a],
    mark: 0xf6f2e6
  },
  props: [
    // Posts, head and foot of the bed.
    { shape: 'box', x: 14.98, y: 5.36, w: 0.14, d: 0.14, h: 1.5, colour: 0x7a5a3c, look: 'wood' },
    { shape: 'box', x: 17.84, y: 5.36, w: 0.14, d: 0.14, h: 1.5, colour: 0x7a5a3c, look: 'wood' },
    { shape: 'box', x: 14.98, y: 9.84, w: 0.14, d: 0.14, h: 2, colour: 0x7a5a3c, look: 'wood' },
    { shape: 'box', x: 17.84, y: 9.84, w: 0.14, d: 0.14, h: 2, colour: 0x7a5a3c, look: 'wood' },
    // The desk: its top carries the road; four legs, a rail at the back, drawers under it and what stands along the wall.
    { shape: 'box', x: 7.6, y: 11.52, z: 0.82, w: 5.4, d: 3.36, h: 0.08, colour: 0xc79560, look: 'wood' },
    { shape: 'box', x: 5.02, y: 9.98, w: 0.14, d: 0.14, h: 0.82, colour: 0xf1ede2 },
    { shape: 'box', x: 10.18, y: 9.98, w: 0.14, d: 0.14, h: 0.82, colour: 0xf1ede2 },
    { shape: 'box', x: 5.02, y: 13.06, w: 0.14, d: 0.14, h: 0.82, colour: 0xf1ede2 },
    { shape: 'box', x: 10.18, y: 13.06, w: 0.14, d: 0.14, h: 0.82, colour: 0xf1ede2 },
    { shape: 'box', x: 7.6, y: 13.05, z: 0.45, w: 5, d: 0.05, h: 0.37, colour: 0xf1ede2 },
    { shape: 'box', x: 5.8, y: 11.9, z: 0.1, w: 1.1, d: 2.1, h: 0.7, colour: 0xf1ede2 },
    { shape: 'box', x: 5.8, y: 10.84, z: 0.16, w: 0.98, d: 0.03, h: 0.26, colour: 0x8fc1c9 },
    { shape: 'box', x: 5.8, y: 10.84, z: 0.48, w: 0.98, d: 0.03, h: 0.26, colour: 0x8fc1c9 },
    { shape: 'cylinder', x: 9.7, y: 12.85, z: 0.9, w: 0.42, d: 0.42, h: 0.06, colour: 0x3a3f44, look: 'gloss' },
    { shape: 'cylinder', x: 9.7, y: 12.85, z: 0.94, w: 0.05, d: 0.05, h: 0.95, colour: 0x3a3f44, look: 'metal' },
    { shape: 'cone', x: 9.7, y: 12.85, z: 1.72, w: 0.66, d: 0.66, h: 0.42, colour: 0xe8b020, look: 'gloss' },
    { shape: 'cylinder', x: 8.9, y: 12.9, z: 0.9, w: 0.26, d: 0.26, h: 0.3, colour: 0x5aa0a8, look: 'gloss' },
    { shape: 'pencil', x: 8.86, y: 12.88, z: 0.96, w: 0.05, d: 0.05, h: 0.5, colour: 0xd23c3c, rot: 0.4 },
    { shape: 'pencil', x: 8.94, y: 12.86, z: 0.96, w: 0.05, d: 0.05, h: 0.56, colour: 0x2f9e5a, rot: 1.1 },
    { shape: 'pencil', x: 8.92, y: 12.96, z: 0.96, w: 0.05, d: 0.05, h: 0.46, colour: 0x7b5ea7, rot: 2 },
    { shape: 'books', x: 7.1, y: 12.96, z: 0.9, w: 1.7, d: 0.36, h: 0.52, colour: 0xffffff },
    { shape: 'sphere', x: 5.45, y: 12.88, z: 1, w: 0.44, d: 0.44, h: 0.44, colour: 0x4d8fc4, look: 'gloss' },
    { shape: 'cylinder', x: 5.45, y: 12.88, z: 0.9, w: 0.3, d: 0.3, h: 0.08, colour: 0x7a5a3c, look: 'wood' },
    // Bookshelf in the corner beside the desk.
    { shape: 'box', x: 2.2, y: 13.36, w: 3.2, d: 0.08, h: 3, colour: 0x8f6a44, look: 'wood' },
    { shape: 'box', x: 0.65, y: 13.1, w: 0.1, d: 0.5, h: 3, colour: 0xa47c52, look: 'wood' },
    { shape: 'box', x: 3.75, y: 13.1, w: 0.1, d: 0.5, h: 3, colour: 0xa47c52, look: 'wood' },
    { shape: 'box', x: 2.2, y: 13.1, z: 0.9, w: 3, d: 0.5, h: 0.07, colour: 0xa47c52, look: 'wood' },
    { shape: 'box', x: 2.2, y: 13.1, z: 1.6, w: 3, d: 0.5, h: 0.07, colour: 0xa47c52, look: 'wood' },
    { shape: 'box', x: 2.2, y: 13.1, z: 2.3, w: 3, d: 0.5, h: 0.07, colour: 0xa47c52, look: 'wood' },
    { shape: 'box', x: 2.2, y: 13.1, z: 2.95, w: 3.2, d: 0.5, h: 0.07, colour: 0xa47c52, look: 'wood' },
    { shape: 'books', x: 1.7, y: 13.1, z: 0.97, w: 1.7, d: 0.34, h: 0.52, colour: 0xffffff },
    { shape: 'books', x: 2.7, y: 13.1, z: 1.67, w: 1.5, d: 0.34, h: 0.5, colour: 0xffffff },
    { shape: 'books', x: 1.5, y: 13.1, z: 2.37, w: 1.3, d: 0.34, h: 0.48, colour: 0xffffff },
    { shape: 'sphere', x: 3.2, y: 13.1, z: 0.97, w: 0.4, d: 0.4, h: 0.4, colour: 0xe06040, look: 'gloss' },
    { shape: 'box', x: 1.3, y: 13.1, z: 1.67, w: 0.4, d: 0.34, h: 0.36, colour: 0x4f9d69, look: 'wood' },
    // Toys between the parts of the track.
    { shape: 'sphere', x: 14.05, y: 4.5, w: 0.95, d: 0.95, h: 0.95, colour: 0xe06040, look: 'gloss' },
    { shape: 'box', x: 14.35, y: 7.2, w: 0.62, d: 1.3, h: 0.7, colour: 0x4f9d69, look: 'wood', rot: 0.04 },
    { shape: 'box', x: 14.35, y: 7.2, z: 0.7, w: 0.66, d: 1.36, h: 0.07, colour: 0xe8b020, look: 'wood', rot: 0.04 },
    { shape: 'carton', x: 10.75, y: 8.6, w: 0.8, d: 0.6, h: 0.55, colour: 0xc39a68, rot: 1.4 },
    { shape: 'brick', x: 10.75, y: 7.2, w: 0.64, d: 0.32, h: 0.24, colour: 0xd23c3c, rot: 0.2 },
    { shape: 'brick', x: 10.75, y: 7.2, z: 0.24, w: 0.48, d: 0.32, h: 0.24, colour: 0xe8b020, rot: 0.5 },
    { shape: 'brick', x: 10.75, y: 7.2, z: 0.48, w: 0.32, d: 0.32, h: 0.24, colour: 0x2f7fd1, rot: 0.9 },
    { shape: 'brick', x: 7.45, y: 3.55, w: 0.48, d: 0.32, h: 0.2, colour: 0x2f9e5a, rot: 0.7 },
    { shape: 'brick', x: 9.2, y: 2.95, w: 0.32, d: 0.32, h: 0.2, colour: 0xe8b020, rot: 0.3 },
    { shape: 'cylinder', x: 7.45, y: 9, w: 0.8, d: 0.8, h: 0.55, colour: 0x9a5fb0, look: 'gloss' },
    { shape: 'cylinder', x: 7.45, y: 9, z: 0.55, w: 0.84, d: 0.84, h: 0.06, colour: 0xf4f1ea },
    { shape: 'cylinder', x: 7.45, y: 9, w: 0.84, d: 0.84, h: 0.06, colour: 0xe8b020 },
    { shape: 'pile', x: 3.6, y: 9.2, w: 0.9, d: 0.62, h: 0.44, colour: 0xffffff, rot: 0.3 },
    { shape: 'teddy', x: 5.1, y: 9.1, w: 0.62, d: 0.62, h: 0.8, colour: 0xd9c3a0, rot: -1.3 },
    { shape: 'pencil', x: 2.2, y: 5.62, w: 1, d: 0.1, h: 0.1, axis: 'x', colour: 0xd23c3c, rot: 0.12 },
    { shape: 'pencil', x: 3.1, y: 5.55, w: 0.8, d: 0.1, h: 0.1, axis: 'x', colour: 0x2f7fd1, rot: -0.2 },
    // Two windows, a door and pictures.
    { shape: 'window', x: 7.4, y: 13.36, z: 1.9, w: 2.8, d: 0.08, h: 1.6, colour: 0xdff0fb, look: 'wood' },
    { shape: 'window', x: 17.96, y: 2.7, z: 1.3, w: 0.08, d: 2.6, h: 2, colour: 0xdff0fb, look: 'wood' },
    { shape: 'box', x: 0.03, y: 5.6, w: 0.06, d: 1.7, h: 3.4, colour: 0xb98d5e, look: 'wood' },
    { shape: 'sphere', x: 0.12, y: 4.95, z: 1.6, w: 0.13, d: 0.13, h: 0.13, colour: 0xd8b24a, look: 'gloss' },
    { shape: 'box', x: 12.4, y: 13.36, z: 1.8, w: 1.5, d: 0.05, h: 1.1, colour: 0xf4f1ea, look: 'wood' },
    { shape: 'box', x: 12.4, y: 13.33, z: 1.9, w: 1.3, d: 0.02, h: 0.9, colour: 0x7fb7d9 },
    { shape: 'box', x: 12.1, y: 13.31, z: 1.9, w: 0.6, d: 0.02, h: 0.4, colour: 0x6da05a },
    { shape: 'box', x: 8, y: 0.04, z: 1.7, w: 2, d: 0.05, h: 1.2, colour: 0xf4f1ea, look: 'wood' },
    { shape: 'box', x: 8, y: 0.07, z: 1.8, w: 1.8, d: 0.02, h: 1, colour: 0xe9c46a }
  ]
};
