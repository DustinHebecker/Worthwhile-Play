import { describe, expect, it } from 'vitest';
import { GEAR_IDS } from '../src/gear';
import { mountainOf, type MountainId } from '../src/mountains';
import { IDLE, isDown, step } from '../src/rules';
import { away, pilot, until } from './run';

/** Whole runs take seconds on a busy machine: one per test, one file per mountain, so that they run side by side. */
export function descends(mountain: MountainId): void {
  describe(`whole runs (${mountain})`, () => {
    for (const gear of GEAR_IDS) {
      let calm = 0;
      it(`${gear}: comes down by the helping hand alone, without a tumble`, () => {
        const s = until(away({ gear, mountain }), () => false);
        expect(s).toMatchObject({ phase: 'finished', mishaps: 0 });
        expect(isDown(s)).toBe(true);
        expect(s.clock / 60).toBeLessThan(130);
        expect(s.lit).toHaveLength(mountainOf(mountain).def.lanterns.length);
        expect([...s.lit].sort((a, b) => a - b)).toEqual(s.lit);
        expect(step(s, { ...IDLE, act: true })).toBe(s);
        calm = s.clock;
      });
      it(`${gear}: is faster for who dares more`, () => {
        const s = until(away({ gear, mountain, help: 'free' }), () => false, pilot(25));
        expect(isDown(s)).toBe(true);
        expect(calm).toBeGreaterThan(0);
        expect(s.clock).toBeLessThan(calm * 0.96);
      });
    }
  });
}
