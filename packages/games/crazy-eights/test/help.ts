import type { Card } from '@wp/cards';
import { deck32, deck52 } from '@wp/cards';
import { cleanOptions, dealRound, setUp, type MauState, type Options } from '../src/rules';

export const seats = (n: number, computers = 0) => Array.from({ length: n }, (_, i) => ({ name: `P${i + 1}`, computer: i >= n - computers }));
export const begin = (seed: number, n: number, options: Partial<Options> = {}, computers = 0): MauState => dealRound(setUp(seed, seats(n, computers), cleanOptions(options, n)));
/** A round with exactly these cards; everything not named lies in the pack, `next` on top of it. */
export function lay(hands: string[], top: string, options: Partial<Options> = {}, next = '', more: Partial<MauState> = {}): MauState {
  const cards = (text: string) => text.split(' ').filter(Boolean) as Card[];
  const s = begin(1, hands.length, options);
  const mine = hands.map(cards);
  const used = new Set<Card>([...mine.flat(), ...cards(top), ...cards(next)]);
  const all = s.options.deck === 32 ? deck32() : deck52();
  return { ...s, starter: 0, turn: 0, hands: mine, pile: cards(top), stock: [...cards(next), ...all.filter((c) => !used.has(c))], ...more };
}
export const cardsIn = (s: MauState): Card[] => [...s.stock, ...s.pile, ...s.hands.flat()].sort();
