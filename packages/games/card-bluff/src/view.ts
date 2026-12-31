import { rankName, rankOf, renderCard, renderHand, sortCards, type Card, type HandView, type Rank } from '@wp/cards';
import type { GameContext, GameInstance } from '@wp/game-core';
import { createHandover, createPeopleEditor, seatNames } from '@wp/party';
import { announce, clear, h } from '@wp/ui';
import { act, CLAIMS, claimOf, cleanOptions, dealRound, DECKS, DEFAULTS, DOUBTS, isLastWord, isLegal, MAX_SEATS, MIN_SEATS, MOST, ranksOf, setUp, stop, type Action, type BluffState, type Claim, type Options, type Shown } from './rules';
import './styles.css';

/** Where the rank goes up with every turn, as far as we know; elsewhere it stays until somebody doubts. */
const UP = new Set(['en', 'ja', 'it', 'pt']);

/**
 * What the device shows. Never saved: after a reload it lies on the table again.
 * `table`: open for all. `who`: somebody has called, and says who. `mine`: the hand of the player whose turn it is.
 * `look`: somebody else wants to see their own cards before they doubt: who, then the handover, then the hand.
 */
type Mode = { at: 'table' | 'who' | 'mine' | 'look' } | { at: 'give' | 'read'; seat: number };

export function createBluff(context: GameContext): GameInstance<BluffState> {
  const { t, root } = context;
  const defaults: Options = { ...DEFAULTS, claims: UP.has(t.locale) ? 'up' : 'same' };
  const fallback = (n: number) => t('party.player', { n });
  const fresh = (seed: number) => setUp(seed, seatNames(context.people?.get(), MIN_SEATS, MAX_SEATS, fallback), cleanOptions(context.preferences?.get('options'), defaults));

  let state = fresh(0);
  let first = state;
  let mode: Mode = { at: 'table' };
  let chosen: Card[] = [];
  let hand: HandView | null = null;

  const live = h('div', { class: 'sr-only', role: 'status', 'aria-live': 'polite', 'data-testid': 'news' });
  const body = h('div', { class: 'bluff-body' });
  const el = h('div', { class: 'wp-bluff', dir: t.direction }, body, live);
  root.append(el);
  // The second tap of a double tap must not lay cards, open a hand or name a doubter: what lies under the finger has changed.
  body.addEventListener('click', (e) => {
    if (state.phase !== 'setup' && e.detail > 1 && (e.target as Element).closest('button:not(.wp-hand-card)')) e.stopPropagation();
  }, { capture: true });

  const nameOf = (seat: number) => state.names[seat] ?? '';
  const list = (names: string[]) => new Intl.ListFormat(t.locale, { type: 'conjunction' }).format(names);
  const claimText = (c: Claim) => t('claim', { name: nameOf(c.seat), n: c.n, rank: rankName(c.rank, t) });
  const shownText = (s: Shown) => `${t(s.honest ? 'shown.true' : 'shown.lie', { name: nameOf(s.seat) })} ${t('shown.takes', { name: nameOf(s.honest ? s.doubter : s.seat), n: s.taken })}`;
  const overText = () => (state.winners.length === 1 && state.hands[state.winners[0] ?? 0]?.length === 0 ? t('over.out', { name: nameOf(state.winners[0] ?? 0) }) : t('over.limit', { names: list(state.winners.map(nameOf)) }));

  const focus = () => (body.querySelector<HTMLElement>('[data-autofocus]') ?? body.querySelector<HTMLElement>('button'))?.focus();
  function show(next: Mode): void {
    mode = next;
    render();
    focus();
  }
  /** On to `next`; those who listen hear only what everybody at the table may know. */
  function go(next: BluffState): void {
    const before = state;
    state = next;
    chosen = [];
    context.requestSave();
    show({ at: 'table' });
    const claim = claimOf(state);
    const told = [];
    if (state.shown && state.shown !== before.shown) told.push(claimText(state.shown), shownText(state.shown));
    else if (claim && before.said.length !== state.said.length) told.push(claimText(claim));
    if (state.phase === 'over') told.push(overText());
    if (told.length) announce(live, told.join(' '));
  }
  const move = (a: Action) => {
    if (isLegal(state, a)) go(act(state, a));
  };
  const deal = () => go(dealRound(state));
  const button = (id: string, label: string, onclick: () => void, attrs: Record<string, string | boolean> = {}) => h('button', { type: 'button', 'data-testid': id, onclick, ...attrs }, label);

  /* ---------------------------------------------------------------- before the first round */
  function renderSetup(): HTMLElement {
    const set = (change: Partial<Pick<BluffState, 'names'>> & { options?: Options }) => {
      state = setUp(state.seed, change.names ?? state.names, change.options ?? state.options);
      if (change.options) context.preferences?.set('options', change.options);
      context.requestSave();
    };
    const select = <K extends keyof Options>(id: K, values: readonly Options[K][], text: (v: Options[K]) => string) => {
      const s = h('select', { id: `bluff-${id}`, 'data-testid': id }, ...values.map((v) => h('option', { value: v, selected: v === state.options[id] }, text(v))));
      s.addEventListener('change', () => set({ options: { ...state.options, [id]: values[s.selectedIndex] } }));
      return h('div', { class: 'bluff-field' }, h('label', { for: `bluff-${id}` }, t(`opt.${id}`)), s);
    };
    const editor = createPeopleEditor({ t, min: MIN_SEATS, max: MAX_SEATS, names: state.names.map((name, i) => (name === fallback(i + 1) ? '' : name)), change: (names) => {
      context.people?.set(names);
      set({ names });
    } });
    return h('section', { class: 'bluff-setup', 'data-testid': 'setup' }, editor.el,
      button('deal', t('btn.deal'), deal, { class: 'primary bluff-main', 'data-autofocus': true }),
      h('details', { class: 'bluff-rules' }, h('summary', {}, t('setup.house')), h('div', { class: 'bluff-house' },
        select('claims', CLAIMS, (v) => t(`claims.${v}`)), select('deck', DECKS, (v) => t(`deck.${v}`)), select('doubts', DOUBTS, String))));
  }

  /* ---------------------------------------------------------------- open for everybody */
  const backs = (n: number) => h('span', { class: 'bluff-backs', 'aria-hidden': 'true' }, ...Array.from({ length: n }, () => renderCard(null)));
  function renderClaim(): HTMLElement | null {
    const claim = claimOf(state);
    const { shown } = state;
    if (shown) {
      return h('section', { class: 'bluff-shown', 'data-testid': 'shown' }, h('p', {}, claimText(shown)),
        h('p', { class: 'bluff-cards' }, ...shown.cards.map((c) => renderCard(c, { t, style: 'index' }))),
        h('h2', {}, `${shown.honest ? '✓' : '✗'} ${t(shown.honest ? 'shown.true' : 'shown.lie', { name: nameOf(shown.seat) })}`), h('p', {}, t('shown.takes', { name: nameOf(shown.honest ? shown.doubter : shown.seat), n: shown.taken })));
    }
    return claim ? h('section', { class: 'bluff-claim', 'data-testid': 'claim' }, h('h2', {}, claimText(claim)), backs(claim.n)) : null;
  }
  /** Names and numbers of cards, the pile, and what was said before the last claim. */
  function renderTable(): HTMLElement {
    const earlier = (state.phase === 'play' ? state.said.slice(0, -1) : state.said).slice(-(state.names.length - 1));
    const playing = state.phase === 'play' && !isLastWord(state);
    return h('section', { class: 'bluff-table', 'data-testid': 'table', 'aria-label': t('table.name') },
      h('ul', { class: 'bluff-facts' }, h('li', {}, t('table.pile', { n: state.pile.length })), h('li', {}, t('table.doubts', { n: state.doubts, max: state.options.doubts })), h('li', {}, t('table.round', { n: state.round }))),
      h('ol', { class: 'bluff-seats', 'aria-label': t('cards.hand') }, ...state.names.map((name, i) =>
        h('li', { class: playing && i === state.turn ? 'is-turn' : '', 'aria-current': playing && i === state.turn ? 'true' : null, 'data-testid': `seat-${i + 1}` },
          h('span', { class: 'bluff-who' }, name), h('span', { class: 'bluff-count' }, h('span', { class: 'bluff-back', 'aria-hidden': 'true' }), String(state.hands[i]?.length ?? 0))))),
      earlier.length ? h('div', { class: 'bluff-news' }, h('h3', {}, t('table.earlier')), h('ol', { 'data-testid': 'earlier' }, ...earlier.map((c) => h('li', {}, claimText(c))))) : null);
  }
  const doubtButton = () => button('doubt', t('btn.doubt'), () => show({ at: 'who' }), { class: 'bluff-doubt' });
  const lookButton = () => button('look', t('btn.look'), () => show({ at: 'look' }));
  /** One button for each seat but `without`. */
  const people = (id: string, without: number, act: (seat: number) => void) =>
    h('div', { class: 'bluff-people' }, ...state.names.flatMap((name, seat) => (seat === without ? [] : [button(`${id}-${seat + 1}`, name, () => act(seat))])));
  const back = () => button('back', t('btn.back'), () => show({ at: 'table' }), { 'data-autofocus': true });

  function renderOpen(): (HTMLElement | null)[] {
    const claim = claimOf(state);
    if (mode.at === 'who' && claim) return [renderClaim(), h('section', { class: 'bluff-ask', 'data-testid': 'who' }, h('h2', {}, t('who.title')), people('doubter', claim.seat, (seat) => move({ kind: 'doubt', seat })), back())];
    if (mode.at === 'look') return [h('section', { class: 'bluff-ask', 'data-testid': 'looker' }, h('h2', {}, t('look.title')), people('looker', isLastWord(state) ? (claim?.seat ?? -1) : -1, (seat) => show({ at: 'give', seat })), back())];
    if (mode.at === 'give') {
      const { seat } = mode;
      return [handover(seat, () => show({ at: 'read', seat })), back()];
    }
    if (isLastWord(state) && claim) {
      return [renderClaim(), h('section', { class: 'bluff-ask', 'data-testid': 'last-word' }, h('p', {}, t('last.title', { name: nameOf(claim.seat) })), doubtButton(), button('believe', t('btn.believe'), () => move({ kind: 'believe' })), lookButton()), renderTable()];
    }
    return [renderClaim(), claim ? doubtButton() : null, handover(state.turn, () => {
      const rank = state.rank;
      // Whoever has the cards that are asked for finds them chosen already; they can choose others.
      chosen = rank ? cardsOf(state.turn).filter((c) => rankOf(c) === rank) : [];
      show({ at: 'mine' });
    }), claim ? lookButton() : null, renderTable()];
  }
  function handover(seat: number, open: () => void): HTMLElement {
    const cover = createHandover({ t, name: nameOf(seat), open });
    cover.querySelector('button')?.setAttribute('data-autofocus', '');
    return cover;
  }

  /* ---------------------------------------------------------------- the hand of one person */
  const cardsOf = (seat: number) => sortCards(state.hands[seat] ?? [], { by: 'rank', ranks: ranksOf(state.options), descending: false });
  function renderRead(seat: number): HTMLElement {
    const claim = claimOf(state);
    hand = renderHand(cardsOf(seat), { t });
    return h('section', { class: 'bluff-mine', 'data-testid': 'read' }, h('h2', {}, nameOf(seat)), claim ? h('p', {}, claimText(claim)) : null, hand.element, button('hide', t('btn.hide'), () => show({ at: 'table' }), { class: 'primary', 'data-autofocus': true }));
  }
  function renderMine(): HTMLElement {
    const cards = cardsOf(state.turn);
    const claim = claimOf(state);
    const { rank } = state;
    const lay = h('div', { class: 'bluff-lay' });
    const note = h('p', { class: 'bluff-note', role: 'status' });
    const put = (as: Rank) => {
      if (!chosen.length) note.textContent = t('turn.choose', { n: MOST });
      else move({ kind: 'lay', cards: chosen, ...(rank ? {} : { rank: as }) });
    };
    const controls = () => {
      clear(lay);
      note.textContent = '';
      if (rank) return void lay.append(button('lay', t('btn.lay', { n: chosen.length, rank: rankName(rank, t) }), () => put(rank), { class: 'primary bluff-main' }));
      lay.append(h('p', {}, t('turn.as', { n: chosen.length })), h('div', { class: 'bluff-ranks' }, ...ranksOf(state.options).map((r) => button(`as-${r}`, rankName(r, t), () => put(r)))));
    };
    const picked = () => cards.flatMap((c, i) => (chosen.includes(c) ? [i] : []));
    hand = renderHand(cards, { t, selectable: true, selected: picked(), onSelect: (_, card) => {
      if (!card) return;
      if (chosen.includes(card)) chosen = chosen.filter((c) => c !== card);
      else if (chosen.length < MOST) chosen = [...chosen, card];
      else return void (note.textContent = t('turn.choose', { n: MOST }));
      hand?.update(cards, { selected: picked() });
      controls();
    } });
    controls();
    if (chosen.length) lay.querySelector('button')?.setAttribute('data-autofocus', '');
    else hand.element.querySelector('button')?.setAttribute('data-autofocus', '');
    return h('section', { class: 'bluff-mine', 'data-testid': 'mine' }, h('h2', {}, nameOf(state.turn)),
      h('p', { class: 'bluff-say', 'data-testid': 'say' }, rank ? t('turn.rank', { rank: rankName(rank, t) }) : t('turn.free')),
      claim ? h('p', { class: 'wp-muted' }, claimText(claim)) : null,
      hand.element, note, lay,
      // Somebody at the table calls while the hand is open: it goes, and the last cards are still the last ones.
      claim ? button('stop-doubt', t('btn.called'), () => show({ at: 'who' })) : null);
  }

  function render(): void {
    hand?.destroy();
    hand = null;
    clear(body);
    const put = (...parts: (HTMLElement | null)[]) => body.append(...parts.filter((p) => p !== null));
    if (state.phase === 'setup') return put(renderSetup());
    if (state.phase !== 'play') {
      return put(renderClaim(), h('section', { class: 'bluff-over', 'data-testid': 'over' }, h('h2', {}, overText()),
        ...(state.phase === 'over'
          ? [button('next-round', t('btn.next'), deal, { class: 'primary bluff-main', 'data-autofocus': true }), button('stop', t('btn.stop'), () => {
              go(stop(state));
              context.finished({ outcome: 'completed', stats: { rounds: state.round } });
            })]
          : [h('p', {}, t('over.ended'))])), renderTable());
    }
    if (mode.at === 'mine') return put(renderMine());
    if (mode.at === 'read') return put(renderRead(mode.seat));
    put(...renderOpen());
  }
  render();

  const start = (s: BluffState) => {
    state = s;
    chosen = [];
    mode = { at: 'table' };
    live.textContent = '';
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
    // Whatever comes next, somebody else may be looking: the device lies on the table again.
    pause: () => {
      if (state.phase === 'setup' || mode.at === 'table') return;
      chosen = [];
      mode = { at: 'table' };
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
