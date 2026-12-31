import { expect, it } from 'vitest';
import { decide, seenBy } from '../src/ai';
import { act, type Level } from '../src/rules';
import { rngOf } from '../src/table';
import { begin } from './help';

/** Share of rounds won by one `level` player among others who are `easy`. */
function wins(level: Level, n: number, rounds: number): number {
  let won = 0;
  for (let i = 0; i < rounds; i++) {
    let s = begin(i, n);
    while (s.phase === 'play') {
      const v = seenBy(s, s.turn);
      s = act(s, decide({ ...v, options: { ...v.options, level: s.turn === i % n ? level : 'easy' } }, rngOf(s)));
    }
    if (s.winners.includes(i % n)) won++;
  }
  return won / rounds;
}
it('the normal level wins more than its share against the easy one, but not much: the cards decide', () => {
  const two = wins('normal', 2, 2000);
  expect(two).toBeGreaterThan(0.53);
  expect(two).toBeLessThan(0.65);
  expect(wins('normal', 4, 2000)).toBeGreaterThan(0.265);
}, 60_000);
