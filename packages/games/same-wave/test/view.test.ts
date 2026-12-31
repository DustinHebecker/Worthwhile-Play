// @vitest-environment jsdom
import { createTestContext } from '@wp/testing';
import type { GameModule } from '@wp/game-core';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import game from '../src/index';
import { MIDDLE, PLACES, type BetweenState } from '../src/rules';

beforeAll(async () => {
  await game.preload!('en');
  await game.preload!('ar');
});
beforeEach(() => document.body.replaceChildren());
afterEach(() => vi.restoreAllMocks());

const PEOPLE = ['Anna', 'Ben', 'Cleo'];
function open(o: { seed?: number; locale?: 'en' | 'ar'; prefs?: Record<string, unknown>; state?: BetweenState } = {}) {
  document.body.replaceChildren();
  let known: unknown = PEOPLE;
  const ctx = createTestContext(game as GameModule<unknown>, o.locale ?? 'en', undefined, { people: { get: () => known, set: (n) => (known = [...n]) } });
  for (const [k, v] of Object.entries(o.prefs ?? {})) ctx.context.preferences!.set(k, v);
  const instance = game.create(ctx.context);
  if (o.state) instance.restore(o.state);
  else instance.newGame({ seed: o.seed ?? 5 });
  const root = ctx.context.root;
  const q = <T extends HTMLElement = HTMLButtonElement>(id: string) => root.querySelector<T>(`[data-testid="${id}"]`)!;
  const state = () => JSON.parse(JSON.stringify(instance.serialize())) as BetweenState;
  const turn = () => state().turns.at(-1)!;
  const press = (type: string) => q('peek').dispatchEvent(new MouseEvent(type, { bubbles: true, button: 0 }));
  /** The slat of the mark, or null while nothing in the page tells it. */
  const markInPage = () => {
    const slats = [...root.querySelectorAll('.between__slat')];
    const at = slats.findIndex((s) => s.classList.contains('is-mark'));
    // No height, tag or text may tell it either.
    if (at < 0) {
      expect(new Set(slats.map((s) => s.getAttribute('style'))).size).toBeLessThanOrEqual(1);
      expect(root.querySelector('.between__tag.is-mark')).toBeNull();
      expect(root.innerHTML).not.toContain('Mark:');
      return null;
    }
    return at;
  };
  return { ctx, instance, root, q, state, turn, press, markInPage };
}
type Table = ReturnType<typeof open>;
function takeLook(g: Table, name: string) {
  expect(g.q('handover').textContent).toContain(`Give the device to ${name}`);
  expect(g.q('peek')).toBeNull();
  expect(g.markInPage()).toBeNull();
  g.q('i-am').click();
  expect(g.markInPage()).toBeNull();
  g.press('pointerdown');
  expect(g.markInPage()).toBe(g.turn().mark);
  expect(g.root.textContent).toContain(g.turn().ends.low);
  g.press('pointerup');
  expect(g.markInPage()).toBeNull();
  g.q('looked').click();
  expect(g.markInPage()).toBeNull();
}

describe('the setup', () => {
  it('knows the choices of the last time and starts with one press', () => {
    const g = open({ prefs: { choices: { easy: true } } });
    expect(g.q<HTMLInputElement>('easy').checked).toBe(true);
    expect(g.q('start').hasAttribute('data-autofocus')).toBe(true);
    g.q('twice').click();
    expect(g.ctx.preferences.get('choices')).toEqual({ easy: true, twice: true });
    g.q('start').click();
    expect(g.q('step').textContent).toBe('Turn 1 of 6');
    expect(g.ctx.preferences.get('used')).toEqual([g.turn().ends.id]);
  });
});

describe('a game', () => {
  it('goes round the table; the mark is only in the page for the person who may see it, then for all', () => {
    for (let seed = 0; seed < 6; seed++) {
      const g = open({ seed });
      g.q('start').click();
      PEOPLE.forEach((name, i) => {
        takeLook(g, name);
        expect(g.q('table').textContent).toContain(`${name} names one thing`);
        g.q('to-high').click();
        g.q('to-high').click();
        g.q('to-low').click();
        expect(g.turn().guess).toBe(MIDDLE + 1);
        expect(g.markInPage()).toBeNull();
        g.q('uncover').click();
        expect(g.markInPage()).toBe(g.turn().mark);
        expect(g.q('next').textContent).toBe(i < 2 ? `On to ${PEOPLE[i + 1]}` : 'Look back');
        g.q('next').click();
      });
      expect(g.state().phase).toBe('end');
      expect(g.q('end').querySelectorAll('li')).toHaveLength(3);
      expect(g.ctx.results).toEqual([{ outcome: 'completed' }]);
      const later = open({ state: g.state() });
      expect(later.q('end')).not.toBeNull();
      expect(later.ctx.results).toEqual([]);
    }
  });
  it('writes nothing to the console', () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) => vi.spyOn(console, m));
    const g = open();
    g.q('start').click();
    takeLook(g, 'Anna');
    for (const s of spies) expect(s).not.toHaveBeenCalled();
  });
  it('says in words how close it was', () => {
    const g = open();
    g.q('start').click();
    takeLook(g, 'Anna');
    const base = g.state();
    const shown = (mark: number, guess: number) => {
      const s = open({ state: { ...base, phase: 'shown', turns: [{ ...base.turns[0]!, mark, guess }] } });
      return [s.q('shown').querySelector('h2')!.textContent, s.root.querySelectorAll('.between__tag').length];
    };
    expect(shown(4, 4)).toEqual(['Exactly there!', 1]);
    expect(shown(4, 6)).toEqual(['Very close!', 2]);
    expect(shown(4, 9)).toEqual(['Not far off', 2]);
    expect(shown(4, 10)).toEqual(['A good way apart', 2]);
  });
});

describe('looking', () => {
  it('can be repeated by the one who names, through the handover', () => {
    const g = open();
    g.q('start').click();
    takeLook(g, 'Anna');
    g.q('to-low').click();
    g.q('again').click();
    expect(g.markInPage()).toBeNull();
    takeLook(g, 'Anna');
    expect(g.turn().guess).toBe(MIDDLE - 1);
    expect(g.state().phase).toBe('place');
    g.q('again').click();
    g.q('back').click();
    expect(g.q('table')).not.toBeNull();
  });
  it('is covered in the background, and starts at the handover after a restore', () => {
    const g = open();
    g.q('start').click();
    g.q('i-am').click();
    g.press('pointerdown');
    g.instance.pause();
    expect(g.markInPage()).toBeNull();
    expect(g.q('handover')).not.toBeNull();
    g.q('i-am').click();
    g.press('pointerdown');
    const state = g.state();
    const again = open({ state });
    expect(again.q('handover')).not.toBeNull();
    expect(again.markInPage()).toBeNull();
    expect(again.state()).toEqual(state);
    takeLook(again, 'Anna');
    again.q('again').click();
    again.q('i-am').click();
    again.press('pointerdown');
    again.instance.pause();
    expect(again.markInPage()).toBeNull();
  });
  it('offers other opposites, which have to be looked at', () => {
    const g = open();
    g.q('start').click();
    g.q('i-am').click();
    g.press('pointerdown');
    g.press('pointerup');
    const first = g.turn().ends.id;
    g.q('swap').click();
    expect(g.turn().ends.id).not.toBe(first);
    expect(g.markInPage()).toBeNull();
    g.q('looked').click();
    expect(g.root.textContent).toContain('Look once first.');
    expect(g.state().phase).toBe('look');
    expect(g.ctx.preferences.get('used')).toEqual([first, g.turn().ends.id]);
  });
});

describe('the slider', () => {
  const atPlace = (locale: 'en' | 'ar' = 'en') => {
    const g = open({ locale });
    g.q('start').click();
    g.q('i-am').click();
    g.q('peek').click();
    g.q('looked').click();
    return g;
  };
  it('moves the place, says where it is, and stops at the ends', () => {
    const g = atPlace();
    const slider = g.q<HTMLInputElement>('slider');
    const { low, high } = g.turn().ends;
    expect(slider.getAttribute('aria-label')).toBe(`Your place between “${low}” and “${high}”`);
    slider.value = '0';
    slider.dispatchEvent(new Event('input'));
    expect(g.turn().guess).toBe(0);
    expect(slider.getAttribute('aria-valuetext')).toBe(`1 of ${PLACES}, counted from “${low}”`);
    const saves = g.ctx.saveRequests();
    g.q('to-low').click();
    expect(g.turn().guess).toBe(0);
    expect(g.ctx.saveRequests()).toBe(saves);
    expect([...g.root.querySelectorAll('.between__slat')].findIndex((s) => s.classList.contains('is-guess'))).toBe(0);
    g.q('to-high').click();
    expect(slider.value).toBe('1');
  });
  it('has arrows that point the right way in both directions of writing', () => {
    expect(atPlace().q('to-high').textContent).toBe('→');
    expect(atPlace('ar').q('to-high').textContent).toBe('←');
  });
});
