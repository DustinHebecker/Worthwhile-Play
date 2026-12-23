import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  available, compile, holds, initialState, isValidAdventureState, stateHash, step, textKeys,
  type Action, type Adventure, type AdventureState, type Compiled, type Cond, type Effect, type Hotspot, type Scene
} from '../src';
import { abstractOf, checkAdventure, explore, keyOf, MAX_ERA_TRAVELS, moves, pathTo, startState } from '../src/check';
import { test as interpTest } from '../src/check/interpret';
import { WATCHTOWER } from './fixture';
import { ec, ERAS, ERAS_WALKTHROUGH } from './eras';

const box = { x: 100, y: 100, w: 200, h: 200 };
const play = (c: Compiled, actions: readonly Action[], from = initialState(c, 1)): AdventureState =>
  actions.reduce((s, a) => {
    const r = step(c, s, a);
    expect(r.out.ok, `${JSON.stringify(a)} → ${JSON.stringify(r.out)}`).toBe(true);
    return r.state;
  }, from);
const allTexts = (adv: Adventure) => ({ en: Object.fromEntries(textKeys(adv).map((k) => [k, k])) });
const withScene = (id: string, change: (s: Scene) => Scene, adv: Adventure = ERAS): Adventure => ({ ...adv, scenes: adv.scenes.map((s) => (s.id === id ? change(s) : s)) });
const addSpot = (id: string, hs: Hotspot, adv: Adventure = ERAS): Adventure => withScene(id, (s) => ({ ...s, hotspots: [...s.hotspots, hs] }), adv);
const compileErrors = (adv: Adventure): string => {
  try {
    compile(adv);
    return '';
  } catch (e) {
    return (e as Error).message;
  }
};

/** In the past, right after story travel. */
const PAST = ERAS_WALKTHROUGH.slice(0, 1);
/** Back in the past hall with the seedling rooted. */
const PLANTED = ERAS_WALKTHROUGH.slice(0, 5);
/** Back now, before going down. */
const BACK = ERAS_WALKTHROUGH.slice(0, 6);

describe('eras: story travel (§ 9.1, § 9.6)', () => {
  it('moves to the same location in the target era and reports the new era', () => {
    const s0 = initialState(ec(), 1);
    const r = step(ec(), s0, { a: 'use', hs: 'console' });
    expect(r.out.ok).toBe(true);
    expect(r.state.scene).toBe('hall-past');
    expect(r.state.flags['console-on']).toBe(1);
    expect(r.out.ok && r.out.events).toEqual([{ type: 'era', era: 'past' }, { type: 'moved', scene: 'hall-past' }]);
    expect(r.state.visited).toEqual(['hall-now', 'hall-past']);
  });

  it('stores nothing new: the era is the current scene’s, so a state has the same shape as before', () => {
    const s = play(ec(), PAST);
    expect(Object.keys(s).sort()).toEqual(Object.keys(initialState(ec(), 1)).sort());
    expect(ec().sceneEra.get(s.scene)).toBe(0);
  });

  it('goes to `at` when given', () => {
    const adv = withScene('hall-now', (s) => ({ ...s, hotspots: [...s.hotspots, { id: 'jump', shape: box, on: { use: [{ then: [{ travelEra: 'past', at: 'planter' }] }] } }] }));
    const c = compile(adv);
    const r = step(c, initialState(c, 1), { a: 'use', hs: 'jump' });
    expect(r.state.scene).toBe('planter');
    expect(r.state.time?.room?.id).toBe('planter');
    expect(r.out.ok && r.out.events[0]).toEqual({ type: 'era', era: 'past' });
  });

  it('runs the arrival scene’s onEnter rules', () => {
    const adv = withScene('hall-past', (s) => ({ ...s, onEnter: [{ when: { not: { visited: 'planter' } } }] }));
    const c = compile(adv);
    const r = step(c, initialState(c, 1), { a: 'use', hs: 'console' });
    expect(r.out.ok && r.out.text).toEqual(['hs.hall-now.console.use.0', 'scene.hall-past.enter.0']);
  });

  it('the shortest playthrough travels twice and ends in the vault', () => {
    const s = play(ec(), ERAS_WALKTHROUGH);
    expect(s.ended).toBe('found');
    expect(s.visited).toEqual(['hall-now', 'hall-past', 'planter', 'vault']);
  });

  it('a story travel without a target stays put (content `compile` rejects; the engine must not throw)', () => {
    const forged: Compiled = { ...ec(), sceneAt: new Map() };
    const r = step(forged, initialState(forged, 1), { a: 'use', hs: 'console' });
    expect(r.out.ok).toBe(true);
    expect(r.state.scene).toBe('hall-now');
    expect(r.out.ok && r.out.events).toEqual([]);
  });
});

describe('eras: the map never crosses eras', () => {
  it('travels within the era, never to a visited scene of another era in the same region', () => {
    const s = play(ec(), [...BACK, { a: 'use', hs: 'store-door' }]);
    const travel = available(ec(), s).filter((a) => a.a === 'travel');
    expect(travel).toEqual([{ a: 'travel', scene: 'hall-now' }]);
    expect(step(ec(), s, { a: 'travel', scene: 'hall-past' }).out).toEqual({ ok: false, reason: 'not-reachable' });
    expect(step(ec(), s, { a: 'travel', scene: 'planter' }).out).toEqual({ ok: false, reason: 'not-reachable' });
    const past = play(ec(), PLANTED);
    expect(available(ec(), past).filter((a) => a.a === 'travel')).toEqual([{ a: 'travel', scene: 'planter' }]);
  });

  it('the interpreter applies the same boundary', () => {
    const s = abstractOf(play(ec(), [...BACK, { a: 'use', hs: 'store-door' }]));
    expect(moves(ec(), s).filter((m) => m.action.a === 'travel').map((m) => m.action)).toEqual([{ a: 'travel', scene: 'hall-now' }]);
  });
});

describe('eras: derived links (forward causality, T7)', () => {
  const roots: Cond = { link: 'roots' };

  it('hold from their era on, while their earlier-era fact holds', () => {
    const now = initialState(ec(), 1);
    expect(holds(roots, now, ec())).toBe(false);
    const planted = play(ec(), PLANTED);
    expect(planted.flags.planted).toBe(1);
    // In the past the later fact does not exist yet.
    expect(holds(roots, planted, ec())).toBe(false);
    expect(holds(roots, { ...planted, scene: 'hall-now' }, ec())).toBe(true);
    expect(holds(roots, { ...now, scene: 'hall-now', flags: { planted: 1 } }, ec())).toBe(true);
  });

  it('are false without the compiled adventure, or for an unknown link', () => {
    const s = { ...play(ec(), BACK) };
    expect(holds(roots, s)).toBe(false);
    expect(holds({ link: 'nope' }, s, ec())).toBe(false);
  });

  it('the interpreter agrees, also before the link’s era', () => {
    for (const s of [initialState(ec(), 1), play(ec(), PLANTED), play(ec(), BACK)]) expect(interpTest(roots, abstractOf(s), ec())).toBe(holds(roots, s, ec()));
    expect(interpTest(roots, abstractOf(play(ec(), BACK)))).toBe(false);
    expect(interpTest({ link: 'nope' }, abstractOf(play(ec(), BACK)), ec())).toBe(false);
  });

  it('open a new route: the crack appears only after planting in the past', () => {
    // The beacon does nothing before the seedling has rooted.
    expect(step(ec(), play(ec(), PAST), { a: 'use', hs: 'beacon' }).state.scene).toBe('hall-past');
    const back = play(ec(), BACK);
    expect(back.scene).toBe('hall-now');
    expect(available(ec(), back)).toContainEqual({ a: 'use', hs: 'crack' });
    expect(available(ec(), initialState(ec(), 1))).not.toContainEqual({ a: 'use', hs: 'crack' });
  });

  it('chain: a link may read a link of an earlier era', () => {
    const adv: Adventure = { ...ERAS, eras: [{ id: 'past' }, { id: 'mid' }, { id: 'now' }], links: [{ id: 'sapling', era: 'mid', when: { flag: 'planted' } }, { id: 'roots', era: 'now', when: { link: 'sapling' } }] };
    const c = compile(adv);
    expect(holds({ link: 'roots' }, { ...play(c, PLANTED), scene: 'hall-now' }, c)).toBe(true);
  });
});

describe('eras: saves', () => {
  it('a state in each era survives JSON and validates; play continues the same', () => {
    for (const n of [1, 3, 4, 5]) {
      const s = play(ec(), ERAS_WALKTHROUGH.slice(0, n));
      const back = JSON.parse(JSON.stringify(s)) as unknown;
      expect(isValidAdventureState(ec(), back)).toBe(true);
      const rest = ERAS_WALKTHROUGH.slice(n);
      expect(stateHash(play(ec(), rest, back as AdventureState))).toBe(stateHash(play(ec(), rest, s)));
    }
  });

  it('adventures without eras keep their states and hashes (no era field anywhere)', () => {
    const c = compile(WATCHTOWER);
    const s = initialState(c, 7);
    expect(c.eras.size).toBe(0);
    expect(c.sceneEra.size).toBe(0);
    expect(JSON.stringify(s)).not.toContain('era');
  });
});

describe('eras: content validation', () => {
  const expectError = (adv: Adventure, msg: string): void => expect(compileErrors(adv)).toContain(msg);

  it('accepts the fixture', () => {
    expect(compileErrors(ERAS)).toBe('');
  });

  it('era ids: valid and unique', () => {
    expectError({ ...ERAS, eras: [{ id: 'past' }, { id: 'past' }, { id: 'now' }] }, 'duplicate era id "past"');
    expectError({ ...ERAS, eras: [{ id: 'Past' }, { id: 'now' }] }, 'era id "Past" is not a valid id');
  });

  it('scenes: a known era required with eras; era and location forbidden without', () => {
    expectError(withScene('store', ({ era: _, ...s }) => s), 'scene "store": needs a known era (got "undefined")');
    expectError(withScene('store', (s) => ({ ...s, era: 'later' })), 'scene "store": needs a known era (got "later")');
    const { eras: _e, ...noEras } = ERAS;
    expectError(noEras, 'scene "hall-now": era and location need eras (Adventure.eras)');
    expectError(noEras, 'links need eras (Adventure.eras)');
    expectError({ ...WATCHTOWER, scenes: WATCHTOWER.scenes.map((s, i) => (i === 0 ? { ...s, location: 'x' } : s)) }, 'era and location need eras');
  });

  it('(location, era) → scene is unique; locations are ids', () => {
    expectError(withScene('store', (s) => ({ ...s, location: 'hall' })), 'scene "store": location "hall" already has scene "hall-now" in era "now"');
    expectError(withScene('store', (s) => ({ ...s, location: 'Hall' })), 'scene "store": location "Hall" is not a valid id');
    // The same location in two eras is the point.
    expect(compileErrors(withScene('store', (s) => ({ ...s, location: 'store' })))).toBe('');
  });

  it('flags: an era fact names a known era', () => {
    expectError({ ...ERAS, flags: { ...ERAS.flags, planted: { max: 1, era: 'later' } } }, 'flag "planted": unknown era "later"');
  });

  it('device, fight and network flags cannot be era facts', () => {
    expectError({ ...ERAS, flags: { ...ERAS.flags, capacity: { max: 1, era: 'now' } } }, 'flag "capacity" belongs to the device, a network or a pursuit and cannot be an era fact');
    const fight: Adventure = {
      ...ERAS,
      flags: { ...ERAS.flags, foe: { max: 1, era: 'now' }, self: { max: 2 }, step: { max: 1 } },
      duels: [{ id: 'd', scene: 'store', foe: 'foe', self: 'self', step: 'step', intents: [{ id: 'i', hits: 1 }], moves: [{ id: 'm', damage: 1 }] }]
    };
    expectError(fight, 'duel "d": fight flag "foe" cannot be an era fact');
    const net: Adventure = {
      ...ERAS,
      flags: { ...ERAS.flags, a: { max: 1, era: 'now' }, b: { max: 1 }, sl: { max: 1 } },
      networks: [{ id: 'n', basins: ['a', 'b'], sluices: [{ flag: 'sl', from: 'a', to: 'b' }] }]
    };
    expectError(net, 'flag "a" belongs to the device, a network or a pursuit and cannot be an era fact');
  });

  it('era facts are set only by content of their era', () => {
    expectError(addSpot('hall-now', { id: 'x', shape: box, on: { use: [{ then: [{ set: 'planted', to: 1 }] }] } }), 'hotspot hall-now/x use[0]: flag "planted" is a fact of era "past": only scenes and time rooms of that era may set it');
    const combo: Adventure = { ...ERAS, items: [{ id: 'a' }, { id: 'b' }], start: { ...ERAS.start, items: ['a', 'b'] }, combinations: [{ items: ['a', 'b'], rules: [{ then: [{ add: 'planted', by: 1 }] }] }] };
    expectError(combo, 'combination a+b[0]: flag "planted" is a fact of era "past"');
  });

  it('backward reads: content of an era reads no fact of a later era (flag, room, link)', () => {
    expectError(addSpot('hall-past', { id: 'x', shape: box, visible: { flag: 'console-on' } }), 'hotspot hall-past/x: reads flag "console-on", a fact of a later era (changes flow only forward)');
    expectError(addSpot('hall-past', { id: 'x', shape: box, visible: { link: 'roots' } }), 'hotspot hall-past/x: reads link "roots", a fact of a later era');
    const lateRoom: Adventure = { ...ERAS, time: { ...ERAS.time!, rooms: [{ ...ERAS.time!.rooms[0]!, scene: 'store', objects: [{ ...ERAS.time!.rooms[0]!.objects[0]!, hs: 'back' }], stages: [{ goal: { obj: 'seedling', is: 'rooted' } }] }] } };
    expectError(addSpot('hall-past', { id: 'x', shape: box, on: { use: [{ when: { room: 'planter' } }] } }, lateRoom), 'hotspot hall-past/x use[0]: reads time room "planter", a fact of a later era');
    // Reading an earlier era's fact is forward causality.
    expect(compileErrors(addSpot('hall-now', { id: 'x', shape: box, visible: { flag: 'planted' } }))).toBe('');
  });

  it('links: known era and ids; only earlier-era facts; no cycles', () => {
    expectError({ ...ERAS, links: [{ id: 'roots', era: 'later', when: { flag: 'planted' } }] }, 'link "roots": unknown era "later"');
    expectError({ ...ERAS, links: [...ERAS.links!, { id: 'roots', era: 'now', when: { flag: 'planted' } }] }, 'duplicate link id "roots"');
    expectError(addSpot('hall-now', { id: 'x', shape: box, visible: { link: 'nope' } }), 'hotspot hall-now/x: unknown link "nope"');
    // Backward: a past link reading a fact of now; same era is not earlier either.
    expectError({ ...ERAS, links: [{ id: 'roots', era: 'past', when: { flag: 'console-on' } }] }, 'link "roots": reads flag "console-on", which is not a fact of an earlier era (backward link)');
    expectError({ ...ERAS, links: [{ id: 'roots', era: 'now', when: { flag: 'console-on' } }] }, 'reads flag "console-on", which is not a fact of an earlier era');
    expectError({ ...ERAS, links: [{ id: 'roots', era: 'now', when: { flag: 'capacity' } }] }, 'reads flag "capacity", which is not a fact of an earlier era');
    expectError({ ...ERAS, links: [{ id: 'roots', era: 'past', when: { room: 'planter' } }] }, 'reads time room "planter", which is not a fact of an earlier era');
    expect(compileErrors({ ...ERAS, links: [{ id: 'roots', era: 'now', when: { all: [{ room: 'planter' }, { not: { flag: 'planted', eq: 0 } }, { any: [{ flag: 'planted' }] }] } }] })).toBe('');
    expectError({ ...ERAS, links: [{ id: 'roots', era: 'now', when: { visited: 'planter' } }] }, 'link "roots": a link reads only era facts (era flags, time rooms, other links), not {"visited":"planter"}');
    expectError({ ...ERAS, links: [{ id: 'roots', era: 'now', when: { flag: 'nope' } }] }, 'link "roots": unknown flag "nope"');
    const cycle: Adventure = { ...ERAS, links: [{ id: 'a', era: 'now', when: { link: 'b' } }, { id: 'b', era: 'now', when: { link: 'a' } }] };
    expectError(cycle, 'links form a cycle through "a"');
    expectError(cycle, 'link "a": reads link "b", which is not a fact of an earlier era (backward link)');
    expectError({ ...ERAS, links: [{ id: 'a', era: 'now', when: { link: 'a' } }] }, 'links form a cycle through "a"');
    expectError({ ...ERAS, links: [{ id: 'a', era: 'now', when: { link: 'zz' } }] }, 'link "a": reads link "zz", which is not a fact of an earlier era');
  });

  it('story travel: a known era, a target, not the current era; never from a dialogue', () => {
    const travel = (e: Effect, where = 'hall-now'): Adventure => addSpot(where, { id: 'x', shape: box, on: { use: [{ then: [e] }] } });
    expectError(travel({ travelEra: 'later' }), 'hotspot hall-now/x use[0]: unknown era "later"');
    expectError(travel({ travelEra: 'now' }), 'hotspot hall-now/x use[0]: already in era "now"');
    expectError(travel({ travelEra: 'past', at: 'nope' }), 'unknown scene "nope"');
    expectError(travel({ travelEra: 'past', at: 'store' }), 'scene "store" is not in era "past"');
    expectError(travel({ travelEra: 'past' }, 'store'), 'hotspot store/x use[0]: scene "store" has no location in era "past" (give `at`)');
    expectError(travel({ travelEra: 'past' }, 'vault'), 'scene "vault" has no location in era "past"');
    const combo = (e: Effect): Adventure => ({ ...ERAS, items: [{ id: 'a' }, { id: 'b' }], start: { ...ERAS.start, items: ['a', 'b'] }, combinations: [{ items: ['a', 'b'], rules: [{ then: [e] }] }] });
    expectError(combo({ travelEra: 'past' }), 'combination a+b[0]: travel to era "past" needs a target scene (`at`): the current place is not known here');
    expect(compileErrors(combo({ travelEra: 'past', at: 'hall-past' }))).toBe('');
    const dlg: Adventure = { ...ERAS, dialogues: [{ id: 'd', nodes: [{ id: 'n', options: [{ id: 'o', then: [{ travelEra: 'past', at: 'hall-past' }], next: null }] }] }] };
    expectError(dlg, 'dialogue d/n/o: dialogue options cannot start dialogues or change scenes');
    // Inside a time room, hotspot rules only change objects or leave.
    expectError(addSpot('planter', { id: 'x', shape: box, on: { use: [{ then: [{ travelEra: 'now', at: 'hall-now' }] }] } }), 'inside time room "planter" rules may only change time objects or leave');
    // A solved stage may travel (story beat after a room).
    const solvedTravel: Adventure = { ...ERAS, time: { ...ERAS.time!, rooms: [{ ...ERAS.time!.rooms[0]!, stages: [{ goal: { obj: 'seedling', is: 'rooted' }, solved: [{ set: 'planted', to: 1 }, { travelEra: 'now', at: 'hall-now' }] }] }] } };
    expect(compileErrors(solvedTravel)).toBe('');
  });

  it('exact refusals around eras: sluice flags, scenes without eras, links to unknown rooms and links, fight rewards', () => {
    const net: Adventure = {
      ...ERAS,
      flags: { ...ERAS.flags, a: { max: 1 }, b: { max: 1 }, sl: { max: 1, era: 'now' } },
      networks: [{ id: 'n', basins: ['a', 'b'], sluices: [{ flag: 'sl', from: 'a', to: 'b' }] }]
    };
    expectError(net, 'flag "sl" belongs to the device, a network or a pursuit and cannot be an era fact');
    const { eras: _e, links: _l, ...noEras } = ERAS;
    // `store` names an era but no location.
    expectError(noEras, 'scene "store": era and location need eras (Adventure.eras)');
    expectError({ ...ERAS, links: [{ id: 'roots', era: 'now', when: { room: 'nope' } }] }, 'link "roots": reads time room "nope", which is not a fact of an earlier era (backward link)');
    // An unknown link is not a cycle.
    expect(compileErrors({ ...ERAS, links: [{ id: 'roots', era: 'now', when: { link: 'zz' } }] })).not.toContain('cycle');
    const fight: Adventure = {
      ...ERAS,
      flags: { ...ERAS.flags, foe: { max: 1 }, self: { max: 2 }, step: { max: 1 } },
      duels: [{ id: 'd', scene: 'store', foe: 'foe', self: 'self', step: 'step', intents: [{ id: 'i', hits: 1 }], moves: [{ id: 'm', damage: 1 }], won: [{ set: 'planted', to: 1 }] }]
    };
    expectError(fight, 'duel "d" won: flag "planted" is a fact of era "past": only scenes and time rooms of that era may set it');
  });

  it('a link of the first era may read nothing and be read by a later link', () => {
    const links = [{ id: 'always', era: 'past', when: { all: [] } }, { id: 'roots', era: 'now', when: { all: [{ flag: 'planted' }, { link: 'always' }] } }];
    expect(compileErrors({ ...ERAS, links })).toBe('');
  });

  it('content without a place may `go` anywhere, and refuses unknown networks and clues', () => {
    const combo = (e: Effect): Adventure => ({ ...ERAS, items: [{ id: 'a' }, { id: 'b' }], start: { ...ERAS.start, items: ['a', 'b'] }, combinations: [{ items: ['a', 'b'], rules: [{ then: [e] }] }] });
    expect(compileErrors(combo({ go: 'store' }))).toBe('');
    expect(compileErrors(combo({ go: 'planter' }))).toBe('');
    expectError(combo({ flow: 'nope' }), 'combination a+b[0]: unknown network "nope"');
    expectError(combo({ learn: 'nope' }), 'combination a+b[0]: unknown clue "nope"');
  });

  it('`go` never changes the era', () => {
    expectError(addSpot('hall-now', { id: 'x', shape: box, on: { use: [{ then: [{ go: 'hall-past' }] }] } }), 'hotspot hall-now/x use[0]: "go" cannot change the era (story travel: travelEra)');
  });

  it('text keys: one name per era', () => {
    expect(textKeys(ERAS).filter((k) => k.startsWith('era.'))).toEqual(['era.past.name', 'era.now.name']);
    expect(textKeys(WATCHTOWER).some((k) => k.startsWith('era.'))).toBe(false);
  });
});

describe('eras: the independent interpreter agrees with the engine', () => {
  const agree = (c: Compiled, s: AdventureState): void => {
    const abs = abstractOf(s);
    const interp = new Map(moves(c, abs).map((m) => [JSON.stringify(m.action), keyOf(m.next)]));
    const seen = new Set<string>();
    for (const a of available(c, s)) {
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

  it('on the start state and every reachable state', () => {
    expect(keyOf(startState(ec()).state)).toBe(keyOf(abstractOf(initialState(ec(), 1))));
    const x = explore(ec(), 10_000);
    expect(x.truncated).toBe(false);
    for (let i = 0; i < x.states.length; i++) {
      const s = play(ec(), pathTo(x, i));
      expect(keyOf(abstractOf(s))).toBe(keyOf(x.states[i]!));
      agree(ec(), s);
    }
  });

  it('on random walks', () => {
    fc.assert(
      fc.property(fc.array(fc.nat(10_000), { maxLength: 30 }), (choices) => {
        let s = initialState(ec(), 1);
        for (const k of choices) {
          agree(ec(), s);
          const acts = available(ec(), s);
          if (acts.length === 0) return;
          s = step(ec(), s, acts[k % acts.length] as Action).state;
        }
      }),
      { numRuns: 100 }
    );
  });

  it('travels with `at` alike', () => {
    const adv: Adventure = { ...ERAS, items: [{ id: 'a' }, { id: 'b' }], start: { ...ERAS.start, items: ['a', 'b'] }, combinations: [{ items: ['a', 'b'], rules: [{ when: { in: 'hall-now' }, then: [{ travelEra: 'past', at: 'planter' }] }] }] };
    const c = compile(adv);
    agree(c, initialState(c, 1));
    const m = moves(c, abstractOf(initialState(c, 1))).find((x) => x.action.a === 'combine');
    expect(m?.next.scene).toBe('planter');
  });
});

describe('eras: the checker', () => {
  it('passes the fixture: metrics with era travels', () => {
    const r = checkAdventure(ERAS, { texts: allTexts(ERAS) });
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
    expect(r.metrics.shortestSolution).toBe(ERAS_WALKTHROUGH.length);
    expect(r.metrics.eraTravels).toBe(2);
    expect(r.metrics.rooms).toEqual({ 'planter/0': 1 });
  });

  it('reports no era metric for adventures without eras', () => {
    expect(checkAdventure(WATCHTOWER).metrics.eraTravels).toBeUndefined();
  });

  it('counts era flags read by links as read, and asks for era names', () => {
    const texts = allTexts(ERAS);
    delete (texts.en as Record<string, string>)['era.past.name'];
    expect(checkAdventure(ERAS, { texts }).errors).toEqual(['en: missing text "era.past.name"']);
  });

  it(`reports more than ${MAX_ERA_TRAVELS} era travels on the shortest solution`, () => {
    // The ending needs five trips by the jump buttons and the vault (now): six changes of era.
    const adv: Adventure = {
      ...withScene('hall-past', (s) => ({ ...s, hotspots: [...s.hotspots, { id: 'jump', shape: box, on: { use: [{ then: [{ add: 'trips', by: 1 }, { travelEra: 'now' }] }] } }] })),
      flags: { ...ERAS.flags, trips: { max: 9 } },
      endings: [{ id: 'found', when: { all: [{ visited: 'vault' }, { flag: 'trips', gte: 5 }] } }]
    };
    const looped = withScene('hall-now', (s) => ({ ...s, hotspots: [...s.hotspots, { id: 'jump', shape: box, on: { use: [{ then: [{ add: 'trips', by: 1 }, { travelEra: 'past' }] }] } }] }), adv);
    const r = checkAdventure(looped);
    expect(r.metrics.eraTravels).toBe(6);
    expect(r.errors).toContain('story travel: the shortest solution changes the era 6 times (at most 4, design § 9.1)');
  });

  it('accepts exactly 4 era travels', () => {
    const jump = (scene: string, era: string, adv: Adventure): Adventure => addSpot(scene, { id: 'jump', shape: box, on: { use: [{ then: [{ add: 'trips', by: 1 }, { travelEra: era }] }] } }, adv);
    const base: Adventure = { ...ERAS, flags: { ...ERAS.flags, trips: { max: 9 } }, endings: [{ id: 'found', when: { all: [{ visited: 'vault' }, { flag: 'trips', gte: 4 }] } }] };
    const r = checkAdventure(jump('hall-now', 'past', jump('hall-past', 'now', base)));
    expect(r.metrics.eraTravels).toBe(4);
    expect(r.errors.filter((e) => e.startsWith('story travel'))).toEqual([]);
  });

  it('an adventure may declare its own limit of era travels (one per chapter turn of a long adventure)', () => {
    const jump = (scene: string, era: string, adv: Adventure): Adventure => addSpot(scene, { id: 'jump', shape: box, on: { use: [{ then: [{ add: 'trips', by: 1 }, { travelEra: era }] }] } }, adv);
    // Six changes of era: five trips by the jump buttons and the vault.
    const base: Adventure = { ...ERAS, flags: { ...ERAS.flags, trips: { max: 9 } }, endings: [{ id: 'found', when: { all: [{ visited: 'vault' }, { flag: 'trips', gte: 5 }] } }] };
    const six = jump('hall-now', 'past', jump('hall-past', 'now', base));
    const travel = (adv: Adventure): string[] => checkAdventure(adv).errors.filter((e) => e.startsWith('story travel'));
    expect(checkAdventure(six).metrics.eraTravels).toBe(6);
    expect(travel(six)).toEqual([`story travel: the shortest solution changes the era 6 times (at most ${MAX_ERA_TRAVELS}, design § 9.1)`]);
    expect(travel({ ...six, maxEraTravels: 6 })).toEqual([]);
    expect(travel({ ...six, maxEraTravels: 5 })).toEqual(['story travel: the shortest solution changes the era 6 times (at most 5, design § 9.1)']);
    // A declared limit below the default applies too.
    const two = jump('hall-past', 'now', { ...base, endings: [{ id: 'found', when: { all: [{ visited: 'vault' }, { flag: 'trips', gte: 1 }] } }] });
    const n = checkAdventure(two).metrics.eraTravels ?? 0;
    expect(n).toBeGreaterThan(1);
    expect(travel({ ...two, maxEraTravels: n })).toEqual([]);
    expect(travel({ ...two, maxEraTravels: n - 1 })).toEqual([`story travel: the shortest solution changes the era ${n} times (at most ${n - 1}, design § 9.1)`]);
  });

  it('compile: maxEraTravels is an integer 1…32 and needs eras', () => {
    expect(() => compile({ ...ERAS, maxEraTravels: 1 })).not.toThrow();
    expect(() => compile({ ...ERAS, maxEraTravels: 32 })).not.toThrow();
    for (const bad of [0, 33, 1.5, -1]) expect(() => compile({ ...ERAS, maxEraTravels: bad })).toThrow('maxEraTravels must be an integer 1…32');
    expect(() => compile({ ...WATCHTOWER, maxEraTravels: 6 })).toThrow('maxEraTravels needs eras (Adventure.eras)');
  });

  it('P13: a move that arrives in a later era may depend on that era’s facts', () => {
    // Arriving now, the hall greets you differently once the console is on (a fact of now): forward, not backward.
    const adv = withScene('hall-now', (s) => ({ ...s, onEnter: [{ when: { flag: 'console-on' } }, {}] }));
    const r = checkAdventure(adv);
    expect(r.errors).toEqual([]);
  });

  it('P13: reports an earlier era depending on a later-era fact through content without a place', () => {
    // A combination (no era of its own) works in the past only because the console was switched on now.
    const adv: Adventure = {
      ...ERAS,
      items: [{ id: 'lens' }, { id: 'strap' }],
      clues: [{ id: 'glint' }],
      start: { ...ERAS.start, items: ['lens', 'strap'] },
      combinations: [{ items: ['lens', 'strap'], rules: [{ when: { all: [{ flag: 'console-on' }, { not: { visited: 'vault' } }] }, then: [{ learn: 'glint' }] }] }]
    };
    const errors = checkAdventure(adv).errors;
    const p13 = errors.filter((e) => e.startsWith('forward causality (P13)'));
    expect(p13).toHaveLength(1);
    expect(p13[0]).toMatch(/^forward causality \(P13\): in \d+ state\(s\) of an earlier era, what the player can do depends on facts of a later era; first in era "past" after: \{"a":"use","hs":"console"\}$/);
  });

  it('P13: later-era solved rooms count as later facts too', () => {
    // A goal (no era of its own) is done in the past only by a room solved now.
    const lateRoom = ERAS.time!.rooms[0]!;
    const adv: Adventure = {
      ...withScene('store', (s) => ({ ...s, hotspots: [...s.hotspots, { id: 'lamp', shape: box }] })),
      time: { ...ERAS.time!, rooms: [lateRoom, { id: 'lamp', scene: 'store', objects: [{ id: 'lamp', hs: 'lamp', states: ['off', 'on'], next: { off: 'on', on: 'on' } }], stages: [{ goal: { obj: 'lamp', is: 'on' } }] }] },
      combinations: [{ items: ['lens', 'strap'], rules: [{ when: { room: 'lamp' }, then: [{ learn: 'glint' }] }] }],
      items: [{ id: 'lens' }, { id: 'strap' }],
      clues: [{ id: 'glint' }],
      start: { ...ERAS.start, items: ['lens', 'strap'] },
      scenes: [...withScene('store', (s) => ({ ...s, hotspots: [...s.hotspots, { id: 'lamp', shape: box }] })).scenes]
    };
    const errors = checkAdventure(adv).errors;
    expect(errors.some((e) => e.startsWith('forward causality (P13)')), errors.join('\n')).toBe(true);
  });

  it('P13 holds on the fixture although `console-on` (now) is set throughout the past', () => {
    const x = explore(ec(), 10_000);
    expect(x.states.some((s) => s.scene === 'hall-past' && s.flags['console-on'] === 1)).toBe(true);
    expect(checkAdventure(ERAS).errors).toEqual([]);
  });
});

describe('eras: the checker, exact metrics and reports', () => {
  /** Three eras: from now, the clock (after a look into the store) sends you on to the hall of the future. */
  const clock = addSpot('hall-now', { id: 'clock', shape: box, on: { use: [{ when: { visited: 'store' }, then: [{ travelEra: 'future' }] }, {}] } });
  const THREE: Adventure = {
    ...clock,
    eras: [{ id: 'past' }, { id: 'now' }, { id: 'future' }],
    scenes: [...clock.scenes, { id: 'hall-future', region: 'station', timeless: true, era: 'future', location: 'hall', hotspots: [{ id: 'dust', shape: box }] }],
    endings: [{ id: 'found', when: { visited: 'vault' } }, { id: 'ahead', when: { visited: 'hall-future' } }]
  };
  const p13 = (r: { errors: string[] }): string[] => r.errors.filter((e) => e.startsWith('forward causality (P13)'));

  it('era travels count every change of era on the shortest solution, also between later eras', () => {
    // Shortest: store, back, clock (now → future); the first moves stay in the era.
    const r = checkAdventure(THREE);
    expect(r.metrics.shortestSolution).toBe(3);
    expect(r.metrics.endings).toEqual({ found: 7, ahead: 3 });
    expect(r.metrics.eraTravels).toBe(1);
  });

  it('without a reachable ending: no shortest solution and no era travel', () => {
    const r = checkAdventure({ ...ERAS, endings: [{ id: 'found', when: { all: [{ visited: 'vault' }, { not: { visited: 'vault' } }] } }] });
    expect(r.metrics.shortestSolution).toBe(-1);
    expect(r.metrics.eraTravels).toBe(0);
    expect(r.errors).toContain('ending "found" is unreachable');
  });

  it('flags read only by a link, an ending or a chapter count as read', () => {
    const adv: Adventure = {
      ...ERAS,
      flags: { ...ERAS.flags, seen: { max: 1 }, told: { max: 1 } },
      start: { ...ERAS.start, flags: { ...ERAS.start.flags, seen: 1, told: 1 } },
      // `planted` is read by the link `roots` only.
      goals: [
        { id: 'plant', active: { all: [] }, done: { room: 'planter' } },
        { id: 'vault', active: { room: 'planter' }, done: { visited: 'vault' } }
      ],
      chapters: [{ id: 'one', done: { flag: 'told' } }],
      endings: [{ id: 'found', when: { all: [{ visited: 'vault' }, { flag: 'seen' }] } }]
    };
    expect(checkAdventure(adv).warnings).toEqual([]);
    const unread = checkAdventure({ ...adv, links: [], scenes: withScene('hall-now', (s) => ({ ...s, hotspots: s.hotspots.filter((h) => h.id !== 'crack') }), adv).scenes, chapters: [], endings: [{ id: 'found', when: { visited: 'store' } }] });
    expect(unread.warnings.filter((w) => w.startsWith('flag'))).toEqual(['flag "planted" is never read', 'flag "seen" is never read', 'flag "told" is never read']);
  });

  /** Starts now with a fact of the future set: the lens and the strap show it, in every state of the earlier eras. */
  const leaky = (rules: Adventure['combinations'][number]['rules']): Adventure => ({
    ...THREE,
    flags: { ...THREE.flags, 'future-on': { max: 1, era: 'future' } },
    items: [{ id: 'lens' }, { id: 'strap' }],
    clues: [{ id: 'glint' }, { id: 'spark' }],
    start: { ...THREE.start, items: ['lens', 'strap'], flags: { ...THREE.start.flags, 'future-on': 1 } },
    combinations: [{ items: ['lens', 'strap'], rules }]
  });

  it('P13: a later-era fact that changes where a move leads (both ways possible) is reported, first at the start', () => {
    const r = checkAdventure(leaky([{ when: { flag: 'future-on' }, then: [{ learn: 'glint' }] }, { then: [{ learn: 'spark' }] }]));
    expect(p13(r)).toEqual([expect.stringMatching(/^forward causality \(P13\): in \d+ state\(s\) of an earlier era, what the player can do depends on facts of a later era; first in era "now" after: \(start\)$/)]);
    // Every state outside the future where the player still acts (not ended) shows the leak.
    const x = explore(compile(leaky([{ when: { flag: 'future-on' }, then: [{ learn: 'glint' }] }, { then: [{ learn: 'spark' }] }])), 10_000);
    const n = x.states.filter((s) => s.scene !== 'hall-future' && s.ended === null).length;
    expect(n).toBeGreaterThan(1);
    expect(p13(r)[0]).toContain(`in ${n} state(s)`);
  });

  it('P13: a later-era fact that changes only the text a move shows is reported', () => {
    const r = checkAdventure(leaky([{ when: { flag: 'future-on' } }, {}]));
    expect(p13(r)).toHaveLength(1);
  });

  it('P13: a later-era fact that changes which move arrives in a later era is reported (same number of moves)', () => {
    const base = leaky([{ when: { flag: 'future-on' }, then: [{ travelEra: 'future', at: 'hall-future' }] }]);
    const adv: Adventure = {
      ...base,
      items: [{ id: 'lens' }, { id: 'strap' }, { id: 'glass' }],
      start: { ...THREE.start, items: ['lens', 'strap', 'glass'], flags: { ...THREE.start.flags, 'future-on': 1 } },
      combinations: [...base.combinations, { items: ['lens', 'glass'], rules: [{ when: { not: { flag: 'future-on' } }, then: [{ travelEra: 'future', at: 'hall-future' }] }] }]
    };
    expect(p13(checkAdventure(adv))).toHaveLength(1);
  });

  it('P13 is not judged on a truncated exploration (only the budget error)', () => {
    const r = checkAdventure(leaky([{ when: { flag: 'future-on' }, then: [{ learn: 'glint' }] }, { then: [{ learn: 'spark' }] }]), { budget: 3 });
    expect(r.errors.some((e) => e.startsWith('state budget exceeded'))).toBe(true);
    expect(p13(r)).toEqual([]);
  });
});

describe('eras: the independent interpreter, edge cases', () => {
  it('reads a condition whatever the order of its keys (the comparison before the fact)', () => {
    const start = startState(ec()).state;
    const inRoom = abstractOf(play(ec(), ERAS_WALKTHROUGH.slice(0, 3)));
    const solved = abstractOf(play(ec(), PLANTED));
    expect(interpTest({ eq: 1, flag: 'p-hasten' } as Cond, start, ec())).toBe(true);
    expect(interpTest({ gte: 1, flag: 'p-hasten' } as Cond, start, ec())).toBe(true);
    expect(interpTest({ lte: 0, flag: 'p-hasten' } as Cond, start, ec())).toBe(false);
    expect(interpTest({ is: 'planted', obj: 'seedling' } as Cond, inRoom, ec())).toBe(true);
    expect(interpTest({ stages: 1, room: 'planter' } as Cond, solved, ec())).toBe(true);
    expect(interpTest({ stages: 1, room: 'planter' } as Cond, start, ec())).toBe(false);
  });

  it('a link is false in an unknown scene and in an adventure without links (never throws)', () => {
    const back = abstractOf(play(ec(), BACK));
    expect(interpTest({ link: 'roots' }, back, ec())).toBe(true);
    expect(interpTest({ link: 'roots' }, { ...back, scene: 'nowhere' }, ec())).toBe(false);
    const { links: _, ...unlinked } = ec().adv;
    const noLinks: Compiled = { ...ec(), adv: unlinked };
    expect(interpTest({ link: 'roots' }, back, noLinks)).toBe(false);
  });

  it('story travel goes to the current scene’s own location in the target era', () => {
    // A second located scene in the past, listed after the hall's (and the first scene is elsewhere): travel from
    // the vault must find its own place, not the first located scene of the era or the first scene's place.
    const jump = addSpot('vault', { id: 'jump', shape: box, on: { use: [{ then: [{ travelEra: 'past' }] }] } });
    const adv: Adventure = {
      ...jump,
      scenes: [...jump.scenes, { id: 'vault-past', region: 'station', timeless: true, era: 'past', location: 'vault', hotspots: [] }],
      endings: [{ id: 'found', when: { visited: 'vault-past' } }]
    };
    const c = compile(adv);
    const s = abstractOf({ ...play(c, ERAS_WALKTHROUGH.slice(0, 6)), scene: 'vault' });
    expect(moves(c, s).find((m) => m.action.a === 'use' && m.action.hs === 'jump')?.next.scene).toBe('vault-past');
    expect(step(c, { ...play(c, ERAS_WALKTHROUGH.slice(0, 6)), scene: 'vault' }, { a: 'use', hs: 'jump' }).state.scene).toBe('vault-past');
  });

  it('story travel without a matching place stays put (forged content; the interpreter must not throw)', () => {
    const useConsole = (m: ReturnType<typeof moves>): ReturnType<typeof moves>[number] | undefined => m.find((x) => x.action.a === 'use' && x.action.hs === 'console');
    const start = startState(ec()).state;
    // No hall in the past.
    const noPlace: Compiled = { ...ec(), adv: withScene('hall-past', ({ location: _, ...s }) => s) };
    expect(useConsole(moves(noPlace, start))?.next.scene).toBe('hall-now');
    // The current scene has no location: a scene of the past without one (the planter) is no match.
    const nowhere: Compiled = { ...ec(), adv: withScene('hall-now', ({ location: _, ...s }) => s) };
    expect(useConsole(moves(nowhere, start))?.next.scene).toBe('hall-now');
  });

  it('story travel counts as a scene change for the onEnter loop guard (engine and interpreter)', () => {
    const loop = withScene('hall-past', (s) => ({ ...s, onEnter: [{ then: [{ travelEra: 'now' }] }] }), withScene('hall-now', (s) => ({ ...s, onEnter: [{ then: [{ travelEra: 'past' }] }] })));
    const c = compile(loop);
    expect(startState(c).overflow).toBe(true);
    expect(initialState(c, 1).visited).toEqual(['hall-now', 'hall-past']);
  });

  it('a story travel to `at` in the current era moves without an era event', () => {
    const adv: Adventure = { ...ERAS, items: [{ id: 'a' }, { id: 'b' }], start: { ...ERAS.start, items: ['a', 'b'] }, combinations: [{ items: ['a', 'b'], rules: [{ then: [{ travelEra: 'past', at: 'planter' }] }] }] };
    const c = compile(adv);
    const r = step(c, play(c, PAST), { a: 'combine', x: 'a', y: 'b' });
    expect(r.state.scene).toBe('planter');
    expect(r.out.ok && r.out.events).toEqual([{ type: 'moved', scene: 'planter' }]);
  });

  it('the map keeps to the region too (engine and interpreter)', () => {
    const c = compile(withScene('store', (s) => ({ ...s, region: 'annex' })));
    const s = play(c, [{ a: 'use', hs: 'store-door' }, { a: 'use', hs: 'back' }]);
    expect(s.visited).toContain('store');
    expect(available(c, s).filter((a) => a.a === 'travel')).toEqual([]);
    expect(moves(c, abstractOf(s)).filter((m) => m.action.a === 'travel')).toEqual([]);
  });

  it('a room condition on an unknown room is false (engine), not an error', () => {
    expect(holds({ room: 'nope' }, initialState(ec(), 1), ec())).toBe(false);
  });
});
