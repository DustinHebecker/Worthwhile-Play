import { SKILLS, type GameMetadata, type Skill } from '@wp/game-core';
import { h } from '@wp/ui';
import type { Page } from '../app';
import { ROADMAP_URL } from '../config';
import { gamePreview, hasPreview } from '../previews';
import { collectionOf, type Collection } from '../collections';
import { GAMES } from '../registry';
import { collectionMetadata, gameBadges, gameTextAttrs, gameTranslator } from './shared';

export const renderHome: Page = (main, app) => {
  const { t } = app;

  // Skills present in the catalogue, in canonical order. The selection lives in the URL (?skill=…).
  const skills = SKILLS.filter((skill) => GAMES.some((g) => g.metadata.skills.includes(skill)));
  const requested = new URLSearchParams(location.search).get('skill');
  let active: Skill | undefined = skills.find((s) => s === requested);

  const gameCard = (metadata: GameMetadata) => {
    const gt = gameTranslator(metadata, app.locale);
    // A game that does not ship the UI locale shows its title and tagline in English, marked as such.
    const own = gameTextAttrs(gt, app.locale);
    const saved = h('span', { class: 'badge saved', hidden: true, 'data-testid': `saved-${metadata.id}` }, `● ${t('home.inProgress')}`);
    const item = h('li', { 'data-skills': metadata.skills.join(' ') },
      h('a', { class: 'game-card', href: `/games/${metadata.id}`, 'data-testid': `game-card-${metadata.id}` },
        // Decorative (aria-hidden): the title and tagline stay the link's accessible name.
        gamePreview(metadata.id),
        h('span', { class: 'game-card-title' }, own.lang ? h('span', own, gt('title')) : gt('title'), ' ', saved),
        h('span', { class: 'game-card-tagline', ...own }, gt('tagline')),
        gameBadges(metadata, t)
      )
    );
    return { metadata, ids: [metadata.id], item, saved };
  };
  /** One card for a collection (owner 2026-12-10), at the place of its first member; it opens the chooser. */
  const collectionCard = (collection: Collection) => {
    const members = collection.members.flatMap((id) => GAMES.filter((g) => g.metadata.id === id).map((g) => g.metadata));
    const metadata = collectionMetadata(collection.id, members);
    const saved = h('span', { class: 'badge saved', hidden: true, 'data-testid': `saved-${collection.id}` }, `● ${t('home.inProgress')}`);
    const item = h('li', { 'data-skills': metadata.skills.join(' ') },
      h('a', { class: 'game-card', href: `/collections/${collection.id}`, 'data-testid': `game-card-${collection.id}` },
        gamePreview(hasPreview(collection.id) ? collection.id : (collection.members[0] as string)),
        h('span', { class: 'game-card-title' }, t(`collection.${collection.id}.title` as never), ' ', saved),
        h('span', { class: 'game-card-tagline' }, t(`collection.${collection.id}.tagline` as never)),
        gameBadges(metadata, t)
      )
    );
    return { metadata, ids: members.map((m) => m.id), item, saved };
  };
  const shown = new Set<string>();
  const cards = GAMES.flatMap(({ metadata }) => {
    const collection = collectionOf(metadata.id);
    if (!collection) return [gameCard(metadata)];
    if (shown.has(collection.id)) return [];
    shown.add(collection.id);
    return [collectionCard(collection)];
  });

  const chip = (skill: Skill | undefined) => {
    const button = h('button', { type: 'button', class: 'chip', 'aria-pressed': String(skill === active), 'data-testid': `filter-${skill ?? 'all'}` },
      skill ? t(`skill.${skill}` as never) : t('home.filterAll'));
    button.addEventListener('click', () => {
      active = skill;
      const url = skill ? `/?skill=${skill}` : '/';
      history.replaceState(null, '', url);
      apply();
    });
    return button;
  };
  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': t('home.filter') }, chip(undefined), ...skills.map(chip));

  const apply = () => {
    for (const { metadata, item } of cards) item.hidden = Boolean(active && !metadata.skills.includes(active));
    for (const button of chips.querySelectorAll('button')) {
      const id = button.getAttribute('data-testid')?.replace('filter-', '');
      button.setAttribute('aria-pressed', String((id === 'all' && !active) || id === active));
    }
  };
  apply();

  // Mark games with a saved game, so resuming is one tap away.
  void app.store.then((store) => store.keys()).then((keys) => {
    for (const { ids, saved } of cards) saved.hidden = !ids.some((id) => keys.includes(id));
  }).catch(() => undefined);

  const catalogue = h('section', { class: 'catalogue', 'aria-labelledby': 'catalogue-title' },
    h('h2', { id: 'catalogue-title' }, t('home.catalogue')),
    chips,
    h('ul', { class: 'game-grid', role: 'list' }, ...cards.map((c) => c.item)),
    h('p', { class: 'wp-muted' }, h('a', { href: ROADMAP_URL, rel: 'noopener' }, t('home.roadmap')))
  );

  main.append(
    h('section', { class: 'hero' },
      h('h1', {}, t('app.tagline')),
      h('p', { class: 'lead' }, t('home.intro'))
    ),
    catalogue,
    h('section', { class: 'principles wp-card', 'aria-labelledby': 'principles-title' },
      h('h2', { id: 'principles-title' }, t('home.principles.title')),
      h('ul', {},
        h('li', {}, t('home.principles.stop')),
        h('li', {}, t('home.principles.noPressure')),
        h('li', {}, t('home.principles.noAds')),
        h('li', {}, t('home.principles.offline'))
      ),
      h('p', { class: 'wp-muted' }, t('home.honesty'))
    )
  );
};
