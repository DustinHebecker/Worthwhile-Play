import { describe, expect, it } from 'vitest';
import { autopilot } from '../src/ai';
import { CAR_IDS, carSpec } from '../src/cars';
import { NO_INPUT } from '../src/physics';
import { COUNTDOWN_TICKS, lapTimes, newRace, RACE_TRACK_IDS, startCountdown, step, trackById } from '../src/rules';

/** Best lap of the reference driver over 3 laps (the first lap starts from standstill). */
function bestLap(track: string, car: (typeof CAR_IDS)[number]): number {
  let r = startCountdown(newRace({ seed: 1, track, car, laps: 3, mode: 'time' }));
  for (let i = 0; i < COUNTDOWN_TICKS; i++) r = step(r, NO_INPUT);
  const t = trackById(track);
  for (let i = 0; i < 60 * 240 && r.phase !== 'finished'; i++) r = step(r, autopilot(r.cars[0]!, carSpec(car), t));
  expect(r.phase).toBe('finished');
  return Math.min(...lapTimes(r));
}

describe('balance (reference driver)', () => {
  it('every car finishes every track, and best laps stay within ±5 % of their mean (design §3)', () => {
    for (const track of RACE_TRACK_IDS) {
      const laps = CAR_IDS.map((car) => bestLap(track, car));
      const mean = laps.reduce((a, b) => a + b, 0) / laps.length;
      for (const l of laps) expect(Math.abs(l - mean) / mean).toBeLessThan(0.05);
    }
  }, 120_000);
});

describe('computer drivers', () => {
  /** Mean finishing tick of the computer cars in a 3-lap race, the player standing still on the grid. */
  function meanFinish(difficulty: 'easy' | 'medium' | 'hard', seed: number, track: string): number {
    let r = startCountdown(newRace({ seed, track, laps: 3, difficulty, opponents: 3, pickups: 'off' }));
    for (let i = 0; i < COUNTDOWN_TICKS; i++) r = step(r, NO_INPUT);
    const done = new Map<number, number>();
    for (let i = 0; i < 60 * 240 && done.size < 3; i++) {
      // The player brakes on the grid (a parked obstacle at the start only).
      r = step(r, { steer: 0, throttle: 0, brake: 1 });
      r.cars.forEach((c, k) => {
        if (k > 0 && c.lap > 3 && !done.has(k)) done.set(k, r.tick);
      });
    }
    expect(done.size).toBe(3);
    return [...done.values()].reduce((a, b) => a + b, 0) / 3;
  }

  it('finish on every difficulty and track, and quicker drivers are quicker on average (seeds 1–3)', () => {
    for (const track of RACE_TRACK_IDS) {
      const mean = (d: 'easy' | 'medium' | 'hard') => [1, 2, 3].map((s) => meanFinish(d, s, track)).reduce((a, b) => a + b, 0) / 3;
      const easy = mean('easy');
      const medium = mean('medium');
      const hard = mean('hard');
      expect(hard, track).toBeLessThan(medium);
      expect(medium, track).toBeLessThan(easy);
    }
  }, 300_000);
});
