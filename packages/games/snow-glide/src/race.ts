/**
 * Riding against the other three (pure): how they are lined up, how they steer, what riders do to each other, who is ahead. All
 * of them move by the same physics as the player and with inputs a player could give; nobody is pulled along or held back.
 */
import { createRng, isRecord } from '@wp/game-core';
import { FIGURE_IDS, type FigureId } from './figures';
import type { GearId } from './gear';
import { add, clamp, dot, length, mix, scale, unit, type Vec3 } from './math';
import type { Mountain } from './mountain';
import { DT, type Body, type Input } from './physics';
import { drive, type Hand } from './pilot';
import type { Rider } from './rules';

export const LEVELS = ['easy', 'even', 'wild'] as const;
export type Level = (typeof LEVELS)[number];
/** Speed they hold on snow, m/s. The helping hand holds 15. */
export const PACE: Readonly<Record<Level, number>> = { easy: 13.5, even: 17.5, wild: 23.5 };
/** Every figure has its own temper and its own favourite line, m beside the good one. */
const TEMPER: Readonly<Record<FigureId, { readonly pace: number; readonly line: number; readonly gear: GearId }>> = {
  mika: { pace: 1, line: 0, gear: 'ski' },
  nilo: { pace: 0.96, line: 2.5, gear: 'board' },
  tilda: { pace: 1.04, line: -2.5, gear: 'ski' },
  odo: { pace: 0.93, line: 1, gear: 'board' }
};
export const RIVALS = FIGURE_IDS.length - 1;

/** One of the others: a rider and what its hands do until it looks again. */
export interface Rival extends Rider {
  readonly hand: Input;
}
/** Places at the start, m beside the middle: the player stands on one of the two inner ones. */
export const LANES = [-4.8, -1.6, 1.6, 4.8] as const;
/** The figures beside the player and their lanes; the seed only shuffles who stands where. */
export function lineUp(seed: number, player: FigureId): { readonly own: number; readonly others: readonly { readonly figure: FigureId; readonly gear: GearId; readonly lane: number }[] } {
  const own = seed % 2 ? 1 : 2;
  const free = LANES.filter((_, i) => i !== own);
  const turn = Math.floor(seed / 2) % RIVALS;
  return { own: LANES[own], others: FIGURE_IDS.filter((f) => f !== player).map((figure, i) => ({ figure, gear: TEMPER[figure].gear, lane: free[(i + turn) % RIVALS]! })) };
}
/** Form of the day: up to 3 % faster or slower, from the seed. */
export const formOf = (seed: number, i: number): number => 0.97 + 0.06 * createRng((seed + i * 7919) >>> 0).next();

/** To which side of the wanted line somebody slower in front is passed, m; 0 with a free way. */
export function passing(b: Body, bodies: readonly Body[]): number {
  const speed = length(b.v);
  let side = 0;
  for (const o of bodies) {
    if (o === b) continue;
    const [dx, dy] = [o.p[0] - b.p[0], o.p[1] - b.p[1]];
    if (dx > 0 && dx < 3 + speed * 0.7 && Math.abs(dy) < 2.2 && length(o.v) < speed + 0.5) side += dy > 0 ? -3 : 3;
  }
  return side;
}
/** They keep to their lanes this far after the start, then draw in over the same length again, m. */
export const STRAIGHT = 40;
/** They look every fourth tick, one after the other: fifteen times a second is quick enough for anybody. */
export const LOOK = 4;
/** What one of the others does with stick and button. It passes whoever is in its way. */
export function handOf(m: Mountain, r: Rival, i: number, seed: number, level: Level, bodies: readonly Body[]): Hand {
  if ((r.clock + i) % LOOK !== 0) return { ...r.hand, act: false };
  const temper = TEMPER[r.figure];
  const b = r.body;
  // 1 at the start … 0 on the favourite line.
  const lane = clamp(2 - b.p[0] / STRAIGHT, 0, 1);
  const here = b.p[1] - m.centre(b.p[0]) - m.lane(b.p[0]);
  const line = (b.ground ? mix(temper.line, here, lane) : 0) + passing(b, bodies);
  return drive(m, b, PACE[level] * temper.pace * formOf(seed, i), clamp(line, -6, 6));
}

/** How far behind somebody the air is still calm, m. */
export const LEE = 14;
/** 0 … 1: how much another rider in front keeps the wind off. On the ground only, close behind and in line. */
export function leeOf(b: Body, others: readonly Body[]): number {
  if (!b.ground || length(b.v) < 6) return 0;
  const way = unit(b.v);
  let best = 0;
  for (const o of others) {
    if (o === b || !o.ground || length(o.v) < 6) continue;
    const to: Vec3 = [o.p[0] - b.p[0], o.p[1] - b.p[1], o.p[2] - b.p[2]];
    const ahead = dot(to, way);
    if (ahead < 1 || ahead > LEE) continue;
    const beside = Math.sqrt(Math.max(0, dot(to, to) - ahead * ahead));
    best = Math.max(best, clamp(2 - beside, 0, 1) * clamp((LEE - ahead) / (LEE - 5), 0, 1));
  }
  return best;
}

/** Closer than this, m, two riders shove each other softly, and two open gliders give way to each other. */
export const TOUCH = 1.15;
export const WINGS = 6.5;
/**
 * Riders who touch share the speed with which they met; nobody falls because of it. Gliders are only led apart. Changes the
 * bodies in place and leaves out who is tumbling or down (`null`).
 */
export function shove(m: Mountain, bodies: (Body | null)[]): void {
  for (let i = 0; i < bodies.length; i++)
    for (let k = i + 1; k < bodies.length; k++) {
      const [a, b] = [bodies[i], bodies[k]];
      if (!a || !b) continue;
      const reach = a.wing && b.wing ? WINGS : TOUCH;
      const to: Vec3 = [b.p[0] - a.p[0], b.p[1] - a.p[1], b.p[2] - a.p[2]];
      const d = length(to);
      if (d >= reach) continue;
      // Exactly in the same place: the later one goes left.
      const flat = Math.hypot(to[0], to[1]);
      const out: Vec3 = flat > 0.01 ? [to[0] / flat, to[1] / flat, 0] : [0, 1, 0];
      if (reach === WINGS) {
        const push = scale(out, (1 - d / reach) * 9 * DT);
        bodies[i] = { ...a, v: add(a.v, scale(push, -1)) };
        bodies[k] = { ...b, v: add(b.v, push) };
        continue;
      }
      const closing = Math.max(0, dot(a.v, out) - dot(b.v, out));
      const apart = (reach - d) / 2;
      const moved = (o: Body, sign: number): Body => {
        const [x, y] = [o.p[0] + out[0] * apart * sign, o.p[1] + out[1] * apart * sign];
        const z = m.height(x, y);
        return { ...o, p: [x, y, o.ground ? z : Math.max(o.p[2], z)], v: add(o.v, scale(out, (closing / 2) * sign)) };
      };
      bodies[i] = moved(a, -1);
      bodies[k] = moved(b, 1);
    }
}

/** Who is ahead: those who are down by their time, everybody else by how far they are. */
const before = (a: Rider, b: Rider): number => {
  const [x, y] = [a.phase === 'finished', b.phase === 'finished'];
  if (x && y) return a.clock - b.clock;
  return x ? -1 : y ? 1 : b.body.p[0] - a.body.p[0];
};
/** Everybody in the order of the race; the player wins a tie. */
export const ranking = <T extends Rider>(player: T, rivals: readonly T[]): T[] => [player, ...rivals].sort(before);
export const placeOf = (player: Rider, rivals: readonly Rider[]): number => ranking(player, rivals).indexOf(player) + 1;
/** The one to catch, or, for who leads, the one behind; metres along the way. */
export function nextTo(player: Rider, rivals: readonly Rider[]): { readonly figure: FigureId; readonly metres: number; readonly ahead: boolean } | null {
  const all = ranking(player, rivals);
  const i = all.indexOf(player);
  const other = all[i > 0 ? i - 1 : 1];
  if (!other) return null;
  return { figure: other.figure, metres: Math.abs(other.body.p[0] - player.body.p[0]), ahead: i > 0 };
}
export const isHand = (h: unknown): h is Input => isRecord(h) && [h.steer, h.pace].every((v) => typeof v === 'number' && Math.abs(v) <= 1);
