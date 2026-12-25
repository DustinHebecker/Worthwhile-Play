/**
 * The start menu inside the game (owner, 2026-12-24: "Es sollten nicht alle Einstellungen im Startmenü sein, sondern Unterseiten …
 * Primär sollte nur die Streckenauswahl mit Vorschaubild und Spielmodus sein"). First page: mode and track; behind it the
 * garage, the settings and the player's own races. Plain form controls, so keyboard, touch and screen readers work as usual.
 */
import type { Translator } from '@wp/game-core';
import { clear, h } from '@wp/ui';
import { CAR_COLOURS } from './cars';
import { BOOSTERS } from './boosters';
import { boosterIcon, draftIcon, carIcon } from './icons';
import { drawPreview, tone } from './preview';
import { RACE_TRACK_IDS } from './rules';
import { CHOICES, type Setup } from './setup';
import type { Stats } from './stats';

export type Page = 'home' | 'garage' | 'options' | 'stats';

/** A choice that belongs to the device, not to the race (view, graphics, full screen). */
export interface DisplayChoice {
  readonly id: string;
  readonly legend: string;
  readonly values: readonly { readonly value: string; readonly label: string }[];
  readonly get: () => string;
  readonly set: (value: string) => void;
}

export interface MenuDeps {
  readonly t: Translator;
  readonly setup: () => Setup;
  readonly change: (next: Setup) => void;
  readonly start: () => void;
  readonly stats: () => Stats;
  readonly clearStats: () => void;
  readonly display: readonly DisplayChoice[];
  readonly time: (ticks: number) => string;
}

export interface Menu {
  readonly el: HTMLElement;
  /** Draws a page; `focus` moves the focus to its heading (or, on the first page, back to where it came from). */
  show(page: Page, focus?: boolean): void;
  /** Empties it while a race is shown (and for good). */
  hide(): void;
}

export function createMenu({ t, setup, change, start, stats, clearStats, display, time }: MenuDeps): Menu {
  const el = h('form', { class: 'wp-rcr__menu', 'aria-label': t('title'), 'data-testid': 'menu', novalidate: true });
  let page: Page = 'home';
  let drawing: ReturnType<typeof setTimeout> | undefined;
  el.addEventListener('submit', (e) => {
    e.preventDefault();
    if (page === 'home') start();
  });
  el.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || page === 'home') return;
    e.preventDefault();
    e.stopPropagation();
    show('home', true);
  });

  const update = (patch: Partial<Setup>) => {
    change({ ...setup(), ...patch });
    refresh();
  };
  /** What follows from a choice on the same page (summary, fields that count only in a race). */
  let refresh = (): void => undefined;

  const radios = (id: string, legend: string, values: readonly { readonly value: string; readonly label: string; readonly extra?: Element | null }[], current: string, pick: (value: string) => void, opts: { hint?: string; cards?: boolean } = {}): HTMLFieldSetElement => {
    const hintId = `rcr-hint-${id}`;
    return h(
      'fieldset',
      { class: `wp-rcr__field${opts.cards ? ' wp-rcr__field--cards' : ''}`, 'data-testid': `choose-${id}`, ...(opts.hint ? { 'aria-describedby': hintId } : {}) },
      h('legend', {}, legend),
      h(
        'div',
        { class: opts.cards ? 'wp-rcr__cards' : 'wp-rcr__options' },
        ...values.map(({ value, label, extra }) => {
          const input = h('input', { type: 'radio', name: `rcr-${id}`, value });
          input.checked = value === current;
          input.addEventListener('change', () => {
            if (input.checked) pick(value);
          });
          return h('label', { class: opts.cards ? 'wp-rcr__card' : 'wp-rcr__option' }, extra ?? null, h('span', { class: 'wp-rcr__choice' }, input, h('span', {}, label)));
        })
      ),
      opts.hint ? h('p', { class: 'wp-rcr__hint', id: hintId }, opts.hint) : null
    ) as HTMLFieldSetElement;
  };
  type Key = keyof typeof CHOICES;
  /** One of the race's own choices, labelled with the messages `setting.<id>` and `<id>.<value>`. */
  const choice = (id: Key, extra?: (value: string) => Element | null, cards = false, hint = true) =>
    radios(
      id,
      t(`setting.${id}`),
      CHOICES[id].map((v) => ({ value: String(v), label: t(`${id}.${v}`), extra: extra?.(String(v)) ?? null })),
      String(setup()[id]),
      (value) => update({ [id]: CHOICES[id].find((v) => String(v) === value) } as Partial<Setup>),
      { cards, ...(hint && HINTS.has(id) ? { hint: id === 'track' ? `${t('setting.track.hint')} ${t('setting.track.cut')}` : t(`setting.${id}.hint`) } : {}) }
    );
  const button = (testid: string, label: string, run: () => void, primary = false) => {
    const b = h('button', { type: 'button', class: primary ? 'wp-rcr__primary' : 'wp-rcr__tool', 'data-testid': testid }, label);
    b.addEventListener('click', run);
    return b;
  };
  const head = (title: string) => h('div', { class: 'wp-rcr__head' }, button('menu-back', t('menu.back'), () => show('home', true)), h('h2', { tabindex: '-1' }, title));

  const home = () => {
    const best = stats().tracks;
    const pictures: [HTMLElement, string][] = [];
    const tracks = choice(
      'track',
      (id) => {
        const box = h('span', { class: 'wp-rcr__picture' });
        pictures.push([box, id]);
        const b = best[id];
        return h('span', { class: 'wp-rcr__cardtop' }, box, b ? h('span', { class: 'wp-rcr__bestlap' }, t('menu.best', { time: time(b.best) })) : null);
      },
      true
    );
    const summary = h('p', { class: 'wp-rcr__summary', 'data-testid': 'menu-summary' });
    refresh = () => {
      const s = setup();
      summary.textContent = [t(`car.${s.car}.name`), t(`laps.${s.laps}`), ...(s.mode === 'race' ? [`${t(`opponents.${s.opponents}`)} (${t(`difficulty.${s.difficulty}`)})`] : [])].join(' · ');
    };
    const go = h('button', { type: 'submit', class: 'wp-rcr__primary', 'data-testid': 'start' }, t('ready.start'));
    el.append(
      choice('mode'),
      h('div', { class: 'wp-rcr__tools' }, button('menu-garage', t('menu.garage'), () => show('garage', true)), button('menu-options', t('menu.options'), () => show('options', true)), button('menu-stats', t('menu.stats'), () => show('stats', true))),
      tracks,
      h('div', { class: 'wp-rcr__bar' }, go, summary)
    );
    // The pictures come one after the other, so the menu itself is there at once also on a slow phone.
    const draw = () => {
      const next = pictures.shift();
      if (!next) return;
      next[0].append(drawPreview(next[1]));
      drawing = setTimeout(draw, 0);
    };
    drawing = setTimeout(draw, 0);
  };

  const garage = () => {
    el.append(
      head(t('menu.garage')),
      choice('car', (car) => {
        const name = car as Setup['car'];
        return h('span', { class: 'wp-rcr__picture wp-rcr__picture--car' }, carIcon(name, tone(CAR_COLOURS[name], 1)));
      }, true),
      choice('tyres'),
      choice('gearing'),
      choice('weight')
    );
  };

  const options = () => {
    // What each booster does, with the picture it is shown by in the race.
    const about = h('details', { class: 'wp-rcr__about', 'data-testid': 'about-boosters' }, h('summary', {}, t('boosters.about')), h('ul', {}, ...BOOSTERS.map((k) => h('li', {}, boosterIcon(k), h('span', {}, h('strong', {}, t(`booster.${k}`)), ` – ${t(`booster.${k}.about`)}`))), h('li', {}, draftIcon(), h('span', {}, h('strong', {}, t('hud.draft')), ` – ${t('boosters.draft')}`))));
    const race = [choice('opponents'), choice('difficulty'), choice('boosters'), about];
    const auto = h('input', { type: 'checkbox', 'data-testid': 'auto-throttle', 'aria-describedby': 'rcr-hint-auto' });
    auto.checked = setup().autoThrottle;
    auto.addEventListener('change', () => update({ autoThrottle: auto.checked }));
    el.append(
      head(t('menu.options')),
      ...(setup().mode === 'race' ? race : []),
      choice('laps'),
      h('div', { class: 'wp-rcr__field' }, h('label', { class: 'wp-rcr__option' }, h('span', { class: 'wp-rcr__choice' }, auto, h('span', {}, t('setting.autoThrottle')))), h('p', { class: 'wp-rcr__hint', id: 'rcr-hint-auto' }, t('setting.autoThrottle.hint'))),
      ...display.map((d) => radios(d.id, d.legend, d.values, d.get(), d.set))
    );
  };

  const results = () => {
    const s = stats();
    const date = new Intl.DateTimeFormat(t.locale, { dateStyle: 'medium' });
    el.append(head(t('menu.stats')));
    const driven = RACE_TRACK_IDS.filter((id) => s.tracks[id]);
    if (!driven.length && !s.latest.length) {
      el.append(h('p', { 'data-testid': 'stats-empty' }, t('stats.empty')));
      return;
    }
    const table = (testid: string, caption: string, heads: readonly string[], rows: readonly (readonly string[])[]) =>
      h(
        'div',
        { class: 'wp-rcr__scroll', tabindex: '0', role: 'group', 'aria-label': caption },
        h(
          'table',
          { 'data-testid': testid },
          h('caption', {}, caption),
          h('thead', {}, h('tr', {}, ...heads.map((x) => h('th', { scope: 'col' }, x)))),
          h('tbody', {}, ...rows.map(([first, ...rest]) => h('tr', {}, h('th', { scope: 'row' }, first ?? ''), ...rest.map((x) => h('td', {}, x)))))
        )
      );
    const name = (id: string) => (RACE_TRACK_IDS.includes(id) ? t(`track.${id}`) : '–');
    el.append(
      table(
        'stats-tracks',
        t('stats.tracks'),
        [t('setting.track'), t('stats.best'), t('stats.runs'), t('stats.wins')],
        driven.map((id) => {
          const x = s.tracks[id]!;
          return [name(id), `${time(x.best)} (${t(`car.${x.bestCar}.name`)})`, String(x.runs), x.races ? `${x.wins}/${x.races}` : '–'];
        })
      ),
      table(
        'stats-latest',
        t('stats.latest'),
        [t('setting.track'), t('stats.best'), t('stats.place'), t('stats.total'), t('setting.laps'), t('stats.date')],
        s.latest.map((r) => [name(r.track), time(r.best), r.place === undefined ? t('mode.time') : `${r.place}/${r.cars}`, time(r.ticks), String(r.laps), date.format(new Date(r.at))])
      ),
      h('p', { class: 'wp-rcr__hint' }, t('stats.note'))
    );
    const ask = h('div', { class: 'wp-rcr__tools' });
    const first = () => {
      clear(ask);
      ask.append(button('stats-clear', t('stats.clear'), () => {
        clear(ask);
        const keep = button('stats-keep', t('stats.keep'), () => {
          first();
          ask.querySelector('button')?.focus();
        });
        ask.append(h('p', { role: 'alert' }, t('stats.sure')), keep, button('stats-delete', t('stats.delete'), () => {
          clearStats();
          show('stats', true);
        }));
        keep.focus();
      }));
    };
    first();
    el.append(ask);
  };

  function show(next: Page, focus = false): void {
    const from = page;
    clearTimeout(drawing);
    page = next;
    refresh = () => undefined;
    clear(el);
    ({ home, garage, options, stats: results })[next]();
    refresh();
    if (!focus) return;
    if (next === 'home') (el.querySelector<HTMLElement>(`[data-testid="menu-${from}"]`) ?? el.querySelector<HTMLElement>('input:checked'))?.focus();
    else {
      const title = el.querySelector<HTMLElement>('h2');
      title?.focus();
      title?.scrollIntoView?.({ block: 'nearest' });
    }
  }

  const hide = () => {
    clearTimeout(drawing);
    clear(el);
  };
  return { el, show, hide };
}

/** Choices with an explanation (`setting.<id>.hint`). */
const HINTS: ReadonlySet<string> = new Set(['track', 'difficulty', 'boosters', 'car', 'tyres', 'gearing', 'weight']);
