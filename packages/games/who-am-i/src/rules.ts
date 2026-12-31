/**
 * Who am I? (pure). Everybody gets a figure. In the way `secret` each person sees only the own one and is asked by the
 * others; in the way `guess` everybody else sees it and the person asks; in the way `front` it is the same with the phone on
 * the person's forehead, one after the other, and without dealing. The device deals, reminds and uncovers; asking and
 * answering happen at the table, so nothing here knows who is right.
 */
import { createRng, createRngFromState, isArrayOf, isInt, isOneOf, isRecord, isUint32, type Rng } from '@wp/game-core';
import { areNames } from '@wp/party/people';

export const MIN_PEOPLE = 2;
export const MAX_PEOPLE = 12;
export const WAYS = ['secret', 'front', 'guess'] as const;
export type Way = (typeof WAYS)[number];
export const KINDS = ['history', 'tales', 'animals', 'jobs', 'things'] as const;
export type Kind = (typeof KINDS)[number];
export const DEFAULT_KINDS: readonly Kind[] = ['history', 'tales'];
export const PHASES = ['setup', 'deal', 'play', 'reveal'] as const;
export type Phase = (typeof PHASES)[number];
/** So many figures are remembered as dealt; more than any language has. */
export const USED_MAX = 400;

/** A figure as it is dealt. The words go into the save: some figures exist in one language only. */
export interface Held {
  readonly id: string;
  readonly name: string;
  /** Empty when nobody needs one (an umbrella). */
  readonly hint: string;
}
export interface Figure extends Held {
  readonly kind: Kind;
  readonly easy: boolean;
}

export interface Choices {
  readonly way: Way;
  /** At least one, in the order of `KINDS`. */
  readonly kinds: readonly Kind[];
  /** Only figures children know. */
  readonly easy: boolean;
}
export interface WhoState extends Choices {
  readonly v: 1;
  readonly phase: Phase;
  readonly names: readonly string[];
  /** One for each seat; empty during the setup. */
  readonly figures: readonly Held[];
  /** Whose figure is being shown (phase `deal`, and `play` in the way `front`). */
  readonly seat: number;
  /** Ticked at the table as guessed; for the overview only. */
  readonly found: readonly boolean[];
  /** Figures dealt in this and earlier rounds, the latest last. */
  readonly used: readonly string[];
  readonly rng: number;
}

/** Choices read from the device (untrusted). */
export function readChoices(raw: unknown): Choices {
  const r = isRecord(raw) ? raw : {};
  const kinds = Array.isArray(r.kinds) ? KINDS.filter((k) => (r.kinds as unknown[]).includes(k)) : [];
  return { way: isOneOf(r.way, WAYS) ? r.way : 'secret', kinds: kinds.length ? kinds : DEFAULT_KINDS, easy: r.easy === true };
}

/** Ids dealt in earlier rounds, read from the device (untrusted). */
export const readUsed = (raw: unknown): string[] => (Array.isArray(raw) ? [...new Set(raw.filter(isId))].slice(-USED_MAX) : []);

export function setup(seed: number, names: readonly string[], choices: Choices, used: readonly string[]): WhoState {
  return { v: 1, phase: 'setup', way: choices.way, kinds: choices.kinds, easy: choices.easy, names, figures: [], seat: 0, found: [], used, rng: createRng(seed).state() };
}

/** Switches one kind on or off; the last one stays on. */
export function toggleKind(state: WhoState, kind: Kind): WhoState {
  const kinds = KINDS.filter((k) => (k === kind) !== state.kinds.includes(k));
  return kinds.length ? { ...state, kinds } : state;
}

/** The figures the choices allow. */
export const choose = (all: readonly Figure[], { kinds, easy }: Choices): Figure[] => all.filter((f) => kinds.includes(f.kind) && (f.easy || !easy));

/**
 * `n` different figures: new ones as long as there are any, then those dealt longest ago. In random order, so that nobody
 * can tell from the seat who got an old one.
 */
export function draw(pool: readonly Figure[], used: readonly string[], n: number, rng: Rng): Figure[] {
  const age = new Map(used.map((id, i) => [id, i]));
  const fresh = rng.shuffle(pool.filter((f) => !age.has(f.id)));
  const old = pool.filter((f) => age.has(f.id)).sort((a, b) => (age.get(a.id) as number) - (age.get(b.id) as number));
  return rng.shuffle([...fresh, ...old].slice(0, n));
}

const remember = (used: readonly string[], dealt: readonly Held[]): string[] => {
  const ids = dealt.map((f) => f.id);
  return [...used.filter((id) => !ids.includes(id)), ...ids].slice(-USED_MAX);
};
const held = ({ id, name, hint }: Held): Held => ({ id, name, hint });

/** Deals one figure to each seat. Unchanged when there are not enough figures (never with the shipped content). */
export function start(state: WhoState, all: readonly Figure[]): WhoState {
  const rng = createRngFromState(state.rng);
  const figures = draw(choose(all, state), state.used, state.names.length, rng).map(held);
  if (state.phase !== 'setup' || figures.length < state.names.length) return state;
  return { ...state, phase: state.way === 'front' ? 'play' : 'deal', figures, seat: 0, found: figures.map(() => false), used: remember(state.used, figures), rng: rng.state() };
}

/** Is one seat's figure the matter now? */
const bySeat = (state: Pick<WhoState, 'phase' | 'way'>): boolean => state.phase === 'deal' || (state.phase === 'play' && state.way === 'front');

/** Another figure for the seat that is being shown; none that lies on the table already. */
export function swap(state: WhoState, all: readonly Figure[]): WhoState {
  if (!bySeat(state)) return state;
  const rng = createRngFromState(state.rng);
  const free = choose(all, state).filter((f) => !state.figures.some((g) => g.id === f.id));
  const next = draw(free, state.used, 1, rng).map(held);
  if (!next.length) return state;
  return { ...state, figures: state.figures.map((f, i) => (i === state.seat ? (next[0] as Held) : f)), used: remember(state.used, next), rng: rng.state() };
}

/** The figure of this seat has been seen: on to the next one, after the last to the table. */
export function looked(state: WhoState): WhoState {
  if (state.phase !== 'deal') return state;
  return state.seat + 1 < state.names.length ? { ...state, seat: state.seat + 1 } : { ...state, phase: 'play', seat: 0 };
}

export function toggleFound(state: WhoState, seat: number): WhoState {
  return state.phase === 'play' ? { ...state, found: state.found.map((f, i) => (i === seat ? !f : f)) } : state;
}

/** The next seat after this one that is not guessed yet; the same one when it is the last. */
export function onward(state: WhoState): number {
  const n = state.names.length;
  for (let k = 1; k <= n; k++) if (!state.found[(state.seat + k) % n]) return (state.seat + k) % n;
  return state.seat;
}
/** The phone goes to the next forehead; with `guessed` this one is done. */
export function passOn(state: WhoState, guessed: boolean): WhoState {
  if (state.phase !== 'play' || state.way !== 'front') return state;
  const now = guessed ? { ...state, found: state.found.map((f, i) => f || i === state.seat) } : state;
  return { ...now, seat: onward(now) };
}

export const allFound = (state: WhoState): boolean => state.found.length > 0 && state.found.every(Boolean);

export const reveal = (state: WhoState): WhoState => (state.phase === 'play' ? { ...state, phase: 'reveal', seat: 0 } : state);

/** The seats whose figures `seat` may see: only the own one, or in the other ways all but the own one. */
export const visibleTo = (state: Pick<WhoState, 'way' | 'names'>, seat: number): number[] => state.names.map((_, i) => i).filter((i) => (i === seat) === (state.way === 'secret'));

const isId = (v: unknown): v is string => typeof v === 'string' && /^[a-z0-9-]{1,40}$/.test(v);
const isHeld = (v: unknown): v is Held => isRecord(v) && isId(v.id) && typeof v.name === 'string' && v.name.length > 0 && v.name.length <= 80 && typeof v.hint === 'string' && v.hint.length <= 300;
const isKind = (v: unknown): v is Kind => isOneOf(v, KINDS);
const isBoolean = (v: unknown): v is boolean => typeof v === 'boolean';
const distinct = (list: readonly unknown[]) => new Set(list).size === list.length;

export function isValidState(v: unknown): v is WhoState {
  if (!isRecord(v) || v.v !== 1 || !isOneOf(v.phase, PHASES) || !isOneOf(v.way, WAYS) || !isBoolean(v.easy) || !isUint32(v.rng)) return false;
  if (!isArrayOf(v.kinds, isKind) || !v.kinds.length || !distinct(v.kinds)) return false;
  if (!areNames(v.names, MIN_PEOPLE, MAX_PEOPLE)) return false;
  if (!isArrayOf(v.used, isId) || v.used.length > USED_MAX || !distinct(v.used)) return false;
  const seats = v.phase === 'setup' ? 0 : v.names.length;
  if (!isArrayOf(v.figures, isHeld, seats) || !distinct(v.figures.map((f) => f.id)) || !isArrayOf(v.found, isBoolean, seats)) return false;
  return isInt(v.seat, 0, bySeat({ phase: v.phase, way: v.way }) ? seats - 1 : 0);
}
