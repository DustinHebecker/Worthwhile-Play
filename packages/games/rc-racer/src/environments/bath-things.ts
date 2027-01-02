/** Things of a bathroom as big as a small car sees them (data): a tub on feet, a wash stand with a curtain round it, a basket that has fallen over, a shower. */
import { box } from './room-things';
import { beam, placed } from './things';
import type { Makeshift, Prop } from './types';

type Look = Pick<Prop, 'colour' | 'look'>;
type Cover = NonNullable<Makeshift['covers']>[number];
export const WHITE: Look = { colour: 0xf7f7f5, look: 'gloss' };
export const STEEL: Look = { colour: 0xd5dadd, look: 'metal' };
const BRASS: Look = { colour: 0xd8b24a, look: 'metal' };
const tube = (x: number, y: number, z: number, w: number, h: number, more: Look): Prop => ({ shape: 'cylinder', x, y, z, w, d: w, h, ...more });

/** A tub `w` long and `d` wide whose underside is `up` above the floor and its rim at `rim`: dark enough under it, but one gets through between the feet. */
export function bathtub(x: number, y: number, w: number, d: number, up: number, rim: number): { readonly feet: readonly Prop[]; readonly cover: Cover } {
  return {
    feet: [-1, 1].flatMap((a) => [-1, 1].flatMap((s): Prop[] => {
      const [fx, fy] = [x + a * w * 0.3, y + s * d * 0.37];
      return [{ shape: 'sphere', x: fx, y: fy, z: 0, w: 0.9, d: 0.9, h: 0.8, ...BRASS }, beam([fx, fy, 0.5], [x + a * w * 0.33, y + s * d * 0.39, up + 0.35], 0.5, 0.5, BRASS)];
    })),
    cover: {
      rect: [x - w / 2, y - d / 2, x + w / 2, y + d / 2],
      clearance: up,
      props: [
        { shape: 'tub', x, y, z: up, w, d, h: rim - up, ...WHITE },
        // The mixer on its rim behind, with two taps; a board across with a book and a sponge.
        tube(x + 3, y + d / 2 - 0.2, rim, 0.5, 1.5, STEEL), { shape: 'cylinder', axis: 'y', x: x + 3, y: y + d / 2 - 1, z: rim + 1.3, w: 0.4, d: 1.9, h: 0.4, ...STEEL },
        ...[1.9, 4.1].map((a, i) => tube(x + a, y + d / 2 - 0.2, rim, 0.7, 0.6, { colour: i ? 0x3f7fc0 : 0xd9534f, look: 'gloss' }))
      ]
    }
  };
}

/** A wash stand on four legs with a curtain round it, the road along y under it: dark, a slit in the curtain at both ends. */
export function washStand(x: number, y: number, wide: number, long: number, high: number, gap: number, cloth: number): { readonly walls: readonly Prop[]; readonly cover: Cover } {
  const [x0, x1, y0, y1] = [x - wide / 2, x + wide / 2, y - long / 2, y + long / 2];
  const drape: Look = { colour: cloth, look: 'fabric' };
  const side = (wide - gap) / 2;
  const hang = (cx: number, cy: number, w: number, rot: number): Prop => ({ shape: 'curtain', x: cx, y: cy, z: 0.04, w, d: 0.34, h: high - 0.1, ...drape, rot });
  return {
    walls: [
      ...[x0 + 0.3, x1 - 0.3].flatMap((a) => [y0 + 0.3, y1 - 0.3].map((b) => box(a, b, 0, 0.5, 0.5, high, { colour: 0x9a6b43, look: 'wood' }))),
      hang(x1, y, long - 0.6, Math.PI / 2), ...[y0, y1].flatMap((b) => [-1, 1].map((s) => hang(x + s * (gap / 2 + side / 2), b, side, 0))),
      // Under it: the trap of the basin, buckets, bottles, a pile of towels.
      tube(x - wide * 0.3, y, high * 0.45, 0.7, high * 0.55, STEEL), { shape: 'cylinder', axis: 'x', x: x - wide * 0.4, y, z: high * 0.4, w: wide * 0.24, d: 0.6, h: 0.6, ...STEEL },
      tube(x - wide * 0.34, y + long * 0.3, 0, 1.6, 1.7, { colour: 0x3aa6a0, look: 'gloss' }), ...[0, 1, 2].map((i): Prop => ({ shape: 'bottle', x: x + wide * 0.36, y: y - long * 0.3 + i * 1.1, w: 0.8, d: 0.6, h: 1.8 + (i % 2) * 0.4, colour: [0xf0a03c, 0x7b5ea7, 0x5aa469][i] as number })),
      { shape: 'towel', x: x - wide * 0.34, y: y - long * 0.3, w: 2, d: 1.6, h: 1, colour: 0xffffff }
    ],
    cover: {
      rect: [x0, y0, x1, y1],
      clearance: high,
      props: [
        box(x, y, high, wide + 0.4, long + 0.4, 0.5, { colour: 0xb98a58, look: 'wood' }), { shape: 'basin', x: x - 0.6, y, z: high + 0.5, w: wide * 0.66, d: wide * 0.8, h: 1.6, ...WHITE, rot: 0 },
        tube(x - wide * 0.42, y, high + 0.5, 0.5, 2.6, STEEL), { shape: 'cylinder', axis: 'x', x: x - wide * 0.3, y, z: high + 2.7, w: wide * 0.26, d: 0.36, h: 0.36, ...STEEL },
        tube(x - wide * 0.2, y - long * 0.38, high + 0.5, 1, 1.3, { colour: 0x7fb7d9, look: 'glass' }), ...[-0.2, 0.24].map((a, i) => beam([x - wide * 0.2 + a, y - long * 0.38, high + 0.7], [x - wide * 0.2 + a * 3, y - long * 0.38 + 0.2, high + 3], 0.16, 0.2, { colour: i ? 0xd9534f : 0x3f7fc0, look: 'gloss' }))
      ]
    }
  };
}

/** A laundry basket of wicker that has fallen over, along y; clothes have slid out of it. */
export function basket(x: number, y: number, z: number, long: number, d: number): { readonly walls: readonly Prop[]; readonly cover: Cover } {
  const r = d / 2;
  const n = 7;
  const tones = [0xc9a878, 0xb5946a] as const;
  const strip = (i: number, k: number): Prop => {
    const [a, b] = [((k - 0.06) / 12) * Math.PI, ((k + 1.06) / 12) * Math.PI];
    const at = y - long / 2 + (i + 0.5) * (long / n);
    return beam([x + Math.cos(a) * r, at, z + Math.sin(a) * r], [x + Math.cos(b) * r, at, z + Math.sin(b) * r], (long / n) * 0.94, 0.1, { colour: tones[(i + k) % 2] as number, look: 'straw' });
  };
  const ring = (from: number, to: number): Prop[] => Array.from({ length: n * (to - from) }, (_, j) => strip(j % n, from + Math.floor(j / n)));
  return {
    walls: [...[-1, 1].map((s) => box(x + s * r, y, z, 0.16, long, 0.5, { colour: 0xa98658, look: 'straw' })), ...ring(0, 4), ...ring(8, 12)],
    cover: { rect: [x - r, y - long / 2, x + r, y + long / 2], clearance: z + r * 0.8, props: ring(4, 8) }
  };
}

/** A rain shower over its tray: a pane of glass towards the room, pole and head. */
export const shower = (x: number, y: number, high: number): Prop[] => [
  tube(x, y, high, 4.4, 0.3, STEEL), tube(x, y, high + 0.3, 0.5, 1, STEEL), { shape: 'cylinder', axis: 'x', x: x + 3.2, y, z: high + 1.1, w: 6.6, d: 0.36, h: 0.36, ...STEEL }
];
/** A jet of the shower: falling streaks and the splash on the ground. */
export const JET: readonly Prop[] = [
  ...Array.from({ length: 9 }, (_, i): Prop => ({ shape: 'cylinder', x: Math.cos(i * 0.9) * (0.2 + (i % 3) * 0.24), y: Math.sin(i * 0.9) * (0.2 + (i % 3) * 0.24), z: 0.05 + (i % 2) * 0.9, w: 0.035, d: 0.035, h: 6, colour: 0xd9eef8, look: 'glass' })),
  { shape: 'cylinder', x: 0, y: 0, w: 1.9, d: 1.9, h: 0.014, colour: 0xbfe2f0, look: 'water' }
];

/** A toothbrush that lies there. */
export const brush = (x: number, y: number, rot: number, colour: number): Prop[] => placed([box(0, 0, 0.05, 5, 0.3, 0.2, { colour, look: 'gloss' }), box(2.1, 0, 0.24, 1.2, 0.34, 0.5, { colour: 0xffffff, look: 'straw' })], [x, y, 0], rot);
/** A washing machine: a round door one looks into, buttons, a drawer; its front towards +y. */
export const washer = (x: number, y: number, w: number, h: number): Prop[] => [
  box(x, y, 0, w, w * 0.9, h, WHITE), { shape: 'cylinder', axis: 'y', x, y: y + w * 0.45, z: h * 0.2, w: w * 0.64, d: 0.3, h: w * 0.64, ...STEEL }, { shape: 'cylinder', axis: 'y', x, y: y + w * 0.47, z: h * 0.2 + w * 0.07, w: w * 0.5, d: 0.3, h: w * 0.5, colour: 0x4f6f88, look: 'glass' },
  box(x - w * 0.28, y + w * 0.455, h * 0.85, w * 0.34, 0.1, h * 0.1, { colour: 0xe3e7ea, look: 'gloss' }), { shape: 'cylinder', axis: 'y', x: x + w * 0.1, y: y + w * 0.47, z: h * 0.85, w: h * 0.1, d: 0.3, h: h * 0.1, ...STEEL }, ...[0.24, 0.32, 0.4].map((a, i) => box(x + w * a, y + w * 0.455, h * 0.88, 0.3, 0.1, 0.3, { colour: [0x3fd08a, 0xf2c230, 0x3f7fc0][i] as number, look: 'gloss' }))
];
