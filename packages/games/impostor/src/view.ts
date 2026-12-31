import type { GameContext, GameInstance } from '@wp/game-core';
import { createHandover, createPeek, createPeopleEditor, seatNames, type Peek } from '@wp/party';
import { clear, h } from '@wp/ui';
import { pairsFor } from './content';
import { looked, MAX_PEOPLE, MIN_PEOPLE, oddCount, readChoices, readUsed, secretOf, setup, start, startVote, tally, TWO_FROM, uncover, uncoverWord, vote, WAYS, type PretendState } from './rules';
import './styles.css';

/** Remembered on this device: the choices of the last round, and the words dealt lately. */
const CHOICES = 'choices';
const USED = 'used';

/** What is open beside the saved state. Never saved: a reload leads back to the handover or the table. */
type Look = { readonly at: 'cover' } | { readonly at: 'open' } | { readonly at: 'who' } | { readonly at: 'again'; readonly seat: number; readonly open: boolean } | { readonly at: 'sure' };

export function createPretend(context: GameContext): GameInstance<PretendState> {
  const { t, root, preferences } = context;
  let state!: PretendState;
  let initial!: PretendState;
  let look: Look = { at: 'cover' };
  const el = h('div', { class: 'wp-pretend' });
  root.append(el);

  const nameOf = (seat: number) => state.names[seat] as string;
  const namesOf = (seats: readonly number[]) => new Intl.ListFormat(t.locale, { type: 'conjunction' }).format(seats.map(nameOf));
  const button = (id: string, label: string, act: () => void, cls = '') => {
    const b = h('button', { type: 'button', class: cls, 'data-testid': id }, label);
    b.addEventListener('click', act);
    return b;
  };
  const heading = (text: string) => h('h2', { tabindex: '-1' }, text);
  const save = (next: PretendState) => {
    state = next;
    context.requestSave();
  };
  const go = (next: PretendState, to: Look = { at: 'cover' }) => {
    const over = next.phase === 'reveal' && state.phase !== 'reveal';
    if (next !== state) save(next);
    look = to;
    render(true);
    if (over) context.finished({ outcome: 'completed' });
  };

  function setupScreen(): Node[] {
    const choose = (next: PretendState) => {
      save(next);
      preferences?.set(CHOICES, { way: next.way, topicHint: next.topicHint, two: next.two });
      show();
    };
    const check = (id: string, label: string, on: boolean, act: (on: boolean) => void) => {
      const input = h('input', { type: 'checkbox', checked: on, 'data-testid': id });
      input.addEventListener('change', () => act(input.checked));
      return h('label', { class: 'pretend__option' }, input, h('span', {}, label));
    };
    const people = createPeopleEditor({ t, min: MIN_PEOPLE, max: MAX_PEOPLE, names: state.names, change: (names) => {
      save({ ...state, names });
      context.people?.set(names);
      show();
    } });
    const ways = h('fieldset', { class: 'pretend__set' }, h('legend', {}, t('way')), ...WAYS.map((w) => {
      const input = h('input', { type: 'radio', name: 'pretend-way', value: w, checked: w === state.way, 'data-testid': `way-${w}` });
      input.addEventListener('change', () => choose({ ...state, way: w }));
      return h('label', { class: 'pretend__option' }, input, h('span', {}, h('strong', {}, t(`way.${w}`)), h('span', { class: 'wp-muted' }, t(`way.${w}.how`))));
    }));
    const topic = check('topic-hint', t('topicHint'), state.topicHint, (topicHint) => choose({ ...state, topicHint }));
    const two = check('two', t('two', { n: TWO_FROM }), state.two, (on) => choose({ ...state, two: on }));
    /** Only what counts for this table is offered. */
    const show = () => {
      topic.hidden = state.way !== 'word';
      two.hidden = state.names.length < TWO_FROM;
    };
    show();
    const begin = button('start', t('start'), () => {
      const next = start(state, pairsFor(t.locale));
      preferences?.set(USED, [...next.used]);
      go(next);
    }, 'primary wp-party__big');
    // Everything is there from the last time: whoever opens the game can start at once (and no keyboard covers the screen).
    begin.setAttribute('data-autofocus', '');
    return [people.el, ways, topic, two, begin];
  }

  /**
   * One person's look. Everybody gets the same steps and the same screen, whether they know the word or not: three lines in
   * a box of a fixed size, and nothing around it that differs.
   */
  function lookScreen(o: { seat: number; open: boolean; onOpen: () => void; done: () => void }): Node {
    if (!o.open) return createHandover({ t, name: nameOf(o.seat), open: o.onOpen });
    const s = secretOf(state, o.seat);
    const lines = state.way === 'pair'
      ? [t('see.your'), s.knows ? s.word : '', t('see.close')]
      : [t(s.knows ? 'see.word' : 'see.none'), s.knows ? s.word : t('see.pretend'), t('see.topic', { topic: s.topic ? t(`topic.${s.topic}`) : '?' })];
    const status = h('p', { class: 'wp-party__hint', role: 'status' });
    const peek: Peek = createPeek({ t, secret: () => h('div', { class: 'pretend__secret', 'data-testid': 'lines' }, h('span', {}, lines[0]), h('strong', {}, lines[1]), h('span', {}, lines[2])), onSeen: () => {
      done.classList.add('primary');
      status.textContent = '';
    } });
    const done = button('looked', t('party.done'), () => {
      if (peek.seen()) o.done();
      else status.textContent = t('party.lookFirst');
    }, 'wp-party__big');
    return h('section', { class: 'wp-party__pass' }, heading(nameOf(o.seat)), peek.el, status, done);
  }
  const step = () => h('p', { class: 'pretend__step', 'data-testid': 'step' }, t('turn', { n: state.seat + 1, m: state.names.length }));

  const dealScreen = (): Node[] => [step(), lookScreen({ seat: state.seat, open: look.at === 'open', onOpen: () => go(state, { at: 'open' }), done: () => go(looked(state)) })];

  function playScreen(): Node[] {
    if (look.at === 'again') {
      const { seat, open } = look;
      return [lookScreen({ seat, open, onOpen: () => go(state, { at: 'again', seat, open: true }), done: () => go(state) }), button('back', t('back'), () => go(state))];
    }
    if (look.at === 'who') {
      return [h('section', { class: 'wp-party__pass' }, heading(t('again.who')),
        h('div', { class: 'pretend__choice' }, ...state.names.map((n, i) => button(`again-${i + 1}`, n, () => go(state, { at: 'again', seat: i, open: false }))))), button('back', t('back'), () => go(state))];
    }
    const end = look.at === 'sure'
      ? h('div', { class: 'pretend__sure' }, h('p', {}, t('hand.sure')), h('div', { class: 'wp-row' }, button('uncover', t('yes'), () => go(uncover(state)), 'primary'), button('back', t('back'), () => go(state))))
      : h('div', { class: 'pretend__choice' }, button('hand', t('hand'), () => go(state, { at: 'sure' })), button('device', t('device'), () => go(startVote(state))), button('again', t('again'), () => go(state, { at: 'who' })));
    return [h('section', { class: 'pretend__table', 'data-testid': 'table' }, heading(t('play')), h('p', { class: 'pretend__first', 'data-testid': 'first' }, t('play.first', { name: nameOf(state.first) })),
      h('p', { class: 'pretend__rule' }, t('play.how')), h('p', { class: 'pretend__rule', 'data-testid': 'count' }, t(`play.${state.way}${oddCount(state)}`))), end];
  }

  function voteScreen(): Node[] {
    const { seat } = state;
    if (look.at !== 'open') return [step(), createHandover({ t, name: nameOf(seat), open: () => go(state, { at: 'open' }) })];
    let suspect = -1;
    const status = h('p', { class: 'wp-party__hint', role: 'status' });
    const done = button('voted', t('party.done'), () => {
      if (suspect < 0) status.textContent = t('suspect.first');
      else go(vote(state, suspect));
    }, 'wp-party__big');
    return [step(), h('section', { class: 'wp-party__pass' }, h('p', {}, nameOf(seat)), heading(t('suspect')),
      h('div', { class: 'pretend__choice', role: 'radiogroup', 'aria-label': t('suspect') }, ...state.names.flatMap((n, i) => {
        if (i === seat) return [];
        const input = h('input', { type: 'radio', name: 'pretend-suspect', 'data-testid': `suspect-${i + 1}` });
        input.addEventListener('change', () => {
          suspect = i;
          status.textContent = '';
          done.classList.add('primary');
        });
        return [h('label', { class: 'pretend__option' }, input, h('span', {}, n))];
      })), status, done)];
  }

  /** How the secret vote went; nothing after a vote by hand. */
  const votesList = (): Node | null => {
    const counts = tally(state);
    if (!counts) return null;
    const most = counts.map((n, i) => [n, i] as const).filter(([n]) => n > 0).sort((a, b) => b[0] - a[0]);
    return h('ul', { class: 'pretend__all', 'data-testid': 'votes' }, ...most.map(([n, i]) => h('li', {}, h('strong', {}, nameOf(i)), h('span', {}, t('votes', { n })))));
  };
  const unmaskScreen = (): Node[] => [h('section', { class: 'pretend__table', 'data-testid': 'unmask' }, heading(t('unmask', { names: namesOf(state.odd) })), h('p', { class: 'pretend__rule' }, t('unmask.how')), votesList()),
    button('uncover-word', t('unmask.go'), () => go(uncoverWord(state)), 'primary wp-party__big')];

  const revealScreen = (): Node[] => {
    const pair = state.way === 'pair';
    return [h('section', { class: 'pretend__table', 'data-testid': 'revealed' }, h('p', { class: 'pretend__rule' }, t(pair ? 'words' : 'word')),
      heading(pair ? `${state.word} · ${state.other}` : state.word),
      h('ul', { class: 'pretend__all' }, ...state.odd.map((i) => h('li', {}, h('strong', {}, nameOf(i)), h('span', {}, pair ? `${t('odd.pair')}: ${state.other}` : t('odd.word'))))), votesList())];
  };

  function render(focus = false): void {
    clear(el);
    el.append(...{ setup: setupScreen, deal: dealScreen, play: playScreen, vote: voteScreen, unmask: unmaskScreen, reveal: revealScreen }[state.phase]());
    if (!focus) return;
    // Below the page's header a phone shows half a screen: bring the game to the top, for whoever takes the device next.
    el.scrollIntoView?.({ block: 'start' });
    (el.querySelector<HTMLElement>('[data-testid="uncover"], [data-testid="peek"], [data-testid="i-am"]') ?? el.querySelector<HTMLElement>('h2'))?.focus({ preventScroll: true });
  }
  const open = (next: PretendState) => {
    state = next;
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
      // "From the start" of a restored round is its table before dealing.
      initial = { ...saved, phase: 'setup', word: '', other: '', odd: [], first: 0, seat: 0, votes: [] };
      open(saved);
    },
    serialize: () => state,
    // Whatever was open is covered when the page goes to the background; the next look starts at the handover.
    pause() {
      if (look.at === 'open' || look.at === 'again') open(state);
    },
    resume() {},
    reset: () => open(initial),
    dispose() {
      el.remove();
    }
  };
}
