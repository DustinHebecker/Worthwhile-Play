import { createRng } from '@wp/game-core';
import { describe, expect, it } from 'vitest';
import { GEAR } from '../src/gear';
import { MOUNTAIN_IDS, mountainOf } from '../src/mountains';
import { CALM, sense, type Faster, type Slower } from '../src/pace';
import { brakesByHand, pressOf, step, type Press } from '../src/rules';
import { away } from './run';

/** Somebody who read nothing: pushes the stick somewhere for a while, lets go, tries something else. */
function tries(seed: number, mountain: (typeof MOUNTAIN_IDS)[number]) {
  const rng = createRng(seed);
  const m = mountainOf(mountain);
  let s = away({ mountain, seed });
  let feel = CALM;
  let press: Press = { steer: 0, pace: 0, act: false };
  const seen = new Map<Faster | Slower, number>();
  while (s.phase !== 'finished' && s.clock < 60 * 200) {
    if (s.clock % 45 === 0) press = { steer: rng.pick([0, 0, 0, 0.5, -0.5, 1, -1]), pace: rng.pick([0, 0, 1, 1, -1]), act: rng.next() < 0.05 };
    const doing = pressOf(s, press);
    const next = step(s, press);
    feel = s.phase === 'running' && next.phase === 'running' ? sense(m, GEAR[s.gear], feel, s.body, next.body, doing, 0, brakesByHand(press, doing)) : CALM;
    for (const word of [feel.up, feel.down]) if (word) seen.set(word, (seen.get(word) ?? 0) + 1 / 60);
    press = { ...press, act: false };
    s = next;
  }
  return seen;
}
describe('who only tries', () => {
  for (const mountain of MOUNTAIN_IDS)
    it(`is told within one run what helps and what brakes (${mountain})`, () => {
      for (const seed of [1, 2, 3]) {
        const seen = tries(seed, mountain);
        // Each for at least a second in all: long enough to be noticed.
        for (const word of ['crouch', 'brake'] as const) expect(seen.get(word) ?? 0, `${seed} ${word}`).toBeGreaterThan(1);
        for (const word of ['legs', 'loose'] as const) expect(seen.get(word) ?? 0, `${seed} ${word}`).toBeGreaterThan(0.5);
      }
    });
});
