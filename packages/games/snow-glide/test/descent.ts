import { describe, expect, it } from 'vitest';
import type { GearId } from '../src/gear';
import { mountainOf } from '../src/mountains';
import { IDLE, isDown, step } from '../src/rules';
import { away, pilot, until } from './run';

/** Whole runs take seconds on a busy machine: one per test, one file per gear, so that they run side by side. */
export function descends(gear: GearId): void {
  describe(`a whole run (${gear})`, () => {
    let calm = 0;
    it('comes down in the village by the helping hand alone', () => {
      const s = until(away({ gear }), () => false);
      expect(s).toMatchObject({ phase: 'finished', mishaps: 0 });
      expect(isDown(s)).toBe(true);
      expect(s.clock / 60).toBeLessThan(130);
      expect(s.lit).toHaveLength(mountainOf('lights').def.lanterns.length);
      expect([...s.lit].sort((a, b) => a - b)).toEqual(s.lit);
      expect(step(s, { ...IDLE, act: true })).toBe(s);
      calm = s.clock;
    });
    it('is faster for who dares more', () => {
      const s = until(away({ gear, help: 'free' }), () => false, pilot(26));
      expect(isDown(s)).toBe(true);
      expect(calm).toBeGreaterThan(0);
      expect(s.clock).toBeLessThan(calm * 0.92);
    });
  });
}
