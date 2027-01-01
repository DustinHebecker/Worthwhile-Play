import { describe, expect, it } from 'vitest';
import { wrapAngle } from '../src/ai';
import { CAR_IDS } from '../src/cars';
import { NO_INPUT } from '../src/physics';
import { nearestSample, trackOn, windowOf } from '../src/track';
import { steerCurve, steerTowards } from '../src/touch';
import { COUNTDOWN_TICKS, isValidState, lapTimes, newRace, RACE_TRACK_IDS, startCountdown, step, trackById } from '../src/rules';
import { reference, standStill } from './drive';

/** Best lap of the reference driver over 3 laps (the first lap starts from standstill). */
function bestLap(track: string, car: (typeof CAR_IDS)[number]): number {
  let r = startCountdown(newRace({ seed: 1, track, car, laps: 3, mode: 'time' }));
  for (let i = 0; i < COUNTDOWN_TICKS; i++) r = step(r, NO_INPUT);
  for (let i = 0; i < 60 * 240 && r.phase !== 'finished'; i++) r = step(r, reference(r));
  expect(r.phase).toBe('finished');
  return Math.min(...lapTimes(r));
}

describe('balance (reference driver)', () => {
  it('every car finishes every track, and best laps stay within ±5 % of their mean (design §3)', () => {
    for (const track of RACE_TRACK_IDS) for (const car of CAR_IDS) bestLap(track, car);
    // Compared on the road alone; the others below need their trains and presses back.
    const movers = RACE_TRACK_IDS.map((id) => trackById(id).movers);
    RACE_TRACK_IDS.forEach(standStill);
    for (const track of RACE_TRACK_IDS) {
      const laps = CAR_IDS.map((car) => bestLap(track, car));
      const mean = laps.reduce((a, b) => a + b, 0) / laps.length;
      for (const l of laps) expect(Math.abs(l - mean) / mean, track).toBeLessThan(0.05);
    }
    RACE_TRACK_IDS.forEach((id, i) => ((trackById(id) as { movers: unknown }).movers = movers[i]));
  }, 300_000);
});

describe('computer drivers', () => {
  /** Mean finishing tick of the computer cars in a 3-lap race, the player standing still on the grid. */
  function meanFinish(difficulty: 'easy' | 'medium' | 'hard', seed: number, track: string): number {
    let r = startCountdown(newRace({ seed, track, laps: 3, difficulty, opponents: 3, pickups: 'off' }));
    for (let i = 0; i < COUNTDOWN_TICKS; i++) r = step(r, NO_INPUT);
    const done = new Map<number, number>();
    for (let i = 0; i < 60 * 240 && done.size < 3; i++) {
      // The player brakes on the grid (and backs up, in the way of nobody but at the start).
      r = step(r, { steer: 0, throttle: 0, brake: 1 });
      r.cars.forEach((c, k) => {
        if (k > 0 && c.lap > 3 && !done.has(k)) done.set(k, r.tick);
      });
    }
    expect(done.size).toBe(3);
    // Backing up and pushed about by the others for a whole race, the player's car is still somewhere sensible.
    expect(isValidState(r)).toBe(true);
    return [...done.values()].reduce((a, b) => a + b, 0) / 3;
  }

  it('finish on every difficulty and track, and quicker drivers are quicker on average (seeds 1–3)', () => {
    for (const track of RACE_TRACK_IDS) {
      const mean = (d: 'easy' | 'medium' | 'hard') => [1, 2, 3].map((s) => meanFinish(d, s, track)).reduce((a, b) => a + b, 0) / 3;
      const easy = mean('easy');
      const medium = mean('medium');
      const hard = mean('hard');
      // A choice one can feel: hard is at least 7 % quicker than easy, medium clearly apart from both.
      expect(easy / hard, `${track} ${easy} ${medium} ${hard}`).toBeGreaterThan(1.07);
      expect(medium / hard, track).toBeGreaterThan(1.015);
      expect(easy / medium, track).toBeGreaterThan(1.015);
    }
  }, 300_000);
});

describe('two thumbs', () => {
  /** Drives by touch only: left, right or nothing, decided 0.2 s late, automatic throttle, never the brake. Returns the ticks of the middle one of 8 laps: one mishap must not decide. */
  function thumbs(track: string, car: (typeof CAR_IDS)[number]): number {
    let r = startCountdown(newRace({ seed: 1, track, car, laps: 8, mode: 'time' }));
    for (let i = 0; i < COUNTDOWN_TICKS; i++) r = step(r, NO_INPUT);
    const main = trackById(track);
    const late: number[] = Array.from({ length: 12 }, () => 0);
    let wheel = 0;
    // On the wide tracks people look further ahead and tap less: every tap scrubs off speed.
    const [sight, idle] = main.ground && main.centre.length > 1900 ? [3, 0.4] : [0.8, 0.15];
    for (let i = 0; i < 60 * 720 && r.phase !== 'finished'; i++) {
      const c = r.cars[0]!;
      const t = trackOn(main, c.way);
      const x = c.x + c.vx * 0.2;
      const y = c.y + c.vy * 0.2;
      const aim = t.path[(nearestSample(t, x, y, windowOf(t, c.nextGate)) + 5 + Math.round(Math.hypot(c.vx, c.vy) * sight)) % t.centre.length]!;
      const e = wrapAngle(Math.atan2(aim[1] - y, aim[0] - x) - c.h - c.w * 0.3);
      late.push(e > idle ? -1 : e < -idle ? 1 : 0);
      wheel = steerTowards(wheel, late.shift()!, 1 / 60);
      r = step(r, { ...NO_INPUT, steer: steerCurve(wheel), auto: true });
    }
    expect(r.phase, `${track} ${car}`).toBe('finished');
    return lapTimes(r).sort((a, b) => a - b)[4]!;
  }

  it('bring every car round every track without the brake, at most 60 % slower than the reference driver (falls off a beam or into a brook included)', () => {
    for (const track of RACE_TRACK_IDS) for (const car of CAR_IDS) expect(thumbs(track, car), `${track} ${car}`).toBeLessThan(bestLap(track, car) * 1.6);
  }, 300_000);
});
