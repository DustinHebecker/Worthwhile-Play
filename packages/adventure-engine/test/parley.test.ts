// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { createTestContext } from '@wp/testing';
import type { GameModule } from '@wp/game-core';
import { ADVENTURE_UI_MESSAGES, available, compile, initialState, step, textKeys, type Adventure, type AdventureState, type Duel } from '../src';
import { abstractOf, checkAdventure, keyOf, moves } from '../src/check';
import { FIGHT, HOUND } from './fight';
import { fixtureGame } from './game';

/**
 * Questions with an answer of their own (docs/design/adventure-c.md § 3): a move may name the intents it lands on
 * (`on`), a duel fought with words says so (`talk`), and an adventure may name who you are passing for (`guises`).
 */
const PORTER: Duel = {
  id: 'porter',
  scene: 'yard',
  foe: 'hound-wounds',
  self: 'fatigue',
  step: 'hound-step',
  talk: true,
  intents: [{ id: 'who', hits: 1 }, { id: 'shoes', hits: 1 }, { id: 'key', hits: 1 }],
  moves: [
    { id: 'show-pass', damage: 1, on: ['who'], blocks: ['who'], item: 'gaff' },
    { id: 'show-shoes', damage: 1, on: ['shoes'], blocks: ['shoes'] },
    { id: 'name-key', damage: 1, on: ['key'], blocks: ['key'] }
  ],
  won: [{ set: 'safe', to: 1 }]
};
const HALL: Adventure = {
  ...FIGHT,
  id: 'hall',
  scenes: [{ ...FIGHT.scenes[0]!, hotspots: [{ id: 'bench', shape: { x: 100, y: 100, w: 200, h: 200 }, on: { examine: [{}] } }] }],
  duels: [PORTER],
  guises: [{ id: 'tuner', when: { not: { flag: 'safe' } } }, { id: 'nobody', when: { flag: 'safe' } }]
};
const C = compile(HALL);
const f = (s: AdventureState) => [s.flags['hound-wounds'] ?? 0, s.flags['fatigue'] ?? 0, s.flags['hound-step'] ?? 0];
const play = (...ms: string[]) => ms.reduce((s, move) => step(C, s, { a: 'fight', move }).state, initialState(C, 1));

describe('a move lands only on the intents it names', () => {
  it('the right answer counts and costs nothing; a wrong one costs and does not count', () => {
    expect(f(play('show-pass'))).toEqual([1, 0, 1]);
    expect(f(play('show-shoes'))).toEqual([0, 1, 1]);
    expect(play('show-pass', 'show-shoes', 'name-key').ended).toBe('safe');
    expect(f(play('show-pass', 'show-pass', 'show-pass', 'show-pass'))).toEqual([2, 2, 1]);
  });

  it('without `on` a move lands on every open intent, as before (engine and interpreter agree, from any state)', () => {
    const intents = ['who', 'shoes', 'key'];
    fc.assert(
      fc.property(fc.array(fc.option(fc.subarray(intents, { minLength: 1 }), { nil: undefined }), { minLength: 3, maxLength: 3 }), fc.integer({ min: 0, max: 2 }), fc.integer({ min: 0, max: 2 }), fc.integer({ min: 0, max: 2 }), (ons, w, t, st) => {
        const ms = PORTER.moves.map(({ on: _on, ...m }, i) => ({ ...m, ...(ons[i] ? { on: ons[i] } : {}) }));
        const c = compile({ ...HALL, duels: [{ ...PORTER, moves: ms }] });
        const s = { ...initialState(c, 1), flags: { ...(w ? { 'hound-wounds': w } : {}), ...(t ? { fatigue: t } : {}), ...(st ? { 'hound-step': st } : {}) } };
        const interp = new Map(moves(c, abstractOf(s)).map((m) => [JSON.stringify(m.action), keyOf(m.next)]));
        for (const [i, m] of ms.entries()) {
          const a = { a: 'fight', move: m.id } as const;
          const after = step(c, s, a).state;
          expect(interp.get(JSON.stringify(a))).toBe(keyOf(abstractOf(after)));
          const lands = ons[i] === undefined || ons[i].includes(intents[st] as string);
          const dealt = (after.flags['hound-wounds'] ?? 0) - w;
          if (after.flags['safe'] !== 1 && !after.log.at(-2)?.endsWith('.lost')) expect(dealt).toBe(lands ? 1 : 0);
        }
      })
    );
  });

  it('the checker explores it: completable, every text reachable, three answers at best', () => {
    const r = checkAdventure(HALL);
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
    expect(r.metrics.shortestSolution).toBe(3);
  });

  const errorOf = (patch: Partial<Adventure>): string => {
    try {
      compile({ ...HALL, ...patch });
      return '';
    } catch (e) {
      return (e as Error).message;
    }
  };
  it.each([
    ['an unknown intent', { duels: [{ ...PORTER, moves: [{ id: 'x', damage: 1, on: ['hat'] }] }] }, 'lands on unknown intent "hat"'],
    ['an empty list', { duels: [{ ...PORTER, moves: [{ id: 'x', damage: 1, on: [] }] }] }, 'must name at least one intent'],
    ['only guarded targets', { duels: [{ ...HOUND, moves: [{ id: 'x', damage: 1, on: ['crouch'] }] }] }, 'no move ever wounds the foe'],
    ['a duplicate guise', { guises: [{ id: 'tuner', when: { flag: 'safe' } }, { id: 'tuner', when: { flag: 'safe' } }] }, 'duplicate guise id "tuner"'],
    ['a guise with an unknown flag', { guises: [{ id: 'tuner', when: { flag: 'hat' } }] }, 'hat']
  ] as const)('refuses %s', (_, patch, message) => {
    expect(errorOf(patch as Partial<Adventure>)).toContain(message);
  });
});

describe('guises: who you are passing for', () => {
  it('has a text each, and the checker reports one that never shows', () => {
    expect(textKeys(HALL)).toEqual(expect.arrayContaining(['guise.tuner.name', 'guise.nobody.name']));
    expect(checkAdventure({ ...HALL, guises: [...HALL.guises!, { id: 'widow', when: { flag: 'safe' } }] }).errors).toEqual(['guise "widow" is never shown']);
  });

  it('stands in the scene header in words; a talk counts doubts, not strength', async () => {
    const g = fixtureGame(undefined, HALL);
    await g.preload?.('en');
    const ctx = createTestContext(g as GameModule<unknown>);
    g.create(ctx.context).newGame({ seed: 1 });
    const q = (id: string) => ctx.context.root.querySelector<HTMLElement>(`[data-testid="${id}"]`);
    expect(q('guise')?.textContent).toBe('You are here as: en:guise.tuner.name');
    expect(q('fight')?.textContent).toContain('en:duel.porter.name: doubts 3 of 3');
    expect(q('fight')?.textContent).toContain('Your composure: 3 of 3');
    for (const m of ['show-pass', 'show-shoes', 'name-key']) q(`move-${m}`)?.click();
    expect(q('guise')?.textContent).toBe('You are here as: en:guise.nobody.name');
  });

  it('adventures without guises and talks show neither; every locale has the new interface texts', async () => {
    const g = fixtureGame(undefined, FIGHT);
    await g.preload?.('en');
    const ctx = createTestContext(g as GameModule<unknown>);
    g.create(ctx.context).newGame({ seed: 1 });
    expect(ctx.context.root.querySelector('[data-testid="guise"]')).toBeNull();
    expect(ctx.context.root.querySelector('[data-testid="fight"]')?.textContent).toContain('strength 3 of 3');
    for (const [l, m] of Object.entries(ADVENTURE_UI_MESSAGES)) {
      const t = m as Record<string, string>;
      expect(t['adv.guise'], l).toContain('{guise}');
      for (const p of ['{name}', '{left}', '{max}']) expect(t['adv.talk.foe'], l).toContain(p);
      for (const p of ['{left}', '{max}']) expect(t['adv.talk.self'], l).toContain(p);
    }
    expect(available(compile(FIGHT), initialState(compile(FIGHT), 1)).length).toBeGreaterThan(0);
  });
});
