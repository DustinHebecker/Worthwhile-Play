/**
 * Computer players (pure). They are given only what a person on their chair would see, see `seenBy`.
 *
 * Two levels, because there is not more to be had: one that also remembered who could not follow which suit, and one that
 * played every move to the end 16 times with guessed hands, won no more rounds than `normal` (docs/design/crazy-eights.md).
 */
import { rankOf, SUITS, suitOf, type Card, type Suit } from '@wp/cards';
import type { Rng } from '@wp/game-core';
import { fits, playable, SIGNS, type Action, type MauState, type Options } from './rules';

/** The table from one seat: the own hand, and what lies openly. */
export interface View {
  options: Options;
  hand: Card[];
  /** What may be laid now. */
  playable: Card[];
  drew: MauState['drew'];
  /** Number of cards of the next player, and how many play. */
  next: number;
  seats: number;
}
export const seenBy = (s: MauState, seat: number): View => ({
  options: s.options,
  hand: [...(s.hands[seat] ?? [])],
  playable: seat === s.turn ? playable(s) : [],
  drew: s.drew,
  next: s.hands[(seat + 1) % s.seats.length]?.length ?? 0,
  seats: s.seats.length
});

/** The suit to wish for: the one most often in what stays in the hand, not counting cards that always fit. */
export function bestWish(options: Options, rest: readonly Card[]): Suit {
  const count = (s: Suit) => rest.filter((c) => suitOf(c) === s && rankOf(c) !== SIGNS[options.signs].wish).length;
  return SUITS.reduce((a, b) => (count(b) > count(a) ? b : a));
}

/** How good it is to lay this card. */
export function worth(v: View, card: Card): number {
  const { draw, skip, wish } = SIGNS[v.options.signs];
  const rank = rankOf(card);
  const danger = v.next <= 2;
  // Stay able to follow oneself: many of the same suit or rank.
  let sum = v.hand.filter((c) => c !== card && fits({ options: v.options, pile: [card], wish: null, due: 0 }, c)).length;
  // A card that always fits is worth most in the end.
  if (rank === wish) sum -= 6;
  if (rank === draw && v.options.draw !== 'off') sum += danger ? 5 : 0.5;
  // With two at the table a skip is another turn.
  if (rank === skip && v.options.skip) sum += v.seats === 2 ? 3 : danger ? 4 : 0.25;
  return sum;
}

/** What a computer player does. `rng` only decides between moves; it knows nothing of the cards. */
export function decide(v: View, rng: Rng): Action {
  if (v.playable.length === 0) return { kind: v.drew === 'no' ? 'draw' : 'keep' };
  const easy = v.options.level === 'easy';
  const card = easy ? rng.pick(v.playable) : v.playable.reduce((a, b) => (worth(v, b) > worth(v, a) ? b : a));
  const rest = v.hand.filter((c) => c !== card);
  if (rankOf(card) !== SIGNS[v.options.signs].wish || rest.length === 0) return { kind: 'play', card, mau: true };
  return { kind: 'play', card, mau: true, wish: easy ? suitOf(rng.pick(rest)) : bestWish(v.options, rest) };
}
