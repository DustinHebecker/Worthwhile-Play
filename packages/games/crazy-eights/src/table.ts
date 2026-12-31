/** Computers take their turns until a person has to decide something, or the round is over (pure). */
import { createRng, seedFromString } from '@wp/game-core';
import { decide, seenBy } from './ai';
import { act, type MauState } from './rules';

/** The generator of one decision: from the game number and how far the round is, never from the cards. */
export const rngOf = (s: MauState) => createRng(seedFromString(`${s.seed}/${s.round}/${s.log.length}`));

export function runComputers(s: MauState): MauState {
  while (s.phase === 'play' && s.seats[s.turn]?.computer) s = act(s, decide(seenBy(s, s.turn), rngOf(s)));
  return s;
}
