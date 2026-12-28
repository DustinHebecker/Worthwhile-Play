import { describe, expect, it } from 'vitest';
import { bestOf, DEFAULT_SETUP, readBest, readSetup, setupOf, withTime } from '../src/setup';
import { newRun } from '../src/rules';
import { mountainOf } from '../src/mountains';
import { deflect, follow, REACH, thumbInput, towards } from '../src/touch';

describe('choices', () => {
  it('are read back, nonsense is replaced', () => {
    expect(readSetup(null)).toEqual(DEFAULT_SETUP);
    expect(readSetup({ gear: 'board', figure: 'zott', help: 7, mode: 'journey' })).toEqual({ ...DEFAULT_SETUP, gear: 'board', figure: 'zott', mode: 'journey' });
    expect(setupOf(newRun({ seed: 1, gear: 'board' }))).toEqual({ ...DEFAULT_SETUP, gear: 'board' });
  });
  it('keep the best time of whole timed runs, per gear', () => {
    const lit = mountainOf('lights').def.lanterns.map(() => 10);
    const done = { ...newRun({ seed: 1 }), phase: 'finished' as const, clock: 6000, lit };
    const best = withTime({}, done);
    expect(bestOf(best, done)).toBe(6000);
    expect(bestOf(best, { ...done, gear: 'board' })).toBeNull();
    expect(withTime(best, { ...done, clock: 6001 })).toBe(best);
    expect(bestOf(withTime(best, { ...done, clock: 5999 }), done)).toBe(5999);
    expect(withTime(best, { ...done, clock: 5, mode: 'journey' })).toBe(best);
    expect(withTime(best, { ...done, clock: 5, lit: [] })).toBe(best);
    expect(readBest({ ...best, junk: 4, 'lights@0/ski': 3 })).toEqual(best);
    expect(readBest(5)).toEqual({});
  });
});
describe('thumb and keys', () => {
  it('do nothing in the middle and all at the edge', () => {
    expect([deflect(0), deflect(5), deflect(REACH), deflect(-500)]).toEqual([0, 0, 1, -1]);
    expect(deflect(REACH / 2)).toBeLessThan(0.45);
    expect(thumbInput({ x0: 0, y0: 0, x: REACH, y: -200 })).toEqual({ steer: -1, pace: 1 });
  });
  it('the middle follows a wandering thumb, so turning back works at once', () => {
    const t = follow({ x0: 0, y0: 0, x: 0, y: 0 }, REACH + 40, 0);
    expect(t).toEqual({ x: REACH + 40, y: 0, x0: 40, y0: 0 });
    expect(thumbInput(follow(t, 40, 0)).steer).toBe(0);
  });
  it('keys move the stick within a moment', () => {
    expect(towards(0, 1, 0.08)).toBeCloseTo(0.5);
    expect(towards(0.9, 1, 0.08)).toBe(1);
    expect(towards(1, 0, 0.04)).toBeCloseTo(0.5);
    expect(towards(0.5, -1, 0.04)).toBeCloseTo(0);
  });
});
