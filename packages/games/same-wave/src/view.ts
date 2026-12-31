import type { GameContext, GameInstance } from '@wp/game-core';
import { createHandover, createPeek, createPeopleEditor, seatNames, type Peek } from '@wp/party';
import { clear, h } from '@wp/ui';
import { scalesFor } from './content';
import { closeness, current, giverOf, isLast, looked, MAX_PEOPLE, MIN_PEOPLE, next, place, PLACES, readChoices, readUsed, setup, start, swap, turnsInAll, uncover, type BetweenState, type Ends } from './rules';
import './styles.css';

/** Remembered on this device: the choices of the last game, and the scales dealt lately. */
const CHOICES = 'choices';
const USED = 'used';

/** What is open beside the saved state. Never saved: a reload leads back to the handover or the table. */
type Look = { readonly at: 'cover' } | { readonly at: 'open' } | { readonly at: 'again'; readonly open: boolean };

export function createBetween(context: GameContext): GameInstance<BetweenState> {
  const { t, root, preferences } = context;
  let state!: BetweenState;
  let initial!: BetweenState;
  let look: Look = { at: 'cover' };
  const el = h('div', { class: 'wp-between' });
  root.append(el);

  const giver = (n = state.turns.length - 1) => state.names[giverOf(state, n)] as string;
  const button = (id: string, label: string, act: () => void, cls = '') => {
    const b = h('button', { type: 'button', class: cls, 'data-testid': id }, label);
    b.addEventListener('click', act);
    return b;
  };
  const heading = (text: string) => h('h2', { tabindex: '-1' }, text);
  const save = (to: BetweenState) => {
    state = to;
    context.requestSave();
  };
  const deal = (to: BetweenState) => {
    save(to);
    preferences?.set(USED, [...to.used]);
  };
  const go = (to: BetweenState, at: Look = { at: 'cover' }) => {
    if (to !== state) deal(to);
    look = at;
    render(true);
  };

  function setupScreen(): Node[] {
    const check = (id: 'twice' | 'easy') => {
      const input = h('input', { type: 'checkbox', checked: state[id], 'data-testid': id });
      input.addEventListener('change', () => {
        save({ ...state, [id]: input.checked });
        preferences?.set(CHOICES, { twice: state.twice, easy: state.easy });
      });
      return h('label', { class: 'between__option' }, input, h('span', {}, t(id)));
    };
    const people = createPeopleEditor({ t, min: MIN_PEOPLE, max: MAX_PEOPLE, names: state.names, change: (names) => {
      save({ ...state, names });
      context.people?.set(names);
    } });
    const begin = button('start', t('start'), () => go(start(state, scalesFor(t.locale))), 'primary wp-party__big');
    // Everything is there from the last time: whoever opens the game can start at once (and no keyboard covers the screen).
    begin.setAttribute('data-autofocus', '');
    return [people.el, check('easy'), check('twice'), begin];
  }

  /**
   * The row of slats between the two opposites, from the start side of the writing to its end. Only what is passed in is in
   * the page: `mark` is given to the person who may see it, and to all when it is uncovered.
   */
  function row(ends: Ends, o: { mark?: number; guess?: number }): HTMLElement {
    const tag = (at: number, cls: string, text: string) => h('span', { class: `between__tag ${cls}`, style: `--at:${at}` }, text);
    const same = o.mark !== undefined && o.mark === o.guess;
    return h('div', { class: 'between__scale' },
      h('div', { class: 'between__ends' }, h('span', {}, ends.low), h('span', {}, ends.high)),
      o.mark === undefined ? null : tag(o.mark, 'is-mark', same ? t('both') : t('mark')),
      h('div', { class: 'between__slats', 'aria-hidden': 'true' }, ...Array.from({ length: PLACES }, (_, i) => {
        const d = o.mark === undefined ? PLACES : Math.abs(i - o.mark);
        return h('span', { class: `between__slat${i === o.guess ? ' is-guess' : ''}${d === 0 ? ' is-mark' : ''}`, style: `--tall:${d <= 2 ? 100 - d * 20 : 38}%` });
      })),
      o.guess === undefined || same ? null : tag(o.guess, 'is-guess', t('you')),
      ...[o.mark, o.guess].map((at, i) => (at === undefined ? null : h('p', { class: 'sr-only' }, `${t(i ? 'you' : 'mark')}: ${where(ends, at)}`))));
  }
  const where = (ends: Ends, at: number) => t('at', { n: at + 1, m: PLACES, low: ends.low });
  const step = () => h('p', { class: 'between__step', 'data-testid': 'step' }, t('turn', { n: state.turns.length, m: turnsInAll(state) }));

  /** The person who names something looks at the mark; `other` offers a swap. */
  function lookScreen(o: { open: boolean; onOpen: () => void; done: () => void; other: boolean }): Node {
    if (!o.open) return createHandover({ t, name: giver(), open: o.onOpen });
    const status = h('p', { class: 'wp-party__hint', role: 'status' });
    const makePeek = (): Peek => createPeek({ t, secret: () => {
      const { ends, mark } = current(state);
      return row(ends, { mark });
    }, onSeen: () => {
      done.classList.add('primary');
      status.textContent = '';
    } });
    let peek = makePeek();
    const done = button('looked', t('party.done'), () => {
      if (peek.seen()) o.done();
      else status.textContent = t('party.lookFirst');
    }, 'wp-party__big');
    const other = o.other ? button('swap', t('swap'), () => {
      deal(swap(state, scalesFor(t.locale)));
      const fresh = makePeek();
      peek.el.replaceWith(fresh.el);
      peek = fresh;
      done.classList.remove('primary');
      status.textContent = t('swapped');
    }) : null;
    return h('section', { class: 'wp-party__pass' }, heading(giver()), h('p', {}, t('look.how')), peek.el, other, status, done);
  }

  const lookPhase = (): Node[] => [step(), lookScreen({ open: look.at === 'open', other: true, onOpen: () => go(state, { at: 'open' }), done: () => go(looked(state)) })];

  function placePhase(): Node[] {
    if (look.at === 'again') return [step(), lookScreen({ open: look.open, other: false, onOpen: () => go(state, { at: 'again', open: true }), done: () => go(state) }), button('back', t('back'), () => go(state))];
    const { ends } = current(state);
    const slider = h('input', { type: 'range', min: 0, max: PLACES - 1, step: 1, 'data-testid': 'slider', 'aria-label': t('slider', { low: ends.low, high: ends.high }) });
    const picture = h('div', {});
    const paint = () => {
      const { guess } = current(state);
      slider.value = String(guess);
      slider.setAttribute('aria-valuetext', where(ends, guess));
      picture.replaceChildren(row(ends, { guess }));
    };
    const put = (guess: number) => {
      const to = place(state, guess);
      if (to !== state) save(to);
      paint();
    };
    slider.addEventListener('input', () => put(Number(slider.value)));
    const nudge = (id: string, label: string, by: number) => {
      const forward = (by > 0) === (t.direction === 'ltr');
      const b = h('button', { type: 'button', 'aria-label': label, 'data-testid': id }, h('span', { 'aria-hidden': 'true' }, forward ? '→' : '←'));
      b.addEventListener('click', () => put(current(state).guess + by));
      return b;
    };
    paint();
    return [step(), h('section', { class: 'between__table', 'data-testid': 'table' }, h('p', { class: 'between__rule' }, t('place.how', { name: giver() })), heading(t('place')), picture,
      h('div', { class: 'between__move' }, slider, nudge('to-low', t('toLow', { low: ends.low }), -1), nudge('to-high', t('toHigh', { high: ends.high }), 1)),
      h('p', { class: 'between__rule' }, t('place.others')), button('uncover', t('uncover'), () => go(uncover(state)), 'primary wp-party__big')),
      button('again', t('again', { name: giver() }), () => go(state, { at: 'again', open: false }))];
  }

  function shownPhase(): Node[] {
    const turn = current(state);
    const last = isLast(state);
    return [step(), h('section', { class: 'between__table', 'data-testid': 'shown' }, heading(t(`close.${closeness(turn)}`)), row(turn.ends, turn), h('p', { class: 'between__rule' }, t('talk', { name: giver() })),
      button('next', last ? t('last') : t('next', { name: giver(state.turns.length) }), () => {
        go(next(state, scalesFor(t.locale)));
        if (last) context.finished({ outcome: 'completed' });
      }, 'primary wp-party__big'))];
  }

  const endPhase = (): Node[] => [h('section', { class: 'between__table', 'data-testid': 'end' }, heading(t('end')), h('p', { class: 'between__rule' }, t('end.how')),
    h('ol', { class: 'between__all' }, ...state.turns.map((turn, i) => h('li', {}, h('p', {}, h('strong', {}, giver(i)), ` · ${t(`close.${closeness(turn)}`)}`), row(turn.ends, turn)))))];

  function render(focus = false): void {
    clear(el);
    el.append(...{ setup: setupScreen, look: lookPhase, place: placePhase, shown: shownPhase, end: endPhase }[state.phase]());
    if (!focus) return;
    // Below the page's header a phone shows half a screen: bring the game to the top, for whoever takes the device next.
    el.scrollIntoView?.({ block: 'start' });
    (el.querySelector<HTMLElement>('[data-testid="peek"], [data-testid="i-am"]') ?? el.querySelector<HTMLElement>('h2'))?.focus({ preventScroll: true });
  }
  const open = (to: BetweenState) => {
    state = to;
    look = { at: 'cover' };
    render();
  };

  return {
    newGame({ seed }) {
      const names = seatNames(context.people?.get(), MIN_PEOPLE, MAX_PEOPLE, (n) => t('party.player', { n }));
      initial = setup(seed, names, readChoices(preferences?.get(CHOICES)), readUsed(preferences?.get(USED)));
      open(initial);
    },
    restore(saved) {
      // "From the start" of a restored game is its table before dealing.
      initial = { ...saved, phase: 'setup', turns: [] };
      open(saved);
    },
    serialize: () => state,
    // Whatever was open is covered when the page goes to the background; the next look starts at the handover.
    pause() {
      if (look.at !== 'cover') open(state);
    },
    resume() {},
    reset: () => open(initial),
    dispose() {
      el.remove();
    }
  };
}
