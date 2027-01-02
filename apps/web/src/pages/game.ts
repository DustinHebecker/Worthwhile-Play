import { coerceSetting, gameLocale, hostSettings, ownsDifficulty, randomSeed, resolveSettings, settingId, type GameInstance, type GameModule, type GameResult, type SettingSpec, type SettingValue, type SettingsEnv } from '@wp/game-core';
import type { GameContentLanguages, GamePreferences, NewGameOptions, UserDeckSource } from '@wp/game-core';
import { readContentLanguages } from '@wp/localization';
import { createAutosave, createGameLibrary, createSave, interpretSave, type GameSave, type SaveStore } from '@wp/persistence';
import { clear, h } from '@wp/ui';
import type { AppContext, Page } from '../app';
import { SESSION_NOTE_MINUTES } from '../config';
import { findGame } from '../registry';
import type { Route } from '../router';
import { hostLearning, loadLearningRecords, type HostLearning } from '../lib/learning';
import { createPreferences, safeStorage } from '../lib/preferences';
import { homeHref, noteGame } from '../lib/visits';
import { collectionOf } from '../collections';
import { requestUpdate } from '../lib/update';
import { showMissing } from './not-found';
import { sessionNoteEnabled } from './settings';
import { renderSetupForm, settingsSummary } from './setup-form';
import { cardOf } from '../sections';
import { gameBadges, gameTextAttrs, gameTranslator, starButton } from './shared';
import { browserRecoveryEnv, recoverFromLoadFailure } from '../lib/load-recovery';

type GameRoute = Extract<Route, { name: 'game' }>;

/** Host-owned preference key (in the game's preference namespace) for the last start-screen settings (ADR 0017). */
export const REMEMBERED_SETTINGS = '@settings';

/** What a game was started with, besides the seed. */
interface Setup {
  difficulty: string | undefined;
  settings: Readonly<Record<string, SettingValue>>;
}

/** Learning languages from Settings, passed to games (undefined entries are left out). */
function contentLanguages(): GameContentLanguages {
  const storage = safeStorage();
  const { learning, translation } = storage ? readContentLanguages(storage) : { learning: undefined, translation: undefined };
  return { ...(learning ? { learning } : {}), ...(translation ? { translation } : {}) };
}

/**
 * Game host: loads a game module lazily, draws the start screen ("Continue" when there is a save; the game's
 * settings and "Start", ADR 0017), wires the GameContext (translator, autosave, finished screen) and guarantees
 * that leaving the page or hiding the tab persists the current logical state.
 */
export function renderGamePage(main: HTMLElement, app: AppContext, route: GameRoute): () => Promise<void> {
  const { t } = app;
  const entry = findGame(route.id);
  if (!entry) {
    showMissing(main, app);
    return async () => undefined;
  }
  const { metadata } = entry;
  // A game in a collection (the adventure campaigns) leads back to its chooser.
  const collection = collectionOf(metadata.id);
  const backHref = collection ? `/collections/${collection.id}` : homeHref();
  const backLabel = collection ? t(`collection.${collection.id}.title` as never) : t('game.back');
  // Until the game's chunk is loaded, only its catalogue messages are available (title, tagline, rules,
  // difficulty labels); the game itself always gets a translator over its complete messages.
  let gt = gameTranslator(metadata, app.locale);
  // A game that does not ship the UI locale (metadata.locales) is shown in English: the elements with its texts —
  // the game root included — say so with `lang`/`dir` (empty for every other game, which inherits the page's).
  const own = gameTextAttrs(gt, app.locale);

  noteGame(safeStorage(), metadata.id);
  const status = h('div', { class: 'host-status' });
  const panel = h('div', { class: 'host-panel' });
  const gameRoot = h('div', { class: 'game-root', 'data-testid': 'game-root', hidden: true, ...own });
  const finishedSlot = h('div', { class: 'finished-slot' });
  main.append(
    h('nav', { class: 'breadcrumb' }, h('a', { href: backHref }, `${t.direction === 'rtl' ? '→' : '←'} ${backLabel}`)),
    h('header', { class: 'game-header' },
      h('div', { class: 'game-title' }, h('h1', own, gt('title')), starButton(cardOf(metadata.id), collection ? backLabel : gt('title'), t)),
      h('p', { class: 'lead', ...own }, gt('tagline')),
      gameBadges(metadata, t),
      own.lang ? h('p', { class: 'wp-muted', 'data-testid': 'shown-in-english' }, t('game.shownInEnglish')) : null,
      h('details', { class: 'rules' }, h('summary', {}, t('game.howToPlay')), h('p', own, gt('rules')))
    ),
    status,
    panel,
    gameRoot,
    finishedSlot
  );

  let module: GameModule<unknown> | undefined;
  let userDecks: UserDeckSource | undefined;
  let learning: HostLearning | undefined;
  let store: (SaveStore & { persistent: boolean }) | undefined;
  let instance: GameInstance<unknown> | undefined;
  let autosave: ReturnType<typeof createAutosave> | undefined;
  /**
   * The running game's seed and setup. `known` is false for a save that does not tell its settings (written before
   * the envelope kept them, by a game without `settingsOf`): then no summary and no "Another round".
   */
  let current: ({ seed: number; known: boolean } & Setup) | undefined;
  /** The start screen is shown over a running (paused) game after "New game" / "Change settings". */
  let onStartScreen = false;
  const preferences: GamePreferences = createPreferences(safeStorage(), metadata.id);
  // One list of names for all games for several people (ADR 0025); no game id contains a tilde.
  const together = createPreferences(safeStorage(), '~together');
  const people = { get: () => together.get('people'), set: (names: readonly string[]) => together.set('people', names) };
  let disposed = false;
  // The game's own creations (ADR 0012), scoped to its id; asynchronous, so it needs no loading before `create`.
  const library = createGameLibrary(app.library, metadata.id);
  let playMs = 0;
  let lastTick = Date.now();
  let noteShown = false;

  let launched = false;
  // `?deck=<id>` applies to the first game started on this page only.
  const launch = () => (route.deck && !launched ? { launch: { deck: route.deck } } : {});
  const settingsEnv = (): SettingsEnv => ({
    t: gt,
    preferences,
    contentLanguages: contentLanguages(),
    ...(userDecks ? { userDecks } : {}),
    ...(learning ? { learning } : {}),
    ...launch()
  });
  /** The settings drawn on the start screen (re-read each time: device lists such as decks can change). */
  const specs = (): readonly SettingSpec[] => (module ? hostSettings(module, settingsEnv()) : []);
  /**
   * Choices without the settings declared `remember: false` (ADR 0017): those are never stored and never preselected
   * from an earlier game, so the start screen opens on their declared default.
   */
  const rememberable = (values: Record<string, unknown>): Record<string, unknown> => {
    const forget = new Set(specs().filter((spec) => spec.kind !== 'difficulty' && spec.remember === false).map(settingId));
    return forget.size ? Object.fromEntries(Object.entries(values).filter(([id]) => !forget.has(id))) : values;
  };
  /** Last start-screen choices on this device: untrusted, so always passed through `resolveSettings`. */
  const remembered = (): Record<string, unknown> => {
    const value = preferences.get(REMEMBERED_SETTINGS);
    return value && typeof value === 'object' && !Array.isArray(value) ? rememberable(value as Record<string, unknown>) : {};
  };
  /** A setup as untrusted choices (difficulty under `difficulty`). */
  const choices = (setup: Partial<Setup> | undefined): Record<string, unknown> => ({ ...setup?.settings, ...(setup?.difficulty !== undefined ? { difficulty: setup.difficulty } : {}) });
  /**
   * Merged into what is remembered, so settings that are hidden now (e.g. the strength while two people play) keep
   * their last value for the next time they are shown.
   */
  const remember = (setup: Partial<Setup>) => preferences.set(REMEMBERED_SETTINGS, rememberable({ ...remembered(), ...choices(setup) }));
  const validDifficulty = (value: unknown): string | undefined => (typeof value === 'string' && metadata.difficulties?.includes(value) ? value : undefined);
  /**
   * A setupInGame game that declares its settings chooses the difficulty in its own setup (ADR 0017 amendment): the
   * start screen has no difficulty, but the one the game reports (setDifficulty, settingsOf) still flows through the
   * host — into the save, "Another round", "New game" and the toolbar summary.
   */
  const gameOwnsDifficulty = (list: readonly SettingSpec[]) => (module ? ownsDifficulty(module) && !list.some((spec) => spec.kind === 'difficulty') : false);
  /** Resolves untrusted choices against the start-screen settings (plus a game-owned difficulty, validated). */
  const resolve = (chosen: Record<string, unknown>): Setup => {
    const list = specs();
    const { difficulty, settings } = resolveSettings(list, metadata, chosen);
    return { difficulty: gameOwnsDifficulty(list) ? validDifficulty(chosen.difficulty) : difficulty, settings };
  };
  /** The settings named in the toolbar summary: a game-owned difficulty first, then the start-screen ones. */
  const summarySpecs = (): readonly SettingSpec[] => {
    const list = specs();
    return gameOwnsDifficulty(list) ? [{ kind: 'difficulty' }, ...list] : list;
  };
  /**
   * What a save tells about the settings it was started with (difficulty under `difficulty`), and whether that
   * covers every setting the start screen would show for it. The game's `settingsOf(state)` is the source of truth
   * for the difficulty (e.g. renamed by a state migration) and stands in for the settings of saves written before
   * the envelope kept them, or for settings a game added later (the envelope's own values win where it has them).
   * Without it, the envelope's difficulty counts when it is one of the game's difficulties.
   */
  const fromSave = (save: GameSave<unknown>): { chosen: Record<string, unknown>; known: boolean } => {
    let derived: Record<string, unknown> = {};
    try {
      const value: unknown = module?.settingsOf?.(save.state);
      if (value && typeof value === 'object' && !Array.isArray(value)) derived = { ...(value as Record<string, unknown>) };
    } catch (error) {
      console.error('settingsOf failed', error);
    }
    const { difficulty: derivedDifficulty, ...derivedSettings } = derived;
    // A game that implements settingsOf tells the difficulty itself (none: the state has no valid one).
    const difficulty = module?.settingsOf ? validDifficulty(derivedDifficulty) : validDifficulty(save.difficulty);
    // What the envelope kept wins; settingsOf fills in settings added after the save was written.
    const chosen: Record<string, unknown> = { ...derivedSettings, ...(save.settings ?? {}), ...(difficulty !== undefined ? { difficulty } : {}) };
    const list = specs();
    const { visible } = resolveSettings(list, metadata, chosen);
    const known = list.every((spec) => {
      const id = settingId(spec);
      return !visible.has(id) || (Object.prototype.hasOwnProperty.call(chosen, id) && coerceSetting(spec, metadata, chosen[id]) !== undefined);
    });
    return { chosen, known };
  };

  const persist = async () => {
    if (!instance || !module || !store || !current) return;
    // Settings a save did not tell are not written as if they were known.
    await store.write(createSave(module, current.seed, instance.serialize(), { difficulty: current.difficulty, ...(current.known ? { settings: current.settings } : {}) }) as GameSave);
  };

  let interactedAfterFinish = false;
  const markInteraction = () => {
    if (finishedSlot.childElementCount > 0) interactedAfterFinish = true;
  };
  gameRoot.addEventListener('pointerdown', markInteraction);
  gameRoot.addEventListener('keydown', markInteraction);
  const clearFinished = () => {
    clear(finishedSlot);
    interactedAfterFinish = false;
  };

  const showFinished = (result: GameResult) => {
    clear(finishedSlot);
    interactedAfterFinish = false;
    // A game may phrase its own outcome (`result.<outcome>`), e.g. "Player X wins"; otherwise use the shared wording.
    const ownKey = `result.${result.outcome}`;
    const outcome = (module?.metadata ?? metadata).messages.en?.[ownKey] ? ownKey : { won: 'common.won', lost: 'common.lost', draw: 'common.draw', completed: 'common.solved' }[result.outcome];
    // "Another round" repeats the current settings with one deliberate press; "Change settings" opens the start screen.
    // Without known settings (an older save) only "Change settings": repeating guessed settings would mislead.
    const another = current?.known ? h('button', { type: 'button', class: 'primary', 'data-testid': 'another-round' }, t('game.anotherRound')) : null;
    another?.addEventListener('click', () => void startNew({ ...resolve(choices(current)), begin: true }));
    const change = h('button', { type: 'button', class: another ? '' : 'primary', 'data-testid': 'change-settings' }, t('game.changeSettings'));
    change.addEventListener('click', () => void openStart());
    finishedSlot.append(
      h('section', { class: 'finished wp-card', role: 'status', 'data-testid': 'finished' },
        h('h2', {}, t('game.finished')),
        h('p', own, gt(outcome)),
        // Deliberately no automatic next game: the user decides whether to continue.
        h('div', { class: 'wp-row' }, another, change, h('a', { class: 'wp-button', href: backHref }, backLabel))
      )
    );
    void autosave?.flush(true);
  };

  const mount = () => {
    instance?.dispose();
    autosave?.dispose();
    clear(finishedSlot);
    gameRoot.hidden = false;
    autosave = createAutosave({ save: persist, onError: (e) => console.error('autosave failed', e) });
    instance = module!.create({
      root: gameRoot,
      t: gt,
      reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
      requestSave: () => {
        // Continued play inside the game (e.g. choosing another level) after a natural end
        // hides the calm "finished" panel again; the save itself is unaffected.
        if (interactedAfterFinish) clearFinished();
        autosave?.request();
      },
      finished: showFinished,
      // The game changed its own difficulty (e.g. a strength chosen in an in-game menu): keep the host's
      // select, the next "New game" and the save envelope in line with it.
      setDifficulty: (difficulty: string | undefined) => {
        if (!current || (difficulty !== undefined && !metadata.difficulties?.includes(difficulty)) || current.difficulty === difficulty) return;
        current = { ...current, difficulty };
        if (difficulty !== undefined) remember({ difficulty });
        if (!onStartScreen) toolbar();
        autosave?.request();
      },
      preferences,
      ...(metadata.players ? { people } : {}),
      contentLanguages: contentLanguages(),
      ...(userDecks ? { userDecks } : {}),
      ...(learning ? { learning } : {}),
      library,
      ...launch()
    });
    launched = true;
    return instance;
  };

  const toolbar = () => {
    clear(panel);
    // During play only "New game": it opens the start screen; the running game stays saved and "Continue" returns.
    const button = h('button', { type: 'button', 'data-testid': 'new-game' }, t('game.newGame'));
    button.addEventListener('click', () => void openStart());
    const summary = current?.known ? settingsSummary(summarySpecs(), current, gt, t) : '';
    panel.append(h('div', { class: 'wp-row toolbar' }, button,
      summary ? h('span', { class: 'settings-summary', 'data-testid': 'settings-summary', ...own }, summary) : null,
      // The game number stays available (to replay or report a game) but quiet, at the far end of the toolbar.
      current ? h('span', { class: 'wp-muted seed', 'data-testid': 'seed' }, t('game.seed', { seed: current.seed })) : null));
  };

  /** Focus the game's main area (data-autofocus) or its first control. */
  const focusGame = () =>
    (gameRoot.querySelector<HTMLElement>('[data-autofocus]') ?? gameRoot.querySelector<HTMLElement>('button, [tabindex="0"], input, select'))?.focus();

  /** Leaves the start screen: the game (and a finished panel, if any) is visible again. */
  const showGame = () => {
    if (onStartScreen) {
      onStartScreen = false;
      lastTick = Date.now();
      instance?.resume();
    }
    gameRoot.hidden = false;
    finishedSlot.hidden = false;
  };

  /** Counts starts, so only the latest of overlapping starts (e.g. a double press while one prepares) goes on. */
  let starts = 0;
  const startNew = async ({ seed = randomSeed(), difficulty, settings = {}, begin = false, focus = true }: Partial<Setup> & { seed?: number; begin?: boolean; focus?: boolean }) => {
    const options: NewGameOptions = {
      seed,
      ...(difficulty !== undefined ? { difficulty } : {}),
      ...(Object.keys(settings).length ? { settings } : {}),
      ...(begin ? { begin } : {})
    };
    // ADR 0011 amendment: a game may load what this particular game needs (e.g. one picture's art) first.
    const start = ++starts;
    if (module?.prepare) {
      status.querySelector('[data-testid="prepare-error"]')?.remove();
      try {
        await module.prepare(options);
      } catch (error) {
        console.error(error);
        if (start === starts && !disposed) status.append(h('p', { role: 'alert', 'data-testid': 'prepare-error' }, t('game.loadError')));
        return;
      }
      if (start !== starts || disposed) return;
    }
    current = { seed, difficulty, settings, known: true };
    // Reuse a running instance so game-internal options (e.g. opponent type) carry over to the next round.
    const game = instance ?? mount();
    showGame();
    clear(finishedSlot);
    game.newGame(options);
    toolbar();
    await autosave?.flush(true);
    // A game can mark its main play area with data-autofocus (e.g. so arrow keys move pieces instead of
    // changing an options select that happens to come first); otherwise focus the first control.
    if (focus) focusGame();
  };

  const resume = (save: GameSave<unknown>) => {
    // The save's own settings (re-checked), so "Another round" repeats them. When the save cannot tell them all,
    // the remembered ones fill the gaps for the start screen only (no summary, no "Another round").
    const { chosen, known } = fromSave(save);
    const resolved = resolve(known ? chosen : { ...remembered(), ...chosen });
    current = { seed: save.seed, difficulty: known ? resolved.difficulty : validDifficulty(chosen.difficulty), settings: resolved.settings, known };
    const game = mount();
    game.restore(save.state);
    toolbar();
    focusGame();
  };

  /**
   * The start screen (ADR 0017): "Continue" first when there is a game to return to, then "New game" with every
   * setting that changes the game and "Start". `continueWith` is a stored save, or `running` for the game on this
   * page (after "New game" / "Change settings": it is paused, saved and only hidden).
   */
  const showStart = (continueWith: GameSave<unknown> | 'running' | undefined, initial: Record<string, unknown>) => {
    clear(panel);
    const items: HTMLElement[] = [];
    if (continueWith) {
      const cont = h('button', { type: 'button', class: 'primary', 'data-testid': 'continue' }, t('game.continue'));
      cont.addEventListener('click', () => {
        if (continueWith !== 'running') return resume(continueWith);
        showGame();
        toolbar();
        focusGame();
      });
      const date = continueWith === 'running' ? null : new Intl.DateTimeFormat(app.locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(continueWith.updatedAt));
      items.push(h('div', { class: 'wp-row start-continue' }, cont, date ? h('span', { class: 'wp-muted' }, t('game.savedAt', { date })) : null));
    }
    const list = specs();
    // The game module loads asynchronously; do not pull focus away from a control the person is
    // using meanwhile (e.g. the header language menu after switching language).
    const focusFirst = (fallback: HTMLElement) => {
      const active = document.activeElement;
      if (!active || active === document.body || main.contains(active)) (continueWith ? panel.querySelector<HTMLElement>('[data-testid="continue"]') : fallback)?.focus();
    };
    if (!list.length && metadata.setupInGame) {
      // Nothing to choose here: the game's own setup is where the choices are made (ADR 0015). Instead of an empty
      // "New game" form with only Start, one "New game" button that opens that setup (with `begin`).
      const fresh = h('button', { type: 'button', class: continueWith ? '' : 'primary', 'data-testid': 'start-game' }, t('game.newGame'));
      fresh.addEventListener('click', () => {
        app.announce(t('game.started'));
        void startNew({ ...resolve(initial), begin: true });
      });
      panel.append(h('section', { class: 'start wp-card wp-stack', 'data-testid': 'start-screen' }, ...items, h('div', { class: 'wp-row' }, fresh)));
      return focusFirst(fresh);
    }
    const setup = renderSetupForm(list, metadata, initial, gt, t, own);
    const startButton = h('button', { type: 'submit', class: continueWith ? '' : 'primary', 'data-testid': 'start-game' }, t('game.start'));
    const headingId = `start-heading-${metadata.id}`;
    const form = h('form', { class: 'start-form wp-stack', 'aria-labelledby': headingId, 'data-testid': 'start-form', novalidate: true },
      h('h2', { id: headingId }, t('game.newGame')),
      list.length ? setup.fields : null,
      h('div', { class: 'wp-row' }, startButton)
    );
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const { difficulty, settings } = setup.read();
      const chosen: Setup = { difficulty, settings };
      if (list.length) remember(chosen);
      app.announce(t('game.started'));
      void startNew({ ...chosen, begin: true });
    });
    panel.append(h('section', { class: 'start wp-card wp-stack', 'data-testid': 'start-screen' }, ...items, form));
    focusFirst(startButton);
  };

  /** "New game" in the toolbar and "Change settings" after a finished game: back to the start screen. */
  const openStart = async () => {
    if (!instance) return showStart(undefined, remembered());
    if (!onStartScreen) {
      onStartScreen = true;
      instance.pause();
    }
    await autosave?.flush(true);
    gameRoot.hidden = true;
    finishedSlot.hidden = true;
    showStart('running', { ...remembered(), ...rememberable(choices(current)) });
  };

  // Pause when hidden; informational (never blocking) note after long continuous play.
  const onVisibility = () => {
    if (!instance || onStartScreen) return;
    if (document.visibilityState === 'hidden') {
      instance.pause();
      void autosave?.flush(true);
    } else {
      lastTick = Date.now();
      instance.resume();
    }
  };
  document.addEventListener('visibilitychange', onVisibility);
  const ticker = setInterval(() => {
    if (!instance || onStartScreen || document.visibilityState !== 'visible') {
      lastTick = Date.now();
      return;
    }
    const now = Date.now();
    playMs += now - lastTick;
    lastTick = now;
    if (!noteShown && sessionNoteEnabled() && playMs >= SESSION_NOTE_MINUTES * 60_000) {
      noteShown = true;
      const dismiss = h('button', { type: 'button' }, t('game.dismiss'));
      const note = h('p', { class: 'session-note', role: 'status' }, t('game.sessionNote', { minutes: SESSION_NOTE_MINUTES }), ' ', dismiss);
      dismiss.addEventListener('click', () => note.remove());
      status.append(note);
    }
  }, 15_000);

  void (async () => {
    status.append(h('p', { class: 'wp-muted', 'data-testid': 'loading' }, t('game.loading')));
    try {
      let decks;
      let records;
      [module, store, decks, records] = await Promise.all([
        // Games with per-locale content (ADR 0011) load the UI locale's content and the English fallback before
        // they are created. A language switch re-renders this page, so it runs again for the new locale.
        entry.load().then(async (game) => {
          await game.preload?.(gameLocale(game.metadata, app.locale));
          return game;
        }),
        app.store,
        // The deck library code (validation shared with the importer) is a separate chunk: only some games use it.
        metadata.usesUserDecks ? import('../lib/decks').then(async (lib) => lib.userDeckSource(await lib.loadUserDecks(app.decks))) : undefined,
        metadata.usesLearningRecords ? loadLearningRecords(app.learning) : undefined
      ]);
      if (decks) userDecks = decks;
      if (records) learning = hostLearning(records, await app.learning);
    } catch (error) {
      console.error(error);
      // At most once a minute: clear the offline caches, fetch the current release and reload (a browser may hold a
      // stale or wrong build file after a deploy). Otherwise, or if that already failed, say so.
      if (await recoverFromLoadFailure(browserRecoveryEnv())) return;
      clear(status);
      status.append(h('p', { role: 'alert' }, t('game.loadError')));
      return;
    }
    if (disposed) return;
    gt = gameTranslator(module.metadata, app.locale);
    clear(status);
    if (!store.persistent) status.append(h('p', { class: 'notice' }, t('game.saveUnavailable')));
    const loaded = interpretSave(await store.read(metadata.id).catch(() => undefined), module);
    if (loaded.status === 'corrupt' && loaded.reason === 'newer-version') {
      // A newer release wrote this save (this tab or installed app still runs an older, cached one). The save is
      // kept and nothing is started that could overwrite it: the update is fetched, and applied as soon as it is
      // there. Only an explicit choice discards the save.
      requestUpdate();
      const kept = store;
      const update = h('button', { type: 'button', 'data-testid': 'save-newer-update' }, t('game.saveNewerUpdate'));
      update.addEventListener('click', () => requestUpdate(true));
      const discard = h('button', { type: 'button', 'data-testid': 'save-newer-discard' }, t('game.saveNewerDiscard'));
      discard.addEventListener('click', () => {
        void kept
          .remove(metadata.id)
          .catch(() => undefined)
          .then(() => location.reload());
      });
      status.append(h('div', { class: 'notice', role: 'alert', 'data-testid': 'save-newer' }, h('p', {}, t('game.saveNewer')), h('p', {}, update, ' ', discard)));
      return;
    }
    if (loaded.status === 'corrupt') {
      status.append(h('p', { class: 'notice', role: 'alert', 'data-testid': 'save-corrupt' }, t('game.saveCorrupt')));
      await store.remove(metadata.id).catch(() => undefined);
    }
    const save = loaded.status === 'ok' ? loaded.save : undefined;
    // Remembered settings (else the save's), overridden by a `?difficulty=` link and a `?deck=` link (a game's
    // `deck` setting, e.g. "Review" on a deck page; dropped by resolveSettings where it is not a valid choice).
    const initial = { ...(save ? rememberable(fromSave(save).chosen) : {}), ...remembered(), ...(route.difficulty ? { difficulty: route.difficulty } : {}), ...(route.deck ? { deck: route.deck } : {}) };
    if (route.seed !== undefined) {
      // Deep links start at once (bug reports, sharing).
      await startNew({ seed: route.seed, ...resolve(initial) });
    } else if (route.fresh) {
      // "Play" from another page: start right away, then drop `?new=1` so that a reload resumes this game.
      history.replaceState(null, '', `/games/${metadata.id}`);
      await startNew(resolve(initial));
    } else if (metadata.setupInGame && !save && specs().length === 0) {
      // ADR 0015: the game's own setup screen is its start screen, so with no save and nothing for the host's start
      // screen (no settings, no host difficulty — none at all, or one the game chooses itself, ADR 0017 amendment)
      // there is nothing to choose first. A remembered or `?difficulty=` difficulty still reaches newGame. Only here, on opening the page; a finished game never
      // starts another one. As in showStart, do not pull focus from a control the person is using meanwhile.
      const active = document.activeElement;
      const focus = !active || active === document.body || main.contains(active);
      await startNew({ ...resolve(initial), focus });
    } else {
      showStart(save, initial);
    }
  })();

  return async () => {
    disposed = true;
    clearInterval(ticker);
    document.removeEventListener('visibilitychange', onVisibility);
    try {
      await autosave?.flush(true);
      await learning?.flush();
    } finally {
      autosave?.dispose();
      instance?.dispose();
    }
  };
}

export type { Page };
