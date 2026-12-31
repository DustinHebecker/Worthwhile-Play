import { cardLabel, rankName, renderCard, renderHand, sortCards, SUITS, suitName, type Card, type HandView, type Suit } from '@wp/cards';
import type { GameContext, GameInstance } from '@wp/game-core';
import { createHandover, createPeopleEditor, seatNames } from '@wp/party';
import { announce, clear, h } from '@wp/ui';
import { defaultsFor } from './defaults';
import { act, cleanOptions, dealRound, deckFits, DECKS, DRAWS, isLegal, LEVELS, MAX_SEATS, MIN_SEATS, mustDraw, needsWish, newsFor, playable, seatsOf, setUp, SIGN_IDS, SIGNS, STARTS, stop, mayDraw, topCard, type Action, type Entry, type MauState, type Options } from './rules';
import { runComputers } from './table';
import './styles.css';

/** Text signs, not emoji. */
const SIGN: Record<Suit, string> = { C: '♣\uFE0E', S: '♠\uFE0E', H: '♥\uFE0E', D: '♦\uFE0E' };

export function createMau(context: GameContext): GameInstance<MauState> {
  const { t, root } = context;
  const defaults = defaultsFor(t.locale);
  const fallback = (n: number) => t('party.player', { n });
  const computerName = (n: number) => t('seat.computer', { n });

  const fresh = (seed: number): MauState => {
    const people = seatNames(context.people?.get(), 1, MAX_SEATS, fallback);
    const kept = context.preferences?.get('computers');
    const computers = people.length > 1 ? (typeof kept === 'number' ? kept : 0) : typeof kept === 'number' && kept > 0 ? kept : 2;
    const seats = seatsOf(people, computers, computerName);
    return setUp(seed, seats, cleanOptions(context.preferences?.get('options'), seats.length, defaults));
  };
  let state = fresh(0);
  let first = state;
  /** Has the person whose turn it is said that it is them? Never saved: after a reload the device is handed on again. */
  let open = false;
  /** The card waiting for a suit to be wished. */
  let wishing: Card | null = null;
  let said = false;
  let hand: HandView | null = null;

  const live = h('div', { class: 'sr-only', role: 'status', 'aria-live': 'polite', 'data-testid': 'news' });
  const body = h('div', { class: 'mau-body' });
  const el = h('div', { class: 'wp-mau', dir: t.direction }, body, live);
  root.append(el);
  // The second tap of a double tap must neither lay the card that has just come up under the finger, nor say "I am Ben" and
  // open the next hand after a card was laid.
  body.addEventListener('click', (e) => {
    if (e.detail > 1 && (e.target as Element).closest('.wp-hand-card, [data-testid="i-am"]')) e.stopPropagation();
  }, { capture: true });

  const nameOf = (seat: number) => state.seats[seat]?.name ?? '';
  const persons = () => state.seats.filter((s) => !s.computer).length;
  /** One person against computers keeps the device, so nothing has to be hidden. */
  const alone = () => persons() === 1;
  const suitText = (s: Suit) => `${SIGN[s]} ${suitName(s, t)}`;
  const list = (names: string[]) => new Intl.ListFormat(t.locale, { type: 'conjunction' }).format(names);
  const sign = (key: 'draw' | 'skip' | 'wish', o: Options = state.options) => rankName(SIGNS[o.signs][key], t);

  /** One line of what everybody saw. */
  const entryText = (e: Entry): string => {
    const name = nameOf(e.seat);
    if (e.kind === 'play') {
      const text = t(e.wish ? 'log.wish' : 'log.play', { name, card: cardLabel(e.card, t), ...(e.wish ? { suit: suitName(e.wish, t) } : {}) });
      return e.last ? `${text} · ${t('log.last')}` : text;
    }
    if (e.kind === 'draw' || e.kind === 'forgot') return t(`log.${e.kind}`, { name, n: e.n });
    return t(`log.${e.kind}`, { name });
  };

  function close(): void {
    open = false;
    wishing = null;
    said = false;
  }
  /** Goes on to `next`, told to those who listen: only what everybody at the table may know. */
  function go(next: MauState): void {
    const from = state.phase === 'play' && next.round === state.round ? state.log.length : 0;
    // The same person goes on (a card drawn, or an eight with two at the table): the device stays where it is.
    const same = next.phase === 'play' && (alone() || (open && next.turn === state.turn));
    if (same && mustDraw(next)) next = act(next, { kind: 'draw' });
    state = next;
    wishing = null;
    said = false;
    if (!same) close();
    context.requestSave();
    render();
    const told = next.log.slice(from).map(entryText);
    if (next.phase === 'over') told.push(overText());
    if (told.length) announce(live, told.join(' '));
    focus();
  }
  const move = (a: Action) => {
    if (isLegal(state, a)) go(runComputers(act(state, a)));
  };
  const deal = () => go(runComputers(dealRound(state)));
  function look(): void {
    open = true;
    // Where nothing fits there is nothing to decide: the card is drawn already and lies there as new.
    if (mustDraw(state)) return move({ kind: 'draw' });
    render();
    focus();
  }
  const focus = () => {
    if (hand && open && !wishing && state.phase === 'play') {
      const cards = shown();
      const i = cards.findIndex((c) => playable(state).includes(c));
      if (i >= 0) return hand.focusCard(i);
    }
    (body.querySelector<HTMLElement>('[data-autofocus]') ?? body.querySelector<HTMLElement>('button'))?.focus();
  };

  /* ---------------------------------------------------------------- before the first round */
  function renderSetup(): HTMLElement {
    let people = seatNames(state.seats.filter((s) => !s.computer).map((s) => s.name), 1, MAX_SEATS, fallback);
    let computers = state.seats.length - people.length;
    const house = h('div', { class: 'mau-house' });
    const robots = h('div', { class: 'mau-robots' });
    const set = (change: Partial<Options> = {}) => {
      const seats = seatsOf(people, computers, computerName);
      computers = seats.length - people.length;
      state = setUp(state.seed, seats, cleanOptions({ ...state.options, ...change }, seats.length, defaults));
      if (Object.keys(change).length) context.preferences?.set('options', state.options);
      context.requestSave();
      controls();
    };
    const select = <T extends string | number>(id: string, label: string, values: readonly T[], value: T, text: (v: T) => string, chosen: (v: T) => void, off: (v: T) => boolean = () => false) => {
      const s = h('select', { id: `mau-${id}`, 'data-testid': id }, ...values.map((v) => h('option', { value: v, selected: v === value, disabled: off(v) }, text(v))));
      s.addEventListener('change', () => {
        chosen(values[s.selectedIndex] as T);
        body.querySelector<HTMLElement>(`#mau-${id}`)?.focus();
      });
      return h('div', { class: 'mau-field' }, h('label', { for: `mau-${id}` }, label), s);
    };
    const tick = (id: 'skip' | 'mau', label: string) => {
      const box = h('input', { type: 'checkbox', id: `mau-${id}`, checked: state.options[id], 'data-testid': id });
      box.addEventListener('change', () => {
        set({ [id]: box.checked });
        body.querySelector<HTMLElement>(`#mau-${id}`)?.focus();
      });
      return h('label', { class: 'mau-tick', for: `mau-${id}` }, box, label);
    };
    function controls(): void {
      const o = state.options;
      const least = Math.max(0, MIN_SEATS - people.length);
      const most = MAX_SEATS - people.length;
      clear(robots);
      if (most > 0) robots.append(select('computers', t('setup.computers'), Array.from({ length: most - least + 1 }, (_, i) => least + i), computers, String, (n) => {
        computers = n;
        context.preferences?.set('computers', n);
        set();
      }));
      if (computers > 0) robots.append(select('level', t('setup.level'), LEVELS, o.level, (l) => t(`level.${l}`), (level) => set({ level })));
      clear(house);
      const fits = (deck: number) => deckFits(deck, o.signs, state.seats.length, o.start);
      house.append(
        select('signs', t('opt.signs'), SIGN_IDS, o.signs, (s) => t('opt.signs.each', { draw: rankName(SIGNS[s].draw, t), skip: rankName(SIGNS[s].skip, t), wish: rankName(SIGNS[s].wish, t) }), (signs) => set({ signs })),
        h('p', { class: 'wp-muted' }, t('opt.signs.each', { draw: sign('draw'), skip: sign('skip'), wish: sign('wish') })),
        select('draw', t('opt.draw', { card: sign('draw') }), DRAWS, o.draw, (d) => t(`draw.${d}`, { card: sign('draw') }), (draw) => set({ draw })),
        tick('skip', t('opt.skip', { card: sign('skip') })),
        select('start-cards', t('opt.start'), STARTS, o.start, String, (start) => set({ start })),
        select('deck', t('opt.deck'), DECKS, o.deck, (d) => t(`deck.${d}`), (deck) => set({ deck }), (d) => !fits(d)),
        fits(32) ? '' : h('p', { class: 'wp-muted' }, t('opt.deckNote')),
        tick('mau', t('opt.mau'))
      );
    }
    const editor = createPeopleEditor({ t, min: 1, max: MAX_SEATS, names: people.map((name, i) => (name === fallback(i + 1) ? '' : name)), change: (names) => {
      people = names;
      context.people?.set(names);
      set();
    } });
    controls();
    return h('section', { class: 'mau-setup', 'data-testid': 'setup' }, editor.el, robots,
      h('button', { type: 'button', class: 'primary mau-main', 'data-testid': 'deal', 'data-autofocus': true, onclick: deal }, t('btn.deal')),
      h('details', { class: 'mau-rules' }, h('summary', {}, t('setup.house')), house));
  }

  /* ---------------------------------------------------------------- the table: what everybody may see */
  /** The top card and what it asks for: beside the hand while one is open, else on the table. */
  function renderPile(): HTMLElement {
        const facts = h('ul', { class: 'mau-facts' });
    if (state.wish) facts.append(h('li', { class: 'mau-loud', 'data-testid': 'wished' }, t('table.wish', { suit: suitText(state.wish) })));
    if (state.due) facts.append(h('li', { class: 'mau-loud', 'data-testid': 'due' }, t('table.due', { n: state.due })));
    facts.append(h('li', {}, t('table.stock', { n: state.stock.length })), h('li', {}, t('table.round', { n: state.round })));
    return h('div', { class: 'mau-pile' }, h('span', { 'data-testid': 'top' }, renderCard(topCard(state), { t })), facts);
  }
  function renderTable(news: readonly Entry[]): HTMLElement {
    return h('section', { class: 'mau-table', 'data-testid': 'table', 'aria-label': t('table.name') },
      open && state.phase === 'play' ? null : renderPile(),
      h('ol', { class: 'mau-seats', 'aria-label': t('cards.hand') }, ...state.seats.map((s, i) =>
        h('li', { class: i === state.turn && state.phase === 'play' ? 'is-turn' : '', 'aria-current': i === state.turn && state.phase === 'play' ? 'true' : null, 'data-testid': `seat-${i + 1}` },
          h('span', { class: 'mau-who' }, s.name), h('span', { class: 'mau-count' }, h('span', { class: 'mau-back', 'aria-hidden': 'true' }), String(state.hands[i]?.length ?? 0))))),
      news.length ? h('div', { class: 'mau-news' }, h('h3', {}, t('table.news')), h('ol', { 'data-testid': 'since' }, ...news.map((e) => h('li', {}, entryText(e))))) : null);
  }

  /* ---------------------------------------------------------------- the hand of one person */
  const shown = () => sortCards(state.hands[state.turn] ?? []);
  function renderHandOf(): HTMLElement {
    const can = playable(state);
    const { due, drew } = state;
    const cards = shown();
    if (wishing) {
      const card = wishing;
      return h('section', { class: 'mau-mine', 'data-testid': 'wish' }, h('h2', {}, t('wish.title')),
        h('div', { class: 'mau-suits' }, ...SUITS.map((s, i) => h('button', { type: 'button', class: s === 'H' || s === 'D' ? 'is-red' : '', 'data-testid': `wish-${s}`, 'data-autofocus': i === 0, onclick: () => move({ kind: 'play', card, wish: s, mau: said }) }, h('span', { class: 'mau-suit', 'aria-hidden': 'true' }, SIGN[s]), suitName(s, t)))),
        h('button', { type: 'button', 'data-testid': 'wish-back', onclick: () => {
          wishing = null;
          render();
          focus();
        } }, t('wish.back')));
    }
    const text = drew === 'due' ? t('turn.took', { n: state.fresh.length })
      : drew === 'one' ? (!state.fresh.length ? t('turn.empty') : can.length ? t('turn.may') : t('turn.drew'))
      : due ? t('turn.due', { card: sign('draw'), n: due })
      : t('turn.play');
    hand = renderHand(cards, {
      t,
      selectable: true,
      disabled: cards.flatMap((c, i) => (can.includes(c) ? [] : [i])),
      onSelect: (_, card) => {
        if (!card) return;
        if (needsWish(state, card)) {
          wishing = card;
          render();
          return focus();
        }
        move({ kind: 'play', card, mau: said });
      }
    });
    const buttons = h('div', { class: 'mau-buttons' });
    if (state.options.mau && drew !== 'due') {
      const mau = h('button', { type: 'button', 'aria-pressed': String(said), 'data-testid': 'say-mau' }, t('btn.mau'));
      mau.addEventListener('click', () => {
        said = !said;
        mau.setAttribute('aria-pressed', String(said));
      });
      buttons.append(mau);
    }
    if (mayDraw(state)) buttons.append(h('button', { type: 'button', 'data-testid': 'draw', onclick: () => move({ kind: 'draw' }) }, due ? t('btn.take', { n: due }) : t('btn.draw')));
    if (drew !== 'no') buttons.append(h('button', { type: 'button', class: can.length ? '' : 'primary', 'data-testid': 'keep', 'data-autofocus': true, onclick: () => move({ kind: 'keep' }) }, can.length ? t('btn.keep') : alone() ? t('btn.on') : t('btn.done')));
    return h('section', { class: 'mau-mine', 'data-testid': 'mine' },
      h('h2', {}, nameOf(state.turn)), renderPile(),
      h('p', { class: 'mau-say', 'data-testid': 'say' }, text),
      state.fresh.length ? h('p', { class: 'mau-fresh', 'data-testid': 'fresh' }, ...state.fresh.map((c) => renderCard(c, { t, style: 'index' }))) : null,
      hand.element, buttons);
  }

  const overText = () => (state.hands[state.winners[0] ?? 0]?.length ? t('over.pack', { names: list(state.winners.map(nameOf)) }) : t('over.out', { name: nameOf(state.winners[0] ?? 0) }));

  function render(): void {
    hand?.destroy();
    hand = null;
    clear(body);
    if (state.phase === 'setup') return void body.append(renderSetup());
    if (state.phase !== 'play') {
      body.append(h('section', { class: 'mau-over', 'data-testid': 'over' }, h('h2', {}, overText()),
        state.phase === 'over'
          ? h('div', { class: 'mau-buttons' }, h('button', { type: 'button', class: 'primary mau-main', 'data-testid': 'next-round', 'data-autofocus': true, onclick: deal }, t('btn.next')),
              h('button', { type: 'button', 'data-testid': 'stop', onclick: () => {
                go(stop(state));
                context.finished({ outcome: 'completed', stats: { rounds: state.round } });
              } }, t('btn.stop')))
          : h('p', {}, t('over.ended'))), renderTable(alone() ? newsFor(state, state.seats.findIndex((s) => !s.computer)) : state.log.slice(-state.seats.length)));
      return;
    }
    if (alone()) open = true;
    if (open) {
      body.append(renderHandOf(), renderTable(newsFor(state, state.turn)));
      return;
    }
    // Everything that is on the page now may lie open on the table.
    const cover = createHandover({ t, name: nameOf(state.turn), open: look });
    cover.querySelector('button')?.setAttribute('data-autofocus', '');
    body.append(cover, renderTable(newsFor(state, state.turn)));
  }
  render();

  const start = (s: MauState) => {
    close();
    live.textContent = '';
    state = s;
    render();
  };
  return {
    newGame: ({ seed }) => {
      first = fresh(seed);
      start(first);
    },
    restore: (s) => {
      first = fresh(s.seed);
      start(s);
    },
    serialize: () => structuredClone(state),
    // Whatever comes next, somebody else may be looking: the hand goes, and the device is handed on again.
    pause: () => {
      if (!open || alone()) return;
      close();
      render();
    },
    resume: () => undefined,
    reset: () => start(first),
    dispose: () => {
      hand?.destroy();
      el.remove();
    }
  };
}
