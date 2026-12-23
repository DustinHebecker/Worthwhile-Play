import type { Environment } from './types';

/**
 * Factory: a smooth concrete floor with two conveyor belts. The one along the start straight carries the cars forwards,
 * the one across the right-hand straight pulls them to the inside. Machines, a robot arm, barrels, crates, gear wheels
 * and a pipe along the wall. All original; everything is a primitive built in code. Track built from straights and arcs
 * (radius ≥ 1.4 m), resampled every 0.4 m (design §4); the list starts 1.6 m into the straight for the starting grid.
 */
export const FACTORY: Environment = {
  id: 'factory',
  area: { w: 11.6, d: 10.0, h: 3.0 },
  colours: { sky: 0xdde3e6, ground: 0x9aa1a5, wall: 0xb9c3c8, barrier: 0xf0c030, road: 0xb4babd, surfaces: {} },
  tracks: [
    {
      id: 'factory-1',
      width: 1.1,
      gates: 14,
      samplesPerSpan: 4,
      base: 'floor',
      belts: [
        { rect: [5.6, 0.85, 8.0, 1.95], v: [1.5, 0] },
        { rect: [8.7, 3.6, 11.2, 5.0], v: [-1.0, 0] }
      ],
      pads: [
        { sample: 102, offset: 0.3, kind: 'turbo' },
        { sample: 102, offset: 0, kind: 'spring' },
        { sample: 102, offset: -0.3, kind: 'rocket' },
        { sample: 138, offset: 0.3, kind: 'rocket' },
        { sample: 138, offset: 0, kind: 'oil' },
        { sample: 138, offset: -0.3, kind: 'turbo' },
        { sample: 200, offset: 0.3, kind: 'oil' },
        { sample: 200, offset: 0, kind: 'turbo' },
        { sample: 200, offset: -0.3, kind: 'spring' }
      ],
      points: [
        [4.6, 1.4],
        [5.0, 1.4],
        [5.4, 1.4],
        [5.8, 1.4],
        [6.2, 1.4],
        [6.6, 1.4],
        [7.0, 1.4],
        [7.4, 1.4],
        [7.8, 1.4],
        [8.2, 1.4],
        [8.6, 1.4],
        [8.99, 1.46],
        [9.36, 1.62],
        [9.66, 1.88],
        [9.87, 2.22],
        [9.99, 2.6],
        [10.0, 3.0],
        [10.0, 3.4],
        [10.0, 3.8],
        [10.0, 4.2],
        [10.0, 4.6],
        [10.0, 5.0],
        [10.0, 5.4],
        [10.0, 5.8],
        [10.0, 6.2],
        [10.0, 6.6],
        [10.0, 7.0],
        [9.99, 7.4],
        [9.87, 7.78],
        [9.66, 8.12],
        [9.36, 8.38],
        [9.0, 8.54],
        [8.6, 8.6],
        [8.2, 8.6],
        [7.8, 8.6],
        [7.4, 8.6],
        [7.0, 8.6],
        [6.6, 8.6],
        [6.21, 8.54],
        [5.84, 8.38],
        [5.54, 8.12],
        [5.33, 7.78],
        [5.21, 7.4],
        [5.2, 7.0],
        [5.2, 6.6],
        [5.11, 6.21],
        [4.92, 5.86],
        [4.64, 5.58],
        [4.29, 5.39],
        [3.9, 5.3],
        [3.5, 5.3],
        [3.1, 5.3],
        [2.7, 5.27],
        [2.33, 5.13],
        [2.01, 4.89],
        [1.77, 4.57],
        [1.63, 4.2],
        [1.6, 3.8],
        [1.6, 3.4],
        [1.6, 3.0],
        [1.61, 2.6],
        [1.73, 2.22],
        [1.94, 1.88],
        [2.24, 1.62],
        [2.61, 1.46],
        [3.0, 1.4],
        [3.4, 1.4],
        [3.8, 1.4],
        [4.2, 1.4]
      ]
    }
  ],
  props: [
    // Press with a control lamp, in the infield.
    { shape: 'box', x: 7.2, y: 4.6, w: 1.2, d: 1.0, h: 0.5, colour: 0x4d6a80 },
    { shape: 'box', x: 7.2, y: 4.95, z: 0.5, w: 1.2, d: 0.3, h: 1.0, colour: 0x4d6a80 },
    { shape: 'box', x: 7.2, y: 4.6, z: 1.3, w: 1.2, d: 1.0, h: 0.4, colour: 0x3e566a },
    { shape: 'cylinder', x: 7.2, y: 4.5, z: 0.75, w: 0.4, d: 0.4, h: 0.55, colour: 0xc9d1d5 },
    { shape: 'sphere', x: 6.75, y: 4.3, z: 1.7, w: 0.18, d: 0.18, h: 0.18, colour: 0x54b66a },
    // Robot arm: foot, two arms and a gripper.
    { shape: 'cylinder', x: 8.2, y: 6.6, w: 0.6, d: 0.6, h: 0.3, colour: 0x2f363b },
    { shape: 'box', x: 8.2, y: 6.6, z: 0.3, w: 0.2, d: 0.2, h: 1.0, colour: 0xe8772a },
    { shape: 'box', x: 7.75, y: 6.6, z: 1.2, w: 1.1, d: 0.18, h: 0.18, colour: 0xe8772a },
    { shape: 'box', x: 7.25, y: 6.6, z: 0.85, w: 0.12, d: 0.3, h: 0.35, colour: 0x2f363b },
    // Gear wheels, leaning flat on each other.
    { shape: 'cylinder', x: 5.0, y: 3.2, w: 0.9, d: 0.9, h: 0.12, colour: 0x8d979d },
    { shape: 'cylinder', x: 5.0, y: 3.2, z: 0.12, w: 0.3, d: 0.3, h: 0.12, colour: 0x6a747a },
    { shape: 'cylinder', x: 5.8, y: 2.8, w: 0.6, d: 0.6, h: 0.12, colour: 0xb08d4a },
    // Barrels and crates in the top-left hall.
    { shape: 'cylinder', x: 1.2, y: 8.9, w: 0.6, d: 0.6, h: 0.85, colour: 0x2f6da3 },
    { shape: 'cylinder', x: 1.9, y: 9.1, w: 0.6, d: 0.6, h: 0.85, colour: 0xb8402f },
    { shape: 'cylinder', x: 1.5, y: 8.2, w: 0.6, d: 0.6, h: 0.85, colour: 0x2f6da3 },
    { shape: 'box', x: 3.3, y: 8.8, w: 1.0, d: 0.9, h: 0.8, colour: 0xb58a55 },
    { shape: 'box', x: 3.25, y: 8.8, z: 0.8, w: 0.7, d: 0.7, h: 0.6, colour: 0xc79b64 },
    // Pipe along the top wall and a switch cabinet.
    { shape: 'cylinder', axis: 'x', x: 5.8, y: 9.8, z: 1.9, w: 11.4, d: 0.26, h: 0.26, colour: 0x7f98a5 },
    { shape: 'box', x: 0.25, y: 6.6, w: 0.4, d: 1.0, h: 1.6, colour: 0x6c7b84 }
  ]
};
