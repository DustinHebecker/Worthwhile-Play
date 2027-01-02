/**
 * The balance statement of the garage for one car. A file for each car runs it (`garage-*.slow.test.ts`), as together they would keep one
 * worker of a slow machine busy for almost twenty minutes. A new car needs a file of its own (`garage.test.ts` asks for it).
 */
import { describe, expect, it } from 'vitest';
import type { CarId } from '../src/cars';
import { PARTS, SLOTS, STANDARD_MODS, type Mods } from '../src/garage';
import { NO_INPUT } from '../src/physics';
import { COUNTDOWN_TICKS, newRace, RACE_TRACK_IDS, startCountdown, step } from '../src/rules';
import { reference, standStill } from './drive';

/** Ticks the reference driver needs for a 3-lap time trial. */
function raceTicks(track: string, car: CarId, mods: Mods): number {
  let r = startCountdown(newRace({ seed: 1, track, car, laps: 3, mode: 'time', mods }));
  for (let i = 0; i < COUNTDOWN_TICKS; i++) r = step(r, NO_INPUT);
  for (let i = 0; i < 60 * 240 && r.phase !== 'finished'; i++) r = step(r, reference(r));
  expect(r.phase, `${track} ${car} ${JSON.stringify(mods)}`).toBe('finished');
  return r.tick;
}

const ALL: Mods[] = PARTS.tyres.flatMap((tyres) => PARTS.gearing.flatMap((gearing) => PARTS.weight.map((weight) => ({ tyres, gearing, weight }))));

export const garageBalance = (car: CarId) => describe(`garage balance (reference driver, ${car} on every track)`, () => {
  RACE_TRACK_IDS.forEach(standStill);
  const driven = new Map<string, readonly number[]>();
  /** How much slower (or quicker, below 0) each of `ALL` is than the standard car there, as a share. */
  const deltas = (track: string): readonly number[] => {
    const known = driven.get(track);
    if (known) return known;
    const ticks = ALL.map((m) => raceTicks(track, car, m));
    const base = ticks[ALL.findIndex((m) => SLOTS.every((s) => m[s] === STANDARD_MODS[s]))]!;
    const found = ticks.map((n) => n / base - 1);
    driven.set(track, found);
    return found;
  };

  // 27 races of three laps each. A test for each track, as a busy machine needs more than six minutes for all tracks of a car together.
  it.each(RACE_TRACK_IDS)('%s: every combination stays close', (track) => {
    deltas(track).forEach((x, i) => expect(Math.abs(x), JSON.stringify(ALL[i])).toBeLessThan(0.1));
  }, 300_000);

  it('no combination is quicker everywhere, tyres suit the ground, gearing and weight are a matter of taste', () => {
    const delta = new Map(ALL.map((m, i) => [m, RACE_TRACK_IDS.map((t) => deltas(t)[i]!)] as const));
    const changed = (m: Mods) => SLOTS.filter((s) => m[s] !== 'standard');
    const mean = (d: readonly number[]) => d.reduce((a, b) => a + b, 0) / d.length;
    for (const [m, d] of delta) {
      const name = `${car} ${JSON.stringify(m)}`;
      if (!changed(m).length) continue;
      // No choice is noticeably quicker (half a per cent, 0.07 s a lap) on every track, and none is a real advantage over all of them.
      expect(Math.max(...d), name).toBeGreaterThan(-0.005);
      expect(mean(d), name).toBeGreaterThan(-0.015);
      if (changed(m).length > 1) continue;
      if (changed(m)[0] === 'tyres') {
        expect(Math.min(...d), name).toBeLessThan(-0.02);
        expect(Math.max(...d), name).toBeGreaterThan(0.02);
      } else expect(Math.abs(mean(d)), name).toBeLessThan(0.007);
    }
  }, 400_000);
});
