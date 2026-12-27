/** Helpers that write recurring things of the places as props (data in, data out). */
import { outline } from '../plan';
import type { Vec2 } from '../track';
import type { Prop } from './types';

/**
 * The props whose middle lies in a rectangle [x0, y0, x1, y1], as one object: scaled and moved so that the rectangle's middle
 * stands at `to`.
 */
export function group(props: readonly Prop[], [x0, y0, x1, y1]: readonly [number, number, number, number], to: readonly [number, number], scale = 1): Prop[] {
  const r = (v: number) => Math.round(v * 1000) / 1000;
  return props
    .filter((p) => p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1)
    .map((p) => ({ ...p, x: r(to[0] + (p.x - (x0 + x1) / 2) * scale), y: r(to[1] + (p.y - (y0 + y1) / 2) * scale), w: r(p.w * scale), d: r(p.d * scale), h: r(p.h * scale), ...(p.z === undefined ? {} : { z: r(p.z * scale) }) }));
}

/** Four legs under the corners of a rectangle. */
export const legs = ([x0, y0, x1, y1]: readonly [number, number, number, number], h: number, size: number, look: Pick<Prop, 'colour' | 'look'>): Prop[] =>
  [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y]) => ({ shape: 'box', x: (x as number) + (x === x0 ? size / 2 : -size / 2), y: (y as number) + (y === y0 ? size / 2 : -size / 2), w: size, d: size, h, ...look }));

/** `n` copies in a row, `step` apart along x and y; each gets its number (to vary colour or height). */
export const row = (n: number, make: (i: number) => Prop, dx: number, dy: number): Prop[] =>
  Array.from({ length: n }, (_, i) => {
    const p = make(i);
    return { ...p, x: Math.round((p.x + i * dx) * 1000) / 1000, y: Math.round((p.y + i * dy) * 1000) / 1000 };
  });

/** A paling fence along x or y: two rails and pales. */
export function fence(x: number, y: number, long: number, along: 'x' | 'y'): Prop[] {
  const flat = along === 'x';
  const rail = (z: number): Prop => ({ shape: 'box', x: flat ? x + long / 2 : x, y: flat ? y : y + long / 2, z, w: flat ? long : 0.07, d: flat ? 0.07 : long, h: 0.11, colour: 0x8f6a44, look: 'wood' });
  const n = Math.floor(long / 0.46);
  const pale = (i: number): Prop => ({ shape: 'box', x: flat ? x + 0.23 : x, y: flat ? y : y + 0.23, w: flat ? 0.3 : 0.045, d: flat ? 0.045 : 0.3, h: i % 2 ? 1.1 : 1.04, colour: i % 3 ? 0xa47c52 : 0x9a7248, look: 'wood' });
  return [rail(0.24), rail(0.74), ...row(n, pale, flat ? 0.46 : 0, flat ? 0 : 0.46)];
}

/** Three booster pads across the road, left to right. */
export const pads = (sample: number, kinds: readonly ['turbo' | 'spring' | 'oil' | 'rocket', 'turbo' | 'spring' | 'oil' | 'rocket', 'turbo' | 'spring' | 'oil' | 'rocket'], apart = 0.5) => kinds.map((kind, i) => ({ sample, offset: (1 - i) * apart, kind }));

/** Points about 0.35 m apart on a closed line through corners [x, y, radius]: rails, paths of moving things. */
export function along(corners: readonly (readonly [number, number, number])[], step = 0.35): Vec2[] {
  const line = outline(corners);
  const out: Vec2[] = [];
  let run = 0;
  line.forEach((p, i) => {
    const q = line[(i + line.length - 1) % line.length] as Vec2;
    if (i) run += Math.hypot(p[0] - q[0], p[1] - q[1]);
    if (run >= out.length * step) out.push([Math.round(p[0] * 1000) / 1000, Math.round(p[1] * 1000) / 1000]);
  });
  return out;
}

/** A tower of building blocks, each a little turned, with a pointed roof. */
export const tower = (x: number, y: number, colours: readonly number[]): Prop[] => [
  ...colours.map((colour, i): Prop => ({ shape: 'box', x: x + (i % 2) * 0.06, y, z: i * 0.42, w: 0.96 - i * 0.08, d: 0.7, h: 0.41, colour, look: 'wood', rot: i * 0.35 })),
  { shape: 'cone', x, y, z: colours.length * 0.42, w: 0.7, d: 0.7, h: 0.6, colour: 0xc9384a, look: 'wood' }
];

/** An arm between two points (x, y, z), as a leaning box. */
export function beam([ax, ay, az]: readonly [number, number, number], [bx, by, bz]: readonly [number, number, number], d: number, h: number, look: Pick<Prop, 'colour' | 'look'>): Prop {
  const flat = Math.hypot(bx - ax, by - ay);
  const pitch = Math.atan2(bz - az, flat);
  const rot = Math.atan2(by - ay, bx - ax);
  // The box leans about the middle of its underside.
  return { shape: 'box', x: (ax + bx) / 2 + Math.sin(pitch) * Math.cos(rot) * (h / 2), y: (ay + by) / 2 + Math.sin(pitch) * Math.sin(rot) * (h / 2), z: (az + bz) / 2 - Math.cos(pitch) * (h / 2), w: Math.hypot(flat, bz - az), d, h, rot, pitch, ...look };
}

/** A car seen along +x, its nose 0.7 m before its middle point and its tail 2.6 m behind it. */
export const vehicle = (colour: number, van: boolean): Prop[] => [
  { shape: 'box', x: -0.95, y: 0, z: 0.24, w: 3.2, d: 1.3, h: 0.5, colour, look: 'gloss' },
  ...(van
    ? ([
        { shape: 'box', x: -1.35, y: 0, z: 0.72, w: 2.3, d: 1.26, h: 0.92, colour, look: 'gloss' },
        { shape: 'box', x: 0.02, y: 0, z: 0.72, w: 0.5, d: 1.2, h: 0.62, colour: 0x2f4655, look: 'glass' }
      ] satisfies Prop[])
    : ([
        { shape: 'box', x: -1.1, y: 0, z: 0.72, w: 1.7, d: 1.14, h: 0.42, colour: 0x2f4655, look: 'glass' },
        { shape: 'box', x: -1.1, y: 0, z: 1.13, w: 1.5, d: 1.1, h: 0.07, colour, look: 'gloss' }
      ] satisfies Prop[])),
  ...[-1.95, 0.05].flatMap((x) => [-0.6, 0.6].map((y): Prop => ({ shape: 'wheel', x, y, w: 0.6, d: 0.2, h: 0.6, colour: 0x24262b }))),
  ...[-0.42, 0.42].flatMap((y): Prop[] => [
    { shape: 'box', x: 0.66, y, z: 0.44, w: 0.05, d: 0.26, h: 0.14, colour: 0xfff3c4, look: 'glow' },
    { shape: 'box', x: -2.56, y, z: 0.46, w: 0.05, d: 0.26, h: 0.12, colour: 0xd23c3c, look: 'glow' }
  ])
];

/** Things set down as one at (x, y, height), turned about the upright axis. */
export function placed(props: readonly Prop[], [x, y, z]: readonly [number, number, number], rot: number): Prop[] {
  const [c, s] = [Math.cos(rot), Math.sin(rot)];
  const r = (v: number) => Math.round(v * 1000) / 1000;
  return props.map((p) => ({ ...p, x: r(x + p.x * c - p.y * s), y: r(y + p.x * s + p.y * c), z: r(z + (p.z ?? 0)), rot: (p.rot ?? 0) + rot }));
}
