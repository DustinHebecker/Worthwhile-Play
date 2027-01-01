/** Toys and furniture as big as a small car sees them (data): a doll's house, a bed, a play tunnel, building bricks, a castle of cardboard, a wooden railway. */
import { beam, legs, placed } from './things';
import type { Vec2 } from '../track';
import type { Makeshift, MoverLook, Prop } from './types';

type Look = Pick<Prop, 'colour' | 'look'>;
type Cover = NonNullable<Makeshift['covers']>[number];
const mm = (v: number): number => Math.round(v * 1000) / 1000;
export const box = (x: number, y: number, z: number, w: number, d: number, h: number, more: Look, rot = 0): Prop => ({ shape: 'box', x: mm(x), y: mm(y), z: mm(z), w: mm(w), d: mm(d), h: mm(h), ...more, rot });
const wood = (colour: number): Look => ({ colour, look: 'wood' });
const WHITE = { colour: 0xf4f1ea, look: 'gloss' } as const;

/** A building brick with its studs, `nx` by `ny` of them. */
export function brick(x: number, y: number, z: number, nx: number, ny: number, colour: number, high = 0.72, rot = 0): Prop[] {
  const S = 0.6;
  return placed([
    box(0, 0, 0, nx * S, ny * S, high, { colour, look: 'gloss' }),
    ...Array.from({ length: nx * ny }, (_, i): Prop => ({ shape: 'cylinder', x: ((i % nx) + 0.5 - nx / 2) * S, y: (Math.floor(i / nx) + 0.5 - ny / 2) * S, z: high, w: 0.36, d: 0.36, h: 0.13, colour, look: 'gloss' }))
  ], [x, y, z], rot);
}
/** A tower of bricks, each a little turned; only the studs on top show. */
export const bricks = (x: number, y: number, colours: readonly number[], nx = 3, ny = 2): Prop[] => colours.flatMap((c, i) => brick(x + (i % 2) * 0.1, y, i * 0.72, nx, ny, c, 0.72, (i % 3) * 0.12 - 0.08).slice(0, i === colours.length - 1 ? undefined : 1));

/**
 * A doll's house the road runs through along y, open towards −x as such houses are: below the living room and the kitchen on both sides of
 * the road, above it the bedrooms, a red roof. `z`: the floor.
 */
export function dollhouse(x: number, y: number, z: number, long: number, wide: number, lane: number): { readonly walls: readonly Prop[]; readonly cover: Cover } {
  const [pink, high, floor] = [{ colour: 0xf3b9c6, look: 'plaster' } as const, 2.5, 2.5];
  const [x0, x1, y0, y1] = [x - wide / 2, x + wide / 2, y - long / 2, y + long / 2];
  const side = (wide - lane) / 2;
  const ends = (up: number, h: number, more: Look, gap = lane): Prop[] => [y0, y1].flatMap((e) => [-1, 1].map((s) => box(x + s * (gap / 2 + (wide - gap) / 4), e, z + up, (wide - gap) / 2, 0.14, h, more)));
  return {
    walls: [
      box(x1, y, z, 0.14, long, high, pink), ...ends(0, high, pink), ...[y0, y1].flatMap((e) => [-1, 1].map((s) => box(x + s * (lane / 2 + 0.05), e, z, 0.16, 0.22, high, WHITE))),
      box(x + side / 2 + lane / 2, y, z, side, 0.1, high, { colour: 0xfde4b8, look: 'plaster' }),
      // The open side: posts only.
      ...[y0, y, y1].map((e) => box(x0, e, z, 0.18, 0.18, high, WHITE)),
      // A sofa with cushions, a table, a lamp; a cooker, a sink, a fridge; pictures on the wall.
      ...placed([box(0, 0, 0, 2.2, 0.9, 0.42, { colour: 0x2f8f9a, look: 'fabric' }), box(0, 0.38, 0.4, 2.2, 0.2, 0.55, { colour: 0x2f8f9a, look: 'fabric' }), box(-0.6, 0.15, 0.42, 0.5, 0.2, 0.36, { colour: 0xf2c230, look: 'fabric' })], [x1 - 0.75, y - long / 4, z], -Math.PI / 2),
      ...legs([x0 + 0.35, y - long / 4 - 0.6, x0 + 1.15, y - long / 4 + 0.6], z + 0.62, 0.08, wood(0x8a5a34)), box(x0 + 0.75, y - long / 4, z + 0.6, 0.9, 1.4, 0.07, wood(0xa87444)),
      ...[[0, 0xf4f1ea, 1.05], [0.95, 0xe8452f, 1.05], [1.9, 0xbfe0f0, 1.9]].map(([a, c, h]) => box(x1 - 0.45, y + 0.7 + (a as number), z, 0.75, 0.86, h as number, { colour: c as number, look: 'gloss' })),
      box(x1 - 0.1, y - long / 4, z + 1.35, 0.05, 0.9, 0.6, { colour: 0xf2c230, look: 'plain' }), { shape: 'flower', x: x0 + 0.75, y: y - long / 4, z: z + 0.66, w: 0.34, d: 0.34, h: 0.5, colour: 0xe85a7a }
    ],
    cover: {
      rect: [x0, y0, x1, y1],
      clearance: z + high,
      props: [
        box(x, y, z + floor, wide + 0.1, long + 0.1, 0.14, wood(0xe3c79a)), box(x1, y, z + floor, 0.14, long, 2, pink), ...[y0, y1].flatMap((e) => [box(x, e, z + floor + 0.14, wide, 0.14, 1.9, pink), box(x, e + Math.sign(e - y) * 0.06, z + floor + 0.7, 1.1, 0.06, 0.9, { colour: 0xbfe0f0, look: 'glass' })]),
        box(x + 0.3, y - long / 4, z + floor + 0.14, 2.4, 1.3, 0.5, { colour: 0xf3c9d2, look: 'fabric' }), box(x + 1.2, y - long / 4, z + floor + 0.6, 0.5, 1, 0.2, WHITE), box(x + 0.9, y + long / 4, z + floor + 0.14, 1.4, 0.8, 0.9, wood(0x9a6a3c)),
        ...[-1, 1].map((s) => beam([x + s * (wide / 2 + 0.4), y, z + floor + 1.9], [x, y, z + floor + 3.9], long + 0.7, 0.16, { colour: 0xd23c3c, look: 'brick' })), box(x + 1.1, y + long * 0.2, z + floor + 2.6, 0.6, 0.6, 1.6, { colour: 0xb5533c, look: 'brick' })
      ]
    }
  };
}

/** Big books on one another, each shorter than the one below: a stair from `from` up to a height at `to`, as broad as `wide`. */
export function bookStair(from: Vec2, to: Vec2, high: number, wide: number): Prop[] {
  const [long, rot, n] = [Math.hypot(to[0] - from[0], to[1] - from[1]), Math.atan2(to[1] - from[1], to[0] - from[0]), Math.round(high / 0.5)];
  const h = high / n;
  return Array.from({ length: n }, (_, i): Prop[] => {
    // Its front edge stays below the slope the road runs up.
    const front = ((i + 1.15) / n) * long;
    const mid = (front + long) / 2;
    const at = (more: number, w: number, d: number, z: number, t: number, look: Look): Prop => box(from[0] + Math.cos(rot) * (mid + more), from[1] + Math.sin(rot) * (mid + more), i * h + z, w, d, t, look, rot);
    const len = Math.max(0.5, long - front);
    return [at(0, len, wide, 0, h * 0.14, { colour: BOOKS[i % 5] as number, look: 'plain' }), at(0.04, len, wide - 0.16, h * 0.14, h * 0.72, { colour: 0xefe6d2, look: 'plain' }), at(0, len, wide, h * 0.86, h * 0.14, { colour: BOOKS[i % 5] as number, look: 'plain' })];
  }).flat();
}
const BOOKS = [0x2f7fd1, 0xd23c3c, 0x2f9e5a, 0x8a5fa8, 0xe8772a] as const;

/** A bed with its legs, boards, mattress, a blanket that hangs down on one side, pillows; `top`: how high one lies. */
export function bed([x0, y0, x1, y1]: readonly [number, number, number, number], top: number): { readonly props: readonly Prop[]; readonly cover: Cover } {
  const [x, y, w, d] = [(x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0];
  const frame = wood(0x8a6a4a);
  return {
    props: legs([x0, y0, x1, y1], top - 0.9, 0.7, wood(0x7a5a3c)),
    cover: {
      rect: [x0 - 0.3, y0 - 0.3, x1 + 0.3, y1 + 0.3],
      clearance: top - 1.1,
      props: [
        box(x, y, top - 1.1, w, d, 0.3, frame), box(x, y, top - 0.8, w - 0.3, d - 0.3, 0.74, { colour: 0xf1ede2, look: 'fabric' }), box(x, y1 + 0.1, top - 1.1, w, 0.3, 2.6, frame),
        // The blanket over the back half, folded at its end; two pillows, a teddy tucked in.
        box(x + w * 0.1, y1 - d * 0.16, top - 0.1, w * 0.74, d * 0.3, 0.36, { colour: 0x5f8fc4, look: 'fabric' }), ...[0, 1, 2, 3, 4, 5].map((i) => box(x - w * 0.2 + i * w * 0.12, y1 - d * 0.16, top + 0.25, w * 0.05, d * 0.3, 0.03, { colour: i % 2 ? 0xf2c230 : 0xf4f1ea, look: 'fabric' })),
        box(x0 + 2.6, y1 - 1.7, top - 0.1, 3.6, 2.3, 0.7, WHITE), { shape: 'teddy', x: x0 + 3, y: y1 - 1.8, z: top + 0.5, w: 1.7, d: 1.6, h: 2.3, colour: 0xd9c3a0, rot: -1.2 }
      ]
    }
  };
}

/** A play tunnel of cloth on hoops, along y; `z`: the floor. */
export function playTunnel(x: number, y: number, z: number, long: number, d: number): { readonly walls: readonly Prop[]; readonly cover: Cover } {
  const n = Math.round(long / 1.1);
  const colours = [0xd23c3c, 0xf2c230, 0x2f7fd1, 0x2f9e5a] as const;
  const r = d / 2;
  /** One ring as flat strips round it, from the floor on one side to the floor on the other. */
  const ring = (i: number, from: number, to: number): Prop[] => Array.from({ length: to - from }, (_, k): Prop => {
    const a = ((from + k + 0.5) / 12) * Math.PI;
    return beam([x + Math.cos(a - 0.14) * r, y - long / 2 + (i + 0.5) * (long / n), z + Math.sin(a - 0.14) * r], [x + Math.cos(a + 0.14) * r, y - long / 2 + (i + 0.5) * (long / n), z + Math.sin(a + 0.14) * r], long / n, 0.06, { colour: colours[i % 4] as number, look: 'fabric' });
  });
  return {
    // Its sides always stand there; only what is overhead turns to glass.
    walls: [...[-1, 1].map((s) => box(x + s * (r - 0.06), y, z, 0.1, long, 0.5, { colour: 0x2f7fd1, look: 'fabric' })), ...Array.from({ length: n }, (_, i) => [...ring(i, 0, 4), ...ring(i, 8, 12)]).flat()],
    cover: { rect: [x - r, y - long / 2, x + r, y + long / 2], clearance: z + r * 0.8, props: Array.from({ length: n }, (_, i) => ring(i, 4, 8)).flat() }
  };
}

/** A gate with two towers, cut out of cardboard boxes; the road runs through it along the direction `rot`. */
export const cardboardGate = (x: number, y: number, z: number, wide: number, rot: number): Prop[] => {
  const tone = [0xc39a68, 0xb58a58] as const;
  return placed([
    ...[-1, 1].flatMap((s, k) => [box(0, s * (wide / 2 + 0.9), 0, 1.8, 1.7, 3.4, { colour: tone[k] as number, look: 'plain' }), ...[-0.6, 0, 0.6].flatMap((a) => [box(a, s * (wide / 2 + 0.16), 3.4, 0.36, 0.2, 0.4, { colour: tone[k] as number }), box(a, s * (wide / 2 + 1.64), 3.4, 0.36, 0.2, 0.4, { colour: tone[k] as number })]), box(-0.92, s * (wide / 2 + 0.9), 1.5, 0.04, 0.5, 0.8, { colour: 0x4a3626 }), box(-0.93, s * (wide / 2 + 0.9), 0.5, 0.03, 1.1, 0.16, { colour: 0xd23c3c })]),
    box(0, 0, 2.2, 0.5, wide + 0.2, 0.9, { colour: 0xcaa473 }), ...[-0.33, 0, 0.33].map((a) => box(0, a * wide, 3.1, 0.5, 0.4, 0.35, { colour: 0xcaa473 }))
  ], [x, y, z], rot);
};

/** A wooden train, twice as big as life. */
const wheels = (r: number): Prop[] => [-0.3, 0.3].flatMap((x) => [-0.22, 0.22].map((y): Prop => ({ shape: 'wheel', x, y, z: 0.04, w: r, d: 0.1, h: r, colour: 0x2b2e33 })));
const wagon = (colour: number, load: readonly Prop[]): Prop[] => [
  ...wheels(0.26), box(0, 0, 0.22, 1, 0.56, 0.12, wood(0x8a5a34)), ...[-0.25, 0.25].map((y) => box(0, y, 0.34, 1, 0.07, 0.26, wood(colour))), ...[-0.46, 0.46].map((x) => box(x, 0, 0.34, 0.07, 0.5, 0.26, wood(colour))), ...load
];
export const TRAIN_LOOK: MoverLook = {
  parts: [
    [...wheels(0.34), box(0, 0, 0.22, 1.12, 0.52, 0.14, wood(0x2f9e5a)), { shape: 'cylinder', axis: 'x', x: 0.2, y: 0, z: 0.36, w: 0.7, d: 0.44, h: 0.44, colour: 0xd23c3c, look: 'wood' }, { shape: 'cylinder', x: 0.38, y: 0, z: 0.76, w: 0.15, d: 0.15, h: 0.28, colour: 0x2b2e33, look: 'gloss' }, box(-0.34, 0, 0.36, 0.38, 0.52, 0.52, wood(0x2f7fd1)), box(-0.34, 0, 0.88, 0.52, 0.64, 0.07, wood(0xe8b020))],
    wagon(0xe8b020, [{ shape: 'sphere', x: -0.18, y: 0, z: 0.42, w: 0.38, d: 0.38, h: 0.38, colour: 0xd23c3c, look: 'gloss' }, { shape: 'sphere', x: 0.22, y: 0, z: 0.42, w: 0.38, d: 0.38, h: 0.38, colour: 0x5aa0d8, look: 'gloss' }]),
    wagon(0x2f7fd1, [box(0, 0, 0.36, 0.74, 0.38, 0.34, { colour: 0x2f9e5a, look: 'gloss' })]),
    wagon(0xd23c3c, [{ shape: 'teddy', x: 0, y: 0, z: 0.36, w: 0.5, d: 0.5, h: 0.7, colour: 0xd9c3a0 }])
  ]
};
/** Sleepers and the two rails along a closed line. */
export const railway = (line: readonly Vec2[]): Prop[] =>
  line.flatMap((p, i): Prop[] => {
    const q = line[(i + 1) % line.length] as Vec2;
    const [x, y, rot, w] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, Math.atan2(q[1] - p[1], q[0] - p[0]), Math.hypot(q[0] - p[0], q[1] - p[1])];
    const side = (o: number): Prop => box(x - Math.sin(rot) * o, y + Math.cos(rot) * o, 0.006, w + 0.04, 0.08, 0.024, wood(0xd9a566), rot);
    return [side(0.22), side(-0.22), box(x, y, 0, 0.2, 0.68, 0.014, wood(0xb07f45), rot)];
  });
