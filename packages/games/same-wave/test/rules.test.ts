import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { again, closeness, closeTurns, isValidState, MARK_MAX, MARK_MIN, move, next, nextSeat, ready, seatOf, setup, start, swap, TIMES, totalTurns, uncover, type SameWaveState } from '../src/rules';
import { ALL_SCALES, CHOICES, KINDS, SCALES, scalesOf } from '../src/scales';

const NAMES = ['Anna', 'Ben', 'Cleo'];
const begin = (seed = 1, o: Partial<Pick<SameWaveState, 'names' | 'times' | 'kinds' | 'recent'>> = {}) => start({ ...setup(seed), names: NAMES, ...o });
const playTurn = (s: SameWaveState, place = 50) => next(uncover(move(ready(s), place)));
const playAll = (s: SameWaveState, place = 50) => {
  while (s.phase !== 'end') s = playTurn(s, place);
  return s;
};
/** Any state that play can lead to, by random moves (legal or not). */
const played = fc
  .record({
    seed: fc.nat(),
    people: fc.integer({ min: 2, max: 12 }),
    times: fc.constantFrom(...TIMES),
    kinds: fc.constantFrom(...CHOICES),
    moves: fc.array(fc.oneof(fc.constantFrom('start', 'swap', 'ready', 'uncover', 'next', 'again'), fc.integer({ min: -20, max: 120 })), { maxLength: 90 })
  })
  .map(({ seed, people, times, kinds, moves }) => {
    let s: SameWaveState = { ...setup(seed), names: Array.from({ length: people }, (_, i) => `P${i}`), times, kinds };
    const steps = { start, swap, ready, uncover, next, again: (x: SameWaveState) => again(x, seed + 1) };
    for (const m of moves) s = typeof m === 'number' ? move(s, m) : steps[m as keyof typeof steps](s);
    return s;
  });

describe('scales', () => {
  it('are at least 80, all different, and each kind is enough for an evening', () => {
    expect(ALL_SCALES.length).toBeGreaterThanOrEqual(80);
    expect(new Set(ALL_SCALES).size).toBe(ALL_SCALES.length);
    for (const kind of KINDS) expect(SCALES[kind].length, kind).toBeGreaterThanOrEqual(24);
    expect(scalesOf('all')).toEqual(ALL_SCALES);
    expect(scalesOf('easy')).toEqual(SCALES.easy);
  });
});

describe('one turn', () => {
  it('starts with the first person, a scale, a mark and the flag in the middle', () => {
    const s = begin();
    expect(s).toMatchObject({ phase: 'guide', turn: 0, place: 50, swapped: false, results: [] });
    expect(scalesOf('all')).toContain(s.scale);
    expect(s.recent).toEqual([s.scale]);
    expect(seatOf(s)).toBe(0);
    expect(totalTurns(s)).toBe(3);
  });
  it('gives another scale and mark once', () => {
    const s = begin();
    const other = swap(s);
    expect(other.scale).not.toBe(s.scale);
    expect(other).toMatchObject({ swapped: true, phase: 'guide', turn: 0, recent: [s.scale, other.scale] });
    expect(swap(other)).toBe(other);
    // The next person may do so again.
    expect(playTurn(other).swapped).toBe(false);
  });
  it('lets anybody move the flag only while guessing, in whole steps on the line', () => {
    const s = begin();
    expect(move(s, 20)).toBe(s);
    const g = ready(s);
    expect(g.phase).toBe('guess');
    expect(move(g, 20.4).place).toBe(20);
    expect(move(g, -3).place).toBe(0);
    expect(move(g, 300).place).toBe(100);
    expect(move(g, Number.NaN)).toBe(g);
    expect(move(g, g.place)).toBe(g);
    expect(swap(g)).toBe(g);
  });
  it('uncovers once, keeps how close it was, and goes on to the next person', () => {
    const g = ready(begin());
    const shown = uncover(move(g, g.mark as number));
    expect(shown).toMatchObject({ phase: 'shown', results: ['very'], turn: 0 });
    expect(uncover(shown)).toBe(shown);
    expect(move(shown, 3)).toBe(shown);
    expect(nextSeat(shown)).toBe(1);
    const b = next(shown);
    expect(b).toMatchObject({ phase: 'guide', turn: 1, place: 50 });
    expect(b.scale).not.toBe(shown.scale);
    expect(seatOf(b)).toBe(1);
  });
  it('tells the distance in three words, the same on both sides', () => {
    expect([0, 7, 8, 18, 19, 90].map((d) => closeness(d, 0))).toEqual(['very', 'very', 'near', 'near', 'far', 'far']);
    fc.assert(fc.property(fc.integer({ min: 0, max: 100 }), fc.integer({ min: 0, max: 100 }), (a, b) => closeness(a, b) === closeness(b, a)));
  });
  it('does nothing where it does not belong', () => {
    const s = setup(4);
    for (const step of [swap, ready, uncover, next]) expect(step(s)).toBe(s);
    expect(move(s, 4)).toBe(s);
    const g = begin();
    expect(start(g)).toBe(g);
    expect(uncover(g)).toBe(g);
    expect(next(g)).toBe(g);
    expect(again(g, 2)).toBe(g);
  });
});

describe('a round', () => {
  it('gives everybody the same number of turns, then ends', () => {
    fc.assert(
      fc.property(fc.nat(), fc.integer({ min: 2, max: 12 }), fc.constantFrom(...TIMES), (seed, people, times) => {
        let s = begin(seed, { names: Array.from({ length: people }, (_, i) => `P${i}`), times });
        const seats: number[] = [];
        while (s.phase !== 'end') {
          seats.push(seatOf(s));
          s = playTurn(s);
        }
        for (let seat = 0; seat < people; seat++) expect(seats.filter((x) => x === seat)).toHaveLength(times);
        expect(s.results).toHaveLength(people * times);
        expect(closeTurns(s)).toBe(s.results.filter((r) => r !== 'far').length);
      }),
      { numRuns: 40 }
    );
  });
  it('knows that nobody is next after the last turn', () => {
    let s = begin(3, { names: ['A', 'B'] });
    s = playTurn(s);
    const last = uncover(ready(s));
    expect(nextSeat(last)).toBeNull();
    expect(next(last).phase).toBe('end');
  });
  it('goes on with the same people and choices in one step, with new scales', () => {
    const end = playAll(begin(5, { times: 2, kinds: 'odd' }));
    const s = again(end, 99);
    expect(s).toMatchObject({ phase: 'guide', names: NAMES, times: 2, kinds: 'odd', turn: 0, results: [], place: 50, swapped: false });
    expect(end.recent).not.toContain(s.scale);
  });
});

describe('which scale comes', () => {
  it('is one of the chosen kind, and none comes again while there are others', () => {
    fc.assert(
      fc.property(fc.nat(), fc.constantFrom(...CHOICES), (seed, kinds) => {
        const pool = scalesOf(kinds);
        let s = begin(seed, { kinds });
        const seen = [s.scale];
        while (seen.length < pool.length) {
          s = s.phase === 'end' ? again(s, seed + seen.length) : s;
          if (s.scale !== seen.at(-1)) seen.push(s.scale);
          s = playTurn(s);
        }
        expect(new Set(seen).size).toBe(pool.length);
        for (const id of seen) expect(pool).toContain(id);
      }),
      { numRuns: 30 }
    );
  });
  it('when all have been there, one of those longest ago', () => {
    const recent = [...SCALES.easy];
    for (let seed = 0; seed < 60; seed++) {
      const s = begin(seed, { kinds: 'easy', recent });
      expect(recent.indexOf(s.scale as (typeof recent)[number])).toBeLessThan(recent.length / 2);
      expect(s.recent.at(-1)).toBe(s.scale);
      expect(new Set(s.recent).size).toBe(s.recent.length);
    }
  });
  it('drops junk from what the device remembers', () => {
    expect(setup(1, { recent: ['cold-hot', 'nope', 3, 'cold-hot', null, 'hat'] }).recent).toEqual(['cold-hot', 'hat']);
    expect(setup(1, { recent: 'junk', times: 9, kinds: 'zzz' })).toMatchObject({ recent: [], times: 1, kinds: 'all' });
    expect(setup(1, { times: 2, kinds: 'easy' })).toMatchObject({ times: 2, kinds: 'easy' });
  });
});

describe('the mark', () => {
  it('comes from the seed, never lies at the very ends, and everywhere else equally often', () => {
    const counts = new Array<number>(9).fill(0);
    const N = 9000;
    let low = 100;
    let high = 0;
    for (let seed = 0; seed < N; seed++) {
      const mark = begin(seed * 7919).mark as number;
      low = Math.min(low, mark);
      high = Math.max(high, mark);
      const bin = Math.min(8, Math.floor(((mark - MARK_MIN) / (MARK_MAX - MARK_MIN + 1)) * 9));
      counts[bin] = (counts[bin] as number) + 1;
    }
    expect([low, high]).toEqual([MARK_MIN, MARK_MAX]);
    expect(MARK_MIN).toBeGreaterThan(0);
    expect(100 - MARK_MAX).toBe(MARK_MIN);
    for (const c of counts) expect(Math.abs(c - N / 9)).toBeLessThan(N / 9 / 5);
    expect(begin(77)).toEqual(begin(77));
  });
});

describe('saves', () => {
  it('everything play can lead to is plain JSON and valid', () => {
    fc.assert(
      fc.property(played, (s) => {
        const copy = JSON.parse(JSON.stringify(s)) as unknown;
        expect(copy).toEqual(s);
        expect(isValidState(copy)).toBe(true);
      }),
      { numRuns: 300 }
    );
  });
  it('one wrong field is found', () => {
    const shown = uncover(ready(begin()));
    const wrong: Record<string, unknown[]> = {
      seed: [-1, 1.5, 'x'], rng: [null, -1], phase: ['zzz', undefined], names: [[], ['A'], ['A', 'A'], 'AB', Array.from({ length: 13 }, (_, i) => `${i}`)],
      times: [0, 4, '1'], kinds: ['zzz', null, 'toString'], turn: [-1, 3, 1], scale: ['nope', null, 'constructor'], mark: [0, 100, null, 50.5], place: [-1, 101, null],
      swapped: [1, undefined], results: [[], ['very', 'very'], ['x'], null], recent: [[], ['nope'], [shown.scale, shown.scale], null]
    };
    expect(isValidState(shown)).toBe(true);
    for (const [key, values] of Object.entries(wrong)) for (const v of values) expect(isValidState({ ...shown, [key]: v }), `${key}: ${JSON.stringify(v)}`).toBe(false);
    // What was told at the uncovering must fit the two places.
    expect(isValidState({ ...shown, results: [shown.results[0] === 'far' ? 'very' : 'far'] })).toBe(false);
    // Before the start there is nothing to know.
    expect(isValidState({ ...setup(1), scale: 'hat', mark: 40 })).toBe(false);
    // A scale of another kind than chosen.
    expect(isValidState({ ...begin(1, { kinds: 'easy' }), scale: 'hat', recent: ['hat'] })).toBe(false);
  });
  it('never throws', () => {
    fc.assert(fc.property(fc.anything(), (v) => typeof isValidState(v) === 'boolean'));
    fc.assert(fc.property(played, fc.string(), fc.anything(), (s, key, v) => typeof isValidState({ ...s, [key]: v }) === 'boolean'));
  });
});
