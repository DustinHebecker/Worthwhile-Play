import { bcp47Tag, gameLocale, type GameMetadata, type Translator } from '@wp/game-core';
import { COMMON_MESSAGES, createTranslator, type SupportedLocale } from '@wp/localization';
import { h } from '@wp/ui';
import type { UiTranslator } from '../app';
import { createFavourites, type Favourites } from '../lib/favourites';
import { safeStorage } from '../lib/preferences';

/**
 * Translator of a game's namespace (its messages, then `common.*`) for the UI locale. A game that declares
 * `metadata.locales` and does not ship the UI locale is shown in English (ADR 0003 amendment 2026-10-24): the
 * translator is then an English one (`t.locale === 'en'`, `ltr`), so nothing is reported as missing. Every other
 * game keeps the strict behaviour: a key missing in the UI locale falls back to English and is reported.
 */
export function gameTranslator(metadata: GameMetadata, uiLocale: SupportedLocale): Translator {
  const locale = gameLocale(metadata, uiLocale);
  return createTranslator({
    locale,
    sources: [metadata.messages, COMMON_MESSAGES],
    onMissing: import.meta.env.DEV ? (key) => console.warn(`[i18n] ${metadata.id}: missing "${key}" in ${locale}`) : undefined
  });
}

/**
 * `lang` and `dir` for an element showing a game's texts, when they are in another language than the page (a game
 * shown in English in a UI locale it does not ship); nothing otherwise, so the element inherits the page's.
 */
export function gameTextAttrs(gt: Translator, uiLocale: SupportedLocale): { lang?: string; dir?: 'ltr' | 'rtl' } {
  return gt.locale === uiLocale ? {} : { lang: bcp47Tag(gt.locale), dir: gt.direction };
}

export const favourites: Favourites = createFavourites(safeStorage());

/** The star of a card or game page: favourite or not, told by its shape (outline or filled) and its name. */
export function starButton(id: string, title: string, t: UiTranslator, changed?: (now: boolean) => void): HTMLButtonElement {
  const button = h('button', { type: 'button', class: 'star', 'data-testid': `star-${id}` });
  const show = (now: boolean) => {
    const label = t(now ? 'fav.remove' : 'fav.add', { title });
    button.textContent = now ? '★' : '☆';
    button.setAttribute('aria-label', label);
    button.title = label;
    button.classList.toggle('is-on', now);
  };
  button.addEventListener('click', () => {
    const now = favourites.toggle(id);
    show(now);
    changed?.(now);
  });
  show(favourites.has(id));
  return button;
}

/** What tells cards apart at a glance; everything else stands on the game's page. */
export function cardBadges(metadata: GameMetadata, t: UiTranslator): HTMLElement {
  const [min, max] = metadata.typicalMinutes;
  return h('span', { class: 'badges' },
    metadata.status === 'preview' ? h('span', { class: 'badge preview', 'data-testid': 'preview-badge' }, t('game.preview')) : null,
    h('span', { class: 'badge' }, t('game.duration', { min, max })),
    metadata.players ? h('span', { class: 'badge', 'data-testid': 'players-badge' }, t('game.players', { min: metadata.players.min, max: metadata.players.max })) : null,
    metadata.capabilities.network === 'required' ? h('span', { class: 'badge warn' }, t('game.network')) : null
  );
}

/** Duration, skills and requirement badges. Text, not icons only. */
export function gameBadges(metadata: GameMetadata, t: UiTranslator): HTMLElement {
  const [min, max] = metadata.typicalMinutes;
  const { capabilities: caps } = metadata;
  return h('span', { class: 'badges' },
    // A game released early (owner decision): a text badge, not colour only.
    metadata.status === 'preview' ? h('span', { class: 'badge preview', 'data-testid': 'preview-badge' }, t('game.preview')) : null,
    h('span', { class: 'badge' }, t('game.duration', { min, max })),
    metadata.players ? h('span', { class: 'badge' }, t('game.players', { min: metadata.players.min, max: metadata.players.max })) : null,
    ...metadata.skills.map((skill) => h('span', { class: 'badge skill' }, t(`skill.${skill}` as never))),
    caps.offline && caps.network !== 'required' ? h('span', { class: 'badge' }, t('game.offline')) : h('span', { class: 'badge warn' }, t('game.network')),
    caps.aiOptional ? h('span', { class: 'badge' }, t('game.aiOptional')) : null
  );
}

/**
 * The catalogue facts of a collection card: the members' durations spanned, their skills joined (in first-seen
 * order), "work in progress" if any member is a preview, "works offline" only if all are.
 */
export function collectionMetadata(id: string, members: readonly GameMetadata[]): GameMetadata {
  const first = members[0] as GameMetadata;
  const { status: _status, ...rest } = first;
  return {
    ...rest,
    id,
    skills: [...new Set(members.flatMap((m) => m.skills))],
    typicalMinutes: [Math.min(...members.map((m) => m.typicalMinutes[0])), Math.max(...members.map((m) => m.typicalMinutes[1]))],
    ...(members.some((m) => m.status === 'preview') ? { status: 'preview' as const } : {}),
    capabilities: {
      ...first.capabilities,
      offline: members.every((m) => m.capabilities.offline),
      network: members.some((m) => m.capabilities.network === 'required') ? 'required' : first.capabilities.network,
      aiOptional: members.some((m) => m.capabilities.aiOptional)
    }
  };
}
