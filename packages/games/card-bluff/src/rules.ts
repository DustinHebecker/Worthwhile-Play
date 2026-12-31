/** The laws of the bluffing game known as Schummeln, Lügen, Cheat, I Doubt It … (pure). */
import { deck32, deck52, isCardList, isRank, RANKS, rankOf, SHORT_RANKS, shuffleWithState, type Card, type Rank } from '@wp/cards';
import { isInt, isOneOf, isRecord, isUint32, normalizeSeed } from '@wp/game-core';
import { areNames } from '@wp/party/people';

export const MIN_SEATS = 3;
export const MAX_SEATS = 6;
/** Nobody can lay more: there are four of every rank. */
export const MOST = 4;

/** What has to be claimed: the next higher rank every time, or the same rank until somebody doubts. */
export const CLAIMS = ['up', 'same'] as const;
export const DECKS = [32, 52] as const;
/** After how many doubts a round ends at the latest; then the fewest cards win. */
export const DOUBTS = [6, 12, 30] as const;

export interface Options {
  claims: (typeof CLAIMS)[number];
  deck: (typeof DECKS)[number];
  doubts: (typeof DOUBTS)[number];
}
export const DEFAULTS: Options = { claims: 'same', deck: 32, doubts: 12 };
export function cleanOptions(raw: unknown, defaults: Options = DEFAULTS): Options {
  const o = isRecord(raw) ? raw : {};
  return {
    claims: isOneOf(o.claims, CLAIMS) ? o.claims : defaults.claims,
    deck: isOneOf(o.deck, DECKS) ? o.deck : defaults.deck,
    doubts: isOneOf(o.doubts, DOUBTS) ? o.doubts : defaults.doubts
  };
}

/** What was said of the cards on top of the pile. */
export interface Claim {
  seat: number;
  rank: Rank;
  n: number;
}
/** A doubt that was settled in front of everybody. */
export interface Shown extends Claim {
  doubter: number;
  cards: Card[];
  honest: boolean;
  /** How many cards the loser had to take. */
  taken: number;
}
export type Phase = 'setup' | 'play' | 'over' | 'ended';
export interface BluffState {
  phase: Phase;
  seed: number;
  rng: number;
  options: Options;
  names: string[];
  starter: number;
  round: number;
  hands: Card[][];
  /** Face down, top card last. */
  pile: Card[];
  turn: number;
  /** The rank to be claimed now; null: whoever begins may choose. */
  rank: Rank | null;
  /** What was said of the pile, from the bottom to the top. Only the last claim can be doubted. */
  said: Claim[];
  /** The last doubt, until the next cards are laid. */
  shown: Shown | null;
  doubts: number;
  winners: number[];
}
export type Action = { kind: 'lay'; cards: readonly Card[]; rank?: Rank } | { kind: 'doubt'; seat: number } | { kind: 'believe' };

const nothing = (): Pick<BluffState, 'hands' | 'pile' | 'turn' | 'rank' | 'said' | 'shown' | 'doubts' | 'winners'> => ({ hands: [], pile: [], turn: 0, rank: null, said: [], shown: null, doubts: 0, winners: [] });

/** The ranks in the order in which they are claimed. With 52 cards the ace comes first. */
export const ranksOf = (o: Options): readonly Rank[] => (o.deck === 32 ? SHORT_RANKS : ['A', ...RANKS.slice(0, -1)]);
const packOf = (o: Options): Card[] => (o.deck === 32 ? deck32() : deck52());

export function setUp(seed: number, names: string[], options: Options): BluffState {
  const s = normalizeSeed(seed);
  return { phase: 'setup', seed: s, rng: s, options, names, starter: 0, round: 0, ...nothing() };
}

/** Deals all cards; where they do not come out even, the first seats have one more. */
export function dealRound(s: BluffState): BluffState {
  const n = s.names.length;
  const { cards, rngState } = shuffleWithState(packOf(s.options), s.rng);
  const starter = s.round === 0 ? s.starter : (s.starter + 1) % n;
  const hands = s.names.map((_, seat) => cards.filter((_, i) => (starter + i) % n === seat));
  return { ...s, ...nothing(), phase: 'play', rng: rngState, round: s.round + 1, starter, turn: starter, hands, rank: s.options.claims === 'up' ? (ranksOf(s.options)[0] as Rank) : null };
}

/** The claim that can still be doubted: until the next cards are laid. */
export const claimOf = (s: BluffState): Claim | null => (s.phase === 'play' ? (s.said[s.said.length - 1] ?? null) : null);

/** Somebody has laid the last cards: now all the others say whether they believe it. */
export const isLastWord = (s: BluffState): boolean => {
  const claim = claimOf(s);
  return claim !== null && s.hands[claim.seat]?.length === 0;
};

export function isLegal(s: BluffState, a: Action): boolean {
  if (s.phase !== 'play') return false;
  if (a.kind === 'believe') return isLastWord(s);
  if (a.kind === 'doubt') {
    const claim = claimOf(s);
    return claim !== null && isInt(a.seat, 0, s.names.length - 1) && a.seat !== claim.seat;
  }
  const hand = s.hands[s.turn] as Card[];
  const rank = s.rank ?? a.rank;
  return !isLastWord(s) && isCardList(a.cards, { minLength: 1, maxLength: MOST }) && a.cards.every((c) => hand.includes(c)) && rank !== undefined && ranksOf(s.options).includes(rank);
}

const over = (s: BluffState, winners: number[]): BluffState => ({ ...s, phase: 'over', winners });

/** The state after an action. An illegal one changes nothing. */
export function act(s: BluffState, a: Action): BluffState {
  if (!isLegal(s, a)) return s;
  const n = s.names.length;
  if (a.kind === 'lay') {
    const rank = s.rank ?? (a.rank as Rank);
    const ranks = ranksOf(s.options);
    return {
      ...s,
      hands: s.hands.map((h, seat) => (seat === s.turn ? h.filter((c) => !a.cards.includes(c)) : h)),
      pile: [...s.pile, ...a.cards],
      said: [...s.said, { seat: s.turn, rank, n: a.cards.length }],
      shown: null,
      turn: (s.turn + 1) % n,
      rank: s.options.claims === 'up' ? (ranks[(ranks.indexOf(rank) + 1) % ranks.length] as Rank) : rank
    };
  }
  const claim = claimOf(s) as Claim;
  if (a.kind === 'believe') return over(s, [claim.seat]);
  const cards = s.pile.slice(-claim.n);
  const honest = cards.every((c) => rankOf(c) === claim.rank);
  const loser = honest ? a.seat : claim.seat;
  const next: BluffState = {
    ...s,
    hands: s.hands.map((h, seat) => (seat === loser ? [...h, ...s.pile] : h)),
    pile: [],
    said: [],
    shown: { ...claim, doubter: a.seat, cards, honest, taken: s.pile.length },
    doubts: s.doubts + 1
  };
  if (honest && isLastWord(s)) return over(next, [claim.seat]);
  if (next.doubts >= s.options.doubts) {
    const fewest = Math.min(...next.hands.map((h) => h.length));
    return over(next, next.hands.flatMap((h, seat) => (h.length === fewest ? [seat] : [])));
  }
  // Going up, the order round the table goes on; otherwise whoever was right begins anew with any rank.
  return s.options.claims === 'up' ? next : { ...next, turn: honest ? claim.seat : a.seat, rank: null };
}

export const stop = (s: BluffState): BluffState => (s.phase === 'over' ? { ...s, phase: 'ended' } : s);

const isClaim = (v: unknown, seats: number): v is Claim => isRecord(v) && isInt(v.seat, 0, seats - 1) && isRank(v.rank) && isInt(v.n, 1, MOST);
const isShown = (v: unknown, seats: number): v is Shown =>
  isRecord(v) && isClaim(v, seats) && isInt(v.doubter, 0, seats - 1) && v.doubter !== v.seat && isCardList(v.cards, { minLength: v.n, maxLength: v.n }) && v.honest === v.cards.every((c) => rankOf(c) === v.rank) && isInt(v.taken, v.n, 52);

function valid(v: unknown): boolean {
  if (!isRecord(v) || !isOneOf(v.phase, ['setup', 'play', 'over', 'ended'] as const) || !isUint32(v.seed) || !isUint32(v.rng)) return false;
  const o = v.options;
  if (!isRecord(o) || !isOneOf(o.claims, CLAIMS) || !isOneOf(o.deck, DECKS) || !isOneOf(o.doubts, DOUBTS)) return false;
  if (!areNames(v.names, MIN_SEATS, MAX_SEATS)) return false;
  const n = v.names.length;
  const s = v as unknown as BluffState;
  if (!isInt(s.starter, 0, n - 1) || !isInt(s.turn, 0, n - 1) || !isInt(s.round, 0) || !isInt(s.doubts, 0, s.options.doubts)) return false;
  if (!(s.rank === null || ranksOf(s.options).includes(s.rank)) || !(s.shown === null || isShown(s.shown, n))) return false;
  if (!Array.isArray(s.hands) || !s.hands.every((h) => isCardList(h)) || !isCardList(s.pile)) return false;
  if (!Array.isArray(s.said) || !s.said.every((c) => isClaim(c, n)) || s.said.reduce((sum, c) => sum + c.n, 0) !== s.pile.length) return false;
  if (!Array.isArray(s.winners) || !s.winners.every((w) => isInt(w, 0, n - 1)) || new Set(s.winners).size !== s.winners.length) return false;
  if (s.phase === 'setup') return s.hands.length + s.pile.length + s.winners.length === 0 && s.shown === null;
  if (s.hands.length !== n || !isCardList([...s.pile, ...s.hands.flat()], { deck: packOf(s.options), minLength: s.options.deck })) return false;
  if (s.phase !== 'play') return s.winners.length > 0;
  if (s.winners.length > 0 || (s.rank === null && (s.said.length > 0 || s.options.claims === 'up'))) return false;
  // Only whoever has just laid the last cards may have none.
  return s.hands.every((h, seat) => h.length > 0 || seat === claimOf(s)?.seat);
}
/** Is this a state of ours? Never throws. */
export function isValidState(v: unknown): v is BluffState {
  try {
    return valid(v);
  } catch {
    return false;
  }
}
