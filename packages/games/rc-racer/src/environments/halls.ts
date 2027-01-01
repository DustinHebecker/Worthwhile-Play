/** Buildings the road runs through: two long walls a car bounces off, and a roof that turns to glass while it hides the car. */
import { beam } from './things';
import type { Makeshift, Prop } from './types';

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
}

const mm = (v: number): number => Math.round(v * 1000) / 1000;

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
  // The gables above the mouths, in courses that grow narrower.
  const COURSES = 5;
  for (const end of [-1, 1])
    for (let k = 0; k < COURSES; k++) (o.panes ? panes : over).push(box((end * (o.long - 0.1)) / 2, 0, top + 0.02 + (k * o.rise) / COURSES, 0.08, o.wide * (1 - (k + 0.35) / COURSES), o.rise / COURSES, o.wall));
  const [w, d] = flat ? [o.long + 0.6, o.wide + 0.7] : [o.wide + 0.7, o.long + 0.6];
  return { walls, cover: { rect: [mm(o.at[0] - w / 2), mm(o.at[1] - d / 2), mm(o.at[0] + w / 2), mm(o.at[1] + d / 2)], clearance: mm(top - 0.12), props: over }, panes };
}
