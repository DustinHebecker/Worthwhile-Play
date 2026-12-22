import { describe, expect, it } from 'vitest';
import { compile, isId, TIME_CAPS, type Adventure, type Effect, type Hotspot, type TimeObject, type TimeRoom } from '../src';

/**
 * Content validation of time rooms (design § 9): each case breaks exactly one rule of `compile` and expects the
 * complete error list, so a check that fires too often, too rarely or with another message is caught; the
 * accepted cases sit on the boundaries (caps at the limit, stage counts, optional fields absent).
 */
const box = { x: 100, y: 100, w: 200, h: 200 };
const spot = (id: string, extra: Partial<Hotspot> = {}): Hotspot => ({ id, shape: box, ...extra });
const many = (n: number, prefix = 'o'): string[] => Array.from({ length: n }, (_, i) => `${prefix}${i}`);
/** A two-state object on the hotspot of the same name. */
const obj = (id: string, extra: Partial<TimeObject> = {}): TimeObject => ({ id, hs: id, states: ['x', 'y'], next: { x: 'y', y: 'x' }, ...extra });
const R1: TimeRoom = { id: 'r1', scene: 'room', objects: [obj('a')], stages: [{ goal: { obj: 'a', is: 'y' } }] };
const R2: TimeRoom = { id: 'r2', scene: 'two', objects: [obj('z')], stages: [{ goal: { obj: 'z', is: 'y' } }] };

/** Two rooms (`r1` in scene `room`, `r2` in scene `two`) reached from the hall `out`. */
const adventure = ({ r1 = {}, r2 = {}, room = [], out = [], ...rest }: { r1?: Partial<TimeRoom>; r2?: Partial<TimeRoom>; room?: Hotspot[]; out?: Hotspot[] } & Partial<Adventure> = {}): Adventure => ({
  id: 'mini',
  contentVersion: 1,
  start: { scene: 'out' },
  flags: { cap: { max: 2 }, ph: { max: 1 }, ps: { max: 1 }, pf: { max: 1 }, pr: { max: 1 }, done: { max: 1 } },
  items: [{ id: 'key' }],
  clues: [{ id: 'note' }],
  scenes: [
    { id: 'room', region: 'r', timeless: true, hotspots: [...['a', 'b', 'c', ...many(20)].map((id) => spot(id)), spot('door', { on: { use: [{ then: [{ go: 'out' }] }] } }), ...room] },
    { id: 'two', region: 'r', timeless: true, hotspots: [spot('z'), spot('door', { on: { use: [{ then: [{ go: 'out' }] }] } })] },
    { id: 'out', region: 'r', timeless: true, hotspots: [spot('to-room', { on: { use: [{ then: [{ go: 'room' }] }] } }), spot('to-two', { on: { use: [{ then: [{ go: 'two' }] }] } }), ...out] }
  ],
  combinations: [],
  deductions: [],
  dialogues: [],
  goals: [],
  chapters: [],
  endings: [{ id: 'e', when: { flag: 'done' } }],
  time: { capacity: 'cap', powers: { hold: 'ph', slow: 'ps', hasten: 'pf', rewind: 'pr' }, rooms: [{ ...R1, ...r1 }, { ...R2, ...r2 }] },
  ...rest
});
const errorsOf = (adv: Adventure): string[] => {
  try {
    compile(adv);
    return [];
  } catch (e) {
    const [head, ...lines] = (e as Error).message.split('\n- ');
    expect(head).toBe(`Invalid adventure "${adv.id}":`);
    return lines;
  }
};
/** A hotspot in scene `room` (inside r1) or `out` (outside rooms) with one rule per verb / item / clue. */
const act = (on: NonNullable<Hotspot['on']>, extra: Partial<Hotspot> = {}): Hotspot => spot('x', { on, ...extra });
const use = (...then: Effect[]): NonNullable<Hotspot['on']> => ({ use: [{ then }] });
const goal = { flag: 'done' } as const;
/** The adventure without time content (the `time` key absent, not undefined). */
const noTime = ({ time: _time, ...rest }: Adventure): Adventure => rest;

describe('time-room validation: accepted boundaries', () => {
  it.each<[string, Adventure]>([
    ['the base', adventure()],
    ['no time content', noTime(adventure())],
    ['the shortest beat, the longest one', adventure({ r1: { beatMs: 400 }, r2: { beatMs: 4000 } })],
    ['scales in one direction, in both, in none', adventure({ r1: { objects: [obj('a', { scalable: 'slow' }), obj('b', { scalable: 'hasten' }), obj('c', { scalable: false })] } })],
    ['no powers', adventure({ time: { capacity: 'cap', powers: {}, rooms: [R1, R2] } })],
    ['8 stages', adventure({ r1: { stages: Array.from({ length: TIME_CAPS.stages }, () => ({ goal })) } })],
    ['16 objects', adventure({ r1: { objects: many(16).map((id) => obj(id)), stages: [{ goal }] } })],
    ['12 rewindable of 16 objects', adventure({ r1: { objects: many(16).map((id, i) => obj(id, { rewindable: i < 12 })), stages: [{ goal }] } })],
    ['every 1 and every 16', adventure({ r1: { objects: [obj('a', { every: 1 }), obj('b', { every: 16 })] } })],
    ['one state that leads to itself', adventure({ r1: { objects: [obj('a', { states: ['x'], next: { x: 'x' } })], stages: [{ goal: { obj: 'a', is: 'x' } }] } })],
    ['32 states', adventure({ r1: { objects: [obj('a', { states: many(32, 's'), next: Object.fromEntries(many(32, 's').map((s) => [s, 's0'])) })], stages: [{ goal: { obj: 'a', is: 's31' } }] } })],
    ['rest states', adventure({ r1: { objects: [obj('a', { rest: ['x', 'y'] })] } })],
    ['all marks, a trigger and blocked entries', adventure({ r1: { objects: [obj('a', { holdable: true, scalable: true, rewindable: true, trigger: { obj: 'a', is: 'x' }, blocked: [{}, { power: 'hold' }, { when: { flag: 'done' } }, { power: 'rewind', when: { obj: 'a', is: 'y' } }] })] } })],
    ['room rules on own objects', adventure({ r1: { objects: [obj('a'), obj('b')], rules: [{ when: { obj: 'a', is: 'y' }, then: [{ obj: 'b', to: 'y' }, { obj: 'a', to: 'x' }] }] } })],
    ['stage entry, failure and global solved effects', adventure({ r1: { stages: [{ entry: { a: 'y' }, goal: { obj: 'a', is: 'x' }, failure: { obj: 'a', is: 'y' }, solved: [{ set: 'done', to: 1 }, { go: 'out' }, { give: 'key' }] }] } })],
    ['physical verbs and items change own objects; examining, talking and clues read them', adventure({ room: [act({ take: [{ then: [{ obj: 'a', to: 'y' }] }], use: [{ when: { obj: 'a', is: 'x' }, then: [{ obj: 'a', to: 'y' }, { go: 'out' }] }], examine: [{ when: { obj: 'a', is: 'y' }, then: [{ go: 'out' }] }], talk: [{ when: { obj: 'a', is: 'y' } }] }, { visible: { obj: 'a', is: 'x' }, items: { key: [{ then: [{ obj: 'a', to: 'x' }] }] }, clues: { note: [{ when: { obj: 'a', is: 'x' }, then: [{ go: 'out' }] }] } })] })],
    ['global rules outside rooms read any object and any stage count', adventure({ out: [act(use({ set: 'done', to: 1 }), { visible: { all: [{ obj: 'a', is: 'x' }, { obj: 'z', is: 'y' }, { room: 'r1' }, { room: 'r1', stages: 1 }, { room: 'r2', stages: 1 }] } })] })],
    ['the last stage of a room with two', adventure({ r1: { stages: [{ goal }, { goal }] }, out: [act(use({ set: 'done', to: 1 }), { visible: { room: 'r1', stages: 2 } })] })],
    ['a fight outside the rooms', noTime(adventure({ flags: { done: { max: 1 }, f: { max: 1 }, g: { max: 1 }, h: { max: 1 } }, duels: [{ id: 'd', scene: 'out', foe: 'f', self: 'g', step: 'h', intents: [{ id: 'i', hits: 0 }], moves: [{ id: 'm', damage: 1 }] }] }))]
  ])('accepts %s', (_, adv) => {
    expect(errorsOf(adv)).toEqual([]);
  });

  it('compiles every (half beats) to sub-steps, 2 by default, tables to indexes and rest states to flags', () => {
    const c = compile(adventure({ r1: { objects: [obj('a'), obj('b', { states: ['p', 'q', 'r'], next: { p: 'q', q: 'r', r: 'r' }, rest: ['r', 'p'], every: 5 })] } }));
    const a = c.objects.get('a');
    expect(a?.every).toBe(8);
    expect(a?.room).toBe('r1');
    expect(a?.rest).toEqual([false, false]);
    expect(a?.next).toEqual([1, 0]);
    const b = c.objects.get('b');
    expect(b?.every).toBe(20);
    expect([...(b?.index ?? [])]).toEqual([['p', 0], ['q', 1], ['r', 2]]);
    expect(b?.next).toEqual([1, 2, 2]);
    expect(b?.rest).toEqual([true, false, true]);
    expect(c.objects.get('z')?.room).toBe('r2');
    expect(c.roomOfScene).toEqual(new Map([['room', 'r1'], ['two', 'r2']]));
    expect([...c.rooms.keys()]).toEqual(['r1', 'r2']);
  });

  it.each<[string, string[]]>([
    ['reversed', ['c', 'b', 'a']],
    ['sorted', ['a', 'b', 'c']],
    ['mixed', ['b', 'c', 'a']],
    ['mixed 2', ['c', 'a', 'b']],
    ['digits sort as text', ['o2', 'o10', 'o1', 'o0', 'o11', 'b', 'a', 'c']],
    ['sixteen reversed', many(16).reverse()]
  ])('orders a room’s objects by id (%s)', (_, ids) => {
    const c = compile(adventure({ r1: { objects: ids.map((id) => obj(id)), stages: [{ goal }] } }));
    expect(c.rooms.get('r1')?.order.map((o) => o.def.id)).toEqual([...ids].sort());
    expect(c.rooms.get('r1')?.def.objects.map((o) => o.id)).toEqual(ids);
  });
});

describe('time-room validation: each broken rule, exact errors', () => {
  it('ids are strings', () => {
    expect([isId('r1'), isId(7), isId(null), isId(['a'])]).toEqual([true, false, false, false]);
  });


  const at = 'time object "a"';
  it.each<[string, Adventure, string[]]>([
    // The device
    ['a capacity that is not a flag', adventure({ time: { capacity: 'nope', powers: {}, rooms: [R1, R2] } }), ['time: capacity "nope" is not a flag']],
    ['an unknown power with a good flag', adventure({ time: { capacity: 'cap', powers: { fly: 'ph' } as never, rooms: [R1, R2] } }), ['time: unknown power "fly"']],
    ['a power flag that is not a flag', adventure({ time: { capacity: 'cap', powers: { slow: 'nope' }, rooms: [R1, R2] } }), ['time: power "slow" flag "nope" is not a flag']],
    ['a power without a flag', adventure({ time: { capacity: 'cap', powers: { rewind: undefined } as never, rooms: [R1, R2] } }), ['time: power "rewind" flag "undefined" is not a flag']],
    // Rooms
    ['a bad room id', adventure({ r1: { id: 'R1' } }), ['time room id "R1" is not a valid id']],
    ['a room id that is a number', adventure({ r1: { id: 7 as never } }), ['time room id "7" is not a valid id']],
    ['a duplicate room id', adventure({ r2: { id: 'r1' } }), ['duplicate time room id "r1"']],
    ['an unknown scene', adventure({ r1: { scene: 'moon' } }), ['time room "r1": unknown scene "moon"', `${at}: "a" is not a hotspot of scene "moon"`]],
    ['two rooms in one scene', adventure({ r2: { scene: 'room', objects: [obj('b')], stages: [{ goal }] } }), ['time room "r2": scene "room" already has a time room']],
    ['no stages', adventure({ r1: { stages: [] } }), ['time room "r1" needs 1–8 stages']],
    ['9 stages', adventure({ r1: { stages: Array.from({ length: 9 }, () => ({ goal })) } }), ['time room "r1" needs 1–8 stages']],
    ['no objects', adventure({ r1: { objects: [], stages: [{ goal }] } }), ['time room "r1" needs 1–16 time objects']],
    ['17 objects', adventure({ r1: { objects: many(17).map((id) => obj(id)), stages: [{ goal }] } }), ['time room "r1" needs 1–16 time objects']],
    ['13 rewindable objects', adventure({ r1: { objects: many(13).map((id) => obj(id, { rewindable: true })), stages: [{ goal }] } }), ['time room "r1": more than 12 rewindable objects']],
    // Objects
    ['a bad object id', adventure({ r1: { objects: [obj('a'), obj('B', { hs: 'b' })] } }), ['time object id "B" is not a valid id']],
    ['a duplicate object id across rooms', adventure({ r1: { stages: [{ goal }] }, r2: { objects: [obj('a', { hs: 'z' })], stages: [{ goal }] } }), ['duplicate time object id "a"']],
    ['an object on a hotspot of another scene', adventure({ r1: { objects: [obj('a', { hs: 'z' })] } }), [`${at}: "z" is not a hotspot of scene "room"`]],
    ['two objects on one hotspot', adventure({ r1: { objects: [obj('a'), obj('b', { hs: 'a' })] } }), ['time object "b": hotspot "a" already holds a time object']],
    ['every 0', adventure({ r1: { objects: [obj('a', { every: 0 })] } }), [`${at}: every must be an integer 1…16`]],
    ['every 17', adventure({ r1: { objects: [obj('a', { every: 17 })] } }), [`${at}: every must be an integer 1…16`]],
    ['every 1.5', adventure({ r1: { objects: [obj('a', { every: 1.5 })] } }), [`${at}: every must be an integer 1…16`]],
    ['no states', adventure({ r1: { objects: [obj('a', { states: [], next: {} })], stages: [{ goal }] } }), [`${at} needs 1–32 states`]],
    ['33 states', adventure({ r1: { objects: [obj('a', { states: many(33, 's'), next: Object.fromEntries(many(33, 's').map((s) => [s, 's0'])) })], stages: [{ goal }] } }), [`${at} needs 1–32 states`]],
    ['a bad state id', adventure({ r1: { objects: [obj('a', { states: ['x', 'Y'], next: { x: 'x', Y: 'x' } })], stages: [{ goal }] } }), [`${at}: bad or duplicate state "Y"`]],
    ['a duplicate state', adventure({ r1: { objects: [obj('a', { states: ['x', 'y', 'x'] })] } }), [`${at}: bad or duplicate state "x"`]],
    ['a transition from an unknown state', adventure({ r1: { objects: [obj('a', { next: { x: 'y', y: 'x', w: 'x' } })] } }), [`${at}: transition from unknown state "w"`]],
    ['a partial table', adventure({ r1: { objects: [obj('a', { next: { x: 'y' } })] } }), [`${at}: no transition from state "y" (the table must be total)`]],
    ['a table that only inherits a state', adventure({ r1: { objects: [obj('a', { states: ['x', 'constructor'], next: { x: 'x' } })], stages: [{ goal }] } }), [`${at}: bad or duplicate state "constructor"`, `${at}: no transition from state "constructor" (the table must be total)`]],
    ['a transition to an unknown state', adventure({ r1: { objects: [obj('a', { next: { x: 'y', y: 'w' } })] } }), [`${at}: transition from "y" to unknown state "w"`]],
    ['an unknown rest state', adventure({ r1: { objects: [obj('a', { rest: ['x', 'w'] })] } }), [`${at}: unknown rest state "w"`]],
    ['a trigger reading another room', adventure({ r1: { objects: [obj('a', { trigger: { obj: 'z', is: 'x' } })] } }), ['time object "a" trigger: time object "z" belongs to another room']],
    ['a blocked entry with an unknown power', adventure({ r1: { objects: [obj('a', { blocked: [{ power: 'hold' }, { power: 'fly' as never }] })] } }), ['time object "a" blocked 1: unknown power "fly"']],
    ['a blocked condition on an unknown state', adventure({ r1: { objects: [obj('a', { blocked: [{}, { when: { obj: 'a', is: 'w' } }] })] } }), ['time object "a" blocked 1: time object "a" has no state "w"']],
    // Stages and room rules
    ['an entry of an unknown object', adventure({ r1: { stages: [{ goal }, { entry: { a: 'x', nope: 'x' }, goal }] } }), ['time room "r1" stage 1 entry: unknown time object "nope"']],
    ['an entry in an unknown state', adventure({ r1: { stages: [{ entry: { a: 'w' }, goal }] } }), ['time room "r1" stage 0 entry: time object "a" has no state "w"']],
    ['an entry of another room’s object', adventure({ r1: { stages: [{ entry: { z: 'x' }, goal }] } }), ['time room "r1" stage 0 entry: time object "z" belongs to another room']],
    ['a goal reading another room', adventure({ r1: { stages: [{ goal: { obj: 'z', is: 'x' } }] } }), ['time room "r1" stage 0 goal: time object "z" belongs to another room']],
    ['a failure on an unknown state', adventure({ r1: { stages: [{ goal, failure: { obj: 'a', is: 'w' } }] } }), ['time room "r1" stage 0 failure: time object "a" has no state "w"']],
    ['a solved effect on an object', adventure({ r1: { stages: [{ goal, solved: [{ set: 'done', to: 1 }, { obj: 'a', to: 'x' }] }] } }), ['time room "r1" stage 0 solved: time objects can only be changed by physical actions inside their room']],
    ['a solved effect on an unknown flag', adventure({ r1: { stages: [{ goal, solved: [{ set: 'nope', to: 1 }] }] } }), ['time room "r1" stage 0 solved: unknown flag "nope"']],
    ['a room rule reading another room', adventure({ r1: { rules: [{ when: { obj: 'z', is: 'x' }, then: [{ obj: 'a', to: 'x' }] }] } }), ['time room "r1" rule 0: time object "z" belongs to another room']],
    ['a room rule without effects', adventure({ r1: { rules: [{ when: goal, then: [{ obj: 'a', to: 'x' }] }, { when: goal, then: [] }] } }), ['time room "r1" rule 1 changes nothing']],
    ['a room rule with a global effect', adventure({ r1: { rules: [{ when: goal, then: [{ obj: 'a', to: 'x' }, { set: 'done', to: 1 } as never] }] } }), ['time room "r1" rule 0: room rules may only change time objects']],
    ['a room rule changing another room', adventure({ r1: { rules: [{ when: goal, then: [{ obj: 'z', to: 'x' }] }] } }), ['time room "r1" rule 0: time object "z" belongs to another room']],
    ['a room rule to an unknown state', adventure({ r1: { rules: [{ when: goal, then: [{ obj: 'a', to: 'w' }] }] } }), ['time room "r1" rule 0: time object "a" has no state "w"']],
    // Conditions on rooms
    ['an unknown room', adventure({ out: [act(use(), { visible: { room: 'moon' } })] }), ['hotspot out/x: unknown time room "moon"']],
    ['stage count 0', adventure({ out: [act(use(), { visible: { room: 'r1', stages: 0 } })] }), ['hotspot out/x: time room "r1" has no stage 0']],
    ['stage count past the last', adventure({ r1: { stages: [{ goal }, { goal }] }, out: [act(use(), { visible: { room: 'r1', stages: 3 } })] }), ['hotspot out/x: time room "r1" has no stage 3']],
    ['a fractional stage count', adventure({ out: [act(use(), { visible: { room: 'r1', stages: 0.5 } })] }), ['hotspot out/x: time room "r1" has no stage 0.5']],
    ['an unknown object', adventure({ out: [act(use(), { visible: { obj: 'nope', is: 'x' } })] }), ['hotspot out/x: unknown time object "nope"']],
    ['an unknown state', adventure({ out: [act(use(), { visible: { obj: 'a', is: 'w' } })] }), ['hotspot out/x: time object "a" has no state "w"']],
    ['a visibility reading another room', adventure({ room: [act(use(), { visible: { obj: 'z', is: 'x' } })] }), ['hotspot room/x: time object "z" belongs to another room']],
    // Hotspot rules inside and outside rooms
    ['an object effect outside rooms', adventure({ out: [act(use({ obj: 'a', to: 'x' }))] }), ['hotspot out/x use[0]: time objects can only be changed by physical actions inside their room']],
    ['an object effect in onEnter', adventure({ scenes: adventure().scenes.map((s) => (s.id === 'room' ? { ...s, onEnter: [{ then: [{ obj: 'a', to: 'x' }] }] } : s)) }), ['scene room onEnter[0]: time objects can only be changed by physical actions inside their room']],
    ['examining changes an object', adventure({ room: [act({ examine: [{ then: [{ obj: 'a', to: 'y' }] }] })] }), ['hotspot room/x examine[0]: time objects can only be changed by physical actions inside their room']],
    ['talking changes an object', adventure({ room: [act({ talk: [{}, { then: [{ obj: 'a', to: 'y' }] }] })] }), ['hotspot room/x talk[1]: time objects can only be changed by physical actions inside their room']],
    ['a clue changes an object', adventure({ room: [act({}, { clues: { note: [{ then: [{ obj: 'a', to: 'y' }] }] } })] }), ['hotspot room/x clue note[0]: time objects can only be changed by physical actions inside their room']],
    ['taking changes another room', adventure({ room: [act({ take: [{ then: [{ obj: 'z', to: 'y' }] }] })] }), ['hotspot room/x take[0]: time object "z" belongs to another room']],
    ['an item changes another room', adventure({ room: [act({}, { items: { key: [{ then: [{ obj: 'z', to: 'y' }] }] } })] }), ['hotspot room/x item key[0]: time object "z" belongs to another room']],
    ['a rule reading another room', adventure({ room: [act({ use: [{ when: { obj: 'z', is: 'x' } }] })] }), ['hotspot room/x use[0]: time object "z" belongs to another room']],
    ['a global effect inside a room', adventure({ room: [act(use({ go: 'out' }, { set: 'done', to: 1 }))] }), ['hotspot room/x use[0]: inside time room "r1" rules may only change time objects or leave']],
    ['a global effect when examining inside a room', adventure({ room: [act({ examine: [{ then: [{ learn: 'note' }] }] })] }), ['hotspot room/x examine[0]: inside time room "r1" rules may only change time objects or leave']],
    ['a global item effect inside a room', adventure({ room: [act({}, { items: { key: [{ then: [{ take: 'key' }] }] } })] }), ['hotspot room/x item key[0]: inside time room "r1" rules may only change time objects or leave']],
    ['an unknown verb inside a room', adventure({ room: [act({ kick: [{}] } as never)] }), ['hotspot room/x: unknown verb "kick"']],
    ['an unknown item inside a room', adventure({ room: [act({}, { items: { sword: [{}] } })] }), ['hotspot room/x: unknown item "sword"']],
    ['an unknown clue inside a room', adventure({ room: [act({}, { clues: { rumour: [{}] } })] }), ['hotspot room/x: unknown clue "rumour"']],
    ['an unknown effect inside a room', adventure({ room: [act(use({ explode: 1 } as never))] }), ['hotspot room/x use[0]: inside time room "r1" rules may only change time objects or leave', 'hotspot room/x use[0]: unknown effect {"explode":1}']],
    ['an unknown effect outside rooms', adventure({ out: [act(use({ explode: 1 } as never))] }), ['hotspot out/x use[0]: unknown effect {"explode":1}']],
    ['a bad region', adventure({ scenes: adventure().scenes.map((s) => (s.id === 'two' ? { ...s, region: 'R' } : s)) }), ['scene "two": region "R" is not a valid id']],
    // Fights
    ['a fight in a time room', adventure({ flags: { cap: { max: 2 }, ph: { max: 1 }, ps: { max: 1 }, pf: { max: 1 }, pr: { max: 1 }, done: { max: 1 }, f: { max: 1 }, g: { max: 1 }, h: { max: 1 } }, duels: [{ id: 'd', scene: 'two', foe: 'f', self: 'g', step: 'h', intents: [{ id: 'i', hits: 0 }], moves: [{ id: 'm', damage: 1 }] }] }), ['duel "d": a fight cannot take place in a time room']],
    ['a fight in an unknown scene', adventure({ flags: { cap: { max: 2 }, ph: { max: 1 }, ps: { max: 1 }, pf: { max: 1 }, pr: { max: 1 }, done: { max: 1 }, f: { max: 1 }, g: { max: 1 }, h: { max: 1 } }, duels: [{ id: 'd', scene: 'moon', foe: 'f', self: 'g', step: 'h', intents: [{ id: 'i', hits: 0 }], moves: [{ id: 'm', damage: 1 }] }] }), ['duel "d": unknown scene "moon"']],
    ['a fight with a missing flag', adventure({ flags: { cap: { max: 2 }, ph: { max: 1 }, ps: { max: 1 }, pf: { max: 1 }, pr: { max: 1 }, done: { max: 1 }, f: { max: 1 }, h: { max: 1 } }, duels: [{ id: 'd', scene: 'out', foe: 'f', self: 'g', step: 'h', intents: [{ id: 'i', hits: 0 }], moves: [{ id: 'm', damage: 1 }] }] }), ['duel "d": "g" is not a flag']],
    // Start
    ['an unknown start scene', adventure({ start: { scene: 'moon' } }), ['start scene "moon" is unknown']],
    ['an unknown start item', adventure({ start: { scene: 'out', items: ['key', 'sword'] } }), ['start item "sword" is unknown']],
    ['a start flag out of range', adventure({ start: { scene: 'out', flags: { cap: 3 } } }), ['start flag "cap"=3 is invalid']]
  ])('rejects %s', (_, adv, expected) => {
    expect(errorsOf(adv)).toEqual(expected);
  });
});
