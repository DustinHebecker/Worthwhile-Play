/** What lines the roads of each place: things that lie around there. */
import type { BorderItem } from './types';

export const KIDS_BORDER: readonly BorderItem[] = [
  { shape: 'pile', w: 0.32, d: 0.22, h: 0.17, colours: [0xffffff], often: 5 },
  { shape: 'books', w: 0.34, d: 0.17, h: 0.21, colours: [0xffffff], often: 3 },
  { shape: 'brick', w: 0.32, d: 0.16, h: 0.12, colours: [0xd23c3c, 0xe8b020, 0x2f7fd1, 0x2f9e5a], often: 3 },
  { shape: 'brick', w: 0.24, d: 0.16, h: 0.2, colours: [0xe8b020, 0x2f7fd1, 0xd23c3c], often: 2 },
  { shape: 'box', w: 0.17, d: 0.17, h: 0.17, colours: [0xd98a4b, 0x5aa0a8, 0xc7566b, 0xe3c169], look: 'wood', often: 3 },
  { shape: 'carton', w: 0.36, d: 0.26, h: 0.22, colours: [0xc39a68, 0xb58a58], often: 2 },
  { shape: 'cylinder', w: 0.19, d: 0.19, h: 0.2, colours: [0x9a5fb0, 0x4f9d69], look: 'gloss', often: 1 },
  { shape: 'sphere', w: 0.2, d: 0.2, h: 0.2, colours: [0xe06040, 0x5aa0d8, 0xf0c040], look: 'gloss', often: 1 }
];

export const GARDEN_BORDER: readonly BorderItem[] = [
  { shape: 'heap', w: 0.3, d: 0.24, h: 0.15, colours: [0xa8a49a, 0x8f8c84, 0xbdb6a6], look: 'concrete', often: 5 },
  { shape: 'heap', w: 0.22, d: 0.2, h: 0.12, colours: [0x9a958a, 0xb5a98f], look: 'concrete', often: 3 },
  { shape: 'pot', w: 0.24, d: 0.24, h: 0.3, colours: [0xc0673a, 0xb35c32], often: 4 },
  { shape: 'cylinder', axis: 'x', w: 0.42, d: 0.14, h: 0.14, colours: [0x7a5a3a, 0x8f6a44], look: 'wood', often: 3 },
  { shape: 'box', w: 0.3, d: 0.15, h: 0.13, colours: [0xb5533c, 0xa84a35], look: 'brick', often: 3 },
  { shape: 'bush', w: 0.3, d: 0.24, h: 0.2, colours: [0x4f8f42, 0x6fa24c], often: 1 },
  { shape: 'cylinder', w: 0.2, d: 0.2, h: 0.2, colours: [0xe0a030, 0x2e86c1], look: 'gloss', often: 1 }
];

export const BATHROOM_BORDER: readonly BorderItem[] = [
  { shape: 'towel', w: 0.36, d: 0.24, h: 0.2, colours: [0xffffff], often: 4 },
  { shape: 'bottle', w: 0.15, d: 0.13, h: 0.32, colours: [0x5aa469, 0xd9534f, 0x7b5ea7, 0x3f7fc0], often: 4 },
  { shape: 'bottle', w: 0.18, d: 0.14, h: 0.24, colours: [0xf0a03c, 0x3aa6a0, 0xe06a8f], often: 3 },
  { shape: 'roll', w: 0.22, d: 0.22, h: 0.2, colours: [0xf8f6f0], often: 4 },
  { shape: 'box', w: 0.28, d: 0.18, h: 0.13, colours: [0xf2cf45, 0x7fc4a0, 0xf08fa0], look: 'fabric', often: 3 },
  { shape: 'box', w: 0.22, d: 0.15, h: 0.1, colours: [0xf3d9e0, 0xd8ecd8], look: 'gloss', often: 2 },
  { shape: 'duck', w: 0.24, d: 0.2, h: 0.24, colours: [0xf4d03f], often: 1 }
];

export const BUILDING_BORDER: readonly BorderItem[] = [
  { shape: 'box', w: 0.3, d: 0.15, h: 0.12, colours: [0xb5533c, 0xa84a35], look: 'brick', often: 5 },
  { shape: 'box', w: 0.3, d: 0.15, h: 0.24, colours: [0xb5533c, 0xc2654a], look: 'brick', often: 2 },
  { shape: 'sack', w: 0.42, d: 0.24, h: 0.17, colours: [0xc9b78f, 0xb8a67c], often: 4 },
  { shape: 'box', w: 0.34, d: 0.2, h: 0.13, colours: [0xb9b4a8, 0xa5a199], look: 'concrete', often: 3 },
  { shape: 'box', w: 0.6, d: 0.14, h: 0.14, colours: [0xb58f5c, 0xa67f4c], look: 'wood', often: 2 },
  { shape: 'cylinder', axis: 'x', w: 0.44, d: 0.17, h: 0.17, colours: [0xd4d7d8, 0xd0632f], look: 'concrete', often: 2 },
  { shape: 'cylinder', w: 0.22, d: 0.22, h: 0.22, colours: [0x2c2f34, 0xe3a81c], look: 'gloss', often: 1 },
  { shape: 'pylon', w: 0.24, d: 0.24, h: 0.34, colours: [0xe8622a], often: 1 }
];

export const STREET_BORDER: readonly BorderItem[] = [
  { shape: 'carton', w: 0.38, d: 0.26, h: 0.2, colours: [0xc39a68, 0xb58a58, 0xd6b98a], often: 5 },
  { shape: 'box', w: 0.42, d: 0.16, h: 0.15, colours: [0xb9b4a8, 0xc9c5ba], look: 'concrete', often: 4 },
  { shape: 'cylinder', w: 0.16, d: 0.16, h: 0.2, colours: [0xc8382e, 0x3f7a54, 0xb9bfc4], look: 'metal', often: 3 },
  { shape: 'pylon', w: 0.24, d: 0.24, h: 0.34, colours: [0xe8622a], often: 2 },
  { shape: 'box', w: 0.4, d: 0.28, h: 0.2, colours: [0x3d5f8c, 0xc8382e, 0x3f7a54], look: 'gloss', often: 2 },
  { shape: 'box', w: 0.3, d: 0.15, h: 0.13, colours: [0xb5654a], look: 'brick', often: 2 },
  { shape: 'heap', w: 0.3, d: 0.26, h: 0.14, colours: [0xb4682d], look: 'leaves', often: 1 }
];

export const ATTIC_BORDER: readonly BorderItem[] = [
  { shape: 'carton', w: 0.38, d: 0.28, h: 0.22, colours: [0xc49a62, 0xb58750, 0xcaa36d], often: 4 },
  { shape: 'case', w: 0.42, d: 0.17, h: 0.28, colours: [0x8a4a32, 0x4f6a52, 0x3f5672, 0xa8763e], often: 4 },
  { shape: 'pile', w: 0.32, d: 0.22, h: 0.16, colours: [0xffffff], often: 4 },
  { shape: 'books', w: 0.34, d: 0.17, h: 0.21, colours: [0xffffff], often: 2 },
  { shape: 'cylinder', w: 0.26, d: 0.26, h: 0.18, colours: [0xc9a878, 0xb08d5a], look: 'straw', often: 2 },
  { shape: 'box', w: 0.5, d: 0.13, h: 0.14, colours: [0x6f4d2e, 0x8a5a34], look: 'wood', often: 2 },
  { shape: 'cylinder', axis: 'x', w: 0.44, d: 0.18, h: 0.18, colours: [0x9c3f3f, 0x3f5f8c], look: 'carpet', often: 1 }
];

export const FIELD_BORDER: readonly BorderItem[] = [
  { shape: 'box', w: 0.42, d: 0.22, h: 0.2, colours: [0xe0c566, 0xd8bb58, 0xcfae4c], look: 'straw', often: 6 },
  { shape: 'bale', axis: 'x', w: 0.3, d: 0.24, h: 0.24, colours: [0xe0c566, 0xd8bb58], often: 2 },
  { shape: 'cylinder', axis: 'x', w: 0.46, d: 0.15, h: 0.15, colours: [0x7a5a3a, 0x8f6a44], look: 'wood', often: 3 },
  { shape: 'heap', w: 0.28, d: 0.24, h: 0.14, colours: [0x9a8a70, 0xa8a49a], look: 'concrete', often: 3 },
  { shape: 'pumpkin', w: 0.24, d: 0.24, h: 0.2, colours: [0xe8772a, 0xd9952b], often: 2 },
  { shape: 'cylinder', w: 0.2, d: 0.2, h: 0.28, colours: [0xc7ccd1], look: 'metal', often: 1 }
];

export const FACTORY_BORDER: readonly BorderItem[] = [
  { shape: 'box', w: 0.34, d: 0.26, h: 0.22, colours: [0xb58a55, 0xc79a63, 0xa67f4c], look: 'boards', often: 5 },
  { shape: 'barrel', w: 0.22, d: 0.22, h: 0.28, colours: [0x2f6da3, 0xb8402f, 0xe3a81c], often: 4 },
  { shape: 'cylinder', axis: 'x', w: 0.5, d: 0.14, h: 0.14, colours: [0x9aa4aa, 0x7f98a5], look: 'metal', often: 3 },
  { shape: 'carton', w: 0.36, d: 0.26, h: 0.2, colours: [0xc39a68, 0xb58a58], often: 2 },
  { shape: 'gear', w: 0.3, d: 0.3, h: 0.1, colours: [0x9aa4aa, 0xb08d4a], often: 1 },
  { shape: 'box', w: 0.42, d: 0.18, h: 0.16, colours: [0xf0c030, 0x3b4248], look: 'gloss', often: 3 }
];
