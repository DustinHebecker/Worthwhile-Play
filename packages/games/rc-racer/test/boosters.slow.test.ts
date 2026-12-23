import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { NO_INPUT } from '../src/physics';
import { COUNTDOWN_TICKS, isValidState, newRace, startCountdown, step, type RaceState } from '../src/rules';

const toGo = (s: RaceState): RaceState => {
  let r = startCountdown(s);
  for (let i = 0; i < COUNTDOWN_TICKS; i++) r = step(r, NO_INPUT);
  return r;
};

/** Whole races with boosters take seconds under mutation instrumentation: a slow suite (ADR 0021). */
describe('boosters in whole races', () => {
  it('keeps every state valid through a full race with boosters and four cars (property over seeds)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1000 }), fc.constantFrom('fixed' as const, 'random' as const), (seed, pickups) => {
        let r = toGo(newRace({ seed, pickups, difficulty: 'hard' }));
        for (let i = 0; i < 900; i++) {
          r = step(r, { steer: Math.sin(i / 40), throttle: 1, brake: 0, boost: i % 120 === 0 });
          if (i % 150 === 0) expect(isValidState(r)).toBe(true);
        }
        expect(isValidState(JSON.parse(JSON.stringify(r)))).toBe(true);
      }),
      { numRuns: 8 }
    );
  }, 120_000);
});
