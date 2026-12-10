import { describe, expect, it } from 'vitest';
import { compile, type Adventure, type Hotspot } from '../src';
import { checkAdventure } from '../src/check';
import { changedBy, readBy, staleRules } from '../src/check/examine';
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
