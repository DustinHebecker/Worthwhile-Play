import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { initialState } from '../src';
import { abstractOf, checkAdventure, explore, keyOf, moves, readClues, type AState, type Move } from '../src/check';
import { forwardCheck, sameModuloLater } from '../src/check/forward';
import { identities } from '../src/check/interpret';
import { ec, ERAS } from './eras';
import { C } from './fixture';
import { SC, STATION } from './station';
import { twin } from './twin';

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

describe('checker speed: identities', () => {
  it('two states have the same identity exactly when they have the same key — shared parts and plain copies alike', () => {
    for (const c of [C(), SC, ec()]) {
      for (const read of [undefined, readClues(c)]) {
        const idOf = identities(c, read);
        const byKey = new Map<string, string>();
        const byId = new Map<string, string>();
        const states = explore(c, 10_000).states;
        for (const s of states) {
          // The same state with its lists in another order and its records rebuilt backwards: the same key.
          const back = <V>(r: Record<string, V>): Record<string, V> => Object.fromEntries(Object.entries(r).reverse());
          const copy = structuredClone(s);
          const turned: AState = { ...copy, flags: back(copy.flags), stages: back(copy.stages), items: copy.items.reverse(), visited: copy.visited.reverse(), room: copy.room && { ...copy.room, objects: back(copy.room.objects), effects: back(copy.room.effects), history: back(copy.room.history) } };
          for (const t of [s, structuredClone(s), turned]) {
            const [k, id] = [keyOf(t, read), idOf(t)];
            expect(byKey.get(k) ?? id).toBe(id);
            expect(byId.get(id) ?? k).toBe(k);
            byKey.set(k, id);
            byId.set(id, k);
          }
        }
        expect(byId.size).toBe(byKey.size);
      }
    }
  });

  it('every part of a room counts: position, effect, memory, and entries of objects the room does not have', () => {
    const s = structuredClone(explore(SC, 10_000).states.find((t) => t.room !== null && Object.keys(t.room.history).length > 0) as AState);
    const r = s.room as NonNullable<AState['room']>;
    const [obj] = Object.keys(r.objects) as [string];
    const [hist] = Object.keys(r.history) as [string];
    const variant = (change: (x: NonNullable<AState['room']>) => void): AState => {
      const t = structuredClone(s);
      change(t.room as NonNullable<AState['room']>);
      return t;
    };
    const variants = [
      s,
      variant((x) => (x.objects[obj] = 99)),
      variant((x) => (x.effects[obj] = 'hold')),
      variant((x) => (x.effects[obj] = 'slow')),
      variant((x) => (x.history[hist] = [1, 2])),
      variant((x) => (x.history[hist] = [12])),
      variant((x) => delete x.history[hist]),
      variant((x) => (x.objects['ghost'] = 1)),
      variant((x) => (x.effects['ghost'] = 'hold')),
      variant((x) => (x.history['ghost'] = [1])),
      variant((x) => delete x.objects[obj])
    ];
    const idOf = identities(SC);
    expect(new Set(variants.map((t) => keyOf(t))).size).toBe(variants.length);
    expect(new Set(variants.map(idOf)).size).toBe(variants.length);
  });
});

describe('checker speed: settling', () => {
  it('a state whose parts are shared gives exactly the moves of a plain copy, which settles every move in full', () => {
    const plain = (m: Move) => ({ ...m, next: keyOf(m.next) });
    for (const c of [C(), SC, ec()]) for (const s of explore(c, 10_000).states) expect(moves(c, s).map(plain)).toEqual(moves(c, structuredClone(s)).map(plain));
  });

  it('a state with something left to fire (a reset copy, say) still fires it on every move', () => {
    // A goal already reached but not noted: every move notes it, also one that changes the room only.
    const s = explore(SC, 10_000).states.find((t) => t.room !== null && t.goalsDone.length > 0) as AState;
    const unnoted: AState = { ...s, goalsDone: Object.freeze([]) as unknown as string[] };
    const ms = moves(SC, unnoted);
    expect(ms.length).toBeGreaterThan(0);
    for (const m of ms) expect(m.next.goalsDone.length).toBeGreaterThan(0);
  });

  it('records are never written to: a move that sets a flag or solves a stage leaves the state it started in alone', () => {
    for (const s of explore(SC, 10_000).states) {
      expect([Object.isFrozen(s.flags), Object.isFrozen(s.stages)]).toEqual([true, true]);
    }
    const start = abstractOf(initialState(SC, 1));
    const before = referenceKeyOf(start);
    moves(SC, start);
    expect(referenceKeyOf(start)).toBe(before);
    expect(Object.isFrozen(start.flags)).toBe(false);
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

describe('checker speed: P13 inside the exploration', () => {
  const c = ec();
  const x = explore(c, 10_000);
  /** A past state holding the later fact `console-on`. */
  const index = x.states.findIndex((s) => s.scene === 'hall-past' && s.flags['console-on'] === 1);
  const s = x.states[index] as AState;
  const later = { flagSet: new Set(['console-on']), roomSet: new Set<string>(['planter']) };

  it('a state without later-era facts is not interpreted again; one with them is compared with its reset copy', () => {
    const f = forwardCheck(c);
    // In the latest era nothing is later.
    const fresh = x.states.findIndex((t) => (c.sceneEra.get(t.scene) ?? -1) === (ERAS.eras?.length ?? 0) - 1);
    expect(fresh).toBeGreaterThanOrEqual(0);
    // Moves that do not match the state at all: reported only where the state holds a later fact.
    f.visit(fresh, x.states[fresh] as AState, []);
    expect(f.result()).toEqual({ count: 0, first: -1, compared: 0, inOrder: 0 });
    f.visit(index, s, []);
    f.visit(index + 1, s, []);
    expect(f.result()).toEqual({ count: 2, first: index, compared: 2, inOrder: 0 });
  });

  it('the same moves in another order are the same (the exact multiset comparison decides)', () => {
    const f = forwardCheck(c);
    const ms = moves(c, s);
    expect(ms.length).toBeGreaterThan(1);
    f.visit(index, s, [...ms].reverse());
    expect(f.result()).toEqual({ count: 0, first: -1, compared: 1, inOrder: 0 });
    f.visit(index, s, ms);
    // The state's own moves come in the reset copy's order: the ordered comparison decides alone.
    expect(f.result()).toEqual({ count: 0, first: -1, compared: 2, inOrder: 1 });
  });

  it('a move that differs in its action, texts or target, or a missing move, is a difference', () => {
    const ms = moves(c, s);
    const target = ms.findIndex((m) => (c.sceneEra.get(m.next.scene) ?? -1) <= (c.sceneEra.get(s.scene) ?? -1));
    expect(target).toBeGreaterThanOrEqual(0);
    const m = ms[target] as Move;
    const variants: Move[][] = [
      ms.slice(1),
      ms.map((n, k) => (k === target ? { ...m, action: { a: 'wait', beats: 99 } } : n)),
      ms.map((n, k) => (k === target ? { ...m, fired: [...m.fired, 'x'] } : n)),
      ms.map((n, k) => (k === target ? { ...m, next: { ...m.next, chapter: m.next.chapter + 1 } } : n))
    ];
    for (const v of variants) {
      const f = forwardCheck(c);
      f.visit(index, s, v);
      expect(f.result()).toMatchObject({ count: 1, compared: 1, inOrder: 0 });
    }
  });

  it('a move into a later era counts by its action only', () => {
    const eraOf = (scene: string): number => c.sceneEra.get(scene) ?? -1;
    const forward = (t: AState): boolean => moves(c, t).some((m) => eraOf(m.next.scene) > eraOf(t.scene));
    const t = x.states.find((u) => u.flags['console-on'] === 1 && eraOf(u.scene) === 0 && forward(u)) as AState;
    expect(t).toBeDefined();
    const ms = moves(c, t);
    const ahead = (m: Move): boolean => eraOf(m.next.scene) > eraOf(t.scene);
    const f = forwardCheck(c);
    f.visit(0, t, ms.map((m) => (ahead(m) ? { ...m, fired: [...m.fired, 'other'], next: { ...m.next, chapter: 9 } } : m)));
    expect(f.result()).toMatchObject({ count: 0, inOrder: 1 });
    const g = forwardCheck(c);
    g.visit(0, t, ms.map((m) => (ahead(m) ? { ...m, action: { a: 'wait', beats: 99 } } : m)));
    expect(g.result().count).toBe(1);
  });

  it('sameModuloLater agrees with comparing the keys of the reset copies, on pairs of explored states', () => {
    const strip = (t: AState): AState => {
      const flags = { ...t.flags };
      const stages = { ...t.stages };
      delete flags['console-on'];
      delete stages.planter;
      return { ...t, flags, stages };
    };
    const states = [...x.states, ...explore(SC, 10_000).states.slice(0, 200)];
    fc.assert(
      fc.property(fc.nat(states.length - 1), fc.nat(states.length - 1), (i, j) => {
        const [a, b] = [states[i] as AState, states[j] as AState];
        expect(sameModuloLater(a, b, later)).toBe(keyOf(strip(a)) === keyOf(strip(b)));
      }),
      { numRuns: 400 }
    );
    for (const a of states.slice(0, 200)) expect(sameModuloLater(a, strip(a), later)).toBe(true);
  });

  it('sameModuloLater: every part of a state counts, except the later facts', () => {
    const base = structuredClone(explore(SC, 10_000).states.find((t) => t.room !== null && Object.keys(t.room.history).length > 0) as AState);
    const r = base.room as NonNullable<AState['room']>;
    const [obj] = Object.keys(r.objects) as [string];
    const [hist] = Object.keys(r.history) as [string];
    const none = { flagSet: new Set<string>(), roomSet: new Set<string>() };
    const changes: ((t: AState) => void)[] = [
      (t) => (t.scene = 'elsewhere'),
      (t) => (t.chapter += 1),
      (t) => (t.ended = 'end'),
      (t) => (t.dialogue = { id: 'd', node: 'n' }),
      (t) => (t.flags.extra = 1),
      (t) => (t.stages.extra = 1),
      (t) => (t.items = [...t.items, 'extra']),
      (t) => (t.used = [...t.used, 'extra']),
      (t) => (t.clues = [...t.clues, 'extra']),
      (t) => (t.visited = [...t.visited, 'extra']),
      (t) => (t.goalsDone = [...t.goalsDone, 'extra']),
      (t) => (t.room = null),
      (t) => ((t.room as typeof r).id = 'other'),
      (t) => ((t.room as typeof r).objects[obj] = 99),
      (t) => ((t.room as typeof r).effects[obj] = 'hold'),
      (t) => ((t.room as typeof r).history[hist] = [...(r.history[hist] ?? []), 99]),
      (t) => ((t.room as typeof r).history[hist] = [99, ...(r.history[hist] ?? []).slice(1)]),
      (t) => ((t.room as typeof r).history.extra = [])
    ];
    for (const change of changes) {
      const t = structuredClone(base);
      change(t);
      expect(sameModuloLater(base, t, none), change.toString()).toBe(false);
      expect(sameModuloLater(t, base, none), change.toString()).toBe(false);
    }
    expect(sameModuloLater(base, structuredClone(base), none)).toBe(true);
    // Dialogues: id and node each count.
    const talking = { ...structuredClone(base), dialogue: { id: 'd', node: 'n' } };
    for (const dialogue of [{ id: 'd', node: 'm' }, { id: 'e', node: 'n' }]) {
      expect(sameModuloLater(talking, { ...talking, dialogue }, none)).toBe(false);
    }
    expect(sameModuloLater(talking, { ...talking, dialogue: { id: 'd', node: 'n' } }, none)).toBe(true);
    // Lists: the same strings in another order, or other strings of the same length.
    const items = { ...structuredClone(base), items: ['a', 'b'] };
    expect(sameModuloLater(items, { ...items, items: ['b', 'a'] }, none)).toBe(true);
    expect(sameModuloLater(items, { ...items, items: ['a', 'c'] }, none)).toBe(false);
    expect(sameModuloLater(items, { ...items, items: ['c', 'a'] }, none)).toBe(false);
    // Lists compare as sets; later facts are set aside.
    const shuffled = { ...structuredClone(base), visited: [...base.visited].reverse(), flags: { ...base.flags, late: 2 }, stages: { ...base.stages, gone: 1 } };
    expect(sameModuloLater(base, shuffled, { flagSet: new Set(['late']), roomSet: new Set(['gone']) })).toBe(base.visited.length > 0);
    expect(sameModuloLater(base, shuffled, none)).toBe(false);
  });
});

describe('checker speed: timings', () => {
  it('reports the milliseconds of every phase when asked, the same report either way', () => {
    const timings: Record<string, number> = {};
    const timed = checkAdventure(ERAS, { timings });
    expect(timed).toEqual(checkAdventure(ERAS));
    expect(Object.keys(timings).sort()).toEqual(['compile', 'eraTravels', 'explore', 'graph', 'minCapacity', 'p13', 'p15', 'p17', 'roomShortest', 'static'].sort());
    for (const v of Object.values(timings)) expect(v).toBeGreaterThanOrEqual(0);
    const room: Record<string, number> = {};
    checkAdventure(twin({ needs: { powers: 1, capacity: 2 } }), { timings: room });
    expect(room).toHaveProperty('p16');
    expect(room).toHaveProperty('minCapacity');
    expect(room).not.toHaveProperty('p13');
    // With a P13 error: the timed hook still runs P13; the search's time leaves out P13's, added to earlier totals.
    const leaky = {
      ...ERAS,
      items: [{ id: 'lens' }, { id: 'strap' }],
      clues: [{ id: 'glint' }],
      start: { ...ERAS.start, items: ['lens', 'strap'] },
      combinations: [{ items: ['lens', 'strap'] as [string, string], rules: [{ when: { flag: 'console-on' }, then: [{ learn: 'glint' }] }] }]
    };
    const earlier: Record<string, number> = { explore: 1000, p13: 500 };
    const t0 = performance.now();
    const report = checkAdventure(leaky, { timings: earlier });
    const elapsed = performance.now() - t0;
    expect(report.errors.some((e) => e.startsWith('forward causality (P13)'))).toBe(true);
    expect(report).toEqual(checkAdventure(leaky));
    expect(earlier.explore).toBeGreaterThanOrEqual(1000);
    expect(earlier.p13).toBeGreaterThan(500);
    expect((earlier.explore as number) - 1000 + (earlier.p13 as number) - 500).toBeLessThanOrEqual(elapsed);
    const broken: Record<string, number> = {};
    checkAdventure({ ...STATION, scenes: [] }, { timings: broken });
    expect(Object.keys(broken)).toEqual(['compile']);
  });
});
