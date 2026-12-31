/**
 * The laws of the shedding game known as Mau-Mau, Crazy Eights, Pesten, Makao … (pure). Nobody is favoured and nothing is
 * hidden from the state; what one seat may know is `ai.ts`'s `seenBy`.
 */
import { deal, deck32, deck52, isCard, isCardList, isSuit, rankOf, shuffleWithState, suitOf, type Card, type Rank, type Suit } from '@wp/cards';
import { isInt, isOneOf, isRecord, isUint32, normalizeSeed } from '@wp/game-core';
import { areNames, NAME_LENGTH } from '@wp/party/people';

export const MIN_SEATS = 2;
export const MAX_SEATS = 6;

/** Which rank does what. The game has the same laws everywhere; people only disagree about the cards. */
export const SIGNS = {
  mau: { draw: '7', skip: '8', wish: 'J' },
  ace: { draw: '7', skip: 'A', wish: 'J' },
  pesten: { draw: '2', skip: '8', wish: 'J' },
  eights: { draw: '2', skip: 'Q', wish: '8' },
  huit: { draw: '2', skip: 'J', wish: '8' },
  makao: { draw: '2', skip: '4', wish: 'A' },
  one: { draw: '2', skip: 'J', wish: '7' }
} as const satisfies Record<string, { draw: Rank; skip: Rank; wish: Rank }>;
export type Signs = keyof typeof SIGNS;
export const SIGN_IDS = Object.keys(SIGNS) as Signs[];
/** The card that makes others draw: does nothing, makes the next one take two, or that may be passed on with another. */
export const DRAWS = ['off', 'on', 'pass'] as const;
export const STARTS = [5, 6, 7] as const;
export const DECKS = [32, 52] as const;
export const LEVELS = ['easy', 'normal'] as const;
export type Level = (typeof LEVELS)[number];

export interface Options {
  signs: Signs;
  draw: (typeof DRAWS)[number];
  skip: boolean;
  start: (typeof STARTS)[number];
  deck: (typeof DECKS)[number];
  /** Must "Mau" be said on the device with one card left? Otherwise the table hears it by itself. */
  mau: boolean;
  level: Level;
}
export const DEFAULTS: Options = { signs: 'mau', draw: 'pass', skip: true, start: 5, deck: 32, mau: false, level: 'normal' };

/** Cards that must be left to draw from after dealing. */
export const SPARE = 5;
/** After the pile has been turned over so often, a round ends when the pack is used up again. */
export const TURNS_OVER = 12;

const shortDeck = (signs: Signs) => SIGNS[signs].draw === '7';
/** Can this many people play with this pack? The small one begins with the sevens and is soon dealt out. */
export const deckFits = (deck: number, signs: Signs, seats: number, start: number): boolean => (deck === 52 || shortDeck(signs)) && deck - seats * start - 1 >= SPARE;

/** Options from anywhere (preferences, a draft): unknown values become the default, a pack that cannot be becomes the big one. */
export function cleanOptions(raw: unknown, seats: number, defaults: Options = DEFAULTS): Options {
  const o = isRecord(raw) ? raw : {};
  const pick = <K extends keyof Options>(key: K, list: readonly Options[K][]): Options[K] => (list.includes(o[key] as Options[K]) ? (o[key] as Options[K]) : defaults[key]);
  const both = [true, false] as const;
  const options = { signs: pick('signs', SIGN_IDS), draw: pick('draw', DRAWS), skip: pick('skip', both), start: pick('start', STARTS), deck: pick('deck', DECKS), mau: pick('mau', both), level: pick('level', LEVELS) };
  return { ...options, deck: deckFits(options.deck, options.signs, seats, options.start) ? options.deck : 52 };
}

export interface Seat {
  name: string;
  computer: boolean;
}
/** What everybody at the table saw. */
export type Entry =
  | { kind: 'play'; seat: number; card: Card; wish: Suit | null; last: boolean }
  | { kind: 'draw' | 'forgot'; seat: number; n: number }
  | { kind: 'skip' | 'pass'; seat: number };
export type Phase = 'setup' | 'play' | 'over' | 'ended';

export interface MauState {
  phase: Phase;
  seed: number;
  rng: number;
  options: Options;
  seats: Seat[];
  /** Seat that begins this round. */
  starter: number;
  round: number;
  /** Next card first. */
  stock: Card[];
  /** Top card last. */
  pile: Card[];
  hands: Card[][];
  turn: number;
  wish: Suit | null;
  /** Cards the player whose turn it is has to take. */
  due: number;
  /** Has this player drawn in this turn: one of their own will, or what was due? */
  drew: 'no' | 'one' | 'due';
  /** The cards drawn in this turn. */
  fresh: Card[];
  /** Turns in a row in which nothing could be played or drawn. */
  idle: number;
  /** How often the pile was turned over to become the pack again. */
  turnedOver: number;
  log: Entry[];
  /** Length of `log` when each seat last ended a turn. */
  seen: number[];
  /** Whoever has no cards left, or, when the pack is used up, the fewest. */
  winners: number[];
}
export type Action = { kind: 'play'; card: Card; wish?: Suit; mau?: boolean } | { kind: 'draw' } | { kind: 'keep' };

const NOTHING = { stock: [], pile: [], hands: [], turn: 0, wish: null, due: 0, drew: 'no', fresh: [], idle: 0, turnedOver: 0, log: [], seen: [], winners: [] } as const;
const nothing = () => structuredClone(NOTHING) as unknown as Pick<MauState, keyof typeof NOTHING>;

export function setUp(seed: number, seats: Seat[], options: Options): MauState {
  const s = normalizeSeed(seed);
  return { phase: 'setup', seed: s, rng: s, options, seats, starter: 0, round: 0, ...nothing() };
}

const isSign = (o: Options, card: Card) => rankOf(card) === SIGNS[o.signs].wish || (o.skip && rankOf(card) === SIGNS[o.signs].skip) || (o.draw !== 'off' && rankOf(card) === SIGNS[o.signs].draw);

/** Deals the next round. The first card on the pile is an ordinary one if there is any, so that it asks nothing of anybody. */
export function dealRound(s: MauState): MauState {
  const { cards, rngState } = shuffleWithState(s.options.deck === 32 ? deck32() : deck52(), s.rng);
  const { hands, rest } = deal(cards, s.seats.map(() => s.options.start));
  const first = Math.max(0, rest.findIndex((c) => !isSign(s.options, c)));
  const starter = s.round === 0 ? s.starter : (s.starter + 1) % s.seats.length;
  return { ...s, ...nothing(), phase: 'play', rng: rngState, round: s.round + 1, starter, turn: starter, hands, pile: [rest[first] as Card], stock: rest.filter((_, i) => i !== first), seen: s.seats.map(() => 0) };
}

export const topCard = (s: Pick<MauState, 'pile'>): Card => s.pile[s.pile.length - 1] as Card;

export type Table = Pick<MauState, 'options' | 'pile' | 'wish' | 'due'>;
/** May this card be laid on the pile now? */
export function fits(s: Table, card: Card): boolean {
  const { draw, wish } = SIGNS[s.options.signs];
  const top = topCard(s);
  if (s.due > 0) return s.options.draw === 'pass' && rankOf(card) === draw;
  if (rankOf(card) === wish) return true;
  if (s.wish) return suitOf(card) === s.wish;
  return suitOf(card) === suitOf(top) || rankOf(card) === rankOf(top);
}

/** The cards the player whose turn it is may lay. Who has drawn may lay only the new card, who took cards none. */
export function playable(s: MauState): Card[] {
  if (s.phase !== 'play' || s.drew === 'due') return [];
  return (s.drew === 'one' ? s.fresh : (s.hands[s.turn] ?? [])).filter((c) => fits(s, c));
}
/** Cards that can still be drawn: the pack, and the pile under its top card as long as it may be turned over. */
export const drawable = (s: MauState): number => s.stock.length + (s.turnedOver < TURNS_OVER ? Math.max(0, s.pile.length - 1) : 0);
/** Drawing instead of laying is allowed, as long as there is something to draw. */
export const mayDraw = (s: MauState): boolean => s.phase === 'play' && s.drew === 'no' && (drawable(s) > 0 || playable(s).length === 0);
/** Nothing to decide: drawing is all that is left. */
export const mustDraw = (s: MauState): boolean => mayDraw(s) && playable(s).length === 0;
export const needsWish = (s: MauState, card: Card): boolean => rankOf(card) === SIGNS[s.options.signs].wish && (s.hands[s.turn]?.length ?? 0) > 1;

/** Moves up to `n` cards to a hand, turning the pile over when the pack is empty. Changes `s`. */
function take(s: MauState, seat: number, n: number): Card[] {
  const got: Card[] = [];
  while (got.length < n && drawable(s) > 0) {
    if (s.stock.length === 0) {
      const { cards, rngState } = shuffleWithState(s.pile.slice(0, -1), s.rng);
      s.stock = cards;
      s.rng = rngState;
      s.pile = [topCard(s)];
      s.turnedOver += 1;
    }
    got.push(s.stock.shift() as Card);
  }
  (s.hands[seat] as Card[]).push(...got);
  return got;
}

const nextSeat = (s: MauState, from: number) => (from + 1) % s.seats.length;

function endTurn(s: MauState, to: number): MauState {
  s.drew = 'no';
  s.fresh = [];
  s.turn = to;
  return s;
}

export function isLegal(s: MauState, a: Action): boolean {
  if (s.phase !== 'play') return false;
  if (a.kind === 'draw') return mayDraw(s);
  if (a.kind === 'keep') return s.drew !== 'no';
  return playable(s).includes(a.card) && (!needsWish(s, a.card) || isSuit(a.wish));
}

/** The state after an action of the player whose turn it is. An illegal one changes nothing. */
export function act(before: MauState, a: Action): MauState {
  if (!isLegal(before, a)) return before;
  const s = structuredClone(before);
  const me = s.turn;
  const next = nextSeat(s, me);
  const hand = s.hands[me] as Card[];
  if (a.kind === 'draw') {
    s.drew = s.due > 0 ? 'due' : 'one';
    s.fresh = take(s, me, s.due || 1);
    s.due = 0;
    s.log.push(s.fresh.length ? { kind: 'draw', seat: me, n: s.fresh.length } : { kind: 'pass', seat: me });
    return s;
  }
  if (a.kind === 'keep') {
    s.idle = s.fresh.length ? 0 : s.idle + 1;
    s.seen[me] = s.log.length;
    if (s.idle >= s.seats.length) {
      const fewest = Math.min(...s.hands.map((h) => h.length));
      s.phase = 'over';
      s.winners = s.hands.flatMap((h, seat) => (h.length === fewest ? [seat] : []));
    }
    return endTurn(s, next);
  }
  const wish = needsWish(s, a.card) ? (a.wish as Suit) : null;
  hand.splice(hand.indexOf(a.card), 1);
  s.pile.push(a.card);
  s.wish = wish;
  s.idle = 0;
  s.log.push({ kind: 'play', seat: me, card: a.card, wish, last: hand.length === 1 });
  s.seen[me] = s.log.length;
  if (hand.length === 0) {
    s.phase = 'over';
    s.winners = [me];
    return endTurn(s, me);
  }
  if (hand.length === 1 && s.options.mau && !a.mau) {
    const n = take(s, me, 1).length;
    if (n) s.log.push({ kind: 'forgot', seat: me, n });
  }
  const signs = SIGNS[s.options.signs];
  const rank = rankOf(a.card);
  if (rank === signs.draw && s.options.draw === 'pass') s.due = before.due + 2;
  if (rank === signs.draw && s.options.draw === 'on') {
    // Nothing to decide, so nobody has to be handed the device for it: the next one takes two and has had their turn.
    const n = take(s, next, 2).length;
    s.log.push(n ? { kind: 'draw', seat: next, n } : { kind: 'pass', seat: next });
    return endTurn(s, nextSeat(s, next));
  }
  if (rank === signs.skip && s.options.skip) {
    s.log.push({ kind: 'skip', seat: next });
    return endTurn(s, nextSeat(s, next));
  }
  return endTurn(s, next);
}

export const stop = (s: MauState): MauState => (s.phase === 'over' ? { ...s, phase: 'ended' } : s);

/** What happened since this seat's last turn. */
export const newsFor = (s: MauState, seat: number): Entry[] => s.log.slice(s.seen[seat] ?? 0);

const isSeat = (v: unknown): v is Seat => isRecord(v) && typeof v.name === 'string' && typeof v.computer === 'boolean';
const isOptions = (v: unknown): v is Options =>
  isRecord(v) && isOneOf(v.signs, SIGN_IDS) && isOneOf(v.draw, DRAWS) && isOneOf(v.start, STARTS) && isOneOf(v.deck, DECKS) && isOneOf(v.level, LEVELS) && typeof v.skip === 'boolean' && typeof v.mau === 'boolean';
const isEntry = (v: unknown, seats: number): v is Entry => {
  if (!isRecord(v) || !isInt(v.seat, 0, seats - 1)) return false;
  if (v.kind === 'play') return isCard(v.card) && (v.wish === null || isSuit(v.wish)) && typeof v.last === 'boolean';
  if (v.kind === 'draw' || v.kind === 'forgot') return isInt(v.n, 1, 52);
  return v.kind === 'skip' || v.kind === 'pass';
};
const listOf = (v: unknown, length: number, ok: (item: unknown) => boolean): boolean => Array.isArray(v) && v.length === length && v.every(ok);

function valid(v: unknown): boolean {
  if (!isRecord(v) || !isOneOf(v.phase, ['setup', 'play', 'over', 'ended'] as const) || !isUint32(v.seed) || !isUint32(v.rng)) return false;
  if (!isOptions(v.options) || !Array.isArray(v.seats) || !v.seats.every(isSeat)) return false;
  const seats = v.seats as Seat[];
  const n = seats.length;
  if (!areNames(seats.map((s) => s.name), MIN_SEATS, MAX_SEATS) || seats.every((s) => s.computer)) return false;
  if (!deckFits(v.options.deck, v.options.signs, n, v.options.start)) return false;
  if (!isInt(v.starter, 0, n - 1) || !isInt(v.turn, 0, n - 1) || !isInt(v.round, 0)) return false;
  if (!(v.wish === null || isSuit(v.wish)) || !isInt(v.due, 0, 8) || !isOneOf(v.drew, ['no', 'one', 'due'] as const) || !isInt(v.idle, 0, n) || !isInt(v.turnedOver, 0, TURNS_OVER)) return false;
  if (![v.stock, v.pile, v.fresh].every((list) => isCardList(list)) || !Array.isArray(v.hands) || !v.hands.every((h) => isCardList(h))) return false;
  if (!Array.isArray(v.log) || !v.log.every((e) => isEntry(e, n))) return false;
  const s = v as unknown as MauState;
  if (s.phase === 'setup') return [s.stock, s.pile, s.hands, s.fresh, s.log, s.seen, s.winners].every((list) => Array.isArray(list) && list.length === 0);
  if (s.hands.length !== n || !listOf(s.seen, n, (x) => isInt(x, 0, s.log.length)) || s.pile.length === 0) return false;
  const all = [...s.stock, ...s.pile, ...s.hands.flat()];
  if (!isCardList(all, { deck: s.options.deck === 32 ? deck32() : deck52(), minLength: s.options.deck })) return false;
  if (!s.fresh.every((c) => (s.hands[s.turn] as Card[]).includes(c)) || (s.drew === 'no' && s.fresh.length > 0)) return false;
  if (!Array.isArray(s.winners) || !s.winners.every((w) => isInt(w, 0, n - 1)) || new Set(s.winners).size !== s.winners.length) return false;
  return s.phase === 'play' ? s.winners.length === 0 && s.hands.every((h) => h.length > 0) : s.winners.length > 0;
}
/** Is this a state of ours? Never throws. */
export function isValidState(v: unknown): v is MauState {
  try {
    return valid(v);
  } catch {
    return false;
  }
}

/** Seats at the table: the people in their order, then the computers, together 2 to 6. */
export function seatsOf(people: readonly string[], computers: number, computerName: (n: number) => string): Seat[] {
  const persons = people.slice(0, MAX_SEATS);
  const n = Math.max(MIN_SEATS - persons.length, Math.min(MAX_SEATS - persons.length, Math.max(0, Math.trunc(computers) || 0)));
  const seats = persons.map((name) => ({ name, computer: false }));
  for (let i = 1, k = 1; i <= n; k++) {
    // A person may have called themselves "Computer 1".
    const name = computerName(k).slice(0, NAME_LENGTH * 4);
    if (seats.some((s) => s.name.toLocaleLowerCase() === name.toLocaleLowerCase())) continue;
    seats.push({ name, computer: true });
    i++;
  }
  return seats;
}
