import { describe, expect, it } from 'vitest';
import { autopilot } from '../src/ai';
import { CAR_IDS, type CarId } from '../src/cars';
import { PARTS, SLOTS, STANDARD_MODS, tunedSpec, type Mods } from '../src/garage';
import { NO_INPUT } from '../src/physics';
import { COUNTDOWN_TICKS, newRace, RACE_TRACK_IDS, startCountdown, step, trackById } from '../src/rules';

/** Ticks the reference driver needs for a 3-lap time trial. */
function raceTicks(track: string, car: CarId, mods: Mods): number {
  let r = startCountdown(newRace({ seed: 1, track, car, laps: 3, mode: 'time', mods }));
  for (let i = 0; i < COUNTDOWN_TICKS; i++) r = step(r, NO_INPUT);
  const t = trackById(track);
  const spec = tunedSpec(car, mods);
  for (let i = 0; i < 60 * 240 && r.phase !== 'finished'; i++) r = step(r, autopilot(r.cars[0]!, spec, t));
  expect(r.phase, `${track} ${car} ${JSON.stringify(mods)}`).toBe('finished');
  return r.tick;
}

const ALL: Mods[] = PARTS.tyres.flatMap((tyres) => PARTS.gearing.flatMap((gearing) => PARTS.weight.map((weight) => ({ tyres, gearing, weight }))));

describe('garage balance (reference driver, every car on every track)', () => {
  it.each(CAR_IDS)('%s: every combination finishes within ±10 % of the standard car, and no choice is best everywhere', (car) => {
    const base = RACE_TRACK_IDS.map((t) => raceTicks(t, car, STANDARD_MODS));
    const delta = new Map(ALL.map((m) => [m, RACE_TRACK_IDS.map((t, i) => raceTicks(t, car, m) / (base[i] as number) - 1)] as const));
    for (const [m, d] of delta) for (const x of d) expect(Math.abs(x), JSON.stringify(m)).toBeLessThan(0.1);
    const changed = [...delta].filter(([m]) => SLOTS.some((s) => m[s] !== 'standard'));
    // Every changed car loses time somewhere …
    for (const [m, d] of changed) expect(Math.max(...d), JSON.stringify(m)).toBeGreaterThan(0);
    // … and every single part wins time somewhere.
    for (const [m, d] of changed.filter(([m]) => SLOTS.filter((s) => m[s] !== 'standard').length === 1)) expect(Math.min(...d), JSON.stringify(m)).toBeLessThan(0);
  }, 120_000);
});
