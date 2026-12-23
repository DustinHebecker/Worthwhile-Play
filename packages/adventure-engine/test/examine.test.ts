import { describe, expect, it } from 'vitest';
import { compile, initialState, sceneDescription, step, textKeys, type Action, type Adventure, type Hotspot, type Scene } from '../src';
import { checkAdventure, explore } from '../src/check';
import { changedBy, readBy, staleExamine, staleRules, staleScenes, staleSources } from '../src/check/examine';
import { FIGHT } from './fight';
import { ERAS } from './eras';
import { HOUND } from './fight';
import { WATCHTOWER } from './fixture';
import { STATION } from './station';

/**
 * P17, stale examine texts (design § 5.3, § 8.3): a hotspot whose own rules change the world must show an examine
 * text that can follow the change, unless it is never examined again afterwards or is marked `timeless`.
 */
const box = { x: 100, y: 100, w: 200, h: 200 };
const got = (item: string) => ({ any: [{ has: item }, { used: item }] });

/**
 * A room with a shelf that holds a coin (taking it leaves the shelf in place) and a door that needs the coin and ends
 * the adventure. `shelf` patches the shelf; `extra` adds hotspots to the room.
 */
const room = (shelf: Partial<Hotspot> = {}, extra: readonly Hotspot[] = []): Adventure => ({
  id: 'p17',
  contentVersion: 1,
  start: { scene: 'room', items: ['match'] },
  flags: { lit: { max: 1 }, left: { max: 1 } },
  items: [{ id: 'coin' }, { id: 'match' }],
  clues: [],
  scenes: [
    {
      id: 'room',
      region: 'r',
      hotspots: [
        { id: 'shelf', shape: box, on: { take: [{ when: { not: got('coin') }, then: [{ give: 'coin' }] }, {}] }, ...shelf },
        { id: 'door', shape: box, on: { use: [{ when: { has: 'coin' }, then: [{ set: 'left', to: 1 }, { go: 'hall' }] }, {}] } },
        ...extra
      ]
    },
    { id: 'hall', region: 'r', hotspots: [] }
  ],
  combinations: [],
  deductions: [],
  dialogues: [],
  goals: [{ id: 'leave', active: { all: [] }, done: { visited: 'hall' } }],
  chapters: [],
  endings: [{ id: 'out', when: { visited: 'hall' } }]
});
/** The hotspot without its opt-out. */
const plain = ({ timeless: _, ...h }: Hotspot): Hotspot => h;
const p17 = (adv: Adventure, budget?: number): string[] => checkAdventure(adv, budget === undefined ? {} : { budget }).errors.filter((e) => e.includes('(P17)'));

describe('P17: stale examine texts', () => {
  it('reports a hotspot that stays after its item is taken and only has its static description', () => {
    expect(p17(room())).toEqual([
      'stale examine text (P17): hotspot room/shelf changes the world (take.0) and can be examined again, but its description (it has no examine rules) reads nothing those rules change — add examine rules conditioned on the change, or mark it timeless if its text is right in every state; changed after: {"a":"take","hs":"shelf"}'
    ]);
  });

  it('accepts a hotspot that vanishes with the change, examine rules that follow it, or a timeless one', () => {
    expect(p17(room({ visible: { not: got('coin') } }))).toEqual([]);
    expect(p17(room({ on: { examine: [{ when: { not: got('coin') } }, {}], take: [{ when: { not: got('coin') }, then: [{ give: 'coin' }] }, {}] } }))).toEqual([]);
    expect(p17(room({ timeless: true }))).toEqual([]);
  });

  it('reports examine rules that read something else', () => {
    const adv = room({ on: { examine: [{ when: { flag: 'lit' } }, {}], take: [{ when: { not: got('coin') }, then: [{ give: 'coin' }] }, {}] } });
    expect(p17(adv)).toEqual([expect.stringContaining('hotspot room/shelf changes the world (take.0) and can be examined again, but its examine rules read nothing')]);
  });

  it('ignores a change after which the hotspot is never shown again (the door ends the adventure)', () => {
    expect(staleRules(compile(room()), room().scenes[0]?.hotspots[1] as Hotspot)).toEqual(new Map([['use.0', ['flag:left']]]));
    expect(p17(room({ timeless: true })).join('\n')).not.toContain('room/door');
  });

  it('ignores a rule that never changes anything on an explored move, and using an item up on the hotspot', () => {
    const lamp: Hotspot = { id: 'lamp', shape: box, on: { use: [{ then: [{ set: 'lit', to: 0 }] }] }, items: { match: [{ then: [{ take: 'match' }] }] } };
    expect(p17(room({ timeless: true }, [lamp]))).toEqual([]);
    const lit: Hotspot = { ...lamp, items: { match: [{ then: [{ take: 'match' }, { set: 'lit', to: 1 }] }] } };
    expect(p17(room({ timeless: true }, [lit]))).toEqual([expect.stringContaining('hotspot room/lamp changes the world (use.0, item.match.0) and can be examined again')]);
  });

  it('follows showing a clue and time objects; skips an exploration cut short by the budget', () => {
    const keeper: Adventure = { ...WATCHTOWER, scenes: WATCHTOWER.scenes.map((s) => ({ ...s, hotspots: s.hotspots.map(plain) })) };
    expect(p17(keeper)).toEqual([expect.stringContaining('hotspot yard/keeper changes the world (clue.gate-unwatched.0)'), expect.stringContaining('hotspot yard/window changes the world (item.grapnel.0)')]);
    const station: Adventure = { ...STATION, scenes: STATION.scenes.map((s) => ({ ...s, hotspots: s.hotspots.map((h) => (h.id === 'crawl' ? plain(h) : h)) })) };
    expect(p17(station)).toEqual([expect.stringContaining('hotspot duct/crawl changes the world (use.0, use.1)')]);
    expect(p17(room(), 1)).toEqual([]);
  });
});

describe('P17: what rules change and what conditions read', () => {
  it('changedBy: items, flags, time objects, water flow and fights; nothing for moving, talking or learning', () => {
    const c = compile(room());
    expect([{ give: 'coin' }, { take: 'coin' }, { set: 'lit', to: 1 }, { add: 'lit', by: 1 }, { obj: 'fan', to: 'p2' }].flatMap((e) => changedBy(c, e))).toEqual(['item:coin', 'item:coin', 'flag:lit', 'flag:lit', 'obj:fan']);
    expect([{ go: 'hall' }, { learn: 'x' }, { dialogue: 'd' }, { flow: 'none' }, { duel: 'none', move: 'm' }].flatMap((e) => changedBy(c, e))).toEqual([]);
    const withWater = compile({ ...room(), flags: { ...room().flags, sl: { max: 1 } }, networks: [{ id: 'w', basins: ['lit', 'left'], sluices: [{ flag: 'sl', from: 'lit', to: 'left' }] }] });
    expect(changedBy(withWater, { flow: 'w' })).toEqual(['flag:lit', 'flag:left']);
    const fight = compile({ ...room(), flags: { ...room().flags, 'hound-wounds': { max: 3 }, fatigue: { max: 3 }, 'hound-step': { max: 2 }, safe: { max: 1 } }, items: [...room().items, { id: 'gaff' }], duels: [{ ...HOUND, scene: 'room' }] });
    const chase = compile({ ...room(), pursuits: [{ id: 'chase', places: ['a', 'b'], ways: [['a', 'b']], self: 'lit', foe: 'left', keeps: 1, shown: { scene: 'room', hs: 'follower' } }], scenes: room().scenes.map((x) => (x.id === 'room' ? { ...x, hotspots: [...x.hotspots, { id: 'follower', shape: box, on: { examine: [{}] } }] } : x)) });
    expect(changedBy(chase, { pursue: 'chase', to: 'b' })).toEqual(['flag:lit', 'flag:left']);
    expect(changedBy(chase, { pursue: 'none', to: 'b' })).toEqual([]);
    expect(changedBy(fight, { duel: 'hound', move: 'brace' })).toEqual(['flag:hound-wounds', 'flag:fatigue', 'flag:hound-step', 'flag:safe']);
  });

  it('readBy: every kind of condition, links and goals through their own conditions, without looping', () => {
    const c = compile(room());
    const read = readBy(c, { all: [{ any: [{ has: 'coin' }, { not: { used: 'match' } }] }, { flag: 'lit' }, { obj: 'fan', is: 'p2' }, { knows: 'x' }, { visited: 'hall' }] });
    expect([...read].sort()).toEqual(['flag:lit', 'item:coin', 'item:match', 'obj:fan']);
    expect([...readBy(c, { goal: 'leave' })]).toEqual([]);
    const goals = compile({ ...room(), goals: [{ id: 'leave', active: { flag: 'lit' }, done: { all: [{ has: 'coin' }, { goal: 'leave' }] } }] });
    expect([...readBy(goals, { goal: 'leave' })].sort()).toEqual(['flag:lit', 'item:coin']);
    expect([...readBy(compile(ERAS), { link: 'roots' })]).toEqual(['flag:planted']);
    expect([...readBy(c, undefined)]).toEqual([]);
  });
});

/** The room of `room()` with its scene patched (the hall stays). */
const roomScene = (patch: Partial<Scene>, shelf: Partial<Hotspot> = { timeless: true }): Adventure => {
  const adv = room(shelf);
  return { ...adv, scenes: adv.scenes.map((sc) => (sc.id === 'room' ? { ...sc, ...patch } : { ...sc, timeless: true })) };
};
const p18 = (adv: Adventure): string[] => checkAdventure(adv).errors.filter((e) => e.includes('(P18)'));
const show = (adv: Adventure): string[] => checkAdventure(adv, { texts: { en: Object.fromEntries(textKeys(adv).map((k) => [k, k])) } }).errors.filter((e) => e.startsWith('never shown'));

describe('P18: stale scene descriptions', () => {
  it('reports a scene where something changes and whose description has no variant that follows it', () => {
    expect(p18(roomScene({}))).toEqual([
      'stale scene description (P18): scene room changes the world (shelf take.0, door use.0) and is seen again, but its description (it has no variants) reads nothing any of them changes — add description variants conditioned on what the text describes, or mark the scene timeless if its text is right in every state; changed by shelf take.0 after: {"a":"take","hs":"shelf"}'
    ]);
    expect(p18(roomScene({ desc: [{ when: { flag: 'lit' } }, {}] }))).toEqual([expect.stringContaining('scene room changes the world (shelf take.0, door use.0) and is seen again, but its description variants read nothing')]);
  });

  it('accepts variants that follow a change, or a timeless scene', () => {
    expect(p18(roomScene({ desc: [{ when: { not: got('coin') } }, {}] }))).toEqual([]);
    expect(p18(roomScene({ timeless: true }))).toEqual([]);
  });

  it('ignores changes after which the scene is never seen again, and scenes where nothing changes', () => {
    const noShelf = roomScene({}, { on: {} });
    expect(staleSources(compile(noShelf), 'room').map((s) => s.label)).toEqual(['door use.0']);
    expect(p18(noShelf)).toEqual([]);
    expect(staleSources(compile(noShelf), 'hall')).toEqual([]);
    expect(staleSources(compile(noShelf), 'nowhere')).toEqual([]);
  });

  it('counts fights, time-room stages and onEnter rules of the scene', () => {
    const fight: Adventure = { ...FIGHT, scenes: FIGHT.scenes.map(({ timeless: _, ...sc }) => ({ ...sc, hotspots: sc.hotspots.map(({ on: _on, ...h }) => h) })) };
    expect(p18(fight)).toEqual([expect.stringContaining('scene yard changes the world (duel hound) and is seen again')]);
    const c = compile(STATION);
    expect(staleSources(c, 'hall')).toEqual([]);
    const plainStation = compile({ ...STATION, scenes: STATION.scenes.map(({ timeless: _, ...sc }) => sc) });
    expect(staleSources(plainStation, 'lab').map((s) => s.label)).toEqual(['plate use.0', 'sample take.0', 'gate use.0', 'room lab stage 0']);
    const entered = roomScene({ onEnter: [{ then: [{ set: 'lit', to: 1 }] }] }, { on: {} });
    expect(staleSources(compile(entered), 'room').map((s) => s.label)).toEqual(['door use.0', 'onEnter.0']);
  });
});

describe('scene description variants (Scene.desc)', () => {
  const adv = roomScene({ desc: [{ when: { not: got('coin') } }, {}] });

  it('the first variant that holds describes the scene; without one, the static description', () => {
    const c = compile(adv);
    const s0 = initialState(c, 1);
    expect(sceneDescription(c, s0)).toBe('scene.room.desc.0');
    expect(sceneDescription(c, step(c, s0, { a: 'take', hs: 'shelf' }).state)).toBe('scene.room.desc.1');
    const none = compile(roomScene({ desc: [{ when: { has: 'coin' } }] }));
    expect(sceneDescription(none, initialState(none, 1))).toBe('scene.room.desc');
    const plain = compile(room());
    expect(sceneDescription(plain, initialState(plain, 1))).toBe('scene.room.desc');
  });

  it('has text keys, conditions checked by compile, and a variant that is never shown is an error', () => {
    expect(textKeys(adv)).toEqual(expect.arrayContaining(['scene.room.desc', 'scene.room.desc.0', 'scene.room.desc.1']));
    expect(() => compile(roomScene({ desc: [{ when: { flag: 'nope' } }] }))).toThrow('scene room desc[0]');
    expect(show(adv)).toEqual([]);
    const dead = roomScene({ desc: [{ when: { not: got('coin') } }, {}, {}] });
    expect(show(dead)).toEqual(['never shown: "scene.room.desc.2" (no reachable state is described by this variant)']);
    expect(explore(compile(dead), 1000).states.length).toBe(explore(compile(adv), 1000).states.length);
  });
});

describe('P17 and P18: what a move with busy hands proves', () => {
  const lights = [{ then: [{ set: 'lit', to: 1 }] }] as const;
  const lamp: Hotspot = { id: 'lamp', shape: box, on: { take: lights, use: lights, talk: lights }, items: { match: lights } };
  const adv = room({ timeless: true }, [lamp, { id: 'rug', shape: box }]);
  const c = compile(adv);
  const start = explore(c, 1).states[0]!;
  /** One explored move `a` after which the lamp burns, made with hands busy for so many ticks (null: outside a time room). */
  const found = (a: Action, busy: number | null): string[] => {
    const held = busy === null ? null : ({ id: 'r', busy, objects: {}, effects: {}, history: {} } as unknown as NonNullable<typeof start.room>);
    const states = [{ ...start, room: held }, { ...start, room: held, flags: { ...start.flags, lit: 1 } }];
    const x = { states, edges: [[[a, 1, 0]], []], parent: [null, [0, a]], fired: new Set<string>(), learned: new Set<string>(), truncated: false, overflow: null, unsettled: null } as const;
    return [...staleExamine(c, x, () => ''), ...staleScenes(c, x, () => '')].map((e) => /\((P1[78])\)/.exec(e)?.[1] ?? e);
  };
  const hands: Action[] = [{ a: 'use', hs: 'lamp' }, { a: 'take', hs: 'lamp' }, { a: 'useItem', item: 'match', hs: 'lamp' }];

  it('counts it with free hands, in a time room or outside', () => {
    for (const a of hands) for (const busy of [null, 0]) expect(found(a, busy), `${a.a} ${busy}`).toEqual(['P17', 'P18']);
  });
  it('proves nothing while the hands are busy: the room goes on before the move', () => {
    for (const a of hands) for (const busy of [1, 4]) expect(found(a, busy), `${a.a} ${busy}`).toEqual([]);
  });
  it('still counts what needs no hands', () => {
    expect(found({ a: 'talk', hs: 'lamp' }, 4)).toEqual(['P17', 'P18']);
  });
  it('asks only the place the move is about, and no move without a place', () => {
    expect(found({ a: 'use', hs: 'rug' }, 0)).toEqual([]);
    expect(found({ a: 'wait', beats: 1 }, 0)).toEqual([]);
  });
});
