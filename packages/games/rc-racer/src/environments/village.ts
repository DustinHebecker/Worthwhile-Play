/** What a village in the trees is made of: platforms, huts, houses a road runs through, and the life in it (data in, data out). Heights count from zero. */
import { beam } from './things';
import type { Makeshift, Prop } from './types';

export const ROPE = 0xc9b184;
export const BARK = 0x6a4b32;
export const PLANK = 0xb08650;
const BAMBOO = 0xc9ab6a;
const STRUT = 0x7a5c40;
const THATCH = { colour: 0xa8873c, look: 'straw' } as const;
const CLOTH = [0xe0632f, 0xf2c230, 0x2f8f9a, 0xf1e6cf, 0xb4405a, 0x5f8f4a] as const;
const mm = (v: number): number => Math.round(v * 1000) / 1000;
type Spot = readonly [number, number];
type High = readonly [number, number, number];

export const pole = (x: number, y: number, z: number, h: number, w = 0.14, colour = 0x8a6844): Prop => ({ shape: 'cylinder', x: mm(x), y: mm(y), z: mm(z), w, d: w, h: mm(h), colour, look: 'wood' });

/** A round platform; its posts stand only where `free` says. */
export const disc = (x: number, y: number, z: number, w: number, free: (x: number, y: number) => boolean, posts = 8): Prop[] => [
  { shape: 'cylinder', x, y, z: z - 0.24, w, d: w, h: 0.2, colour: PLANK, look: 'boards' },
  { shape: 'cylinder', x, y, z: z - 0.5, w: w * 0.9, d: w * 0.9, h: 0.26, colour: STRUT, look: 'wood' },
  ...Array.from({ length: posts }, (_, i): Prop => pole(x + Math.cos((i * 2 * Math.PI) / posts + 0.3) * w * 0.4, y + Math.sin((i * 2 * Math.PI) / posts + 0.3) * w * 0.4, -1, z + 0.6, 0.26, STRUT)).filter((p) => free(p.x, p.y))
];

/** A hut of bamboo under a roof of leaves, its door towards `turn`, on a floor of its own. */
export const hut = (x: number, y: number, z: number, turn: number, w = 2.3, floor = true): Prop[] => {
  const out = (r: number, side = 0): Spot => [mm(x + Math.cos(turn) * r - Math.sin(turn) * side), mm(y + Math.sin(turn) * r + Math.cos(turn) * side)];
  const door = out(w / 2);
  const panes = [out(w * 0.36, w * 0.36), out(w * 0.36, -w * 0.36)];
  const lamp = out(w * 0.8, w * 0.34);
  return [
    ...(floor ? [{ shape: 'cylinder', x, y, z: z - 0.16, w: w * 1.7, d: w * 1.7, h: 0.16, colour: PLANK, look: 'boards' } satisfies Prop] : []),
    { shape: 'cylinder', x, y, z, w, d: w, h: 1.55, colour: BAMBOO, look: 'boards' },
    { shape: 'cone', x, y, z: z + 1.4, w: w * 1.55, d: w * 1.55, h: w * 0.62, ...THATCH },
    { shape: 'box', x: door[0], y: door[1], z, w: 0.12, d: 0.7, h: 1.2, colour: 0x4a3322, look: 'wood', rot: turn },
    ...panes.map(([a, b]): Prop => ({ shape: 'box', x: a, y: b, z: z + 0.65, w: 0.16, d: 0.4, h: 0.42, colour: 0xffd98a, look: 'glow', rot: turn + (b > y ? 0.78 : -0.78) })),
    { shape: 'sphere', x: lamp[0], y: lamp[1], z: z + 0.95, w: 0.22, d: 0.22, h: 0.26, colour: 0xffc76a, look: 'glow' },
    pole(lamp[0], lamp[1], z, 1, 0.05)
  ];
};

/** A ladder that leans from one point up to another. */
export function ladder([ax, ay, az]: High, [bx, by, bz]: High): Prop[] {
  const n = Math.max(2, Math.floor((bz - az) / 0.42));
  const [dx, dy] = [bx - ax, by - ay];
  const long = Math.hypot(dx, dy) || 1;
  const [sx, sy] = [(-dy / long) * 0.22, (dx / long) * 0.22];
  return [
    ...[-1, 1].map((s) => beam([ax + sx * s, ay + sy * s, az], [bx + sx * s, by + sy * s, bz], 0.07, 0.07, { colour: 0x9a7a55, look: 'wood' })),
    ...Array.from({ length: n }, (_, i): Prop => {
      const f = (i + 0.6) / n;
      return { shape: 'box', x: mm(ax + dx * f), y: mm(ay + dy * f), z: mm(az + (bz - az) * f), w: 0.05, d: 0.46, h: 0.05, colour: 0x9a7a55, look: 'wood', rot: mm(Math.atan2(dy, dx)) };
    })
  ];
}

/** A footbridge nobody drives on: planks that sag between two platforms, a rope on each side. */
export function footbridge([ax, ay, az]: High, [bx, by, bz]: High): Prop[] {
  const long = Math.hypot(bx - ax, by - ay);
  const n = Math.max(4, Math.round(long / 0.55));
  const turn = Math.atan2(by - ay, bx - ax);
  const at = (f: number, up = 0, side = 0): High => [mm(ax + (bx - ax) * f - Math.sin(turn) * side), mm(ay + (by - ay) * f + Math.cos(turn) * side), mm(az + (bz - az) * f - 0.1 * long * (1 - (2 * f - 1) ** 2) * 0.9 + up)];
  const ropes = [-0.42, 0.42].flatMap((side) => [0, 0.25, 0.5, 0.75].map((f) => beam(at(f, 0.62, side), at(f + 0.25, 0.62, side), 0.045, 0.045, { colour: ROPE, look: 'fabric' })));
  return [
    ...Array.from({ length: n }, (_, i): Prop => {
      const [x, y, z] = at((i + 0.5) / n);
      return { shape: 'box', x, y, z: z - 0.05, w: 0.4, d: 0.86, h: 0.05, colour: i % 3 ? 0xb98a50 : 0xa37a48, look: 'wood', rot: mm(turn) };
    }),
    ...ropes
  ];
}

/** Washing on a line between two points: shirts, trousers, cloths. */
export function washing([ax, ay, az]: High, [bx, by, bz]: High, n: number, seed = 0): Prop[] {
  const turn = mm(Math.atan2(by - ay, bx - ax));
  return [
    beam([ax, ay, az], [bx, by, bz], 0.02, 0.02, { colour: ROPE, look: 'fabric' }),
    ...Array.from({ length: n }, (_, i): Prop => {
      const f = (i + 0.7) / (n + 0.4);
      const h = [0.5, 0.72, 0.4][(i + seed) % 3] as number;
      return { shape: 'box', x: mm(ax + (bx - ax) * f), y: mm(ay + (by - ay) * f), z: mm(az + (bz - az) * f - h + 0.02), w: [0.42, 0.34, 0.5][(i + seed) % 3] as number, d: 0.025, h, colour: CLOTH[(i * 5 + seed) % 6] as number, look: 'fabric', rot: turn };
    })
  ];
}

/** Lanterns of paper on a string that sags from one point to another. */
export function lanterns([ax, ay, az]: High, [bx, by, bz]: High, n: number): Prop[] {
  const at = (f: number): High => [mm(ax + (bx - ax) * f), mm(ay + (by - ay) * f), mm(az + (bz - az) * f - 0.5 * (1 - (2 * f - 1) ** 2))];
  return [
    ...[0, 0.25, 0.5, 0.75].map((f) => beam(at(f), at(f + 0.25), 0.02, 0.02, { colour: ROPE, look: 'fabric' })),
    ...Array.from({ length: n }, (_, i): Prop => {
      const [x, y, z] = at((i + 0.5) / n);
      return { shape: 'sphere', x, y, z: z - 0.24, w: 0.2, d: 0.2, h: 0.24, colour: [0xffc76a, 0xffa35a, 0xffe2a0][i % 3] as number, look: 'glow' };
    })
  ];
}

/** Baskets of fruit and roots, one beside the other. */
export const baskets = (x: number, y: number, z: number, n: number, dx = 0.62, dy = 0): Prop[] =>
  Array.from({ length: n }, (_, i): Prop[] => [
    { shape: 'barrel', x: mm(x + i * dx), y: mm(y + i * dy), z, w: 0.5, d: 0.5, h: 0.42, colour: 0xb08650 },
    { shape: 'sphere', x: mm(x + i * dx), y: mm(y + i * dy), z: z + 0.28, w: 0.42, d: 0.42, h: 0.3, colour: [0xe8a02f, 0x7fae3c, 0xc9384a, 0xf2c230][i % 4] as number }
  ]).flat();

/** A box of earth with herbs and flowers in it. */
export const planter = (x: number, y: number, z: number, rot = 0): Prop[] => [
  { shape: 'box', x, y, z, w: 1.3, d: 0.42, h: 0.34, colour: 0x8a6844, look: 'wood', rot },
  ...[-0.42, 0, 0.42].map((s, i): Prop => ({ shape: i === 1 ? 'flower' : 'fern', x: mm(x + Math.cos(rot) * s), y: mm(y + Math.sin(rot) * s), z: z + 0.28, w: 0.55, d: 0.55, h: i === 1 ? 0.62 : 0.4, colour: i === 1 ? 0xf28a2e : 0x4f9a44 }))
];

/** A barrel the rain from a roof runs into along half a bamboo cane. */
export const rainBarrel = (x: number, y: number, z: number, from: Spot, up = 1.5): Prop[] => [
  { shape: 'barrel', x, y, z, w: 0.72, d: 0.72, h: 0.9, colour: 0x6f7f86 },
  { shape: 'cylinder', x, y, z: z + 0.86, w: 0.6, d: 0.6, h: 0.03, colour: 0x6fa8b8, look: 'water' },
  beam([from[0], from[1], z + up], [x, y, z + 1.12], 0.1, 0.07, { colour: BAMBOO, look: 'wood' })
];

/** Somebody of the village: where, which way they look, how tall, in what colour. */
export const person = (x: number, y: number, z: number, rot: number, h = 1.05, colour = 0xe0632f, sits = false): Prop => ({ shape: sits ? 'sitter' : 'person', x, y, z, w: h * 0.4, d: h * 0.4, h, colour, rot });

export interface Longhouse {
  /** Middle of its floor and how high that lies, length along the road, width between the walls. */
  readonly at: High;
  readonly long: number;
  readonly wide: number;
  readonly along: 'x' | 'y';
  /** Middle (across the house) and width of its two doorways, at the smaller coordinate and at the larger one. */
  readonly doors: readonly [readonly [number, number], readonly [number, number]];
  readonly high: number;
  readonly rise: number;
}
/**
 * A house on a platform that the road runs through from door to door: bamboo up to the sill, posts and open windows above it, a deep roof of
 * leaves that turns to glass while it hides the car. `inside` puts things in it by metres along and across.
 */
export function longhouse(o: Longhouse): { readonly walls: readonly Prop[]; readonly cover: NonNullable<Makeshift['covers']>[number]; inside(a: number, b: number): Spot } {
  const [cx, cy, z] = o.at;
  const flat = o.along === 'x';
  const spot = (a: number, b: number): Spot => (flat ? [mm(cx + a), mm(cy + b)] : [mm(cx + b), mm(cy + a)]);
  const box = (a: number, b: number, up: number, long: number, deep: number, h: number, more: Pick<Prop, 'colour' | 'look'>): Prop => {
    const [x, y] = spot(a, b);
    return { shape: 'box', x, y, z: mm(z + up), w: mm(flat ? long : deep), d: mm(flat ? deep : long), h: mm(h), ...more };
  };
  const wall = { colour: BAMBOO, look: 'boards' } as const;
  const timber = { colour: STRUT, look: 'wood' } as const;
  const bays = Math.round(o.long / 1.5);
  const walls: Prop[] = [];
  for (const s of [-1, 1]) {
    const b = (s * o.wide) / 2;
    walls.push(box(0, b, -0.1, o.long, 0.1, 0.8, wall), box(0, b, o.high - 0.34, o.long, 0.1, 0.34, wall), box(0, b + s * 0.03, 0.68, o.long + 0.1, 0.2, 0.06, timber));
    for (let i = 0; i <= bays; i++) walls.push(box((i / bays - 0.5) * o.long, b, -0.1, 0.14, 0.16, o.high + 0.1, timber));
    // Every other window has its mat half down.
    for (let i = 0; i < bays; i += 2) walls.push(box(((i + 0.5) / bays - 0.5) * o.long, b, o.high - 0.72, o.long / bays - 0.2, 0.04, 0.4, THATCH));
  }
  o.doors.forEach(([at, wide], k) => {
    const a = (k ? 1 : -1) * (o.long / 2);
    for (const [lo, hi] of [[-o.wide / 2, at - wide / 2], [at + wide / 2, o.wide / 2]] as const) if (hi - lo > 0.1) walls.push(box(a, (lo + hi) / 2, -0.1, 0.1, hi - lo, o.high + 0.1, wall));
    for (const s of [-1, 1]) walls.push(box(a, at + (s * wide) / 2, -0.1, 0.2, 0.16, o.high, timber));
    walls.push(box(a, at, o.high - 0.36, 0.22, wide + 0.3, 0.16, timber));
  });
  const over: Prop[] = [];
  const top = z + o.high;
  for (const s of [-1, 1]) {
    const [e, r] = [spot(0, s * (o.wide / 2 + 0.55)), spot(0, 0)];
    over.push(beam([e[0], e[1], top - 0.22], [r[0], r[1], top + o.rise], o.long + 1, 0.2, THATCH));
  }
  over.push(box(0, 0, o.high + o.rise + 0.04, o.long + 1.1, 0.34, 0.16, { colour: 0x8f7030, look: 'straw' }));
  // Gables of woven cane, in courses that grow narrower.
  for (const end of [-1, 1]) for (let k = 0; k < 4; k++) over.push(box((end * (o.long - 0.1)) / 2, 0, o.high + (k * o.rise) / 4, 0.08, o.wide * (1 - (k + 0.35) / 4), o.rise / 4, wall));
  const [w, d] = flat ? [o.long + 1, o.wide + 1.1] : [o.wide + 1.1, o.long + 1];
  return { walls, cover: { rect: [mm(cx - w / 2), mm(cy - d / 2), mm(cx + w / 2), mm(cy + d / 2)], clearance: mm(top - 0.25), props: over }, inside: spot };
}
