/** The start menu (owner's hint from RC-Racer): first page place and mode, behind it aircraft and settings. Plain form controls. */
import type { Translator } from '@wp/game-core';
import { clear, h } from '@wp/ui';
import type { Assist } from './physics';
import type { PlaceId } from './rules';
import { figurePicture, placePicture, planePicture } from './preview';
import { CLASSES, classOf, PLANE_IDS, planeOf, planesAt, type PlaneClass } from './planes';
import { BASE, FIGURES } from './figures';
import { SKILLS } from './pilot';
import { MODES, PLACE_IDS, placeOf, RIVAL_COUNTS } from './rules';
import { TIMES, WEATHERS } from './weather';
import { chosenLine, missionIn, storyPage, type Card, type StoryDesk } from './menu-story';
import { assistOf, assistsFor, bestOf, bestShow, withHelp, type Best, type Setup, flownBy } from './setup';

/** A choice that belongs to the device, not to the flight. */
export interface DisplayChoice {
  readonly id: string;
  readonly legend: string;
  readonly values: readonly { readonly value: string; readonly label: string }[];
  readonly get: () => string;
  readonly set: (value: string) => void;
  /** Only with an aircraft of this class. */
  readonly only?: PlaneClass;
}
export interface MenuOptions {
  readonly t: Translator;
  readonly setup: () => Setup;
  readonly change: (next: Setup) => void;
  readonly start: () => void;
  readonly best: () => Best;
  readonly display: readonly DisplayChoice[];
  readonly time: (ticks: number) => string;
  /** The same in full seconds. */
  readonly clock: (ticks: number) => string;
  readonly story: StoryDesk;
}
/** Pictures of places have hundreds of parts: drawn once and shown as images, so that the menu stays light. */
const pictures = new Map<PlaceId, string>();
const waiting: { readonly id: PlaceId; readonly frame: HTMLElement }[] = [];
let drawing = false;
const put = (id: PlaceId, frame: HTMLElement): void => void frame.append(h('img', { src: pictures.get(id)!, alt: '', width: 320, height: 180, decoding: 'async' }));
/** What a picture needs, in steps of their own: each may take a while on a phone, and between them the menu answers. */
const steps = (id: PlaceId): readonly (() => void)[] => [
  () => void placeOf(id).rock,
  () => void placeOf(id).things,
  () => {
    const svg = placePicture(placeOf(id));
    svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    pictures.set(id, `data:image/svg+xml,${encodeURIComponent(svg.outerHTML)}`);
  }
];
/** What is being drawn, and which of its steps comes next. */
let work: { readonly id: PlaceId; readonly step: number } | null = null;
/** Draws what is waiting, one step at a time; stops when the menu is gone, for example in flight. */
function drawNext(): void {
  drawing = true;
  setTimeout(() => {
    drawing = false;
    while (waiting[0] && !waiting[0].frame.isConnected) waiting.shift();
    const next = waiting[0];
    if (!next || next.frame.closest('[hidden]')) return;
    const todo = steps(next.id);
    const step = work?.id === next.id ? work.step : 0;
    todo[step]!();
    work = { id: next.id, step: step + 1 };
    if (work.step === todo.length) {
      work = null;
      put(next.id, next.frame);
      waiting.shift();
    }
    if (waiting.length) drawNext();
  });
}
/** Fills the frames of place cards: at once with pictures drawn before, else later, the chosen place first. */
function fill(frames: ReadonlyMap<PlaceId, HTMLElement>, chosen: PlaceId): void {
  waiting.length = 0;
  for (const [id, frame] of [...frames].sort(([p], [q]) => Number(q === chosen) - Number(p === chosen))) {
    if (pictures.has(id)) put(id, frame);
    else waiting.push({ id, frame });
  }
  if (waiting.length && !drawing) drawNext();
}

export type Page = 'home' | 'planes' | 'options' | 'figures';
export interface Menu {
  readonly el: HTMLFormElement;
  show(page?: Page): void;
  /** Shows the page anew where something has changed behind it; the focus stays. */
  refresh(): void;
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

  /**
   * Radio cards: arrows choose, Enter starts. `about` belongs to each card but is only heard there; seen is the text of the chosen one, once, in `told`:
   * so a long list stays short.
   */
  const cards = (id: string, legend: string, values: readonly Card[], now: string, pick: (v: string) => void, small = false, told?: HTMLElement, name = id): HTMLElement => {
    const box = h('fieldset', { class: `wp-rcf__choices${small ? ' is-small' : ''}`, 'data-testid': `choose-${id}` }, h('legend', {}, legend));
    const tell = (v: string) => {
      const of = values.find((x) => x.value === v);
      // Lists that share a name share the text, too.
      if (told && of) told.textContent = of.about ?? '';
    };
    tell(now);
    for (const v of values) {
      const input = h('input', { type: 'radio', name: `rcf-${name}`, value: v.value });
      input.checked = v.value === now;
      input.disabled = v.off === true;
      input.addEventListener('change', () => {
        tell(v.value);
        pick(v.value);
      });
      const picture = v.picture ? h('span', { class: 'wp-rcf__picture' }) : null;
      if (picture && v.picture) picture.append(v.picture);
      box.append(h('label', { class: 'wp-rcf__choice' }, picture, h('span', { class: 'wp-rcf__label' }, input, h('span', {}, h('strong', {}, v.title), v.about ? h('small', {}, v.about) : null, v.note ? h('span', { class: 'wp-rcf__state' }, v.note) : null))));
    }
    return box;
  };
  /** Where the text of the chosen card stands; screen readers hear it with the card. */
  const text = (id: string) => h('p', { class: 'wp-rcf__told', 'data-testid': `about-${id}`, 'aria-hidden': 'true' });
  /** Stays in view at the lower edge, however long the page is. */
  const bar = (...parts: HTMLElement[]) => h('div', { class: 'wp-rcf__bar' }, ...parts);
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
  const figureItem = (f: (typeof FIGURES)[number]) => {
    const picture = h('span', { class: 'wp-rcf__way' });
    picture.append(figurePicture(f));
    return h('li', {}, picture, h('span', {}, h('strong', {}, t('figure.line', { name: t(`figure.${f}`), points: BASE[f] })), h('small', {}, t(`how.${f}`))));
  };
  const startButton = (off = false) => h('button', { type: 'submit', class: 'wp-rcf__primary', 'data-testid': 'start', 'data-autofocus': '', disabled: off }, t('menu.start'));

  function show(next: Page = 'home'): void {
    page = next;
    clear(el);
    const { mode } = o.setup();
    // While words and progress of the story are on their way nothing can be started.
    const texts = o.story.texts();
    const ready = mode !== 'story' || texts !== null;
    if (!ready && !o.story.failed()) o.story.load();
    if (mode === 'story' && ready) {
      const mission = missionIn(o.story.progress(), o.setup().mission);
      if (mission !== o.setup().mission) o.change({ ...o.setup(), mission });
    }
    const s = flownBy(o.setup());
    const set = (part: Partial<Setup>) => o.change({ ...o.setup(), ...part });
    if (page === 'home') {
      const [time, points] = [bestOf(o.best(), s), bestShow(o.best(), s)];
      const best = mode === 'free' || mode === 'story' ? '' : mode === 'stunt' ? `${t(`class.${classOf(s.plane)}`)}: ${points === null ? t('menu.noPoints') : t('menu.points', { points })}` : time === null ? t('menu.noBest') : t('menu.best', { time: o.time(time) });
      const again = (id: string, value: string) => {
        show();
        el.querySelector<HTMLElement>(`input[name="rcf-${id}"][value="${value}"]`)?.focus();
      };
      // Race and stunt flying bring a line of their own.
      const extra =
        mode === 'race'
          ? h('div', { class: 'wp-rcf__extra' }, cards('rivals', t('menu.rivals'), RIVAL_COUNTS.map((n) => ({ value: String(n), title: String(n) })), String(s.rivals), (n) => set({ rivals: Number(n) }), true), cards('skill', t('menu.skill'), SKILLS.map((k) => ({ value: k, title: t(`difficulty.${k}`) })), s.skill, (k) => set({ skill: k as Setup['skill'] }), true))
          : null;
      const [modeText, placeText] = [text('mode'), text('place')];
      const frames = new Map<PlaceId, HTMLElement>();
      const frameOf = (id: PlaceId): HTMLElement => {
        const frame = h('span', { class: 'wp-rcf__frame' });
        frames.set(id, frame);
        return frame;
      };
      const placeCards = () => [
        cards('place', t('menu.place'), PLACE_IDS.map((p) => ({ value: p, title: t(`place.${p}`), about: t(`place.${p}.about`), picture: frameOf(p) })), s.place, (place) => {
          set({ place: place as Setup['place'] });
          again('place', place);
        }, false, placeText),
        placeText
      ];
      const parts = [
        cards('mode', t('menu.mode'), MODES.map((m) => ({ value: m, title: t(`mode.${m}`), about: t(`mode.${m}.about`) })), s.mode, (mode) => {
          set({ mode: mode as Setup['mode'] });
          again('mode', mode);
        }, false, modeText),
        modeText,
        extra,
        ...(mode === 'story'
          ? storyPage({ t, desk: o.story, setup: s, cards: (id, legend, values, now, pick) => cards(id, legend, values, now, pick), clock: o.clock, pick: (part, list, value) => {
              set(part);
              again(list, value);
            } })
          : placeCards()),
        mode === 'free'
          ? h('div', { class: 'wp-rcf__extra' },
              cards('time', t('menu.time'), TIMES.map((x) => ({ value: x, title: t(`time.${x}`) })), s.time, (x) => set({ time: x as Setup['time'] }), true),
              cards('weather', t('menu.weather'), WEATHERS.map((x) => ({ value: x, title: t(`weather.${x}`) })), s.weather, (x) => set({ weather: x as Setup['weather'] }), true),
              h('p', { class: 'wp-rcf__honest', 'data-testid': 'yard-about' }, t('menu.yard')))
          : null,
        h('div', { class: 'wp-rcf__assist' },
          cards('assist', t('menu.assist'), assistsFor(mode).map((a) => ({ value: a, title: t(`assist.${a}`) })), assistOf(s), (a) => {
            o.change(withHelp(o.setup(), a as Assist));
            again('assist', a);
          }, true),
          h('p', { class: 'wp-rcf__honest', 'data-testid': 'assist-about' }, t(`assist.${assistOf(s)}.${classOf(s.plane) === 'rotors' ? 'rotor' : 'about'}`))
        ),
        h('div', { class: 'wp-rcf__subs' }, mode === 'story' ? null : go('planes', t('menu.plane'), t(`plane.${s.plane}`)), go('options', t('menu.options'), t('menu.options.about')), mode === 'stunt' ? go('figures', t('menu.figures'), t('menu.figures.about')) : null),
        best ? h('p', { class: 'wp-rcf__best', 'data-testid': 'menu-best' }, best) : null,
        h('p', { class: 'wp-rcf__honest' }, t('menu.honest')),
        bar(...(mode === 'story' && texts ? [chosenLine(texts, s.mission)] : []), startButton(!ready))
      ];
      el.append(...parts.filter((x) => x !== null));
      if (frames.size) fill(frames, s.place);
      return;
    }
    const backButton = h('button', { type: 'button', class: 'wp-rcf__tool', 'data-testid': 'menu-back' }, t('menu.back'));
    backButton.addEventListener('click', back);
    const planeText = page === 'planes' ? text('plane') : null;
    if (planeText) {
      // One choice in two lists: the arrow keys go through both.
      const here = planesAt(s.place);
      const card = (p: (typeof here)[number]) => ({ value: p, title: t(`plane.${p}`), about: `${t(`plane.${p}.about`)} ${t('plane.help', { name: t(`assist.${planeOf(p).help}`) })}`, picture: planePicture(planeOf(p)) });
      const lists = h('div', { class: 'wp-rcf__lists', 'data-testid': 'choose-plane' });
      for (const kind of CLASSES) lists.append(cards(kind, t(`class.${kind}`), here.filter((p) => classOf(p) === kind).map(card), s.plane, (plane) => set({ plane: plane as Setup['plane'] }), false, planeText, 'plane'));
      el.append(lists, h('p', { class: 'wp-rcf__honest', 'data-testid': 'apart' }, t('class.apart')));
      if (here.length < PLANE_IDS.length) el.append(h('p', { class: 'wp-rcf__honest', 'data-testid': 'not-here' }, t('plane.notHere')));
    } else if (page === 'figures')
      el.append(
        h('h2', {}, t('menu.figures')),
        h('ul', { class: 'wp-rcf__figures', 'data-testid': 'figure-list' }, ...FIGURES.map((f) => figureItem(f))),
        h('p', {}, t('how.points')),
        h('p', { 'data-testid': 'how-rotors' }, t('how.rotors', { name: t('assist.manual') }))
      );
    else {
      for (const d of o.display) if (!d.only || d.only === classOf(s.plane)) el.append(cards(d.id, d.legend, d.values.map((v) => ({ value: v.value, title: v.label })), d.get(), d.set, true));
      el.append(h('p', { class: 'wp-rcf__honest' }, t('menu.gamepad')));
    }
    el.append(bar(...(planeText ? [planeText] : []), h('div', { class: 'wp-rcf__tools' }, backButton, startButton())));
  }
  const refresh = () => {
    const a = document.activeElement;
    const mine = a instanceof HTMLElement && el.contains(a) ? a : null;
    const id = mine?.getAttribute('data-testid');
    const where = mine instanceof HTMLInputElement ? `input[name="${mine.name}"]:checked` : id ? `[data-testid="${id}"]` : null;
    show(page);
    if (where) el.querySelector<HTMLElement>(where)?.focus();
  };
  return { el, show, refresh };
}
