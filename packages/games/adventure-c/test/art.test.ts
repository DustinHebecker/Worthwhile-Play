// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { compile, initialState, step, type AdventureState } from '@wp/adventure-engine';
import { nobodyArt, SCENE_IDS } from '../src/art';
import { RINGS } from '../src/papers';
import { ADVENTURE_C } from '../src/structure';
import { WALKTHROUGH } from './walkthrough';

describe('Adventure C art', () => {
  const c = compile(ADVENTURE_C);
  const s0 = initialState(c, 1);
  const at = (flags: Record<string, number>, items: string[] = [], clues: string[] = [], used: string[] = []): AdventureState => ({ ...s0, items, clues, used, flags: { ...s0.flags, ...flags } });
  const draw = (id: string, state: Readonly<AdventureState> = s0) => nobodyArt.render(c.scenes.get(id)!, state);
  const attr = (id: string, state: AdventureState, cls: string, a: string) => draw(id, state).querySelector(`.advc-${cls}`)?.getAttribute(a);
  const there = (id: string, state: AdventureState, cls: string) => draw(id, state).querySelector(`.advc-${cls}`) !== null;

  it('draws every scene and every state of the walkthrough within the node budget, without text, with unique, prefixed ids', () => {
    expect([...SCENE_IDS].sort()).toEqual(ADVENTURE_C.scenes.map((sc) => sc.id).sort());
    let s: AdventureState = s0;
    const seen = new Set<string>();
    for (const a of WALKTHROUGH) {
      const el = draw(s.scene, s);
      seen.add(s.scene);
      expect(el.querySelectorAll('*').length, s.scene).toBeGreaterThan(30);
      expect(el.querySelectorAll('*').length, s.scene).toBeLessThan(200);
      expect(el.querySelector('text')).toBeNull();
      expect(el.outerHTML).not.toMatch(/NaN|undefined/);
      const ids = [...el.querySelectorAll('[id]')].map((e) => e.id);
      expect(new Set(ids).size, s.scene).toBe(ids.length);
      for (const id of ids) expect(id).toMatch(/^advc-/);
      for (const m of el.outerHTML.matchAll(/url\(#([^)]+)\)/g)) expect(ids, s.scene).toContain(m[1]);
      s = step(c, s, a).state;
    }
    expect([...seen].sort()).toEqual([...SCENE_IDS].sort());
  });

  it('letters lie on the table, in your hand, or in their pigeonhole', () => {
    expect([at({}), at({}, ['letter-dog'])].map((s) => there('sorting-room', s, 'letter-dog'))).toEqual([true, false]);
    expect([at({}), at({}, [], [], ['letter-dog'])].map((s) => attr('sorting-room', s, 'hole-hill', 'data-letter'))).toEqual(['0', '1']);
  });

  it('each ring shows its sign, a different picture for each', () => {
    for (const r of ['top', 'middle', 'bottom'] as const) {
      const seen = [0, 1, 2].map((n) => draw('stamp-room', at({ [`ring-${r}`]: n })).querySelector(`.advc-ring-${r}`)!);
      expect(seen.map((e) => e.getAttribute('data-sign'))).toEqual([...RINGS[r]]);
      expect(new Set(seen.map((e) => e.innerHTML)).size).toBe(3);
    }
  });

  it('the yard: four lines in the sand once plucked; the fork and the shoes gone once taken', () => {
    expect([at({}), at({}, [], ['sand-lines'])].map((s) => attr('tuner-yard', s, 'sand', 'data-lines'))).toEqual(['0', '4']);
    expect([at({}), at({}, ['tuning-fork'])].map((s) => ['short', 'middle', 'long'].map((f) => attr('tuner-yard', s, `fork-${f}`, 'data-here')).join(''))).toEqual(['111', '101']);
    expect([at({}), at({}, ['felt-shoes'])].map((s) => there('tuner-yard', s, 'felt'))).toEqual([true, false]);
  });

  it('you are drawn as who you pass for; the porter asks with a hand, a glance, a remark, then steps aside', () => {
    expect([attr('tuner-yard', at({}), 'you', 'data-as'), attr('hotel-hall', at({ 'tuner-cover': 1 }), 'you', 'data-as')]).toEqual(['clerk', 'tuner']);
    const asks = [0, 1, 2].map((n) => draw('hotel-hall', at({ 'porter-step': n })).querySelector('.advc-porter')!);
    expect(asks.map((e) => e.getAttribute('data-asks'))).toEqual(['hand', 'glance', 'remark']);
    expect(new Set(asks.map((e) => e.innerHTML)).size).toBe(3);
    expect(attr('hotel-hall', at({ 'porter-passed': 1 }), 'porter', 'data-asks')).toBe('aside');
    expect([at({}), at({ 'porter-passed': 1 }), at({ 'porter-passed': 1 }, ['night-ticket'])].map((s) => there('hotel-hall', s, 'drop'))).toEqual([false, true, false]);
  });
});
