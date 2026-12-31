/**
 * Simulated hands for comparing ways to steer (docs/design/trail-duel.md). All hands want the same thing: a direction, seen and
 * decided `delay` steps ago. They differ only in how the wish gets into the thread. Nobody real has been measured: reaction, noise
 * and timing are assumptions taken from everyday values, the same for all ways to steer.
 */
import { createRng, type Rng } from '@wp/game-core';
import { ahead, choose, WITS } from '../src/ai';
import { bendPerStep, between, CIRCLE, cloneState, HZ, newState, PACE, RADIUS, step, trailsOf, turnOf, type Speed, type TrailState, type Trails } from '../src/rules';
import { follow, pointed, REACH, slid, towards, type Thumb } from '../src/steering';

export const WAYS = ['point', 'slide', 'halves', 'hold', 'exact'] as const;
export type Way = (typeof WAYS)[number];
export interface Person {
  /** From seeing to the first movement of the thumb, steps. */
  readonly delay: number;
  /** Wobble of the thumb, px (standard deviation, slow), and of the moment of a press or lift, steps. */
  readonly noise: number;
  readonly timing: number;
  /** How fast the thumb travels, px per step. */
  readonly speed: number;
  /** How wrong a person guesses how far the thread has turned meanwhile, share. */
  readonly guess: number;
  /** How exactly a person sees the direction to take, 1/100 degree (standard deviation, slow): the same for all ways. */
  readonly sight: number;
  /** Chance to mix up left and right at a new bend while the thread comes towards oneself. */
  readonly mix: number;
}
export const ADULT: Person = { delay: 12, noise: 3, timing: 2.4, speed: 7, guess: 0.15, sight: 500, mix: 0 };
export const CHILD: Person = { delay: 18, noise: 5, timing: 4, speed: 5, guess: 0.25, sight: 800, mix: 0 };

const gauss = (r: Rng): number => Math.sqrt(-2 * Math.log(1 - r.next())) * Math.cos(2 * Math.PI * r.next());

/** One hand at one thread: every step it is told the heading and the wanted direction, and says how the thread bends. */
/** Slider: wanted change of direction for the whole way of the thumb; the best of 600 … 3500 for grown-ups. */
export const GAIN = { value: 1000 };
export function createHand(way: Way, who: Person, speed: Speed, rng: Rng) {
  const bend = bendPerStep(speed);
  /** Wishes under way from eye to thumb. */
  const wishes: number[] = [];
  const turns: number[] = [];
  let thumb: Thumb = { x0: 0, y0: 0, x: 0, y: 0 };
  let [aimX, aimY] = [0, 0];
  let [wobbleX, wobbleY] = [0, 0];
  let last = 0;
  // Press and lift: what is held, what was decided, and when that arrives.
  let held = 0;
  let next = 0;
  let due = -1;
  let since = 99;
  let clock = 0;
  let wrong = 0;
  /** No large bend was wanted a moment ago: the next one is a new one. */
  let calm = true;
  let guess = 1;
  let blur = 0;
  let wishBefore: number | null = null;
  /** How fast the wanted direction itself turns: a long bend is held, not corrected again and again. */
  let drift = 0;
  return (heading: number, wanted: number): number => {
    clock++;
    wishes.push(wanted);
    const clear = wishes.length > who.delay ? (wishes.shift() as number) : (wishes[0] as number);
    if (way !== 'exact') blur = blur * 0.95 + gauss(rng) * who.sight * Math.sqrt(1 - 0.9025);
    const wish = turnOf(Math.round(clear + blur));
    // What the person believes the heading is now: seen a moment ago, plus what the own thumb has done since.
    const own = turns.reduce((a, b) => a + b, 0);
    const believed = heading - (own * (1 - guess) * bend) / 100;
    const error = between(turnOf(Math.round(believed)), wish);
    const swing = between(wishBefore ?? wish, wish);
    // A jump is a new decision, not a bend.
    if (Math.abs(swing) < 2 * bend) drift += (swing / bend - drift) * 0.15;
    wishBefore = wish;
    wobbleX = wobbleX * 0.9 + gauss(rng) * who.noise * Math.sqrt(1 - 0.81);
    wobbleY = wobbleY * 0.9 + gauss(rng) * who.noise * Math.sqrt(1 - 0.81);
    const go = (x: number, y: number) => {
      const d = Math.hypot(x - aimX, y - aimY);
      const k = d > who.speed ? who.speed / d : 1;
      aimX += (x - aimX) * k;
      aimY += (y - aimY) * k;
      thumb = follow(thumb, aimX + wobbleX, aimY + wobbleY);
    };
    /** Mixed up for a third of a second: seat at the end where directions grow to (CIRCLE / 4). */
    const mirrored = () => {
      if (wrong > 0) wrong--;
      else if (who.mix > 0 && Math.abs(error) > 2500 && calm && Math.abs(between(heading, CIRCLE / 4)) < 6000 && rng.next() < who.mix) wrong = 20;
      calm = Math.abs(error) <= 2500;
      return wrong > 0 ? -1 : 1;
    };
    let turn: number;
    if (way === 'exact') turn = towards(heading, wish, last, bend);
    else if (way === 'point') {
      const a = (wish * 2 * Math.PI) / CIRCLE;
      go(thumb.x0 + Math.cos(a) * (REACH - 4), thumb.y0 + Math.sin(a) * (REACH - 4));
      turn = towards(heading, pointed(thumb), last, bend);
    } else if (way === 'slide') {
      go(thumb.x0 + Math.max(-1, Math.min(1, error / GAIN.value + drift)) * REACH * mirrored(), thumb.y0);
      turn = slid(thumb, 0);
    } else {
      since++;
      const sign = mirrored();
      let want: number;
      if (way === 'hold') want = error * sign > 0 ? 1 : -1;
      else if (held === 0) want = Math.abs(error) > 900 ? Math.sign(error) * sign : 0;
      else want = error * sign * held > 0 ? held : 0;
      if (due < 0 && want !== held && since >= 6) {
        next = want;
        // From one half to the other the thumb has to travel; lifting and pressing do not.
        const travel = way === 'halves' && want !== 0 ? 5 : 1;
        due = clock + Math.max(0, Math.round(travel + gauss(rng) * who.timing));
      }
      if (due >= 0 && clock >= due) {
        held = next;
        due = -1;
        since = 0;
        guess = 1 + gauss(rng) * who.guess;
      }
      turn = held * 100;
    }
    if (way === 'slide' && Math.sign(turn) !== Math.sign(last)) guess = 1 + gauss(rng) * who.guess;
    turns.push(turn);
    if (turns.length > who.delay) turns.shift();
    last = turn;
    return turn;
  };
}

/** Follows a path on an empty cloth; returns the places it went through, units. `path(x)`: wanted y. */
export function trace(way: Way, who: Person, speed: Speed, seed: number, path: (x: number) => number, length: number, y0 = 0): { x: number; y: number }[] {
  const hand = createHand(way, who, speed, createRng(seed));
  const out: { x: number; y: number }[] = [];
  let [x, y, h] = [0, y0, 0];
  const pace = PACE[speed] / HZ;
  for (let i = 0; x < length && i < 6000; i++) {
    const far = x + 7;
    const wanted = turnOf(Math.round((Math.atan2(path(far) - y, 7) / (2 * Math.PI)) * CIRCLE));
    h = turnOf(h + Math.round((hand(h, wanted) / 100) * bendPerStep(speed)));
    x += Math.cos((h * 2 * Math.PI) / CIRCLE) * pace;
    y += Math.sin((h * 2 * Math.PI) / CIRCLE) * pace;
    out.push({ x, y });
  }
  return out;
}
/** Root of the mean square distance from the path, units, after the first 15. */
export function deviation(way: Way, who: Person, speed: Speed, path: (x: number) => number, runs: number): number {
  let [sum, n] = [0, 0];
  for (let seed = 1; seed <= runs; seed++)
    for (const p of trace(way, who, speed, seed, path, 160)) {
      if (p.x < 15) continue;
      sum += (p.y - path(p.x)) ** 2;
      n++;
    }
  return Math.sqrt(sum / n);
}
/** Share of tries that get through a gap of this clear width, 30 units ahead and up to 12 units to one side. */
export function throughGap(way: Way, who: Person, speed: Speed, width: number, tries: number): number {
  const rng = createRng(77);
  let ok = 0;
  for (let i = 0; i < tries; i++) {
    const y0 = (rng.next() - 0.5) * 24;
    const places = trace(way, who, speed, 1000 + i, () => 0, 36, y0);
    // The trail is as thick as a head: for so long the head is beside it.
    const beside = places.filter((p) => Math.abs(p.x - 30) < 2 * RADIUS);
    if (beside.length > 0 && beside.every((p) => Math.abs(p.y) <= width / 2 - RADIUS)) ok++;
  }
  return ok / tries;
}

const EYE = { ...WITS.keen, every: 9 };
/**
 * The direction a good player wants. People know that their thumb is late: they plan from where the thread will be by then, given
 * what they wanted before.
 */
function wishOf(s: TrailState, trails: Trails, seat: number, before: number, delay: number): number {
  let from: { x: number; y: number; h: number } = s.lines[seat] as TrailState['lines'][number];
  let bent = 0;
  for (let i = 0; i < delay; i++) {
    bent = towards(turnOf(Math.round(from.h)), before, bent, bendPerStep(s.speed));
    from = ahead(s, from, bent, 1);
  }
  const plan = choose(s, trails, seat, from, delay, EYE, () => 0);
  return turnOf(Math.round(from.h + Math.sign(plan.turn) * Math.min(plan.angle, 110) * (CIRCLE / 360)));
}
type Hand = ReturnType<typeof createHand>;
const lineOf = (s: TrailState, seat: number) => s.lines[seat] as TrailState['lines'][number];
/**
 * Four good players with these hands. How many were out, and how many of them would have lived had an exact hand with the same
 * eyes and the same delay taken over a second before.
 */
export function rounds(way: Way, who: Person, speed: Speed, seeds: readonly number[]): { out: number; clumsy: number; seconds: number } {
  let [out, clumsy, seconds] = [0, 0, 0];
  for (const seed of seeds) {
    const s = newState(seed, { people: ['1', '2', '3', '4'], computers: 0, skill: 'keen', speed, goal: 'fun', steering: 'point' });
    s.phase = 'running';
    const trails = trailsOf(s);
    const hands = s.lines.map((_, i) => createHand(way, who, speed, createRng(seed * 10 + i)));
    const wishes = s.lines.map((l) => l.h);
    const turnsAt: number[][] = [];
    const wishesAt: number[][] = [];
    const past = new Map<number, TrailState>();
    while (s.phase === 'running' && s.t < 90 * HZ) {
      if (s.t % 30 === 0) past.set(s.t, cloneState(s));
      s.lines.forEach((l, i) => {
        if (l.alive && (s.t + i * 2) % EYE.every === 0) wishes[i] = wishOf(s, trails, i, wishes[i] as number, who.delay);
      });
      wishesAt[s.t] = [...wishes];
      const turns = s.lines.map((l, i) => (l.alive ? (hands[i] as Hand)(l.h, wishes[i] as number) : 0));
      turnsAt[s.t] = turns;
      const before = s.hits.length;
      step(s, trails, turns);
      for (const hit of s.hits.slice(before)) {
        out++;
        const start = Math.max(0, Math.floor((hit.t - HZ) / 30) * 30);
        const again = cloneState(past.get(start) as TrailState);
        const t2 = trailsOf(again);
        const hand = createHand('exact', who, speed, createRng(1));
        const wished = (t: number) => (wishesAt[Math.max(0, t)] as number[])[hit.seat] as number;
        // What is under way from eye to thumb stays under way.
        for (let t = start - who.delay; t < start; t++) hand(lineOf(again, hit.seat).h, wished(t));
        let wish = wished(start);
        while (again.phase === 'running' && again.t < hit.t + 30 && lineOf(again, hit.seat).alive) {
          if ((again.t + hit.seat * 2) % EYE.every === 0) wish = wishOf(again, t2, hit.seat, wish, who.delay);
          const all = [...(turnsAt[again.t] ?? [0, 0, 0, 0])];
          all[hit.seat] = hand(lineOf(again, hit.seat).h, wish);
          step(again, t2, all);
        }
        if (lineOf(again, hit.seat).alive) clumsy++;
      }
    }
    seconds += s.t / HZ;
  }
  return { out, clumsy, seconds: seconds / seeds.length };
}
