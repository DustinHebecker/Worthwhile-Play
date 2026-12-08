import { describe, expect, it } from 'vitest';
import { initialState } from '../src';
import { abstractOf, explore, keyOf, moves, readClues, type AState, type Move } from '../src/check';
import { ec } from './eras';
import { C } from './fixture';
import { SC } from './station';

/**
 * The checker's speed-ups (design § 8.3, "checker performance") are exact: these tests hold the new parts to the
 * definitions they replace. check-reports.test.ts pins the whole reports.
 */

/** `keyOf` as first written: one JSON array, every list copied and sorted. */
const referenceKeyOf = (s: AState, read?: ReadonlySet<string>): string => {
  const set = (xs: readonly string[]): string[] => [...xs].sort();
  return JSON.stringify([
    s.scene,
    Object.keys(s.flags).sort().map((f) => [f, s.flags[f]]),
    set(s.items),
    set(s.used),
    set(read ? s.clues.filter((x) => read.has(x)) : s.clues),
    set(s.visited),
    set(s.goalsDone),
    s.dialogue && [s.dialogue.id, s.dialogue.node],
    s.chapter,
    s.ended,
    Object.keys(s.stages).sort().map((r) => [r, s.stages[r]]),
    s.room && [s.room.id, ...[s.room.objects, s.room.effects, s.room.history].map((rec) => Object.keys(rec).sort().map((k) => [k, rec[k]]))]
  ]);
};

describe('checker speed: keys', () => {
  it('keyOf writes exactly the key it wrote before, for interpreter states (frozen lists) and copies (plain lists)', () => {
    for (const c of [C(), SC, ec()]) {
      const read = readClues(c);
      const x = explore(c, 10_000);
      expect(x.truncated).toBe(false);
      for (const s of x.states) {
        const plain = structuredClone(s);
        for (const t of [s, plain]) {
          expect(keyOf(t)).toBe(referenceKeyOf(t));
          expect(keyOf(t, read)).toBe(referenceKeyOf(t, read));
        }
      }
    }
  });

  it('the clue cache is per set of read clues', () => {
    const s = explore(C(), 10_000).states.find((t) => t.clues.length > 1) as AState;
    const [first] = s.clues as [string];
    expect(keyOf(s, new Set([first]))).toBe(referenceKeyOf(s, new Set([first])));
    expect(keyOf(s, new Set())).toBe(referenceKeyOf(s, new Set()));
    expect(keyOf(s, new Set([first]))).not.toBe(keyOf(s, new Set()));
  });

  it('writes undefined parts as null, as JSON arrays do', () => {
    const s = { ...abstractOf(initialState(C(), 1)), ended: undefined, chapter: undefined } as unknown as AState;
    expect(keyOf(s)).toBe(referenceKeyOf(s));
    expect(keyOf({ ...s, room: undefined } as unknown as AState)).toBe(referenceKeyOf({ ...s, room: undefined } as unknown as AState));
  });

  it('the interpreter never writes into a list: states it makes have frozen lists, and its input is left alone', () => {
    const start = abstractOf(initialState(C(), 1));
    const before = referenceKeyOf(start);
    const x = explore(C(), 10_000);
    for (const s of x.states.slice(0, 50)) {
      for (const list of [s.items, s.used, s.clues, s.visited, s.goalsDone]) expect(Object.isFrozen(list)).toBe(true);
    }
    for (const m of moves(C(), start)) expect(Object.isFrozen(m.next.visited)).toBe(true);
    expect(referenceKeyOf(start)).toBe(before);
    expect(Object.isFrozen(start.items)).toBe(false);
  });
});

describe('checker speed: waits', () => {
  it('in a time room every wait of 1 … 24 beats is a move, each passing as many beats as the run lasts', () => {
    const x = explore(SC, 10_000);
    const inRoom = x.states.filter((s) => s.room !== null).slice(0, 40);
    expect(inRoom.length).toBeGreaterThan(0);
    for (const s of inRoom) {
      const w = moves(SC, s).filter((m) => m.action.a === 'wait');
      expect(w.map((m) => (m.action as { beats: number }).beats)).toEqual(Array.from({ length: 24 }, (_, n) => n + 1));
      // A run goes on beat by beat until it ends; from then on, longer waits change nothing.
      for (let n = 1; n < w.length; n++) {
        const [a, b] = [w[n - 1] as Move, w[n] as Move];
        if (a.beats < n) {
          expect(b.beats).toBe(a.beats);
          expect(keyOf(b.next)).toBe(keyOf(a.next));
          expect(b.fired).toEqual(a.fired);
        } else expect(b.beats - a.beats).toBeLessThanOrEqual(1);
      }
      // Every wait is its own state: settling one copy does not touch another.
      expect(new Set(w.map((m) => m.next)).size).toBe(24);
    }
  });
});
