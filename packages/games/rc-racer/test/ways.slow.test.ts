import { describe, expect, it } from 'vitest';
import { SKILLS } from '../src/ai';
import { NO_INPUT } from '../src/physics';
import { COUNTDOWN_TICKS, newRace, RACE_TRACK_IDS, startCountdown, step, trackById, type RaceState } from '../src/rules';
import { reference, started } from './drive';

/** Whole laps on every way round: seconds, so a slow suite (ADR 0021). */
describe('short cuts', () => {
  it('every offered track has at least one that is quicker for whoever masters it, by at most a quarter, and none a computer driver takes', () => {
    for (const id of RACE_TRACK_IDS) {
      const t = trackById(id);
      expect(t.ways.length, id).toBeGreaterThan(0);
      const lap = (k: number): number => {
        let r = started(id, {});
        for (let i = 0; i < 4000 && r.cars[0]!.lap < 3; i++) r = step(r, reference(r, SKILLS.hard, k));
        expect(r.cars[0]!.lap, `${id} ${k}`).toBe(3);
        const [first, second] = r.cars[0]!.lapEnds as [number, number];
        return second - first;
      };
      const road = lap(0);
      t.ways.forEach((_, k) => {
        const other = lap(k + 1);
        expect(other / road, `${id} ${k + 1}`).toBeGreaterThan(0.75);
        expect(other / road, `${id} ${k + 1}`).toBeLessThan(1.06);
      });
      let r: RaceState = startCountdown(newRace({ seed: 2, track: id, laps: 3, opponents: 3, pickups: 'off', difficulty: 'hard' }));
      let on = 0;
      for (let i = 0; i < COUNTDOWN_TICKS + 1500; i++) {
        r = step(r, { ...NO_INPUT, brake: 1 });
        on += r.cars.slice(1).filter((c) => c.way).length;
      }
      expect(on / (3 * 1500), id).toBeLessThan(0.05);
    }
  }, 60_000);
});
