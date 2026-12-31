// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameMetadata } from '@wp/game-core';
import { createTranslator, type SupportedLocale } from '@wp/localization';
import { createMemoryStore } from '@wp/persistence';
import type { AppContext, UiTranslator } from '../src/app';
import { loadLocale, UI_MESSAGES } from '../src/i18n';
import { renderHome } from '../src/pages/home';

// Build-time constants normally injected by vite.config.ts.
vi.hoisted(() => {
  Object.assign(globalThis, { __WP_VERSION__: 'test', __WP_LEGAL__: { name: '', address: [], email: '' } });
});
const registry = vi.hoisted(() => ({ games: [] as { metadata: unknown }[] }));
// The real registry needs the build-time catalogue; the home page only reads `GAMES`.
vi.mock('../src/registry', () => ({ GAMES: registry.games }));
// The invented games of these tests stand in no hand-made list: the section "All" shows them.
beforeEach(() => history.replaceState(null, '', '/?section=all'));

const metadata = (id: string, extra: Partial<GameMetadata> = {}): GameMetadata => ({
  id,
  stateVersion: 1,
  skills: ['planning'],
  typicalMinutes: [5, 15],
  inputMethods: ['pointer'],
  capabilities: { offline: true, audio: 'none', aiOptional: false, webgpu: 'none', network: 'none', pauseable: true },
  messages: {
    en: { title: `Title ${id}`, tagline: `Tagline ${id}`, rules: 'Rules' },
    de: { title: `Titel ${id}`, tagline: `Untertitel ${id}`, rules: 'Regeln' }
  },
  ...extra
});

function render(locale: SupportedLocale, savedIds: readonly string[] = []): HTMLElement {
  const t = createTranslator({ locale, sources: [UI_MESSAGES] }) as UiTranslator;
  const store = createMemoryStore();
  for (const gameId of savedIds) void store.write({ gameId } as never);
  const app = { locale, t, store: Promise.resolve(Object.assign(store, { persistent: true })) } as unknown as AppContext;
  const main = document.createElement('main');
  document.body.append(main);
  renderHome(main, app);
  return main;
}

afterEach(() => {
  document.body.innerHTML = '';
  registry.games.splice(0);
});

describe('catalogue: preview games (ADR 0003 amendment 2026-10-24)', () => {
  it.each(['en', 'de', 'fr', 'ar'] as const)('shows a "Work in progress" text badge on a preview game only (%s)', async (locale) => {
    await loadLocale(locale);
    registry.games.push({ metadata: metadata('finished-game') }, { metadata: metadata('early-game', { status: 'preview', locales: ['en', 'de'] }) });
    const main = render(locale);
    const badges = main.querySelectorAll('[data-testid="preview-badge"]');
    expect(badges).toHaveLength(1);
    expect(badges[0]!.closest('[data-testid="game-card-early-game"]')).not.toBeNull();
    expect(badges[0]!.textContent).toBe(UI_MESSAGES[locale]!['game.preview']);
    expect(badges[0]!.textContent!.trim()).not.toBe('');
  });

  it('shows the title and tagline of a game that does not ship the UI locale in English, marked lang="en" dir="ltr"', async () => {
    await loadLocale('ar');
    registry.games.push({ metadata: metadata('early-game', { status: 'preview', locales: ['en', 'de'] }) });
    const card = render('ar').querySelector('[data-testid="game-card-early-game"]')!;
    const title = card.querySelector('.game-card-title [lang]')!;
    expect([title.textContent, title.getAttribute('lang'), title.getAttribute('dir')]).toEqual(['Title early-game', 'en', 'ltr']);
    const tagline = card.querySelector('.game-card-tagline')!;
    expect([tagline.textContent, tagline.getAttribute('lang'), tagline.getAttribute('dir')]).toEqual(['Tagline early-game', 'en', 'ltr']);
  });

  it('leaves shipped locales unmarked', async () => {
    await loadLocale('de');
    registry.games.push({ metadata: metadata('early-game', { status: 'preview', locales: ['en', 'de'] }) });
    const card = render('de').querySelector('[data-testid="game-card-early-game"]')!;
    expect(card.querySelector('.game-card-title')!.textContent).toContain('Titel early-game');
    expect(card.querySelector('[lang]')).toBeNull();
  });
});

describe('catalogue: the adventure campaigns as one card (owner 2026-12-10)', () => {
  const games = () => {
    registry.games.push(
      { metadata: metadata('first-game') },
      { metadata: metadata('adventure-a', { skills: ['deduction', 'planning'], typicalMinutes: [15, 240], status: 'preview' }) },
      { metadata: metadata('adventure-b', { skills: ['deduction', 'spatial'], typicalMinutes: [15, 130] }) },
      { metadata: metadata('last-game') }
    );
  };
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

  it('shows one "Adventures" card at the place of the first campaign, linking to the chooser, and no card per campaign', async () => {
    await loadLocale('de');
    games();
    const main = render('de');
    const ids = [...main.querySelectorAll('.game-card')].map((a) => a.getAttribute('data-testid'));
    expect(ids).toEqual(['game-card-first-game', 'game-card-adventures', 'game-card-last-game']);
    const card = main.querySelector('[data-testid="game-card-adventures"]')!;
    expect(card.getAttribute('href')).toBe('/collections/adventures');
    expect(card.querySelector('.game-card-title')!.textContent).toContain(UI_MESSAGES.de!['collection.adventures.title']);
    expect(card.querySelector('.game-card-tagline')!.textContent).toBe(UI_MESSAGES.de!['collection.adventures.tagline']);
  });

  it('spans the campaigns: duration, joined skills, "work in progress" when one is a preview', async () => {
    await loadLocale('en');
    games();
    const card = render('en').querySelector('[data-testid="game-card-adventures"]')!;
    const badges = [...card.querySelectorAll('.badge')].map((b) => b.textContent);
    expect(badges).toContain('15–240 min');
    expect(badges).toContain('Work in progress');
    expect(card.closest('li')!.getAttribute('data-skills')).toBe('deduction planning spatial');
  });

  it('the skill filter keeps the card when any campaign exercises the skill', async () => {
    await loadLocale('en');
    games();
    const main = render('en');
    (main.querySelector('[data-testid="filter-spatial"]') as HTMLButtonElement).click();
    expect(main.querySelector('[data-testid="game-card-adventures"]')).not.toBeNull();
    expect(main.querySelector('[data-testid="game-card-first-game"]')).toBeNull();
  });

  it('marks the card as saved when either campaign has a saved game', async () => {
    await loadLocale('en');
    games();
    const none = render('en');
    await settle();
    expect((none.querySelector('[data-testid="saved-adventures"]') as HTMLElement).hidden).toBe(true);
    document.body.innerHTML = '';
    const one = render('en', ['adventure-b']);
    await settle();
    expect((one.querySelector('[data-testid="saved-adventures"]') as HTMLElement).hidden).toBe(false);
  });
});

describe('sections, search and favourites (owner 2026-12-31)', () => {
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
  const at = async (address: string, saved: readonly string[] = []) => {
    history.replaceState(null, '', address);
    document.body.innerHTML = '';
    const main = render('en', saved);
    await settle();
    const q = <T extends HTMLElement>(id: string) => main.querySelector<T>(`[data-testid="${id}"]`);
    return { main, q, ids: () => [...main.querySelectorAll('.game-card')].map((a) => a.getAttribute('data-testid')!.replace('game-card-', '')) };
  };
  beforeEach(async () => {
    localStorage.clear();
    await loadLocale('en');
    registry.games.push(
      { metadata: metadata('nonogram') }, { metadata: metadata('chess', { players: { min: 1, max: 2, device: 'shared' } }) }, { metadata: metadata('review') },
      { metadata: metadata('who', { players: { min: 3, max: 12, device: 'start' } }) }, { metadata: metadata('adventure-a') }, { metadata: metadata('adventure-b') }
    );
  });

  it('opens on the recommended ones and marks the section', async () => {
    const { ids, q } = await at('/');
    expect(ids()).toEqual(['nonogram', 'adventures', 'chess']);
    expect(q('section-recommended')!.getAttribute('aria-current')).toBe('page');
    expect(q('section-recommended')!.getAttribute('href')).toBe('/');
    expect(q('section-together')!.textContent).toContain('2');
    expect((await at('/?section=mini')).ids()).toEqual(['nonogram', 'who']);
    expect((await at('/?section=practice')).ids()).toEqual(['review']);
    expect((await at('/?section=nonsense')).ids()).toEqual(['nonogram', 'adventures', 'chess']);
    expect((await at('/?skill=planning')).ids()).toHaveLength(5);
  });
  it('sorts games for several people by how much they need the device', async () => {
    const { main, ids } = await at('/?section=together');
    expect(ids()).toEqual(['who', 'chess']);
    expect([...main.querySelectorAll('h3')].map((x) => x.textContent)).toEqual([UI_MESSAGES.en!['device.start'], UI_MESSAGES.en!['device.shared']]);
    expect(main.querySelector('[data-testid="players-badge"]')!.textContent).toBe('Players: 3–12');
  });
  it('a search looks in all sections', async () => {
    const { q, ids } = await at('/?section=big');
    const field = q<HTMLInputElement>('search')!;
    field.value = 'REVIEW';
    field.dispatchEvent(new Event('input'));
    expect(ids()).toEqual(['review']);
    field.value = 'zzz';
    field.dispatchEvent(new Event('input'));
    expect(q('nothing')!.textContent).toBe(UI_MESSAGES.en!['home.nothing']);
  });
  it('the star keeps a game, and the player orders them', async () => {
    const first = await at('/');
    expect(first.q('star-chess')!.getAttribute('aria-label')).toBe('Add Title chess to favourites');
    first.q('star-chess')!.click();
    first.q('star-adventures')!.click();
    expect(first.q('star-chess')!.getAttribute('aria-label')).toBe('Remove Title chess from favourites');
    const { q, ids } = await at('/?section=favourites');
    expect(ids()).toEqual(['chess', 'adventures']);
    q('fav-order')!.click();
    q('up-adventures')!.click();
    expect(ids()).toEqual(['adventures', 'chess']);
    q('fav-order')!.click();
    q('star-chess')!.click();
    q('star-adventures')!.click();
    expect(ids()).toEqual([]);
    expect(q('nothing')!.textContent).toBe(UI_MESSAGES.en!['fav.empty']);
  });
  it('a link asks before it adds, and says nothing when there is nothing new', async () => {
    const link = '/?favourites=review,adventure-b,unknown,chess';
    const { q, ids } = await at(link);
    expect(q('fav-ask')!.hidden).toBe(false);
    expect(ids()).toEqual([]);
    q('fav-no')!.click();
    expect(localStorage.getItem('wp:favourites')).toBeNull();
    expect(location.search).toBe('?section=favourites');
    const again = await at(link);
    again.q('fav-yes')!.click();
    expect(again.ids()).toEqual(['review', 'adventures', 'chess']);
    expect((await at(link)).q('fav-ask')!.hidden).toBe(true);
  });
  it('a pasted list is taken over the same way; copying gives the list', async () => {
    localStorage.setItem('wp:favourites', '["chess"]');
    const copied: string[] = [];
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (s: string) => void copied.push(s) } });
    const { q, ids } = await at('/?section=favourites');
    const text = q<HTMLInputElement>('fav-text')!;
    text.value = 'hello';
    text.form!.requestSubmit();
    expect(q('fav-said')!.textContent).toBe(UI_MESSAGES.en!['fav.none']);
    text.value = 'nonogram; review';
    text.form!.requestSubmit();
    q('fav-yes')!.click();
    expect(ids()).toEqual(['chess', 'nonogram', 'review']);
    q('fav-copy')!.click();
    q('fav-share')!.click();
    await settle();
    expect(copied).toEqual(['chess, nonogram, review', `${location.origin}/?favourites=chess,nonogram,review`]);
  });
  it('offers the games opened last to go on with, if they have a save', async () => {
    localStorage.setItem('wp:pref:~home:recent', '["adventure-b","review","chess"]');
    expect((await at('/')).q('resume')!.hidden).toBe(true);
    const { q } = await at('/', ['chess', 'adventure-b']);
    expect([...q('resume')!.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual(['/games/adventure-b', '/games/chess']);
    expect((await at('/?section=mini', ['chess'])).q('resume')!.hidden).toBe(true);
  });
});
