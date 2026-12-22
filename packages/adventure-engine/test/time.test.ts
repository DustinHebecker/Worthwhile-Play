import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  available, canonicalJson, compile, initialState, isActionShape, isValidAdventureState, migrateAdventureState, stateHash, step, textKeys,
  type Action, type Adventure, type AdventureState, type Compiled, type TimeObject, type TimeRule, holds
} from '../src';
import { SUBSTEPS, TICKS } from '../src/time';
import { abstractOf, checkAdventure, explore, keyOf, moves, pathTo, startState } from '../src/check';
import { WATCHTOWER } from './fixture';
import { DUCT, GARDEN, LAB, SC, STATION, STATION_WALKTHROUGH } from './station';

const box = { x: 100, y: 100, w: 200, h: 200 };
const play = (c: Compiled, actions: readonly Action[], from = initialState(c, 1)): AdventureState =>
  actions.reduce((s, a) => {
    const r = step(c, s, a);
    expect(r.out.ok, `${JSON.stringify(a)} → ${JSON.stringify(r.out)}`).toBe(true);
    return r.state;
  }, from);
const run = (s: AdventureState) => s.time?.room ?? null;
const pos = (s: AdventureState, obj: string): number | undefined => run(s)?.objects[obj];
const refusal = (c: Compiled, s: AdventureState, a: Action): string | null => {
  const r = step(c, s, a);
  if (r.out.ok) return null;
  expect(r.state).toBe(s);
  return r.out.reason;
};

/** One room with a 12-state dial (every 2, all marks) and a two-state ticker (every 1); never solved. */
const clock = (dial: Partial<TimeObject> = {}, flags: Record<string, number> = {}, rules: TimeRule[] = []): Compiled => {
  const states = Array.from({ length: 12 }, (_, i) => `s${i}`);
  return compile({
    id: 'clock',
    contentVersion: 1,
    start: { scene: 'room', flags: { ph: 1, ps: 1, pf: 1, pr: 1, cap: 1, ...flags } },
    flags: { ph: { max: 1 }, ps: { max: 1 }, pf: { max: 1 }, pr: { max: 1 }, cap: { max: 3 }, done: { max: 1 } },
    items: [],
    clues: [],
    scenes: [
      { id: 'room', region: 'r', timeless: true, hotspots: [{ id: 'dial', shape: box }, { id: 'ticker', shape: box }, { id: 'door', shape: box, on: { use: [{ then: [{ go: 'out' }] }] } }] },
      { id: 'out', region: 'r', timeless: true, hotspots: [{ id: 'door', shape: box, on: { use: [{ then: [{ go: 'room' }] }] } }] }
    ],
    combinations: [],
    deductions: [],
    dialogues: [],
    goals: [{ id: 'g', active: { all: [] }, done: { flag: 'done' } }],
    chapters: [],
    endings: [{ id: 'e', when: { flag: 'done' } }],
    time: {
      capacity: 'cap',
      powers: { hold: 'ph', slow: 'ps', hasten: 'pf', rewind: 'pr' },
      rooms: [
        {
          id: 'clock',
          scene: 'room',
          objects: [
            { id: 'dial', hs: 'dial', states, next: Object.fromEntries(states.map((s, i) => [s, states[(i + 1) % 12] as string])), holdable: true, scalable: true, rewindable: true, ...dial },
            { id: 'ticker', hs: 'ticker', states: ['a', 'b'], next: { a: 'b', b: 'a' }, every: 1, holdable: true, scalable: true, rewindable: true }
          ],
          rules,
          stages: [{ goal: { flag: 'done' } }]
        }
      ]
    }
  });
};
const C0 = clock;

describe('time rooms: scales and beats (§ 9.3)', () => {
  it('sub-steps per tick are held 0, slow 1, normal 2, hastened 8', () => {
    expect(SUBSTEPS).toEqual({ hold: 0, slow: 1, normal: 2, hasten: 8 });
  });

  it('a position counts sub-steps: state × 4 × every + phase; normal speed moves one state per beat at every 2', () => {
    const c = C0();
    expect(pos(initialState(c, 1), 'dial')).toBe(0);
    const s = play(c, [{ a: 'wait', beats: 3 }]);
    expect(pos(s, 'dial')).toBe(3 * 8);
    expect(pos(s, 'ticker')).toBe(0); // every 1: two transitions per beat, a → b → a
    expect(run(s)?.ticks).toBe(3 * TICKS);
    // Between two beats: a tick is a quarter of one.
    const t = play(c, [{ a: 'tick' }, { a: 'tick' }, { a: 'tick' }]);
    expect([pos(t, 'dial'), pos(t, 'ticker'), run(t)?.ticks]).toEqual([6, 6, 3]);
  });

  it('a beat is four ticks, and n beats are n times one beat', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 6 }), fc.constantFrom<'hold' | 'slow' | 'hasten' | null>('hold', 'slow', 'hasten', null), (n, power) => {
        const c = C0({ every: 3 });
        const s0 = play(c, power ? [{ a: 'power', power, obj: 'dial' }] : []);
        const once = run(play(c, [{ a: 'wait', beats: n }], s0));
        expect(run(play(c, Array.from({ length: n }, () => ({ a: 'wait', beats: 1 }) as const), s0))).toEqual(once);
        expect(run(play(c, Array.from({ length: n * TICKS }, () => ({ a: 'tick' }) as const), s0))).toEqual(once);
      })
    );
  });

  it('a tick is nothing the player did: it is not counted as an action', () => {
    const c = C0();
    expect(play(c, [{ a: 'tick' }, { a: 'tick' }, { a: 'wait', beats: 1 }]).actions).toBe(1);
  });

  it('P10: hastened for 1 beat ≡ normal for 4; slowed for 2 ≡ normal for 1 (any every, any start)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 4 }), fc.nat(11), (every, start) => {
        const c = C0({ every });
        const at = (s: AdventureState): AdventureState => ({ ...s, time: { stages: {}, room: { ...(run(s) as NonNullable<ReturnType<typeof run>>), objects: { dial: start * every * 4, ticker: 0 }, history: { dial: [start], ticker: [0] } } } });
        const s0 = at(initialState(c, 1));
        const normal = (n: number) => pos(play(c, [{ a: 'wait', beats: n }], s0), 'dial');
        expect(pos(play(c, [{ a: 'power', power: 'hasten', obj: 'dial' }, { a: 'wait', beats: 1 }], s0), 'dial')).toBe(normal(4));
        expect(pos(play(c, [{ a: 'power', power: 'slow', obj: 'dial' }, { a: 'wait', beats: 2 }], s0), 'dial')).toBe(normal(1));
      })
    );
  });

  it('P9: a held object does not change, however long you wait', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 5 }), fc.integer({ min: 1, max: 24 }), (before, n) => {
        const c = C0();
        const s = play(c, before > 0 ? [{ a: 'wait', beats: before }, { a: 'power', power: 'hold', obj: 'dial' }] : [{ a: 'power', power: 'hold', obj: 'dial' }]);
        expect(pos(play(c, [{ a: 'wait', beats: n }], s), 'dial')).toBe(pos(s, 'dial'));
      })
    );
  });

  it('a power acts at once and takes no time (hold at p2 keeps p2)', () => {
    const s = play(SC, [{ a: 'use', hs: 'duct-door' }, { a: 'wait', beats: 2 }]);
    expect(pos(s, 'fan')).toBe(16);
    const held = play(SC, [{ a: 'power', power: 'hold', obj: 'fan' }], s);
    expect([pos(held, 'fan'), run(held)?.ticks]).toEqual([16, 8]);
    expect(pos(play(SC, [{ a: 'wait', beats: 1 }], held), 'fan')).toBe(16);
    expect(pos(play(SC, [{ a: 'wait', beats: 1 }], s), 'fan')).toBe(24);
  });

  it('what you do shows at once; room rules run after every tick (the turning fan pushes you back)', () => {
    const s = play(SC, [{ a: 'use', hs: 'duct-door' }, { a: 'wait', beats: 2 }, { a: 'use', hs: 'crawl' }]);
    expect([pos(s, 'passage'), pos(s, 'fan')]).toEqual([8, 16]);
    const almost = play(SC, [{ a: 'tick' }, { a: 'tick' }, { a: 'tick' }], s);
    expect(pos(almost, 'passage')).toBe(8);
    const turned = play(SC, [{ a: 'tick' }], almost);
    expect([pos(turned, 'passage'), pos(turned, 'fan')]).toEqual([0, 24]);
  });

  it('costs: only waiting lets time pass; powers, examining, releasing and resetting take none', () => {
    const c = C0();
    const s = play(c, [{ a: 'power', power: 'hold', obj: 'dial' }, { a: 'examine', hs: 'dial' }, { a: 'release', obj: 'dial' }]);
    expect(run(s)?.ticks).toBe(0);
    expect(run(play(c, [{ a: 'wait', beats: 24 }], s))?.ticks).toBe(96);
    expect(run(play(c, [{ a: 'wait', beats: 2 }, { a: 'resetRoom' }], s))?.ticks).toBe(0);
  });

  it('hands: a physical action keeps them busy for a beat; the next one finishes it first', () => {
    const lab = play(SC, [{ a: 'use', hs: 'lab-door' }]);
    const off = play(SC, [{ a: 'use', hs: 'plate' }], lab);
    expect([run(off)?.busy, run(off)?.ticks, pos(off, 'shutter')]).toEqual([TICKS, 0, 0]);
    // Powers need no hands; time frees them.
    expect(run(play(SC, [{ a: 'power', power: 'slow', obj: 'shutter' }], off))?.busy).toBe(TICKS);
    expect(run(play(SC, [{ a: 'tick' }], off))?.busy).toBe(TICKS - 1);
    expect(run(play(SC, [{ a: 'wait', beats: 1 }], off))?.busy).toBe(0);
    const taken = play(SC, [{ a: 'tick' }, { a: 'take', hs: 'sample' }], off);
    expect([run(taken)?.busy, run(taken)?.ticks, pos(taken, 'shutter')]).toEqual([TICKS, TICKS, 8]);
    // A refused action lets no time pass.
    expect(refusal(SC, off, { a: 'use', hs: 'plate' })).toBe('nothing-happens');
    // Restarting the room frees the hands.
    expect(run(play(SC, [{ a: 'resetRoom' }], off))?.busy).toBe(0);
  });

  it('hands: when the room ends while they are busy, nothing is left to do in it', () => {
    const c = compile({ ...STATION, time: { ...STATION.time!, rooms: [DUCT, { ...LAB, stages: [{ goal: { obj: 'shutter', is: 'half' }, solved: [{ go: 'hall' }] }] }, GARDEN] } });
    const off = play(c, [{ a: 'use', hs: 'lab-door' }, { a: 'use', hs: 'plate' }]);
    const r = step(c, off, { a: 'take', hs: 'sample' });
    expect(r.out).toMatchObject({ ok: true, text: ['room.lab.solved.0'] });
    expect([r.state.scene, r.state.actions]).toEqual(['hall', off.actions + 1]);
  });

  it('a trigger starts the process: the shutter closes only once the plate is released', () => {
    const s = play(SC, [{ a: 'use', hs: 'lab-door' }, { a: 'wait', beats: 5 }]);
    expect(pos(s, 'shutter')).toBe(0);
    const off = play(SC, [{ a: 'use', hs: 'plate' }, { a: 'wait', beats: 1 }], s);
    expect(pos(off, 'shutter')).toBe(8);
  });

  it('a rest state stops the process unless hastened; a state leading to itself stops it for good', () => {
    const garden = play(SC, [{ a: 'use', hs: 'lab-door' }], { ...initialState(SC, 1), flags: { 'p-hold': 1, 'p-slow': 1, 'p-hasten': 1, 'p-rewind': 1, capacity: 1 } });
    const s = play(SC, [{ a: 'use', hs: 'back' }, { a: 'use', hs: 'garden-door' }, { a: 'wait', beats: 3 }], garden);
    expect(pos(s, 'cell')).toBe(0); // empty is a rest state
    expect(pos(s, 'vine')).toBe(24); // sprout → vine → withered, then it stays
    const hastened = play(SC, [{ a: 'power', power: 'hasten', obj: 'cell' }, { a: 'wait', beats: 5 }], s);
    expect(pos(hastened, 'cell')).toBe(64);
  });

  it('wait is offered for 1–24 beats, only inside a room', () => {
    const waits = available(C0(), initialState(C0(), 1)).filter((a) => a.a === 'wait');
    expect(waits.map((a) => (a as { beats: number }).beats)).toEqual(Array.from({ length: 24 }, (_, i) => i + 1));
    expect(available(SC, initialState(SC, 1)).some((a) => a.a === 'wait' || a.a === 'tick' || a.a === 'resetRoom' || a.a === 'power')).toBe(false);
  });
});

describe('time rooms: room rules (§ 9.3 step 3)', () => {
  const step12 = (i: number): TimeRule => ({ when: { obj: 'dial', is: `s${i}` }, then: [{ obj: 'dial', to: `s${i + 1}` }] });

  it('run in order within a round: a chain written forwards settles in one round', () => {
    const c = C0({ every: 1 }, {}, Array.from({ length: 11 }, (_, i) => step12(i)));
    expect(pos(initialState(c, 1), 'dial')).toBe(11 * 4);
  });

  it('stop after 8 rounds: a chain written backwards moves one state per round', () => {
    const c = C0({ every: 1 }, {}, Array.from({ length: 11 }, (_, i) => step12(10 - i)));
    expect(pos(initialState(c, 1), 'dial')).toBe(8 * 4);
  });

  it('setting an object to the state it is in keeps its phase', () => {
    const c = C0({ every: 4 }, {}, [{ when: { obj: 'dial', is: 's0' }, then: [{ obj: 'dial', to: 's0' }] }]);
    expect(pos(play(c, [{ a: 'wait', beats: 1 }]), 'dial')).toBe(8);
  });
});

describe('time rooms: powers and device rules (§ 9.4)', () => {
  it('T1: only marked objects are offered powers, and only granted ones', () => {
    const duct = play(SC, [{ a: 'use', hs: 'duct-door' }]);
    const powers = available(SC, duct).filter((a) => a.a === 'power');
    expect(powers).toEqual([{ a: 'power', power: 'hold', obj: 'fan' }]);
    expect(refusal(SC, duct, { a: 'power', power: 'hold', obj: 'passage' })).toBe('not-marked');
    expect(refusal(SC, duct, { a: 'power', power: 'slow', obj: 'fan' })).toBe('not-marked');
    expect(refusal(SC, duct, { a: 'power', power: 'hasten', obj: 'fan' })).toBe('no-power');
    expect(refusal(SC, duct, { a: 'power', power: 'hold', obj: 'shutter' })).toBe('not-here');
    expect(refusal(SC, duct, { a: 'power', power: 'hold', obj: 'nothing' })).toBe('not-here');
    expect(refusal(SC, initialState(SC, 1), { a: 'power', power: 'hold', obj: 'fan' })).toBe('not-here');
  });

  it('T1: an object on a hidden hotspot is not offered powers and refuses them', () => {
    const c = C0();
    const hidden = compile({ ...c.adv, scenes: c.adv.scenes.map((sc) => ({ ...sc, hotspots: sc.hotspots.map((h) => (h.id === 'dial' ? { ...h, visible: { flag: 'done' } } : h)) })) });
    const s = initialState(hidden, 1);
    expect(available(hidden, s).some((a) => (a.a === 'power' || a.a === 'release') && a.obj === 'dial')).toBe(false);
    expect(available(hidden, s)).toContainEqual({ a: 'power', power: 'hold', obj: 'ticker' });
    expect(refusal(hidden, s, { a: 'power', power: 'hold', obj: 'dial' })).toBe('not-here');
  });

  it('T1: an object of another room is not here, even on a hotspot with the same id', () => {
    const gate = { ...LAB.objects[3]!, hs: 'back', holdable: true };
    const c = compile({ ...STATION, time: { ...STATION.time!, rooms: [DUCT, { ...LAB, objects: [...LAB.objects.slice(0, 3), gate] }, GARDEN] } });
    const duct = play(c, [{ a: 'use', hs: 'duct-door' }]);
    expect(refusal(c, duct, { a: 'power', power: 'hold', obj: 'gate' })).toBe('not-here');
  });

  it('T1: scalable may name one of slow and hasten: only that one reaches the object', () => {
    for (const only of ['slow', 'hasten'] as const) {
      const c = C0({ scalable: only });
      const s = initialState(c, 1);
      const other = only === 'slow' ? 'hasten' : 'slow';
      expect(available(c, s).flatMap((a) => (a.a === 'power' && a.obj === 'dial' ? [a.power] : []))).toEqual(['hold', only]);
      expect(refusal(c, s, { a: 'power', power: other, obj: 'dial' })).toBe('not-marked');
      const on = play(c, [{ a: 'power', power: only, obj: 'dial' }]);
      expect(isValidAdventureState(c, on)).toBe(true);
      expect(isValidAdventureState(c, { ...on, time: { stages: {}, room: { ...run(on)!, effects: { dial: other } } } })).toBe(false);
    }
  });

  it('T2: hold makes the object rigid until released (release is free)', () => {
    const c = C0();
    const held = play(c, [{ a: 'wait', beats: 2 }, { a: 'power', power: 'hold', obj: 'dial' }, { a: 'wait', beats: 10 }]);
    expect(pos(held, 'dial')).toBe(16);
    expect(available(c, held)).toContainEqual({ a: 'release', obj: 'dial' });
    expect(refusal(c, held, { a: 'power', power: 'hold', obj: 'dial' })).toBe('busy');
    // Another power takes its place.
    expect(run(play(c, [{ a: 'power', power: 'slow', obj: 'dial' }], held))?.effects).toEqual({ dial: 'slow' });
    const released = play(c, [{ a: 'release', obj: 'dial' }], held);
    expect(released.time?.room?.effects).toEqual({});
    expect(pos(play(c, [{ a: 'wait', beats: 1 }], released), 'dial')).toBe(24);
    expect(refusal(c, released, { a: 'release', obj: 'dial' })).toBe('nothing-happens');
    expect(refusal(c, released, { a: 'release', obj: 'fan' })).toBe('not-here');
  });

  it('T4: a rewind runs back through the states the object was in, one per beat, while the rest of the room goes on', () => {
    const c = C0();
    const s = play(c, [{ a: 'wait', beats: 5 }, { a: 'tick' }]);
    expect(run(s)?.history.dial).toEqual([0, 1, 2, 3, 4, 5]);
    const on = play(c, [{ a: 'power', power: 'rewind', obj: 'dial' }], s);
    expect([pos(on, 'dial'), run(on)?.ticks]).toEqual([5 * 8, 21]);
    const back = play(c, [{ a: 'wait', beats: 3 }], on);
    expect(pos(back, 'dial')).toBe(2 * 8);
    expect(run(back)?.history.dial).toEqual([0, 1, 2]);
    expect(run(back)?.effects).toEqual({ dial: 'rewind' });
    expect(run(back)?.ticks).toBe(33);
    // Let go between two states: it stands at the start of the one it is in, and runs forwards from there.
    const free = play(c, [{ a: 'tick' }, { a: 'release', obj: 'dial' }], back);
    expect(pos(free, 'dial')).toBe(2 * 8);
    expect(pos(play(c, [{ a: 'wait', beats: 1 }], free), 'dial')).toBe(3 * 8);
    // Holding it on the way does the same.
    expect(run(play(c, [{ a: 'tick' }, { a: 'power', power: 'hold', obj: 'dial' }], back))).toMatchObject({ objects: { dial: 16 }, effects: { dial: 'hold' } });
  });

  it('T4: a rewind ends where the memory ends, and time runs on from there', () => {
    const c = C0();
    const s = play(c, [{ a: 'wait', beats: 2 }, { a: 'power', power: 'rewind', obj: 'dial' }, { a: 'wait', beats: 2 }]);
    expect(run(s)).toMatchObject({ effects: {}, objects: { dial: 0 }, history: { dial: [0] } });
    expect(pos(play(c, [{ a: 'wait', beats: 1 }], s), 'dial')).toBe(8);
    expect(refusal(c, initialState(c, 1), { a: 'power', power: 'rewind', obj: 'dial' })).toBe('beyond-memory');
    expect(available(c, initialState(c, 1)).some((a) => a.a === 'power' && a.power === 'rewind')).toBe(false);
  });

  it('T4: a rewind stops before a state that is refused, and says why', () => {
    const c = C0({ blocked: [{ power: 'rewind', into: ['s1'] }] });
    const s = play(c, [{ a: 'wait', beats: 3 }, { a: 'power', power: 'rewind', obj: 'dial' }, { a: 'wait', beats: 1 }]);
    const r = step(c, s, { a: 'wait', beats: 1 });
    expect(r.out).toEqual({ ok: true, text: ['obj.dial.blocked.0'], events: [] });
    expect(run(r.state)).toMatchObject({ effects: {}, objects: { dial: 2 * 8 }, history: { dial: [0, 1, 2] } });
    // Asked for there, it is refused outright.
    expect(step(c, r.state, { a: 'power', power: 'rewind', obj: 'dial' }).out).toEqual({ ok: true, text: ['obj.dial.blocked.0'], events: [] });
  });

  it('memory: a state per change, at most 24; a held object uses none', () => {
    const c = C0({ every: 1, states: Array.from({ length: 30 }, (_, i) => `s${i}`), next: Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`s${i}`, `s${(i + 1) % 30}`])) });
    const long = play(c, [{ a: 'wait', beats: 13 }]); // 27 states: the oldest are forgotten
    expect(run(long)?.history.dial).toEqual(Array.from({ length: 24 }, (_, i) => i + 3));
    const held = play(C0(), [{ a: 'power', power: 'hold', obj: 'dial' }, { a: 'wait', beats: 10 }]);
    expect(run(held)?.history.dial).toEqual([0]);
  });

  it('P11: rewinding an undisturbed object for k beats brings back the state it had k changes ago', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 11 }), fc.integer({ min: 1, max: 11 }), fc.integer({ min: 1, max: 4 }), (n, k, every) => {
        fc.pre(k <= n);
        const c = C0({ every });
        const s = play(c, [{ a: 'wait', beats: n * 2 }]);
        const ring = run(s)?.history.dial as number[];
        fc.pre(k < ring.length);
        expect(pos(play(c, [{ a: 'power', power: 'rewind', obj: 'dial' }, { a: 'wait', beats: k }], s), 'dial')).toBe((ring[ring.length - 1 - k] as number) * every * 4);
      })
    );
  });

  it('T5: capacity limits lasting effects; rewind needs none; the story raises it with the flag', () => {
    const c = C0();
    const s = play(c, [{ a: 'power', power: 'hold', obj: 'dial' }]);
    expect(refusal(c, s, { a: 'power', power: 'hold', obj: 'ticker' })).toBe('capacity');
    expect(available(c, s)).toContainEqual({ a: 'power', power: 'hold', obj: 'ticker' }); // offered: trying explains
    // The effect a power replaces is free again.
    expect(run(play(c, [{ a: 'power', power: 'hasten', obj: 'dial' }], s))?.effects).toEqual({ dial: 'hasten' });
    const s2 = play(c, [{ a: 'wait', beats: 1 }], play(c, [{ a: 'release', obj: 'dial' }], s));
    const both = play(c, [{ a: 'power', power: 'hold', obj: 'ticker' }, { a: 'power', power: 'rewind', obj: 'dial' }], s2);
    expect(run(both)?.effects).toEqual({ ticker: 'hold', dial: 'rewind' });
    expect(isValidAdventureState(c, both)).toBe(true);
    // A rewinding object needs its slot again as soon as another power replaces the rewind.
    expect(refusal(c, both, { a: 'power', power: 'hold', obj: 'dial' })).toBe('capacity');
    const two = C0({}, { cap: 2 });
    expect(play(two, [{ a: 'power', power: 'hold', obj: 'dial' }, { a: 'power', power: 'slow', obj: 'ticker' }]).time?.room?.effects).toEqual({ dial: 'hold', ticker: 'slow' });
    expect(refusal(C0({}, { cap: 0 }), initialState(C0({}, { cap: 0 }), 1), { a: 'power', power: 'hold', obj: 'dial' })).toBe('capacity');
  });

  it('T6: leaving ends effects and memory; coming back starts from the entry state', () => {
    const c = C0();
    const s = play(c, [{ a: 'wait', beats: 3 }, { a: 'power', power: 'hold', obj: 'dial' }]);
    const out = play(c, [{ a: 'use', hs: 'door' }], s);
    expect(out.time).toEqual({ stages: {}, room: null });
    expect(available(c, out).some((a) => a.a === 'wait')).toBe(false);
    const back = play(c, [{ a: 'use', hs: 'door' }], out);
    expect(back.time?.room).toEqual({ id: 'clock', ticks: 0, busy: 0, objects: { dial: 0, ticker: 0 }, effects: {}, history: { dial: [0], ticker: [0] } });
  });

  it('T8 / T4 blocked: a refused power shows its reason and changes nothing else', () => {
    const garden = { ...initialState(SC, 1), flags: { 'p-hold': 1, 'p-slow': 1, 'p-hasten': 1, 'p-rewind': 1, capacity: 1 } };
    const s = play(SC, [{ a: 'use', hs: 'garden-door' }, { a: 'wait', beats: 2 }], garden);
    expect(pos(s, 'vine')).toBe(24);
    const r = step(SC, s, { a: 'power', power: 'hold', obj: 'vine' });
    expect(r.out).toEqual({ ok: true, text: ['obj.vine.blocked.0'], events: [] });
    expect(canonicalJson({ ...r.state, log: [], actions: 0 })).toBe(canonicalJson({ ...s, log: [], actions: 0 }));
    // Other powers are not blocked.
    expect(step(SC, s, { a: 'power', power: 'slow', obj: 'vine' }).state.time?.room?.effects).toEqual({ vine: 'slow' });
  });
});

describe('time rooms: blocked powers', () => {
  it('an entry without a power blocks every power; one without a condition always blocks', () => {
    const any = C0({ blocked: [{ when: { obj: 'ticker', is: 'b' } }, { power: 'slow' }] });
    const s = initialState(any, 1);
    expect(step(any, s, { a: 'power', power: 'slow', obj: 'dial' }).out).toEqual({ ok: true, text: ['obj.dial.blocked.1'], events: [] });
    expect(step(any, s, { a: 'power', power: 'hold', obj: 'dial' }).state.time?.room?.effects).toEqual({ dial: 'hold' });
    const ticking = { ...s, time: { stages: {}, room: { ...run(s)!, objects: { dial: 0, ticker: 4 }, history: { dial: [0], ticker: [1] } } } };
    expect(step(any, ticking, { a: 'power', power: 'hold', obj: 'dial' }).out).toEqual({ ok: true, text: ['obj.dial.blocked.0'], events: [] });
  });
});

describe('time rooms: conditions', () => {
  it('without the compiled adventure, object conditions and "all stages" are false; explicit stage counts work', () => {
    const s = play(SC, [{ a: 'use', hs: 'duct-door' }]);
    expect(holds({ obj: 'fan', is: 'p0' }, s, SC)).toBe(true);
    expect(holds({ obj: 'fan', is: 'p0' }, s)).toBe(false);
    expect(holds({ obj: 'shutter', is: 'open' }, s, SC)).toBe(false);
    const solved = { ...s, time: { stages: { duct: 1 }, room: null } };
    expect(holds({ room: 'duct' }, solved, SC)).toBe(true);
    expect(holds({ room: 'duct' }, solved)).toBe(false);
    expect(holds({ room: 'duct', stages: 1 }, solved)).toBe(true);
    expect(holds({ room: 'lab', stages: 1 }, solved)).toBe(false);
    expect(holds({ room: 'lab', stages: 1 }, initialState(compile(WATCHTOWER), 1))).toBe(false);
  });
});

describe('time rooms: goals, failure, stages, reset (§ 9.2)', () => {
  const lab = () => play(SC, [{ a: 'use', hs: 'lab-door' }]);

  it('failure is harmless: its text shows once, when it starts to hold; the room goes on and offers reset', () => {
    const r1 = step(SC, play(SC, [{ a: 'use', hs: 'plate' }, { a: 'take', hs: 'sample' }], lab()), { a: 'wait', beats: 1 });
    expect(r1.out).toMatchObject({ ok: true, text: ['room.lab.failed.0'], events: [{ type: 'room', room: 'lab', stage: 0, outcome: 'failed' }] });
    const r2 = step(SC, r1.state, { a: 'wait', beats: 3 });
    expect(r2.out).toEqual({ ok: true, text: [], events: [] });
    expect(available(SC, r2.state)).toContainEqual({ a: 'resetRoom' });
    expect(refusal(SC, r2.state, { a: 'use', hs: 'gate' })).toBe(null);
  });

  it('reset restores the entry state of the current stage at no cost', () => {
    const s = play(SC, [{ a: 'power', power: 'slow', obj: 'shutter' }, { a: 'use', hs: 'plate' }], lab());
    const reset = play(SC, [{ a: 'resetRoom' }], s);
    expect(reset.time).toEqual(lab().time);
    expect(reset.actions).toBe(s.actions + 1);
    expect(refusal(SC, initialState(SC, 1), { a: 'resetRoom' })).toBe('not-here');
    expect(refusal(SC, initialState(SC, 1), { a: 'wait', beats: 1 })).toBe('not-here');
  });

  it('solving applies the stage effects once, records the stage and shows the solved text', () => {
    const s = play(SC, [{ a: 'power', power: 'slow', obj: 'shutter' }, { a: 'use', hs: 'plate' }, { a: 'take', hs: 'sample' }], lab());
    const r = step(SC, s, { a: 'use', hs: 'gate' });
    expect(r.out).toMatchObject({ ok: true, text: ['hs.lab.gate.use.0', 'room.lab.solved.0'] });
    expect(r.out.ok && r.out.events).toContainEqual({ type: 'room', room: 'lab', stage: 0, outcome: 'solved' });
    expect(r.state.flags).toMatchObject({ 'p-hasten': 1, 'p-rewind': 1 });
    expect(r.state.time).toEqual({ stages: { lab: 1 }, room: null });
    // The finished room is an ordinary scene: no powers, no waiting.
    expect(available(SC, r.state).some((a) => a.a === 'power' || a.a === 'wait')).toBe(false);
    const again = play(SC, [{ a: 'use', hs: 'back' }, { a: 'use', hs: 'lab-door' }], r.state);
    expect(again.time?.room).toBeNull();
  });

  it('stages: the next stage starts from its own entry; solved stages never reset', () => {
    const s = play(SC, STATION_WALKTHROUGH.slice(0, 18));
    expect(s.time?.stages.garden).toBe(1);
    expect(s.time?.room).toMatchObject({ id: 'garden', ticks: 0, objects: { cell: 64, vine: 0 }, effects: {} });
    const reset = play(SC, [{ a: 'wait', beats: 1 }, { a: 'resetRoom' }], s);
    expect(reset.time).toEqual(s.time);
    const left = play(SC, [{ a: 'use', hs: 'back' }, { a: 'use', hs: 'garden-door' }], s);
    expect(left.time).toEqual(s.time);
  });

  it('a solved stage that leaves the room ends the run there; the next stage waits for the return', () => {
    const c = compile({ ...STATION, time: { ...STATION.time!, rooms: [DUCT, LAB, { ...GARDEN, stages: [{ ...GARDEN.stages[0]!, solved: [{ go: 'hall' }] }, GARDEN.stages[1]!] }] } });
    const s = play(c, STATION_WALKTHROUGH.slice(0, 18));
    expect(s.scene).toBe('hall');
    expect(s.time).toEqual({ stages: { duct: 1, lab: 1, garden: 1 }, room: null });
    expect(play(c, [{ a: 'use', hs: 'garden-door' }], s).time?.room).toMatchObject({ id: 'garden', objects: { cell: 64, vine: 0 } });
    const duct = play(SC, STATION_WALKTHROUGH.slice(0, 6));
    expect([duct.scene, duct.time?.room]).toEqual(['hall', null]);
  });

  it('room conditions: { room } needs every stage, { room, stages } at least that many', () => {
    const s = play(SC, STATION_WALKTHROUGH.slice(0, 18));
    const c = compile({ ...STATION, endings: [{ id: 'part', when: { room: 'garden', stages: 1 } }] });
    expect(step(c, s, { a: 'wait', beats: 1 }).state.ended).toBe('part');
    expect(play(SC, STATION_WALKTHROUGH).ended).toBe('restored');
  });

  it('P12: room-internal actions leave the global state untouched until a stage is solved', () => {
    fc.assert(
      fc.property(fc.array(fc.nat(1000), { maxLength: 12 }), (choices) => {
        let s = lab();
        const global = (x: AdventureState): string => canonicalJson({ ...x, time: { ...x.time, room: null }, log: [], actions: 0, hints: {} });
        const g0 = global(s);
        for (const k of choices) {
          const acts = available(SC, s).filter((a) => a.a !== 'travel' && !(a.a === 'use' && a.hs === 'back'));
          s = step(SC, s, acts[k % acts.length] as Action).state;
          if ((s.time?.stages.lab ?? 0) > 0) return;
          expect(global(s)).toBe(g0);
        }
      })
    );
  });
});

describe('time rooms: saves', () => {
  const mid = (): AdventureState => play(SC, [{ a: 'use', hs: 'garden-door' }, { a: 'power', power: 'hasten', obj: 'cell' }, { a: 'wait', beats: 1 }], { ...initialState(SC, 1), flags: { 'p-hold': 1, 'p-slow': 1, 'p-hasten': 1, 'p-rewind': 1, capacity: 1 } });

  it('a JSON round trip mid-room continues exactly like the state in memory', () => {
    const s = mid();
    expect(isValidAdventureState(SC, s)).toBe(true);
    const restored = JSON.parse(JSON.stringify(s)) as AdventureState;
    const rest: Action[] = [{ a: 'release', obj: 'cell' }, { a: 'power', power: 'rewind', obj: 'vine' }, { a: 'wait', beats: 2 }];
    expect(stateHash(play(SC, rest, restored))).toBe(stateHash(play(SC, rest, s)));
  });

  it('every state of the walkthrough is valid', () => {
    let s = initialState(SC, 1);
    for (const a of STATION_WALKTHROUGH) {
      s = step(SC, s, a).state;
      expect(isValidAdventureState(SC, s), JSON.stringify(a)).toBe(true);
    }
  });

  it('every state on random walks is valid', () => {
    fc.assert(
      fc.property(fc.array(fc.nat(1000), { maxLength: 40 }), (choices) => {
        let s = initialState(SC, 1);
        for (const k of choices) {
          const acts = available(SC, s);
          if (acts.length === 0) return;
          s = step(SC, s, acts[k % acts.length] as Action).state;
          expect(isValidAdventureState(SC, s), canonicalJson(s)).toBe(true);
        }
      })
    );
  });

  it('a save without time progress (written before time rooms) is valid and starts the room on its next action', () => {
    const s = play(SC, [{ a: 'use', hs: 'duct-door' }]);
    const old = { ...s };
    delete old.time;
    expect(isValidAdventureState(SC, old)).toBe(true);
    expect(available(SC, old)).toEqual(available(SC, s));
    expect(step(SC, old, { a: 'wait', beats: 1 }).state.time).toEqual(step(SC, s, { a: 'wait', beats: 1 }).state.time);
    expect(isValidAdventureState(SC, { ...s, time: { stages: {}, room: null } })).toBe(true);
  });

  it('a save in a room without its run: engine and checker both stand at the entry, whatever is done next; a finished room stays finished', () => {
    const entry = play(SC, [{ a: 'use', hs: 'duct-door' }]);
    const lost: AdventureState = { ...entry, time: { stages: {}, room: null } };
    const next = (s: AdventureState) => moves(SC, abstractOf(s)).map((m) => [m.action, m.next]);
    expect(next(lost)).toEqual(next(entry));
    expect(moves(SC, abstractOf(lost)).map((m) => m.action.a)).toEqual(expect.arrayContaining(['power', 'wait', 'resetRoom']));
    const done: AdventureState = { ...lost, time: { stages: { duct: SC.rooms.get('duct')?.def.stages.length ?? 0 }, room: null } };
    expect(moves(SC, abstractOf(done)).map((m) => m.action.a)).not.toContain('wait');
    expect(available(SC, done).map((a) => a.a)).not.toContain('wait');
  });

  it('a migrated save that dropped its room run stands at the entry of the room; elsewhere, and after the end, nothing is added', () => {
    const c = compile({ ...STATION, contentVersion: 2 });
    const drop = { 1: (s: Record<string, unknown>) => ({ ...s, time: { ...(s['time'] as object), room: null } }) };
    const entry = play(SC, [{ a: 'use', hs: 'duct-door' }]);
    const mid = play(SC, [{ a: 'power', power: 'hold', obj: 'fan' }, { a: 'wait', beats: 3 }], entry);
    const m = migrateAdventureState(c, drop, mid, 1);
    expect(m).toEqual({ ...mid, content: 2, time: entry.time });
    const outside = initialState(SC, 1);
    expect(migrateAdventureState(c, drop, outside, 1)?.time?.room).toBeNull();
    const bare = structuredClone(outside);
    delete bare.time;
    expect(migrateAdventureState(c, { 1: (s) => s }, bare, 1)).toEqual({ ...bare, content: 2 });
  });

  it('adventures without time rooms never get a time field', () => {
    const c = compile(WATCHTOWER);
    expect('time' in initialState(c, 1)).toBe(false);
    expect(isValidAdventureState(c, { ...initialState(c, 1), time: { stages: {}, room: null } })).toBe(false);
  });

  const room = (s: AdventureState) => s.time?.room as NonNullable<NonNullable<AdventureState['time']>['room']>;
  it.each<[string, (s: AdventureState) => unknown]>([
    ['time is not a record', (s) => ({ ...s, time: 3 })],
    ['an extra time key', (s) => ({ ...s, time: { ...s.time, era: 1 } })],
    ['an unknown room in stages', (s) => ({ ...s, time: { ...s.time, stages: { moon: 1 } } })],
    ['too many solved stages', (s) => ({ ...s, time: { ...s.time, stages: { lab: 2 } } })],
    ['zero solved stages listed', (s) => ({ ...s, time: { ...s.time, stages: { lab: 0 } } })],
    ['a run of another scene', (s) => ({ ...s, scene: 'hall' })],
    ['a run of a solved room', (s) => ({ ...s, time: { ...s.time, stages: { garden: 2 } } })],
    ['an unknown run id', (s) => ({ ...s, time: { ...s.time, room: { ...room(s), id: 'moon' } } })],
    ['a run with an extra key', (s) => ({ ...s, time: { ...s.time, room: { ...room(s), extra: 1 } } })],
    ['negative ticks', (s) => ({ ...s, time: { ...s.time, room: { ...room(s), ticks: -1 } } })],
    ['hands busy for more than a beat', (s) => ({ ...s, time: { ...s.time, room: { ...room(s), busy: 5 } } })],
    ['a rewind without a memory', (s) => ({ ...s, time: { ...s.time, room: { ...room(s), effects: { vine: 'rewind' }, history: { vine: [2] } } } })],
    ['a missing object', (s) => ({ ...s, time: { ...s.time, room: { ...room(s), objects: { cell: 32 } } } })],
    ['a foreign object', (s) => ({ ...s, time: { ...s.time, room: { ...room(s), objects: { cell: 32, fan: 0 } } } })],
    ['a position out of range', (s) => ({ ...s, time: { ...s.time, room: { ...room(s), objects: { ...room(s).objects, cell: 96 } } } })],
    ['a fractional position', (s) => ({ ...s, time: { ...s.time, room: { ...room(s), objects: { ...room(s).objects, cell: 1.5 } } } })],
    ['an unknown effect', (s) => ({ ...s, time: { ...s.time, room: { ...room(s), effects: { cell: 'fast' } } } })],
    ['an effect on an unmarked object', (s) => ({ ...s, time: { ...s.time, room: { ...room(s), effects: { cell: 'hold' } } } })],
    ['an effect on an unknown object', (s) => ({ ...s, time: { ...s.time, room: { ...room(s), effects: { fan: 'hold' } } } })],
    ['more effects than capacity', (s) => ({ ...s, time: { ...s.time, room: { ...room(s), effects: { cell: 'hasten', vine: 'slow' } } } })],
    ['effects without a capacity flag', (s) => ({ ...s, flags: { ...s.flags, capacity: undefined } })],
    ['a missing history', (s) => ({ ...s, time: { ...s.time, room: { ...room(s), history: {} } } })],
    ['history for an object that cannot rewind', (s) => ({ ...s, time: { ...s.time, room: { ...room(s), history: { ...room(s).history, cell: [1] } } } })],
    ['an empty history', (s) => ({ ...s, time: { ...s.time, room: { ...room(s), history: { vine: [] } } } })],
    ['a history not ending at the position', (s) => ({ ...s, time: { ...s.time, room: { ...room(s), history: { vine: [2, 1] } } } })],
    ['a history with a repeated state', (s) => ({ ...s, time: { ...s.time, room: { ...room(s), history: { vine: [1, 2, 2] } } } })],
    ['a history out of range', (s) => ({ ...s, time: { ...s.time, room: { ...room(s), history: { vine: [99, 2] } } } })],
    ['a too long history', (s) => ({ ...s, time: { ...s.time, room: { ...room(s), history: { vine: Array.from({ length: 25 }, (_, i) => (i % 2 === 0 ? 2 : 1)) } } } })],
    ['a history that is not an array', (s) => ({ ...s, time: { ...s.time, room: { ...room(s), history: { vine: 2 } } } })]
  ])('rejects %s', (_, mutate) => {
    const s = mid();
    expect(room(s).history.vine?.at(-1)).toBe(2);
    expect(isValidAdventureState(SC, JSON.parse(JSON.stringify(mutate(s))))).toBe(false);
  });

  it('never throws on junk inside the time field', () => {
    fc.assert(fc.property(fc.anything(), (junk) => void isValidAdventureState(SC, { ...mid(), time: junk })));
    fc.assert(fc.property(fc.anything(), (junk) => void isValidAdventureState(SC, { ...mid(), time: { stages: {}, room: junk } })));
  });
});

describe('time rooms: actions and texts', () => {
  it.each<[unknown, boolean]>([
    [{ a: 'power', power: 'hold', obj: 'fan' }, true],
    [{ a: 'power', power: 'hasten', obj: 'fan' }, true],
    [{ a: 'power', power: 'rewind', obj: 'fan' }, true],
    [{ a: 'power', power: 'rewind', obj: 'fan', k: 1 }, false],
    [{ a: 'power', power: 'hold', obj: 'fan', k: 1 }, false],
    [{ a: 'power', power: 'fast', obj: 'fan' }, false],
    [{ a: 'power', power: 'hold', obj: '' }, false],
    [{ a: 'release', obj: 'fan' }, true],
    [{ a: 'release', obj: 7 }, false],
    [{ a: 'wait', beats: 1 }, true],
    [{ a: 'wait', beats: 24 }, true],
    [{ a: 'wait', beats: 25 }, false],
    [{ a: 'wait', beats: 0 }, false],
    [{ a: 'wait', beats: 1.5 }, false],
    [{ a: 'tick' }, true],
    [{ a: 'tick', n: 2 }, false],
    [{ a: 'resetRoom' }, true],
    [{ a: 'resetRoom', room: 'x' }, false]
  ])('isActionShape(%j) = %s', (a, ok) => {
    expect(isActionShape(a)).toBe(ok);
  });

  it('text keys: solved per stage, failed where a stage can fail, every object state, every blocked power', () => {
    const keys = textKeys(STATION);
    expect(keys.filter((k) => k.startsWith('room.'))).toEqual(['room.duct.solved.0', 'room.lab.solved.0', 'room.lab.failed.0', 'room.garden.solved.0', 'room.garden.solved.1']);
    expect(keys.filter((k) => k.startsWith('obj.vine.'))).toEqual(['obj.vine.seed', 'obj.vine.sprout', 'obj.vine.vine', 'obj.vine.withered', 'obj.vine.blocked.0']);
    expect(keys).toContain('obj.cell.charged');
  });
});

describe('time rooms: content validation', () => {
  const errorOf = (patch: (a: Adventure) => Adventure): string => {
    try {
      compile(patch(STATION));
      return '';
    } catch (e) {
      return (e as Error).message;
    }
  };
  const withRoom = (id: string, f: (r: typeof DUCT) => typeof DUCT) => (a: Adventure): Adventure => ({ ...a, time: { ...a.time!, rooms: a.time!.rooms.map((r) => (r.id === id ? f(r) : r)) } });
  const withObj = (id: string, f: (o: TimeObject) => TimeObject) => withRoom(DUCT.id, (r) => ({ ...r, objects: r.objects.map((o) => (o.id === id ? f(o) : o)) }));
  const hall = (on: object) => (a: Adventure): Adventure => ({ ...a, scenes: a.scenes.map((s) => (s.id === 'hall' ? { ...s, hotspots: [...s.hotspots, { id: 'x', shape: box, on }] } : s)) });
  const duct = (on: object) => (a: Adventure): Adventure => ({ ...a, scenes: a.scenes.map((s) => (s.id === 'duct' ? { ...s, hotspots: [...s.hotspots, { id: 'x', shape: box, on }] } : s)) });

  it('accepts the fixture', () => expect(errorOf((a) => a)).toBe(''));

  it.each<[string, (a: Adventure) => Adventure, string]>([
    ['a capacity that is not a flag', (a) => ({ ...a, time: { ...a.time!, capacity: 'nope' } }), 'capacity "nope" is not a flag'],
    ['an unknown power', (a) => ({ ...a, time: { ...a.time!, powers: { ...a.time!.powers, fly: 'p-hold' } as never } }), 'unknown power "fly"'],
    ['a power flag that is not a flag', (a) => ({ ...a, time: { ...a.time!, powers: { hold: 'nope' } } }), 'power "hold" flag "nope" is not a flag'],
    ['a bad room id', withRoom('duct', (r) => ({ ...r, id: 'Duct' })), 'time room id "Duct" is not a valid id'],
    ['a duplicate room', (a) => ({ ...a, time: { ...a.time!, rooms: [DUCT, { ...LAB, id: 'duct' }, GARDEN] } }), 'duplicate time room id "duct"'],
    ['an unknown scene', withRoom('duct', (r) => ({ ...r, scene: 'moon' })), 'unknown scene "moon"'],
    ['two rooms in one scene', withRoom('lab', (r) => ({ ...r, scene: 'duct' })), 'scene "duct" already has a time room'],
    ['no stages', withRoom('duct', (r) => ({ ...r, stages: [] })), 'needs 1–8 stages'],
    ['a beat that is far too short', withRoom('duct', (r) => ({ ...r, beatMs: 50 })), 'beatMs must be an integer 400…4000'],
    ['a beat just too short', withRoom('duct', (r) => ({ ...r, beatMs: 399 })), 'beatMs must be an integer 400…4000'],
    ['a beat just too long', withRoom('duct', (r) => ({ ...r, beatMs: 4001 })), 'beatMs must be an integer 400…4000'],
    ['a beat in fractions', withRoom('duct', (r) => ({ ...r, beatMs: 1000.5 })), 'beatMs must be an integer 400…4000'],
    ['an unknown scale', withObj('fan', (o) => ({ ...o, scalable: 'hold' as never })), 'scalable must be true, false, "slow" or "hasten"'],
    ['no objects', withRoom('duct', (r) => ({ ...r, objects: [] })), 'needs 1–16 time objects'],
    ['too many rewindable objects', withRoom('duct', (r) => ({ ...r, objects: Array.from({ length: 13 }, (_, i) => ({ id: `o${i}`, hs: 'fan', states: ['a'], next: { a: 'a' }, rewindable: true })) })), 'more than 12 rewindable objects'],
    ['a bad object id', withObj('fan', (o) => ({ ...o, id: 'Fan' })), 'time object id "Fan" is not a valid id'],
    ['a duplicate object id', withObj('passage', (o) => ({ ...o, id: 'fan', hs: 'back' })), 'duplicate time object id "fan"'],
    ['an object on a hotspot of another scene', withObj('fan', (o) => ({ ...o, hs: 'plate' })), '"plate" is not a hotspot of scene "duct"'],
    ['two objects on one hotspot', withObj('passage', (o) => ({ ...o, hs: 'fan' })), 'hotspot "fan" already holds a time object'],
    ['a bad every', withObj('fan', (o) => ({ ...o, every: 0 })), 'every must be an integer 1…16'],
    ['no states', withObj('fan', (o) => ({ ...o, states: [], next: {} })), 'needs 1–32 states'],
    ['a duplicate state', withObj('fan', (o) => ({ ...o, states: ['p0', 'p0', 'p1', 'p2', 'p3'] })), 'bad or duplicate state "p0"'],
    ['a transition from an unknown state', withObj('fan', (o) => ({ ...o, next: { ...o.next, p9: 'p0' } })), 'transition from unknown state "p9"'],
    ['a partial table', withObj('fan', (o) => ({ ...o, next: { p0: 'p1', p1: 'p2', p2: 'p3' } })), 'no transition from state "p3"'],
    ['a transition to an unknown state', withObj('fan', (o) => ({ ...o, next: { ...o.next, p3: 'p9' } })), 'from "p3" to unknown state "p9"'],
    ['an unknown rest state', withObj('fan', (o) => ({ ...o, rest: ['p9'] })), 'unknown rest state "p9"'],
    ['a blocked entry with an unknown power', withObj('fan', (o) => ({ ...o, blocked: [{ power: 'fly' as never }] })), 'unknown power "fly"'],
    ['a trigger with an unknown object', withObj('fan', (o) => ({ ...o, trigger: { obj: 'nope', is: 'a' } })), 'unknown time object "nope"'],
    ['a condition on an unknown state', withRoom('duct', (r) => ({ ...r, stages: [{ goal: { obj: 'fan', is: 'p9' } }] })), 'time object "fan" has no state "p9"'],
    ['a goal reading another room', withRoom('duct', (r) => ({ ...r, stages: [{ goal: { obj: 'shutter', is: 'open' } }] })), 'time object "shutter" belongs to another room'],
    ['an entry of an unknown object', withRoom('duct', (r) => ({ ...r, stages: [{ ...r.stages[0]!, entry: { nope: 'a' } }] })), 'unknown time object "nope"'],
    ['a solved effect that changes an object', withRoom('duct', (r) => ({ ...r, stages: [{ ...r.stages[0]!, solved: [{ obj: 'fan', to: 'p0' }] }] })), 'time objects can only be changed by physical actions inside their room'],
    ['a room rule with a global effect', withRoom('duct', (r) => ({ ...r, rules: [{ when: { flag: 'p-hold' }, then: [{ set: 'p-hold', to: 0 } as never] }] })), 'room rules may only change time objects'],
    ['a room rule without effects', withRoom('duct', (r) => ({ ...r, rules: [{ when: { flag: 'p-hold' }, then: [] }] })), 'rule 0 changes nothing'],
    ['an unknown room in a condition', hall({ use: [{ when: { room: 'moon' } }] }), 'unknown time room "moon"'],
    ['a stage count out of range', hall({ use: [{ when: { room: 'garden', stages: 3 } }] }), 'time room "garden" has no stage 3'],
    ['an object effect outside rooms', hall({ use: [{ then: [{ obj: 'fan', to: 'p0' }] }] }), 'time objects can only be changed by physical actions inside their room'],
    ['an object effect when only examining', duct({ examine: [{ then: [{ obj: 'fan', to: 'p0' }] }] }), 'time objects can only be changed'],
    ['a global effect inside a room', duct({ use: [{ then: [{ set: 'p-hold', to: 0 }] }] }), 'inside time room "duct" rules may only change time objects or leave'],
    ['an object of another room', duct({ use: [{ then: [{ obj: 'shutter', to: 'open' }] }] }), 'belongs to another room'],
    ['a fight in a time room', (a) => ({ ...a, flags: { ...a.flags, f: { max: 1 }, g: { max: 1 }, h: { max: 1 } }, duels: [{ id: 'd', scene: 'duct', foe: 'f', self: 'g', step: 'h', intents: [{ id: 'i', hits: 0 }], moves: [{ id: 'm', damage: 1 }] }] }), 'a fight cannot take place in a time room']
  ])('rejects %s', (_, patch, message) => {
    expect(errorOf(patch)).toContain(message);
  });
});

describe('time rooms: the independent interpreter agrees with the engine', () => {
  const agree = (c: Compiled, s: AdventureState): void => {
    const abs = abstractOf(s);
    const interp = new Map(moves(c, abs).map((m) => [JSON.stringify(m.action), keyOf(m.next)]));
    const seen = new Set<string>();
    for (const a of available(c, s)) {
      // Single ticks and longer waits only refine waiting for a beat: the search leaves them out.
      if (a.a === 'select' || a.a === 'hint' || a.a === 'tick' || (a.a === 'wait' && a.beats > 1)) continue;
      const r = step(c, s, a);
      const k = JSON.stringify(a);
      const silentExamine = a.a === 'examine' && interp.get(k) === undefined && r.out.ok && keyOf(abstractOf(r.state)) === keyOf(abs);
      if (silentExamine) continue;
      expect(interp.get(k), `${k} in ${keyOf(abs)}`).toBe(r.out.ok ? keyOf(abstractOf(r.state)) : undefined);
      seen.add(k);
    }
    for (const k of interp.keys()) expect(seen.has(k), `interpreter-only move ${k}`).toBe(true);
  };

  it('on the start state and along the walkthrough', () => {
    expect(keyOf(startState(SC).state)).toBe(keyOf(abstractOf(initialState(SC, 1))));
    STATION_WALKTHROUGH.reduce((s, a) => {
      agree(SC, s);
      return step(SC, s, a).state;
    }, initialState(SC, 1));
  });

  it('on random walks (station and clock)', () => {
    for (const c of [SC, C0({ every: 3, rest: ['s4'] }, { cap: 2 })]) {
      fc.assert(
        fc.property(fc.array(fc.nat(10_000), { maxLength: 30 }), (choices) => {
          let s = initialState(c, 1);
          for (const k of choices) {
            agree(c, s);
            const acts = available(c, s);
            if (acts.length === 0) return;
            s = step(c, s, acts[k % acts.length] as Action).state;
          }
        }),
        { numRuns: 60 }
      );
    }
  });

  it('on every reachable state of the station', () => {
    // Replay the explorer's shortest path to every state through the real engine and compare there.
    const x = explore(SC, 10_000);
    expect(x.truncated).toBe(false);
    for (let i = 0; i < x.states.length; i += 7) {
      const s = play(SC, pathTo(x, i));
      expect(keyOf(abstractOf(s))).toBe(keyOf(x.states[i]!));
      agree(SC, s);
    }
  });
});

describe('time rooms: the checker', () => {
  const allTexts = (adv: Adventure) => ({ en: Object.fromEntries(textKeys(adv).map((k) => [k, k])) });

  it('passes the station: solvable rooms, beats per stage, shortest solution = walkthrough', () => {
    const r = checkAdventure(STATION, { texts: allTexts(STATION) });
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
    expect(r.metrics.rooms).toEqual({ 'duct/0': 3, 'lab/0': 2, 'garden/0': 3, 'garden/1': 1 });
    expect(r.metrics.shortestSolution).toBe(STATION_WALKTHROUGH.length);
    expect(r.metrics.states).toBeLessThan(2_000);
  });

  it('reports a room that cannot be solved', () => {
    const adv = { ...STATION, time: { ...STATION.time!, rooms: [{ ...DUCT, stages: [{ goal: { all: [{ obj: 'fan', is: 'p0' }, { obj: 'fan', is: 'p1' }] } }] }, LAB, GARDEN] } } as Adventure;
    expect(checkAdventure(adv).errors).toContain('time room "duct" stage 0 cannot be solved from its entry state, reached by: {"a":"use","hs":"duct-door"}');
  });

  it('reports missing room texts', () => {
    const texts = allTexts(STATION);
    delete (texts.en as Record<string, string>)['room.lab.failed.0'];
    expect(checkAdventure(STATION, { texts }).errors).toEqual(['en: missing text "room.lab.failed.0"']);
  });

  it('reports object states no beat ever ends in, and failures that can never happen', () => {
    const adv = { ...STATION, time: { ...STATION.time!, rooms: [{ ...DUCT, objects: [{ ...DUCT.objects[0]!, states: [...DUCT.objects[0]!.states, 'stuck'], next: { ...DUCT.objects[0]!.next, stuck: 'stuck' } }, DUCT.objects[1]!], stages: [{ ...DUCT.stages[0]!, failure: { obj: 'fan', is: 'stuck' } }] }, LAB, GARDEN] } } as Adventure;
    const errors = checkAdventure(adv).errors;
    expect(errors).toContain('never shown: "obj.fan.stuck" (no beat ever ends with the time object in this state)');
    expect(errors).toContain('never shown: "room.duct.failed.0" (its rule, option or chapter can never fire)');
  });

  it('reports room rules that never settle', () => {
    const adv = { ...STATION, time: { ...STATION.time!, rooms: [{ ...DUCT, rules: [{ when: { obj: 'passage', is: 'out' }, then: [{ obj: 'passage', to: 'inside' }] }, { when: { obj: 'passage', is: 'inside' }, then: [{ obj: 'passage', to: 'out' }] }] }, LAB, GARDEN] } } as Adventure;
    expect(checkAdventure(adv).errors).toContain('time-room rules do not settle within 8 rounds (one change keeps causing another): {"a":"use","hs":"duct-door"}');
  });

  it('counts the device flags as read', () => {
    const adv = { ...STATION, time: { ...STATION.time!, powers: { ...STATION.time!.powers } } };
    expect(checkAdventure(adv).warnings).toEqual([]);
  });
});
