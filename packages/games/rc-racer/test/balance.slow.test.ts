import { describe, expect, it } from 'vitest';
import { autopilot } from '../src/ai';
import { CAR_IDS, carSpec } from '../src/cars';
import { NO_INPUT } from '../src/physics';
import { COUNTDOWN_TICKS, lapTimes, newRace, startCountdown, step, trackById, TRACK_IDS } from '../src/rules';

/** Best lap of the reference driver over 3 laps (the first lap starts from standstill). */
function bestLap(track: string, car: (typeof CAR_IDS)[number]): number {
  let r = startCountdown(newRace({ seed: 1, track, car, laps: 3 }));
  for (let i = 0; i < COUNTDOWN_TICKS; i++) r = step(r, NO_INPUT);
  const t = trackById(track);
  for (let i = 0; i < 60 * 240 && r.phase !== 'finished'; i++) r = step(r, autopilot(r.player, carSpec(car), t));
  expect(r.phase).toBe('finished');
  return Math.min(...lapTimes(r));
}

describe('balance (reference driver)', () => {
  it('every car finishes every track, and best laps stay within ±12 % of their mean (target ±5 %, design §3)', () => {
    for (const track of TRACK_IDS) {
      const laps = CAR_IDS.map((car) => bestLap(track, car));
      const mean = laps.reduce((a, b) => a + b, 0) / laps.length;
      for (const l of laps) expect(Math.abs(l - mean) / mean).toBeLessThan(0.12);
    }
  }, 120_000);
});
