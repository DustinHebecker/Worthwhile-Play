import { defineGame, type GameMetadata, type GameModule, type LocaleContentStore, type Translator } from '@wp/game-core';
import { compile, type Compiled } from './compile';
import { migrateAdventureState, type ContentMigrations } from './migrate';
import { isValidAdventureState } from './state';
import type { Adventure, AdventureState } from './types';
import type { ArtProvider } from './view/art';
import { browserSpeech, createAdventureView, type Catalogue, type Scheduler, type Speech } from './view/view';

export interface AdventureGameOptions {
  /** Game metadata; `messages` must include the shared interface texts (`withAdventureMessages`). */
  readonly metadata: GameMetadata;
  readonly adventure: Adventure;
  readonly art: ArtProvider;
  /** Content texts per UI locale (ADR 0011): `createLocaleContent` over the game's per-locale chunks. */
  readonly content: LocaleContentStore<Catalogue>;
  /** Content migrations from every released content version to the next (§ 5.2); none before the first update. */
  readonly migrations?: ContentMigrations;
  /** Speech for "read aloud" (default: browser speech synthesis when available). */
  readonly speech?: () => Speech | undefined;
  /** Timer for the clock of real-time rooms (default `setInterval`; tests inject a manual one). */
  readonly clock?: Scheduler;
}

/**
 * Turns adventure content into a standard `GameModule` (ADR 0002, 0011, 0014): compiled once, saved state
 * validated against the content, texts preloaded per locale, the shared adventure view.
 */
export function defineAdventureGame(options: AdventureGameOptions): GameModule<AdventureState> {
  const compiled = compile(options.adventure);
  if (compiled.adv.contentVersion !== options.metadata.stateVersion) {
    // One number for both keeps saves honest: a content change that breaks saves bumps stateVersion too.
    throw new Error(`adventure "${options.adventure.id}": metadata.stateVersion must equal contentVersion`);
  }
  return defineGame<AdventureState>({
    metadata: options.metadata,
    create: (context) => createAdventureView(context, { compiled, art: options.art, texts: (locale) => options.content.get(locale), speech: (options.speech ?? browserSpeech)(), clock: options.clock }),
    isValidState: (value): value is AdventureState => isValidAdventureState(compiled, value),
    preload: (locale) => options.content.preload(locale),
    migrateState: (state, fromVersion) => migrateAdventureState(compiled, options.migrations ?? {}, state, fromVersion),
    progressLabel: (state, t) => progressLabel(compiled, state, t)
  });
}

/**
 * Where a save stands, for a campaign chooser's "Continue" button: "Finished" once a complete adventure's ending is
 * reached; at the provisional ending of an unfinished one, its last chapter with a check ("Chapter 8 ✓"); else the
 * current chapter ("Prologue" for an adventure whose first chapter is one, then "Chapter n" counted after it).
 */
export function progressLabel(c: Compiled, s: AdventureState, t: Translator): string | undefined {
  const count = c.adv.chapters.length;
  if (s.ended !== null && c.adv.complete === true) return t('adv.progress.finished');
  if (count === 0) return undefined;
  const chapter = (index: number): string =>
    c.adv.prologue === true ? (index === 0 ? t('adv.progress.prologue') : t('adv.progress.chapter', { n: index })) : t('adv.progress.chapter', { n: index + 1 });
  const clamp = (i: number): number => Math.min(Math.max(i, 0), count - 1);
  // The provisional end of an unfinished adventure: the last chapter played is done, and more will follow.
  if (s.ended !== null) return t('adv.progress.chapterDone', { chapter: chapter(clamp(s.chapter - 1)) });
  return chapter(clamp(s.chapter));
}
