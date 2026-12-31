import { deck32, deck52, rankOf, SUITS, type Card } from '@wp/cards';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { act, cleanOptions, dealRound, deckFits, DECKS, DEFAULTS, DRAWS, drawable, fits, isLegal, isValidState, LEVELS, mayDraw, mustDraw, needsWish, newsFor, playable, seatsOf, setUp, SIGN_IDS, SIGNS, STARTS, stop, topCard, TURNS_OVER, type Action, type MauState, type Options } from '../src/rules';
import { begin, cardsIn, lay, seats } from './help';

const play = (s: MauState, card: string, more: Partial<Extract<Action, { kind: 'play' }>> = {}) => act(s, { kind: 'play', card: card as Card, ...more });
const draw = (s: MauState) => act(s, { kind: 'draw' });
const keep = (s: MauState) => act(s, { kind: 'keep' });

const anyOptions: fc.Arbitrary<Partial<Options>> = fc.record({ signs: fc.constantFrom(...SIGN_IDS), draw: fc.constantFrom(...DRAWS), skip: fc.boolean(), start: fc.constantFrom(...STARTS), deck: fc.constantFrom(...DECKS), mau: fc.boolean(), level: fc.constantFrom(...LEVELS) });
/** Everything the player whose turn it is may do. */
const legal = (s: MauState): Action[] => [
  ...playable(s).flatMap((card): Action[] => (needsWish(s, card) ? SUITS.map((wish) => ({ kind: 'play', card, wish })) : [{ kind: 'play', card, mau: true }, { kind: 'play', card }])),
  ...(mayDraw(s) ? [{ kind: 'draw' } as const] : []),
  ...(s.drew !== 'no' ? [{ kind: 'keep' } as const] : [])
];

describe('options', () => {
  it('take what is known and leave the rest at its default', () => {
    expect(cleanOptions({ signs: 'eights', draw: 'on', skip: false, start: 7, deck: 52, mau: true, level: 'easy' }, 4)).toEqual({ signs: 'eights', draw: 'on', skip: false, start: 7, deck: 52, mau: true, level: 'easy' });
    for (const junk of [null, 'x', [], { signs: 'toString', draw: 1, skip: 'no', start: 99, deck: 33, mau: 0, level: 'hard' }]) expect(cleanOptions(junk, 2)).toEqual(DEFAULTS);
    expect(cleanOptions({}, 2, { ...DEFAULTS, signs: 'makao', deck: 52 }).signs).toBe('makao');
  });
  it('use the big pack when the small one is not enough or lacks the cards', () => {
    expect([2, 3, 4, 5, 6].map((n) => deckFits(32, 'mau', n, 5))).toEqual([true, true, true, true, false]);
    expect([2, 3, 4].map((n) => deckFits(32, 'mau', n, 7))).toEqual([true, true, false]);
    expect(deckFits(32, 'pesten', 2, 5)).toBe(false);
    expect(deckFits(32, 'ace', 2, 5)).toBe(true);
    expect(deckFits(52, 'pesten', 6, 7)).toBe(true);
    expect(cleanOptions({ deck: 32 }, 6).deck).toBe(52);
    expect(cleanOptions({ deck: 32 }, 5).deck).toBe(32);
  });
  it('name three different cards each', () => {
    for (const s of Object.values(SIGNS)) expect(new Set([s.draw, s.skip, s.wish]).size).toBe(3);
  });
});

describe('seats', () => {
  const name = (n: number) => `Computer ${n}`;
  it('are the people, then the computers, two to six together', () => {
    expect(seatsOf(['Anna'], 0, name)).toEqual([{ name: 'Anna', computer: false }, { name: 'Computer 1', computer: true }]);
    expect(seatsOf(['Anna', 'Ben'], 0, name)).toHaveLength(2);
    expect(seatsOf(['Anna', 'Ben'], 9, name)).toHaveLength(6);
    expect(seatsOf(['Anna', 'Ben'], Number.NaN, name)).toHaveLength(2);
    expect(seatsOf(['Anna', 'Ben'], -3, name)).toHaveLength(2);
  });
  it('never share a name', () => {
    expect(seatsOf(['computer 1', 'Ben'], 2, name).map((s) => s.name)).toEqual(['computer 1', 'Ben', 'Computer 2', 'Computer 3']);
  });
});

describe('dealing', () => {
  it('gives everybody the same number and starts with an ordinary card', () => {
    fc.assert(fc.property(fc.nat(), fc.integer({ min: 2, max: 6 }), anyOptions, (seed, n, o) => {
      const s = begin(seed, n, o);
      expect(s.hands.map((h) => h.length)).toEqual(Array(n).fill(s.options.start));
      expect(s.pile).toHaveLength(1);
      expect(cardsIn(s)).toEqual((s.options.deck === 32 ? deck32() : deck52()).sort());
      const { draw: d, skip, wish } = SIGNS[s.options.signs];
      const special = (c: Card) => ([wish, ...(s.options.draw === 'off' ? [] : [d]), ...(s.options.skip ? [skip] : [])] as string[]).includes(rankOf(c));
      expect(special(topCard(s)) && s.stock.some((c) => !special(c))).toBe(false);
      expect(isValidState(s)).toBe(true);
    }), { numRuns: 100 });
  });
  it('lets the next person begin the next round, with other cards', () => {
    const one = begin(3, 3);
    const two = dealRound({ ...one, phase: 'over' });
    expect([one.starter, one.turn, one.round]).toEqual([0, 0, 1]);
    expect([two.starter, two.turn, two.round]).toEqual([1, 1, 2]);
    expect(two.hands).not.toEqual(one.hands);
    expect(dealRound(dealRound(two)).starter).toBe(0);
  });
});

describe('what fits', () => {
  const s = lay(['9H JC 7D KS', 'QC AD'], 'KH');
  it('is the same suit, the same rank, or the card that wishes', () => {
    expect(playable(s)).toEqual(['9H', 'JC', 'KS']);
    expect(playable({ ...s, phase: 'over' })).toEqual([]);
  });
  it('is only the wished suit after a wish', () => {
    expect(playable({ ...s, wish: 'D' })).toEqual(['JC', '7D']);
  });
  it('is only the drawing card while cards are due, and only when it may be passed on', () => {
    const due = lay(['7D JC 9H', 'QC AD'], '7H', {}, '', { due: 2 });
    expect(playable(due)).toEqual(['7D']);
    expect(fits({ ...due, options: { ...due.options, draw: 'on' } }, '7D')).toBe(false);
  });
  it('is only the new card after drawing one, and nothing after taking what was due', () => {
    expect(playable(draw(lay(['9H 8D', 'QC'], 'KH', {}, 'AH')))).toEqual(['AH']);
    expect(playable(draw(lay(['9H 8D', 'QC'], 'KH', {}, 'AS')))).toEqual([]);
    expect(playable(draw(lay(['9H 8D', 'QC'], '7H', {}, 'AH JD', { due: 2 })))).toEqual([]);
  });
});

describe('a turn', () => {
  it('lays a card and goes on to the next', () => {
    const s = play(lay(['9H 8D', 'QC KC'], 'KH'), '9H');
    expect(topCard(s)).toBe('9H');
    expect(s.hands[0]).toEqual(['8D']);
    expect(s.turn).toBe(1);
    expect(s.log).toEqual([{ kind: 'play', seat: 0, card: '9H', wish: null, last: true }]);
  });
  it('changes nothing when the move is not allowed', () => {
    const s = lay(['9H 8D JC', 'QC KH'], 'KD');
    for (const a of [{ kind: 'play', card: '9H' }, { kind: 'play', card: 'KH' }, { kind: 'play', card: 'JC' }, { kind: 'play', card: 'JC', wish: 'X' }, { kind: 'keep' }] as Action[]) expect(act(s, a)).toBe(s);
    expect(isLegal({ ...s, phase: 'over' }, { kind: 'draw' })).toBe(false);
  });
  it('draws one, and may lay or keep it', () => {
    const s = draw(lay(['9H 8D', 'QC KC', 'AC AD'], 'KH', {}, 'AH'));
    expect(s.turn).toBe(0);
    expect(s.fresh).toEqual(['AH']);
    expect(s.hands[0]).toEqual(['9H', '8D', 'AH']);
    expect(draw(s)).toBe(s);
    const kept = keep(s);
    expect([kept.turn, kept.fresh, kept.drew]).toEqual([1, [], 'no']);
    expect(play(s, 'AH').turn).toBe(1);
  });
  it('need not lay what fits as long as there is something to draw', () => {
    const s = lay(['9H 8D', 'QC'], 'KH');
    expect([mayDraw(s), mustDraw(s)]).toEqual([true, false]);
    expect(mustDraw(lay(['9C 8D', 'QC'], 'KH'))).toBe(true);
    const empty = { ...s, stock: [] };
    expect([drawable(empty), mayDraw(empty)]).toEqual([0, false]);
  });
  it('wins with the last card, whatever it is', () => {
    for (const [card, top] of [['7H', 'KH'], ['8H', 'KH'], ['JC', 'KH'], ['9H', 'KH']] as const) {
      const s = play(lay([card, 'QC KC'], top), card);
      expect([s.phase, s.winners, s.due, s.wish, s.turn]).toEqual(['over', [0], 0, null, 0]);
      expect(s.hands[1]).toHaveLength(2);
    }
  });
});

describe('the special cards', () => {
  it('seven: passed on, it adds up; whoever has none takes all and has had their turn', () => {
    let s = play(lay(['7H 9D', '7C KC', 'AC AD'], 'KH', {}, 'KD KS QS QD'), '7H');
    expect([s.turn, s.due]).toEqual([1, 2]);
    s = play(s, '7C');
    expect([s.turn, s.due]).toEqual([2, 4]);
    expect(mustDraw(s)).toBe(true);
    s = draw(s);
    expect(s.hands[2]).toEqual(['AC', 'AD', 'KD', 'KS', 'QS', 'QD']);
    expect([s.due, s.drew]).toEqual([0, 'due']);
    s = keep(s);
    expect(s.turn).toBe(0);
    // The seven has done its work: now it is a card like any other.
    expect(fits(s, 'KC')).toBe(true);
  });
  it('seven: a person who has one may still take the cards', () => {
    const s = draw(play(lay(['7H 9D', '7C KC'], 'KH'), '7H'));
    expect(s.hands[1]).toHaveLength(4);
  });
  it('seven: not passed on, the next one takes two at once, without having to be asked', () => {
    const s = play(lay(['7H 9D', '7C KC', 'AC AD'], 'KH', { draw: 'on' }, 'KD KS'), '7H');
    expect(s.hands[1]).toEqual(['7C', 'KC', 'KD', 'KS']);
    expect([s.turn, s.due]).toEqual([2, 0]);
    expect(s.log.at(-1)).toEqual({ kind: 'draw', seat: 1, n: 2 });
  });
  it('seven: with an empty pack there is nothing to take', () => {
    const s = play({ ...lay(['7H 9D', '7C KC', 'AC AD'], 'KH', { draw: 'on' }), stock: [], turnedOver: TURNS_OVER }, '7H');
    expect(s.log.at(-1)).toEqual({ kind: 'pass', seat: 1 });
  });
  it('eight: the next one misses a turn; with two that is another turn', () => {
    const s = play(lay(['8H 9D', '7C KC', 'AC AD'], 'KH'), '8H');
    expect(s.turn).toBe(2);
    expect(s.log.at(-1)).toEqual({ kind: 'skip', seat: 1 });
    expect(play(lay(['8H 9D', '7C KC'], 'KH'), '8H').turn).toBe(0);
  });
  it('jack: wishes a suit until it is followed', () => {
    let s = play(lay(['JC 9D', '7C KS', 'AS AD'], 'KH'), 'JC', { wish: 'S' });
    expect([s.wish, s.turn]).toEqual(['S', 1]);
    expect(playable(s)).toEqual(['KS']);
    s = keep(draw({ ...s, stock: ['9C', ...s.stock.filter((c) => c !== '9C')] }));
    expect(playable(s)).toEqual(['AS']);
    s = play(s, 'AS');
    expect(s.wish).toBeNull();
  });
  it('do nothing when switched off', () => {
    const off = { draw: 'off', skip: false } as const;
    const s = play(lay(['7H 9D', '7C KC', 'AC AD'], 'KH', off), '7H');
    expect([s.turn, s.due, s.log.length]).toEqual([1, 0, 1]);
    expect(play(lay(['8H 9D', '7C KC', 'AC AD'], 'KH', off), '8H').turn).toBe(1);
  });
  it('are others where people play it otherwise', () => {
    expect(play(lay(['2H 9D 3S', '7C KC'], 'KH', { signs: 'eights' }), '2H').due).toBe(2);
    expect(play(lay(['QH 9D 3S', '7C KC'], 'KH', { signs: 'eights' }), 'QH').turn).toBe(0);
    expect(play(lay(['8C 9D 3S', '7C KC'], 'KH', { signs: 'eights' }), '8C', { wish: 'D' }).wish).toBe('D');
    expect(play(lay(['7H 9D 3S', '7C KC'], 'KH', { signs: 'eights' }), '7H').due).toBe(0);
  });
});

describe('“Mau”', () => {
  const s = (mau: boolean) => lay(['9H 8D', 'QC KC'], 'KH', { mau }, 'AS');
  it('is asked for only when the table wants it', () => {
    expect(play(s(false), '9H').hands[0]).toEqual(['8D']);
    expect(play(s(true), '9H', { mau: true }).hands[0]).toEqual(['8D']);
  });
  it('costs a card when forgotten', () => {
    const after = play(s(true), '9H');
    expect(after.hands[0]).toEqual(['8D', 'AS']);
    expect(after.log.at(-1)).toEqual({ kind: 'forgot', seat: 0, n: 1 });
    expect(after.turn).toBe(1);
    expect(newsFor(after, 0)).toEqual([{ kind: 'forgot', seat: 0, n: 1 }]);
    expect(play({ ...s(true), stock: [], pile: ['KH'], turnedOver: TURNS_OVER }, '9H').log).toHaveLength(1);
  });
  it('matters only with one card left', () => {
    expect(play(lay(['9H 8D AH', 'QC KC'], 'KH', { mau: true }), '9H').hands[0]).toHaveLength(2);
  });
});

describe('the pack', () => {
  it('is made of the pile again when it is empty; the top card stays', () => {
    const s = lay(['9C 8D', 'QC KC'], 'AS AD AC KH');
    const after = draw({ ...s, stock: [] });
    expect(after.pile).toEqual(['KH']);
    expect([...after.stock, ...after.fresh].sort()).toEqual(['AC', 'AD', 'AS']);
    expect(after.turnedOver).toBe(1);
    expect(after.rng).not.toBe(s.rng);
  });
  it('is turned over only so often', () => {
    const s = { ...lay(['9C 8D', 'QC KC'], 'AS AD KH'), stock: [] as Card[], turnedOver: TURNS_OVER };
    expect(drawable(s)).toBe(0);
    expect(draw(s).fresh).toEqual([]);
    expect(drawable({ ...s, turnedOver: TURNS_OVER - 1 })).toBe(2);
  });
  it('used up, and nobody can lay: the round ends, the fewest cards win', () => {
    const base = { ...lay(['9C 8D', 'QC TC', 'AC 8C TS'], 'KH'), stock: [] as Card[], pile: ['KH'] as Card[] };
    let s: MauState = base;
    for (let i = 0; i < 3; i++) {
      expect(s.phase).toBe('play');
      s = draw(s);
      expect(s.log.at(-1)).toEqual({ kind: 'pass', seat: i });
      s = keep(s);
    }
    expect([s.phase, s.winners, s.idle]).toEqual(['over', [0, 1], 3]);
  });
  it('a card laid in between starts the count again', () => {
    let s: MauState = { ...lay(['9C 8D', 'QH TC', 'AC 8C TS'], 'KH'), stock: [], pile: ['KH'] };
    s = keep(draw(s));
    expect(s.idle).toBe(1);
    expect(play(s, 'QH').idle).toBe(0);
    expect(keep(draw({ ...s, stock: ['AD'] })).idle).toBe(0);
  });
});

describe('what happened since my last turn', () => {
  it('is everything after my own card', () => {
    let s = play(lay(['8H 9D AS', '7C KC AC', 'AH QH KS'], 'KH'), '8H');
    s = play(s, 'AH');
    expect(newsFor(s, 0)).toEqual([{ kind: 'skip', seat: 1 }, { kind: 'play', seat: 2, card: 'AH', wish: null, last: false }]);
    expect(newsFor(s, 1)).toHaveLength(3);
    expect(newsFor(s, 2)).toEqual([]);
    s = keep(draw(s));
    expect(newsFor(s, 0)).toEqual([]);
    expect(newsFor(s, 1).at(-1)).toEqual({ kind: 'draw', seat: 0, n: 1 });
  });
});

describe('any round', () => {
  it('keeps all cards, lets only the right seat move, stays a valid save, and ends', () => {
    fc.assert(fc.property(fc.nat(), fc.integer({ min: 2, max: 6 }), anyOptions, fc.array(fc.nat(), { minLength: 40, maxLength: 40 }), (seed, n, o, picks) => {
      let s = begin(seed, n, o);
      const all = cardsIn(s);
      let steps = 0;
      while (s.phase === 'play') {
        const moves = legal(s);
        expect(moves.length).toBeGreaterThan(0);
        const before = structuredClone(s);
        const a = moves[(picks[steps % 40] as number) % moves.length] as Action;
        const next = act(s, a);
        expect(s).toEqual(before);
        expect(cardsIn(next)).toEqual(all);
        expect(isValidState(JSON.parse(JSON.stringify(next)))).toBe(true);
        // Nobody but the player whose turn it is loses a card.
        next.hands.forEach((h, seat) => seat !== s.turn && expect(h.length).toBeGreaterThanOrEqual((s.hands[seat] as Card[]).length));
        s = next;
        if (++steps > 5000) throw new Error('does not end');
      }
      expect(s.winners.length).toBeGreaterThan(0);
      const fewest = Math.min(...s.hands.map((h) => h.length));
      expect(s.hands.flatMap((h, i) => (h.length === fewest ? [i] : []))).toEqual(s.winners);
    }), { numRuns: 40 });
    // Moves at random make long rounds (147 moves in the middle, up to 1,400), and every one is compared in full.
  }, 60_000);
  it('ends even when everybody would rather draw than lay', () => {
    for (let n = 2; n <= 6; n++) for (const draws of DRAWS) {
      let s = begin(n, n, { draw: draws });
      let steps = 0;
      while (s.phase === 'play') {
        const moves = legal(s);
        s = act(s, moves[moves.length - 1] as Action);
        if (++steps > 5000) throw new Error('does not end');
      }
      expect(s.phase).toBe('over');
    }
  });
  it('is over for the evening only when somebody says so', () => {
    const s = play(lay(['9H', 'QC KC'], 'KH'), '9H');
    expect(stop(s).phase).toBe('ended');
    expect(isValidState(stop(s))).toBe(true);
    const running = begin(1, 2);
    expect(stop(running)).toBe(running);
  });
});

describe('a save', () => {
  const good = () => JSON.parse(JSON.stringify(draw(begin(5, 3)))) as MauState;
  it('is accepted in every phase', () => {
    expect(isValidState(setUp(1, seats(2), DEFAULTS))).toBe(true);
    expect(isValidState(good())).toBe(true);
  });
  it('is refused when anything is wrong with it', () => {
    const wrong: ((s: MauState) => unknown)[] = [
      (s) => (s.phase = 'x' as never), (s) => (s.seed = -1), (s) => (s.rng = 0.5), (s) => (s.options.signs = 'x' as never), (s) => (s.options.draw = 'x' as never), (s) => (s.options.start = 4 as never),
      (s) => (s.options.deck = 52), (s) => (s.options.level = 'hard' as never), (s) => (s.options.skip = 1 as never), (s) => (s.options.mau = 1 as never), (s) => (s.options.signs = 'eights'),
      (s) => (s.seats = []), (s) => (s.seats[0] = { name: 1, computer: false } as never), (s) => (s.seats[0] = { name: 'A', computer: 0 } as never), (s) => (s.seats[1]!.name = s.seats[0]!.name),
      (s) => s.seats.forEach((x) => (x.computer = true)), (s) => (s.starter = 3), (s) => (s.turn = -1), (s) => (s.round = -1), (s) => (s.wish = 'X' as never), (s) => (s.due = 9), (s) => (s.drew = 'x' as never),
      (s) => (s.idle = 4), (s) => (s.turnedOver = TURNS_OVER + 1), (s) => (s.stock = null as never), (s) => s.stock.pop(), (s) => (s.pile = []), (s) => (s.pile = ['ZZ' as never]), (s) => (s.hands = 1 as never), (s) => s.hands.pop(),
      (s) => s.hands[0]!.pop(), (s) => (s.hands[0] = [...s.hands[0]!, s.hands[1]![0]!]), (s) => (s.fresh = [s.hands[1]![0]!]), (s) => (s.drew = 'no'), (s) => (s.seen = [0]), (s) => (s.seen[0] = 99),
      (s) => (s.log = {} as never), (s) => s.log.push({ kind: 'x', seat: 0 } as never), (s) => s.log.push({ kind: 'skip', seat: 3 }), (s) => s.log.push({ kind: 'draw', seat: 0, n: 0 }), (s) => s.log.push(null as never),
      (s) => s.log.push({ kind: 'play', seat: 0, card: 'ZZ' as never, wish: null, last: false }), (s) => s.log.push({ kind: 'play', seat: 0, card: '7H', wish: 'X' as never, last: false }), (s) => s.log.push({ kind: 'play', seat: 0, card: '7H', wish: null, last: 1 as never }),
      (s) => (s.winners = [0]), (s) => (s.phase = 'over'), (s) => ((s.phase = 'over'), (s.winners = [3])), (s) => ((s.phase = 'over'), (s.winners = [1, 1])), (s) => (s.phase = 'setup'), (s) => (s.winners = null as never)
    ];
    wrong.forEach((spoil, i) => {
      const s = good();
      spoil(s);
      expect(isValidState(s), `no. ${i}: ${spoil}`).toBe(false);
    });
    const trap = new Proxy({}, { get: () => { throw new Error('no'); } });
    expect(isValidState(trap)).toBe(false);
  });
});
