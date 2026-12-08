import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  available, compile, initialState, isValidAdventureState, stateHash, step, textKeys,
  type Action, type Adventure, type AdventureState, type Compiled, type TimeObject
} from '../src';
import { abstractOf, checkAdventure, explore, keyOf, moves, pathTo, startState } from '../src/check';
import { cc, CRANE, CRANE_WALKTHROUGH, LIFT } from './crane';

const play = (c: Compiled, actions: readonly Action[], from = initialState(c, 1)): AdventureState =>
  actions.reduce((s, a) => {
    const r = step(c, s, a);
    expect(r.out.ok, `${JSON.stringify(a)} → ${JSON.stringify(r.out)}`).toBe(true);
    return r.state;
  }, from);
const allTexts = (adv: Adventure) => ({ en: Object.fromEntries(textKeys(adv).map((k) => [k, k])) });
const run = (s: AdventureState) => s.time?.room;
const stateOf = (s: AdventureState, obj: string): string => {
  const o = cc().objects.get(obj);
  return o ? (o.def.states[Math.floor((run(s)?.objects[obj] ?? -1) / o.every)] ?? '?') : '?';
};
/** The crane adventure with the lift room's objects changed. */
const withObjects = (change: (objects: readonly TimeObject[]) => readonly TimeObject[]): Adventure => ({
  ...CRANE,
  time: { ...(CRANE.time as NonNullable<Adventure['time']>), rooms: [{ ...LIFT, objects: change(LIFT.objects) }] }
});
const withObject = (id: string, change: (o: TimeObject) => TimeObject): Adventure => withObjects((os) => os.map((o) => (o.id === id ? change(o) : o)));
const compileErrors = (adv: Adventure): string => {
  try {
    compile(adv);
    return '';
  } catch (e) {
    return (e as Error).message;
  }
};

/** On the quay with the cargo, as the crate starts to fall (beat 0, jib clear). */
const ON_QUAY = CRANE_WALKTHROUGH.slice(0, 2);
/** The crate has landed (beat 3, jib over the hook's place). */
const LANDED: readonly Action[] = [...ON_QUAY, { a: 'wait', beats: 3 }];
/** The cargo lies on the fallen crate (beat 4, jib clear). */
const LOADED: readonly Action[] = [...LANDED, { a: 'useItem', item: 'cargo', hs: 'crate' }];
const rewindCrate = (k: number): Action => ({ a: 'power', power: 'rewind', obj: 'crate', k });

describe('riding (rule T4): loose things ride along with the object they rest on', () => {
  it('rewinding the crate to the hook carries the cargo lying on it up: the room is solved', () => {
    const s = play(cc(), LOADED);
    expect([stateOf(s, 'crate'), stateOf(s, 'load')]).toEqual(['ground', 'crate']);
    const r = step(cc(), s, rewindCrate(2));
    expect(r.out.ok && r.out.text).toEqual(['room.lift.solved.0', 'ending.delivered']);
    expect(r.state.scene).toBe('loft');
    expect(r.state.used).toEqual(['cargo']);
    expect(r.state.time?.stages).toEqual({ lift: 1 });
  });

  it('the loose thing follows the host on every move: rewound to mid-fall, then falling again by its own process', () => {
    const s1 = step(cc(), play(cc(), LOADED), rewindCrate(1)).state;
    expect([stateOf(s1, 'crate'), stateOf(s1, 'load')]).toEqual(['falling', 'crate']);
    expect(run(s1)?.history.crate).toEqual([0, 2]);
    const s2 = step(cc(), s1, { a: 'wait', beats: 1 }).state;
    expect([stateOf(s2, 'crate'), stateOf(s2, 'load')]).toEqual(['ground', 'crate']);
    expect(run(s2)?.history.crate).toEqual([0, 2, 4]);
  });

  it('without the cargo on it, the crate rises alone and falls again', () => {
    const s = step(cc(), play(cc(), [...LANDED, { a: 'wait', beats: 1 }]), rewindCrate(2)).state;
    expect([stateOf(s, 'crate'), stateOf(s, 'load')]).toEqual(['hook', 'none']);
    expect(run(s)).not.toBeNull();
    expect(stateOf(step(cc(), s, { a: 'wait', beats: 2 }).state, 'crate')).toBe('ground');
  });

  it('items you carry are never pulled back: rewinds leave the inventory, used items and flags alone', () => {
    const s = play(cc(), LOADED);
    expect(s.items).toEqual(['cargo']);
    const r = step(cc(), s, rewindCrate(1));
    expect(r.state.items).toEqual(['cargo']);
    expect(r.state.used).toEqual([]);
    expect(r.state.flags).toEqual(s.flags);
    // Reset room takes the cargo off the crate (a room thing); the item stays where it is: with you.
    const reset = step(cc(), r.state, { a: 'resetRoom' }).state;
    expect([stateOf(reset, 'crate'), stateOf(reset, 'load')]).toEqual(['hook', 'none']);
    expect(reset.items).toEqual(['cargo']);
  });

  it('in every reachable state, a rewind changes only its object: riders stay on it, nothing you carry changes', () => {
    const x = explore(cc(), 10_000);
    expect(x.truncated).toBe(false);
    let rewinds = 0;
    for (let i = 0; i < x.states.length; i++) {
      const s = play(cc(), pathTo(x, i));
      for (const a of available(cc(), s)) {
        if (a.a !== 'power' || a.power !== 'rewind') continue;
        const r = step(cc(), s, a);
        expect(r.out.ok).toBe(true);
        if (!run(r.state)) {
          // Solved: only the stage's own effects changed the world.
          expect(r.state.used).toEqual(['cargo']);
          continue;
        }
        rewinds++;
        expect(stateOf(r.state, 'load')).toBe(stateOf(s, 'load'));
        expect([r.state.items, r.state.used, r.state.flags]).toEqual([s.items, s.used, s.flags]);
      }
    }
    expect(rewinds).toBeGreaterThan(5);
  });
});

describe('a rewind into a place where something solid now is, is refused (rule T4)', () => {
  it('back to the hook while the jib is over it: the blocked text, no beat, nothing else changes', () => {
    const s = play(cc(), [...LANDED.slice(0, 2), { a: 'wait', beats: 2 }]);
    expect(stateOf(s, 'jib')).toBe('over');
    const r = step(cc(), s, rewindCrate(2));
    expect(r.out.ok && r.out.text).toEqual(['obj.crate.blocked.0']);
    expect({ ...r.state, log: s.log, actions: s.actions }).toEqual(s);
  });

  it('back to mid-fall is not refused: the block names its target state', () => {
    const s = play(cc(), [...LANDED.slice(0, 2), { a: 'wait', beats: 2 }]);
    const r = step(cc(), s, rewindCrate(1));
    expect(r.out.ok && r.out.text).toEqual([]);
    expect(stateOf(r.state, 'crate')).toBe('falling');
    expect(run(r.state)?.beat).toBe(3);
  });

  it('once the jib has swung clear, the same rewind goes through', () => {
    const s = play(cc(), [...LANDED.slice(0, 2), { a: 'wait', beats: 4 }]);
    expect(stateOf(s, 'jib')).toBe('clear');
    expect(stateOf(step(cc(), s, rewindCrate(2)).state, 'crate')).toBe('hook');
  });

  it('an entry without `when` refuses rewinds into its states always; other powers are not concerned', () => {
    const adv = withObject('crate', (o) => ({ ...o, holdable: true, blocked: [{ power: 'rewind', into: ['falling'] }, { power: 'hold', when: { obj: 'jib', is: 'over' } }] }));
    const c = compile({ ...adv, start: { ...adv.start, flags: { ...adv.start.flags, 'p-hold': 1 } }, flags: { ...adv.flags, 'p-hold': { max: 1 } }, time: { ...(adv.time as NonNullable<Adventure['time']>), powers: { rewind: 'p-rewind', hold: 'p-hold' } } });
    const s = play(c, LANDED);
    expect(step(c, s, rewindCrate(1)).out).toEqual({ ok: true, text: ['obj.crate.blocked.0'], events: [] });
    expect(stateOf(step(c, s, rewindCrate(2)).state, 'crate')).toBe('hook');
    // The jib is over the hook: hold is refused by the second entry, the first (rewind into falling) is skipped.
    expect(step(c, s, { a: 'power', power: 'hold', obj: 'crate' }).out).toEqual({ ok: true, text: ['obj.crate.blocked.1'], events: [] });
  });

  it('an entry without `into` refuses rewinds into any state (T1 behaviour unchanged)', () => {
    const c = compile(withObject('crate', (o) => ({ ...o, blocked: [{ power: 'rewind', when: { obj: 'jib', is: 'over' } }] })));
    const s = play(c, [...LANDED.slice(0, 2), { a: 'wait', beats: 2 }]);
    expect(step(c, s, rewindCrate(1)).out).toEqual({ ok: true, text: ['obj.crate.blocked.0'], events: [] });
    expect(step(c, s, rewindCrate(2)).out).toEqual({ ok: true, text: ['obj.crate.blocked.0'], events: [] });
  });
});

describe('riding: saves', () => {
  it('a state with the cargo on the rewound crate survives JSON, validates and hashes the same', () => {
    const s = step(cc(), play(cc(), LOADED), rewindCrate(1)).state;
    const back = JSON.parse(JSON.stringify(s)) as AdventureState;
    expect(isValidAdventureState(cc(), back)).toBe(true);
    expect(stateHash(back)).toBe(stateHash(s));
    // Nothing new is stored: one position per object, the loose thing's included.
    expect(Object.keys(run(s)?.objects ?? {}).sort()).toEqual(['crate', 'jib', 'load']);
    expect(step(cc(), back, { a: 'wait', beats: 1 }).state).toEqual(step(cc(), s, { a: 'wait', beats: 1 }).state);
  });

  it('rejects a loose thing out of range, like any object', () => {
    const s = play(cc(), LOADED);
    const bad = JSON.parse(JSON.stringify(s)) as AdventureState;
    (bad.time?.room as NonNullable<ReturnType<typeof run>>).objects.load = 4;
    expect(isValidAdventureState(cc(), bad)).toBe(false);
  });
});

describe('riding: content validation', () => {
  it('accepts the fixture and indexes what rests on what', () => {
    expect(compileErrors(CRANE)).toBe('');
    expect(cc().objects.get('load')?.on).toEqual([undefined, 'crate']);
    expect(cc().objects.get('crate')?.on).toEqual([undefined, undefined, undefined]);
  });

  it('text keys: every state of the loose thing, the blocked rewind', () => {
    const keys = textKeys(CRANE);
    for (const k of ['obj.load.none', 'obj.load.crate', 'obj.crate.blocked.0']) expect(keys).toContain(k);
  });

  const loadWith = (extra: Partial<TimeObject>): Adventure => withObject('load', (o) => ({ ...o, ...extra }));
  it.each<[string, Adventure, string]>([
    ['an unknown resting state', loadWith({ restsOn: { crate: 'crate', top: 'crate' } }), 'time object "load": rests on something in unknown state "top"'],
    ['resting on itself', loadWith({ restsOn: { crate: 'load' } }), 'time object "load": cannot rest on itself'],
    ['resting on an unknown object', loadWith({ restsOn: { crate: 'barge' } }), 'time object "load": rests on "barge", which is not an object of its room'],
    ['moving while it rests', loadWith({ next: { none: 'none', crate: 'none' } }), 'time object "load": lies still while it rests on "crate" (state "crate" must lead to itself)'],
    ['a holdable loose thing', loadWith({ holdable: true }), 'time object "load": a loose thing carries no marks (powers reach the object it rests on)'],
    ['a scalable loose thing', loadWith({ scalable: true }), 'time object "load": a loose thing carries no marks (powers reach the object it rests on)'],
    ['a rewindable loose thing', loadWith({ rewindable: true }), 'time object "load": a loose thing carries no marks (powers reach the object it rests on)'],
    [
      'resting in a circle',
      withObjects((os) => os.map((o) => (o.id === 'jib' ? { ...o, next: { clear: 'clear', over: 'over' }, restsOn: { over: 'load' } } : o.id === 'load' ? { ...o, restsOn: { crate: 'jib' } } : o))),
      'time object "jib": loose things rest on each other in a circle'
    ],
    ['`into` on another power', withObject('crate', (o) => ({ ...o, blocked: [{ power: 'hold', into: ['hook'] }] })), 'time object "crate" blocked 0: "into" applies to rewind only'],
    ['`into` without a power', withObject('crate', (o) => ({ ...o, blocked: [{ into: ['hook'] }] })), 'time object "crate" blocked 0: "into" applies to rewind only'],
    ['`into` naming no state', withObject('crate', (o) => ({ ...o, blocked: [{ power: 'rewind', into: [] }] })), 'time object "crate" blocked 0: "into" names no state'],
    ['`into` an unknown state', withObject('crate', (o) => ({ ...o, blocked: [{ power: 'rewind', into: ['sky'] }] })), 'time object "crate" blocked 0: unknown state "sky"']
  ])('rejects %s', (_, adv, message) => {
    expect(compileErrors(adv)).toBe(`Invalid adventure "crane":\n- ${message}`);
  });

  it('a loose thing may rest on an object of another room only by name: that is an error too', () => {
    const other = { id: 'other', scene: 'loft', objects: [{ id: 'barge', hs: 'hatch', states: ['moored'], next: { moored: 'moored' } }], stages: [{ goal: { obj: 'barge', is: 'moored' } }] };
    const adv = withObject('load', (o) => ({ ...o, restsOn: { crate: 'barge' } }));
    const time = adv.time as NonNullable<Adventure['time']>;
    expect(compileErrors({ ...adv, time: { ...time, rooms: [...time.rooms, other] } })).toBe('Invalid adventure "crane":\n- time object "load": rests on "barge", which is not an object of its room');
  });

  it('names the first object on a circle, also when an object before it only rests on the circle', () => {
    const adv = withObjects((os) =>
      os.map((o) =>
        o.id === 'crate'
          ? { ...o, rewindable: false, restsOn: { ground: 'load' } }
          : o.id === 'jib'
            ? { ...o, next: { clear: 'clear', over: 'over' }, restsOn: { over: 'load' } }
            : { ...o, restsOn: { crate: 'jib' } }
      )
    );
    expect(compileErrors(adv)).toBe('Invalid adventure "crane":\n- time object "jib": loose things rest on each other in a circle');
  });

  it('chains are fine: a loose thing may rest on a loose thing (no circle)', () => {
    const adv = withObjects((os) => os.map((o) => (o.id === 'jib' ? { ...o, next: { clear: 'clear', over: 'over' }, restsOn: { over: 'load' } } : o)));
    expect(compileErrors(adv)).toBe('');
  });

  it('a loose thing may move while it does not rest (only resting states must lie still)', () => {
    expect(compileErrors(withObject('load', (o) => ({ ...o, next: { none: 'crate', crate: 'crate' } })))).toBe('');
  });
});

describe('riding: the independent interpreter agrees with the engine', () => {
  const agree = (c: Compiled, s: AdventureState): void => {
    const abs = abstractOf(s);
    const interp = new Map(moves(c, abs).map((m) => [JSON.stringify(m.action), keyOf(m.next)]));
    const seen = new Set<string>();
    for (const a of available(c, s)) {
      if (a.a === 'select' || a.a === 'hint') continue;
      const r = step(c, s, a);
      const k = JSON.stringify(a);
      const silentExamine = a.a === 'examine' && interp.get(k) === undefined && r.out.ok && keyOf(abstractOf(r.state)) === keyOf(abs);
      if (silentExamine) continue;
      expect(interp.get(k), `${k} in ${keyOf(abs)}`).toBe(r.out.ok ? keyOf(abstractOf(r.state)) : undefined);
      seen.add(k);
    }
    for (const k of interp.keys()) expect(seen.has(k), `interpreter-only move ${k}`).toBe(true);
  };

  it('on the start state and every reachable state', () => {
    expect(keyOf(startState(cc()).state)).toBe(keyOf(abstractOf(initialState(cc(), 1))));
    const x = explore(cc(), 10_000);
    expect(x.truncated).toBe(false);
    for (let i = 0; i < x.states.length; i++) {
      const s = play(cc(), pathTo(x, i));
      expect(keyOf(abstractOf(s))).toBe(keyOf(x.states[i]!));
      agree(cc(), s);
    }
  });

  it('on random walks', () => {
    fc.assert(
      fc.property(fc.array(fc.nat(10_000), { maxLength: 30 }), (choices) => {
        let s = initialState(cc(), 1);
        for (const k of choices) {
          agree(cc(), s);
          const acts = available(cc(), s);
          if (acts.length === 0) return;
          s = step(cc(), s, acts[k % acts.length] as Action).state;
        }
      }),
      { numRuns: 100 }
    );
  });

  const everywhere = (adv: Adventure): number => {
    const c = compile(adv);
    const x = explore(c, 10_000);
    expect(x.truncated).toBe(false);
    for (let i = 0; i < x.states.length; i++) agree(c, play(c, pathTo(x, i)));
    return x.states.length;
  };
  it.each<[string, Adventure]>([
    ['a block into two states', withObject('crate', (o) => ({ ...o, blocked: [{ power: 'rewind', into: ['falling', 'hook'], when: { obj: 'jib', is: 'over' } }] }))],
    ['a block of every power', withObject('crate', (o) => ({ ...o, blocked: [{ when: { obj: 'jib', is: 'over' } }] }))],
    ['a block into a state without a condition', withObject('crate', (o) => ({ ...o, blocked: [{ power: 'rewind', into: ['falling'] }] }))],
    ['rewind not granted', { ...CRANE, start: { ...CRANE.start, flags: { capacity: 1 } } }]
  ])('on every reachable state with %s', (_, adv) => {
    expect(everywhere(adv)).toBeGreaterThan(5);
  });

  it('the interpreter refuses exactly the rewinds into a blocked state', () => {
    const s = play(cc(), [...LANDED.slice(0, 2), { a: 'wait', beats: 2 }]);
    const out = new Map(moves(cc(), abstractOf(s)).map((m) => [JSON.stringify(m.action), m]));
    const back2 = out.get(JSON.stringify(rewindCrate(2)));
    const back1 = out.get(JSON.stringify(rewindCrate(1)));
    expect(back2?.fired).toEqual(['obj.crate.blocked.0']);
    expect(back2 && keyOf(back2.next)).toBe(keyOf(abstractOf(s)));
    expect(back1?.fired).not.toContain('obj.crate.blocked.0');
    expect(back1?.next.room?.objects.crate).toBe(2);
  });
});

describe('riding: the checker', () => {
  it('passes the crate lift: the refusal fires somewhere, the room is solvable in 5 beats', () => {
    const r = checkAdventure(CRANE, { texts: allTexts(CRANE) });
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
    expect(r.metrics.shortestSolution).toBe(CRANE_WALKTHROUGH.length);
    expect(r.metrics.rooms).toEqual({ 'lift/0': 5 });
  });

  it('the walkthrough plays to the ending', () => {
    const s = play(cc(), CRANE_WALKTHROUGH);
    expect(s.ended).toBe('delivered');
  });
});
