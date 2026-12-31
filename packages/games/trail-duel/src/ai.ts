/**
 * The computer players (pure). They are honest: they see the cloth as everybody does, bend no tighter and go no faster, and
 * what they decide takes effect only after a person's time to react. They know nothing of what others are about to do; like
 * people they take it that the others go straight on.
 */
import { createRngFromState } from '@wp/game-core';
import { BEND, bendPerStep, CIRCLE, FINE, growing, HZ, isPerson, nearest, ownSkip, PACE, RADIUS, type Line, type Mind, type Skill, type Trails, type TrailState } from './rules';

export interface Wit {
  /** Steps between two looks at the cloth, and from a decision until the thread bends. */
  readonly every: number;
  readonly delay: number;
  /** How far it looks ahead, units. */
  readonly sight: number;
  /** How unsure it is which way is best, as a share of `sight`. */
  readonly doubt: number;
  /** Room it wants beside a trail, units. */
  readonly care: number;
}
export const WITS: Readonly<Record<Skill, Wit>> = {
  gentle: { every: 15, delay: 21, sight: 30, doubt: 0.25, care: 0.5 },
  even: { every: 10, delay: 16, sight: 40, doubt: 0.1, care: 0.5 },
  keen: { every: 6, delay: 13, sight: 60, doubt: 0, care: 0.4 }
};

interface Pose {
  readonly x: number;
  readonly y: number;
  readonly h: number;
}
/** A bend held for so many degrees, then straight on. */
interface Plan {
  readonly turn: number;
  readonly angle: number;
}
export const PLANS: readonly Plan[] = [
  { turn: 0, angle: 0 },
  ...[100, -100].flatMap((turn) => [20, 45, 80, 125, 180, 250].map((angle) => ({ turn, angle }))),
  ...[40, -40].flatMap((turn) => [30, 70].map((angle) => ({ turn, angle })))
];
/** What may follow it. */
const THEN: readonly Plan[] = [{ turn: 0, angle: 0 }, ...[100, -100].flatMap((turn) => [50, 110, 180].map((angle) => ({ turn, angle })))];
/** Distance between two places that are looked at, units. */
const STRIDE = 1.2;

/** Where the thread will be after some steps, bending for the first `left` of them. */
export function ahead(s: TrailState, line: Pose, turn: number, steps: number, left = steps): Pose {
  const bend = (turn / 100) * bendPerStep(s.speed);
  const way = (PACE[s.speed] / HZ) * FINE;
  let { x, y, h } = line;
  for (let i = 0; i < steps; i++) {
    if (i < left) h += bend;
    x += Math.cos((h * 2 * Math.PI) / CIRCLE) * way;
    y += Math.sin((h * 2 * Math.PI) / CIRCLE) * way;
  }
  return { x, y, h };
}

/** Is this place free for a head of `seat` that gets there in `steps`? */
function isFree(s: TrailState, trails: Trails, seat: number, x: number, y: number, steps: number, care: number): boolean {
  const wide = (RADIUS + care) * FINE;
  if (x < wide || y < wide || x > s.field.w * FINE - wide || y > s.field.h * FINE - wide) return false;
  const reach = (2 * RADIUS + care) * FINE;
  const young = s.t + steps - ownSkip(s.speed);
  let free = true;
  trails.near(x, y, x, y, reach, (p) => {
    if (free && !(p.seat === seat && p.t > young) && nearest(x, y, p.ax, p.ay, p.bx, p.by).d < reach) free = false;
  });
  return free && s.lines.every((other, i) => {
    if (i === seat || !other.alive) return true;
    const g = growing(s, i);
    const to = ahead(s, other, 0, 0);
    const way = ((PACE[s.speed] * steps) / HZ) * FINE;
    const a = (to.h * 2 * Math.PI) / CIRCLE;
    return nearest(x, y, g?.ax ?? to.x, g?.ay ?? to.y, to.x + Math.cos(a) * way, to.y + Math.sin(a) * way).d >= reach;
  });
}

/** A walk along a plan: the free way, units, at most `sight`, and where it ends. */
export function walk(s: TrailState, trails: Trails, seat: number, from: Pose, plan: Plan, lead: number, sight: number, care: number): { readonly way: number; readonly end: Pose } {
  const steps = (STRIDE * HZ) / PACE[s.speed];
  const whole = (Math.sign(plan.turn) * plan.angle * CIRCLE) / 360;
  const perStride = (plan.turn / 100) * bendPerStep(s.speed) * steps;
  let { x, y } = from;
  let turned = 0;
  let way = 0;
  while (way + STRIDE <= sight) {
    turned = Math.abs(turned + perStride) >= Math.abs(whole) ? whole : turned + perStride;
    const a = ((from.h + turned) * 2 * Math.PI) / CIRCLE;
    const [nx, ny] = [x + Math.cos(a) * STRIDE * FINE, y + Math.sin(a) * STRIDE * FINE];
    if (!isFree(s, trails, seat, nx, ny, lead + (way / STRIDE + 1) * steps, care)) break;
    [x, y, way] = [nx, ny, way + STRIDE];
  }
  return { way, end: { x, y, h: from.h + turned } };
}

/** The plan after which the longest free way remains; bending less wins among equals. */
export function choose(s: TrailState, trails: Trails, seat: number, from: Pose, lead: number, wit: Wit, doubt: () => number): Plan {
  let best = PLANS[0] as Plan;
  let most = -Infinity;
  for (const plan of PLANS) {
    // Long enough to finish the bend.
    const length = Math.min(wit.sight, 8 + ((plan.angle / 360) * 2 * Math.PI * BEND * 100) / Math.max(1, Math.abs(plan.turn)));
    const first = walk(s, trails, seat, from, plan, lead, length, wit.care);
    let value = first.way;
    if (first.way > length - STRIDE) {
      const later = lead + (length * HZ) / PACE[s.speed];
      const ways = THEN.map((then) => walk(s, trails, seat, first.end, then, later, wit.sight, wit.care).way).sort((a, b) => b - a);
      // Never more than it can see: a long bend is no advantage in itself. A second way on helps when somebody closes the first.
      const seen = (way: number | undefined) => Math.min(wit.sight, first.way + (way ?? 0));
      value = seen(ways[0]) + 0.3 * seen(ways[1]);
    }
    value += doubt() * wit.sight - plan.angle * 0.012;
    if (value > most) [most, best] = [value, plan];
  }
  return best;
}

/** What the computers do in this step, by seat (0 for people). Changes their minds and the random numbers of `s`. */
export function computerTurns(s: TrailState, trails: Trails): number[] {
  const wit = WITS[s.skill];
  const rng = createRngFromState(s.rng);
  const turns = s.lines.map((line: Line, seat) => {
    if (isPerson(s, seat) || !line.alive) return 0;
    const mind = s.minds[seat - s.people.length] as Mind;
    if (s.t === mind.at) [mind.turn, mind.left] = [mind.next, mind.span];
    // Not all in the same step.
    if ((s.t + seat * 2) % wit.every === 0 && s.t >= mind.at) {
      const from = ahead(s, line, mind.turn, wit.delay, mind.left);
      const plan = choose(s, trails, seat, from, wit.delay, wit, () => (wit.doubt === 0 ? 0 : (rng.next() - 0.5) * wit.doubt));
      mind.next = plan.turn;
      mind.span = plan.turn === 0 ? 0 : Math.round((plan.angle * CIRCLE) / 360 / ((Math.abs(plan.turn) / 100) * bendPerStep(s.speed)));
      mind.at = s.t + wit.delay;
    }
    if (mind.left <= 0) return 0;
    mind.left -= 1;
    return mind.turn;
  });
  s.rng = rng.state();
  return turns;
}
