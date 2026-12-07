import { describe, expect, it } from 'vitest';
import type { Adventure } from '../src';
import { checkAdventure } from '../src/check';
import { DUCT, GARDEN, LAB, STATION } from './station';

/**
 * Explores a room with a 32-state timer (several seconds; under mutation testing it exceeds the per-test
 * timeout, so it lives in a *.slow.test.ts file, which `pnpm test` and CI run and Stryker leaves out, ADR 0021).
 */
describe('time rooms (slow)', () => {
  it('reports a room whose shortest solution takes more than 60 beats', () => {
    const states = Array.from({ length: 32 }, (_, i) => `t${i}`);
    const slow: Adventure = {
      ...STATION,
      // The timer alone decides the goal, so the duct's other objects do not multiply the states (fast under Stryker too).
      time: { ...STATION.time!, rooms: [{ ...DUCT, objects: [...DUCT.objects, { id: 'timer', hs: 'back', states, next: Object.fromEntries(states.map((s, i) => [s, states[Math.min(i + 1, 31)] as string])), every: 4 }], stages: [{ ...DUCT.stages[0]!, goal: { obj: 'timer', is: 't31' } }] }, LAB, GARDEN] }
    };
    const errors = checkAdventure(slow).errors;
    expect(errors.some((e) => /^time room duct\/0: the shortest solution takes 6\d beats \(at most 60\)$/.test(e)), errors.join('\n')).toBe(true);
  });
});
