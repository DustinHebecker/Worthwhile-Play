/**
 * The rules (pure): a line between two opposites, a hidden place on it that one person knows, a flag that all the others
 * place together. Places are shares of the line in per cent from the end where reading begins, so they mean the same in
 * every language and direction. Every step returns the same state when it does not belong to the phase.
 */
import { createRng, createRngFromState, isInt, isOneOf, isRecord, isUint32, normalizeSeed } from '@wp/game-core';
import { areNames } from '@wp/party';
import { ALL_SCALES, CHOICES, scalesOf, type Choice, type ScaleId } from './scales';

export const MIN_PEOPLE = 2;
export const MAX_PEOPLE = 12;
/** How often everybody is the one who knows. */
export const TIMES = [1, 2, 3] as const;
export type Times = (typeof TIMES)[number];
/** The hidden place is never at the very ends, where one word would do ("ice"). */
export const MARK_MIN = 5;
export const MARK_MAX = 95;
const MIDDLE = 50;
const VERY_CLOSE = 7;
const NEARBY = 18;

export const PHASES = ['setup', 'guide', 'guess', 'shown', 'end'] as const;
export type Phase = (typeof PHASES)[number];
export const CLOSENESS = ['very', 'near', 'far'] as const;
export type Closeness = (typeof CLOSENESS)[number];

export interface SameWaveState {
  readonly seed: number;
  readonly rng: number;
  readonly phase: Phase;
  /** In the order round the table. */
  readonly names: readonly string[];
  readonly times: Times;
  readonly kinds: Choice;
  /** Turns before this one. */
  readonly turn: number;
  readonly scale: ScaleId | null;
  /** The hidden place, and the flag. */
  readonly mark: number | null;
  readonly place: number;
  /** Has this person taken another scale already? */
  readonly swapped: boolean;
  /** One for every uncovered turn. */
  readonly results: readonly Closeness[];
  /** Scales that were dealt on this device, the longest ago first, each once. */
  readonly recent: readonly ScaleId[];
}

export const seatOf = (s: SameWaveState): number => s.turn % s.names.length;
export const totalTurns = (s: SameWaveState): number => s.names.length * s.times;
/** Who gets the device after this turn; nobody after the last. */
export const nextSeat = (s: SameWaveState): number | null => (s.turn + 1 < totalTurns(s) ? (s.turn + 1) % s.names.length : null);
export const closeTurns = (s: SameWaveState): number => s.results.filter((r) => r !== 'far').length;

export function closeness(place: number, mark: number): Closeness {
  const d = Math.abs(place - mark);
  return d <= VERY_CLOSE ? 'very' : d <= NEARBY ? 'near' : 'far';
}

/** Before the start. `known` is what the device remembers of the last time (untrusted). */
export function setup(seed: number, known: { readonly recent?: unknown; readonly times?: unknown; readonly kinds?: unknown } = {}): SameWaveState {
  const start = normalizeSeed(seed);
  const recent = new Set((Array.isArray(known.recent) ? known.recent : []).filter((id): id is ScaleId => isOneOf(id, ALL_SCALES)));
  return {
    seed: start,
    rng: createRng(start).state(),
    phase: 'setup',
    names: ['1', '2'],
    times: isOneOf(known.times, TIMES) ? known.times : 1,
    kinds: isOneOf(known.kinds, CHOICES) ? known.kinds : 'all',
    turn: 0,
    scale: null,
    mark: null,
    place: MIDDLE,
    swapped: false,
    results: [],
    recent: [...recent]
  };
}

/** A new scale and a new hidden place: one that has not been there, else one of the half that was there longest ago. */
function deal(s: SameWaveState): SameWaveState {
  const rng = createRngFromState(s.rng);
  const pool = scalesOf(s.kinds);
  const fresh = pool.filter((id) => !s.recent.includes(id));
  const old = s.recent.filter((id) => pool.includes(id));
  const scale = rng.pick(fresh.length > 0 ? fresh : old.slice(0, Math.floor(old.length / 2)));
  const mark = rng.int(MARK_MIN, MARK_MAX);
  return { ...s, phase: 'guide', scale, mark, place: MIDDLE, recent: [...s.recent.filter((id) => id !== scale), scale], rng: rng.state() };
}

export const start = (s: SameWaveState): SameWaveState => (s.phase === 'setup' ? deal(s) : s);
/** Another scale, once in a turn; no reason asked. */
export const swap = (s: SameWaveState): SameWaveState => (s.phase === 'guide' && !s.swapped ? { ...deal(s), swapped: true } : s);
/** "I have something." */
export const ready = (s: SameWaveState): SameWaveState => (s.phase === 'guide' ? { ...s, phase: 'guess' } : s);
export function move(s: SameWaveState, place: number): SameWaveState {
  if (s.phase !== 'guess' || !Number.isFinite(place)) return s;
  const to = Math.min(100, Math.max(0, Math.round(place)));
  return to === s.place ? s : { ...s, place: to };
}
export const uncover = (s: SameWaveState): SameWaveState => (s.phase === 'guess' && s.mark !== null ? { ...s, phase: 'shown', results: [...s.results, closeness(s.place, s.mark)] } : s);
export function next(s: SameWaveState): SameWaveState {
  if (s.phase !== 'shown') return s;
  return nextSeat(s) === null ? { ...s, phase: 'end' } : deal({ ...s, turn: s.turn + 1, swapped: false });
}
/** Another round with the same people and choices. */
export function again(s: SameWaveState, seed: number): SameWaveState {
  if (s.phase !== 'end') return s;
  return start({ ...setup(seed, s), names: s.names });
}

const isPlace = (v: unknown): v is number => isInt(v, 0, 100);
export function isValidState(v: unknown): v is SameWaveState {
  if (!isRecord(v) || !isUint32(v.seed) || !isUint32(v.rng) || !isOneOf(v.phase, PHASES)) return false;
  if (!areNames(v.names, MIN_PEOPLE, MAX_PEOPLE) || !isOneOf(v.times, TIMES) || !isOneOf(v.kinds, CHOICES)) return false;
  if (!isPlace(v.place) || typeof v.swapped !== 'boolean') return false;
  const { recent, results, scale } = v;
  if (!Array.isArray(recent) || new Set(recent).size !== recent.length || !recent.every((id) => isOneOf(id, ALL_SCALES))) return false;
  if (!Array.isArray(results) || !results.every((r) => isOneOf(r, CLOSENESS))) return false;
  if (v.phase === 'setup') return v.turn === 0 && scale === null && v.mark === null && results.length === 0;
  if (!isInt(v.turn, 0, v.names.length * v.times - 1) || !isInt(v.mark, MARK_MIN, MARK_MAX)) return false;
  if (!isOneOf(scale, scalesOf(v.kinds)) || recent.at(-1) !== scale) return false;
  if (v.phase === 'guide' || v.phase === 'guess') return results.length === v.turn;
  return results.length === v.turn + 1 && results.at(-1) === closeness(v.place, v.mark) && (v.phase === 'shown' || results.length === v.names.length * v.times);
}
