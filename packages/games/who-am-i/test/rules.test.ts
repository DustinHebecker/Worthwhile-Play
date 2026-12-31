import { createRng } from '@wp/game-core';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { allFound, choose, DEFAULT_KINDS, draw, isValidState, KINDS, looked, onward, passOn, readChoices, readUsed, reveal, setup, start, swap, toggleFound, toggleKind, USED_MAX, visibleTo, WAYS, type Figure, type WhoState } from '../src/rules';

/** 20 figures of each kind, every second one easy. */
const ALL: Figure[] = KINDS.flatMap((kind) => Array.from({ length: 20 }, (_, i) => ({ id: `${kind}-${i}`, name: `The ${kind} ${i}`, hint: i % 3 ? `hint ${i}` : '', kind, easy: i % 2 === 0 })));
const people = (n: number) => Array.from({ length: n }, (_, i) => `P${i + 1}`);
const fresh = (n = 3, seed = 1, choices = readChoices(null), used: string[] = []) => setup(seed, people(n), choices, used);
const ids = (s: WhoState) => s.figures.map((f) => f.id);
const toPlay = (s: WhoState) => s.names.reduce(looked, s);
const json = (v: unknown) => JSON.parse(JSON.stringify(v)) as unknown;

describe('choices', () => {
  it('fall back to the usual ones when what is stored is junk', () => {
    const usual = { way: 'secret', kinds: DEFAULT_KINDS, easy: false };
    for (const junk of [null, 'x', [], {}, { way: 'x', kinds: 'jobs', easy: 1 }, { kinds: ['nope'] }]) expect(readChoices(junk)).toEqual(usual);
    expect(readChoices({ way: 'guess', kinds: ['things', 'x', 'history'], easy: true })).toEqual({ way: 'guess', kinds: ['history', 'things'], easy: true });
  });
  it('keep one kind at least', () => {
    const one = toggleKind(fresh(), 'history');
    expect(one.kinds).toEqual(['tales']);
    expect(toggleKind(one, 'tales')).toBe(one);
    expect(toggleKind(one, 'history').kinds).toEqual(['history', 'tales']);
  });
  it('narrow the figures to the kinds, and to the easy ones', () => {
    const c = { way: 'secret', kinds: ['jobs', 'animals'], easy: false } as const;
    expect(new Set(choose(ALL, c).map((f) => f.kind))).toEqual(new Set(['jobs', 'animals']));
    expect(choose(ALL, c)).toHaveLength(40);
    expect(choose(ALL, { ...c, easy: true })).toHaveLength(20);
    expect(choose(ALL, { ...c, easy: true }).every((f) => f.easy)).toBe(true);
  });
  it('reads the memory of dealt figures without trust', () => {
    expect(readUsed('x')).toEqual([]);
    expect(readUsed(['a', 'a', 7, 'B!', '', 'b-1', 'x'.repeat(41)])).toEqual(['a', 'b-1']);
    const many = Array.from({ length: USED_MAX + 5 }, (_, i) => `f${i}`);
    expect(readUsed(many)).toEqual(many.slice(5));
  });
});

describe('dealing', () => {
  it('starts with an empty table', () => {
    expect(fresh()).toMatchObject({ v: 1, phase: 'setup', figures: [], seat: 0, found: [], used: [] });
  });
  it('gives everybody a different figure of the chosen kinds', () => {
    fc.assert(fc.property(fc.nat(), fc.integer({ min: 2, max: 12 }), fc.subarray([...KINDS], { minLength: 1 }), fc.boolean(), fc.constantFrom(...WAYS), (seed, n, kinds, easy, way) => {
      const s = start(fresh(n, seed, { way, kinds, easy }), ALL);
      if (easy && kinds.length === 1 && n > 10) return void expect(s.phase).toBe('setup');
      expect(s.phase).toBe(way === 'front' ? 'play' : 'deal');
      expect(s.seat).toBe(0);
      expect(new Set(ids(s)).size).toBe(n);
      expect(s.found).toEqual(people(n).map(() => false));
      for (const f of s.figures) {
        const known = ALL.find((a) => a.id === f.id)!;
        expect(kinds).toContain(known.kind);
        if (easy) expect(known.easy).toBe(true);
        expect(f).toEqual({ id: known.id, name: known.name, hint: known.hint });
      }
      expect(isValidState(json(s))).toBe(true);
    }));
  });
  it('is the same for the same seed, and not for another', () => {
    expect(start(fresh(5, 7), ALL)).toEqual(start(fresh(5, 7), ALL));
    expect(ids(start(fresh(5, 7), ALL))).not.toEqual(ids(start(fresh(5, 8), ALL)));
  });
  it('deals only once, and not with too few figures', () => {
    const s = start(fresh(), ALL);
    expect(start(s, ALL)).toBe(s);
    const few = fresh(3);
    expect(start(few, ALL.slice(0, 2))).toBe(few);
    expect(start(few, ALL.slice(0, 3)).phase).toBe('deal');
  });
  it('is fair: every figure comes to every seat about equally often', () => {
    const pool = ALL.slice(0, 6);
    const count = new Map<string, number>();
    const rounds = 6000;
    for (let seed = 0; seed < rounds; seed++) draw(pool, [], 3, createRng(seed)).forEach((f, seat) => count.set(`${f.id}@${seat}`, (count.get(`${f.id}@${seat}`) ?? 0) + 1));
    expect(count.size).toBe(18);
    for (const n of count.values()) expect(Math.abs(n - rounds / 6)).toBeLessThan(150);
  });
  it('repeats nothing as long as there is something new, then takes what was dealt longest ago', () => {
    const pool = ALL.slice(0, 20);
    let used: readonly string[] = [];
    const seen: string[][] = [];
    for (let round = 0; round < 8; round++) {
      const s = start(fresh(5, round, { way: 'secret', kinds: ['history'], easy: false }, [...used]), pool);
      seen.push(ids(s).sort());
      used = s.used;
    }
    expect(new Set(seen.slice(0, 4).flat()).size).toBe(20);
    // Then round by round the same groups again, in the order they were dealt.
    expect(seen.slice(4)).toEqual(seen.slice(0, 4));
    expect(used).toHaveLength(20);
  });
  it('does not give the oldest one to the first seat each time', () => {
    const pool = ALL.slice(0, 4);
    const first = new Set(Array.from({ length: 30 }, (_, seed) => draw(pool, pool.map((f) => f.id), 3, createRng(seed))[0]!.id));
    expect(first).toEqual(new Set(pool.slice(0, 3).map((f) => f.id)));
  });
  it('remembers no more than it may', () => {
    const old = Array.from({ length: USED_MAX }, (_, i) => `old-${i}`);
    const s = start(fresh(3, 1, readChoices(null), old), ALL);
    expect(s.used).toHaveLength(USED_MAX);
    expect(s.used.slice(-3)).toEqual(ids(s));
    expect(s.used[0]).toBe('old-3');
  });
});

describe('swapping', () => {
  it('changes only this seat’s figure, for one that nobody has or had', () => {
    fc.assert(fc.property(fc.nat(), fc.integer({ min: 0, max: 3 }), (seed, seat) => {
      let s = start(fresh(4, seed), ALL);
      for (let i = 0; i < seat; i++) s = looked(s);
      const first = s;
      for (let k = 0; k < 4; k++) {
        const next = swap(s, ALL);
        expect(s.used).not.toContain(next.figures[seat]!.id);
        expect(Object.keys(next.figures[seat]!).sort()).toEqual(['hint', 'id', 'name']);
        s = next;
      }
      expect(s.figures.filter((_, i) => i !== seat)).toEqual(first.figures.filter((_, i) => i !== seat));
      expect(s.seat).toBe(seat);
      expect(isValidState(json(s))).toBe(true);
    }));
  });
  it('needs a figure that is left, and the moment of dealing', () => {
    const s = start(fresh(3), ALL.slice(0, 3));
    expect(swap(s, ALL.slice(0, 3))).toBe(s);
    const play = toPlay(start(fresh(3), ALL));
    expect(swap(play, ALL)).toBe(play);
    expect(swap(fresh(), ALL).figures).toEqual([]);
  });
});

describe('a round', () => {
  it('goes from seat to seat, to the table, and is uncovered', () => {
    let s = start(fresh(3), ALL);
    expect(looked(fresh())).toMatchObject({ phase: 'setup', seat: 0 });
    s = looked(s);
    expect(s).toMatchObject({ phase: 'deal', seat: 1 });
    s = looked(s);
    expect(s).toMatchObject({ phase: 'deal', seat: 2 });
    expect(reveal(s)).toBe(s);
    expect(toggleFound(s, 0)).toBe(s);
    s = looked(s);
    expect(s).toMatchObject({ phase: 'play', seat: 0 });
    expect(looked(s)).toBe(s);
    expect(allFound(s)).toBe(false);
    s = toggleFound(s, 1);
    expect(s.found).toEqual([false, true, false]);
    expect(allFound(s)).toBe(false);
    expect(allFound([0, 2].reduce(toggleFound, s))).toBe(true);
    expect(toggleFound(s, 1).found).toEqual([false, false, false]);
    s = reveal(s);
    expect(s.phase).toBe('reveal');
    expect(isValidState(json(s))).toBe(true);
    expect(allFound(fresh())).toBe(false);
  });
  it('shows a person only the own figure, or all but the own', () => {
    const names = people(4);
    expect(visibleTo({ way: 'secret', names }, 2)).toEqual([2]);
    expect(visibleTo({ way: 'guess', names }, 2)).toEqual([0, 1, 3]);
  });
});

describe('isValidState', () => {
  const good = toPlay(start(fresh(3), ALL));
  const bad = (change: Record<string, unknown>) => isValidState(json({ ...good, ...change }));
  it('takes what the rules make', () => {
    for (const s of [fresh(), start(fresh(), ALL), good, reveal(good)]) expect(isValidState(json(s))).toBe(true);
  });
  it('takes nothing else', () => {
    const f = good.figures[0]!;
    const rest = good.figures.slice(1);
    const wrong: Record<string, unknown>[] = [
      { v: 2 }, { phase: 'x' }, { way: 'x' }, { easy: 1 }, { rng: -1 }, { kinds: [] }, { kinds: ['x'] }, { kinds: ['jobs', 'jobs'] },
      { names: ['a'] }, { names: ['a', 'a', 'b'] }, { names: people(13) }, { used: 'x' }, { used: ['A b'] }, { used: ['a', 'a'] },
      { used: Array.from({ length: USED_MAX + 1 }, (_, i) => `f${i}`) }, { figures: rest }, { figures: [rest[0], ...rest] },
      { figures: [{ ...f, id: 'No!' }, ...rest] }, { figures: [{ ...f, id: `${f.id}!` }, ...rest] }, { figures: [{ ...f, name: '' }, ...rest] }, { figures: [{ ...f, name: 5 }, ...rest] },
      { figures: [{ ...f, name: 'x'.repeat(81) }, ...rest] }, { figures: [{ ...f, hint: undefined }, ...rest] }, { figures: [{ ...f, hint: 'x'.repeat(301) }, ...rest] },
      { figures: [null, ...rest] }, { found: [true] }, { found: [1, 0, 0] }, { seat: 1 }, { seat: -1 }, { phase: 'setup' }, { phase: 'deal', seat: 3 }
    ];
    for (const change of wrong) expect(bad(change), JSON.stringify(change).slice(0, 80)).toBe(false);
    expect(bad({ phase: 'deal', seat: 2 })).toBe(true);
    expect(bad({ figures: [{ ...f, name: 'x'.repeat(80), hint: 'x'.repeat(300) }, ...rest] })).toBe(true);
  });
  it('never throws', () => {
    fc.assert(fc.property(fc.anything(), fc.constantFrom(...Object.keys(good)), (junk, key) => {
      expect(() => isValidState(junk)).not.toThrow();
      expect(() => isValidState({ ...good, [key]: junk })).not.toThrow();
    }));
  });
});

describe('the phone on the forehead', () => {
  const begin = (n = 4) => start(fresh(n, 7, { way: 'front', kinds: DEFAULT_KINDS, easy: false }), ALL);
  it('needs no dealing, and goes from one to the next who is not guessed yet', () => {
    let s = begin();
    expect(s).toMatchObject({ phase: 'play', seat: 0, found: [false, false, false, false] });
    s = passOn(s, false);
    s = passOn(s, true);
    expect(s).toMatchObject({ seat: 2, found: [false, true, false, false] });
    s = passOn(passOn(s, true), false);
    expect(s).toMatchObject({ seat: 0, found: [false, true, true, false] });
    s = passOn(s, false);
    expect(s.seat).toBe(3);
    expect(isValidState(s)).toBe(true);
    s = passOn(s, true);
    expect([s.seat, onward(s)]).toEqual([0, 0]);
    s = passOn(s, true);
    expect(allFound(s)).toBe(true);
    expect(reveal(passOn(begin(), false))).toMatchObject({ phase: 'reveal', seat: 0 });
  });
  it('gives another figure to the one whose turn it is, and to nobody else', () => {
    const s = passOn(begin(), false);
    const next = swap(s, ALL);
    expect(next.figures.map((f, i) => f.id !== s.figures[i]!.id)).toEqual([false, true, false, false]);
  });
  it('is not mixed up with the other ways', () => {
    const other = { ...begin(), way: 'guess' as const };
    expect(passOn(other, true)).toBe(other);
    expect(swap(other, ALL)).toBe(other);
    expect(isValidState({ ...other, seat: 2 })).toBe(false);
    expect(isValidState({ ...begin(), seat: 4 })).toBe(false);
  });
});
