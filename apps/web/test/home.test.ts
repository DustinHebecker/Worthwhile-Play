// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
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
    expect(badges).toEqual(expect.arrayContaining(['Deduction', 'Planning', 'Spatial reasoning', 'Work in progress']));
    expect(card.closest('li')!.getAttribute('data-skills')).toBe('deduction planning spatial');
  });

  it('the skill filter keeps the card when any campaign exercises the skill', async () => {
    await loadLocale('en');
    games();
    const main = render('en');
    (main.querySelector('[data-testid="filter-spatial"]') as HTMLButtonElement).click();
    expect((main.querySelector('[data-testid="game-card-adventures"]')!.closest('li') as HTMLElement).hidden).toBe(false);
    expect((main.querySelector('[data-testid="game-card-first-game"]')!.closest('li') as HTMLElement).hidden).toBe(true);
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
