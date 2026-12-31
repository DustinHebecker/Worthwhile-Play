import { createRng } from '@wp/game-core';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { closeness, current, drawScale, giverOf, isLast, isValidState, looked, MIDDLE, next, place, PLACES, readChoices, readUsed, setup, start, swap, turnsInAll, uncover, USED_MAX, type BetweenState, type Choices, type Scale } from '../src/rules';

const ALL: Scale[] = Array.from({ length: 30 }, (_, i) => ({ id: `s${i + 1}`, low: `low ${i}`, high: `high ${i}`, easy: i < 15 }));
const people = (n: number) => Array.from({ length: n }, (_, i) => `P${i + 1}`);
const fresh = (o: { n?: number; seed?: number; used?: string[] } & Partial<Choices> = {}) => setup(o.seed ?? 1, people(o.n ?? 3), { twice: o.twice ?? false, easy: o.easy ?? false }, o.used ?? []);
const json = (v: unknown) => JSON.parse(JSON.stringify(v)) as unknown;
const turn = (s: BetweenState, guess = 3) => uncover(place(looked(s), guess));
/** All states of a whole game. */
function play(s: BetweenState): BetweenState[] {
  const states = [s];
  const add = (x: BetweenState) => (states.push(x), x);
  s = add(start(s, ALL));
  // Bounded, so that a mistake in the rules fails here instead of running for ever.
  for (let i = 0; i < 24 && s.phase !== 'end'; i++) {
    s = add(looked(s));
    s = add(place(s, states.length % PLACES));
    s = add(uncover(s));
    s = add(next(s, ALL));
  }
  return states;
}
const someGame = fc.record({ n: fc.integer({ min: 2, max: 12 }), seed: fc.nat(), twice: fc.boolean(), easy: fc.boolean() });

describe('what is read from the device', () => {
  it('is not trusted', () => {
    for (const junk of [null, 'x', [], {}, { twice: 1, easy: 'yes' }]) expect(readChoices(junk)).toEqual({ twice: false, easy: false });
    expect(readChoices({ twice: true, easy: true })).toEqual({ twice: true, easy: true });
    expect(readUsed('x')).toEqual([]);
    expect(readUsed(['s1', 's1', 1, 'x1', 'xs1', 's', 's1000', 's12x', 's12'])).toEqual(['s1', 's12']);
    const many = Array.from({ length: USED_MAX + 2 }, (_, i) => `s${i}`);
    expect(readUsed(many)).toEqual(many.slice(2));
  });
});

describe('a game', () => {
  it('gives everybody one turn or two, in the order of the table', () => {
    fc.assert(fc.property(someGame, (o) => {
      const states = play(fresh(o));
      const end = states.at(-1)!;
      expect(end.turns).toHaveLength(o.n * (o.twice ? 2 : 1));
      expect(turnsInAll(end)).toBe(end.turns.length);
      const givers = end.turns.map((_, i) => giverOf(end, i));
      for (let i = 0; i < o.n; i++) expect(givers.filter((g) => g === i)).toHaveLength(o.twice ? 2 : 1);
      expect(givers.slice(0, o.n)).toEqual(people(o.n).map((_, i) => i));
      for (const s of states) expect(isValidState(json(s)), s.phase).toBe(true);
      if (o.easy) expect(end.turns.every((t) => ALL.find((a) => a.id === t.ends.id)!.easy)).toBe(true);
      const ids = end.turns.map((t) => t.ends.id);
      if (ids.length <= (o.easy ? 15 : 30)) expect(new Set(ids).size).toBe(ids.length);
    }));
  });
  it('is the same for the same seed', () => {
    expect(play(fresh({ seed: 4 }))).toEqual(play(fresh({ seed: 4 })));
    expect(new Set(Array.from({ length: 20 }, (_, seed) => current(start(fresh({ seed }), ALL)).ends.id)).size).toBeGreaterThan(8);
  });
  it('goes only forward, step by step', () => {
    const s0 = fresh();
    expect([looked(s0), place(s0, 1), uncover(s0), next(s0, ALL), swap(s0, ALL)]).toEqual([s0, s0, s0, s0, s0]);
    const s1 = start(s0, ALL);
    expect(s1.phase).toBe('look');
    expect(current(s1).guess).toBe(MIDDLE);
    // As many places on one side as on the other.
    expect(MIDDLE).toBe(PLACES - 1 - MIDDLE);
    expect([start(s1, ALL), place(s1, 1), uncover(s1), next(s1, ALL)]).toEqual([s1, s1, s1, s1]);
    const s2 = looked(s1);
    expect(s2.phase).toBe('place');
    expect([start(s2, ALL), swap(s2, ALL), looked(s2), next(s2, ALL)]).toEqual([s2, s2, s2, s2]);
    const s3 = uncover(place(s2, 0));
    expect(s3.phase).toBe('shown');
    expect(current(s3).guess).toBe(0);
    expect([place(s3, 5), uncover(s3), swap(s3, ALL)]).toEqual([s3, s3, s3]);
    expect(isLast(s3)).toBe(false);
    const s4 = next(s3, ALL);
    expect(s4).toMatchObject({ phase: 'look' });
    expect(s4.turns).toHaveLength(2);
    expect(s4.turns[0]).toEqual(current(s3));
    const last = turn(next(turn(s4), ALL));
    expect(isLast(last)).toBe(true);
    expect(next(last, ALL)).toEqual({ ...last, phase: 'end' });
  });
  it('puts the guess only on places that exist', () => {
    const s = looked(start(fresh(), ALL));
    for (const wrong of [-1, PLACES, 1.5, Number.NaN, MIDDLE]) expect(place(s, wrong)).toBe(s);
    expect(current(place(s, PLACES - 1))).toEqual({ ...current(s), guess: PLACES - 1 });
  });
});

describe('dealing', () => {
  it('puts the mark on every place equally often', () => {
    const count = new Array<number>(PLACES).fill(0);
    const rounds = 21000;
    for (let seed = 0; seed < rounds; seed++) count[current(start(fresh({ seed }), ALL)).mark]! += 1;
    for (const c of count) expect(Math.abs(c - rounds / PLACES)).toBeLessThan(150);
  });
  it('repeats nothing as long as there is something new, then takes the oldest', () => {
    const pool = ALL.slice(0, 6);
    let used: string[] = [];
    const seen: string[] = [];
    for (let i = 0; i < 12; i++) {
      const s = start(fresh({ seed: i, used }), pool);
      seen.push(current(s).ends.id);
      used = [...s.used];
    }
    expect(new Set(seen.slice(0, 6)).size).toBe(6);
    expect(seen.slice(6)).toEqual(seen.slice(0, 6));
    expect(drawScale(ALL, true, ALL.slice(0, 14).map((s) => s.id), createRng(1)).id).toBe('s15');
  });
  it('remembers no more than it may', () => {
    const old = Array.from({ length: USED_MAX }, (_, i) => `s${i + 100}`);
    const s = start(fresh({ used: old }), ALL);
    expect(s.used).toHaveLength(USED_MAX);
    expect(s.used.at(-1)).toBe(current(s).ends.id);
    expect(s.used[0]).toBe('s101');
  });
  it('changes the opposites and the mark on a swap, not the turn', () => {
    const s = next(turn(start(fresh(), ALL)), ALL);
    const marks = new Set<number>();
    let t = s;
    for (let i = 0; i < 8; i++) {
      const before = t;
      t = swap(t, ALL);
      marks.add(current(t).mark);
      expect(before.used).not.toContain(current(t).ends.id);
      expect(t.turns).toHaveLength(2);
      expect(t.turns[0]).toEqual(s.turns[0]);
      expect(t.phase).toBe('look');
    }
    expect(marks.size).toBeGreaterThan(3);
    const third = next(turn(t), ALL);
    expect(swap(third, ALL).turns.slice(0, 2)).toEqual(third.turns.slice(0, 2));
    expect(Object.keys(current(t).ends).sort()).toEqual(['high', 'id', 'low']);
  });
});

describe('closeness', () => {
  it('has four steps, the same on both sides', () => {
    const steps = [0, 1, 1, 2, 2, 2, 3, 3];
    steps.forEach((c, d) => {
      expect(closeness({ mark: 10, guess: 10 + d }), String(d)).toBe(c);
      expect(closeness({ mark: 10, guess: 10 - d }), String(-d)).toBe(c);
    });
    expect(closeness({ mark: 0, guess: PLACES - 1 })).toBe(3);
  });
});

describe('isValidState', () => {
  const good = turn(start(fresh(), ALL));
  const check = (change: Record<string, unknown>) => isValidState(json({ ...good, ...change }));
  it('takes nothing that the rules cannot make', () => {
    const t = current(good);
    const four = [t, t, t, t];
    const wrong: Record<string, unknown>[] = [
      { v: 2 }, { phase: 'x' }, { twice: 1 }, { easy: null }, { rng: -1 }, { names: ['a'] }, { names: ['a', 'a'] }, { names: people(13) }, { used: 'x' }, { used: ['x'] }, { used: ['s1', 's1'] },
      { used: Array.from({ length: USED_MAX + 1 }, (_, i) => `s${i}`) }, { turns: 'x' }, { turns: [] }, { turns: four }, { phase: 'setup' }, { phase: 'end' }, { turns: [null] },
      { turns: [{ ...t, ends: null }] }, { turns: [{ ...t, mark: 21 }] }, { turns: [{ ...t, mark: -1 }] }, { turns: [{ ...t, guess: 21 }] }, { turns: [{ ...t, guess: null }] },
      { turns: [{ ...t, ends: { ...t.ends, id: 'x' } }] }, { turns: [{ ...t, ends: { ...t.ends, low: '' } }] }, { turns: [{ ...t, ends: { ...t.ends, high: 7 } }] }, { turns: [{ ...t, ends: { ...t.ends, high: 'x'.repeat(81) } }] }
    ];
    for (const change of wrong) expect(check(change), JSON.stringify(change).slice(0, 90)).toBe(false);
    expect(check({ turns: four.slice(1) })).toBe(true);
    expect(check({ turns: four, twice: true })).toBe(true);
    expect(check({ phase: 'end', turns: four.slice(1) })).toBe(true);
    expect(check({ turns: [{ ...t, ends: { ...t.ends, low: 'x'.repeat(80) } }], used: Array.from({ length: USED_MAX }, (_, i) => `s${i}`) })).toBe(true);
  });
  it('never throws', () => {
    fc.assert(fc.property(fc.anything(), fc.constantFrom(...Object.keys(good)), (junk, key) => {
      expect(() => isValidState(junk)).not.toThrow();
      expect(() => isValidState({ ...good, [key]: junk })).not.toThrow();
    }));
  });
});
