// @vitest-environment jsdom
import type { GameInstance, GameModule } from '@wp/game-core';
import { SUPPORTED_LOCALES, type SupportedLocale } from '@wp/localization';
import { createTestContext } from '@wp/testing';
import fc from 'fast-check';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { contentFor } from '../src/content';
import game from '../src/index';
import { MARK_MAX, MARK_MIN, move, ready, setup, start, totalTurns, uncover, type SameWaveState } from '../src/rules';

let open: { instance: GameInstance<SameWaveState>; root: HTMLElement }[] = [];
beforeAll(async () => {
  for (const locale of SUPPORTED_LOCALES) await game.preload!(locale);
});
afterEach(() => {
  for (const { instance, root } of open) {
    instance.dispose();
    root.remove();
  }
  open = [];
  vi.restoreAllMocks();
});

function mount(o: { locale?: SupportedLocale; names?: unknown; preferences?: Record<string, unknown> } = {}) {
  const people = { get: vi.fn(() => ('names' in o ? o.names : ['Anna', 'Ben'])), set: vi.fn() };
  const ctx = createTestContext(game as GameModule<unknown>, o.locale ?? 'en', undefined, { people });
  for (const [k, v] of Object.entries(o.preferences ?? {})) ctx.preferences.set(k, v);
  const instance = game.create(ctx.context);
  const { root } = ctx.context;
  open.push({ instance, root });
  const $ = <T extends HTMLElement = HTMLElement>(id: string) => root.querySelector<T>(`[data-testid="${id}"]`)!;
  const click = (id: string) => $(id).click();
  const hold = (type: string) => $('peek').dispatchEvent(new MouseEvent(type, { bubbles: true, button: 0 }));
  const slide = (to: number) => {
    const range = $<HTMLInputElement>('flag-range');
    range.value = String(to);
    range.dispatchEvent(new Event('input'));
  };
  /** One whole turn, the flag `off` from the mark. */
  const turn = (off = 0) => {
    click('i-am');
    click('peek');
    click('ready');
    const mark = instance.serialize().mark as number;
    slide(mark + (mark > 50 ? -off : off));
    click('uncover');
    click('uncover-yes');
  };
  return { ctx, people, instance, root, $, click, hold, slide, turn };
}
const guide = (names = ['Anna', 'Ben', 'Cleo']): SameWaveState => start({ ...setup(11), names });

describe('set-up', () => {
  it('needs two presses when the names are known: start, and the first person', () => {
    const { instance, $, click, people, ctx } = mount();
    instance.newGame({ seed: 1 });
    expect($('start').hasAttribute('data-autofocus')).toBe(true);
    click('start');
    expect($('handover').textContent).toContain('Give the device to Anna');
    expect(people.set).toHaveBeenLastCalledWith(['Anna', 'Ben']);
    click('i-am');
    expect($('peek')).not.toBeNull();
    expect(document.activeElement).toBe($('peek'));
    expect(ctx.missingKeys).toEqual([]);
  });
  it('takes names, how often and which scales, and remembers the choices for the next time', () => {
    const { instance, root, $, click, people, ctx } = mount({ names: undefined });
    instance.newGame({ seed: 1 });
    // Seats without a name are not somebody called "Player 1".
    expect($<HTMLInputElement>('player-1').value).toBe('');
    $<HTMLInputElement>('player-2').value = 'Ben';
    $('player-2').dispatchEvent(new Event('input'));
    root.querySelector<HTMLInputElement>('[data-testid="times"] input[value="2"]')!.click();
    root.querySelector<HTMLInputElement>('[data-testid="kinds"] input[value="easy"]')!.click();
    click('start');
    expect(instance.serialize()).toMatchObject({ names: ['Player 1', 'Ben'], times: 2, kinds: 'easy', phase: 'guide' });
    expect(people.set).toHaveBeenLastCalledWith(['', 'Ben']);
    instance.newGame({ seed: 2, begin: true });
    expect(instance.serialize()).toMatchObject({ phase: 'setup', times: 2, kinds: 'easy' });
    expect(ctx.preferences.get('recent')).toHaveLength(1);
    expect(instance.serialize().recent).toEqual(ctx.preferences.get('recent'));
  });
  it('starts with junk in the preferences and the names', () => {
    const { instance, $ } = mount({ names: [3, null], preferences: { last: 'x', recent: { a: 1 } } });
    instance.newGame({ seed: 1 });
    expect(instance.serialize()).toMatchObject({ names: ['Player 1', 'Player 2'], times: 1, kinds: 'all', recent: [] });
    expect($('start')).not.toBeNull();
  });
});

describe('the secret', () => {
  /** Everything of the page somebody could see, hear or inspect. */
  const page = () => document.documentElement.outerHTML + document.title + location.href + [...document.querySelectorAll('input')].map((i) => i.value).join();
  /** What the page shows for a state on every way to the uncovering, without holding. */
  function walk(s: SameWaveState): string[] {
    const seen: string[] = [];
    const v = mount();
    const note = () => seen.push(page());
    v.instance.restore(s);
    note();
    v.click('i-am');
    note();
    v.hold('pointerdown');
    const held = page();
    expect(held).toContain('data-testid="bird"');
    v.hold('pointerup');
    note();
    v.click('ready');
    note();
    v.slide(20);
    note();
    v.click('uncover');
    note();
    v.instance.pause();
    v.instance.resume();
    note();
    v.instance.dispose();
    v.root.remove();
    open.pop();
    return seen;
  }
  it('leaves no trace on the page before the uncovering: it is the same page wherever the mark is', () => {
    const log = vi.spyOn(console, 'log');
    fc.assert(
      fc.property(fc.integer({ min: MARK_MIN, max: MARK_MAX }), fc.integer({ min: MARK_MIN, max: MARK_MAX }), (a, b) => {
        const s = guide();
        const one = walk({ ...s, mark: a });
        expect(one).toEqual(walk({ ...s, mark: b }));
        for (const html of one) expect(html).not.toContain('data-testid="bird"');
      }),
      { numRuns: 25 }
    );
    expect(log).not.toHaveBeenCalled();
  });
  it('shows neither the scale nor the mark to the wrong hands: not at the handover, not before holding', () => {
    const { instance, root, click, hold, $ } = mount();
    const s = guide();
    instance.restore(s);
    const [a, b] = contentFor('en')[s.scale!];
    const there = () => root.innerHTML.includes(a) || root.innerHTML.includes(b);
    expect(there()).toBe(false);
    click('i-am');
    expect(there()).toBe(false);
    hold('pointerdown');
    expect(there()).toBe(true);
    expect($('bird').style.getPropertyValue('--at')).toBe(String(s.mark! / 100));
    hold('pointercancel');
    expect(there()).toBe(false);
  });
  it('is covered and back at the handover after a pause, also while it is held', () => {
    const { instance, click, hold, $ } = mount();
    instance.restore(guide());
    click('i-am');
    hold('pointerdown');
    instance.pause();
    expect($('handover')).not.toBeNull();
    expect($('bird')).toBeNull();
    instance.resume();
    expect($('handover')).not.toBeNull();
  });
  it('a restored game starts at the handover', () => {
    const first = mount();
    first.instance.restore(guide());
    first.click('i-am');
    first.hold('pointerdown');
    const saved = JSON.parse(JSON.stringify(first.instance.serialize())) as SameWaveState;
    const second = mount();
    second.instance.restore(saved);
    expect(second.$('handover').textContent).toContain('Give the device to Anna');
    expect(second.$('peek')).toBeNull();
    expect(second.$('bird')).toBeNull();
  });
});

describe('one turn', () => {
  it('goes on only after a look', () => {
    const { instance, root, click } = mount();
    instance.restore(guide());
    click('i-am');
    click('ready');
    expect(instance.serialize().phase).toBe('guide');
    expect(root.textContent).toContain('Look once first.');
    click('peek');
    click('ready');
    expect(instance.serialize().phase).toBe('guess');
  });
  it('gives another scale once, covered and to the same person', () => {
    const { instance, click, $ } = mount();
    instance.restore(guide());
    const before = instance.serialize().scale;
    click('i-am');
    expect($<HTMLButtonElement>('swap').disabled).toBe(true);
    click('peek');
    click('swap');
    expect(instance.serialize().scale).not.toBe(before);
    expect($('handover')).toBeNull();
    expect($('bird')).toBeNull();
    expect($('swap')).toBeNull();
    click('ready');
    expect(instance.serialize().phase).toBe('guide');
  });
  it('lets anybody move the flag, and says the place in words', () => {
    const { instance, $, slide, ctx } = mount();
    const s = { ...ready(guide()), scale: 'cold-hot' as const, recent: ['cold-hot' as const] };
    instance.restore(s);
    const range = $<HTMLInputElement>('flag-range');
    expect(range.type).toBe('range');
    expect(range.getAttribute('aria-label')).toBe('Flag between “cold” and “hot”');
    expect(range.getAttribute('aria-valuetext')).toBe('in the middle, 50 of 100');
    const saves = ctx.saveRequests();
    slide(82);
    expect(instance.serialize().place).toBe(82);
    expect(range.getAttribute('aria-valuetext')).toBe('near “hot”, 82 of 100');
    expect($('flag-place').textContent).toBe('near “hot”');
    expect($('flag').style.getPropertyValue('--at')).toBe('0.82');
    expect(ctx.saveRequests()).toBe(saves + 1);
    for (const [to, words] of [[0, 'right at “cold”'], [30, 'between the middle and “cold”'], [58, 'between the middle and “hot”'], [100, 'right at “hot”']] as const) {
      slide(to);
      expect($('flag-place').textContent).toBe(words);
    }
  });
  it('asks once before uncovering, and takes the question back when somebody talks on or moves the flag', () => {
    const { instance, $, click, slide } = mount();
    instance.restore(ready(guide()));
    click('uncover');
    expect($('uncover')).toBeNull();
    click('uncover-no');
    expect(document.activeElement).toBe($('uncover'));
    click('uncover');
    slide(12);
    expect($('uncover-yes')).toBeNull();
    click('uncover');
    click('uncover-yes');
    expect(instance.serialize().phase).toBe('shown');
  });
  it('shows bird and flag, the distance in words and who is next', () => {
    const { instance, $, click, root } = mount();
    const g = { ...ready(guide()), mark: 80, scale: 'cold-hot' as const, recent: ['cold-hot' as const] };
    for (const [place, words] of [[78, 'Very close!'], [66, 'In the neighbourhood.'], [20, 'Somewhere else.']] as const) {
      instance.restore(uncover(move(g, place)));
      expect($('heading').textContent).toBe(words);
    }
    expect($('shown.bird').textContent).toBe('Bird: near “hot”');
    expect($('shown.flag').textContent).toBe('Flag: near “cold”');
    expect($('bird')).not.toBeNull();
    expect($('flag-range')).toBeNull();
    expect($('next').textContent).toBe('Next: Ben');
    click('next');
    expect($('handover').textContent).toContain('Give the device to Ben');
    expect(root.textContent).not.toContain('cold');
  });
});

describe('the end', () => {
  const finish = (o: Parameters<typeof mount>[0] = {}) => {
    const v = mount(o);
    v.instance.newGame({ seed: 5 });
    v.click('start');
    v.turn(0);
    v.click('next');
    v.turn(40);
    v.click('next');
    return v;
  };
  it('tells once that the round is over, with one sentence and how often it was close', () => {
    const { ctx, root, $ } = finish();
    expect(ctx.results).toEqual([{ outcome: 'completed', stats: { turns: 2, close: 1 } }]);
    expect($('end').textContent).toContain('Close: 1 of 2');
    // The host offers another round here; nobody is ranked.
    expect($('again')).toBeNull();
    expect(root.textContent).not.toMatch(/Anna|Ben/);
  });
  it('another round is one press of the host, with the same people and other scales', () => {
    const { instance, $, ctx } = finish();
    const before = instance.serialize().recent;
    instance.newGame({ seed: 6, begin: true });
    expect($('handover').textContent).toContain('Anna');
    const s = instance.serialize();
    expect(before).not.toContain(s.scale);
    expect(s.results).toEqual([]);
    expect(ctx.preferences.get('recent')).toEqual(s.recent);
  });
  it('opens the set-up when somebody asked for other settings', async () => {
    const { instance, $ } = finish();
    // The host lays its start screen over the game, then starts a new one …
    instance.pause();
    instance.resume();
    instance.newGame({ seed: 6, begin: true });
    expect($('start')).not.toBeNull();
    // … or goes back to the finished round.
    const other = finish();
    other.instance.pause();
    other.instance.resume();
    await Promise.resolve();
    other.instance.newGame({ seed: 6, begin: true });
    expect(other.$('handover')).not.toBeNull();
  });
  it('an end from a save offers another round itself, and is not told again', () => {
    const done = finish().instance.serialize();
    const { instance, click, ctx, $ } = mount();
    instance.restore(done);
    expect(ctx.results).toEqual([]);
    click('again');
    expect(instance.serialize()).toMatchObject({ phase: 'guide', names: ['Anna', 'Ben'], turn: 0 });
    expect($('handover')).not.toBeNull();
    expect(totalTurns(instance.serialize())).toBe(2);
  });
});

describe('languages', () => {
  it('a turn keeps its scale when the language changes', () => {
    const s = { ...ready(guide()), scale: 'cold-hot' as const, recent: ['cold-hot' as const] };
    for (const [locale, a, b] of [['de', 'kalt', 'heiß'], ['ar', 'بارد', 'ساخن'], ['ja', '冷たい', '熱い']] as const) {
      const { instance, $ } = mount({ locale });
      instance.restore(s);
      expect([$('end-a').textContent, $('end-b').textContent]).toEqual([a, b]);
    }
  });
  it('every screen has its texts in every language', () => {
    for (const locale of SUPPORTED_LOCALES) {
      const { instance, click, turn, ctx, root } = mount({ locale });
      instance.newGame({ seed: 3 });
      click('start');
      turn(0);
      click('next');
      turn(30);
      click('next');
      expect(ctx.missingKeys, locale).toEqual([]);
      expect(root.textContent, locale).not.toMatch(/\{\w+\}/);
    }
  });
});
