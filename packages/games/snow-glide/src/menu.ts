/** Start menu: the slope and the kind of run on the first page, everything else on pages of its own. */
import type { Translator } from '@wp/game-core';
import { clear, h } from '@wp/ui';
import { FIGURE_IDS } from './figures';
import { GEAR_IDS } from './gear';
import { figurePicture, gearPicture, slopePicture } from './pictures';
import { MOUNTAIN_IDS } from './mountains';
import { LEVELS } from './race';
import { HELPS, MODES } from './rules';
import { TRICKS, trickPicture } from './tricks';
import { bestOf, type Best, type Setup } from './setup';

export interface DisplayChoice {
  readonly id: string;
  readonly legend: string;
  readonly values: readonly { readonly value: string; readonly label: string }[];
  get(): string;
  set(value: string): void;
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
type Page = 'main' | 'figure' | 'tricks' | 'settings';

export function createMenu(o: MenuOptions): { readonly el: HTMLElement; show(): void } {
  const { t } = o;
  const el = h('div', { class: 'wp-sg__menu', 'data-testid': 'menu' });
  let serial = 0;
  const choice = (id: string, legend: string, values: readonly { value: string; label: string; about?: string; picture?: Element }[], now: string, set: (v: string) => void) => {
    const name = `wp-sg-${id}-${++serial}`;
    const box = h('fieldset', { class: `wp-sg__choices is-${id}`, 'data-testid': `choose-${id}` }, h('legend', {}, legend));
    for (const v of values) {
      const input = h('input', { type: 'radio', name, value: v.value, checked: v.value === now });
      input.addEventListener('change', () => input.checked && set(v.value));
      const text = h('span', {}, h('strong', {}, v.label), v.about ? h('small', {}, v.about) : null);
      box.append(h('label', { class: 'wp-sg__choice' }, v.picture ? h('span', { class: 'wp-sg__picture' }, v.picture) : null, h('span', { class: 'wp-sg__label' }, input, text)));
    }
    return box;
  };
  const button = (testid: string, label: string, run: () => void, cls = 'wp-sg__tool') => {
    const b = h('button', { type: 'button', class: cls, 'data-testid': testid }, label);
    b.addEventListener('click', run);
    return b;
  };
  const open = (page: Page, focus?: string) => {
    clear(el);
    const s = o.setup();
    const set = (part: Partial<Setup>) => o.change({ ...o.setup(), ...part });
    if (page === 'main') {
      const best = h('p', { class: 'wp-sg__best', 'data-testid': 'best' });
      const about = h('p', { class: 'wp-sg__told', 'data-testid': 'about-mountain', 'aria-live': 'polite' });
      const level = choice('level', t('option.level'), LEVELS.map((value) => ({ value, label: t(`level.${value}`), about: t(`level.${value}.about`) })), s.level, (v) => set({ level: v as Setup['level'] }));
      const tell = () => {
        const now = o.setup();
        level.hidden = now.mode !== 'race';
        about.textContent = t(`mountain.${now.mountain}.about`);
        const time = bestOf(o.best(), now);
        best.textContent = now.mode === 'timed' && time !== null ? t('menu.best', { time: o.time(time) }) : '';
      };
      tell();
      el.append(
        choice('mountain', t('menu.mountain'), MOUNTAIN_IDS.map((value) => ({ value, label: t(`mountain.${value}`), picture: slopePicture(value) })), s.mountain, (v) => {
          set({ mountain: v as Setup['mountain'] });
          tell();
        }),
        about,
        choice('mode', t('menu.mode'), MODES.map((value) => ({ value, label: t(`mode.${value}`), about: t(`mode.${value}.about`) })), s.mode, (v) => {
          set({ mode: v as Setup['mode'] });
          tell();
        }),
        level,
        best,
        h('div', { class: 'wp-sg__tools' }, button('start', t('menu.start'), o.start, 'wp-sg__primary'), button('menu-figure', t('menu.figure'), () => open('figure', 'menu-back')), button('menu-tricks', t('menu.tricks'), () => open('tricks', 'menu-back')), button('menu-settings', t('menu.settings'), () => open('settings', 'menu-back')))
      );
    } else {
      el.append(button('menu-back', t('menu.back'), () => open('main', `menu-${page}`)));
      if (page === 'figure')
        el.append(
          choice('figure', t('option.figure'), FIGURE_IDS.map((value) => ({ value, label: t(`figure.${value}`), picture: figurePicture(value) })), s.figure, (v) => set({ figure: v as Setup['figure'] })),
          choice('gear', t('option.gear'), GEAR_IDS.map((value) => ({ value, label: t(`gear.${value}`), about: t(`gear.${value}.about`), picture: gearPicture(value) })), s.gear, (v) => set({ gear: v as Setup['gear'] }))
        );
      else if (page === 'tricks') {
        const list = h('ul', { class: 'wp-sg__tricks', 'aria-label': t('menu.tricks') });
        for (const id of TRICKS) list.append(h('li', {}, h('span', { class: 'wp-sg__picture' }, trickPicture(id)), h('span', {}, h('strong', {}, t(`trick.${id}`)), h('small', {}, t(`trick.${id}.how`)))));
        el.append(h('p', {}, t('menu.tricks.about')), list);
      } else {
        el.append(choice('help', t('option.help'), HELPS.map((value) => ({ value, label: t(`help.${value}`), about: t(`help.${value}.about`) })), s.help, (v) => set({ help: v as Setup['help'] })));
        for (const d of o.display) el.append(choice(d.id, d.legend, d.values, d.get(), (v) => d.set(v)));
      }
    }
    if (focus) el.querySelector<HTMLElement>(`[data-testid="${focus}"]`)?.focus();
  };
  return { el, show: () => open('main') };
}
