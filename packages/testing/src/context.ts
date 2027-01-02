import { gameLocale, PREFERENCE_MAX_LENGTH, type GameContext, type GameLibrary, type GameModule, type GameResult, type SettingsEnv } from '@wp/game-core';
import { COMMON_MESSAGES, createTranslator, type SupportedLocale } from '@wp/localization';
import { createGameLibrary, createMemoryLibraryStore, type LibraryStore } from '@wp/persistence';

export interface TestContext {
  context: GameContext;
  saveRequests: () => number;
  results: GameResult[];
  missingKeys: string[];
  /** Difficulties the game reported via `setDifficulty`, in order; `undefined`: none. */
  difficulties: (string | undefined)[];
  /** Backing map of `context.preferences` (keys as passed by the game). */
  preferences: Map<string, unknown>;
  /** `context.library`: in memory, with the app's bounds, unless the test passed its own (or `library: undefined`). */
  library: GameLibrary | undefined;
  /** What the host passes to `GameModule.settings(env)` (ADR 0017) for this context. */
  settingsEnv: SettingsEnv;
}

/**
 * Optional host services a test can provide (content languages from Settings, the user's decks, learning records,
 * launch options, the game's library). Pass a `createTestLibrary` result to share a library between contexts
 * (e.g. to check that a map saved in one session can be loaded in the next), or `library: undefined` to test a
 * host without one.
 */
export type TestContextExtras = Partial<Pick<GameContext, 'contentLanguages' | 'userDecks' | 'learning' | 'launch' | 'people'>> & { library?: GameLibrary | undefined };

/**
 * An in-memory `GameContext.library` for one game, with the same validation and bounds as the app (ADR 0012).
 * `store` is the backing store (all games), e.g. to inspect raw rows or put junk in for validation tests.
 */
export function createTestLibrary(gameId: string, store: LibraryStore = createMemoryLibraryStore()): { library: GameLibrary; store: LibraryStore } {
  return { library: createGameLibrary(store, gameId), store };
}

/**
 * Builds a `GameContext` for unit tests (requires a DOM, e.g. `// @vitest-environment jsdom`). Like the app, a game
 * that declares `metadata.locales` gets an English translator in a UI `locale` it does not ship (ADR 0003 amendment).
 */
export function createTestContext(
  module: GameModule<unknown>,
  locale: SupportedLocale = 'en',
  root: HTMLElement = document.createElement('div'),
  extras: TestContextExtras = {}
): TestContext {
  let saves = 0;
  const results: GameResult[] = [];
  const missingKeys: string[] = [];
  document.body.appendChild(root);
  const t = createTranslator({
    locale: gameLocale(module.metadata, locale),
    sources: [module.metadata.messages, COMMON_MESSAGES],
    onMissing: (key) => missingKeys.push(key)
  });
  const difficulties: (string | undefined)[] = [];
  const preferences = new Map<string, unknown>();
  const { library: requested, ...services } = extras;
  // A fresh in-memory library per context by default; `library: undefined` leaves it out.
  const library = 'library' in extras ? requested : createTestLibrary(module.metadata.id).library;
  const context: GameContext = {
    root,
    t,
    reducedMotion: true,
    requestSave: () => void saves++,
    finished: (result) => void results.push(result),
    setDifficulty: (difficulty) => void difficulties.push(difficulty),
    preferences: {
      // JSON round trip, like the app's storage, so games cannot rely on object identity.
      get: (key) => (preferences.has(key) ? (JSON.parse(JSON.stringify(preferences.get(key))) as unknown) : undefined),
      set: (key, value) => {
        if (value === undefined) return void preferences.delete(key);
        const raw = JSON.stringify(value);
        // The app would drop it without a word to the player: a game has to notice in its tests.
        if (raw.length > PREFERENCE_MAX_LENGTH) throw new Error(`Preference "${key}" is too long to be remembered: ${raw.length} characters`);
        preferences.set(key, JSON.parse(raw) as unknown);
      }
    },
    ...services,
    ...(library ? { library } : {})
  };
  const { contentLanguages, userDecks, learning, launch } = services;
  return {
    context,
    settingsEnv: {
      t,
      preferences: context.preferences!,
      ...(contentLanguages ? { contentLanguages } : {}),
      ...(userDecks ? { userDecks } : {}),
      ...(learning ? { learning } : {}),
      ...(launch ? { launch } : {})
    },
    saveRequests: () => saves,
    results,
    missingKeys,
    difficulties,
    preferences,
    library
  };
}
