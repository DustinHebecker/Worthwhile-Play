/**
 * Recognises stunt figures from how the aircraft turned since it last flew calmly (pure), and says why each one scores.
 * Points only ever add up; nothing is multiplied and nothing is lost by stopping.
 */
import type { Gate } from './course';
import { crosses } from './course';
import { axesOf, bankOf, headingOf, length, pitchOf, wrapAngle, type Vec3 } from './math';
import { DT, HZ, type Body } from './physics';

export const FIGURES = ['loop', 'outside', 'roll', 'upturn', 'downturn', 'inverted', 'low', 'passage', 'deck'] as const;
export type FigureKind = (typeof FIGURES)[number];
/** Points for the figure itself; the reasons below come on top. */
export const BASE: Readonly<Record<FigureKind, number>> = { loop: 10, outside: 16, roll: 6, upturn: 12, downturn: 12, inverted: 4, low: 3, passage: 8, deck: 10 };
/** Why points were given: the figure itself, each further turn, seconds held, height or direction kept; shown before counts less. */
export const REASONS = ['figure', 'more', 'held', 'height', 'heading', 'centre', 'again'] as const;
export type Reason = (typeof REASONS)[number];
export interface Figure {
  readonly kind: FigureKind;
  readonly points: readonly (readonly [Reason, number])[];
  /** Clock when it was complete. */
  readonly at: number;
}
export const worth = (f: Figure): number => f.points.reduce((sum, [, n]) => sum + n, 0);
export const total = (figures: readonly Figure[]): number => figures.reduce((sum, f) => sum + worth(f), 0);

/** What has happened since the aircraft last flew calmly. */
export interface Trace {
  /** Turned nose up and rolled right, rad (signed sums). */
  readonly up: number;
  readonly roll: number;
  /** Height and heading at the start. */
  readonly z: number;
  readonly h: number;
  /** Was it upside down? */
  readonly over: boolean;
  /** Ticks of steady flight upside down, of low flight, of calm flight in a row. */
  readonly inverted: number;
  readonly low: number;
  readonly calm: number;
}
export const NO_TRACE: Trace = { up: 0, roll: 0, z: 0, h: 0, over: false, inverted: 0, low: 0, calm: 0 };

/** Calm: wings and nose nearly level, hardly turning. After this many ticks a figure is judged. */
export const CALM_TICKS = Math.round(0.3 * HZ);
const LEVEL = 0.35;
/** How much a turn may miss a whole or half one, rad. */
const NEAR = 0.95;
export const LOW = 2;
/** Slower than this it hovers, m/s: no low pass. */
const HOVERS = 4;
export const LOW_TICKS = 2 * HZ;
export const INVERTED_TICKS = 2 * HZ;
/** Height within which it counts as kept, m, and heading, rad. */
const KEPT_HEIGHT = 3;
const KEPT_HEADING = 0.4;

const near = (v: number, want: number): boolean => Math.abs(v - want) <= NEAR;

/** What the turning since the last calm flight amounts to, if anything. */
export function judge(t: Trace, z: number, h: number): Omit<Figure, 'at'> | null {
  if (!t.over) return null;
  const rise = z - t.z;
  const kept: (readonly [Reason, number])[] = [];
  if (Math.abs(rise) <= KEPT_HEIGHT) kept.push(['height', 3]);
  if (Math.abs(wrapAngle(h - t.h)) <= KEPT_HEADING) kept.push(['heading', 3]);
  const [up, roll] = [Math.abs(t.up), Math.abs(t.roll)];
  if (t.inverted >= INVERTED_TICKS && up < 2) return { kind: 'inverted', points: [['figure', BASE.inverted], ['held', Math.min(8, 2 * Math.floor(t.inverted / HZ - 1))], ...kept] };
  const loops = Math.round(up / (2 * Math.PI));
  if (loops >= 1 && near(up, loops * 2 * Math.PI) && roll < 1.2) {
    const kind = t.up > 0 ? 'loop' : 'outside';
    return { kind, points: [['figure', BASE[kind]], ...(loops > 1 ? ([['more', 6 * (loops - 1)]] as const) : []), ...kept] };
  }
  const rolls = Math.round(roll / (2 * Math.PI));
  if (rolls >= 1 && near(roll, rolls * 2 * Math.PI) && up < 1.8) return { kind: 'roll', points: [['figure', BASE.roll], ...(rolls > 1 ? ([['more', 4 * (rolls - 1)]] as const) : []), ...kept] };
  if (near(up, Math.PI) && near(roll, Math.PI) && Math.abs(rise) > KEPT_HEIGHT && Math.abs(wrapAngle(h - t.h)) > 2.2) {
    const kind = rise > 0 ? 'upturn' : 'downturn';
    return { kind, points: [['figure', BASE[kind]]] };
  }
  return null;
}

/** Radii of the rings to land in, m, and what touching down inside them gives. */
export const RINGS = [[1.5, 10], [3.5, 7], [5.5, 4]] as const;
/** Touching down on the deck `far` metres from the middle of the rings: the nearer, the more. */
export function landed(far: number): Omit<Figure, 'at'> {
  const extra = RINGS.find(([r]) => far <= r)?.[1];
  return { kind: 'deck', points: [['figure', BASE.deck], ...(extra ? ([['centre', extra]] as const) : [])] };
}

/** The third time and later a figure counts half: showing something else is worth more. */
export function noted(before: readonly Figure[], f: Omit<Figure, 'at'>, at: number): Figure {
  const sum = f.points.reduce((s, [, n]) => s + n, 0);
  const shown = before.filter((b) => b.kind === f.kind).length;
  return { ...f, at, points: shown < 2 ? f.points : [...f.points, ['again', -Math.floor(sum / 2)]] };
}

export interface Moment {
  readonly from: Vec3;
  readonly body: Body;
  /** Height above ground or water, m. */
  readonly height: number;
  readonly ground: boolean;
  readonly passages: readonly Gate[];
}
/** One tick: goes on with the trace and returns what was completed in it. */
export function follow(t: Trace, m: Moment): { readonly trace: Trace; readonly done: readonly Omit<Figure, 'at'>[] } {
  const a = axesOf(m.body.q);
  const [bank, pitch, h] = [bankOf(a), pitchOf(a), headingOf(a)];
  const [z, [rollRate, upRate]] = [m.body.p[2], m.body.w];
  const done: Omit<Figure, 'at'>[] = [];
  for (const g of m.passages) if (crosses(g, m.from, m.body.p) || crosses({ ...g, h: g.h + Math.PI }, m.from, m.body.p)) done.push({ kind: 'passage', points: [['figure', BASE.passage]] });
  let low = !m.ground && m.height < LOW && length(m.body.v) > HOVERS ? t.low + 1 : 0;
  if (low === 0 && t.low >= LOW_TICKS) done.push({ kind: 'low', points: [['figure', BASE.low], ['held', Math.min(8, Math.floor(t.low / HZ))]] });
  if (m.ground) low = 0;
  const quiet = Math.abs(bank) < LEVEL && Math.abs(pitch) < LEVEL && Math.abs(rollRate) < 1 && Math.abs(upRate) < 1;
  const calm = quiet ? t.calm + 1 : 0;
  if (calm >= CALM_TICKS) {
    const f = m.ground ? null : judge(t, z, h);
    if (f) done.push(f);
    return { trace: { ...NO_TRACE, z, h, calm: CALM_TICKS, low }, done };
  }
  return {
    trace: {
      // Nose-up turning counts with wings level to the horizon only; in a banked bend it is just the bend.
      up: t.up + (Math.abs(a.l[2]) < 0.6 ? upRate * DT : 0),
      roll: t.roll + rollRate * DT,
      z: t.z,
      h: t.h,
      over: t.over || a.u[2] < -0.5,
      inverted: t.inverted + (Math.abs(bank) > 2.5 && Math.abs(pitch) < 0.5 ? 1 : 0),
      low,
      calm
    },
    done
  };
}
