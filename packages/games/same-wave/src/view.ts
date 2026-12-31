/** Draws the game and turns presses into steps of the rules. The hidden place is on the page only while it is held or after the uncovering. */
import { normalizeSeed, type GameContext, type GameInstance, type NewGameOptions } from '@wp/game-core';
import { createHandover, createPeek, createPeopleEditor, seatNames, type Peek } from '@wp/party';
import { clear, h } from '@wp/ui';
import { contentFor } from './content';
import { createLine, placeInWords, type Ends } from './line';
import { again, closeTurns, MAX_PEOPLE, MIN_PEOPLE, move, next, nextSeat, ready, seatOf, setup, start, swap, TIMES, totalTurns, uncover, type SameWaveState } from './rules';
import { CHOICES, type ScaleId } from './scales';
import './styles.css';

/** Preferences of this device: scales that were dealt, and the choices of the last start. */
const RECENT = 'recent';
const LAST = 'last';

export function createSameWave(context: GameContext): GameInstance<SameWaveState> {
  const { root, t } = context;
  const el = h('div', { class: 'wp-same-wave' });
  root.append(el);
  let state = setup(0);
  let initial = state;
  /** The person has said "I am Anna", so the device is in the right hands. */
  let inHand = false;
  let peek: Peek | null = null;
  /** Was the end reached here (the host then offers another round), or does an old save show it? */
  let reported = false;
  /** The host's start screen lies over the game: the "New game" that follows wants the set-up. */
  let left = false;

  const player = (n: number) => t('party.player', { n });
  const name = (seat: number) => state.names[seat] as string;
  const ends = (): Ends => contentFor(t.locale)[state.scale as ScaleId];

  /** One step of the rules. Nothing happens on the page when it does not belong here. */
  function step(to: SameWaveState): void {
    if (to === state) return;
    const over = to.phase === 'end' && state.phase !== 'end';
    if (to.phase !== 'guide' || to.turn !== state.turn || state.phase !== 'guide') inHand = false;
    if (to.recent !== state.recent) context.preferences?.set(RECENT, to.recent);
    state = to;
    if (over) reported = true;
    render(true);
    context.requestSave();
    if (over) context.finished({ outcome: 'completed', stats: { turns: totalTurns(state), close: closeTurns(state) } });
  }

  const button = (id: string, text: string, act: () => void, big = true) => {
    const b = h('button', { type: 'button', class: big ? 'primary wp-party__big' : '', 'data-testid': id }, text);
    b.addEventListener('click', act);
    return b;
  };
  const heading = (text: string) => h('h2', { tabindex: '-1', 'data-testid': 'heading' }, text);

  function drawSetup(): HTMLElement {
    const set = (change: Partial<SameWaveState>) => {
      state = { ...state, ...change };
      context.requestSave();
    };
    const people = createPeopleEditor({
      t,
      min: MIN_PEOPLE,
      max: MAX_PEOPLE,
      // A seat without a name shows its number as a placeholder, not as a name somebody typed.
      names: state.names.map((n, i) => (n === player(i + 1) ? '' : n)),
      change: (names) => {
        set({ names });
        who.textContent = names.join(' · ');
      }
    });
    // Beside the start, which stays in reach: whoever does not scroll sees who plays.
    const who = h('p', { class: 'sw-who', 'data-testid': 'who' }, state.names.join(' · '));
    const choice = <T extends string | number>(id: 'times' | 'kinds', values: readonly T[], pick: (v: T) => void) =>
      h('fieldset', { class: 'sw-choice', 'data-testid': id }, h('legend', {}, t(id)), h('div', { class: 'sw-options' }, ...values.map((v) => {
        const input = h('input', { type: 'radio', name: `sw-${id}`, value: v, checked: state[id] === v });
        input.addEventListener('change', () => pick(v));
        return h('label', {}, input, h('span', {}, t(`${id}.${v}`)));
      })));
    const go = button('start', t('start'), () => {
      context.people?.set(state.names.map((n, i) => (n === player(i + 1) ? '' : n)));
      context.preferences?.set(LAST, { times: state.times, kinds: state.kinds });
      step(start(state));
    });
    go.setAttribute('data-autofocus', '');
    return h('section', { class: 'sw-setup' }, people.el, choice('times', TIMES, (times) => set({ times })), choice('kinds', CHOICES, (kinds) => set({ kinds })), h('div', { class: 'sw-go' }, who, go));
  }

  /** The person who knows: first the handover, then the secret while it is held. */
  function drawGuide(): HTMLElement {
    const who = name(seatOf(state));
    if (!inHand) {
      return createHandover({ t, name: who, open: () => {
        inHand = true;
        render(true);
      } });
    }
    const hint = h('p', { class: 'wp-party__hint', role: 'status' });
    const has = button('ready', t('ready'), () => (peek?.seen() ? step(ready(state)) : void (hint.textContent = t('party.lookFirst'))));
    has.classList.remove('primary');
    const other = state.swapped ? null : button('swap', t('swap'), () => step(swap(state)), false);
    if (other) other.disabled = true;
    peek = createPeek({
      t,
      secret: () => {
        const line = createLine(ends());
        line.bird(state.mark as number);
        return h('div', { class: 'sw-secret' }, line.el, h('p', { class: 'sw-words' }, placeInWords(t, ends(), state.mark as number)));
      },
      onSeen: () => {
        has.classList.add('primary');
        hint.textContent = '';
        if (other) other.disabled = false;
      }
    });
    return h('section', { class: 'wp-party__pass' }, heading(who), h('p', {}, t('task')), peek.el, hint, h('div', { class: 'sw-row' }, has, other));
  }

  /** The device lies in the middle: the line and the flag anybody moves. */
  function drawGuess(): HTMLElement {
    const line = createLine(ends());
    const ask = h('div', { class: 'sw-ask', role: 'group' });
    const open = button('uncover', t('uncover'), () => {
      ask.replaceChildren(
        h('p', { id: 'sw-ask', tabindex: '-1' }, t('ask')),
        h('div', { class: 'sw-row' }, button('uncover-yes', t('ask.yes'), () => step(uncover(state))), button('uncover-no', t('ask.no'), () => {
          rest();
          open.focus();
        }, false))
      );
      ask.setAttribute('aria-labelledby', 'sw-ask');
      ask.querySelector<HTMLElement>('p')?.focus();
      ask.scrollIntoView?.({ block: 'nearest' });
    });
    const rest = () => {
      ask.removeAttribute('aria-labelledby');
      ask.replaceChildren(open);
    };
    rest();
    const words = h('p', { class: 'sw-words', 'data-testid': 'flag-place' }, placeInWords(t, ends(), state.place));
    line.flag(state.place, {
      label: t('flag', { a: ends()[0], b: ends()[1] }),
      say: (place) => t('flag.value', { place: placeInWords(t, ends(), place), n: place }),
      move: (place) => {
        const to = move(state, place);
        if (to === state) return;
        state = to;
        words.textContent = placeInWords(t, ends(), state.place);
        // Whoever moves the flag has not agreed yet.
        if (!open.isConnected) rest();
        context.requestSave();
      }
    });
    return h('section', { class: 'wp-party__pass sw-table' }, heading(t('guess')), h('p', {}, t('guess.text', { name: name(seatOf(state)) })), line.el, words, ask);
  }

  function drawShown(): HTMLElement {
    const line = createLine(ends());
    line.bird(state.mark as number);
    line.flag(state.place);
    const after = nextSeat(state);
    const place = (key: string, at: number) => h('p', { 'data-testid': key }, t(key, { place: placeInWords(t, ends(), at) }));
    const title = heading(t(`close.${state.results.at(-1)}`));
    const words = h('div', { class: 'sw-both', id: 'sw-both' }, place('shown.bird', state.mark as number), place('shown.flag', state.place));
    title.setAttribute('aria-describedby', 'sw-both');
    return h('section', { class: 'wp-party__pass sw-table' }, title, line.el, words, button('next', after === null ? t('finish') : t('next', { name: name(after) }), () => step(next(state))));
  }

  function drawEnd(): HTMLElement {
    const n = closeTurns(state);
    const total = totalTurns(state);
    return h(
      'section',
      { class: 'wp-party__pass', 'data-testid': 'end' },
      heading(t(n * 2 >= total ? 'end.many' : 'end.few')),
      h('p', { class: 'sw-words' }, t('end.count', { n, total })),
      // At a fresh end the host asks what comes next; an end from a save asks here.
      reported ? null : button('again', t('again'), () => step(again(state, normalizeSeed(state.rng))))
    );
  }

  const DRAW = { setup: drawSetup, guide: drawGuide, guess: drawGuess, shown: drawShown, end: drawEnd };
  function render(focus = false): void {
    peek = null;
    clear(el);
    el.dataset.phase = state.phase;
    el.append(DRAW[state.phase]());
    if (focus) (el.querySelector<HTMLElement>('[data-testid="peek"], .sw-range') ?? el.querySelector('h2'))?.focus({ preventScroll: true });
    // The whole screen of the game, not only what has the focus; nothing moves when it is in sight already.
    if (focus) el.scrollIntoView?.({ block: 'nearest' });
  }

  function begin(to: SameWaveState): void {
    inHand = false;
    reported = false;
    left = false;
    state = initial = to;
    if (to.phase !== 'setup') context.preferences?.set(RECENT, to.recent);
    render();
  }

  return {
    newGame(options: NewGameOptions) {
      // "Another round" on the host's finished screen: the same people go on at once.
      if (options.begin && reported && !left) return begin(again(state, options.seed));
      const last = context.preferences?.get(LAST) as { times?: unknown; kinds?: unknown } | null | undefined;
      const known = { recent: context.preferences?.get(RECENT), times: last?.times, kinds: last?.kinds };
      begin({ ...setup(options.seed, known), names: seatNames(context.people?.get(), MIN_PEOPLE, MAX_PEOPLE, player) });
    },
    restore(saved: SameWaveState) {
      begin(saved);
    },
    serialize: () => state,
    pause() {
      if (document.visibilityState !== 'hidden') left = true;
      // Whoever picks the device up again may be somebody else.
      if (state.phase !== 'guide') return;
      inHand = false;
      render();
    },
    resume() {
      // The host resumes and starts a new game in one go; after "Continue" the round simply goes on.
      queueMicrotask(() => (left = false));
    },
    reset() {
      begin(initial);
      context.requestSave();
    },
    dispose() {
      el.remove();
    }
  };
}
