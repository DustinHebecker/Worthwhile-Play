import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { available, compile, initialState, step, type Adventure, type AdventureState, type Hotspot, type Network } from '../src';
import { abstractOf, checkAdventure, keyOf, moves } from '../src/check';

/**
 * Mechanism `network` (design § 3.6): three basins, upper (3) → middle (2) → lower (4), plus a bypass
 * upper → lower. A sluice's hotspot toggles it and lets the water flow; the gate opens when the middle basin
 * is full and the lower one holds exactly one unit — so the order matters: middle first, then the bypass.
 */
const box = { x: 100, y: 100, w: 200, h: 200 };
const toggle = (flag: string): Hotspot => ({
  id: flag,
  shape: box,
  // A control: its (placeholder) description is right in every state (checker rule P17).
  timeless: true,
  on: { use: [{ when: { flag }, then: [{ set: flag, to: 0 }, { flow: 'works' }] }, { then: [{ set: flag, to: 1 }, { flow: 'works' }] }] }
});
const WORKS: Network = {
  id: 'works',
  basins: ['upper', 'middle', 'lower'],
  sluices: [
    { flag: 's1', from: 'upper', to: 'middle' },
    { flag: 's2', from: 'middle', to: 'lower' },
    { flag: 's3', from: 'upper', to: 'lower' }
  ]
};
const SLUICES: Adventure = {
  id: 'sluices',
  contentVersion: 1,
  start: { scene: 'works', flags: { upper: 3 } },
  flags: { upper: { max: 3 }, middle: { max: 2 }, lower: { max: 4 }, s1: { max: 1 }, s2: { max: 1 }, s3: { max: 1 }, open: { max: 1 } },
  items: [],
  clues: [],
  scenes: [
    {
      id: 'works',
      region: 'r', timeless: true,
      hotspots: [
        toggle('s1'),
        toggle('s2'),
        toggle('s3'),
        // Reset: the keepers' wheel puts the water back (no losing state).
        { id: 'wheel', shape: box, timeless: true, on: { use: [{ then: [{ set: 'upper', to: 3 }, { set: 'middle', to: 0 }, { set: 'lower', to: 0 }, { set: 's1', to: 0 }, { set: 's2', to: 0 }, { set: 's3', to: 0 }] }] } },
        { id: 'gate', shape: box, on: { use: [{ when: { all: [{ flag: 'middle', eq: 2 }, { flag: 'lower', eq: 1 }] }, then: [{ set: 'open', to: 1 }] }, {}] } }
      ]
    }
  ],
  combinations: [],
  deductions: [],
  dialogues: [],
  goals: [{ id: 'drain', active: { not: { flag: 'open' } }, done: { flag: 'open' } }],
  chapters: [],
  endings: [{ id: 'done', when: { flag: 'open' } }],
  networks: [WORKS]
};
const C = compile(SLUICES);
const use = (s: AdventureState, hs: string): AdventureState => step(C, s, { a: 'use', hs }).state;
const levels = (s: AdventureState): number[] => ['upper', 'middle', 'lower'].map((b) => s.flags[b] ?? 0);

describe('network: water flow', () => {
  it('an open sluice drains the basin above into the one below until it is empty or the lower one is full', () => {
    const s = use(initialState(C, 1), 's1');
    expect(levels(s)).toEqual([1, 2, 0]);
    expect(levels(use(s, 's2'))).toEqual([0, 0, 3]);
  });

  it('closing a sluice stops nothing that already ran; opening again lets the rest through', () => {
    let s = use(initialState(C, 1), 's3');
    expect(levels(s)).toEqual([0, 0, 3]);
    s = use(use(s, 'wheel'), 's1');
    s = use(s, 's1');
    expect(levels(s)).toEqual([1, 2, 0]);
    expect(s.flags['s1']).toBeUndefined();
    expect(levels(use(s, 's2'))).toEqual([1, 0, 2]);
  });

  it('sluices compete in declaration order: the first one that can move a unit does', () => {
    // s1 and s3 both drain the upper basin; s1 comes first and takes what the middle basin can hold.
    const s0 = { ...initialState(C, 1), flags: { upper: 3, s3: 1 } };
    expect(levels(use(s0, 's1'))).toEqual([0, 2, 1]);
  });

  it('a closed network does not move; water never rises above a capacity or below zero', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 3 }), fc.integer({ min: 0, max: 2 }), fc.integer({ min: 0, max: 4 }), fc.subarray(['s1', 's2', 's3']), fc.constantFrom('s1', 's2', 's3'), (u, m, l, open, hs) => {
        const flags: Record<string, number> = {};
        for (const [k, v] of [['upper', u], ['middle', m], ['lower', l]] as const) if (v > 0) flags[k] = v;
        for (const o of open) flags[o] = 1;
        const after = use({ ...initialState(C, 1), flags }, hs);
        const [a, b, c] = levels(after);
        expect(a! + b! + c!).toBe(u + m + l);
        expect(a).toBeLessThanOrEqual(3);
        expect(b).toBeLessThanOrEqual(2);
        expect(c).toBeLessThanOrEqual(4);
        // Settled: no open sluice can still move a unit.
        for (const sl of WORKS.sluices) {
          if (!after.flags[sl.flag]) continue;
          const from = after.flags[sl.from] ?? 0;
          const to = after.flags[sl.to] ?? 0;
          expect(from === 0 || to === (C.flags.get(sl.to) ?? 0), `${sl.flag} could still move`).toBe(true);
        }
      })
    );
  });

  it('the independent interpreter computes the same flow from any state', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 3 }), fc.integer({ min: 0, max: 2 }), fc.integer({ min: 0, max: 4 }), fc.subarray(['s1', 's2', 's3']), (u, m, l, open) => {
        const flags: Record<string, number> = {};
        for (const [k, v] of [['upper', u], ['middle', m], ['lower', l]] as const) if (v > 0) flags[k] = v;
        for (const o of open) flags[o] = 1;
        const s = { ...initialState(C, 1), flags };
        const interp = new Map(moves(C, abstractOf(s)).map((mv) => [JSON.stringify(mv.action), keyOf(mv.next)]));
        for (const a of available(C, s)) {
          if (a.a !== 'use') continue;
          const r = step(C, s, a);
          expect(interp.get(JSON.stringify(a))).toBe(r.out.ok ? keyOf(abstractOf(r.state)) : undefined);
        }
      })
    );
  });

  it('the checker explores the network: completable, no dead ends, every rule reachable', () => {
    const r = checkAdventure(SLUICES);
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
    // Open s1 (middle fills), open s3 (the last unit runs into the lower basin), open the gate.
    expect(r.metrics.shortestSolution).toBe(3);
  });
});

describe('network: content validation', () => {
  const errorOf = (patch: Partial<Network>, extra: Partial<Adventure> = {}): string => {
    try {
      compile({ ...SLUICES, networks: [{ ...WORKS, ...patch }], ...extra });
      return '';
    } catch (e) {
      return (e as Error).message;
    }
  };
  it.each([
    ['a basin that is not a flag', { basins: ['upper', 'middle', 'lower', 'sea'] }, 'basin "sea" is not a flag'],
    ['a basin listed twice', { basins: ['upper', 'upper', 'middle', 'lower'] }, 'basin "upper" is listed twice'],
    ['no sluices', { sluices: [] }, 'has no sluices'],
    ['a sluice flag that is not a flag', { sluices: [{ flag: 'nope', from: 'upper', to: 'lower' }] }, 'sluice flag "nope" is not a flag'],
    ['a sluice flag that is a basin', { sluices: [{ flag: 'middle', from: 'upper', to: 'lower' }] }, 'sluice flag "middle" is also a basin'],
    ['a sluice to a foreign basin', { sluices: [{ flag: 's1', from: 'upper', to: 'open' }] }, 'joins "open", which is not one of its basins'],
    ['a sluice into itself', { sluices: [{ flag: 's1', from: 'upper', to: 'upper' }] }, 'runs from a basin into itself'],
    ['a cycle', { sluices: [...WORKS.sluices, { flag: 'open', from: 'lower', to: 'upper' }] }, 'its sluices form a cycle'],
    ['a bad id', { id: 'Works' }, 'network id "Works" is not a valid id']
  ])('rejects %s', (_, patch, message) => {
    expect(errorOf(patch as Partial<Network>)).toContain(message);
  });

  it('rejects a flow into an unknown network and duplicate networks', () => {
    const scenes = SLUICES.scenes.map((sc) => ({ ...sc, hotspots: [...sc.hotspots, { id: 'x', shape: box, on: { use: [{ then: [{ flow: 'sea' }] }] } }] }));
    expect(errorOf({}, { scenes })).toContain('unknown network "sea"');
    expect(errorOf({}, { networks: [WORKS, WORKS] })).toContain('duplicate network id "works"');
  });

  it('accepts a diamond (two paths to one basin are no cycle)', () => {
    expect(errorOf({})).toBe('');
  });
});
