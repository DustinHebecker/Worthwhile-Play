/** Buildings the road runs through: two long walls a car bounces off, and a roof that turns to glass while it hides the car. */
import { beam } from './things';
import type { Makeshift, Prop } from './types';

/** An opening in the wall at one end of a hall: its middle across the hall, its width and height. */
export interface Mouth {
  readonly at: number;
  readonly wide: number;
  readonly high: number;
  /** A door whose leaves stand open against the wall, or a hole with jagged edges and what fell out of it. */
  readonly kind: 'door' | 'broken';
}

export interface Hall {
  /** Middle of the floor, length along the road, width between the walls. */
  readonly at: readonly [number, number];
  readonly long: number;
  readonly wide: number;
  readonly along: 'x' | 'y';
  /** Height of the walls and of the ridge above them, and how high its floor lies. */
  readonly high: number;
  readonly rise: number;
  readonly floor: number;
  readonly wall: Pick<Prop, 'colour' | 'look'>;
  readonly roof: Pick<Prop, 'colour' | 'look'>;
  /** What its floor is made of beside the road. */
  readonly base: Pick<Prop, 'colour' | 'look'>;
  /** Posts and beams. */
  readonly frame: number;
  /** Walls and gables of panes between the posts. */
  readonly panes?: boolean;
  /** Open door leaves beside both mouths. */
  readonly doors?: number;
  /** Walls across both ends (at the smaller coordinate, at the larger one) with one opening each; without them the ends are open. */
  readonly ends?: readonly [Mouth, Mouth];
}

const mm = (v: number): number => Math.round(v * 1000) / 1000;

/** What the walls at the ends of a house of glass consist of, each part by its place along and across the hall. */
interface Part {
  readonly along: number;
  readonly across: number;
  readonly z: number;
  readonly deep: number;
  readonly wide: number;
  readonly h: number;
  readonly of: 'base' | 'frame' | 'pane' | 'splinter';
}

/** One end wall: a plinth and panes on both sides of its mouth, posts beside it and a pane above it. */
function endWall(o: Hall, end: -1 | 1, m: Mouth): Part[] {
  const along = (end * o.long) / 2;
  const [lo, hi] = [m.at - m.wide / 2, m.at + m.wide / 2];
  const sides = ([[-o.wide / 2, lo], [hi, o.wide / 2]] as const).filter(([a, b]) => b - a > 0.1);
  const parts: Part[] = sides.flatMap(([a, b]): Part[] => {
    const [across, wide] = [(a + b) / 2, b - a];
    // Posts about every metre, as in the long walls.
    const n = Math.max(1, Math.round(wide / 1.2));
    return [
      { along, across, z: 0, deep: 0.12, wide, h: 0.5, of: 'base' },
      { along, across, z: 0.5 + o.floor, deep: 0.03, wide, h: o.high - 0.5, of: 'pane' },
      ...Array.from({ length: n + 1 }, (_, i): Part => ({ along, across: a + (wide * i) / n, z: 0, deep: 0.16, wide: 0.1, h: o.high, of: 'frame' }))
    ];
  });
  parts.push({ along, across: 0, z: o.floor + o.high - 0.06, deep: 0.14, wide: o.wide, h: 0.1, of: 'frame' });
  const [top, left] = [o.floor + m.high, o.high - m.high];
  if (m.kind === 'door') {
    parts.push({ along, across: m.at, z: top, deep: 0.14, wide: m.wide, h: 0.1, of: 'frame' }, { along, across: m.at, z: top + 0.1, deep: 0.03, wide: m.wide, h: left - 0.1, of: 'pane' });
    // Two leaves, folded right back against the wall outside.
    for (const s of [-1, 1]) {
      const across = m.at + s * (m.wide * 0.75 + 0.05);
      if (Math.abs(across) + m.wide / 4 > o.wide / 2 + 0.3) continue;
      const leaf = { along: along + end * 0.14, across, deep: 0.05 } as const;
      parts.push({ ...leaf, z: 0, wide: m.wide / 2, h: 0.5, of: 'base' }, { ...leaf, z: 0.5, deep: 0.03, wide: m.wide / 2, h: m.high - 0.5, of: 'pane' });
      for (const e of [-1, 1]) parts.push({ ...leaf, across: across + (e * m.wide) / 4, z: 0, wide: 0.06, h: m.high, of: 'frame' });
    }
    return parts;
  }
  // What is left of the pane: splinters that hang from above, longest at the sides.
  const n = Math.round(m.wide / 0.16);
  for (let i = 0; i < n; i++) {
    const f = (i + 0.5) / n;
    const long = left * (0.35 + 0.65 * Math.abs(2 * f - 1)) * (i % 2 ? 1 : 0.7) + (i % 3 ? 0 : 0.12);
    parts.push({ along, across: lo + f * m.wide, z: o.floor + o.high - long, deep: 0.03, wide: m.wide / n, h: long, of: 'splinter' });
  }
  return parts;
}

export function hall(o: Hall): { readonly walls: readonly Prop[]; readonly cover: NonNullable<Makeshift['covers']>[number]; readonly panes: readonly Prop[] } {
  const flat = o.along === 'x';
  /** A point `a` along and `b` across from the middle. */
  const spot = (a: number, b: number): readonly [number, number] => (flat ? [mm(o.at[0] + a), mm(o.at[1] + b)] : [mm(o.at[0] + b), mm(o.at[1] + a)]);
  const box = (a: number, b: number, z: number, long: number, deep: number, h: number, more: Pick<Prop, 'colour' | 'look'>): Prop => {
    const [x, y] = spot(a, b);
    return { shape: 'box', x, y, z: mm(z), w: flat ? long : deep, d: flat ? deep : long, h, ...more };
  };
  const wood = { colour: o.frame, look: o.panes ? 'gloss' : 'wood' } as const;
  const bays = Math.max(2, Math.round(o.long / 1.3));
  const walls: Prop[] = [{ ...box(0, 0, -0.3, o.long, o.wide, 0.306, o.base) }];
  const over: Prop[] = [];
  /** Glass one sees through. */
  const panes: Prop[] = [];
  const top = o.floor + o.high;
  for (const s of [-1, 1]) {
    const b = (s * o.wide) / 2;
    walls.push(box(0, b, 0, o.long, 0.12, o.panes ? 0.5 : o.high, o.panes ? { colour: 0xe9ece8, look: 'plaster' } : o.wall));
    if (o.panes) panes.push(box(0, b, o.floor + 0.5, o.long, 0.03, o.high - 0.5, o.wall));
    for (let i = 0; i <= bays; i++) walls.push(box((i / bays - 0.5) * o.long, b, 0, 0.12, 0.18, o.high, wood));
    // One half of the roof, from the eaves to the ridge.
    const [e, r] = [spot(0, b + s * 0.35), spot(0, 0)];
    const sink = (0.35 * o.rise) / (o.wide / 2);
    (o.panes ? panes : over).push(beam([e[0], e[1], top - sink + 0.14], [r[0], r[1], top + o.rise + 0.14], o.long + 0.6, o.panes ? 0.04 : 0.1, o.roof));
    if (o.panes)
      for (let i = 0; i <= bays; i++) {
        const [p, q] = [spot((i / bays - 0.5) * o.long, b), spot((i / bays - 0.5) * o.long, 0)];
        over.push(beam([p[0], p[1], top + 0.13], [q[0], q[1], top + o.rise + 0.13], 0.07, 0.08, wood));
      }
    if (o.doors !== undefined)
      for (const end of [-1, 1]) {
        // Swung right back against the wall: no corner behind them to be caught in.
        walls.push(box(end * (o.long / 2 - 0.55), b + s * 0.14, 0, 1.5, 0.1, o.high - 0.25, { colour: o.doors, look: 'boards' }));
      }
  }
  over.push(box(0, 0, top + o.rise + 0.06, o.long + 0.6, 0.16, 0.12, wood));
  for (const [k, end] of ([-1, 1] as const).entries())
    for (const p of o.ends ? endWall(o, end, o.ends[k] as Mouth) : [])
      (p.of === 'pane' ? panes : walls).push(box(p.along, p.across, p.z, p.deep, p.wide, p.h, p.of === 'pane' ? o.wall : p.of === 'frame' ? wood : p.of === 'splinter' ? { colour: 0xe6f6f8, look: 'gloss' } : { colour: 0xe9ece8, look: 'plaster' }));
  // The gables above the mouths, in courses that grow narrower.
  const COURSES = 5;
  for (const end of [-1, 1])
    for (let k = 0; k < COURSES; k++) (o.panes ? panes : over).push(box((end * (o.long - 0.1)) / 2, 0, top + 0.02 + (k * o.rise) / COURSES, 0.08, o.wide * (1 - (k + 0.35) / COURSES), o.rise / COURSES, o.wall));
  const [w, d] = flat ? [o.long + 0.6, o.wide + 0.7] : [o.wide + 0.7, o.long + 0.6];
  return { walls, cover: { rect: [mm(o.at[0] - w / 2), mm(o.at[1] - d / 2), mm(o.at[0] + w / 2), mm(o.at[1] + d / 2)], clearance: mm(top - 0.12), props: over }, panes };
}
