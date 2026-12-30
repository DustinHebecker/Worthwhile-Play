import { describe, expect, it } from 'vitest';
import type { MountainId } from '../src/mountains';
import { placeOf } from '../src/race';
import { isDown, isSettled, settle } from '../src/rules';
import { away, until } from './run';

/** Whole races on one mountain: the levels mean what the menu says, and everybody comes down. */
export function racesOn(mountain: MountainId): void {
  describe(`whole races (${mountain})`, () => {
    const place = { easy: [1, 1], even: [2, 4], wild: [4, 4] } as const;
    for (const level of ['easy', 'even', 'wild'] as const)
      it(`${level}: the helping hand alone comes in ${place[level].join(' to ')}`, () => {
        const s = until(away({ mountain, mode: 'race', level, seed: 14 }), () => false);
        expect(isDown(s)).toBe(true);
        expect(s.mishaps).toBeLessThan(2);
        const p = placeOf(s, s.rivals);
        expect(p).toBeGreaterThanOrEqual(place[level][0]);
        expect(p).toBeLessThanOrEqual(place[level][1]);
        const all = settle(s);
        expect(isSettled(all)).toBe(true);
        for (const r of all.rivals) {
          expect(r.phase).toBe('finished');
          expect(r.mishaps).toBeLessThan(6);
        }
        expect(placeOf(all, all.rivals)).toBe(p);
      });
  });
}
