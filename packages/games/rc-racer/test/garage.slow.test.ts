import { describe, expect, it } from 'vitest';
import { autopilot } from '../src/ai';
import { CAR_IDS, type CarId } from '../src/cars';
import { PARTS, SLOTS, STANDARD_MODS, type Mods } from '../src/garage';
import { NO_INPUT } from '../src/physics';
import { COUNTDOWN_TICKS, newRace, RACE_TRACK_IDS, specOf, startCountdown, step, trackById } from '../src/rules';

/** Ticks the reference driver needs for a 3-lap time trial. */
function raceTicks(track: string, car: CarId, mods: Mods): number {
  let r = startCountdown(newRace({ seed: 1, track, car, laps: 3, mode: 'time', mods }));
  for (let i = 0; i < COUNTDOWN_TICKS; i++) r = step(r, NO_INPUT);
  const t = trackById(track);
  for (let i = 0; i < 60 * 240 && r.phase !== 'finished'; i++) r = step(r, autopilot(r.cars[0]!, specOf(r, 0), t));
  expect(r.phase, `${track} ${car} ${JSON.stringify(mods)}`).toBe('finished');
  return r.tick;
}

const ALL: Mods[] = PARTS.tyres.flatMap((tyres) => PARTS.gearing.flatMap((gearing) => PARTS.weight.map((weight) => ({ tyres, gearing, weight }))));

describe('garage balance (reference driver, every car on every track)', () => {
  it.each(CAR_IDS)('%s: every combination stays close, none is quicker everywhere, tyres suit the ground, gearing and weight are a matter of taste', (car) => {
    const base = RACE_TRACK_IDS.map((t) => raceTicks(t, car, STANDARD_MODS));
    const delta = new Map(ALL.map((m) => [m, RACE_TRACK_IDS.map((t, i) => raceTicks(t, car, m) / (base[i] as number) - 1)] as const));
    const changed = (m: Mods) => SLOTS.filter((s) => m[s] !== 'standard');
    const mean = (d: readonly number[]) => d.reduce((a, b) => a + b, 0) / d.length;
    for (const [m, d] of delta) {
      const name = `${car} ${JSON.stringify(m)}`;
      for (const x of d) expect(Math.abs(x), name).toBeLessThan(0.1);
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
  }, 120_000);
});
