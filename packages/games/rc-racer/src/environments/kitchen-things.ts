/** Things of a kitchen as big as a small car sees them (data): worktops, a hob, a toaster, a sink, a cereal box one drives through, a dresser with a mouse's home in it, a cat asleep. */
import { beam, legs, placed, row } from './things';
import { box } from './room-things';
import type { Makeshift, MoverLook, Prop } from './types';

type Look = Pick<Prop, 'colour' | 'look'>;
type Cover = NonNullable<Makeshift['covers']>[number];
export const OAK: Look = { colour: 0xc99a62, look: 'wood' };
export const STEEL: Look = { colour: 0xc4cace, look: 'metal' };
export const WHITE: Look = { colour: 0xf1efe8, look: 'gloss' };
const FRONT: Look = { colour: 0x6f9f98, look: 'gloss' };
const DARK: Look = { colour: 0x2b2e33, look: 'gloss' };
const tube = (x: number, y: number, z: number, w: number, h: number, more: Look): Prop => ({ shape: 'cylinder', x, y, z, w, d: w, h, ...more });
const ball = (x: number, y: number, z: number, w: number, more: Look, h = w): Prop => ({ shape: 'sphere', x, y, z, w, d: w, h, ...more });

/** Cupboards under a worktop [x0, y0, x1, y1] whose top is at `top`; their doors look towards −y, or towards −x. */
export function cupboards([x0, y0, x1, y1]: readonly [number, number, number, number], top: number, to: 'y' | 'x', plate = true): Prop[] {
  const long = to === 'y' ? x1 - x0 : y1 - y0;
  const n = Math.max(1, Math.round(long / 4));
  const step = long / n;
  return [
    box((x0 + x1) / 2, (y0 + y1) / 2, 0, x1 - x0, y1 - y0, top - 0.3, WHITE),
    ...(plate ? [box((x0 + x1) / 2 - (to === 'x' ? 0.15 : 0), (y0 + y1) / 2 - (to === 'y' ? 0.15 : 0), top - 0.3, x1 - x0 + (to === 'x' ? 0.3 : 0), y1 - y0 + (to === 'y' ? 0.3 : 0), 0.26, OAK)] : []),
    ...Array.from({ length: n }, (_, i): Prop[] => {
      const a = (to === 'y' ? x0 : y0) + (i + 0.5) * step;
      const on = (out: number, z: number, w: number, h: number, t: number, look: Look): Prop => (to === 'y' ? box(a, y0 - out, z, w, t, h, look) : box(x0 - out, a, z, t, w, h, look));
      return [on(0.05, 0.3, step - 0.16, top - 0.8, 0.1, FRONT), on(0.16, top - 0.95, 1.2, 0.12, 0.12, STEEL)];
    }).flat()
  ];
}
/** Drawers along y, each pulled out further than the next one up, under a board that leans on them. */
export const drawers = (x: number, y0: number, y1: number, top: number, wide: number): Prop[] => {
  const n = 5;
  const step = (y1 - y0) / n;
  return Array.from({ length: n }, (_, i): Prop[] => {
    const h = (i / n) * top - 0.14;
    if (h < 0.3) return [];
    const y = y0 + (i + 0.5) * step;
    return [box(x, y, 0, wide, step - 0.1, h, WHITE), box(x - wide / 2 - 0.05, y, Math.max(0, h - 0.8), 0.12, step - 0.1, Math.min(h, 0.8), FRONT), box(x - wide / 2 - 0.16, y, Math.max(0.1, h - 0.45), 0.1, 0.9, 0.1, STEEL)];
  }).flat();
};

/** A gas burner that is lit: a ring of small flames and a glowing disc. Out it sinks into the hob. */
export const FLAME: MoverLook = {
  still: true,
  parts: [[
    { shape: 'cylinder', x: 0, y: 0, z: 0.012, w: 1, d: 1, h: 0.03, colour: 0xf2702a, look: 'glow' },
    ...Array.from({ length: 12 }, (_, i): Prop => ({ shape: 'cone', x: Math.cos((i * Math.PI) / 6) * 0.62, y: Math.sin((i * Math.PI) / 6) * 0.62, z: 0.01, w: 0.15, d: 0.15, h: i % 2 ? 0.24 : 0.18, colour: 0x4f9ff0, look: 'glow' }))
  ]]
};
export const TOAST: MoverLook = { still: true, parts: [[box(0, 0, -0.42, 1.2, 0.18, 0.95, { colour: 0xd29a52, look: 'straw' }), box(0, 0, -0.44, 1.26, 0.13, 1, { colour: 0x9a6230 })]] };
export const SWEEPER: MoverLook = {
  parts: [[
    tube(0, 0, 0.05, 1.3, 0.24, DARK), tube(0, 0, 0.29, 1, 0.03, { colour: 0x565c63, look: 'gloss' }), tube(-0.14, 0, 0.31, 0.3, 0.06, { colour: 0x3fd08a, look: 'glow' }), box(0.48, 0, 0.1, 0.36, 0.84, 0.12, { colour: 0x8d949b }),
    ...[-0.5, 0.5].map((y) => tube(0.42, y, 0, 0.4, 0.03, { colour: 0xf4f1ea, look: 'straw' }))
  ]]
};
/** The sides of a toaster along x, its lever and slots. */
export const toaster = (x: number, y: number, z: number, long: number, lane: number): Prop[] => [
  ...[-1, 1].map((s) => box(x, y + s * (lane / 2 + 0.3), z, long, 0.5, 1.2, { colour: 0xd9402e, look: 'gloss' })), ...[-1, 1].map((s) => box(x, y + s * (lane / 2 + 0.3), z + 1.2, long - 0.2, 0.4, 0.06, STEEL)), box(x + long / 2 + 0.05, y + lane / 2 + 0.3, z + 0.7, 0.24, 0.3, 0.2, DARK),
  ...[-0.7, 0.7].map((a) => box(x, y + a, z + 0.3, 1.3, 0.34, 0.012, DARK))
];

/** A cereal box that lies there open at both ends, along x. */
export function cereal(x: number, y: number, long: number, wide: number, high: number): { readonly walls: readonly Prop[]; readonly cover: Cover } {
  const red: Look = { colour: 0xd9402e };
  return {
    walls: [
      ...[-1, 1].flatMap((s) => [box(x, y + s * (wide / 2), 0, long, 0.14, high, red), box(x, y + s * (wide / 2 + 0.08), 0.5, long - 1, 0.03, high - 1, { colour: 0xf7e9b8 }), ...[-0.25, 0.1].map((a, i): Prop => ({ shape: 'cylinder', axis: 'y', x: x + a * long, y: y + s * (wide / 2 + 0.1), z: 0.7 + i * 0.2, w: 1, d: 0.05, h: 1, colour: i ? 0x3f7fc0 : 0xe8a33a }))]),
      // Its flaps, and what has fallen out.
      ...[-1, 1].flatMap((e) => [-1, 1].map((s) => box(x + e * (long / 2 + 0.7), y + s * (wide / 2 + 0.34), 0, 1.5, 0.08, high * 0.9, { colour: 0xc9a878 }, e * s * 0.45))),
      ...[[-5.6, 2.6], [-6.4, -2.4], [-7, 2.9], [6, -2.7], [6.8, 2.5], [5.6, 3]].map(([a, b], i) => ball(x + (a as number), y + (b as number), 0, 0.6, { colour: i % 2 ? 0xe0b45a : 0xc98a3a, look: 'straw' }, 0.4))
    ],
    cover: { rect: [x - long / 2, y - wide / 2, x + long / 2, y + wide / 2], clearance: high, props: [box(x, y, high, long, wide + 0.14, 0.14, red), box(x - 1, y, high + 0.14, long * 0.5, wide * 0.6, 0.02, { colour: 0xf7e9b8 }), ...[-1, 1].map((e) => box(x + e * (long / 2 + 0.6), y, high + 0.3, 1.3, wide, 0.08, { colour: 0xc9a878 }))] }
  };
}

/** A dresser along x whose plinth a mouse has gnawed through: one hole in front, one behind (the way along y), its home in between. */
export function dresser([x0, y0, x1, y1]: readonly [number, number, number, number], hole: number, gap: number, up: number, high: number): { readonly walls: readonly Prop[]; readonly cover: Cover } {
  const [x, y] = [(x0 + x1) / 2, (y0 + y1) / 2];
  const blue: Look = { colour: 0x5f86a8, look: 'wood' };
  const room = gap / 2 + 1.5;
  return {
    walls: [
      // The plinth: left and right of the two holes, and the sides of the home.
      ...[y0 + 0.25, y1 - 0.25].flatMap((b) => [box((x0 + hole - gap / 2) / 2, b, 0, hole - gap / 2 - x0, 0.5, up, blue), box((x1 + hole + gap / 2) / 2, b, 0, x1 - hole - gap / 2, 0.5, up, blue)]),
      box((x0 + hole - room) / 2, y, 0, hole - room - x0, y1 - y0 - 1, up, blue), box((x1 + hole + room) / 2, y, 0, x1 - hole - room, y1 - y0 - 1, up, blue),
      // The holes are round at the top, as teeth leave them.
      ...[y0 + 0.25, y1 - 0.25].flatMap((b) => [-1, 1].map((s) => beam([hole + s * (gap / 2 + 0.06), b, up - 0.55], [hole + s * (gap / 2 - 0.5), b, up + 0.04], 0.48, 0.3, blue))),
      // At home: a matchbox for a bed, a reel for a table, cheese, a stub of a candle.
      box(hole - gap / 2 - 0.85, y + 1, 0, 0.9, 1.5, 0.3, { colour: 0xe8b43a }), box(hole - gap / 2 - 0.85, y + 0.8, 0.3, 0.8, 1, 0.1, { colour: 0xd9534f, look: 'fabric' }), tube(hole + gap / 2 + 0.9, y - 0.6, 0, 0.7, 0.5, OAK), { shape: 'cone', x: hole + gap / 2 + 0.9, y: y - 0.6, z: 0.5, w: 0.5, d: 0.5, h: 0.24, colour: 0xf2c230 }, tube(hole + gap / 2 + 0.9, y + 1.2, 0, 0.2, 0.34, { colour: 0xf4f1ea, look: 'plain' }), { shape: 'cone', x: hole + gap / 2 + 0.9, y: y + 1.2, z: 0.34, w: 0.12, d: 0.12, h: 0.24, colour: 0xffb03a, look: 'glow' }
    ],
    cover: {
      rect: [x0, y0, x1, y1],
      clearance: up,
      props: [
        box(x, y, up, x1 - x0, y1 - y0, high * 0.42 - up, blue), box(x, y, high * 0.42, x1 - x0 + 0.5, y1 - y0 + 0.4, 0.3, OAK), ...[-0.3, 0, 0.3].flatMap((a) => [-1, 1].flatMap((s) => [box(x + a * (x1 - x0), y + s * ((y1 - y0) / 2 + 0.05), up + 0.3, (x1 - x0) * 0.27, 0.1, high * 0.42 - up - 0.5, { colour: 0x7aa0c0, look: 'wood' }), ball(x + a * (x1 - x0) + 0.8, y + s * ((y1 - y0) / 2 + 0.16), up + 0.9, 0.24, STEEL)])),
        // Above: shelves with plates and cups.
        box(x, y + 0.8, high * 0.42 + 0.3, x1 - x0 - 0.4, 0.2, high * 0.5, blue), ...[x0 + 0.3, x1 - 0.3].map((a) => box(a, y, high * 0.42 + 0.3, 0.24, 2, high * 0.5, blue)), ...[0.6, 0.78].map((f) => box(x, y, high * f, x1 - x0 - 0.5, 1.9, 0.16, blue)), box(x, y, high * 0.92, x1 - x0 + 0.2, 2.2, 0.3, OAK),
        ...[0.45, 0.62, 0.8].flatMap((f, k) => row(4, (i): Prop => ((i + k) % 2 ? { shape: 'cylinder', axis: 'y', x: x0 + 1.6, y: y + 0.3, z: high * f + 0.1, w: 1.3, d: 0.12, h: 1.3, colour: 0xf4f1ea, look: 'gloss' } : tube(x0 + 1.6, y, high * f + 0.1, 0.8, 0.8, { colour: [0xd9534f, 0x3f7fc0, 0xe8b43a][k] as number, look: 'gloss' })), 1.9, 0))
      ]
    }
  };
}

/** A cat asleep on its cushion. */
export const cat = (x: number, y: number, rot: number): Prop[] => [{ shape: 'cylinder', x, y, w: 7, d: 7, h: 0.6, colour: 0x6f5a8f, look: 'fabric' }, { shape: 'cat', x, y, z: 0.5, w: 6.4, d: 5, h: 2.8, colour: 0xd98a3f, rot }];
/** A mouse that sits up. */
export const mouse = (x: number, y: number, rot: number): Prop[] => placed([ball(0, 0, 0, 0.7, { colour: 0x9a9088, look: 'fabric' }, 0.8), ball(0.24, 0, 0.55, 0.46, { colour: 0x9a9088, look: 'fabric' }), ...[-0.2, 0.2].map((s) => ball(0.1, s, 0.84, 0.3, { colour: 0xe3b0b0, look: 'fabric' })), ball(0.47, 0, 0.7, 0.1, { colour: 0x2b2e33 }), ...[-0.1, 0.1].map((s) => ball(0.4, s, 0.8, 0.07, { colour: 0x1b1c20 })), beam([-0.3, 0, 0.1], [-1.1, 0.3, 0.06], 0.07, 0.07, { colour: 0xe3b0b0 })], [x, y, 0], rot);

/** A table over the road: its top, a cloth that hangs over, what has been left on it. */
export function table([x0, y0, x1, y1]: readonly [number, number, number, number], high: number): { readonly legs: readonly Prop[]; readonly cover: Cover } {
  const [x, y] = [(x0 + x1) / 2, (y0 + y1) / 2];
  return {
    legs: legs([x0 + 0.6, y0 + 0.6, x1 - 0.6, y1 - 0.6], high, 0.9, OAK),
    cover: {
      rect: [x0, y0, x1, y1],
      clearance: high - 1.3,
      props: [
        box(x, y, high, x1 - x0, y1 - y0, 0.4, OAK), box(x, y, high + 0.4, (x1 - x0) * 0.6, y1 - y0 + 0.1, 0.04, { colour: 0xd9402e, look: 'fabric' }), ...[y0, y1].map((b): Prop => ({ shape: 'curtain', x, y: b, z: high - 1.2, w: (x1 - x0) * 0.6, d: 0.2, h: 1.64, colour: 0xd9402e, look: 'fabric' })),
        tube(x, y, high + 0.44, 4, 0.9, WHITE), ...([[-0.7, 0.3, 0xd9402e], [0.8, 0.5, 0x7fb03a], [0.1, -0.8, 0xe8b43a], [0.2, 0.9, 0xd9902e]] as const).map(([a, b, colour]) => ball(x + a, y + b, high + 1, 1.3, { colour, look: 'plain' })), ...[-0.32, 0.32].flatMap((a) => [tube(x + a * (x1 - x0), y - 3, high + 0.4, 3, 0.16, WHITE), tube(x + a * (x1 - x0), y + 3, high + 0.4, 1.1, 1.5, { colour: 0x7fb7d9, look: 'glass' })])
      ]
    }
  };
}
export const chair = (x: number, y: number, rot: number): Prop[] => placed([...legs([-2.1, -2.1, 2.1, 2.1], 4, 0.44, { colour: 0xa8744a, look: 'wood' }), box(0, 0, 4, 4.6, 4.6, 0.3, { colour: 0xb58350, look: 'wood' }), ...[-2, 2].map((s) => box(-2.1, s, 4.3, 0.36, 0.36, 4.4, { colour: 0xa8744a, look: 'wood' })), ...[6, 7.6].map((z) => box(-2.1, 0, z, 0.3, 4, 0.8, { colour: 0xb58350, look: 'wood' }))], [x, y, 0], rot);
/** A jar with its lid, a pan with its handle, a pot plant, a bottle. */
export const jar = (x: number, y: number, z: number, colour: number, h = 1.5): Prop[] => [tube(x, y, z, 1.2, h, { colour, look: 'gloss' }), tube(x, y, z + h, 1.3, 0.24, OAK)];
export const pan = (x: number, y: number, z: number, w: number, colour: number, rot: number): Prop[] => placed([tube(0, 0, 0, w, 0.7, { colour, look: 'gloss' }), { shape: 'cylinder', axis: 'x', x: w * 0.95, y: 0, z: 0.4, w: w * 0.95, d: 0.24, h: 0.24, ...DARK }], [x, y, z], rot);
