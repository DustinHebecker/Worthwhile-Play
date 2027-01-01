/** Things that have been put away in an attic, as big as a small car sees them (data): a wardrobe one drives through, a den of blankets, a chimney with its soot door, suitcases, a clock. */
import { beam, legs, placed } from './things';
import { box } from './room-things';
import type { Vec2 } from '../track';
import type { Makeshift, Prop } from './types';

type Look = Pick<Prop, 'colour' | 'look'>;
type Cover = NonNullable<Makeshift['covers']>[number];
interface Passage { readonly walls: readonly Prop[]; readonly cover: Cover }
const wood = (colour: number): Look => ({ colour, look: 'wood' });
const cloth = (colour: number): Look => ({ colour, look: 'fabric' });
const BRASS: Look = { colour: 0xc9a227, look: 'metal' };
const COATS = [0x7a3b3b, 0x3f5672, 0x6b6a3a, 0x8a6a8f, 0x4f6a52, 0xa8763e, 0x2f4f5f] as const;

/** A wardrobe whose doors stand open towards −x and whose back has lost its panels: the road runs through along x, between the coats. */
export function wardrobe(x: number, y: number, deep: number, wide: number, high: number, lane: number): Passage {
  const [x0, x1, y0, y1] = [x - deep / 2, x + deep / 2, y - wide / 2, y + wide / 2];
  const oak = wood(0x7a4a2a);
  const side = (wide - lane) / 2;
  return {
    walls: [
      ...[y0, y1].map((b) => box(x, b, 0, deep, 0.3, high, oak)), ...[-1, 1].map((s) => box(x1, y + s * (lane / 2 + 0.3 + side / 2), 0, 0.2, side - 0.3, high, wood(0x6b3f24))),
      // Planks of the back that have broken off at all heights.
      ...[-1.1, -0.55, 0.1, 0.7, 1.2].map((a, i) => box(x1, y + (a * lane) / 2.6, 2.6 + (i % 3) * 0.5, 0.16, 0.46, high - 2.6 - (i % 3) * 0.5, wood(0x6b3f24))),
      // Its doors, open.
      ...[-1, 1].map((s) => box(x0 - 2.4, y + s * (wide / 2 + 0.5), 0.3, 5, 0.24, high - 0.6, wood(0x8a5632), s * -0.16)), ...[-1, 1].map((s): Prop => ({ shape: 'sphere', x: x0 - 4.4, y: y + s * (wide / 2 + 0.2), z: high * 0.45, w: 0.5, d: 0.5, h: 0.5, ...BRASS })),
      // Coats on both sides, shoes below them.
      ...[-1, 1].flatMap((s) => Array.from({ length: 5 }, (_, i): Prop => ({ shape: 'curtain', x: x0 + 1 + i * ((deep - 1.6) / 4), y: y + s * (lane / 2 + 0.3 + side * 0.45), z: 1, w: side * 0.8, d: 0.7, h: high - 3.2 - (i % 3) * 0.6, colour: COATS[(i * 2 + (s > 0 ? 3 : 0)) % 7] as number, look: 'fabric', rot: 0.12 * s }))),
      ...[-1, 1].flatMap((s) => [0, 1, 2].map((i) => box(x0 + 1.6 + i * 2.1, y + s * (lane / 2 + 1), 0, 1.3, 0.5, 0.5, { colour: [0x3a2a20, 0x8a4a32, 0x24262b][i] as number, look: 'gloss' }, s * 0.2)))
    ],
    cover: {
      rect: [x0, y0, x1, y1],
      clearance: high - 2,
      props: [box(x, y, high, deep + 0.6, wide + 0.6, 0.5, wood(0x6b3f24)), ...[-1, 1].map((s): Prop => ({ shape: 'cylinder', axis: 'x', x, y: y + s * (lane / 2 + 0.3 + side * 0.45), z: high - 1.8, w: deep - 0.2, d: 0.24, h: 0.24, ...BRASS })), box(x - 0.6, y, high + 0.5, 3.4, 5, 1.6, { colour: 0xc49a62, look: 'plain' }), box(x + 1.8, y - 3, high + 0.5, 2, 3, 1, { colour: 0x3f5672, look: 'fabric' })]
    }
  };
}

/** A den of blankets hung over a line, along y, with a string of lights in it. */
export function den(x: number, y: number, long: number, wide: number, high: number): Passage {
  const n = Math.round(long / 2.4);
  const tones = [0xa8503c, 0xd9b04c, 0x3f6f78, 0x8a5f7a] as const;
  const part = (i: number, s: number, from: number, to: number): Prop => {
    const at = y - long / 2 + (i + 0.5) * (long / n);
    return beam([x + s * (wide / 2) * (1 - from), at, high * from], [x + s * (wide / 2) * (1 - to), at, high * to], long / n + 0.04, 0.07, cloth(tones[i % 4] as number));
  };
  const all = (from: number, to: number): Prop[] => Array.from({ length: n }, (_, i) => [part(i, 1, from, to), part(i, -1, from, to)]).flat();
  return {
    walls: [...[-1, 1].map((s) => box(x + s * (wide / 2 - 0.1), y, 0, 0.3, long, 0.34, cloth(0x6b4a3a))), ...all(0, 0.5), ...[-1, 1].map((e) => box(x + wide * 0.62, y + e * (long / 2 + 0.9), 0, 0.3, 0.3, high + 0.5, wood(0x7a5636)))],
    cover: {
      rect: [x - wide / 2, y - long / 2, x + wide / 2, y + long / 2],
      clearance: high * 0.5,
      props: [...all(0.5, 1), { shape: 'cylinder', axis: 'y', x, y, z: high - 0.04, w: 0.08, d: long + 2, h: 0.08, colour: 0xe8dcc0, look: 'fabric' }, ...Array.from({ length: n * 2 }, (_, i): Prop => ({ shape: 'sphere', x: x + (i % 2 ? 0.3 : -0.3), y: y - long / 2 + (i + 0.5) * (long / n / 2), z: high * 0.72, w: 0.18, d: 0.18, h: 0.18, colour: 0xffe08a, look: 'glow' }))]
    }
  };
}

/** The chimney with its soot doors off: a low way straight through the bricks along y. */
export function chimney(x: number, y: number, wide: number, long: number, high: number, gap: number, up: number): Passage {
  const brick: Look = { colour: 0xa8543c, look: 'brick' };
  const side = (wide - gap) / 2;
  return {
    walls: [
      ...[-1, 1].map((s) => box(x + s * (gap / 2 + side / 2), y, 0, side, long, high, brick)), ...[-1, 1].map((s) => box(x + s * (gap / 2 + side / 2 + 0.1), y, 0, side + 0.2, long + 0.4, 0.4, { colour: 0x8f4632, look: 'brick' })),
      // The iron doors, hanging open; heaps of soot.
      ...[-1, 1].map((e) => box(x - gap / 2 - 0.55, y + e * (long / 2 + 0.06), 0.1, 1, 0.1, up - 0.2, { colour: 0x2b2e33, look: 'metal' })), ...[[-1, 1], [1, -1]].map(([e, s]): Prop => ({ shape: 'heap', x: x + (s as number) * (gap / 2 + 1.3), y: y + (e as number) * (long / 2 + 1), w: 1.8, d: 1.6, h: 0.6, colour: 0x2f2c2b, look: 'sand' }))
    ],
    cover: { rect: [x - wide / 2, y - long / 2, x + wide / 2, y + long / 2], clearance: up, props: [box(x, y, up, gap + 0.04, long, high - up, brick), ...[-1, 1].map((e) => box(x, y + e * (long / 2 + 0.05), up, gap + 0.8, 0.2, 0.3, { colour: 0x8b8f93, look: 'concrete' }))] }
  };
}

/** Suitcases and trunks piled up: a stair from `from` up to a height at `to`, as broad as `wide`. */
export function cases(from: Vec2, to: Vec2, high: number, wide: number): Prop[] {
  const [long, rot, n] = [Math.hypot(to[0] - from[0], to[1] - from[1]), Math.atan2(to[1] - from[1], to[0] - from[0]), Math.round(high / 0.8)];
  const h = high / n;
  const tones = [0x8a4a32, 0x4f6a52, 0xa8763e, 0x3f5672] as const;
  return Array.from({ length: n }, (_, i): Prop[] => {
    // Each begins where the board above it is already higher.
    const front = ((i + 1.5) / n) * long;
    if (front > long - 0.5) return [];
    const [len, mid] = [long - front, (front + long) / 2];
    const on = (along: number, across: number, z: number, w: number, d: number, t: number, look: Look): Prop => box(from[0] + Math.cos(rot) * (mid + along) - Math.sin(rot) * across, from[1] + Math.sin(rot) * (mid + along) + Math.cos(rot) * across, i * h + z, w, d, t, look, rot);
    return [on(0, 0, 0, len, wide, h - 0.03, { colour: tones[i % 4] as number, look: 'plain' }), ...[-0.3, 0.3].flatMap((a) => [-1, 1].map((s) => on(a * len, s * (wide / 2), 0, 0.3, 0.06, h - 0.03, { colour: 0x4a2f1e, look: 'plain' }))), on(0, wide / 2 + 0.05, h * 0.5, 0.7, 0.1, 0.14, BRASS), on(0, -wide / 2 - 0.05, h * 0.5, 0.7, 0.1, 0.14, BRASS)];
  }).flat();
}

/** A grandfather clock without its pendulum: that swings on its own. */
export const clock = (x: number, y: number, h: number): Prop[] => [
  box(x, y, 0, 3.4, 2, 1.4, wood(0x5a3218)), box(x, y, 1.4, 2.6, 1.6, h - 5, wood(0x6b3f24)), box(x, y, h - 3.6, 3.4, 2, 3.2, wood(0x5a3218)), { shape: 'cone', x, y, z: h - 0.4, w: 3.8, d: 2.2, h: 1.2, ...wood(0x6b3f24) },
  { shape: 'cylinder', axis: 'y', x, y: y - 1.02, z: h - 3.3, w: 2.6, d: 0.12, h: 2.6, colour: 0xf4efdf }, box(x, y - 1.1, h - 2, 0.12, 0.04, 1, { colour: 0x24262b }), box(x + 0.35, y - 1.1, h - 2.05, 0.8, 0.04, 0.12, { colour: 0x24262b })
];
/** A dressmaker's dummy, a standing mirror, a rocking horse, a gramophone, a lamp with its shade, a globe, a pram. */
export const dummy = (x: number, y: number): Prop[] => [{ shape: 'cylinder', x, y, w: 1.8, d: 1.8, h: 0.2, ...wood(0x6b3f24) }, { shape: 'cylinder', x, y, z: 0.2, w: 0.2, d: 0.2, h: 2.6, ...wood(0x6b3f24) }, { shape: 'sphere', x, y, z: 2.4, w: 1.9, d: 1.4, h: 1.8, ...cloth(0xd9c3a0) }, { shape: 'sphere', x, y, z: 3.5, w: 2.1, d: 1.5, h: 2.1, ...cloth(0xd9c3a0) }, { shape: 'cylinder', x, y, z: 5.3, w: 0.6, d: 0.6, h: 0.6, ...wood(0x6b3f24) }];
export const mirror = (x: number, y: number, rot: number): Prop[] => placed([...[-1.6, 1.6].map((a) => box(a, 0, 0, 0.3, 1.4, 5.6, wood(0x8a5a34))), box(0, 0, 1, 2.9, 0.14, 5, { colour: 0xc9dbe0, look: 'glass' }), box(0, 0, 0.8, 3, 0.24, 0.24, BRASS), box(0, 0, 6, 3, 0.24, 0.24, BRASS)], [x, y, 0], rot);
export const rocker = (x: number, y: number, rot: number): Prop[] => placed([
  ...[-0.6, 0.6].flatMap((s) => [beam([-2, s, 0.5], [0, s, 0.1], 0.2, 0.2, wood(0xc8402f)), beam([0, s, 0.1], [2, s, 0.5], 0.2, 0.2, wood(0xc8402f)), ...[-1, 1].map((a) => beam([a * 1.3, s, 0.3], [a * 0.9, s * 0.6, 2], 0.26, 0.26, wood(0xe8dcc0)))]),
  { shape: 'sphere', x: 0, y: 0, z: 1.6, w: 3, d: 1.3, h: 1.5, ...wood(0xe8dcc0) }, beam([1.1, 0, 2.4], [1.9, 0, 4], 0.5, 0.7, wood(0xe8dcc0)), { shape: 'sphere', x: 2.2, y: 0, z: 3.6, w: 1.5, d: 0.6, h: 0.8, ...wood(0xe8dcc0) }, box(0, 0, 2.9, 1, 1.2, 0.3, cloth(0xa8503c)), beam([1, 0, 3], [1.6, 0, 4.3], 0.2, 0.3, { colour: 0x4a3626, look: 'straw' }), beam([-1.5, 0, 2.6], [-2.1, 0, 1.4], 0.3, 0.3, { colour: 0x4a3626, look: 'straw' })
], [x, y, 0], rot);
export const gramophone = (x: number, y: number, z: number): Prop[] => [box(x, y, z, 2, 2, 0.9, wood(0x7a4a2a)), { shape: 'cylinder', x, y, z: z + 0.9, w: 1.7, d: 1.7, h: 0.08, colour: 0x1c1d20, look: 'gloss' }, { shape: 'cylinder', x: x + 0.7, y: y + 0.6, z: z + 0.9, w: 0.2, d: 0.2, h: 1.5, ...BRASS }, { shape: 'cone', x: x - 0.1, y: y + 0.4, z: z + 2, w: 2, d: 2, h: 1.7, ...BRASS, pitch: 2.4 }];
export const lamp = (x: number, y: number): Prop[] => [{ shape: 'cylinder', x, y, w: 1.6, d: 1.6, h: 0.2, ...BRASS }, { shape: 'cylinder', x, y, z: 0.2, w: 0.16, d: 0.16, h: 6, ...BRASS }, { shape: 'cone', x, y, z: 5.4, w: 3, d: 3, h: 1.9, ...cloth(0xd98a4b) }];
export const globe = (x: number, y: number, z = 0): Prop[] => [{ shape: 'cylinder', x, y, z, w: 1.4, d: 1.4, h: 0.3, ...wood(0x6b3f24) }, { shape: 'cylinder', x, y, z: z + 0.2, w: 0.2, d: 0.2, h: 0.6, ...BRASS }, { shape: 'sphere', x, y, z: z + 0.6, w: 2.1, d: 2.1, h: 2.1, colour: 0x4f8fb0, look: 'gloss' }];
/** A table or a chest of drawers with something on it. */
export const chest = (x: number, y: number, w: number, d: number, h: number, colour: number, rows = 3): Prop[] => [box(x, y, 0.3, w, d, h - 0.3, wood(colour)), ...legs([x - w / 2, y - d / 2, x + w / 2, y + d / 2], 0.3, 0.3, wood(colour)), ...Array.from({ length: rows }, (_, i): Prop[] => [box(x, y - d / 2 - 0.05, 0.5 + (i * (h - 0.6)) / rows, w - 0.4, 0.08, (h - 0.6) / rows - 0.16, wood(0x9a6a3c)), ...[-0.25, 0.25].map((a) => box(x + a * w, y - d / 2 - 0.14, 0.5 + ((i + 0.4) * (h - 0.6)) / rows, 0.5, 0.12, 0.14, BRASS))]).flat()];
