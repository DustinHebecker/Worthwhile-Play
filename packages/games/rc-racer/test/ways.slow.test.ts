import { describe, expect, it } from 'vitest';
import { SKILLS } from '../src/ai';
import { NO_INPUT } from '../src/physics';
import { COUNTDOWN_TICKS, newRace, RACE_TRACK_IDS, startCountdown, step, trackById, type RaceState } from '../src/rules';
import { reference, standStill, started } from './drive';

/** Places laid out since the owner found the short cuts too good: each saves at most a twentieth of a lap, all together 7 %. */
const TAMED: readonly string[] = ['garden-6', 'field-6', 'tree-house-6', 'building-site-5', 'street-5', 'kids-room-5', 'bathroom-5', 'attic-5', 'factory-5', 'kitchen-5'];

/** Whole laps on every way round: seconds, so a slow suite (ADR 0021). */
describe('short cuts', () => {
  it('are ways computer drivers do not take on purpose: nearly all of a race they are on the road', () => {
    for (const id of RACE_TRACK_IDS) {
      let r: RaceState = startCountdown(newRace({ seed: 2, track: id, laps: 3, opponents: 3, pickups: 'off', difficulty: 'hard' }));
      let on = 0;
      for (let i = 0; i < COUNTDOWN_TICKS + 1500; i++) {
        r = step(r, { ...NO_INPUT, brake: 1 });
        on += r.cars.slice(1).filter((c) => c.way).length;
      }
      expect(on / (3 * 1500), id).toBeLessThan(0.05);
    }
  }, 60_000);

  it('are on every track, and each is quicker for whoever masters it, by at most a quarter of a lap', () => {
    // Masters it: a sensible pace, and nothing in the way (a train or a car there is part of the risk).
    RACE_TRACK_IDS.forEach(standStill);
    for (const id of RACE_TRACK_IDS) {
      const t = trackById(id);
      expect(t.ways.length, id).toBeGreaterThan(0);
      const lap = (k: number): number => {
        let r = started(id, {});
        for (let i = 0; i < 12_000 && r.cars[0]!.lap < 3; i++) r = step(r, reference(r, SKILLS.medium, k));
        expect(r.cars[0]!.lap, `${id} ${k}`).toBe(3);
        const [first, second] = r.cars[0]!.lapEnds as [number, number];
        return second - first;
      };
      const road = lap(0);
      let saved = 0;
      t.ways.forEach((_, k) => {
        const other = lap(k + 1);
        saved += 1 - other / road;
        // Owner, 2027-01-01: "Die Abkürzung sind teilweise extrem, sodass man zu erhebliche Vorsprünge erhält."
        if (TAMED.includes(id)) expect(other / road, `${id} ${k + 1}`).toBeGreaterThan(0.95);
        expect(other / road, `${id} ${k + 1}`).toBeGreaterThan(0.75);
        expect(other / road, `${id} ${k + 1}`).toBeLessThan(0.99);
      });
      if (TAMED.includes(id)) expect(saved, `${id} all of them`).toBeLessThan(0.07);
    }
  }, 60_000);
});
