/** Machines and stores of a factory (data): a tunnel oven, racks with pallets, presses, a furnace, robots, a wheel loader, a fork-lift truck, a crane on its rails. */
import { beam, legs, placed } from './things';
import { box } from './room-things';
import type { Makeshift, MoverLook, Prop } from './types';

type Look = Pick<Prop, 'colour' | 'look'>;
type Cover = NonNullable<Makeshift['covers']>[number];
export const YELLOW: Look = { colour: 0xf0c030, look: 'gloss' };
export const DARK: Look = { colour: 0x3b4248, look: 'metal' };
export const STEEL: Look = { colour: 0x9aa4aa, look: 'metal' };
const BLUE: Look = { colour: 0x3f7fa8, look: 'gloss' };
const RED: Look = { colour: 0xc8402f, look: 'gloss' };
const GLOW: Look = { colour: 0xff8a3a, look: 'glow' };
const WOOD: Look = { colour: 0xb58a55, look: 'boards' };
const tube = (x: number, y: number, z: number, w: number, h: number, more: Look): Prop => ({ shape: 'cylinder', x, y, z, w, d: w, h, ...more });
const roll = (x: number, y: number, z: number, long: number, d: number, more: Look, axis: 'x' | 'y' = 'y'): Prop => ({ shape: 'cylinder', axis, x, y, z, w: axis === 'x' ? long : d, d: axis === 'x' ? d : long, h: d, ...more });

/** A tunnel oven along x: bars that glow on both sides, flaps of chain at its ends. */
export function oven(x: number, y: number, long: number, wide: number, lane: number): { readonly walls: readonly Prop[]; readonly cover: Cover } {
  const side = (wide - lane) / 2;
  const n = Math.round(long / 1.4);
  return {
    walls: [-1, 1].flatMap((s): Prop[] => [
      box(x, y + s * (lane / 2 + side / 2 + 0.16), 0, long, side - 0.32, 2.3, { colour: 0x4f7a6a, look: 'gloss' }), box(x, y + s * (wide / 2 + 0.02), 0.5, long, 0.06, 0.3, YELLOW),
      ...[0.5, 1.1, 1.7].map((z) => roll(x, y + s * (lane / 2 + 0.06), z, long - 0.6, 0.16, GLOW, 'x')),
      ...[-1, 1].map((e) => box(x + (e * long) / 2, y + s * (lane / 2 + 0.16), 0, 0.3, 0.4, 2.5, DARK))
    ]),
    cover: {
      rect: [x - long / 2, y - wide / 2, x + long / 2, y + wide / 2],
      clearance: 1.9,
      props: [
        box(x, y, 2.3, long + 0.2, wide, 0.5, { colour: 0x4f7a6a, look: 'gloss' }), ...Array.from({ length: n }, (_, i) => roll(x - long / 2 + (i + 0.5) * (long / n), y, 2.1, lane, 0.14, GLOW)), ...[-1, 1].map((e) => box(x + e * (long / 2 + 0.1), y, 1.9, 0.16, lane + 0.9, 0.5, YELLOW)),
        ...[-0.3, 0.3].flatMap((a) => [tube(x + a * long, y, 2.8, 1, 3.4, STEEL), { shape: 'cone', x: x + a * long, y, z: 2.7, w: 2, d: 2, h: 1, ...STEEL } as Prop])
      ]
    }
  };
}

/** A rack along y with three floors of pallets, its open side towards the road on both sides. */
export function rack(x: number, y0: number, y1: number, deep: number): Prop[] {
  const n = Math.round((y1 - y0) / 3.2);
  const step = (y1 - y0) / n;
  return [
    ...Array.from({ length: n + 1 }, (_, i) => [-1, 1].map((s) => box(x + (s * deep) / 2, y0 + i * step, 0, 0.18, 0.18, 7.4, BLUE))).flat(),
    ...[2.3, 4.7].flatMap((z) => [...[-1, 1].map((s) => box(x + (s * deep) / 2, (y0 + y1) / 2, z, 0.14, y1 - y0, 0.24, { colour: 0xe8722a, look: 'gloss' })), box(x, (y0 + y1) / 2, z + 0.24, deep, y1 - y0, 0.08, WOOD)]),
    ...[0, 2.32, 4.72].flatMap((z, k) => Array.from({ length: n }, (_, i): Prop[] => {
      const y = y0 + (i + 0.5) * step;
      if ((i * 3 + k) % 5 === 4) return [];
      const kind = (i + k * 2) % 4;
      return [box(x, y, z + 0.1, deep - 0.3, step - 0.7, 0.16, WOOD), ...(kind === 0 ? [-0.55, 0.55].map((a): Prop => ({ shape: 'barrel', x, y: y + a, z: z + 0.26, w: 0.95, d: 0.95, h: 1.3, colour: [0x2f6da3, 0xb8402f, 0xf0c030][(i + k) % 3] as number })) : kind === 1 ? [box(x, y, z + 0.26, deep - 0.5, step - 1, 1.5, { colour: 0xd9e3e8, look: 'plain' })] : [0, 1].map((a): Prop => ({ shape: 'carton', x, y: y + (a - 0.5) * 1.1, z: z + 0.26, w: deep - 0.6, d: 1, h: 0.9 + ((i + a) % 2) * 0.4, colour: [0xc49a62, 0xb58750][a] as number })))];
    }).flat())
  ];
}

/** The ram of a press, its plate striped so that it can be told from the frame. */
export const ram = (r: number): Prop[] => [
  tube(0, 0, 0, r * 2, 0.34, RED), tube(0, 0, 0.06, r * 2.04, 0.1, { colour: 0xf4f1ea, look: 'gloss' }), tube(0, 0, 0.34, r * 0.7, 2.6, { colour: 0xd5dadd, look: 'metal' })
];
/** The frame it hangs in, across a road that runs along `rot`: what stands beside the road, and what is overhead. */
export function press(x: number, y: number, rot: number, wide: number): { readonly feet: readonly Prop[]; readonly cover: Cover } {
  const reach = wide / 2 + 0.6;
  return {
    feet: placed([...[-1, 1].flatMap((s) => [box(0, s * (wide / 2 + 0.28), 0, 1, 0.5, 2.9, BLUE), box(0, s * (wide / 2 + 0.28), 0.9, 1.06, 0.54, 0.34, YELLOW)])], [x, y, 0], rot),
    cover: { rect: [x - reach, y - reach, x + reach, y + reach], clearance: 2.8, props: placed([box(0, 0, 2.9, 1.2, wide + 1.1, 1, BLUE), box(0, 0, 3.9, 0.9, wide * 0.5, 0.6, DARK), box(0, 0, 3, 1.24, wide * 0.4, 0.5, YELLOW)], [x, y, 0], rot) }
  };
}

/** A blast furnace: round, in rings, its mouth glowing towards −y, a runner of molten metal into a ladle. */
export const furnace = (x: number, y: number): Prop[] => [
  box(x, y, 0, 8.4, 6.4, 0.5, { colour: 0x6f767b, look: 'concrete' }), tube(x, y, 0.5, 5.6, 3.6, { colour: 0x9a4a36, look: 'brick' }), tube(x, y, 4.1, 4.8, 3, { colour: 0x8a4232, look: 'brick' }), { shape: 'cone', x, y, z: 7.1, w: 4.8, d: 4.8, h: 2.4, ...DARK }, ...[1.6, 4, 6.9].map((z) => tube(x, y, z, 5.8 - z * 0.1, 0.3, DARK)),
  box(x, y - 2.75, 0.9, 1.7, 0.5, 1.5, DARK), box(x, y - 2.95, 1.05, 1.3, 0.3, 1.2, GLOW), beam([x, y - 2.8, 1.1], [x, y - 4.4, 0.95], 0.5, 0.14, GLOW), tube(x, y - 5, 0, 1.5, 0.9, DARK), tube(x, y - 5, 0.9, 1.24, 0.03, GLOW),
  roll(x - 4.6, y, 5, 4.4, 0.8, STEEL, 'x'), tube(x - 6.8, y, 0, 1.6, 6.4, STEEL)
];

/** A robot's arm on its foot that reaches towards `rot`. */
export const robot = (x: number, y: number, rot: number, colour: number): Prop[] => placed([
  tube(0, 0, 0, 1.3, 0.5, DARK), tube(0, 0, 0.5, 0.9, 0.6, { colour, look: 'gloss' }), beam([0, 0, 1], [0.5, 0, 2.7], 0.44, 0.5, { colour, look: 'gloss' }), { shape: 'sphere', x: 0.5, y: 0, z: 2.4, w: 0.7, d: 0.7, h: 0.7, ...DARK }, beam([0.5, 0, 2.7], [1.9, 0, 2], 0.34, 0.4, { colour, look: 'gloss' }), box(2, 0, 1.5, 0.3, 0.3, 0.5, DARK), ...[-0.16, 0.16].map((s) => box(2, s, 1.2, 0.1, 0.08, 0.36, STEEL))
], [x, y, 0], rot);

const wheel = (x: number, y: number, d: number): Prop => ({ shape: 'wheel', x, y, z: 0, w: d, d: d * 0.4, h: d, colour: 0x24272b });
/** A wheel loader with its bucket down, looking along `rot`. */
export const loader = (x: number, y: number, z: number, rot: number): Prop[] => placed([
  ...[-1.1, 1.2].flatMap((a) => [-0.85, 0.85].map((s) => wheel(a, s, 1.5))), box(-0.9, 0, 0.7, 2.4, 1.3, 1, YELLOW), box(0.3, 0, 0.7, 1.2, 1.2, 1.8, { colour: 0x2f4655, look: 'glass' }), box(0.3, 0, 2.5, 1.4, 1.4, 0.14, YELLOW),
  ...[-0.5, 0.5].map((s) => beam([0.9, s, 1.5], [2.6, s, 0.6], 0.16, 0.24, YELLOW)), { shape: 'bucket', x: 3, y: 0, z: 0.1, w: 1.3, d: 2.2, h: 0.9, ...DARK }, { shape: 'heap', x: 3.1, y: 0, z: 0.5, w: 1.2, d: 1.8, h: 0.6, colour: 0xa8926c, look: 'sand' }
], [x, y, z], rot);
export const FORKLIFT: MoverLook = {
  parts: [[
    ...[-0.5, 0.45].flatMap((a) => [-0.42, 0.42].map((s) => wheel(a, s, 0.46))), box(-0.1, 0, 0.2, 1.3, 0.86, 0.5, { colour: 0xe8722a, look: 'gloss' }), box(-0.6, 0, 0.5, 0.4, 0.8, 0.5, DARK), ...[[-0.5, -0.38], [-0.5, 0.38], [0.3, -0.38], [0.3, 0.38]].map(([a, s]) => box(a as number, s as number, 0.7, 0.07, 0.07, 0.95, DARK)), box(-0.1, 0, 1.62, 0.95, 0.9, 0.07, DARK),
    { shape: 'worker', x: -0.15, y: 0, z: 0.5, w: 0.4, d: 0.4, h: 1, colour: 0xf26a2e }, ...[-0.3, 0.3].map((s) => box(0.62, s, 0.05, 0.1, 0.1, 1.9, STEEL)), ...[-0.25, 0.25].map((s) => box(1, s, 0.14, 0.8, 0.12, 0.06, STEEL)), box(1, 0, 0.2, 0.8, 0.9, 0.1, WOOD), { shape: 'carton', x: 1, y: 0, z: 0.3, w: 0.7, d: 0.8, h: 0.7, colour: 0xc49a62 }
  ]]
};
/** A lorry with an open box, its back towards +x. */
export const lorry = (x: number, y: number, z: number, rot: number): Prop[] => placed([
  ...[-3.9, 1.6, 3].flatMap((a) => [-1, 1].map((s) => wheel(a, s * 1.1, 1.2))), box(0.8, 0, 1, 8, 2.9, 0.3, DARK), ...[-1, 1].map((s) => box(0.8, s * 1.42, 1.3, 8, 0.12, 2.8, { colour: 0x2f8f9a, look: 'fabric' })), box(-3.1, 0, 1.3, 0.16, 2.9, 2.8, { colour: 0x2f8f9a, look: 'fabric' }), box(0.8, 0, 4.1, 8.1, 3, 0.1, { colour: 0x2f8f9a, look: 'fabric' }),
  box(-4.4, 0, 0.6, 1.8, 2.6, 2.6, { colour: 0xf4f1ea, look: 'gloss' }), box(-5.2, 0, 1.9, 0.3, 2.3, 1, { colour: 0x2f4655, look: 'glass' }), ...[0, 1, 2].map((i): Prop => ({ shape: 'carton', x: -1.6 + i * 1.6, y: (i % 2) * 0.8 - 0.4, z: 1.3, w: 1.4, d: 1.4, h: 1.5, colour: 0xc49a62 }))
], [x, y, z], rot);
/** Coils of sheet steel, a pallet of barrels, a control desk. */
export const coil = (x: number, y: number, z = 0, d = 2): Prop[] => [roll(x, y, z, 1.5, d, { colour: 0xb9c2c7, look: 'metal' }), roll(x, y, z + d * 0.32, 1.56, d * 0.36, DARK)];
export const barrels = (x: number, y: number, n: number): Prop[] => [box(x, y, 0, 2.3, 2.3, 0.16, WOOD), ...Array.from({ length: n }, (_, i): Prop => ({ shape: 'barrel', x: x + (i % 2 ? 0.55 : -0.55), y: y + (i > 1 ? 0.55 : -0.55), z: 0.16, w: 1, d: 1, h: 1.4, colour: [0x2f6da3, 0xb8402f, 0xf0c030, 0x3f8f5a][i % 4] as number }))];
export const desk = (x: number, y: number, rot: number): Prop[] => placed([box(0, 0, 0, 1, 2.2, 1.1, DARK), box(0.1, 0, 1.1, 0.3, 2.2, 1, { colour: 0x4f5b63, look: 'metal' }), ...[-0.7, -0.2, 0.3, 0.8].map((a, i) => box(-0.08, a, 1.4, 0.08, 0.3, 0.3, { colour: [0x3fd08a, 0xf2c230, 0xff6a3a, 0x7fd0ff][i] as number, look: 'glow' }))], [x, y, 0], rot);
/** A cabin of glass on legs from which the foreman sees it all. */
export const cabin = (x: number, y: number): Prop[] => [...legs([x - 2.4, y - 3, x + 2.4, y + 3], 3, 0.3, BLUE), box(x, y, 3, 5, 6.2, 0.3, STEEL), box(x, y, 3.3, 4.6, 5.8, 1, { colour: 0xd9e3e8, look: 'metal' }), box(x, y, 4.3, 4.5, 5.7, 1.5, { colour: 0xbfe0f0, look: 'glass' }), box(x, y, 5.8, 5, 6.2, 0.3, STEEL)];
/** The crane's bridge across the hall at `x`, its rails along both walls. */
export const gantry = (x: number, w: number, d: number, z: number): Prop[] => [...[0.5, d - 0.5].map((y) => box(w / 2, y, z, w, 0.4, 0.6, DARK)), ...[-0.7, 0.7].map((a) => box(x + a, d / 2, z + 0.6, 0.4, d - 0.6, 0.8, YELLOW))];
