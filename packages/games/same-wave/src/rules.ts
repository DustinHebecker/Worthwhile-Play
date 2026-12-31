/**
 * Two opposites and a hidden mark somewhere between them (pure). One person sees the mark and names one thing that belongs
 * there; the others agree on a place; then it is uncovered. All play together: there are words for how close it was, but
 * no points.
 */
import { createRng, createRngFromState, isArrayOf, isInt, isOneOf, isRecord, isUint32, type Rng } from '@wp/game-core';
import { areNames } from '@wp/party/people';

export const MIN_PEOPLE = 2;
export const MAX_PEOPLE = 12;
/** Places between the two opposites, 0 to `PLACES - 1`; odd, so that there is a middle. */
export const PLACES = 21;
export const MIDDLE = (PLACES - 1) / 2;
export const PHASES = ['setup', 'look', 'place', 'shown', 'end'] as const;
export type Phase = (typeof PHASES)[number];
/** So many scales are remembered as dealt; more than any language has. */
export const USED_MAX = 200;

/** Two opposites as they are dealt. The words go into the save, so a turn stays the same in another language. */
export interface Ends {
  readonly id: string;
  readonly low: string;
  readonly high: string;
}
export interface Scale extends Ends {
  readonly easy: boolean;
}
export interface Turn {
  readonly ends: Ends;
  readonly mark: number;
  /** Where the others put it. */
  readonly guess: number;
}
export interface Choices {
  /** Everybody names something twice. */
  readonly twice: boolean;
  /** Only simple opposites. */
  readonly easy: boolean;
}
export interface BetweenState extends Choices {
  readonly v: 1;
  readonly phase: Phase;
  readonly names: readonly string[];
  /** The turns so far; the last one is being played. */
  readonly turns: readonly Turn[];
  /** Scales dealt in this and earlier games, the latest last. */
  readonly used: readonly string[];
  readonly rng: number;
}

/** Choices read from the device (untrusted). */
export function readChoices(raw: unknown): Choices {
  const r = isRecord(raw) ? raw : {};
  return { twice: r.twice === true, easy: r.easy === true };
}
/** Scales dealt in earlier games, read from the device (untrusted). */
export const readUsed = (raw: unknown): string[] => (Array.isArray(raw) ? [...new Set(raw.filter(isId))].slice(-USED_MAX) : []);

export const setup = (seed: number, names: readonly string[], { twice, easy }: Choices, used: readonly string[]): BetweenState => ({ v: 1, phase: 'setup', twice, easy, names, turns: [], used, rng: createRng(seed).state() });

export const turnsInAll = ({ names, twice }: Pick<BetweenState, 'names' | 'twice'>): number => names.length * (twice ? 2 : 1);
/** The turn being played. Only after the start. */
export const current = (state: Pick<BetweenState, 'turns'>): Turn => state.turns[state.turns.length - 1] as Turn;
/** Whose turn is the `n`-th (from 0)? */
export const giverOf = (state: Pick<BetweenState, 'names'>, n: number): number => n % state.names.length;

/** A new scale as long as there is one, else the one dealt longest ago; never the same twice in one game while others are left. */
export function drawScale(all: readonly Scale[], easy: boolean, used: readonly string[], rng: Rng): Scale {
  const pool = all.filter((s) => s.easy || !easy);
  const oldest = Math.min(...pool.map((s) => used.indexOf(s.id)));
  return rng.pick(pool.filter((s) => used.indexOf(s.id) === oldest));
}

/** `state` with a freshly dealt turn after `before`. */
function deal(state: BetweenState, before: readonly Turn[], all: readonly Scale[]): BetweenState {
  const rng = createRngFromState(state.rng);
  const { id, low, high } = drawScale(all, state.easy, state.used, rng);
  const turn: Turn = { ends: { id, low, high }, mark: rng.int(0, PLACES - 1), guess: MIDDLE };
  return { ...state, phase: 'look', turns: [...before, turn], used: [...state.used.filter((u) => u !== id), id].slice(-USED_MAX), rng: rng.state() };
}
export const start = (state: BetweenState, all: readonly Scale[]): BetweenState => (state.phase === 'setup' ? deal(state, [], all) : state);
/** Other opposites and another mark for the person who is looking. */
export const swap = (state: BetweenState, all: readonly Scale[]): BetweenState => (state.phase === 'look' ? deal(state, state.turns.slice(0, -1), all) : state);
/** The mark has been seen and something has been named. */
export const looked = (state: BetweenState): BetweenState => (state.phase === 'look' ? { ...state, phase: 'place' } : state);

export function place(state: BetweenState, guess: number): BetweenState {
  if (state.phase !== 'place' || !isPlace(guess) || guess === current(state).guess) return state;
  return { ...state, turns: [...state.turns.slice(0, -1), { ...current(state), guess }] };
}
export const uncover = (state: BetweenState): BetweenState => (state.phase === 'place' ? { ...state, phase: 'shown' } : state);
export const isLast = (state: BetweenState): boolean => state.turns.length >= turnsInAll(state);
/** On to the next person, after the last turn to the end. */
export function next(state: BetweenState, all: readonly Scale[]): BetweenState {
  if (state.phase !== 'shown') return state;
  return isLast(state) ? { ...state, phase: 'end' } : deal(state, state.turns, all);
}

/** How close: 0 exactly, 1 very close, 2 not far off, 3 a way apart. */
export function closeness({ mark, guess }: Pick<Turn, 'mark' | 'guess'>): 0 | 1 | 2 | 3 {
  const d = Math.abs(mark - guess);
  return d === 0 ? 0 : d <= 2 ? 1 : d <= 5 ? 2 : 3;
}

const isId = (v: unknown): v is string => typeof v === 'string' && /^s\d{1,3}$/.test(v);
const isPlace = (v: unknown): v is number => isInt(v, 0, PLACES - 1);
const isBoolean = (v: unknown): v is boolean => typeof v === 'boolean';
const isEnd = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 80;
const isTurn = (v: unknown): v is Turn => isRecord(v) && isRecord(v.ends) && isId(v.ends.id) && isEnd(v.ends.low) && isEnd(v.ends.high) && isPlace(v.mark) && isPlace(v.guess);

export function isValidState(v: unknown): v is BetweenState {
  if (!isRecord(v) || v.v !== 1 || !isOneOf(v.phase, PHASES) || !isBoolean(v.twice) || !isBoolean(v.easy) || !isUint32(v.rng)) return false;
  if (!areNames(v.names, MIN_PEOPLE, MAX_PEOPLE) || !isArrayOf(v.turns, isTurn)) return false;
  if (!isArrayOf(v.used, isId) || v.used.length > USED_MAX || new Set(v.used).size !== v.used.length) return false;
  const all = turnsInAll({ names: v.names, twice: v.twice });
  if (v.phase === 'setup') return v.turns.length === 0;
  if (v.phase === 'end') return v.turns.length === all;
  return v.turns.length > 0 && v.turns.length <= all;
}
