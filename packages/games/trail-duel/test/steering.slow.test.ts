/** The comparison behind the choice of steering (docs/design/trail-duel.md), kept so that it can be repeated. */
import { describe, expect, it } from 'vitest';
import { ADULT, CHILD, deviation, rounds, throughGap, type Way } from './hands';

const wave = (x: number) => 8 * Math.sin((x * 2 * Math.PI) / 60);
describe('simulated hands', () => {
  for (const [name, who] of [['grown-up', ADULT], ['child', CHILD]] as const)
    it(`${name}: one thumb that stays down beats pressing and lifting`, () => {
      const gap = (way: Way) => throughGap(way, who, 'calm', 4, 300);
      const off = (way: Way) => deviation(way, who, 'calm', wave, 20);
      for (const good of ['point', 'slide'] as const)
        for (const other of ['halves', 'hold'] as const) {
          expect(gap(good), `${good} ${other}`).toBeGreaterThan(gap(other));
          expect(off(good), `${good} ${other}`).toBeLessThan(off(other));
        }
    });
  it('the gaps of the game (at least 6 wide) can be hit with a thumb', () => {
    expect(throughGap('point', ADULT, 'calm', 6, 300)).toBeGreaterThan(0.97);
    expect(throughGap('point', CHILD, 'calm', 6, 300)).toBeGreaterThan(0.85);
  });
  it('the measure itself is sound: an exact hand is never to blame', () => {
    const r = rounds('exact', ADULT, 'calm', [1, 2, 3, 4]);
    expect(r.out).toBeGreaterThan(8);
    expect(r.clumsy).toBe(0);
  });
});
