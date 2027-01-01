/** What a small town is made of (data): houses with shops, stalls, an archway, a car wash, a tram, lamps, benches. Heights count from the ground unless said otherwise. */
import { beam, legs, placed } from './things';
import type { Makeshift, Prop } from './types';

type Look = Pick<Prop, 'colour' | 'look'>;
type Cover = NonNullable<Makeshift['covers']>[number];
const mm = (v: number): number => Math.round(v * 1000) / 1000;
const box = (x: number, y: number, z: number, w: number, d: number, h: number, more: Look, rot = 0): Prop => ({ shape: 'box', x: mm(x), y: mm(y), z: mm(z), w: mm(w), d: mm(d), h: mm(h), ...more, rot });
const STONE = { colour: 0xcfc6b4, look: 'concrete' } as const;
const IRON = { colour: 0x3b4046, look: 'metal' } as const;
const WHITE = { colour: 0xf1ede2, look: 'plaster' } as const;
const ROOF = [0x9a4a36, 0x8a5a44, 0x6b4a42, 0x5f666d] as const;
const AWNING = [0xd23c3c, 0x2f8f9a, 0xf2c230, 0x3f7a54] as const;

export interface House {
  readonly x: number;
  readonly y: number;
  /** Along the street, away from it. */
  readonly w: number;
  readonly d: number;
  readonly storeys: number;
  readonly colour: number;
  /** Where its door is: towards −y or +y, −x or +x. */
  readonly to: 's' | 'n' | 'w' | 'e';
  readonly shop?: boolean;
}
const TURN = { s: 0, e: Math.PI / 2, n: Math.PI, w: -Math.PI / 2 } as const;
const STOREY = 1.7;
/** A house with a pitched roof, its windows on the street and on its back; a shop has a big pane and an awning. */
export function house(o: House, i: number): Prop[] {
  const high = o.storeys * STOREY + 0.5;
  const front = (x: number, side: number, z: number, w: number, h: number, more: Look, deep = 0.06): Prop => box(x, side * (o.d / 2 + deep / 2), z, w, deep, h, more);
  const n = Math.max(2, Math.round(o.w / 1.5));
  const spots = Array.from({ length: n }, (_, k) => ((k + 0.5) / n - 0.5) * o.w);
  const roof = { colour: ROOF[i % 4] as number, look: 'brick' } as const;
  const rise = Math.min(1.9, o.d * 0.42);
  const parts: Prop[] = [
    box(0, 0, 0, o.w, o.d, high, { colour: o.colour, look: 'plaster' }), box(0, 0, 0, o.w + 0.08, o.d + 0.08, 0.34, STONE),
    ...[-1, 1].map((s) => beam([0, s * (o.d / 2 + 0.3), high - 0.1], [0, 0, high + rise], o.w + 0.5, 0.14, roof)),
    ...[-1, 1].flatMap((e) => [0, 1, 2].map((k) => box((e * (o.w - 0.1)) / 2, 0, high + (k * rise) / 3, 0.1, o.d * (1 - (k + 0.4) / 3), rise / 3, { colour: o.colour, look: 'plaster' }))),
    box(o.w * 0.28, o.d * 0.2, high + rise * 0.4, 0.4, 0.4, rise * 0.9, { colour: 0x8a5a44, look: 'brick' })
  ];
  for (let f = 0; f < o.storeys; f++)
    for (const s of [-1, 1])
      spots.forEach((x, k) => {
        const z = f * STOREY + 0.75;
        if (s < 0 && f === 0 && (o.shop || k === (i % n))) return;
        parts.push(front(x, s, z - 0.06, 0.82, 1.06, WHITE), front(x, s, z, 0.7, 0.94, { colour: (i + k + f) % 5 ? 0x5f8294 : 0xffd98a, look: (i + k + f) % 5 ? 'glass' : 'glow' }, 0.09));
        if (f && s < 0 && i % 2) parts.push(front(x, s, z - 0.22, 0.8, 0.16, { colour: 0x8a6844, look: 'wood' }, 0.24), { shape: 'bush', x, y: -(o.d / 2 + 0.14), z: z - 0.1, w: 0.74, d: 0.24, h: 0.26, colour: [0xd6468f, 0xe8452f, 0xf2c230][k % 3] as number });
      });
  if (o.shop)
    parts.push(
      front(-o.w * 0.14, -1, 0.5, o.w * 0.62, 1.2, { colour: 0xffe7b0, look: 'glow' }), front(-o.w * 0.14, -1, 0.44, o.w * 0.66, 0.06, { colour: 0x4a3322, look: 'wood' }, 0.12), front(o.w * 0.34, -1, 0.06, 0.74, 1.5, { colour: 0x3f6a54, look: 'wood' }, 0.08),
      beam([-o.w * 0.14, -o.d / 2, 2.1], [-o.w * 0.14, -o.d / 2 - 0.9, 1.72], o.w * 0.7, 0.05, { colour: AWNING[i % 4] as number, look: 'fabric' }), front(-o.w * 0.1, -1, 2.16, o.w * 0.5, 0.3, { colour: 0x33373c, look: 'gloss' }, 0.1)
    );
  else parts.push(front(spots[i % n] as number, -1, 0.06, 0.84, 1.56, { colour: [0x6b4a2f, 0x3f6a54, 0x7a2f3a][i % 3] as number, look: 'wood' }, 0.1));
  return placed(parts, [o.x, o.y, 0], TURN[o.to]);
}

/** A house on two walls the road runs under, along y from y − d/2 to y + d/2; `z`: the ground. */
export function archway(x: number, y: number, z: number, w: number, d: number, wide: number, colour: number): { readonly walls: readonly Prop[]; readonly cover: Cover } {
  const wall = { colour, look: 'plaster' } as const;
  const side = (w - wide) / 2;
  const clear = 1.75;
  return {
    walls: [-1, 1].flatMap((s) => [
      box(x + s * (wide / 2 + side / 2), y, z, side, d, clear, wall), box(x + s * (wide / 2 + 0.03), y, z, 0.1, d + 0.1, 0.5, STONE),
      ...[-1, 1].flatMap((e) => [box(x + s * (wide / 2 + side * 0.55), y + e * (d / 2 + 0.03), z + 0.6, 0.7, 0.07, 0.95, { colour: 0x5f8294, look: 'glass' }), box(x + s * (wide / 2 + 0.1), y + e * (d / 2 + 0.04), z, 0.26, 0.12, clear, STONE)])
    ]),
    cover: {
      rect: [x - w / 2, y - d / 2, x + w / 2, y + d / 2],
      clearance: z + clear,
      props: [
        box(x, y, z + clear, w, d, 2.5, wall),
        ...[-1, 1].flatMap((e) => [...[-0.3, 0, 0.3].map((f) => box(x + f * w, y + e * (d / 2 + 0.03), z + clear + 0.8, 0.72, 0.07, 1, { colour: f ? 0x5f8294 : 0xffd98a, look: f ? 'glass' : 'glow' })), box(x, y + e * (d / 2 + 0.05), z + clear, wide + 0.5, 0.12, 0.26, STONE)]),
        ...[-1, 1].map((s) => beam([x + s * (w / 2 + 0.3), y, z + clear + 2.4], [x, y, z + clear + 4.2], d + 0.5, 0.14, { colour: 0x9a4a36, look: 'brick' })),
        ...[-1, 1].flatMap((e) => [0, 1, 2].map((k) => box(x, y + (e * (d - 0.1)) / 2, z + clear + 2.5 + k * 0.56, w * (1 - (k + 0.4) / 3), 0.1, 0.57, wall)))
      ]
    }
  };
}

/** A market stall under an awning, its goods towards `rot`. */
export const stall = (x: number, y: number, rot: number, i: number): Prop[] => placed([
  ...legs([-1.1, -0.6, 1.1, 0.6], 1.7, 0.07, { colour: 0x8a6844, look: 'wood' }), box(0, 0.1, 0.55, 2.2, 0.9, 0.08, { colour: 0xb08650, look: 'wood' }), box(0, -0.32, 0.05, 2.16, 0.04, 0.5, { colour: 0xf1e6cf, look: 'fabric' }),
  beam([0, 0.75, 1.95], [0, -0.85, 1.6], 2.5, 0.05, { colour: AWNING[i % 4] as number, look: 'fabric' }),
  ...[-0.8, -0.27, 0.27, 0.8].flatMap((s, k): Prop[] => [box(s, 0.05, 0.63, 0.48, 0.7, 0.14, { colour: 0xa47c52, look: 'wood' }), { shape: 'sphere', x: s, y: 0.05, z: 0.68, w: 0.44, d: 0.6, h: 0.24, colour: [0xe8772a, 0x7fae3c, 0xc9384a, 0xf2c230, 0x8a5fa8][(k + i) % 5] as number }])
], [x, y, 0], rot);

export const lamp = (x: number, y: number): Prop[] => [
  { shape: 'cylinder', x, y, w: 0.12, d: 0.12, h: 2.9, colour: 0x3b4046, look: 'metal' }, { shape: 'cylinder', x, y, w: 0.26, d: 0.26, h: 0.4, colour: 0x3b4046, look: 'metal' },
  { shape: 'sphere', x, y, z: 2.8, w: 0.4, d: 0.4, h: 0.46, colour: 0xfff0c4, look: 'glow' }
];
export const bench = (x: number, y: number, rot: number): Prop[] => placed([box(0, 0, 0.34, 1.5, 0.45, 0.07, { colour: 0x8f6a44, look: 'wood' }), box(0, 0.24, 0.5, 1.5, 0.06, 0.36, { colour: 0x8f6a44, look: 'wood' }), ...legs([-0.68, -0.2, 0.68, 0.22], 0.34, 0.08, IRON)], [x, y, 0], rot);

/** A car wash along y: two walls with brushes that stand beside the road, a roof with a bar of foam; `z`: the ground. */
export function carWash(x: number, y: number, z: number, long: number, wide: number): { readonly walls: readonly Prop[]; readonly cover: Cover } {
  const wall = { colour: 0xdfe8ec, look: 'tiles' } as const;
  return {
    walls: [
      ...[-1, 1].flatMap((s): Prop[] => [
        box(x + s * (wide / 2 + 0.78), y, z, 0.14, long, 2.4, wall), box(x + s * (wide / 2 + 0.7), y, z + 1.1, 0.06, long, 0.22, { colour: 0x2f7fd1, look: 'gloss' }),
        ...[-0.3, 0.02, 0.32].map((f, k): Prop => ({ shape: 'cylinder', x: mm(x + s * (wide / 2 + 0.38)), y: mm(y + f * long), z, w: 0.62, d: 0.62, h: 1.7, colour: [0x2f7fd1, 0xd23c3c, 0xf2c230][k] as number, look: 'fabric' })),
        ...[-1, 1].map((e) => box(x + s * (wide / 2 + 0.78), y + (e * long) / 2, z, 0.34, 0.3, 2.4, { colour: 0x2f7fd1, look: 'gloss' }))
      ])
    ],
    cover: {
      rect: [x - wide / 2 - 0.9, y - long / 2, x + wide / 2 + 0.9, y + long / 2],
      clearance: z + 1.9,
      props: [
        box(x, y, z + 2.4, wide + 1.8, long + 0.4, 0.2, { colour: 0x2f7fd1, look: 'gloss' }), ...[-1, 1].map((e) => box(x, y + e * (long / 2 + 0.1), z + 2.1, wide + 1.8, 0.14, 0.5, WHITE)),
        { shape: 'cylinder', axis: 'x', x, y: y - long * 0.14, z: z + 1.9, w: wide + 0.5, d: 0.5, h: 0.5, colour: 0x2f9a6a, look: 'fabric' },
        ...[-1, 1].flatMap((e) => Array.from({ length: 9 }, (_, k) => box(x + ((k + 0.5) / 9 - 0.5) * wide, y + e * (long / 2 - 0.4), z + 1.92, wide / 9 - 0.05, 0.03, 0.5, { colour: k % 2 ? 0x8fd0e8 : 0xbfe6f2, look: 'gloss' })))
      ]
    }
  };
}

/** The roof of a petrol station on four posts, its pumps beside the road; `z`: the ground. */
export const station = (x: number, y: number, z: number): { readonly props: readonly Prop[]; readonly cover: Cover } => ({
  props: [
    ...legs([x - 3.1, y - 2.2, x + 3.1, y + 2.2], 3.1, 0.24, { colour: 0xe9ece8, look: 'gloss' }),
    ...[-2.5, 2.5].flatMap((a) => [box(x + a, y, 0, 0.9, 3.4, 0.14, STONE), ...[-0.9, 0.9].flatMap((b) => [box(x + a, y + b, 0.14, 0.5, 0.7, 1.35, { colour: 0xd23c3c, look: 'gloss' }), box(x + a - Math.sign(a) * 0.26, y + b, 0.9, 0.04, 0.5, 0.36, { colour: 0x2f4655, look: 'glass' })])])
  ],
  cover: { rect: [x - 3.6, y - 2.8, x + 3.6, y + 2.8], clearance: z + 3.05, props: [box(x, y, z + 3.1, 7.2, 5.6, 0.34, { colour: 0xe9ece8, look: 'gloss' }), box(x, y, z + 3.2, 7.3, 5.7, 0.14, { colour: 0xd23c3c, look: 'gloss' })] }
});

/** One carriage of a tram seen along +x, its middle at the origin. */
export const CARRIAGE: readonly Prop[] = [
  box(0, 0, 0.2, 3.5, 1.36, 0.75, { colour: 0xc8382e, look: 'gloss' }), box(0, 0, 0.95, 3.4, 1.3, 0.7, { colour: 0x2f4655, look: 'glass' }), box(0, 0, 1.65, 3.5, 1.36, 0.22, { colour: 0xf1ede2, look: 'gloss' }),
  ...[-1.2, -0.4, 0.4, 1.2].map((a) => box(a, 0, 0.95, 0.1, 1.37, 0.7, { colour: 0xf1ede2, look: 'gloss' })), ...[-1.1, 1.1].flatMap((a) => [-0.5, 0.5].map((b): Prop => ({ shape: 'wheel', x: a, y: b, w: 0.5, d: 0.14, h: 0.5, colour: 0x24262b }))),
  box(0, 0, 1.87, 0.8, 0.6, 0.12, IRON)
];

export const bicycle = (x: number, y: number, rot: number, colour: number): Prop[] => placed([
  ...[-0.4, 0.4].map((a): Prop => ({ shape: 'cylinder', axis: 'y', x: a, y: 0, w: 0.5, d: 0.04, h: 0.5, colour: 0x24262b, look: 'rubber' })),
  beam([-0.4, 0, 0.27], [0.05, 0, 0.6], 0.04, 0.04, { colour, look: 'gloss' }), beam([0.05, 0, 0.3], [0.38, 0, 0.66], 0.04, 0.04, { colour, look: 'gloss' }), beam([-0.1, 0, 0.58], [0.34, 0, 0.66], 0.04, 0.04, { colour, look: 'gloss' }),
  box(-0.12, 0, 0.66, 0.2, 0.1, 0.05, IRON), box(0.36, 0, 0.74, 0.05, 0.42, 0.04, IRON)
], [x, y, 0], rot);
