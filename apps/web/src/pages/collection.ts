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
  // Each campaign keeps its own saved game: "Continue" where one exists.
  void app.store
    .then((store) => store.keys())
    .then((keys) => {
      for (const e of entries) {
        const has = keys.includes(e.id);
        e.saved.hidden = !has;
        e.action.textContent = t(has ? 'game.continue' : 'game.newGame');
      }
    })
    .catch(() => undefined);
}
