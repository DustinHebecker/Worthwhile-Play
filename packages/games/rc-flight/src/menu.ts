/** The start menu (owner's hint from RC-Racer): first page place and mode, behind it aircraft and settings. Plain form controls. */
import type { Translator } from '@wp/game-core';
import { clear, h } from '@wp/ui';
import { ASSISTS } from './physics';
import { figurePicture, placePicture, planePicture } from './preview';
import { PLANE_IDS, planeOf } from './planes';
import { BASE, FIGURES } from './figures';
import { SKILLS } from './pilot';
import { MODES, PLACE_IDS, placeOf, RIVAL_COUNTS } from './rules';
import { bestOf, bestShow, type Best, type Setup } from './setup';

/** A choice that belongs to the device, not to the flight. */
export interface DisplayChoice {
  readonly id: string;
  readonly legend: string;
  readonly values: readonly { readonly value: string; readonly label: string }[];
  readonly get: () => string;
  readonly set: (value: string) => void;
}
export interface MenuOptions {
  readonly t: Translator;
  readonly setup: () => Setup;
  readonly change: (next: Setup) => void;
  readonly start: () => void;
  readonly best: () => Best;
  readonly display: readonly DisplayChoice[];
  readonly time: (ticks: number) => string;
}
export type Page = 'home' | 'planes' | 'options' | 'figures';
export interface Menu {
  readonly el: HTMLFormElement;
  show(page?: Page): void;
}

export function createMenu(o: MenuOptions): Menu {
  const { t } = o;
  const el = h('form', { class: 'wp-rcf__menu', 'data-testid': 'menu' });
  el.addEventListener('submit', (e) => {
    e.preventDefault();
    o.start();
  });
  let page: Page = 'home';
  el.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || page === 'home') return;
    e.stopPropagation();
    back();
  });

  /** Radio cards: arrows choose, Enter starts. */
  const cards = (id: string, legend: string, values: readonly { readonly value: string; readonly title: string; readonly about?: string; readonly picture?: Node }[], now: string, pick: (v: string) => void, small = false): HTMLElement => {
    const box = h('fieldset', { class: `wp-rcf__choices${small ? ' is-small' : ''}`, 'data-testid': `choose-${id}` }, h('legend', {}, legend));
    for (const v of values) {
      const input = h('input', { type: 'radio', name: `rcf-${id}`, value: v.value });
      input.checked = v.value === now;
      input.addEventListener('change', () => pick(v.value));
      const picture = v.picture ? h('span', { class: 'wp-rcf__picture' }) : null;
      if (picture && v.picture) picture.append(v.picture);
      box.append(h('label', { class: 'wp-rcf__choice' }, picture, h('span', { class: 'wp-rcf__label' }, input, h('span', {}, h('strong', {}, v.title), v.about ? h('small', {}, v.about) : null))));
    }
    return box;
  };
  const go = (to: Page, label: string, now: string) => {
    const b = h('button', { type: 'button', class: 'wp-rcf__tool wp-rcf__sub', 'data-testid': `menu-${to}` }, h('strong', {}, label), h('small', {}, now));
    b.addEventListener('click', () => {
      show(to);
      el.querySelector<HTMLElement>('input:checked, [data-testid="menu-back"]')?.focus();
    });
    return b;
  };
  const back = () => {
    const from = page;
    show('home');
    el.querySelector<HTMLElement>(`[data-testid="menu-${from}"]`)?.focus();
  };
  const helped = () => {
    const b = h('button', { type: 'button', class: 'wp-rcf__tool', 'data-testid': 'use-helped' }, t('menu.useHelped'));
    b.addEventListener('click', () => {
      o.change({ ...o.setup(), assist: 'helped' });
      show();
      el.querySelector<HTMLElement>('[data-testid="start"]')?.focus();
    });
    return b;
  };
  const figureItem = (f: (typeof FIGURES)[number]) => {
    const picture = h('span', { class: 'wp-rcf__way' });
    picture.append(figurePicture(f));
    return h('li', {}, picture, h('span', {}, h('strong', {}, t('figure.line', { name: t(`figure.${f}`), points: BASE[f] })), h('small', {}, t(`how.${f}`))));
  };
  const startButton = () => h('button', { type: 'submit', class: 'wp-rcf__primary', 'data-testid': 'start', 'data-autofocus': '' }, t('menu.start'));

  function show(next: Page = 'home'): void {
    page = next;
    clear(el);
    const s = o.setup();
    const set = (part: Partial<Setup>) => o.change({ ...o.setup(), ...part });
    if (page === 'home') {
      const { mode, assist } = s;
      const [time, points] = [bestOf(o.best(), s), bestShow(o.best(), s.place)];
      const best = mode === 'free' ? '' : mode === 'stunt' ? (points === null ? t('menu.noPoints') : t('menu.points', { points })) : time === null ? t('menu.noBest') : t('menu.best', { time: o.time(time) });
      const again = (id: string, value: string) => {
        show();
        el.querySelector<HTMLElement>(`input[name="rcf-${id}"][value="${value}"]`)?.focus();
      };
      // Race and stunt flying bring a line of their own.
      const extra =
        mode === 'race'
          ? h('div', { class: 'wp-rcf__extra' }, cards('rivals', t('menu.rivals'), RIVAL_COUNTS.map((n) => ({ value: String(n), title: String(n) })), String(s.rivals), (n) => set({ rivals: Number(n) }), true), cards('skill', t('menu.skill'), SKILLS.map((k) => ({ value: k, title: t(`difficulty.${k}`) })), s.skill, (k) => set({ skill: k as Setup['skill'] }), true))
          : mode === 'stunt' && assist === 'steady'
            ? h('div', { class: 'wp-rcf__extra', 'data-testid': 'stunt-help' }, h('p', {}, t('menu.stuntHelp')), helped())
            : null;
      const parts = [
        cards('mode', t('menu.mode'), MODES.map((m) => ({ value: m, title: t(`mode.${m}`), about: t(`mode.${m}.about`) })), s.mode, (mode) => {
          set({ mode: mode as Setup['mode'] });
          again('mode', mode);
        }),
        extra,
        cards('place', t('menu.place'), PLACE_IDS.map((p) => ({ value: p, title: t(`place.${p}`), about: t(`place.${p}.about`), picture: placePicture(placeOf(p)) })), s.place, (place) => {
          set({ place: place as Setup['place'] });
          again('place', place);
        }),
        h('div', { class: 'wp-rcf__subs' }, go('planes', t('menu.plane'), t(`plane.${s.plane}`)), go('options', t('menu.options'), `${t('menu.assist')}: ${t(`assist.${s.assist}`)}`), mode === 'stunt' ? go('figures', t('menu.figures'), t('menu.figures.about')) : null),
        best ? h('p', { class: 'wp-rcf__best', 'data-testid': 'menu-best' }, best) : null,
        startButton(),
        h('p', { class: 'wp-rcf__honest' }, t('menu.honest'))
      ];
      el.append(...parts.filter((x) => x !== null));
      return;
    }
    const backButton = h('button', { type: 'button', class: 'wp-rcf__tool', 'data-testid': 'menu-back' }, t('menu.back'));
    backButton.addEventListener('click', back);
    if (page === 'planes')
      el.append(cards('plane', t('menu.plane'), PLANE_IDS.map((p) => ({ value: p, title: t(`plane.${p}`), about: t(`plane.${p}.about`), picture: planePicture(planeOf(p)) })), s.plane, (plane) => set({ plane: plane as Setup['plane'] })));
    else if (page === 'figures')
      el.append(
        h('h2', {}, t('menu.figures')),
        h('ul', { class: 'wp-rcf__figures', 'data-testid': 'figure-list' }, ...FIGURES.map((f) => figureItem(f))),
        h('p', {}, t('how.points'))
      );
    else {
      el.append(cards('assist', t('menu.assist'), ASSISTS.map((a) => ({ value: a, title: t(`assist.${a}`), about: t(`assist.${a}.about`) })), s.assist, (assist) => set({ assist: assist as Setup['assist'] })));
      for (const d of o.display) el.append(cards(d.id, d.legend, d.values.map((v) => ({ value: v.value, title: v.label })), d.get(), d.set, true));
      el.append(h('p', { class: 'wp-rcf__honest' }, t('menu.gamepad')));
    }
    el.append(h('div', { class: 'wp-rcf__tools' }, backButton, startButton()));
  }
  return { el, show };
}
