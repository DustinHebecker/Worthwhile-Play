import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { activeDuel, available, compile, initialState, isActionShape, step, textKeys, type Adventure, type AdventureState, type Duel, type Effect, type Scene } from '../src';
import { abstractOf, checkAdventure, keyOf, moves } from '../src/check';
import { FIGHT, HOUND } from './fight';

const box = { x: 100, y: 100, w: 200, h: 200 };

/**
 * Mechanism `duel` (design § 10.4): a hound circles (no blow), crouches (guards: strikes glance off) and
 * springs (a heavy blow, 2). The player strikes with the gaff (1 wound, only while it is held) or braces
 * (blocks the spring). Three wounds beat it; three blows wear the player out and the fight starts over.
 */
const C = compile(FIGHT);
const strike = (s: AdventureState) => step(C, s, { a: 'use', hs: 'hound' });
const brace = (s: AdventureState) => step(C, s, { a: 'talk', hs: 'hound' });
const f = (s: AdventureState) => [s.flags['hound-wounds'] ?? 0, s.flags['fatigue'] ?? 0, s.flags['hound-step'] ?? 0];

describe('duel: turns', () => {
  it('a strike wounds the foe unless it guards; its blow lands unless blocked; then the next intent is announced', () => {
    const r1 = strike(initialState(C, 1));
    expect(f(r1.state)).toEqual([1, 0, 1]);
    expect(r1.out.ok && r1.out.text).toContain('duel.hound.intent.crouch');
    const r2 = strike(r1.state); // crouch: guarded, hits 1
    expect(f(r2.state)).toEqual([1, 1, 2]);
    const r3 = brace(r2.state); // spring: blocked
    expect(f(r3.state)).toEqual([1, 1, 0]);
    expect(r3.out.ok && r3.out.text).toContain('duel.hound.intent.circle');
  });

  it('reading the cycle wins: the foe is beaten, the won effects apply once', () => {
    let s = initialState(C, 1);
    for (const move of [strike, brace, brace, strike, brace, brace, strike]) s = move(s).state;
    expect(f(s)[0]).toBe(3);
    expect(s.flags['safe']).toBe(1);
    expect(s.ended).toBe('safe');
  });

  it('worn out, the fight starts over: no death, nothing else lost', () => {
    let s = initialState(C, 1);
    // strike (circle), strike (crouch: 1), strike (spring: 2) → fatigue 3 = worn out
    s = strike(s).state;
    s = strike(s).state;
    const r = strike(s);
    expect(r.out.ok && r.out.text).toEqual(expect.arrayContaining(['duel.hound.lost', 'duel.hound.intent.circle']));
    expect(f(r.state)).toEqual([0, 0, 0]);
    expect(r.state.items).toEqual(['gaff']);
  });

  it('a weapon move without the weapon deals nothing', () => {
    const unarmed = { ...initialState(C, 1), items: [], used: ['gaff'] };
    expect(f(strike(unarmed).state)).toEqual([0, 0, 1]);
  });

  it('the independent interpreter resolves every turn the same, from any state', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 2 }), fc.integer({ min: 0, max: 2 }), fc.integer({ min: 0, max: 2 }), fc.boolean(), (w, t, st, armed) => {
        const flags: Record<string, number> = {};
        if (w) flags['hound-wounds'] = w;
        if (t) flags['fatigue'] = t;
        if (st) flags['hound-step'] = st;
        const s = { ...initialState(C, 1), flags, items: armed ? ['gaff'] : [], used: armed ? [] : ['gaff'] };
        const interp = new Map(moves(C, abstractOf(s)).map((m) => [JSON.stringify(m.action), keyOf(m.next)]));
        for (const a of available(C, s)) {
          if (a.a !== 'use' && a.a !== 'talk') continue;
          const r = step(C, s, a);
          expect(interp.get(JSON.stringify(a))).toBe(r.out.ok ? keyOf(abstractOf(r.state)) : undefined);
        }
      })
    );
  });

  it('the checker explores the fight: completable, no dead ends, every text reachable', () => {
    const r = checkAdventure(FIGHT);
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
    expect(r.metrics.shortestSolution).toBe(6);
  });

  it('the fight action: offered while the foe stands in its scene, refused elsewhere or after the win', () => {
    const s = initialState(C, 1);
    expect(activeDuel(C, s)?.id).toBe('hound');
    expect(available(C, s).filter((a) => a.a === 'fight')).toEqual([{ a: 'fight', move: 'strike' }, { a: 'fight', move: 'brace' }]);
    expect(f(step(C, s, { a: 'fight', move: 'strike' }).state)).toEqual([1, 0, 1]);
    expect(step(C, s, { a: 'fight', move: 'bite' }).out).toMatchObject({ ok: false, reason: 'not-here' });
    const won = { ...s, flags: { 'hound-wounds': 3, safe: 1 } };
    expect(activeDuel(C, won)).toBeUndefined();
    expect(available(C, { ...won, ended: null }).some((a) => a.a === 'fight')).toBe(false);
    expect(step(C, { ...won, ended: null }, { a: 'fight', move: 'strike' }).out).toMatchObject({ ok: false, reason: 'not-here' });
    expect(isActionShape({ a: 'fight', move: 'strike' })).toBe(true);
    expect(isActionShape({ a: 'fight', move: 3 })).toBe(false);
    expect(isActionShape({ a: 'fight', move: 'strike', hs: 'x' })).toBe(false);
  });

  it('two fights in one scene are phases: the second starts once the first is beaten (engine and interpreter agree)', () => {
    const CUB: Duel = { ...HOUND, id: 'cub', foe: 'cub-wounds', self: 'fatigue', step: 'cub-step', won: [{ set: 'safe', to: 1 }] };
    const adv: Adventure = {
      ...FIGHT,
      flags: { ...FIGHT.flags, 'cub-wounds': { max: 1 }, 'cub-step': { max: 2 }, 'hound-down': { max: 1 } },
      duels: [{ ...HOUND, won: [{ set: 'hound-down', to: 1 }] }, CUB]
    };
    const c = compile(adv);
    const s0 = initialState(c, 1);
    expect(activeDuel(c, s0)?.id).toBe('hound');
    const beaten = { ...s0, flags: { 'hound-wounds': 3, 'hound-down': 1 } };
    expect(activeDuel(c, beaten)?.id).toBe('cub');
    for (const s of [s0, beaten]) {
      const interp = moves(c, abstractOf(s)).filter((m) => m.action.a === 'fight').map((m) => keyOf(m.next)).sort();
      const engine = available(c, s).filter((a) => a.a === 'fight').map((a) => keyOf(abstractOf(step(c, s, a).state))).sort();
      expect(interp).toEqual(engine);
    }
  });

  it('text keys name the fight, its outcome and every intent', () => {
    expect(textKeys(FIGHT)).toEqual(expect.arrayContaining(['duel.hound.name', 'duel.hound.won', 'duel.hound.lost', 'duel.hound.intent.circle', 'duel.hound.intent.crouch', 'duel.hound.intent.spring', 'duel.hound.move.strike', 'duel.hound.move.brace']));
  });
});

describe('duel: content validation', () => {
  const errorOf = (patch: Partial<Duel>, extra: Partial<Adventure> = {}): string => {
    try {
      compile({ ...FIGHT, duels: [{ ...HOUND, ...patch }], ...extra });
      return '';
    } catch (e) {
      return (e as Error).message;
    }
  };
  it.each([
    ['an unknown scene', { scene: 'moon' }, 'unknown scene "moon"'],
    ['a foe that is not a flag', { foe: 'nope' }, '"nope" is not a flag'],
    ['shared flags', { self: 'hound-wounds' }, 'three different flags'],
    ['a short step flag', { intents: [...HOUND.intents, { id: 'howl', hits: 0 }] }, 'cannot count 4 intents'],
    ['no intents', { intents: [] }, 'at least one intent and one move'],
    ['a duplicate intent', { intents: [{ id: 'circle', hits: 0 }, { id: 'circle', hits: 1 }] }, 'duplicate intent "circle"'],
    ['negative hits', { intents: [{ id: 'circle', hits: -1 }] }, 'hits must be a whole number'],
    ['a duplicate move', { moves: [HOUND.moves[0]!, HOUND.moves[0]!] }, 'duplicate move "strike"'],
    ['fractional damage', { moves: [{ id: 'strike', damage: 0.5 }] }, 'damage must be a whole number'],
    ['an unknown weapon', { moves: [{ id: 'strike', damage: 1, item: 'sword' }] }, 'unknown item "sword"'],
    ['blocking an unknown intent', { moves: [{ id: 'strike', damage: 1, blocks: ['roar'] }] }, 'blocks unknown intent "roar"'],
    ['no wounding move', { moves: [{ id: 'brace', damage: 0 }] }, 'no move ever wounds the foe'],
    ['a bad won effect', { won: [{ set: 'nope', to: 1 }] }, 'unknown flag "nope"']
  ])('rejects %s', (_, patch, message) => {
    expect(errorOf(patch as Partial<Duel>)).toContain(message);
  });

  it('rejects a turn of an unknown fight or move', () => {
    const scenes = (e: Effect): Scene[] => [{ ...FIGHT.scenes[0]!, hotspots: [{ id: 'x', shape: box, on: { use: [{ then: [e] }] } }] }];
    expect(errorOf({}, { scenes: scenes({ duel: 'wolf', move: 'strike' } as Effect) })).toContain('unknown duel "wolf"');
    expect(errorOf({}, { scenes: scenes({ duel: 'hound', move: 'bite' } as Effect) })).toContain('has no move "bite"');
  });
});
