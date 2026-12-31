import type { GameContext, GameInstance } from '@wp/game-core';
import { createHandover, createPeek, createPeopleEditor, seatNames, type Peek } from '@wp/party';
import { createFullScreen } from '@wp/scene3d/fullscreen';
import { clear, h } from '@wp/ui';
import { figuresFor } from './content';
import { allFound, KINDS, looked, MAX_PEOPLE, MIN_PEOPLE, onward, passOn, readChoices, readUsed, reveal, setup, start, swap, toggleFound, toggleKind, visibleTo, WAYS, type Held, type WhoState } from './rules';
import './styles.css';

/** Remembered on this device: the choices of the last round, and what was dealt lately. */
const CHOICES = 'choices';
const USED = 'used';

/** What is open beside the saved state. It is never saved, so a reload always leads back to the handover or the table. */
type Look =
  | { readonly at: 'cover' }
  | { readonly at: 'open' }
  | { readonly at: 'who' }
  | { readonly at: 'again'; readonly seat: number; readonly open: boolean }
  /** The phone was on a forehead and is covered again. */
  | { readonly at: 'asked' }
  | { readonly at: 'sure' };

export function createWhoAmI(context: GameContext): GameInstance<WhoState> {
  const { t, root, preferences } = context;
  let state!: WhoState;
  let initial!: WhoState;
  let look: Look = { at: 'cover' };
  let peek: Peek | null = null;
  const el = h('div', { class: 'wp-who-am-i' });
  root.append(el);

  const all = () => figuresFor(t.locale);
  /** In the language of now, if this language has the figure; else in the words it was dealt with. */
  const shown = (f: Held): Held => all().find((g) => g.id === f.id) ?? f;
  const nameOf = (seat: number) => state.names[seat] as string;

  const button = (id: string, label: string, act: () => void, cls = '') => {
    const b = h('button', { type: 'button', class: cls, 'data-testid': id }, label);
    b.addEventListener('click', act);
    return b;
  };
  const save = (next: WhoState) => {
    state = next;
    context.requestSave();
  };
  const go = (next: WhoState, to: Look = { at: 'cover' }) => {
    if (next !== state) save(next);
    look = to;
    render(true);
  };

  function setupScreen(): Node[] {
    const { way, easy } = state;
    const choose = (next: WhoState) => {
      save(next);
      preferences?.set(CHOICES, { way: next.way, kinds: [...next.kinds], easy: next.easy });
    };
    const people = createPeopleEditor({ t, min: MIN_PEOPLE, max: MAX_PEOPLE, names: state.names, change: (names) => {
      save({ ...state, names });
      context.people?.set(names);
    } });
    const ways = h('fieldset', { class: 'who__set' }, h('legend', {}, t('way')), ...WAYS.map((w) => {
      const input = h('input', { type: 'radio', name: 'who-way', value: w, checked: w === way, 'data-testid': `way-${w}` });
      input.addEventListener('change', () => choose({ ...state, way: w }));
      return h('label', { class: 'who__option' }, input, h('span', {}, h('strong', {}, t(`way.${w}`)), h('span', { class: 'wp-muted' }, t(`way.${w}.how`))));
    }));
    const note = h('p', { class: 'who__note', role: 'status' });
    const kinds = h('fieldset', { class: 'who__set' }, h('legend', {}, t('kinds')), h('div', { class: 'who__kinds' }, ...KINDS.map((k) => {
      const input = h('input', { type: 'checkbox', checked: state.kinds.includes(k), 'data-testid': `kind-${k}` });
      input.addEventListener('change', () => {
        const next = toggleKind(state, k);
        note.textContent = next === state ? t('kinds.one') : '';
        input.checked = next.kinds.includes(k);
        choose(next);
      });
      return h('label', { class: 'who__option' }, input, h('span', {}, t(`kind.${k}`)));
    })), note);
    const children = h('input', { type: 'checkbox', checked: easy, 'data-testid': 'easy' });
    children.addEventListener('change', () => choose({ ...state, easy: children.checked }));
    const begin = button('start', t('start'), () => {
      const next = start(state, all());
      remember(next);
      go(next);
    }, 'primary wp-party__big');
    // Everything is there from the last time: whoever opens the game can start at once (and no keyboard covers the screen).
    begin.setAttribute('data-autofocus', '');
    return [people.el, ways, kinds, h('label', { class: 'who__option' }, children, h('span', {}, t('easy'))), begin];
  }
  const remember = (next: WhoState) => preferences?.set(USED, [...next.used]);

  /** One look: who may see it is said first; the figures themselves are only in the page while the button is held. */
  function lookScreen(o: { seat: number; seats: readonly number[]; open: boolean; others: boolean; onOpen: () => void; done: () => void; step?: string; swap?: () => void }): Node[] {
    const name = nameOf(o.seat);
    const step = o.step ? h('p', { class: 'who__step', 'data-testid': 'step' }, o.step) : null;
    if (!o.open) return [...(step ? [step] : []), createHandover({ t, name, open: o.onOpen, ...(o.others ? { head: t('others.give', { name }), note: t('others.note', { name }), button: t('others.open', { name }) } : {}) })];
    let withHint = false;
    const status = h('p', { class: 'wp-party__hint', role: 'status' });
    const done = button('looked', t('party.done'), () => {
      if (peek?.seen()) o.done();
      else status.textContent = t('party.lookFirst');
    }, 'wp-party__big');
    const secret = () => h('div', { class: o.seats.length > 1 ? 'who__many' : 'who__one' }, ...o.seats.map((i) => {
      const f = shown(state.figures[i] as Held);
      return h('div', { class: 'who__figure', 'data-testid': 'figure' },
        o.seats.length > 1 ? h('span', { class: 'who__whose' }, nameOf(i)) : null,
        h('strong', {}, f.name),
        withHint ? h('span', { class: 'who__hint' }, f.hint || (o.seats.length > 1 ? '' : t('hint.none'))) : null);
    }));
    const makePeek = () => createPeek({ t, secret, onSeen: () => {
      done.classList.add('primary');
      status.textContent = '';
    } });
    peek = makePeek();
    const hint = button('hint', t('hint'), () => {
      withHint = !withHint;
      hint.setAttribute('aria-pressed', String(withHint));
    }, 'who__toggle');
    hint.setAttribute('aria-pressed', 'false');
    const swapFigure = o.swap;
    const other = swapFigure ? button('swap', t('swap'), () => {
      swapFigure();
      const next = makePeek();
      peek?.el.replaceWith(next.el);
      peek = next;
      done.classList.remove('primary');
      status.textContent = t('swapped');
    }) : null;
    return [...(step ? [step] : []), h('section', { class: 'wp-party__pass' },
      h('h2', { tabindex: '-1' }, o.others ? t('others.head', { name }) : name),
      peek.el, h('div', { class: 'wp-row who__tools' }, hint, other), status, done)];
  }

  function dealScreen(): Node[] {
    const { seat } = state;
    const others = state.way === 'guess';
    return lookScreen({
      seat, others, seats: [seat], open: look.at === 'open', step: t('turn', { n: seat + 1, m: state.names.length }),
      onOpen: () => go(state, { at: 'open' }),
      done: () => go(looked(state)),
      swap: () => {
        save(swap(state, all()));
        remember(state);
      }
    });
  }

  /* ---------- Phone on the forehead ---------- */
  /** The screen for the others: the figure as large as it fits. It exists only while it is shown. */
  let sign: { readonly cover: () => void } | null = null;
  function showSign(): void {
    if (sign) return;
    const f = shown(state.figures[state.seat] as Held);
    const name = h('strong', { class: 'who__big' }, f.name);
    // One large button: whoever touches the screen covers it, also by mistake.
    const stage = h('button', { type: 'button', class: 'who__sign', 'data-testid': 'sign' }, name, f.hint ? h('span', { class: 'who__under' }, f.hint) : null, h('span', { class: 'who__tap' }, t('front.tap')));
    const fit = () => {
      for (let size = 220; size >= 24; size *= 0.92) {
        name.style.fontSize = `${size}px`;
        if (stage.scrollWidth <= stage.clientWidth && stage.scrollHeight <= stage.clientHeight) break;
      }
    };
    el.append(stage);
    const full = createFullScreen(stage, (active, byBrowser) => {
      fit();
      if (!active && byBrowser) cover();
    });
    // Nobody touches the phone for minutes: without this the screen goes dark. Not every browser has it.
    let awake: WakeLockSentinel | null = null;
    let gone = false;
    navigator.wakeLock?.request('screen').then((lock) => (gone ? void lock.release() : (awake = lock)), () => undefined);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cover();
    };
    function cover(): void {
      if (gone) return;
      gone = true;
      sign = null;
      removeEventListener('resize', fit);
      document.removeEventListener('keydown', onKey);
      void awake?.release();
      full.dispose();
      stage.remove();
      go(state, { at: 'asked' });
    }
    sign = { cover };
    stage.addEventListener('click', cover);
    addEventListener('resize', fit);
    document.addEventListener('keydown', onKey);
    full.enter();
    fit();
    stage.focus({ preventScroll: true });
  }
  function frontScreen(): Node[] {
    const name = nameOf(state.seat);
    const next = onward(state);
    const show = (label: string, cls: string) => button('show', label, showSign, cls);
    const other = button('swap', t('swap'), () => {
      save(swap(state, all()));
      remember(state);
      go(state);
    });
    const asked = look.at === 'asked';
    const pass = (guessed: boolean) => {
      const then = passOn(state, guessed);
      if (allFound(then)) {
        save(then);
        finish();
      } else go(then);
    };
    return [h('section', { class: 'wp-party__pass', 'data-testid': 'front' }, h('h2', { tabindex: '-1' }, t(asked ? 'front.asked' : 'front.turn', { name })), ...(asked
      ? [button('guessed', t('front.yes'), () => pass(true), 'primary wp-party__big'), show(t('front.again'), 'wp-party__big'), next === state.seat ? null : button('onward', t('front.next', { name: nameOf(next) }), () => pass(false), 'wp-party__big'), other]
      : [h('p', { class: 'who__rule' }, t('front.how')), show(t('front.show'), 'primary wp-party__big')]).filter((x) => x !== null))];
  }

  function playScreen(): Node[] {
    const { way, names, found } = state;
    if (look.at === 'again') {
      const { seat, open } = look;
      return [...lookScreen({ seat, others: false, seats: visibleTo(state, seat), open, onOpen: () => go(state, { at: 'again', seat, open: true }), done: () => go(state) }), button('back', t('back'), () => go(state))];
    }
    if (look.at === 'who') {
      return [h('section', { class: 'wp-party__pass' }, h('h2', { tabindex: '-1' }, t('again.who')),
        h('div', { class: 'who__choice' }, ...names.map((n, i) => button(`again-${i + 1}`, n, () => go(state, { at: 'again', seat: i, open: false }))))), button('back', t('back'), () => go(state))];
    }
    const seats = h('ul', { class: 'who__seats' }, ...names.map((n, i) => {
      const mark = h('span', { class: 'who__mark', 'aria-hidden': 'true' });
      const word = h('span', { class: 'who__found' });
      const b = h('button', { type: 'button', class: 'who__seat', 'data-testid': `found-${i + 1}` }, mark, h('span', { class: 'who__name' }, n), word);
      const paint = () => {
        const yes = state.found[i] === true;
        b.setAttribute('aria-pressed', String(yes));
        mark.textContent = yes ? '✓' : '';
        word.textContent = yes ? t('found') : '';
      };
      paint();
      b.addEventListener('click', () => {
        save(toggleFound(state, i));
        paint();
        uncover.classList.toggle('primary', allFound(state));
      });
      return h('li', {}, b);
    }));
    const uncover = button('reveal', t('reveal'), () => (allFound(state) ? finish() : go(state, { at: 'sure' })), found.every(Boolean) ? 'primary' : '');
    const end = look.at === 'sure'
      ? h('div', { class: 'who__sure' }, h('p', {}, t('reveal.sure')), h('div', { class: 'wp-row' }, button('reveal-yes', t('reveal.yes'), finish, 'primary'), button('back', t('back'), () => go(state))))
      : h('div', { class: 'wp-row' }, way === 'front' ? null : button('again', t('again'), () => go(state, { at: 'who' })), uncover);
    if (way === 'front') return [...frontScreen(), end];
    return [h('section', { class: 'who__table', 'data-testid': 'table' }, h('h2', { tabindex: '-1' }, t(`play.${way}`)), h('p', { class: 'who__rule' }, t(`play.${way}.how`)),
      h('p', { class: 'wp-muted' }, t('people')), seats), end];
  }
  const finish = () => {
    go(reveal(state));
    context.finished({ outcome: 'completed' });
  };

  const revealScreen = (): Node[] => [h('section', { class: 'who__table', 'data-testid': 'revealed' }, h('h2', { tabindex: '-1' }, t('revealed')),
    h('ul', { class: 'who__all' }, ...state.names.map((n, i) => {
      const f = shown(state.figures[i] as Held);
      return h('li', {}, h('span', { class: 'who__whose' }, n), h('strong', {}, f.name), f.hint ? h('span', { class: 'who__hint' }, f.hint) : null);
    })))];

  function render(focus = false): void {
    peek = null;
    clear(el);
    el.append(...{ setup: setupScreen, deal: dealScreen, play: playScreen, reveal: revealScreen }[state.phase]());
    if (!focus) return;
    // Below the page's header a phone shows half a screen: bring the game to the top, for whoever takes the device next.
    el.scrollIntoView?.({ block: 'start' });
    const target = el.querySelector<HTMLElement>('[data-testid="reveal-yes"], [data-testid="peek"], [data-testid="i-am"]') ?? el.querySelector<HTMLElement>('h2');
    target?.focus({ preventScroll: true });
  }
  const open = (next: WhoState) => {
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
      initial = { ...saved, phase: 'setup', figures: [], found: [], seat: 0 };
      open(saved);
    },
    serialize: () => state,
    // Whatever was open is covered when the page goes to the background; the next look starts at the handover.
    pause() {
      sign?.cover();
      if (state.phase === 'deal' && look.at === 'open') open(state);
      else if (look.at === 'again') open(state);
    },
    resume() {},
    reset: () => open(initial),
    dispose() {
      sign?.cover();
      el.remove();
    }
  };
}
