/**
 * Everybody knows a secret word, one person (or two) only pretends (pure). In the way `word` that person gets no word; in
 * the way `pair` a different one that is close, and nobody is told who has it. Talking happens at the table: the device
 * deals, reminds, collects secret votes if wanted, and uncovers.
 */
import { createRng, createRngFromState, isArrayOf, isInt, isOneOf, isRecord, isUint32, type Rng } from '@wp/game-core';
import { areNames } from '@wp/party/people';

export const MIN_PEOPLE = 3;
export const MAX_PEOPLE = 12;
/** From so many people on, two may pretend. */
export const TWO_FROM = 7;
export const WAYS = ['word', 'pair'] as const;
export type Way = (typeof WAYS)[number];
export const TOPICS = ['food', 'animals', 'home', 'wear', 'places', 'nature', 'jobs', 'play', 'travel', 'things'] as const;
export type Topic = (typeof TOPICS)[number];
export const PHASES = ['setup', 'deal', 'play', 'vote', 'unmask', 'reveal'] as const;
export type Phase = (typeof PHASES)[number];
/** So many dealt words are remembered; more than there are. */
export const USED_MAX = 400;

/** Two words that are close to each other. Each of them is also a word of its own in the way `word`. */
export interface Pair {
  readonly topic: Topic;
  readonly ids: readonly [string, string];
  readonly words: readonly [string, string];
}
export interface Choices {
  readonly way: Way;
  /** Whoever pretends is told the topic (way `word`). */
  readonly topicHint: boolean;
  /** Two pretend, if there are enough people. */
  readonly two: boolean;
}
export interface PretendState extends Choices {
  readonly v: 1;
  readonly phase: Phase;
  readonly names: readonly string[];
  readonly topic: Topic;
  /** What the others know, as it was dealt (it does not change with the language). Empty during the setup. */
  readonly word: string;
  /** What the odd ones have: nothing in the way `word`. */
  readonly other: string;
  /** The seats of those who pretend or have the other word, in order. */
  readonly odd: readonly number[];
  /** Who speaks first: drawn from all, so it tells nothing. */
  readonly first: number;
  /** Whose turn it is with the device (phases `deal` and `vote`). */
  readonly seat: number;
  /** The seat each person suspects, as far as they have voted on the device. Empty after a vote by hand. */
  readonly votes: readonly number[];
  /** Words dealt in this and earlier rounds, the latest last. */
  readonly used: readonly string[];
  readonly rng: number;
}

/** Choices read from the device (untrusted). */
export function readChoices(raw: unknown): Choices {
  const r = isRecord(raw) ? raw : {};
  return { way: isOneOf(r.way, WAYS) ? r.way : 'word', topicHint: r.topicHint !== false, two: r.two === true };
}
/** Words dealt in earlier rounds, read from the device (untrusted). */
export const readUsed = (raw: unknown): string[] => (Array.isArray(raw) ? [...new Set(raw.filter(isId))].slice(-USED_MAX) : []);

export function setup(seed: number, names: readonly string[], { way, topicHint, two }: Choices, used: readonly string[]): PretendState {
  return { v: 1, phase: 'setup', way, topicHint, two, names, topic: 'food', word: '', other: '', odd: [], first: 0, seat: 0, votes: [], used, rng: createRng(seed).state() };
}

/** How many pretend at this table. */
export const oddCount = ({ two, names }: Pick<PretendState, 'two' | 'names'>): number => (two && names.length >= TWO_FROM ? 2 : 1);

/** One of the items: a new one as long as there is any, else the one dealt longest ago. `ids` are those it uses up. */
export function drawOne<T>(items: readonly T[], ids: (item: T) => readonly string[], used: readonly string[], rng: Rng): T {
  const age = (item: T) => Math.max(...ids(item).map((id) => used.indexOf(id)));
  const oldest = Math.min(...items.map(age));
  return rng.pick(items.filter((item) => age(item) === oldest));
}

/** Deals: a word, who pretends and who begins. */
export function start(state: PretendState, pairs: readonly Pair[]): PretendState {
  if (state.phase !== 'setup') return state;
  const rng = createRngFromState(state.rng);
  const seats = state.names.map((_, i) => i);
  let ids: readonly string[];
  let topic: Topic;
  let word: string;
  let other = '';
  if (state.way === 'pair') {
    const pair = drawOne(pairs, (p) => p.ids, state.used, rng);
    const side = rng.int(0, 1);
    ({ ids, topic } = pair);
    word = pair.words[side] as string;
    other = pair.words[1 - side] as string;
  } else {
    const all = pairs.flatMap((p) => p.ids.map((id, i) => ({ id, topic: p.topic, word: p.words[i] as string })));
    const one = drawOne(all, (w) => [w.id], state.used, rng);
    ids = [one.id];
    ({ topic, word } = one);
  }
  const odd = rng.shuffle(seats).slice(0, oddCount(state)).sort((a, b) => a - b);
  const first = rng.pick(seats);
  const used = [...state.used.filter((id) => !ids.includes(id)), ...ids].slice(-USED_MAX);
  return { ...state, phase: 'deal', topic, word, other, odd, first, seat: 0, votes: [], used, rng: rng.state() };
}

/** What a seat is shown: the same three lines for everybody, so that nobody is told apart by the look of the screen. */
export type Secret = { readonly knows: true; readonly word: string; readonly topic: Topic | null } | { readonly knows: false; readonly topic: Topic | null };
export function secretOf(state: PretendState, seat: number): Secret {
  const odd = state.odd.includes(seat);
  // Nobody is told that the own word is the odd one.
  if (state.way === 'pair') return { knows: true, word: odd ? state.other : state.word, topic: null };
  return odd ? { knows: false, topic: state.topicHint ? state.topic : null } : { knows: true, word: state.word, topic: state.topic };
}

/** This seat has looked: on to the next one, after the last to the table. */
export function looked(state: PretendState): PretendState {
  if (state.phase !== 'deal') return state;
  return state.seat + 1 < state.names.length ? { ...state, seat: state.seat + 1 } : { ...state, phase: 'play', seat: 0 };
}

export const startVote = (state: PretendState): PretendState => (state.phase === 'play' ? { ...state, phase: 'vote', seat: 0, votes: [] } : state);

/** After a vote: who pretended is named first, so that there is a guess at the word. With two words there is nothing to guess. */
const after = (state: PretendState): Phase => (state.way === 'word' ? 'unmask' : 'reveal');

/** This seat suspects `suspect`; nobody can suspect themselves. */
export function vote(state: PretendState, suspect: number): PretendState {
  if (state.phase !== 'vote' || suspect === state.seat || !isInt(suspect, 0, state.names.length - 1)) return state;
  const votes = [...state.votes, suspect];
  return votes.length < state.names.length ? { ...state, votes, seat: state.seat + 1 } : { ...state, votes, phase: after(state), seat: 0 };
}

/** The table has pointed at somebody: uncover. */
export const uncover = (state: PretendState): PretendState => (state.phase === 'play' ? { ...state, phase: after(state) } : state);
export const uncoverWord = (state: PretendState): PretendState => (state.phase === 'unmask' ? { ...state, phase: 'reveal' } : state);

/** Votes against each seat; `null` after a vote by hand. */
export const tally = ({ votes, names }: Pick<PretendState, 'votes' | 'names'>): number[] | null => (votes.length ? names.map((_, i) => votes.filter((v) => v === i).length) : null);

const isId = (v: unknown): v is string => typeof v === 'string' && /^[a-z]{1,20}-\d{1,3}[ab]$/.test(v);
const isBoolean = (v: unknown): v is boolean => typeof v === 'boolean';
const isWord = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 60;
const rising = (list: readonly number[]) => list.every((n, i) => i === 0 || n > (list[i - 1] as number));

export function isValidState(v: unknown): v is PretendState {
  if (!isRecord(v) || v.v !== 1 || !isOneOf(v.phase, PHASES) || !isOneOf(v.way, WAYS) || !isOneOf(v.topic, TOPICS)) return false;
  if (!isBoolean(v.topicHint) || !isBoolean(v.two) || !isUint32(v.rng) || !areNames(v.names, MIN_PEOPLE, MAX_PEOPLE)) return false;
  if (!isArrayOf(v.used, isId) || v.used.length > USED_MAX || new Set(v.used).size !== v.used.length) return false;
  const n = v.names.length;
  const isSeat = (s: unknown): s is number => isInt(s, 0, n - 1);
  if (!isArrayOf(v.votes, isSeat) || v.votes.some((s, i) => s === i) || !isSeat(v.seat) || !isSeat(v.first) || !isArrayOf(v.odd, isSeat)) return false;
  if (v.phase === 'setup') return v.word === '' && v.other === '' && !v.odd.length && !v.votes.length && v.seat === 0;
  if (!isWord(v.word) || (v.way === 'pair' ? !isWord(v.other) || v.other === v.word : v.other !== '')) return false;
  if (v.odd.length !== oddCount({ two: v.two, names: v.names }) || !rising(v.odd)) return false;
  if (v.phase === 'vote') return v.votes.length === v.seat;
  if (v.phase === 'unmask' && v.way === 'pair') return false;
  if (v.phase === 'deal') return !v.votes.length;
  return v.seat === 0 && (v.votes.length === 0 || (v.votes.length === n && v.phase !== 'play'));
}
