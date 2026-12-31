import { createRng } from '@wp/game-core';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { drawOne, isValidState, looked, oddCount, readChoices, readUsed, secretOf, setup, start, startVote, tally, TOPICS, uncover, uncoverWord, USED_MAX, vote, WAYS, type Choices, type Pair, type PretendState } from '../src/rules';

const PAIRS: Pair[] = TOPICS.flatMap((topic) => [1, 2, 3].map((n): Pair => ({ topic, ids: [`${topic}-${n}a`, `${topic}-${n}b`], words: [`${topic} ${n} A`, `${topic} ${n} B`] })));
const people = (n: number) => Array.from({ length: n }, (_, i) => `P${i + 1}`);
const fresh = (o: { n?: number; seed?: number; used?: string[] } & Partial<Choices> = {}) => setup(o.seed ?? 1, people(o.n ?? 4), { ...readChoices(null), ...o }, o.used ?? []);
const deal = (o: Parameters<typeof fresh>[0] = {}) => start(fresh(o), PAIRS);
const toPlay = (s: PretendState) => s.names.reduce(looked, s);
const json = (v: unknown) => JSON.parse(JSON.stringify(v)) as unknown;
const someTable = fc.record({ n: fc.integer({ min: 3, max: 12 }), seed: fc.nat(), way: fc.constantFrom(...WAYS), two: fc.boolean(), topicHint: fc.boolean() });

describe('choices', () => {
  it('fall back to the usual ones', () => {
    for (const junk of [null, 'x', [], {}, { way: 'x', topicHint: 1, two: 'yes' }]) expect(readChoices(junk)).toEqual({ way: 'word', topicHint: true, two: false });
    expect(readChoices({ way: 'pair', topicHint: false, two: true })).toEqual({ way: 'pair', topicHint: false, two: true });
  });
  it('let two pretend only from seven people on', () => {
    expect([3, 6, 7, 12].map((n) => oddCount({ two: true, names: people(n) }))).toEqual([1, 1, 2, 2]);
    expect(oddCount({ two: false, names: people(12) })).toBe(1);
  });
  it('reads the memory of dealt words without trust', () => {
    expect(readUsed({})).toEqual([]);
    expect(readUsed(['food-1a', 'food-1a', 4, 'x', 'food-1c', 'Xfood-1a', 'food-1ab', 'food-12b'])).toEqual(['food-1a', 'food-12b']);
    const many = Array.from({ length: USED_MAX + 3 }, (_, i) => `x-${i}a`);
    expect(readUsed(many)).toEqual(many.slice(3));
  });
});

describe('dealing', () => {
  it('starts with nothing dealt', () => {
    expect(fresh()).toMatchObject({ v: 1, phase: 'setup', word: '', other: '', odd: [], votes: [], seat: 0, first: 0 });
  });
  it('gives a word of a topic, the right number who pretend, and somebody who begins', () => {
    fc.assert(fc.property(someTable, (o) => {
      const s = deal(o);
      expect(s).toMatchObject({ phase: 'deal', seat: 0, votes: [] });
      const pair = PAIRS.find((p) => p.words.includes(s.word))!;
      expect(s.topic).toBe(pair.topic);
      expect(s.other).toBe(o.way === 'pair' ? pair.words.find((w) => w !== s.word) : '');
      expect(s.odd).toHaveLength(oddCount(s));
      expect(new Set(s.odd).size).toBe(s.odd.length);
      for (const seat of [...s.odd, s.first]) expect(seat >= 0 && seat < o.n).toBe(true);
      expect(isValidState(json(s))).toBe(true);
    }));
  });
  it('is the same for the same seed, and deals only once', () => {
    expect(deal({ seed: 9 })).toEqual(deal({ seed: 9 }));
    expect(new Set(Array.from({ length: 20 }, (_, seed) => deal({ seed }).word)).size).toBeGreaterThan(8);
    const s = deal();
    expect(start(s, PAIRS)).toBe(s);
  });
  it('is fair: everybody pretends and everybody begins equally often, and the one says nothing about the other', () => {
    const rounds = 8000;
    for (const [n, two] of [[4, false], [8, true]] as const) {
      const odd = new Array<number>(n).fill(0);
      const first = new Array<number>(n).fill(0);
      let both = 0;
      for (let seed = 0; seed < rounds; seed++) {
        const s = deal({ seed, n, two });
        for (const i of s.odd) odd[i]! += 1;
        first[s.first]! += 1;
        if (s.odd.includes(s.first)) both++;
      }
      const share = (two ? 2 : 1) / n;
      for (const c of odd) expect(Math.abs(c / rounds - share)).toBeLessThan(0.025);
      for (const c of first) expect(Math.abs(c / rounds - 1 / n)).toBeLessThan(0.025);
      expect(Math.abs(both / rounds - share)).toBeLessThan(0.025);
    }
  });
  it('gives each side of a pair to the many about half of the time', () => {
    let a = 0;
    for (let seed = 0; seed < 2000; seed++) if (deal({ seed, way: 'pair' }).word.endsWith('A')) a++;
    expect(Math.abs(a - 1000)).toBeLessThan(120);
  });
  it('repeats no word as long as there is a new one, then takes the oldest', () => {
    for (const way of WAYS) {
      const pairs = PAIRS.slice(0, 5);
      const rounds = way === 'pair' ? 5 : 10;
      let used: string[] = [];
      const words: string[] = [];
      for (let r = 0; r < rounds * 2; r++) {
        const s = start(fresh({ seed: r, way, used }), pairs);
        words.push([s.word, s.other].sort().join());
        used = [...s.used];
      }
      expect(new Set(words.slice(0, rounds)).size, way).toBe(rounds);
      expect(words.slice(rounds), way).toEqual(words.slice(0, rounds));
      expect(used).toHaveLength(10);
    }
  });
  it('counts a pair as used when one of its words was dealt', () => {
    const [a, b] = PAIRS as [Pair, Pair];
    for (let seed = 0; seed < 20; seed++) expect(b.words).toContain(start(fresh({ seed, way: 'pair', used: [a.ids[1]] }), [a, b]).word);
    expect(drawOne([a, b], (p) => p.ids, [b.ids[0], a.ids[0]], createRng(1))).toBe(b);
  });
  it('remembers no more than it may', () => {
    const old = Array.from({ length: USED_MAX }, (_, i) => `x-${i}a`);
    const s = deal({ used: old });
    expect(s.used).toHaveLength(USED_MAX);
    expect(s.used[0]).toBe('x-1a');
    expect(s.used.at(-1)).toMatch(/^[a-z]+-[123][ab]$/);
  });
});

describe('what a seat is shown', () => {
  it('is the word for those who know it, never for those who pretend', () => {
    fc.assert(fc.property(someTable, (o) => {
      const s = deal(o);
      s.names.forEach((_, seat) => {
        const secret = secretOf(s, seat);
        const odd = s.odd.includes(seat);
        if (o.way === 'pair') expect(secret).toEqual({ knows: true, word: odd ? s.other : s.word, topic: null });
        else if (odd) {
          expect(secret).toEqual({ knows: false, topic: o.topicHint ? s.topic : null });
          expect(JSON.stringify(secret)).not.toContain(s.word);
        } else expect(secret).toEqual({ knows: true, word: s.word, topic: s.topic });
      });
    }));
  });
});

describe('a round', () => {
  it('goes round the table, is talked over, and uncovered after pointing', () => {
    let s = deal({ n: 3 });
    expect(looked(fresh()).phase).toBe('setup');
    expect([startVote(s), uncover(s), uncoverWord(s), vote(s, 1)]).toEqual([s, s, s, s]);
    s = looked(s);
    expect(s).toMatchObject({ phase: 'deal', seat: 1 });
    s = looked(looked(s));
    expect(s).toMatchObject({ phase: 'play', seat: 0 });
    expect(looked(s)).toBe(s);
    s = uncover(s);
    expect(s).toMatchObject({ phase: 'unmask', votes: [] });
    expect(tally(s)).toBeNull();
    s = uncoverWord(s);
    expect(s.phase).toBe('reveal');
    expect(uncover(s)).toBe(s);
    expect(uncover(toPlay(deal({ way: 'pair' }))).phase).toBe('reveal');
  });
  it('takes one vote from each seat, none against oneself', () => {
    let s = startVote(toPlay(deal({ n: 3 })));
    expect(s).toMatchObject({ phase: 'vote', seat: 0, votes: [] });
    for (const wrong of [0, -1, 3, 1.5, Number.NaN]) expect(vote(s, wrong)).toBe(s);
    s = vote(s, 2);
    expect(s).toMatchObject({ phase: 'vote', seat: 1, votes: [2] });
    expect(vote(s, 1)).toBe(s);
    s = vote(vote(s, 2), 0);
    expect(s).toMatchObject({ phase: 'unmask', seat: 0, votes: [2, 2, 0] });
    expect(tally(s)).toEqual([1, 0, 2]);
    expect(vote(s, 1)).toBe(s);
  });
  it('is valid at every step', () => {
    fc.assert(fc.property(someTable, fc.boolean(), (o, device) => {
      const steps = [fresh(o)];
      const add = (s: PretendState) => (steps.push(s), s);
      let s = add(start(steps[0]!, PAIRS));
      for (let i = 0; i < o.n; i++) s = add(looked(s));
      if (device) {
        s = add(startVote(s));
        for (let i = 0; i < o.n; i++) s = add(vote(s, (i + 1) % o.n));
      } else s = add(uncover(s));
      add(uncoverWord(s));
      expect(steps.at(-1)!.phase).toBe('reveal');
      for (const step of steps) expect(isValidState(json(step)), step.phase).toBe(true);
    }));
  });
});

describe('isValidState', () => {
  const good = toPlay(deal({ n: 4 }));
  const pair = toPlay(deal({ n: 4, way: 'pair' }));
  const check = (base: PretendState, change: Record<string, unknown>) => isValidState(json({ ...base, ...change }));
  it('takes nothing that the rules cannot make', () => {
    const wrong: Record<string, unknown>[] = [
      { v: 2 }, { phase: 'x' }, { way: 'x' }, { topic: 'x' }, { topicHint: 1 }, { two: null }, { rng: -1 }, { names: ['a', 'b'] }, { names: people(13) }, { names: ['a', 'a', 'b', 'c'] },
      { used: 'x' }, { used: ['x'] }, { used: ['food-1a', 'food-1a'] }, { used: Array.from({ length: USED_MAX + 1 }, (_, i) => `x-${i}a`) },
      { word: '' }, { word: 5 }, { word: 'x'.repeat(61) }, { other: 'x' }, { odd: [] }, { odd: [4] }, { odd: [0, 1] }, { odd: 'x' }, { first: 4 }, { first: -1 }, { seat: 1 }, { seat: 4 },
      { votes: [1] }, { votes: [1, 0, 0, 0] }, { votes: 'x' }, { phase: 'setup' }, { phase: 'deal', votes: [1] }, { phase: 'vote', seat: 1 }, { phase: 'vote', votes: [1] },
      { phase: 'vote', seat: 1, votes: [0] }, { phase: 'reveal', votes: [1, 0] }, { phase: 'reveal', seat: 1 }, { phase: 'reveal', votes: [1, 0, 9, 0] }
    ];
    for (const change of wrong) expect(check(good, change), JSON.stringify(change).slice(0, 80)).toBe(false);
    for (const change of [{ other: '' }, { other: pair.word }, { other: 7 }, { phase: 'unmask' }]) expect(check(pair, change), JSON.stringify(change)).toBe(false);
    const empty = fresh();
    for (const change of [{ word: 'x' }, { other: 'x' }, { odd: [1] }, { votes: [1] }, { seat: 1 }]) expect(check(empty, change), JSON.stringify(change)).toBe(false);
    const eight = toPlay(deal({ n: 8, two: true }));
    for (const odd of [[1], [2, 2], [3, 1], [1, 2, 3]]) expect(check(eight, { odd })).toBe(false);
    expect(check(eight, { odd: [1, 3] })).toBe(true);
  });
  it('takes what is just allowed', () => {
    for (const change of [{ word: 'x'.repeat(60) }, { phase: 'vote', seat: 1, votes: [1] }, { phase: 'reveal', votes: [1, 0, 0, 0] }, { phase: 'deal', seat: 3 }, { used: Array.from({ length: USED_MAX }, (_, i) => `x-${i}a`) }]) expect(check(good, change), JSON.stringify(change).slice(0, 60)).toBe(true);
  });
  it('never throws', () => {
    fc.assert(fc.property(fc.anything(), fc.constantFrom(...Object.keys(good)), (junk, key) => {
      expect(() => isValidState(junk)).not.toThrow();
      expect(() => isValidState({ ...good, [key]: junk })).not.toThrow();
    }));
  });
});
