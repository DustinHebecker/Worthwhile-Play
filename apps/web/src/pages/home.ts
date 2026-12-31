import { SKILLS, type GameMetadata, type Skill } from '@wp/game-core';
import { clear, h } from '@wp/ui';
import type { AppContext, Page } from '../app';
import { collectionOf, type Collection } from '../collections';
import { ROADMAP_URL } from '../config';
import { fromText, PARAM, toLink } from '../lib/favourites';
import { cameFrom, recentGames } from '../lib/visits';
import { gamePreview, hasPreview } from '../previews';
import { GAMES } from '../registry';
import { cardOf, entriesOf, isSection, matches, SECTIONS, type SectionId } from '../sections';
import { safeStorage } from '../lib/preferences';
import { cardBadges, collectionMetadata, favourites, gameTextAttrs, gameTranslator, starButton } from './shared';

/** A section was chosen by its link: the focus stays on it although the page is made anew. */
let chosen = false;
/** At most this many games are offered to go on with. */
const RESUME = 4;

interface Card {
  readonly id: string;
  readonly metadata: GameMetadata;
  /** Ids of the games behind the card. */
  readonly ids: readonly string[];
  readonly title: string;
  readonly tagline: string;
  readonly own: { lang?: string; dir?: 'ltr' | 'rtl' };
  readonly href: string;
  readonly picture: string;
}
/** One card per game; a collection has one at the place of its first member (owner 2026-12-10). */
function allCards(app: AppContext): Card[] {
  const { t } = app;
  const shown = new Set<string>();
  const forCollection = (c: Collection): Card => {
    const members = c.members.flatMap((id) => GAMES.find((g) => g.metadata.id === id)?.metadata ?? []);
    return {
      id: c.id, metadata: collectionMetadata(c.id, members), ids: members.map((m) => m.id), title: t(`collection.${c.id}.title` as never), tagline: t(`collection.${c.id}.tagline` as never),
      own: {}, href: `/collections/${c.id}`, picture: hasPreview(c.id) ? c.id : (c.members[0] as string)
    };
  };
  return GAMES.flatMap(({ metadata }) => {
    const id = cardOf(metadata.id);
    if (shown.has(id)) return [];
    shown.add(id);
    const collection = collectionOf(metadata.id);
    if (collection) return [forCollection(collection)];
    const gt = gameTranslator(metadata, app.locale);
    // A game that does not ship the UI locale shows its title and tagline in English, marked as such.
    return [{ id, metadata, ids: [id], title: gt('title'), tagline: gt('tagline'), own: gameTextAttrs(gt, app.locale), href: `/games/${id}`, picture: id }];
  });
}

export const renderHome: Page = (main, app) => {
  const { t } = app;
  const cards = allCards(app);
  const params = new URLSearchParams(location.search);
  // Skills present in the catalogue, in canonical order. Section and skill live in the address.
  const skills = SKILLS.filter((skill) => cards.some((c) => c.metadata.skills.includes(skill)));
  let skill: Skill | undefined = skills.find((s) => s === params.get('skill'));
  const asked = params.get('section');
  const offered = params.get(PARAM);
  const section: SectionId = isSection(asked) ? asked : offered !== null ? 'favourites' : skill ? 'all' : 'recommended';
  const address = (id: SectionId, s?: Skill) => {
    const parts = [...(id === 'recommended' || (id === 'all' && s) ? [] : [`section=${id}`]), ...(s ? [`skill=${s}`] : [])];
    return parts.length ? `/?${parts.join('&')}` : '/';
  };
  cameFrom(address(section, skill));
  let search = '';
  let ordering = false;
  let keys: readonly string[] = [];

  /* ---------- Cards ---------- */
  const cardItem = (c: Card): HTMLElement => {
    const saved = h('span', { class: 'badge saved', hidden: !c.ids.some((id) => keys.includes(id)), 'data-testid': `saved-${c.id}` }, `● ${t('home.inProgress')}`);
    return h('li', { 'data-skills': c.metadata.skills.join(' ') },
      h('a', { class: 'game-card', href: c.href, 'data-testid': `game-card-${c.id}` },
        // Decorative (aria-hidden): the title and tagline stay the link's accessible name.
        gamePreview(c.picture),
        h('span', { class: 'game-card-title' }, c.own.lang ? h('span', c.own, c.title) : c.title, ' ', saved),
        h('span', { class: 'game-card-tagline', ...c.own }, c.tagline),
        cardBadges(c.metadata, t)
      ),
      section === 'favourites' && ordering && !search ? orderButtons(c) : starButton(c.id, c.title, t, () => {
        count();
        if (section === 'favourites') show();
      })
    );
  };
  const orderButtons = (c: Card) => {
    const move = (key: 'fav.up' | 'fav.down', sign: string, by: number) => {
      const button = h('button', { type: 'button', 'aria-label': t(key, { title: c.title }), 'data-testid': `${by < 0 ? 'up' : 'down'}-${c.id}` }, sign);
      button.addEventListener('click', () => {
        favourites.move(c.id, by);
        show();
        body.querySelector<HTMLElement>(`[data-testid="${button.dataset.testid}"]`)?.focus();
      });
      return button;
    };
    return h('span', { class: 'order' }, move('fav.up', '↑', -1), move('fav.down', '↓', 1));
  };
  const grid = (list: readonly Card[]) => h('ul', { class: 'game-grid', role: 'list' }, ...list.map(cardItem));

  /* ---------- Sections ---------- */
  const tab = (id: SectionId) => h('a', { class: 'chip', href: address(id), 'aria-current': id === section ? 'page' : undefined, 'data-testid': `section-${id}` }, t(`section.${id}`), ' ', h('span', { class: 'count', 'data-count': id }));
  const tabs = h('nav', { class: 'chips sections', 'aria-label': t('home.sections') }, ...SECTIONS.map(tab));
  tabs.addEventListener('click', () => (chosen = true));
  const count = () => {
    for (const el of tabs.querySelectorAll<HTMLElement>('[data-count]')) el.textContent = String(entriesOf(el.dataset.count as SectionId, cards, favourites.list()).length);
  };
  const about = section === 'together' || section === 'learn' || section === 'practice' ? h('p', { class: 'wp-muted section-about' }, t(`section.${section}.about`), section === 'practice' ? h('span', {}, ' ', h('a', { href: '/decks' }, t('nav.decks'))) : null) : null;

  const field = h('input', { type: 'search', placeholder: t('home.search'), 'aria-label': t('home.search'), enterkeyhint: 'search', autocomplete: 'off', 'data-testid': 'search' });
  field.addEventListener('input', () => {
    search = field.value.trim();
    show();
  });
  const chip = (s: Skill | undefined) => {
    const button = h('button', { type: 'button', class: 'chip', 'aria-pressed': String(s === skill), 'data-testid': `filter-${s ?? 'all'}` }, s ? t(`skill.${s}` as never) : t('home.filterAll'));
    button.addEventListener('click', () => {
      skill = s;
      const now = address(section, s);
      history.replaceState(null, '', now);
      cameFrom(now);
      for (const b of filter.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b === button));
      show();
    });
    return button;
  };
  const filter = h('details', { class: 'filter', open: skill !== undefined, 'data-testid': 'filter' }, h('summary', {}, t('home.filter')), h('div', { class: 'chips', role: 'group', 'aria-label': t('home.filter') }, chip(undefined), ...skills.map(chip)));

  const resume = h('section', { class: 'resume', hidden: true, 'aria-labelledby': 'resume-title', 'data-testid': 'resume' });
  const body = h('div', { class: 'section-body' });
  const show = () => {
    clear(body);
    // A search looks everywhere: nobody has to know in which section a game stands.
    const from = entriesOf(search ? 'all' : section, cards, favourites.list());
    const list = from.filter((c) => (!skill || c.metadata.skills.includes(skill)) && (!search || matches(search, [c.title, c.tagline])));
    if (section === 'together' && !search) {
      for (const device of ['start', 'pass', 'shared'] as const) {
        const part = list.filter((c) => c.metadata.players?.device === device);
        if (part.length) body.append(h('h3', {}, t(`device.${device}`)), grid(part));
      }
    } else if (list.length) body.append(grid(list));
    if (!list.length) body.append(h('p', { class: 'nothing', role: 'status', 'data-testid': 'nothing' }, t(section === 'favourites' && !search && !skill ? 'fav.empty' : 'home.nothing')));
    if (section === 'favourites' && !search) body.append(favouriteTools());
  };

  /* ---------- Favourites: order, and taking them along ---------- */
  const known = (id: string) => cards.some((c) => c.id === cardOf(id));
  const titles = (ids: readonly string[]) => new Intl.ListFormat(app.locale, { type: 'conjunction' }).format(ids.map((id) => cards.find((c) => c.id === id)!.title));
  const incoming = (text: string) => [...new Set(fromText(text, known).map(cardOf))];
  const ask = h('div', { class: 'notice ask', hidden: true, 'data-testid': 'fav-ask' });
  const question = (ids: readonly string[]) => {
    const close = () => {
      ask.hidden = true;
      if (offered !== null) history.replaceState(null, '', address('favourites'));
    };
    const yes = h('button', { type: 'button', class: 'primary', 'data-testid': 'fav-yes' }, t('fav.yes'));
    yes.addEventListener('click', () => {
      favourites.add(ids);
      close();
      count();
      show();
    });
    const no = h('button', { type: 'button', 'data-testid': 'fav-no' }, t('fav.no'));
    no.addEventListener('click', close);
    clear(ask);
    ask.append(h('p', {}, t('fav.ask', { titles: titles(ids) })), h('p', { class: 'wp-row' }, yes, ' ', no));
    ask.hidden = false;
  };
  let transferOpen = false;
  function favouriteTools(): HTMLElement {
    const ids = favourites.list();
    const said = h('p', { role: 'status', 'data-testid': 'fav-said' });
    const link = toLink(ids, location.origin);
    const copy = async (text: string) => {
      try {
        await navigator.clipboard.writeText(text);
        said.textContent = t('fav.copied');
      } catch {
        // No access to the clipboard: the text itself, to be copied by hand.
        said.textContent = text;
      }
    };
    const share = h('button', { type: 'button', 'data-testid': 'fav-share' }, t('fav.share'));
    share.addEventListener('click', () => {
      if (typeof navigator.share === 'function') void navigator.share({ url: link }).catch((e: unknown) => ((e as Error).name === 'AbortError' ? undefined : copy(link)));
      else void copy(link);
    });
    const line = h('button', { type: 'button', 'data-testid': 'fav-copy' }, t('fav.copyList'));
    line.addEventListener('click', () => void copy(ids.join(', ')));
    const text = h('input', { type: 'text', 'aria-label': t('fav.paste'), placeholder: t('fav.paste'), autocomplete: 'off', 'data-testid': 'fav-text' });
    const take = h('form', { class: 'wp-row' }, text, h('button', { type: 'submit', 'data-testid': 'fav-take' }, t('fav.take')));
    take.addEventListener('submit', (e) => {
      e.preventDefault();
      const found = incoming(text.value);
      if (!found.length) {
        said.textContent = t('fav.none');
        return;
      }
      question(found);
      ask.scrollIntoView?.({ block: 'center' });
      ask.querySelector<HTMLElement>('button')?.focus();
    });
    const order = h('button', { type: 'button', 'aria-pressed': String(ordering), hidden: ids.length < 2, 'data-testid': 'fav-order' }, t('fav.order'));
    order.addEventListener('click', () => {
      ordering = !ordering;
      show();
      body.querySelector<HTMLElement>('[data-testid="fav-order"]')?.focus();
    });
    const transfer = h('details', { class: 'transfer', open: transferOpen, 'data-testid': 'fav-transfer' }, h('summary', {}, t('fav.transfer')), h('p', {}, t('fav.transferText')), ids.length ? h('p', { class: 'wp-row' }, share, ' ', line) : null, take, said);
    transfer.addEventListener('toggle', () => (transferOpen = transfer.open));
    return h('div', { class: 'fav-tools' }, order, transfer);
  }

  /* ---------- Saved games ---------- */
  void app.store.then((store) => store.keys()).then((all) => {
    keys = all;
    for (const { id, ids } of cards) {
      const badge = body.querySelector<HTMLElement>(`[data-testid="saved-${id}"]`);
      if (badge) badge.hidden = !ids.some((x) => keys.includes(x));
    }
    if (section !== 'recommended') return;
    const recent = recentGames(safeStorage()).filter((id) => keys.includes(id)).slice(0, RESUME);
    const links = recent.flatMap((id) => {
      const metadata = GAMES.find((g) => g.metadata.id === id)?.metadata;
      if (!metadata) return [];
      const gt = gameTranslator(metadata, app.locale);
      return [h('a', { class: 'chip', href: `/games/${id}`, 'data-testid': `resume-${id}`, ...gameTextAttrs(gt, app.locale) }, gt('title'))];
    });
    if (!links.length) return;
    resume.append(h('h2', { id: 'resume-title' }, t('home.resume')), h('div', { class: 'chips' }, ...links));
    resume.hidden = false;
  }).catch(() => undefined);

  count();
  show();
  if (offered !== null) {
    const found = incoming(offered).filter((id) => !favourites.has(id));
    if (found.length) question(found);
    else history.replaceState(null, '', address('favourites'));
  }

  main.append(
    h('section', { class: 'hero' }, h('h1', {}, t('app.tagline'))),
    h('section', { class: 'catalogue', 'aria-labelledby': 'catalogue-title' },
      tabs,
      resume,
      ask,
      h('div', { class: 'section-head' }, h('h2', { id: 'catalogue-title' }, t(`section.${section}`))),
      about,
      h('div', { class: 'section-tools' }, field, filter),
      body,
      h('p', { class: 'wp-muted' }, h('a', { href: ROADMAP_URL, rel: 'noopener' }, t('home.roadmap')))
    ),
    h('section', { class: 'principles wp-card', 'aria-labelledby': 'principles-title' },
      h('h2', { id: 'principles-title' }, t('home.principles.title')),
      h('p', {}, t('home.intro')),
      h('ul', {},
        h('li', {}, t('home.principles.stop')),
        h('li', {}, t('home.principles.noPressure')),
        h('li', {}, t('home.principles.noAds')),
        h('li', {}, t('home.principles.offline'))
      ),
      h('p', { class: 'wp-muted' }, t('home.honesty'))
    )
  );
  if (chosen) tabs.querySelector<HTMLElement>('[aria-current]')?.focus();
  chosen = false;
};
