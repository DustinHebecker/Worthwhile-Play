/** What stands about on the building site (data): the shell of concrete, the scaffold, the digger, the crane, machines, heaps, workers. Heights count from the ground unless said otherwise. */
import type { Vec2 } from '../track';
import { beam, legs, placed, row } from './things';
import type { Makeshift, Prop } from './types';

const YELLOW = 0xf0b429;
const DARK = 0x2b2e33;
const STEEL = 0x6b7178;
const CONCRETE = { colour: 0xb9b6ae, look: 'concrete' } as const;
const PAINT = { colour: YELLOW, look: 'gloss' } as const;
const PLANKS = { colour: 0xb58f5c, look: 'boards' } as const;
type Cover = NonNullable<Makeshift['covers']>[number];
const mm = (v: number): number => Math.round(v * 1000) / 1000;
const box = (x: number, y: number, z: number, w: number, d: number, h: number, more: Pick<Prop, 'colour' | 'look'>, rot = 0): Prop => ({ shape: 'box', x: mm(x), y: mm(y), z: mm(z), w: mm(w), d: mm(d), h: mm(h), ...more, rot });
export const worker = (x: number, y: number, z: number, rot: number, colour = 0xf26a2e): Prop => ({ shape: 'worker', x, y, z, w: 0.44, d: 0.44, h: 1.1, colour, rot });

/** Bricks on their pallet. */
export const bricks = (x: number, y: number, z: number, n = 2, rot = 0): Prop[] => [
  box(x, y, z, 1.1, 0.8, 0.12, { colour: 0xb58f5c, look: 'wood' }, rot),
  ...Array.from({ length: n }, (_, i) => box(x, y, z + 0.12 + i * 0.3, 1, 0.7, 0.29, { colour: i % 2 ? 0xb5533c : 0xa84a35, look: 'brick' }, rot))
];

/** The shell: a slab on columns, one drives over it; half of it already has a ceiling, which rests on red props. `z`: height of the first floor. */
export const SHELL = { x0: 57.4, x1: 75.6, y0: 30.8, y1: 41.2, half: 67 } as const;
export function shell(z: number): { readonly props: readonly Prop[]; readonly cover: Cover } {
  const { x0, x1, y0, y1, half } = SHELL;
  const [mx, my] = [(x0 + x1) / 2, (y0 + y1) / 2];
  const columns = [x0 + 0.4, 62, 66.6, 71.2, x1 - 0.4].flatMap((x) => [y0 + 0.4, 33.6, 38.4, y1 - 0.4].map((y) => [x, y] as const));
  const props: Prop[] = [
    box(mx, my, z - 0.3, x1 - x0, y1 - y0, 0.26, CONCRETE),
    box(mx, my, -0.3, x1 - x0, y1 - y0, 0.42, CONCRETE),
    ...columns.map(([x, y]) => box(x, y, 0, 0.42, 0.42, z - 0.3, CONCRETE)),
    ...columns.filter(([x]) => x > half - 1).map(([x, y]) => box(x, y, z, 0.38, 0.38, 2.4, CONCRETE)),
    // What is to become a wall: brick by brick, with the holes for its windows.
    ...[[x0 + 1.4, 1.1], [x0 + 3.9, 0.6], [62.6, 1.5], [65.3, 1.9]].map(([x, h]) => box(x as number, y1 - 0.2, z, 2.1, 0.3, h as number, { colour: 0xb5533c, look: 'brick' })),
    ...[68.9, 73.4].flatMap((x) => [box(x, y1 - 0.2, z, 4, 0.3, 0.8, { colour: 0xb5533c, look: 'brick' }), box(x, y1 - 0.2, z + 2, 4, 0.3, 0.4, { colour: 0xb5533c, look: 'brick' })]),
    // Iron that sticks out of the columns where the next floor will be.
    ...columns.filter(([x]) => x < half - 1).flatMap(([x, y]) => [-0.12, 0.12].flatMap((a) => [-0.12, 0.12].map((b): Prop => ({ shape: 'cylinder', x: x + a, y: y + b, z: z - 0.05, w: 0.035, d: 0.035, h: 0.75, colour: 0x9a5a34, look: 'metal' })))),
    ...bricks(60, 32.2, z, 3, 0.2), ...bricks(64.3, 39.6, z), ...bricks(61.6, 39.8, z, 1, 1.4),
    { shape: 'heap', x: 63.9, y: 32.3, z, w: 2, d: 1.5, h: 0.8, colour: 0xc0a068, look: 'sand' },
    // A mixer.
    ...placed([...legs([-0.35, -0.3, 0.35, 0.3], 0.6, 0.07, { colour: STEEL, look: 'metal' }), { shape: 'barrel', x: 0, y: 0, z: 0.55, w: 0.85, d: 0.85, h: 0.9, colour: 0xe8622a }], [65.9, 32, z], 0.4),
    // Props that hold the ceiling until it has set.
    ...[67.9, 69.6, 72.8, 74.4].flatMap((x) => [32.4, 33.9, 38.1, 39.7].map((y): Prop => ({ shape: 'cylinder', x, y, z, w: 0.09, d: 0.09, h: 2.4, colour: 0xc8382e, look: 'metal' }))),
    worker(62.6, 40.2, z, -1.6), worker(65, 33.5, z, 2.6, 0xe8d23a), worker(58.9, 38.9, z, -0.6), worker(69.3, 32.6, z, 0.9)
  ];
  const top = z + 2.4;
  return {
    props,
    cover: {
      rect: [half - 0.4, y0, x1, y1],
      clearance: top,
      props: [
        box((half - 0.4 + x1) / 2, my, top, x1 - half + 0.4, y1 - y0, 0.26, CONCRETE)
      ]
    }
  };
}

/** A scaffold along x in front of a wall: poles, rungs and two floors of planks. */
export function scaffold(x0: number, x1: number, y: number, high: number): Prop[] {
  const n = Math.round((x1 - x0) / 2);
  const tube = { colour: 0xaeb4b9, look: 'metal' } as const;
  const floors = Math.floor(high / 1.9);
  return [
    ...Array.from({ length: n + 1 }, (_, i) => x0 + ((x1 - x0) * i) / n).flatMap((x) => [-0.4, 0.4].map((s) => box(x, y + s, 0, 0.07, 0.07, high, tube))),
    ...Array.from({ length: floors }, (_, k) => (k + 1) * 1.9 - 0.2).flatMap((z) => [box((x0 + x1) / 2, y, z, x1 - x0, 0.86, 0.07, PLANKS), box((x0 + x1) / 2, y - 0.43, z + 0.85, x1 - x0, 0.05, 0.05, tube), box((x0 + x1) / 2, y - 0.43, z + 0.45, x1 - x0, 0.05, 0.05, tube)]),
    beam([x0, y - 0.44, 0], [x0 + 2, y - 0.44, 1.7], 0.05, 0.05, tube), beam([x1, y - 0.44, 0], [x1 - 2, y - 0.44, 1.7], 0.05, 0.05, tube)
  ];
}

/** An open container along x one drives through; `z`: the ground. */
export function tunnel(x: number, y: number, z: number, long: number, wide: number, colour: number): { readonly walls: readonly Prop[]; readonly cover: Cover } {
  const steel = { colour, look: 'metal' } as const;
  const ribs = Math.round(long / 0.5);
  return {
    walls: [-1, 1].flatMap((s) => [
      box(x, y + s * (wide / 2 + 0.05), z, long, 0.1, 2.05, steel),
      ...row(ribs, (i) => box(x - long / 2 + 0.25 + i * 0.5, y + s * (wide / 2 + 0.12), z + 0.1, 0.2, 0.06, 1.85, steel), 0, 0),
      // Its doors, swung right back.
      ...[-1, 1].map((e) => box(x + e * (long / 2 - 0.5), y + s * (wide / 2 + 0.19), z + 0.05, 1, 0.06, 1.95, { colour: 0x8f3a2a, look: 'metal' }))
    ]),
    cover: { rect: [x - long / 2, y - wide / 2 - 0.2, x + long / 2, y + wide / 2 + 0.2], clearance: z + 2.05, props: [box(x, y, z + 2.05, long, wide + 0.24, 0.1, steel)] }
  };
}

/** The digger at `pivot` (its crawlers along x, the road between them), its boom towards `bucket`; `z`: the ground. */
export function digger(pivot: Vec2, bucket: Vec2, z: number): { readonly props: readonly Prop[]; readonly cover: Cover; readonly arm: readonly Prop[] } {
  const aim = Math.atan2(bucket[1] - pivot[1], bucket[0] - pivot[0]);
  const at = (ahead: number, left: number): Vec2 => [pivot[0] + Math.cos(aim) * ahead - Math.sin(aim) * left, pivot[1] + Math.sin(aim) * ahead + Math.cos(aim) * left];
  const joint = (ahead: number, up: number, left = 0) => [...at(ahead, left), z + up] as const;
  const upper = (ahead: number, left: number, up: number, w: number, d: number, h: number, look: Pick<Prop, 'colour' | 'look'>, shape: 'box' | 'cylinder' = 'box'): Prop => ({ ...box(...at(ahead, left), z + up, w, d, h, look, aim), shape });
  const grille = { colour: DARK } as const;
  return {
    props: [-2.15, 2.15].flatMap((s): Prop[] => [
      { shape: 'crawler', x: pivot[0], y: pivot[1] + s, w: 7.6, d: 1.3, h: 1.45, colour: DARK },
      { shape: 'box', x: pivot[0], y: pivot[1] + s, z: 0.5, w: 5.6, d: 1.34, h: 0.45, colour: YELLOW, look: 'gloss' }
    ]),
    cover: {
      rect: [pivot[0] - 2, pivot[1] - 2, pivot[0] + 2, pivot[1] + 2],
      clearance: z + 1.2,
      props: [
        box(pivot[0], pivot[1], z + 1.2, 3.6, 3.4, 0.4, { colour: DARK, look: 'metal' }),
        { ...box(pivot[0], pivot[1], z + 1.6, 3.4, 3.4, 0.3, { colour: STEEL, look: 'metal' }), shape: 'cylinder' },
        upper(-0.5, 0, 1.9, 6, 4.4, 0.5, { colour: DARK, look: 'metal' }),
        // Engine house with its grilles, counterweight, exhaust; the cab with its panes and a lamp.
        upper(-1.6, 0, 2.4, 3.6, 4.4, 1.7, PAINT), upper(-3.6, 0, 2, 0.9, 4.5, 1.9, { colour: DARK, look: 'gloss' }),
        ...[0, 1, 2, 3].flatMap((i) => [2.22, -2.22].map((s) => upper(-1.6, s, 2.7 + i * 0.3, 2.4, 0.06, 0.14, grille))),
        upper(-1.9, 1.2, 4.1, 0.24, 0.24, 1, { colour: STEEL, look: 'metal' }, 'cylinder'),
        upper(1.3, 1.35, 2.4, 2, 1.6, 0.7, PAINT), upper(1.3, 1.35, 3.1, 1.86, 1.48, 1.5, { colour: 0x2f4655, look: 'glass' }), upper(1.3, 1.35, 4.6, 2.2, 1.8, 0.16, PAINT),
        ...[[0.36, 0.62], [2.24, 0.62], [0.36, 2.08], [2.24, 2.08]].map(([a, l]) => upper(a as number, l as number, 3.1, 0.13, 0.13, 1.5, PAINT)),
        upper(1.3, 1.35, 4.76, 0.26, 0.26, 0.24, { colour: 0xf2791c, look: 'glow' }, 'cylinder')
      ]
    },
    // Boom in two pieces, stick, the rams that move them, the bucket it rests on.
    arm: [
      beam(joint(1.9, 2.9, -0.5), joint(5.4, 6.1, -0.3), 0.85, 0.95, PAINT), beam(joint(5.2, 6.05, -0.3), joint(8.6, 6.5, -0.1), 0.8, 0.85, PAINT), beam(joint(8, 7, -0.1), joint(11.9, 2.2), 0.62, 0.7, PAINT),
      beam(joint(2.6, 2.5, -0.5), joint(4.6, 4.7, -0.4), 0.26, 0.26, { colour: DARK, look: 'metal' }), beam(joint(4.3, 4.5, -0.4), joint(5.1, 5.6, -0.35), 0.16, 0.16, { colour: 0xd9dee2, look: 'metal' }),
      beam(joint(5.6, 6.9, -0.3), joint(7.9, 7.4, -0.15), 0.24, 0.24, { colour: DARK, look: 'metal' }), beam(joint(10.2, 5.4), joint(11.5, 3.4), 0.22, 0.22, { colour: DARK, look: 'metal' })
    ]
  };
}

/** A tower crane: its mast at `foot`, its jib over `over`; `high`: the jib. */
export function crane(foot: Vec2, over: Vec2, high: number): Prop[] {
  const aim = Math.atan2(over[1] - foot[1], over[0] - foot[0]);
  const reach = Math.hypot(over[0] - foot[0], over[1] - foot[1]) + 2;
  const on = (a: number): Vec2 => [foot[0] + Math.cos(aim) * a, foot[1] + Math.sin(aim) * a];
  return [
    ...legs([foot[0] - 0.6, foot[1] - 0.6, foot[0] + 0.6, foot[1] + 0.6], high + 0.6, 0.14, PAINT),
    box(foot[0], foot[1], -0.2, 2.6, 2.6, 0.6, CONCRETE),
    ...row(Math.floor(high / 0.9), (i): Prop => ({ shape: 'box', x: foot[0], y: foot[1] + (i % 2 ? 0.55 : -0.55), z: 0.5 + i * 0.9, w: 1.36, d: 0.07, h: 0.07, colour: YELLOW, look: 'gloss', pitch: i % 2 ? 0.6 : -0.6 }), 0, 0),
    box(...on(reach / 2), high, reach, 0.5, 0.4, PAINT, aim), box(...on(-2.4), high, 4.8, 0.5, 0.4, PAINT, aim), box(...on(-4.2), high - 0.7, 1.5, 0.9, 0.9, CONCRETE, aim),
    box(...on(0.9), high - 1.3, 1, 0.9, 1.2, { colour: 0x2f4655, look: 'glass' }, aim), box(foot[0], foot[1], high + 0.6, 0.3, 0.3, 1.7, PAINT),
    beam([foot[0], foot[1], high + 2.2], [...on(reach * 0.8), high + 0.4], 0.05, 0.05, { colour: 0x3b4046 }), beam([foot[0], foot[1], high + 2.2], [...on(-4), high + 0.4], 0.05, 0.05, { colour: 0x3b4046 })
  ];
}

/** Offices in containers, two and two on top of one another, with a stair outside. */
export const offices = (x: number, y: number): Prop[] => [0, 1].flatMap((i) => [0, 1].flatMap((k): Prop[] => [
  box(x + i * 6.2, y, k * 2.3, 6, 2.5, 2.25, { colour: (i + k) % 2 ? 0xe9e4d6 : 0x3f7fa8, look: 'metal' }),
  ...[-1.7, 1.7].map((s): Prop => ({ shape: 'window', x: x + i * 6.2 + s, y: y + 1.28, z: k * 2.3 + 0.95, w: 1, d: 0.08, h: 0.8, colour: 0xbfe0f0, look: 'gloss', rot: Math.PI })),
  box(x + i * 6.2, y + 1.27, k * 2.3 + 0.1, 0.8, 0.06, 1.9, { colour: 0x59636b, look: 'metal' })
])).concat([box(x + 3.1, y + 1.85, 2.2, 12.2, 1, 0.08, PLANKS), beam([x + 11.5, y + 1.85, 0], [x + 9, y + 1.85, 2.2], 0.9, 0.1, PLANKS), box(x + 3.1, y + 2.33, 3.1, 12.2, 0.05, 0.05, { colour: 0xe8622a, look: 'metal' })]);

/** A dumper seen along +x, its tray tipped up a little. */
export const DUMPER: readonly Prop[] = [
  box(-0.6, 0, 0.5, 3, 1.2, 0.35, { colour: DARK, look: 'metal' }), box(0.55, 0, 0.85, 0.9, 1.2, 0.9, PAINT), box(0.72, 0, 1.15, 0.62, 1.1, 0.55, { colour: 0x2f4655, look: 'glass' }),
  { ...box(-1.1, 0, 0.95, 2.2, 1.45, 0.7, PAINT), pitch: 0.06 }, { shape: 'heap', x: -1.1, y: 0, z: 1.55, w: 1.9, d: 1.2, h: 0.45, colour: 0xa98b5c, look: 'earth' },
  ...[-1.6, 0.45].flatMap((x) => [-0.66, 0.66].map((y): Prop => ({ shape: 'wheel', x, y, w: 0.9, d: 0.32, h: 0.9, colour: 0x24262b })))
];

/** A road roller seen along +x. */
export const ROLLER: readonly Prop[] = [
  { shape: 'cylinder', axis: 'y', x: 0.3, y: 0, w: 1.1, d: 1.5, h: 1.1, colour: 0x8d949b, look: 'metal' }, box(-0.9, 0, 0.55, 2, 1.1, 0.7, PAINT), box(0.1, 0, 1.1, 1.2, 1.64, 0.14, PAINT),
  ...[[-0.5, -0.5], [-0.5, 0.5], [-1.5, -0.5], [-1.5, 0.5]].map(([x, y]) => box(x as number, y as number, 1.25, 0.07, 0.07, 1, { colour: DARK })), box(-1, 0, 2.25, 1.4, 1.3, 0.08, PAINT),
  ...[-0.62, 0.62].map((y): Prop => ({ shape: 'wheel', x: -1.4, y, w: 1, d: 0.3, h: 1, colour: 0x24262b })), { ...worker(-1.05, 0, 0.95, 0, 0xe8d23a), shape: 'sitter' }
];

/** Mats of iron laid out for the foundation. */
export const iron = (x: number, y: number, z: number, w: number, d: number): Prop[] => [
  ...Array.from({ length: Math.round(w / 0.45) + 1 }, (_, i) => box(x - w / 2 + i * 0.45, y, z + 0.12, 0.035, d, 0.035, { colour: 0x9a5a34, look: 'metal' })),
  ...Array.from({ length: Math.round(d / 0.45) + 1 }, (_, i) => box(x, y - d / 2 + i * 0.45, z + 0.15, w, 0.035, 0.035, { colour: 0x8a4e2c, look: 'metal' }))
];
