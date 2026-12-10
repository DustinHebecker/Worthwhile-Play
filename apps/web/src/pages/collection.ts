import { interpretSave } from '@wp/persistence';
import { h } from '@wp/ui';
import type { AppContext } from '../app';
import { findCollection } from '../collections';
import { gamePreview } from '../previews';
import { findGame } from '../registry';
import { gameBadges, gameTextAttrs, gameTranslator } from './shared';

/**
 * The chooser of a collection (`/collections/<id>`, owner 2026-12-10): one entry per member game with its title,
 * tagline, badges and whether a saved game exists. Each entry opens the game itself, which keeps its own save.
 */
export function renderCollection(main: HTMLElement, app: AppContext, id: string): void {
  const { t } = app;
  const back = h('nav', { class: 'breadcrumb' }, h('a', { href: '/' }, `${t.direction === 'rtl' ? '→' : '←'} ${t('game.back')}`));
  const collection = findCollection(id);
  if (!collection) {
    main.append(h('section', { class: 'prose' }, h('h1', {}, t('game.notFound')), h('p', {}, h('a', { href: '/' }, t('game.back')))));
    return;
  }
  const entries = collection.members.flatMap((gameId) => {
    const entry = findGame(gameId);
    if (!entry) return [];
    const { metadata } = entry;
    const gt = gameTranslator(metadata, app.locale);
    const own = gameTextAttrs(gt, app.locale);
    const saved = h('span', { class: 'badge saved', hidden: true, 'data-testid': `saved-${metadata.id}` }, `● ${t('home.inProgress')}`);
    const action = h('span', { class: 'wp-button', 'data-testid': `choose-${metadata.id}` }, t('game.newGame'));
    const item = h('li', {},
      h('a', { class: 'game-card', href: `/games/${metadata.id}`, 'data-testid': `game-card-${metadata.id}` },
        gamePreview(metadata.id),
        h('span', { class: 'game-card-title' }, own.lang ? h('span', own, gt('title')) : gt('title'), ' ', saved),
        h('span', { class: 'game-card-tagline', ...own }, gt('tagline')),
        gameBadges(metadata, t),
        action
      )
    );
    return [{ id: metadata.id, item, saved, action }];
  });
  main.append(
    back,
    h('header', { class: 'game-header' },
      h('h1', {}, t(`collection.${collection.id}.title` as never)),
      h('p', { class: 'lead' }, t(`collection.${collection.id}.tagline` as never))
    ),
    h('section', { 'aria-labelledby': 'collection-choose' },
      h('h2', { id: 'collection-choose' }, t('collection.choose')),
      h('ul', { class: 'game-grid', role: 'list' }, ...entries.map((e) => e.item))
    )
  );
  // Each campaign keeps its own saved game: "Continue" where one exists, with how far it has come when the game
  // can say (`GameModule.progressLabel`; its code is loaded for that, only for campaigns with a save).
  void app.store
    .then(async (store) => {
      const keys = await store.keys();
      await Promise.all(
        entries.map(async (e) => {
          const has = keys.includes(e.id);
          e.saved.hidden = !has;
          e.action.textContent = t(has ? 'game.continue' : 'game.newGame');
          if (has) {
            const label = await progressOf(e.id, store, app).catch(() => undefined);
            if (label) e.action.textContent = `${t('game.continue')} · ${label}`;
          }
        })
      );
    })
    .catch(() => undefined);
}

/** The game's own label for its saved game (`progressLabel`), or nothing; never throws past its promise. */
async function progressOf(gameId: string, store: { read(id: string): Promise<unknown> }, app: AppContext): Promise<string | undefined> {
  const entry = findGame(gameId);
  if (!entry) return undefined;
  const module = await entry.load();
  if (!module.progressLabel) return undefined;
  const loaded = interpretSave(await store.read(gameId), module);
  if (loaded.status !== 'ok') return undefined;
  const label = module.progressLabel(loaded.save.state, gameTranslator(module.metadata, app.locale));
  return typeof label === 'string' && label.trim() !== '' ? label : undefined;
}
