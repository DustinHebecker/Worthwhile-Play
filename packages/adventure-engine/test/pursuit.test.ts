import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { compile, initialState, step, type Adventure, type AdventureState, type Hotspot, type Pursuit } from '../src';
import { abstractOf, checkAdventure, keyOf, moves } from '../src/check';
import { ERAS } from './eras';

/**
 * Mechanism `pursuit` (docs/design/adventure-c.md § 4, chapter 7): you walk a plan of streets, and somebody follows by the
 * shortest way. The test plan: a ring a–b–c–d–e–f with a short cut a–x–d. The trap: the follower at a while you are at d.
 */
const box = { x: 100, y: 100, w: 200, h: 200 };
const PLACES = ['a', 'b', 'c', 'd', 'e', 'f', 'x'];
const WAYS: Pursuit['ways'] = [['a', 'b'], ['b', 'c'], ['c', 'd'], ['d', 'e'], ['e', 'f'], ['f', 'a'], ['a', 'x'], ['x', 'd']];
const town = (places: readonly string[], ways: Pursuit['ways'], keeps: number, foe: number, trap: { self: string; foe: string }): Adventure => {
  const at = (flag: string, p: string) => ({ flag, eq: places.indexOf(p) });
  const place = (p: string): Hotspot => ({
    id: `to-${p}`,
    shape: box,
    timeless: true,
    on: { use: [{ when: { all: [{ any: ways.flatMap(([a, b]) => (a === p ? [at('self', b)] : b === p ? [at('self', a)] : [])) }, { not: at('foe', p) }] }, then: [{ pursue: 'town', to: p }] }, {}] }
  });
  return {
    id: 'pursuit-test',
    contentVersion: 1,
    start: { scene: 'plan', flags: { foe } },
    flags: { self: { max: places.length - 1 }, foe: { max: places.length - 1 }, shut: { max: 1 } },
    items: [],
    clues: [],
    scenes: [
      {
        id: 'plan',
        region: 'r',
        timeless: true,
        hotspots: [
          ...places.map(place),
          { id: 'follower', shape: box, on: { examine: places.map((_, n) => ({ when: { flag: 'foe', eq: n } })) } },
          { id: 'lever', shape: box, on: { use: [{ when: { all: [at('self', trap.self), at('foe', trap.foe)] }, then: [{ set: 'shut', to: 1 }] }, {}] } }
        ]
      }
    ],
    combinations: [],
    deductions: [],
    dialogues: [],
    goals: [{ id: 'shake', active: { not: { flag: 'shut' } }, done: { flag: 'shut' } }],
    chapters: [],
    endings: [{ id: 'done', when: { flag: 'shut' } }],
    pursuits: [{ id: 'town', places, ways, self: 'self', foe: 'foe', keeps, shown: { scene: 'plan', hs: 'follower' } }]
  };
};
const TOWN = town(PLACES, WAYS, 2, PLACES.indexOf('c'), { self: 'd', foe: 'a' });
const C = compile(TOWN);
const go = (s: AdventureState, p: string) => step(C, s, { a: 'use', hs: `to-${p}` });
const where = (s: AdventureState): string => `${PLACES[s.flags['self'] ?? 0]}${PLACES[s.flags['foe'] ?? 0]}`;

describe('pursuit: somebody follows by the shortest way', () => {
  it('waits while near enough, follows one way at a time, takes the short cut, and says where he stands', () => {
    let s = initialState(C, 1);
    expect(where(s)).toBe('ac');
    const r = go(s, 'f');
    // Three ways from c to f (by b and a, or by d and e): he goes to the place listed first.
    expect(where(r.state)).toBe('fb');
    expect(r.out.ok && r.out.text).toContain('hs.plan.follower.examine.1');
    s = go(r.state, 'e').state;
    expect(where(s)).toBe('ea');
    s = go(s, 'd').state;
    expect(where(s)).toBe('da');
    // From d to c: from a it is two ways round by b, so he stays.
    expect(where(go(s, 'c').state)).toBe('ca');
  });

  it('a place that is no neighbour, or where he stands, is left to the rules: nothing moves', () => {
    const s = initialState(C, 1);
    for (const p of ['a', 'd', 'e']) expect(where(go(s, p).state)).toBe('ac');
    const near = go(s, 'b').state;
    expect(where(near)).toBe('bc');
    expect(where(go(near, 'c').state)).toBe('bc');
  });

  it('the checker agrees with the engine on every reachable state, and knows whether the trap can be sprung', () => {
    const report = checkAdventure(TOWN);
    expect(report.errors.filter((e) => !e.startsWith('never shown'))).toEqual([]);
    expect(report.metrics.shortestSolution).toBeGreaterThan(2);
    // He never comes closer than he keeps, so a trap next to you cannot be sprung.
    expect(checkAdventure(town(PLACES, WAYS, 2, 2, { self: 'e', foe: 'e' })).errors.join()).toMatch(/ending|finish|complet/i);
  });

  it('a step reads and writes both positions: the checker does not call them unset or unread, whatever the rules say', () => {
    // No start value and no condition names them; only the steps do. A third flag stays unset and unread.
    const plan = TOWN.scenes[0]!;
    const quiet: Adventure = {
      ...TOWN,
      start: { scene: 'plan' },
      flags: { ...TOWN.flags, idle: { max: 1 } },
      scenes: [{ ...plan, hotspots: [{ id: 'walk', shape: box, timeless: true, on: { use: [{ then: [{ pursue: 'town', to: 'd' }] }] } }, { id: 'follower', shape: box, on: { examine: [{}] } }, { id: 'lever', shape: box, on: { use: [{ then: [{ set: 'shut', to: 1 }] }] } }] }]
    };
    const r = checkAdventure(quiet);
    const about = (list: readonly string[]) => list.filter((x) => x.startsWith('flag '));
    expect([about(r.errors), about(r.warnings)]).toEqual([['flag "idle" is never set'], ['flag "idle" is never read']]);
    // Without a step nobody moves them, and a step of another plan does not count.
    const still = checkAdventure({ ...quiet, scenes: [{ ...plan, hotspots: quiet.scenes[0]!.hotspots.filter((h) => h.id !== 'walk') }] });
    expect(about(still.errors)).toEqual(['flag "self" is never set', 'flag "foe" is never set', 'flag "idle" is never set']);
  });

  it('random plans: engine and checker take the same step; one way at most, nearer or not at all, never closer than he keeps by himself', () => {
    fc.assert(
      fc.property(fc.integer({ min: 3, max: 9 }), fc.array(fc.tuple(fc.nat(8), fc.nat(8)), { maxLength: 9 }), fc.integer({ min: 1, max: 3 }), fc.nat(8), fc.array(fc.nat(8), { maxLength: 14 }), (n, extra, keeps, foe, walk) => {
        const places = Array.from({ length: n }, (_, i) => `p${i}`);
        const ways: [string, string][] = places.slice(1).map((p, i) => [places[Math.floor(i / 2)] as string, p]);
        for (const [a, b] of extra) if (a < n && b < n && a !== b) ways.push([`p${a}`, `p${b}`]);
        const base = town(places, ways, keeps, foe % n, { self: 'p0', foe: `p${n - 1}` });
        // Another scene and another pursuit stand first, with a hotspot of the same name; at the last place nothing is said.
        const plan = base.scenes[0]!;
        const c = compile({
          ...base,
          flags: { ...base.flags, other: { max: 1 }, shadow: { max: 1 } },
          scenes: [
            { id: 'lobby', region: 'r', hotspots: [{ id: 'follower', shape: box, on: { examine: [{}] } }] },
            { ...plan, hotspots: plan.hotspots.map((h) => (h.id === 'follower' ? { ...h, on: { examine: h.on!.examine!.slice(0, -1) } } : h)) }
          ],
          pursuits: [{ id: 'decoy', places: ['q', 'r'], ways: [['q', 'r']], self: 'other', foe: 'shadow', keeps: 1, shown: { scene: 'lobby', hs: 'follower' } }, ...base.pursuits!]
        });
        const p = c.pursuits.get('town')!;
        let s = initialState(c, 1);
        for (const w of walk) {
          const action = { a: 'use', hs: `to-p${w % n}` } as const;
          const before = s;
          const r = step(c, s, action);
          const m = moves(c, abstractOf(s)).find((x) => JSON.stringify(x.action) === JSON.stringify(action));
          expect(m && keyOf(m.next)).toBe(keyOf(abstractOf(r.state)));
          // Both say where he stands now, with the same line — or nothing where there is none.
          const lines = (list: readonly string[]) => list.filter((x) => x.includes('.examine.'));
          const stands = r.state.flags['foe'] ?? 0;
          const stepped = r.out.ok && r.out.text[0]?.endsWith('.use.0');
          expect(lines(r.out.ok ? r.out.text : [])).toEqual(stepped && stands < n - 1 ? [`hs.plan.follower.examine.${stands}`] : []);
          expect(lines(m!.fired)).toEqual(lines(r.out.ok ? r.out.text : []));
          s = r.state;
          const [f0, f1, y] = [before.flags['foe'] ?? 0, s.flags['foe'] ?? 0, s.flags['self'] ?? 0];
          expect(p.ways[f0]![f1]).toBeLessThanOrEqual(1);
          if (f0 !== f1) {
            expect(p.ways[f1]![y]).toBe(p.ways[f0]![y]! - 1);
            expect(p.ways[f1]![y]).toBeGreaterThanOrEqual(keeps);
          }
          if (s.ended) break;
        }
      }),
      { numRuns: 150 }
    );
  });

  it('refuses plans that cannot work', () => {
    const P = TOWN.pursuits![0]!;
    const bad = (p: Partial<Pursuit>, message: string) => expect(() => compile({ ...TOWN, pursuits: [{ ...P, ...p }] }), message).toThrow(message);
    bad({ places: ['a'] }, 'pursuit "town" needs at least two places');
    bad({ places: ['a', 'b', 'c', 'd', 'e', 'f', 'a'] }, 'a place is listed twice');
    bad({ self: 'shut' }, 'flag "shut" must have max 6');
    bad({ foe: 'self' }, 'you and the follower need a flag each');
    bad({ keeps: 0 }, '"keeps" must be a whole number from 1');
    bad({ ways: [...WAYS, ['a', 'q']] }, 'bad way a–q');
    bad({ ways: [...WAYS, ['a', 'a']] }, 'bad way a–a');
    bad({ ways: WAYS.slice(0, 5) }, 'not every place can be reached');
    bad({ shown: { scene: 'plan', hs: 'lever' } }, 'needs examine rules that say where the follower stands');
    expect(() => compile({ ...ERAS, flags: { ...ERAS.flags, 'he-is': { max: 1, era: 'now' }, 'you-are': { max: 1 } }, pursuits: [{ id: 'p', places: ['a', 'b'], ways: [['a', 'b']], self: 'you-are', foe: 'he-is', keeps: 1, shown: { scene: 'plan', hs: 'x' } }] })).toThrow('flag "he-is" belongs to the device, a network or a pursuit and cannot be an era fact');
    const wrong = (then: { pursue: string; to: string }) => ({ ...TOWN, scenes: [{ ...TOWN.scenes[0]!, hotspots: [...TOWN.scenes[0]!.hotspots, { id: 'odd', shape: box, on: { use: [{ then: [then] }] } }] }] });
    expect(() => compile(wrong({ pursue: 'nope', to: 'a' }))).toThrow('unknown pursuit "nope"');
    expect(() => compile(wrong({ pursue: 'town', to: 'q' }))).toThrow('pursuit "town" has no place "q"');
  });
});
