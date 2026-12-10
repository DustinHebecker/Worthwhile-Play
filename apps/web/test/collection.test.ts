// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GameMetadata } from '@wp/game-core';
import { createTranslator, type SupportedLocale } from '@wp/localization';
import type { GameModule } from '@wp/game-core';
import { createMemoryStore, createSave, type SaveStore } from '@wp/persistence';
import type { AppContext, UiTranslator } from '../src/app';
import { loadLocale, UI_MESSAGES } from '../src/i18n';
import { renderCollection } from '../src/pages/collection';

vi.hoisted(() => {
  Object.assign(globalThis, { __WP_VERSION__: 'test', __WP_LEGAL__: { name: '', address: [], email: '' } });
});
const registry = vi.hoisted(() => ({ entries: new Map<string, { metadata: unknown; load?: () => Promise<unknown> }>() }));
vi.mock('../src/registry', () => ({ findGame: (id: string) => registry.entries.get(id) }));

const metadata = (id: string): GameMetadata => ({
  id,
  stateVersion: 1,
  skills: ['deduction'],
  typicalMinutes: [15, 120],
  inputMethods: ['pointer'],
  capabilities: { offline: true, audio: 'none', aiOptional: false, webgpu: 'none', network: 'none', pauseable: true },
  messages: { en: { title: `Title ${id}`, tagline: `Tagline ${id}`, rules: 'Rules' }, de: { title: `Titel ${id}`, tagline: `Untertitel ${id}`, rules: 'Regeln' } }
});

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

function render(locale: SupportedLocale, id: string, savedIds: readonly string[] = [], store: SaveStore = createMemoryStore()): HTMLElement {
  const t = createTranslator({ locale, sources: [UI_MESSAGES] }) as UiTranslator;
  for (const gameId of savedIds) void store.write({ gameId } as never);
  const app = { locale, t, store: Promise.resolve(store) } as unknown as AppContext;
  const main = document.createElement('main');
  document.body.append(main);
  renderCollection(main, app, id);
  return main;
}

afterEach(() => {
  document.body.innerHTML = '';
  registry.entries.clear();
});

describe('collection chooser (owner 2026-12-10: one entry for the adventures, each campaign with its own save)', () => {
  it('lists both campaigns, each opening its own game page', async () => {
    await loadLocale('de');
    for (const id of ['adventure-a', 'adventure-b']) registry.entries.set(id, { metadata: metadata(id) });
    const main = render('de', 'adventures');
    expect(main.querySelector('h1')!.textContent).toBe(UI_MESSAGES.de!['collection.adventures.title']);
    expect(main.querySelector('h2')!.textContent).toBe('Kampagne wählen');
    const links = [...main.querySelectorAll<HTMLAnchorElement>('.game-card')].map((a) => [a.getAttribute('href'), a.querySelector('.game-card-tagline')!.textContent]);
    expect(links).toEqual([
      ['/games/adventure-a', 'Untertitel adventure-a'],
      ['/games/adventure-b', 'Untertitel adventure-b']
    ]);
    expect(main.querySelector('.breadcrumb a')!.getAttribute('href')).toBe('/');
  });

  it('offers "Continue" for a campaign with a saved game and "New game" for the other; saves stay apart', async () => {
    await loadLocale('en');
    for (const id of ['adventure-a', 'adventure-b']) registry.entries.set(id, { metadata: metadata(id) });
    const main = render('en', 'adventures', ['adventure-b']);
    await settle();
    expect(main.querySelector('[data-testid="choose-adventure-a"]')!.textContent).toBe('New game');
    expect(main.querySelector('[data-testid="choose-adventure-b"]')!.textContent).toBe('Continue');
    expect((main.querySelector('[data-testid="saved-adventure-a"]') as HTMLElement).hidden).toBe(true);
    expect((main.querySelector('[data-testid="saved-adventure-b"]') as HTMLElement).hidden).toBe(false);
  });

  it('an unknown collection is a not-found page with a way home', async () => {
    await loadLocale('en');
    const main = render('en', 'nope');
    expect(main.querySelector('h1')!.textContent).toBe(UI_MESSAGES.en!['game.notFound']);
    expect(main.querySelector('a')!.getAttribute('href')).toBe('/');
  });

  it('shows how far a saved campaign has come when the game can say (progressLabel), in the game’s own words', async () => {
    await loadLocale('de');
    const module = (id: string, label?: (state: { chapter: number }, t: (k: string, p?: Record<string, unknown>) => string) => string | undefined): GameModule<{ chapter: number }> => ({
      metadata: { ...metadata(id), messages: { en: { ...metadata(id).messages.en, chapter: 'Chapter {n}' }, de: { ...metadata(id).messages.de, chapter: 'Kapitel {n}' } } },
      create: () => { throw new Error('not used'); },
      isValidState: (v): v is { chapter: number } => typeof (v as { chapter?: unknown })?.chapter === 'number',
      ...(label ? { progressLabel: label as never } : {})
    });
    const a = module('adventure-a', (s, t) => t('chapter', { n: s.chapter }));
    const b = module('adventure-b');
    registry.entries.set('adventure-a', { metadata: a.metadata, load: async () => a });
    registry.entries.set('adventure-b', { metadata: b.metadata, load: async () => b });
    const store = createMemoryStore();
    await store.write(createSave(a, 1, { chapter: 7 }));
    await store.write(createSave(b, 1, { chapter: 3 }));
    const main = render('de', 'adventures', [], store);
    await vi.waitFor(() => expect(main.querySelector('[data-testid="choose-adventure-a"]')!.textContent).toBe(`${UI_MESSAGES.de!['game.continue']} · Kapitel 7`));
    // Without progressLabel: plain "Continue".
    expect(main.querySelector('[data-testid="choose-adventure-b"]')!.textContent).toBe(UI_MESSAGES.de!['game.continue']);
  });

  it('a throwing progressLabel or an unusable save just shows "Continue"', async () => {
    await loadLocale('en');
    const throwing: GameModule<{ chapter: number }> = {
      metadata: metadata('adventure-a'),
      create: () => { throw new Error('not used'); },
      isValidState: (v): v is { chapter: number } => typeof (v as { chapter?: unknown })?.chapter === 'number',
      progressLabel: () => { throw new Error('boom'); }
    };
    const strict: GameModule<{ chapter: number }> = { ...throwing, metadata: metadata('adventure-b'), progressLabel: () => 'never' };
    registry.entries.set('adventure-a', { metadata: throwing.metadata, load: async () => throwing });
    registry.entries.set('adventure-b', { metadata: strict.metadata, load: async () => strict });
    const store = createMemoryStore();
    await store.write(createSave(throwing, 1, { chapter: 2 }));
    await store.write({ ...createSave(strict, 1, { chapter: 2 }), state: { nope: true } } as never);
    const main = render('en', 'adventures', [], store);
    await settle();
    await settle();
    expect(main.querySelector('[data-testid="choose-adventure-a"]')!.textContent).toBe('Continue');
    expect(main.querySelector('[data-testid="choose-adventure-b"]')!.textContent).toBe('Continue');
  });
});
