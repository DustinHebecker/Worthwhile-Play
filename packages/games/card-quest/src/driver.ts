import { decide } from './ai';
import { actorOf, isPerson, legalActions, observe, seatCount, step, together, type Action, type CardQuestState } from './rules';

/** Seat of the person in a game for one person (with several people, the first person). */
export const HUMAN = 0;

/** Whether a computer player must act now. */
export const computerToAct = (state: CardQuestState): boolean => {
  const actor = actorOf(state);
  return actor >= 0 && !isPerson(state, actor) && state.phase !== 'setup' && state.phase !== 'over';
};

/** One action of the computer player whose turn it is (from its own observation), or `null` if none is due. */
export function computerStep(state: CardQuestState): { state: CardQuestState; seat: number; action: Action } | null {
  if (!computerToAct(state)) return null;
  const seat = actorOf(state);
  const action = decide(observe(state, seat), state.settings.difficulty);
  const next = step(state, seat, action);
  if (next) return { state: next, seat, action };
  // Never expected (tested); keeps a game moving if a heuristic ever proposes something illegal.
  const fallback = legalActions(state, seat).find((a) => a.a === 'pass' || a.a === 'open' || a.a === 'rummage' || a.a === 'roll' || a.a === 'end');
  const forced = fallback && step(state, seat, fallback);
  return forced && fallback ? { state: forced, seat, action: fallback } : null;
}

/** Whether `seat` can do something in the current fight window other than passing. */
export const canReact = (state: CardQuestState, seat: number): boolean => legalActions(state, seat).some((a) => a.a !== 'pass');

/** Whether the person can do something in the current fight window other than passing. */
export const humanCanReact = (state: CardQuestState): boolean => canReact(state, HUMAN);

/** Whether `seat` said "Nobody" (or let another person take the device) to the fight question since the last change. */
export const hasDeclined = (state: CardQuestState, seat: number): boolean => state.declined?.seq === state.logSeq && state.declined.seats.includes(seat);

/**
 * A person's trivial step, applied without asking: passing in another player's fight window. Alone: when no card
 * of theirs could be played there. With several people (design § 10.5f): when they declined the table's question
 * and the fight has not changed since; never because of their hand, which would tell the table about it.
 */
export function humanAutoPass(state: CardQuestState): CardQuestState | null {
  const actor = actorOf(state);
  if (state.phase !== 'fight' || state.fight?.offer || !isPerson(state, actor) || state.active === actor) return null;
  if (together(state) ? !hasDeclined(state, actor) : canReact(state, actor)) return null;
  return step(state, actor, { a: 'pass' });
}

/** Runs computer actions and the people's automatic passes until a person must decide (or the game ends). */
export function advance(state: CardQuestState, maxActions = 10_000): CardQuestState {
  let s = state;
  for (let i = 0; i < maxActions; i++) {
    const auto = humanAutoPass(s);
    if (auto) {
      s = auto;
      continue;
    }
    const next = computerStep(s);
    if (!next) return s;
    s = next.state;
  }
  return s;
}

/**
 * What the people must do now (design § 10.5f), after `advance`:
 * - `turn`: a private decision of `seat` (their own turn, the fighter's move, an answer while they hold the device);
 * - `ask`: the fight question to the table, `seats` = the people who still answer before the window closes;
 * - `offer`: an offer to `seat`, answered at the table (or after looking at their cards);
 * - `roll`: a flee roll of `seat`, public;
 * - `none`: nothing (set-up, the end).
 * With one person everything of theirs is a `turn`.
 */
export type Due =
  | { readonly k: 'none' }
  | { readonly k: 'turn'; readonly seat: number }
  | { readonly k: 'ask'; readonly seats: readonly number[] }
  | { readonly k: 'offer'; readonly seat: number }
  | { readonly k: 'roll'; readonly seat: number };

export function due(state: CardQuestState): Due {
  const actor = actorOf(state);
  if (state.phase === 'setup' || state.phase === 'over' || !isPerson(state, actor)) return { k: 'none' };
  if (!together(state)) return { k: 'turn', seat: actor };
  if (state.phase === 'flee') return { k: 'roll', seat: actor };
  if (state.phase !== 'fight' || actor === state.active) return { k: 'turn', seat: actor };
  if (state.fight?.offer) return { k: 'offer', seat: actor };
  return { k: 'ask', seats: stillToAnswer(state) };
}

/**
 * The people (not the fighter) who get a move in this fight window before it closes, in order from the actor on,
 * without those who already declined: everybody who has not passed since the last change.
 */
export function stillToAnswer(state: CardQuestState): number[] {
  const fight = state.fight;
  if (state.phase !== 'fight' || !fight) return [];
  const count = seatCount(state);
  const out: number[] = [];
  for (let k = 0; k < count - fight.passes; k++) {
    const seat = (fight.actor + k) % count;
    if (seat !== state.active && isPerson(state, seat) && !hasDeclined(state, seat)) out.push(seat);
  }
  return out;
}

/** The table's answer to the fight question: these people decline (until the fight changes); then play goes on. */
export function decline(state: CardQuestState, seats: readonly number[]): CardQuestState {
  const kept = state.declined?.seq === state.logSeq ? state.declined.seats : [];
  const all = [...new Set([...kept, ...seats])].sort((a, b) => a - b);
  return advance({ ...state, declined: { seats: all, seq: state.logSeq } });
}
