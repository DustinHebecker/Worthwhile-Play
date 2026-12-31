// @vitest-environment jsdom
import { createTestContext } from '@wp/testing';
import type { GameModule } from '@wp/game-core';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import game from '../src/index';
import type { WhoState } from '../src/rules';

beforeAll(async () => {
  await game.preload!('en');
  await game.preload!('ja');
});
beforeEach(() => document.body.replaceChildren());
afterEach(() => vi.restoreAllMocks());

const PEOPLE = ['Anna', 'Ben', 'Cleo', 'Dan'];
function open(o: { names?: unknown; seed?: number; locale?: 'en' | 'ja'; prefs?: Record<string, unknown>; state?: WhoState } = {}) {
  let known: unknown = o.names ?? PEOPLE;
  const ctx = createTestContext(game as GameModule<unknown>, o.locale ?? 'en', undefined, { people: { get: () => known, set: (n) => (known = [...n]) } });
  for (const [k, v] of Object.entries(o.prefs ?? {})) ctx.context.preferences!.set(k, v);
  const instance = game.create(ctx.context);
  if (o.state) instance.restore(o.state);
  else instance.newGame({ seed: o.seed ?? 5 });
  const root = ctx.context.root;
  const q = <T extends HTMLElement = HTMLButtonElement>(id: string) => root.querySelector<T>(`[data-testid="${id}"]`)!;
  const state = () => JSON.parse(JSON.stringify(instance.serialize())) as WhoState;
  /** Whose figures are in the page (text or attributes)? */
  const inPage = () => state().figures.flatMap((f, i) => (document.documentElement.outerHTML.includes(f.name) || document.title.includes(f.name) ? [i] : []));
  const press = (type: string) => q('peek').dispatchEvent(new MouseEvent(type, { bubbles: true, button: 0 }));
  return { ctx, instance, root, q, state, inPage, press, people: () => known };
}
type Table = ReturnType<typeof open>;
/** One person's look, with checks at each step: only `may` is ever in the page, and only while it is held. */
function takeLook(g: Table, may: number[]) {
  expect(g.q('handover')).not.toBeNull();
  expect(g.q('peek')).toBeNull();
  expect(g.inPage()).toEqual([]);
  g.q('i-am').click();
  expect(g.inPage()).toEqual([]);
  g.press('pointerdown');
  expect(g.inPage()).toEqual(may);
  g.press('pointerup');
  expect(g.inPage()).toEqual([]);
  g.q('looked').click();
  expect(g.inPage()).toEqual([]);
}

describe('the setup', () => {
  it('knows the names and choices of the last time, and starts with one press', () => {
    const g = open({ prefs: { choices: { way: 'guess', kinds: ['animals'], easy: true } } });
    expect(g.q<HTMLInputElement>('player-2').value).toBe('Ben');
    expect(g.q<HTMLInputElement>('way-guess').checked).toBe(true);
    expect(g.q<HTMLInputElement>('kind-animals').checked).toBe(true);
    expect(g.q<HTMLInputElement>('kind-history').checked).toBe(false);
    expect(g.q<HTMLInputElement>('easy').checked).toBe(true);
    expect(g.q('start').hasAttribute('data-autofocus')).toBe(true);
    g.q('start').click();
    expect(g.state()).toMatchObject({ phase: 'deal', way: 'guess', kinds: ['animals'], easy: true, names: PEOPLE });
  });
  it('keeps names and choices for the next game', () => {
    const g = open({ names: undefined });
    g.q<HTMLInputElement>('player-1').value = 'Zoe';
    g.q('player-1').dispatchEvent(new Event('input'));
    expect(g.people()).toEqual(['Zoe', 'Ben', 'Cleo', 'Dan']);
    g.q('way-guess').click();
    g.q('kind-things').click();
    g.q('easy').click();
    expect(g.ctx.preferences.get('choices')).toEqual({ way: 'guess', kinds: ['history', 'tales', 'things'], easy: true });
    expect(g.state().names[0]).toBe('Zoe');
    expect(g.ctx.saveRequests()).toBeGreaterThan(3);
  });
  it('does not let go of the last kind, and says so', () => {
    const g = open({ prefs: { choices: { kinds: ['jobs'] } } });
    g.q('kind-jobs').click();
    expect(g.q<HTMLInputElement>('kind-jobs').checked).toBe(true);
    expect(g.root.textContent).toContain('One kind has to stay.');
  });
});

describe('secrets', () => {
  it('each person sees only the own figure, and only while holding', () => {
    for (let seed = 0; seed < 10; seed++) {
      const g = open({ seed });
      g.q('start').click();
      PEOPLE.forEach((name, i) => {
        expect(g.q('handover').textContent).toContain(`Give the device to ${name}`);
        takeLook(g, [i]);
      });
      expect(g.state().phase).toBe('play');
      g.instance.dispose();
      document.body.replaceChildren();
    }
  });
  it('in the other way everybody else is asked to look, one figure at a time', () => {
    const g = open({ prefs: { choices: { way: 'guess' } } });
    g.q('start').click();
    PEOPLE.forEach((name, i) => {
      expect(g.q('handover').textContent).toContain(`Everybody looks, except ${name}`);
      expect(g.q('i-am').textContent).toBe(`${name} is looking away`);
      takeLook(g, [i]);
    });
  });
  it('shows a hint only when asked for, and only with the figure', () => {
    const g = open();
    g.q('start').click();
    g.q('i-am').click();
    const { hint } = g.state().figures[0]!;
    g.press('pointerdown');
    expect(g.root.textContent).not.toContain(hint);
    g.press('pointerup');
    g.q('hint').click();
    expect(g.q('hint').getAttribute('aria-pressed')).toBe('true');
    expect(g.root.textContent).not.toContain(hint);
    g.press('pointerdown');
    expect(g.root.textContent).toContain(hint);
  });
  it('covers all when the page goes to the background', () => {
    const g = open();
    g.q('start').click();
    g.q('i-am').click();
    g.press('pointerdown');
    g.instance.pause();
    expect(g.inPage()).toEqual([]);
    expect(g.q('handover')).not.toBeNull();
  });
  it('starts at the handover after a restore, whatever was open', () => {
    const g = open();
    g.q('start').click();
    takeLook(g, [0]);
    g.q('i-am').click();
    g.press('pointerdown');
    const state = g.state();
    g.instance.dispose();
    const again = open({ state });
    expect(again.q('handover').textContent).toContain('Give the device to Ben');
    expect(again.inPage()).toEqual([]);
    expect(again.state()).toEqual(state);
  });
  it('writes nothing to the console', () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) => vi.spyOn(console, m));
    const g = open();
    g.q('start').click();
    PEOPLE.forEach((_, i) => takeLook(g, [i]));
    for (const s of spies) expect(s).not.toHaveBeenCalled();
  });
});

describe('swapping', () => {
  it('gives another figure that has to be looked at, and remembers both as dealt', () => {
    const g = open();
    g.q('start').click();
    g.q('i-am').click();
    g.press('pointerdown');
    g.press('pointerup');
    const [first] = g.state().figures;
    g.q('swap').click();
    const [second] = g.state().figures;
    expect(second!.id).not.toBe(first!.id);
    expect(g.inPage()).toEqual([]);
    g.q('looked').click();
    expect(g.state().seat).toBe(0);
    expect(g.root.textContent).toContain('Look once first.');
    g.press('pointerdown');
    expect(g.inPage()).toEqual([0]);
    g.press('pointerup');
    g.q('looked').click();
    expect(g.state().seat).toBe(1);
    expect(g.ctx.preferences.get('used')).toEqual(expect.arrayContaining([first!.id, second!.id]));
  });
  it('deals nothing from the last round in the next one', () => {
    const g = open();
    g.q('start').click();
    const before = g.state().figures.map((f) => f.id);
    g.instance.newGame({ seed: 5 });
    g.q('start').click();
    for (const f of g.state().figures) expect(before).not.toContain(f.id);
  });
});

/** A table where all have looked. */
function table(way: 'secret' | 'guess') {
  const g = open({ prefs: { choices: { way } } });
  g.q('start').click();
  PEOPLE.forEach((_, i) => takeLook(g, [i]));
  return g;
}
describe('the table', () => {
  it('has no secret in the page, and ticks are only ticks', () => {
    const g = table('secret');
    expect(g.q('table').textContent).toContain('Ask away!');
    expect(g.inPage()).toEqual([]);
    g.q('found-2').click();
    expect(g.q('found-2').getAttribute('aria-pressed')).toBe('true');
    expect(g.q('found-2').textContent).toContain('guessed');
    expect(g.state().found).toEqual([false, true, false, false]);
    expect(g.inPage()).toEqual([]);
  });
  it('reminds one person of the own figure', () => {
    const g = table('secret');
    g.q('again').click();
    expect(g.inPage()).toEqual([]);
    g.q('again-3').click();
    takeLook(g, [2]);
    expect(g.q('table')).not.toBeNull();
    expect(g.state().phase).toBe('play');
  });
  it('reminds a person of all but the own one in the other way', () => {
    const g = table('guess');
    g.q('again').click();
    g.q('again-3').click();
    expect(g.q('handover').textContent).toContain('Give the device to Cleo');
    takeLook(g, [0, 1, 3]);
  });
  it('leads back from every place, and covers a reminder in the background', () => {
    const g = table('secret');
    g.q('again').click();
    g.q('back').click();
    expect(g.q('table')).not.toBeNull();
    g.q('again').click();
    g.q('again-1').click();
    g.q('i-am').click();
    g.press('pointerdown');
    g.instance.pause();
    expect(g.inPage()).toEqual([]);
    expect(g.q('table')).not.toBeNull();
  });
  it('asks before it uncovers, unless all are guessed, and finishes once', () => {
    const g = table('secret');
    g.q('reveal').click();
    expect(g.inPage()).toEqual([]);
    expect(g.state().phase).toBe('play');
    g.q('back').click();
    g.q('reveal').click();
    g.q('reveal-yes').click();
    expect(g.inPage()).toEqual([0, 1, 2, 3]);
    expect(g.ctx.results).toEqual([{ outcome: 'completed' }]);
    const state = g.state();
    g.instance.dispose();
    const later = open({ state });
    expect(later.q('revealed')).not.toBeNull();
    expect(later.ctx.results).toEqual([]);
    later.instance.dispose();
    const all = table('secret');
    for (let i = 1; i <= 4; i++) all.q(`found-${i}`).click();
    all.q('reveal').click();
    expect(all.state().phase).toBe('reveal');
  });
});

describe('another language', () => {
  it('shows the figure in that language, or as it was dealt when the language does not have it', () => {
    const g = table('secret');
    g.q('reveal').click();
    g.q('reveal-yes').click();
    const state = g.state();
    const figures = [{ id: 'cleopatra', name: 'Cleopatra', hint: 'x' }, { id: 'goldilocks', name: 'Goldilocks', hint: 'y' }, ...state.figures.slice(2)];
    const ja = open({ locale: 'ja', state: { ...state, figures } });
    expect(ja.root.textContent).toContain('クレオパトラ');
    expect(ja.root.textContent).toContain('Goldilocks');
    expect(ja.state().figures[0]!.name).toBe('Cleopatra');
  });
});

describe('the phone on the forehead', () => {
  const begin = (o: Parameters<typeof open>[0] = {}) => {
    const g = open({ prefs: { choices: { way: 'front', kinds: ['history'] } }, ...o });
    if (!o.state) g.q('start').click();
    return g;
  };
  it('shows a figure only between two presses, and never to its person afterwards', () => {
    const g = begin();
    expect(g.root.textContent).toContain('Next: Anna');
    expect(g.inPage()).toEqual([]);
    g.q('show').click();
    expect(g.inPage()).toEqual([0]);
    expect(g.q('sign').textContent).toContain(g.state().figures[0]!.hint);
    g.q('sign').click();
    expect(g.inPage()).toEqual([]);
    expect(g.root.textContent).toContain('Anna: guessed?');
    g.q('show').click();
    expect(g.inPage()).toEqual([0]);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(g.inPage()).toEqual([]);
    g.q('onward').click();
    expect(g.root.textContent).toContain('Next: Ben');
    expect(g.state()).toMatchObject({ seat: 1, found: [false, false, false, false] });
  });
  it('goes round until everybody is guessed, then uncovers all', () => {
    const g = begin({ names: ['Anna', 'Ben'] });
    for (const last of [false, true]) {
      g.q('show').click();
      g.q('sign').click();
      expect(g.q('onward') === null).toBe(last);
      g.q('guessed').click();
    }
    expect(g.state().phase).toBe('reveal');
    expect(g.inPage()).toEqual([0, 1]);
    expect(g.ctx.results).toHaveLength(1);
  });
  it('covers in the background and after a reload; another figure is not shown to its person', () => {
    const g = begin();
    g.q('show').click();
    g.instance.pause();
    expect(g.inPage()).toEqual([]);
    const before = g.state().figures[0]!.id;
    g.q('swap').click();
    expect(g.state().figures[0]!.id).not.toBe(before);
    expect(g.inPage()).toEqual([]);
    const again = begin({ state: g.state() });
    expect(again.inPage()).toEqual([]);
    expect(again.q('show')).not.toBeNull();
  });
  it('keeps the screen on while it is shown, and lets it go', async () => {
    const release = vi.fn(async () => undefined);
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: vi.fn(async () => ({ release })) } });
    const g = begin();
    g.q('show').click();
    await Promise.resolve();
    expect(release).not.toHaveBeenCalled();
    g.q('sign').click();
    expect(release).toHaveBeenCalledOnce();
    // Covered before the browser answered.
    g.q('show').click();
    g.q('sign').click();
    await Promise.resolve();
    await Promise.resolve();
    expect(release).toHaveBeenCalledTimes(2);
    Reflect.deleteProperty(navigator, 'wakeLock');
  });
});
