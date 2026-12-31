import { deck32, deck52, type Card } from '@wp/cards';
import { createRng } from '@wp/game-core';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { act, CLAIMS, claimOf, cleanOptions, dealRound, DECKS, DEFAULTS, DOUBTS, isLastWord, isLegal, isValidState, MOST, ranksOf, setUp, stop, type Action, type BluffState, type Options } from '../src/rules';

const names = (n: number) => Array.from({ length: n }, (_, i) => `P${i + 1}`);
const begin = (seed: number, n: number, options: Partial<Options> = {}) => dealRound(setUp(seed, names(n), cleanOptions(options)));
const cards = (text: string) => text.split(' ').filter(Boolean) as Card[];
/** A round with exactly these cards in the first hands; the last seat holds all the others. */
function table(hands: string[], options: Partial<Options> = {}): BluffState {
  const s = begin(1, hands.length + 1, options);
  const mine = hands.map(cards);
  const pack = s.options.deck === 32 ? deck32() : deck52();
  return { ...s, turn: 0, hands: [...mine, pack.filter((c) => !mine.flat().includes(c))] };
}
const lay = (s: BluffState, text: string, rank?: string) => act(s, { kind: 'lay', cards: cards(text), ...(rank ? { rank: rank as never } : {}) });
const doubt = (s: BluffState, seat: number) => act(s, { kind: 'doubt', seat });
const all = (s: BluffState) => [...s.pile, ...s.hands.flat()].sort();
const anyOptions = fc.record({ claims: fc.constantFrom(...CLAIMS), deck: fc.constantFrom(...DECKS), doubts: fc.constantFrom(...DOUBTS) });

describe('options', () => {
  it('take what is known and leave the rest at its default', () => {
    expect(cleanOptions({ claims: 'up', deck: 52, doubts: 30 })).toEqual({ claims: 'up', deck: 52, doubts: 30 });
    for (const junk of [null, 1, [], { claims: 'x', deck: 33, doubts: 7 }]) expect(cleanOptions(junk)).toEqual(DEFAULTS);
    expect(cleanOptions({}, { claims: 'up', deck: 52, doubts: 6 })).toEqual({ claims: 'up', deck: 52, doubts: 6 });
  });
});

describe('dealing', () => {
  it('gives out all cards as evenly as they go', () => {
    fc.assert(fc.property(fc.nat(), fc.integer({ min: 3, max: 6 }), anyOptions, (seed, n, o) => {
      const s = begin(seed, n, o);
      expect(all(s)).toEqual((s.options.deck === 32 ? deck32() : deck52()).sort());
      const sizes = s.hands.map((h) => h.length);
      expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
      expect(sizes[s.starter]).toBe(Math.max(...sizes));
      expect(isValidState(s)).toBe(true);
    }), { numRuns: 60 });
  });
  it('lets the next person begin the next round, with other cards', () => {
    const one = begin(3, 3);
    const two = dealRound({ ...one, phase: 'over' });
    expect([two.starter, two.turn, two.round, one.starter, one.round]).toEqual([1, 1, 2, 0, 1]);
    expect(two.hands).not.toEqual(one.hands);
    expect(dealRound(dealRound(two)).starter).toBe(0);
  });
  it('asks for the lowest rank first when claims go up, else for any', () => {
    expect(begin(1, 3, { claims: 'up' }).rank).toBe('7');
    expect(begin(1, 3, { claims: 'up', deck: 52 }).rank).toBe('A');
    expect(begin(1, 3).rank).toBeNull();
    expect(ranksOf({ ...DEFAULTS, deck: 52 })).toHaveLength(13);
  });
});

describe('laying', () => {
  const s = table(['7H 8H 9H TH JH', 'KC AC']);
  it('puts the cards on the pile and tells how many of what are claimed', () => {
    const next = lay(s, '7H 8H', 'K');
    expect(next.hands[0]).toEqual(['9H', 'TH', 'JH']);
    expect(next.pile).toEqual(['7H', '8H']);
    expect(claimOf(next)).toEqual({ seat: 0, rank: 'K', n: 2 });
    expect([next.turn, next.rank]).toEqual([1, 'K']);
    expect(lay(next, 'AC', 'A').said.at(-1)).toEqual({ seat: 1, rank: 'K', n: 1 });
  });
  it('goes one rank up every time where people play it so, and begins again after the last', () => {
    let up = table(['7H 8H 9H TH JH', 'KC AC'], { claims: 'up' });
    up = lay(up, 'JH', 'K');
    expect([claimOf(up)?.rank, up.rank]).toEqual(['7', '8']);
    expect(lay({ ...up, rank: 'A' }, 'AC').rank).toBe('7');
  });
  it('takes one to four cards of the own hand and a rank of the pack', () => {
    expect(MOST).toBe(4);
    for (const [text, rank] of [['', 'K'], ['7H 8H 9H TH JH', 'K'], ['KC', 'K'], ['7H 7H', 'K'], ['7H', undefined], ['7H', '2']] as const) expect(lay(s, text, rank)).toBe(s);
    expect(lay({ ...s, phase: 'over' }, '7H', 'K').phase).toBe('over');
    expect(lay(s, '7H 8H 9H TH', 'K').pile).toHaveLength(4);
  });
});

describe('doubting', () => {
  it('is open to everybody but the one who claimed, until the next cards are laid', () => {
    const s = lay(table(['7H 8H', 'KC AC', '9C TC']), '7H', 'K');
    expect([0, 1, 2, 3, 4, -1, 0.5].map((seat) => isLegal(s, { kind: 'doubt', seat }))).toEqual([false, true, true, true, false, false, false]);
    const next = lay(s, 'KC');
    expect(isLegal(next, { kind: 'doubt', seat: 0 })).toBe(true);
    expect(isLegal(next, { kind: 'doubt', seat: 1 })).toBe(false);
    expect(isLegal(table(['7H 8H', 'KC AC']), { kind: 'doubt', seat: 1 })).toBe(false);
  });
  it('a bluff: whoever laid takes the whole pile, the doubter begins anew', () => {
    const s = doubt(lay(lay(table(['7H 8H', 'KC AC', '9C TC']), '7H', 'K'), 'AC KC'.slice(0, 2)), 3);
    expect(s.hands[1]).toEqual(['KC', '7H', 'AC']);
    expect(s.pile).toEqual([]);
    expect(s.shown).toEqual({ seat: 1, rank: 'K', n: 1, doubter: 3, cards: ['AC'], honest: false, taken: 2 });
    expect([s.turn, s.rank, claimOf(s), s.doubts]).toEqual([3, null, null, 1]);
  });
  it('the truth: the doubter takes the pile, whoever told it begins anew', () => {
    const s = doubt(lay(lay(table(['7H 8H', 'KC AC', '9C TC']), '7H', 'K'), 'KC'), 2);
    expect(s.hands[2]).toEqual(['9C', 'TC', '7H', 'KC']);
    expect([s.shown?.honest, s.turn, s.rank]).toEqual([true, 1, null]);
  });
  it('one wrong card among right ones is a bluff', () => {
    const s = doubt(lay(table(['7H 8H 7C', 'KC AC']), '7H 7C 8H', '7'), 1);
    expect(s.shown?.honest).toBe(false);
  });
  it('does not change the order round the table when claims go up', () => {
    const s = doubt(lay(table(['7H 8H', 'KC AC', '9C TC'], { claims: 'up' }), '8H'), 3);
    expect([s.turn, s.rank, s.shown?.honest]).toEqual([1, '8', false]);
  });
  it('is forgotten when the next cards are laid', () => {
    const s = doubt(lay(table(['7H 8H', 'KC AC', '9C TC']), '7H', 'K'), 1);
    expect(lay(s, 'KC', 'A').shown).toBeNull();
  });
});

describe('the last cards', () => {
  const s = lay(table(['7H', 'KC AC', '9C TC']), '7H', '7');
  const bluff = lay(table(['7H', 'KC AC', '9C TC']), '7H', 'K');
  it('must be believed or doubted before anybody goes on', () => {
    expect(isLastWord(s)).toBe(true);
    expect(isLastWord(lay(table(['7H 8H', 'KC AC']), '7H', '7'))).toBe(false);
    expect(lay(s, 'KC')).toBe(s);
    expect(isLegal(table(['7H 8H', 'KC AC']), { kind: 'believe' })).toBe(false);
  });
  it('win when believed, even if they were a bluff, which nobody learns', () => {
    const won = act(bluff, { kind: 'believe' });
    expect([won.phase, won.winners, won.shown]).toEqual(['over', [0], null]);
    expect(isValidState(won)).toBe(true);
  });
  it('win when doubted and true', () => {
    const won = doubt(s, 2);
    expect([won.phase, won.winners, won.shown?.honest]).toEqual(['over', [0], true]);
    expect(won.hands[2]).toHaveLength(3);
  });
  it('come back when doubted and false', () => {
    const on = doubt(bluff, 2);
    expect([on.phase, on.hands[0], on.turn]).toEqual(['play', ['7H'], 2]);
  });
});

describe('the end after so many doubts', () => {
  it('lets the fewest cards win, also several', () => {
    const s = { ...lay(table(['7H 8H', 'KC AC', '9C TC'], { doubts: 6 }), '7H', '7'), doubts: 5 };
    const end = doubt(s, 3);
    expect([end.phase, end.winners, end.doubts]).toEqual(['over', [0], 6]);
    const both = doubt({ ...lay(table(['7H 8H', 'KC AC', '9C TC'], { doubts: 6 }), '7H', 'K'), doubts: 5 }, 3);
    expect(both.winners).toEqual([0, 1, 2]);
    expect(doubt({ ...s, doubts: 4 }, 3).phase).toBe('play');
  });
});

describe('any round', () => {
  it('keeps all cards, takes cards only from whose turn it is, stays a valid save, and ends', () => {
    fc.assert(fc.property(fc.nat(), fc.integer({ min: 3, max: 6 }), anyOptions, fc.integer({ min: 0, max: 9 }), (seed, n, o, trust) => {
      const rng = createRng(seed);
      let s = begin(seed, n, o);
      const pack = all(s);
      let steps = 0;
      while (s.phase === 'play') {
        const claim = claimOf(s);
        let a: Action;
        if (claim && (isLastWord(s) ? rng.int(0, 1) : rng.int(0, 9) > trust)) a = { kind: 'doubt', seat: (claim.seat + rng.int(1, n - 1)) % n };
        else if (isLastWord(s)) a = { kind: 'believe' };
        else a = { kind: 'lay', cards: rng.shuffle(s.hands[s.turn] as Card[]).slice(0, rng.int(1, 4)), rank: rng.pick(ranksOf(s.options)) };
        const before = structuredClone(s);
        const next = act(s, a);
        expect(next).not.toBe(s);
        expect(s).toEqual(before);
        expect(all(next)).toEqual(pack);
        expect(isValidState(JSON.parse(JSON.stringify(next)))).toBe(true);
        next.hands.forEach((h, seat) => (a.kind !== 'lay' || seat !== s.turn) && expect(h.length).toBeGreaterThanOrEqual((s.hands[seat] as Card[]).length));
        s = next;
        // Between two doubts every turn lays a card, so there are at most so many.
        if (++steps > (s.options.doubts + 1) * (s.options.deck + 2)) throw new Error('does not end');
      }
      const fewest = Math.min(...s.hands.map((h) => h.length));
      expect(s.hands.flatMap((h, i) => (h.length === fewest ? [i] : []))).toEqual(s.winners);
    }), { numRuns: 80 });
  });
  it('is over for the evening only when somebody says so', () => {
    const won = act(lay(table(['7H', 'KC AC']), '7H', 'K'), { kind: 'believe' });
    expect(stop(won).phase).toBe('ended');
    expect(isValidState(stop(won))).toBe(true);
    const running = begin(1, 3);
    expect(stop(running)).toBe(running);
  });
});

describe('a save', () => {
  const good = () => JSON.parse(JSON.stringify(lay(begin(5, 3), begin(5, 3).hands[0]!.slice(0, 2).join(' '), 'K'))) as BluffState;
  const shown = () => JSON.parse(JSON.stringify(doubt(good(), 1))) as BluffState;
  it('is accepted in every phase', () => {
    expect(isValidState(setUp(1, names(3), DEFAULTS))).toBe(true);
    expect(isValidState(good())).toBe(true);
    expect(isValidState(shown())).toBe(true);
  });
  it('is refused when anything is wrong with it', () => {
    const wrong: ((s: BluffState) => unknown)[] = [
      (s) => (s.phase = 'x' as never), (s) => (s.seed = -1), (s) => (s.rng = 0.5), (s) => (s.options = null as never), (s) => (s.options.claims = 'x' as never), (s) => (s.options.deck = 52), (s) => (s.options.deck = 33 as never),
      (s) => (s.options.doubts = 7 as never), (s) => (s.names = names(2)), (s) => (s.names[0] = ''), (s) => (s.names[0] = s.names[1]!), (s) => s.names.push('P4'), (s) => (s.starter = 3), (s) => (s.turn = -1), (s) => (s.round = -1),
      (s) => (s.doubts = 13), (s) => (s.rank = '2'), (s) => (s.rank = null), (s) => (s.said = null as never), (s) => (s.said[0]!.n = 1), (s) => (s.said[0]!.n = 5), (s) => (s.said[0]!.seat = 3), (s) => (s.said[0]!.rank = 'X' as never),
      (s) => (s.said = []), (s) => (s.hands = {} as never), (s) => s.hands[0]!.pop(), (s) => (s.hands[0] = ['ZZ' as never]), (s) => (s.pile = null as never), (s) => s.pile.pop(), (s) => (s.pile[0] = s.hands[0]![0]!),
      (s) => (s.winners = [0]), (s) => (s.winners = null as never), (s) => (s.phase = 'over'), (s) => ((s.phase = 'over'), (s.winners = [3])), (s) => ((s.phase = 'over'), (s.winners = [1, 1])), (s) => (s.phase = 'setup'),
      (s) => ((s.hands[0] = [...s.hands[0]!, ...s.hands[1]!]), (s.hands[1] = [])), (s) => (s.shown = 1 as never), (s) => ((s.options.claims = 'up'), (s.rank = null), (s.hands[0] = [...s.hands[0]!, ...s.pile]), (s.pile = []), (s.said = []))
    ];
    wrong.forEach((spoil, i) => {
      const s = good();
      spoil(s);
      expect(isValidState(s), `no. ${i}: ${spoil}`).toBe(false);
    });
    const wrongShown: ((s: NonNullable<BluffState['shown']>) => unknown)[] = [(s) => (s.doubter = s.seat), (s) => (s.doubter = 3), (s) => (s.cards = []), (s) => (s.honest = !s.honest), (s) => (s.taken = 1), (s) => (s.taken = 53), (s) => (s.n = 0), (s) => (s.cards = 1 as never)];
    wrongShown.forEach((spoil, i) => {
      const s = shown();
      spoil(s.shown!);
      expect(isValidState(s), `shown ${i}: ${spoil}`).toBe(false);
    });
    expect(isValidState(new Proxy({}, { get: () => { throw new Error('no'); } }))).toBe(false);
  });
});
