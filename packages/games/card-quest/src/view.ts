import type { GameContext, GameInstance, GameResult, NewGameOptions } from '@wp/game-core';
import { createHandover, createPeopleEditor, seatNames } from '@wp/party';
import { announce, clear, h } from '@wp/ui';
import { pictogram } from './art';
import { illustration, illustrationsLoaded, loadIllustrations } from './illustrations';
import { baseId, type MonsterCard } from './cards';
import { cardBlunder, cardFlavour, cardName, cardRules, keyNumber, penaltyText } from './cardtext';
import { HUMAN, advance, computerToAct, decline, due } from './driver';
import {
  FLEE_TARGET,
  SELL_RATE,
  actorOf,
  charityTarget,
  fightTotals,
  fleeBonus,
  fleeTurn,
  heroParts,
  isPerson,
  legalActions,
  monsterLoot,
  monsterStrength,
  newGame,
  peopleOf,
  playerParts,
  step,
  sum,
  surplus,
  REP_MAX,
  tableStrength,
  together,
  type Action,
  type Terms,
  type CardQuestState,
  type LogEvent,
  type Part,
  type Player,
  type Settings
} from './rules';
import { COACH_PREFERENCE, OLD_SETUP_PREFERENCE, readSettings } from './settings';
import { defOf } from './worlds';
import './styles.css';

type Mode = 'play' | 'sell' | 'give';

export function createCardQuest(context: GameContext): GameInstance<CardQuestState> {
  const { t, root } = context;
  let state: CardQuestState = started(0, readSettings(undefined));
  let disposed = false;
  let selected: string | null = null;
  let mode: Mode = 'play';
  /** The player chosen in the help form. */
  let offerSeat = -1;
  const picked = new Set<string>();
  let finishedSent = false;
  /*
   * Several people at one device (design § 10.5f). `holder`: who said "I am …" last; never saved, so a reload, a
   * pause or a page in the background starts at the handover again. `chosen`: who tapped their name at the fight
   * question (valid while the fight is unchanged). `lookFor`: who wants to look at their cards before answering an
   * offer. `me`: the seat whose private view is on the page — alone always the person, together the holder while a
   * decision of theirs is due, otherwise nobody (−1: the table that everybody may see).
   */
  let holder: number | null = null;
  let chosen: { seat: number; seq: number } | null = null;
  let lookFor: number | null = null;
  let me = HUMAN;
  /** The start screen asked for another number of computer players than fit (2–6 seats): said once, until the first move. */
  let clamped: { from: number; to: number } | null = null;
  /** What was due at the last redraw (several people): when it changes, the page brings the new one into view. */
  let shownDue = '';

  const live = h('div', { class: 'sr-only', 'aria-live': 'polite', role: 'status', 'data-testid': 'announcer' });
  const main = h('div', { class: 'cq', 'data-testid': 'card-quest' });
  root.append(main, live);

  /** Whether new games show coach tips: the in-game switch, else what the old setup remembered, else on. */
  function coachPreference(): boolean {
    const own = context.preferences?.get(COACH_PREFERENCE);
    return typeof own === 'boolean' ? own : readSettings(context.preferences?.get(OLD_SETUP_PREFERENCE)).coach;
  }

  /** Deals a new game with the start-screen settings (ADR 0017); computer players who start move at once. */
  function started(seed: number, settings: Settings): CardQuestState {
    // With several people the names come first (phase `setup`, saved); they deal with "Deal" (design § 10.5f).
    if (peopleOf(settings) > 1) return newGame(seed, settings);
    return advance(step(newGame(seed, settings), HUMAN, { a: 'start', settings })!);
  }

  /** Forgets who holds the device (after a reload, a pause, a new game). */
  function letGo(): void {
    shownDue = '';
    holder = null;
    chosen = null;
    lookFor = null;
  }

  /** The seat whose private view may be on the page now (see `me`). */
  function viewer(): number {
    if (!together(state)) return HUMAN;
    const d = due(state);
    if (holder === null) return -1;
    if (d.k === 'turn' || d.k === 'offer') return d.seat === holder ? holder : -1;
    if (d.k === 'ask') return state.fight?.actor === holder && d.seats.includes(holder) ? holder : -1;
    // The fighter who still holds the device rolls in private view; a helper's roll is the table's.
    if (d.k === 'roll') return d.seat === holder ? holder : -1;
    return -1;
  }

  /** "Since your last move" and reveals: per person with several people. */
  const seenOf = (seat: number) => (together(state) ? (state.seenBy?.[seat] ?? 0) : state.seen);
  const revealedOf = (seat: number) => (together(state) ? (state.revealedBy?.[seat] ?? 0) : (state.revealed ?? state.seen));

  /* ---------------------------------------------------------------- names */

  const seatName = (seat: number) => {
    if (seat === me) return t('you');
    if (isPerson(state, seat)) return state.names?.[seat] ?? t('you');
    return t(`npc.${seat}`);
  };
  const name = (card: string) => cardName(t, card);

  /* ---------------------------------------------------------------- acting */

  /** Applies the person's action, lets the computer players answer, saves and re-renders. */
  function act(action: Action, seat: number = me): void {
    me = viewer();
    clamped = null;
    const hint = seat === me ? currentHint() : null;
    const before = state.logSeq;
    const next = step(state, seat, action);
    if (!next) return;
    // A new choice of helper starts from the strongest again after anything but choosing.
    offerSeat = -1;
    next.seen = before;
    if (next.seenBy) next.seenBy[seat] = before;
    if (hint && !next.hints.includes(hint)) next.hints.push(hint);
    state = advance(next);
    if (action.a !== 'equip' && action.a !== 'unequip' && action.a !== 'upgrade') selected = null;
    if (mode !== 'play' && action.a !== 'equip') {
      mode = 'play';
      picked.clear();
    }
    context.requestSave();
    render();
    announce(live, [...newEvents().slice(-6).map(eventText), nextText()].join(' '));
    finishIfOver();
  }

  /**
   * Cards that hit the person without a fight — a trap (curse) or other card found around the corner, a curse
   * from another player — shown one by one with their picture, rules and what they took, until "Continue". Derived
   * from the log and `state.revealed` (persisted), so a reload during a reveal shows it again and one after
   * "Continue" does not.
   */
  function pendingReveals(): { card: string; by: number | null; lines: string[]; end: number }[] {
    const out: { card: string; by: number | null; lines: string[]; end: number }[] = [];
    // A finished game shows its end (the log still tells what hit the person last).
    if (state.phase === 'over') return out;
    const firstSeq = state.logSeq - state.log.length;
    if (me < 0) return out;
    const since = revealedOf(me);
    state.log.forEach((e, i) => {
      if (firstSeq + i < since) return;
      const found = e.e === 'open' && e.seat === me && defOf(e.card).type !== 'monster';
      const cursed = e.e === 'curse' && e.target === me;
      if (!found && !cursed) return;
      const lines: string[] = [];
      let j = i + 1;
      for (; j < state.log.length; j++) {
        const f = state.log[j]!;
        if (f.e !== 'penalty' || f.seat !== me) break;
        lines.push(eventText(f));
      }
      if (found && defOf(e.card).type !== 'curse') lines.push(t('reveal.toHand'));
      out.push({ card: e.card, by: cursed ? e.seat : null, lines, end: firstSeq + j });
    });
    return out;
  }

  function renderReveal(): HTMLElement {
    const r = pendingReveals()[0]!;
    const { type, lines: rules } = cardRules(t, r.card);
    // A curse that hits the person: say so, instead of the card's "play on another player" line.
    const def = defOf(r.card);
    const lines = def.type === 'curse' ? [t('reveal.effect', { effect: penaltyText(t, def.effect) })] : rules;
    const title = r.by === null ? t('reveal.open', { card: name(r.card) }) : t('reveal.curse', { name: seatName(r.by), card: name(r.card) });
    return h(
      'section',
      { class: 'cq-reveal cq-detail', 'data-testid': 'reveal', 'data-card': r.card, 'data-type': defOf(r.card).type, 'aria-labelledby': 'cq-reveal-title' },
      h('h3', { id: 'cq-reveal-title' }, title),
      bigPic(r.card),
      h('p', { class: 'cq-tile-type' }, type),
      h('ul', { class: 'cq-rules' }, ...lines.map((l) => h('li', {}, l))),
      h('p', { class: 'cq-flavour' }, cardFlavour(t, r.card)),
      r.lines.length > 0 ? h('div', {}, h('h4', {}, t('reveal.result')), h('ul', { 'data-testid': 'reveal-result' }, ...r.lines.map((l) => h('li', {}, l)))) : null,
      h(
        'div',
        { class: 'cq-detail-actions' },
        continueButton(r.end)
      )
    );
  }

  /** "Continue" after a reveal: acknowledged in the save; a held-down Enter (key repeat) does not skip it. */
  function continueButton(end: number): HTMLElement {
    const b = button(t('btn.continue'), () => {
      state = state.revealedBy ? { ...state, revealedBy: state.revealedBy.map((v, i) => (i === me ? end : v)) } : { ...state, revealed: end };
      context.requestSave();
      render();
    }, { primary: true, testid: 'reveal-continue' });
    b.addEventListener('keydown', (event) => {
      if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault();
    });
    return b;
  }

  function finishIfOver(): void {
    if (state.phase !== 'over' || finishedSent) return;
    finishedSent = true;
    // With several people: "won" if a person won alone, "draw" if a person shares the win (design § 10.5f).
    const people = state.players.flatMap((p, seat) => (p.personality === null ? [seat] : []));
    const human = state.winners.some((w) => people.includes(w));
    const outcome: GameResult['outcome'] = human ? (state.winners.length > 1 ? 'draw' : 'won') : 'lost';
    context.finished({ outcome, stats: { rounds: state.round, level: Math.max(...people.map((seat) => (state.players[seat] as Player).level)) } });
  }

  /* ---------------------------------------------------------------- texts */

  function nextText(): string {
    if (me < 0 && state.phase !== 'over') return tableText();
    if (pendingReveals().length > 0) return t('next.reveal');
    switch (state.phase) {
      case 'setup': // Unreachable: the view deals at once (ADR 0017); kept for the type.
      case 'prepare':
        return t('next.prepare');
      case 'after':
        return t('next.after');
      case 'fight': {
        const offer = state.fight?.offer;
        if (offer && offer.to === me) {
          const from = seatName(state.active);
          if (offer.terms.t === 'free') return t('offer.you.free', { name: from });
          if (offer.terms.t === 'stay') return t('offer.you.stay', { name: from, card: name(offer.terms.card) });
          return t('offer.you.help', { name: from, terms: termsOf(offer.terms) });
        }
        if (state.active === me) return t(someoneInterfered() ? 'next.fight.youAgain' : 'next.fight.you');
        return t('next.fight.react', { name: seatName(state.active) });
      }
      case 'flee': {
        // The helper flees after the fighter (owner 2026-10-27); the texts say whose roll it is.
        const helping = fleeTurn(state).seat === me && state.active !== me;
        if (currentMonsterNoFlee()) return t(helping ? 'next.flee.helper.none' : 'next.flee.none');
        return t(helping ? 'next.flee.helper' : 'next.flee', { need: Math.max(1, FLEE_TARGET - fleeBonus(state, me) - fleeMod()) });
      }
      case 'end': {
        const n = surplus(state);
        if (n === 0) return t('next.end');
        if (mode !== 'give') return t('next.end.surplus', { n });
        const to = charityTarget(state);
        return to >= 0 ? t('next.end.give', { n, name: seatName(to) }) : t('next.end.discard', { n });
      }
      case 'over': {
        if (state.winners.length > 1) return t('next.over.shared', { names: state.winners.map(seatName).join(t('r.separator')) });
        if (state.winners[0] === me) return t('next.over.won', { target: state.settings.target });
        return t('next.over.lost', { name: seatName(state.winners[0] ?? 1) });
      }
    }
  }

  /** What the table sees while nobody's private view is on the page (several people, design § 10.5f). */
  function tableText(): string {
    const d = due(state);
    const fighter = seatName(state.active);
    switch (d.k) {
      case 'turn':
        return t(state.phase === 'fight' ? 'pass.fight' : 'pass.turn', { name: seatName(d.seat) });
      case 'ask':
        return chosenNow() === d.seats[0] ? t('pass.react', { name: seatName(d.seats[0]!) }) : t('ask.text', { name: fighter });
      case 'offer': {
        if (lookFor === d.seat) return t('pass.look', { name: seatName(d.seat) });
        const offer = state.fight!.offer!;
        const to = seatName(d.seat);
        if (offer.terms.t === 'free') return t('offer.other.free', { name: fighter, to });
        if (offer.terms.t === 'stay') return t('offer.other.stay', { name: fighter, to, card: name(offer.terms.card) });
        return t('offer.other.help', { name: fighter, to, terms: termsOf(offer.terms) });
      }
      case 'roll': {
        const helping = d.seat !== state.active;
        const params = { name: seatName(d.seat), need: Math.max(1, FLEE_TARGET - fleeBonus(state, d.seat) - fleeMod()) };
        if (currentMonsterNoFlee()) return t(helping ? 'next.flee.other.helper.none' : 'next.flee.other.none', params);
        return t(helping ? 'next.flee.other.helper' : 'next.flee.other', params);
      }
      case 'none':
        return '';
    }
  }

  /** The person who tapped their name at the fight question, while the fight is as it was then. */
  const chosenNow = (): number | null => (chosen && chosen.seq === state.logSeq ? chosen.seat : null);

  const someoneInterfered = () => (state.fight?.against.length ?? 0) > 0 || (state.fight?.monsters.some((m) => m.boosters.length > 0) ?? false) || (state.fight?.monsters.length ?? 0) > 1;

  /** Whether the monster the person flees from next cannot be fled from at all. */
  function currentMonsterNoFlee(): boolean {
    const m = state.fight ? state.fight.monsters[fleeTurn(state).monster] : undefined;
    return m ? ((defOf(m.card) as MonsterCard).noFlee ?? false) : false;
  }

  function fleeMod(): number {
    const fight = state.fight;
    if (!fight) return 0;
    const m = fight.monsters[fleeTurn(state).monster];
    return m ? ((defOf(m.card) as MonsterCard).flee ?? 0) : 0;
  }

  const newEvents = (): LogEvent[] => {
    const firstSeq = state.logSeq - state.log.length;
    const since = me < 0 ? state.seen : seenOf(me);
    return state.log.filter((_, i) => firstSeq + i >= since);
  };

  /** Whether every penalty line that followed this failed flee in the log actually took something. */
  function blunderHit(flee: Extract<LogEvent, { e: 'flee' }>): boolean {
    const i = state.log.indexOf(flee);
    if (i < 0) return false;
    const lines: LogEvent[] = [];
    for (let j = i + 1; j < state.log.length; j++) {
      const e = state.log[j]!;
      if (e.e !== 'penalty' || e.seat !== flee.seat) break;
      lines.push(e);
    }
    return lines.length > 0 && lines.every((e) => e.e === 'penalty' && (e.card !== undefined || (e.n ?? 0) > 0));
  }

  /** An offer's terms as a phrase (inserted into offer and deal sentences). */
  function termsText(terms: { t: Terms['t']; n?: number | undefined; card?: string | undefined }): string {
    switch (terms.t) {
      case 'loot':
        return t(terms.n === 2 ? 'terms.loot.2' : 'terms.loot.1');
      case 'item':
        return t('terms.item', { card: terms.card ? name(terms.card) : '' });
      case 'stay':
        return t('terms.stay', { card: terms.card ? name(terms.card) : '' });
      default:
        return t(`terms.${terms.t}`);
    }
  }

  const termsOf = (terms: Terms) =>
    termsText({ t: terms.t, n: terms.t === 'loot' ? terms.n : undefined, card: terms.t === 'item' ? terms.item : terms.t === 'stay' ? terms.card : undefined });

  /**
   * A deal sentence in the form that fits who takes part: the person as subject (`.you`, no {name}), as addressee
   * (`.toYou`, no {to}), or two computer players (the plain key). The verbs agree in every language that way.
   */
  function dealLine(key: string, seat: number, to: number, params: Record<string, string | number> = {}): string {
    if (seat === me) return t(`${key}.you`, { to: seatName(to), ...params });
    if (to === me) return t(`${key}.toYou`, { name: seatName(seat), ...params });
    return t(key, { name: seatName(seat), to: seatName(to), ...params });
  }

  function eventText(e: LogEvent): string {
    const n = (seat: number) => seatName(seat);
    switch (e.e) {
      case 'turn':
        return t('log.turn', { name: n(e.seat) });
      case 'open':
        return t('log.open', { name: n(e.seat), card: name(e.card) });
      case 'rummage':
        return t('log.rummage', { name: n(e.seat) });
      case 'challenge':
        return t('log.challenge', { name: n(e.seat), card: name(e.card) });
      case 'boost':
        return t('log.boost', { name: n(e.seat), card: name(e.card), monster: name(e.monster) });
      case 'reinforce':
        return t('log.reinforce', { name: n(e.seat), card: name(e.card), monster: name(e.monster) });
      case 'oneshot':
        return t(e.side === 'hero' ? 'log.oneshot.hero' : 'log.oneshot.monster', { name: n(e.seat), card: name(e.card) });
      case 'escape':
        return t('log.escape', { name: n(e.seat), card: name(e.card) });
      case 'curse':
        if (e.target === me) return t('log.curse.toYou', { name: n(e.seat), card: name(e.card) });
        return t('log.curse', { name: n(e.seat), card: name(e.card), target: n(e.target) });
      case 'won':
        return t('log.won', { name: n(e.seat), levels: e.levels, loot: e.loot });
      case 'lost':
        if (e.helper === undefined) return t('log.lost', { name: n(e.seat) });
        return e.helper === me ? t('log.lost.helper.you', { name: n(e.seat) }) : t('log.lost.helper', { name: n(e.seat), helper: n(e.helper) });
      case 'flee': {
        const line = t(e.ok ? 'log.flee.ok' : 'log.flee.fail', { name: n(e.seat), roll: e.roll, total: e.total, monster: name(e.monster) });
        // The sentence speaks to the person ("you …"): only for their own loss, and only when the Blunder fully hit.
        const blunder = !e.ok && e.seat === me && blunderHit(e) ? cardBlunder(t, e.monster) : '';
        return blunder ? `${line} ${blunder}` : line;
      }
      case 'penalty':
        switch (e.p) {
          case 'level':
            return t('log.penalty.level', { name: n(e.seat), n: e.n ?? 0 });
          case 'slot':
          case 'best':
            return e.card ? t('log.penalty.item', { name: n(e.seat), card: name(e.card) }) : t('log.penalty.none', { name: n(e.seat) });
          case 'cards':
            return t('log.penalty.cards', { name: n(e.seat), n: e.n ?? 0 });
          case 'malus':
            return t('log.penalty.malus', { name: n(e.seat), n: e.n ?? 0 });
          case 'origin':
            return t('log.penalty.origin', { name: n(e.seat) });
          case 'profession':
            return t('log.penalty.profession', { name: n(e.seat) });
        }
        return '';
      case 'equip':
        return t('log.equip', { name: n(e.seat), card: name(e.card) });
      case 'sell':
        return t('log.sell', { name: n(e.seat), n: e.count, levels: e.levels });
      case 'play':
        return t('log.play', { name: n(e.seat), card: name(e.card) });
      case 'upgrade':
        return t('log.upgrade', { name: n(e.seat), card: name(e.card), item: name(e.item) });
      case 'give':
        if (e.to === me) return t('log.give.toYou', { name: n(e.seat), n: e.count });
        return t('log.give', { name: n(e.seat), n: e.count, to: n(e.to) });
      case 'offer':
        if (e.t === 'stay') return dealLine('log.offer.stay', e.seat, e.to, { card: e.card ? name(e.card) : '' });
        if (e.t === 'free') return dealLine('log.offer.free', e.seat, e.to);
        return dealLine('log.offer.help', e.seat, e.to, { terms: termsText({ t: e.t, n: e.n, card: e.card }) });
      case 'accept':
        return dealLine('log.accept', e.seat, e.to);
      case 'decline':
        return dealLine('log.decline', e.seat, e.to);
      case 'switch':
        return dealLine('log.switch', e.seat, e.to, { card: name(e.card) });
      case 'kept':
        if (e.t === 'item') return dealLine('log.kept.item', e.seat, e.to, { card: e.card ? name(e.card) : '' });
        if (e.t === 'favour') return dealLine('log.kept.favour', e.seat, e.to);
        if (e.t === 'free') return dealLine('log.kept.free', e.seat, e.to);
        return dealLine('log.kept.loot', e.seat, e.to, { n: e.n ?? 0 });
      case 'broken':
        return dealLine(`log.broken.${e.why}`, e.seat, e.to);
      case 'void':
        return dealLine('log.void', e.seat, e.to, { card: name(e.card) });
      case 'discard':
        return t('log.discard', { name: n(e.seat), n: e.count });
      case 'win':
        return t('log.win', { names: e.seats.map(n).join(t('r.separator')) });
    }
  }

  /** The coach hint for the current situation (shown once each, design § 7.1), or null. */
  function currentHint(): string | null {
    if (!state.settings.coach || state.phase === 'setup' || state.phase === 'over' || me < 0) return null;
    const self = state.players[me] as Player;
    const fresh = (id: string) => !state.hints.includes(id);
    const has = (type: string) => self.hand.some((c) => defOf(c).type === type);
    const myTurn = state.active === me;
    if (state.phase === 'fight' && state.fight?.offer?.to === me && fresh('offer')) return 'offer';
    if (myTurn && state.phase === 'fight' && fresh('fight')) return 'fight';
    if (myTurn && state.phase === 'fight' && !state.fight?.offer && fightTotals(state).hero <= fightTotals(state).monsters && fresh('help')) return 'help';
    if (!myTurn && state.phase === 'fight' && fresh('react')) return 'react';
    if (state.phase === 'flee' && fresh('flee')) return 'flee';
    if (myTurn && state.phase === 'end' && surplus(state) > 0 && fresh('charity')) return 'charity';
    if (myTurn && state.phase === 'after' && has('monster') && fresh('challenge')) return 'challenge';
    if (myTurn && (state.phase === 'prepare' || state.phase === 'after' || state.phase === 'end')) {
      if (has('item') && fresh('items')) return 'items';
      if (has('curse') && fresh('curse')) return 'curse';
      if (legalActions(state, me).some((a) => a.a === 'sell') && fresh('sell')) return 'sell';
    }
    return null;
  }

  /* ---------------------------------------------------------------- rendering helpers */

  const keyOf = (el: Element | null): string | null => el?.closest('[data-key]')?.getAttribute('data-key') ?? null;

  /**
   * Leaves the give-away mode when there is nothing (left) to give away, e.g. after equipping enough cards. The mode
   * itself is entered only by "End turn": until then the person may still equip, play and sell (like the classic rules).
   */
  function syncMode(): void {
    if (mode === 'give' && !(state.phase === 'end' && actorOf(state) === me && surplus(state) > 0)) {
      mode = 'play';
      picked.clear();
    }
  }

  /** Loads the pictures of the game's worlds and shows them once they are there (pictograms meanwhile). */
  function ensurePictures(): void {
    if (illustrationsLoaded(state.settings.worlds)) return;
    void loadIllustrations(state.settings.worlds).then(() => {
      if (!disposed && illustrationsLoaded(state.settings.worlds)) showPictures();
    });
  }

  /**
   * Puts pictures that arrived after the last redraw into place without redrawing: a full redraw replaced every
   * control, and one that happened between pressing and releasing a key or button swallowed that press.
   */
  function showPictures(): void {
    for (const el of main.querySelectorAll<HTMLElement>('.cq-tile[data-card]')) {
      const old = el.querySelector(':scope > .cq-art');
      if (old && !old.classList.contains('cq-art-il')) old.replaceWith(pic(el.dataset.card!));
    }
    for (const el of main.querySelectorAll<HTMLElement>('.cq-detail[data-card]')) {
      if (el.querySelector('[data-testid="detail-pic"]')) continue;
      const big = bigPic(el.dataset.card!);
      if (!big) continue;
      // The card detail shows the large picture on top instead of the small one; a revealed card below its title.
      el.querySelector(':scope > .cq-detail-head > .cq-art')?.remove();
      const title = el.querySelector(':scope > h3');
      if (title) title.after(big);
      else el.prepend(big);
    }
  }

  function render(): void {
    me = viewer();
    // Once the table is on the page the device lies in the middle: the next private decision starts at the handover,
    // even for the same person (their cards must not come back without "I am …").
    if (me < 0) holder = null;
    ensurePictures();
    syncMode();
    const focusKey = keyOf(document.activeElement && root.contains(document.activeElement) ? document.activeElement : null);
    clear(main);
    main.setAttribute('dir', t.direction);
    // Phase and seat on turn, for tests and styling (public information only).
    main.dataset.phase = state.phase;
    main.dataset.active = String(state.active);
    // Whose private view is on the page: "private" (alone always) or "table" (several people, nobody's cards).
    main.dataset.view = me < 0 ? 'table' : 'private';
    main.append(...renderPlay());
    if ((together(state) || state.phase === 'setup') && bringDueIntoView()) return;
    if (!focusKey) return;
    // Keep focus on the same control; if it is gone (the step moved on), go to the next main action or its text.
    const same = main.querySelector<HTMLElement>(`[data-key="${CSS.escape(focusKey)}"]`);
    const fallback =
      main.querySelector<HTMLElement>('[data-testid="reveal-continue"]') ??
      main.querySelector<HTMLElement>('.cq-actions button.primary:not([disabled])') ??
      main.querySelector<HTMLElement>('.cq-next-text');
    (same ?? fallback)?.focus();
  }

  /**
   * Several people (design § 10.5f): with six seats the players alone fill a phone screen, so whoever takes the device
   * would see nothing to do. When whose move it is or what is asked changes (deal, "I am …", a reveal, "Continue", the
   * table's turn, giving cards away), the control that is due comes into view and gets the focus; no smooth scrolling
   * for people who asked for reduced motion. One person alone keeps today's behaviour.
   */
  function bringDueIntoView(): boolean {
    if (!together(state) || state.phase === 'over') return false;
    const d = due(state);
    const key = [state.phase, d.k, 'seat' in d ? d.seat : (d.k === 'ask' ? d.seats.join() : ''), me, pendingReveals().length, mode, chosenNow(), lookFor].join('|');
    if (key === shownDue) return false;
    shownDue = key;
    const pick = (sel: string) => main.querySelector<HTMLElement>(sel);
    let target: HTMLElement | null;
    let block: ScrollLogicalPosition = 'center';
    if (state.phase === 'setup') target = pick('[data-testid="deal"]');
    else if (pick('[data-testid="reveal-continue"]')) target = pick('[data-testid="reveal-continue"]');
    else if (me < 0) target = pick('[data-testid="i-am"]') ?? pick('[data-testid="table-turn"]');
    else if (mode === 'give') {
      // The cards to choose are below the actions: the actions at the top, the hand under them.
      target = pick('[data-testid="actions"]');
      block = 'start';
    } else target = pick('.cq-actions button.primary:not([disabled])') ?? pick('.cq-next-text');
    if (!target) return false;
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView?.({ block, behavior: reduced ? 'auto' : 'smooth' });
    (target.matches('button, [tabindex]') ? target : target.querySelector<HTMLElement>('button:not([disabled])') ?? target).focus({ preventScroll: true });
    return true;
  }

  /** The card's picture: its illustration (small in tiles), or the pictogram for cards without one. */
  function pic(card: string): HTMLElement {
    const drawn = illustration(baseId(card));
    const span = h('span', { class: drawn ? 'cq-art cq-art-il' : 'cq-art' });
    span.innerHTML = drawn ?? pictogram(card);
    return span;
  }

  /** The large illustration at the top of the card detail (none for cards without one). */
  function bigPic(card: string): HTMLElement | null {
    const drawn = illustration(baseId(card));
    if (!drawn) return null;
    const figure = h('div', { class: 'cq-detail-pic', 'data-testid': 'detail-pic' });
    figure.innerHTML = drawn;
    return figure;
  }

  /** A compact card tile (button). */
  function tile(card: string, opts: { key: string; onClick: () => void; pressed?: boolean | undefined; hint?: string | undefined; testid?: string; parts?: readonly number[] | undefined }): HTMLButtonElement {
    const def = defOf(card);
    const num = keyNumber(card);
    // An item with upgrades shows its total bonus and, below it, what it is made of (own bonus, then each upgrade).
    const total = opts.parts
      ? h('span', { class: 'cq-tile-num cq-tile-total', 'data-testid': `total-${card}` }, signed(opts.parts.reduce((a, b) => a + b, 0)), h('span', { class: 'cq-tile-sum' }, opts.parts.map(signed).join(' ')))
      : null;
    return h(
      'button',
      {
        type: 'button',
        class: 'cq-tile',
        'data-type': def.type,
        'data-key': opts.key,
        'data-card': card,
        'data-testid': opts.testid ?? `card-${card}`,
        'aria-pressed': opts.pressed === undefined ? undefined : String(opts.pressed),
        onclick: opts.onClick
      },
      pic(card),
      h('span', { class: 'cq-tile-text' }, h('span', { class: 'cq-tile-name' }, name(card)), h('span', { class: 'cq-tile-type' }, t(`type.${def.type}`), opts.hint ? ` · ${opts.hint}` : '')),
      total ?? (num ? h('span', { class: 'cq-tile-num' }, num) : null)
    );
  }

  const signed = (n: number) => (n >= 0 ? `+${n}` : `−${-n}`);

  /** A world's short name: its start-screen label up to the dash or colon before the families. */
  const worldName = (world: string) => t(`world.${world}`).split(/\s*[—–―:]\s*/)[0]!;

  const button = (label: string, onclick: () => void, opts: { primary?: boolean; testid?: string; key?: string; disabled?: boolean } = {}) =>
    h(
      'button',
      { type: 'button', class: opts.primary ? 'primary' : undefined, 'data-testid': opts.testid, 'data-key': opts.key ?? opts.testid, disabled: opts.disabled, onclick },
      label
    );

  /* ---------------------------------------------------------------- play screen */

  function renderPlay(): HTMLElement[] {
    if (state.phase === 'setup') return [renderNames()];
    const out: HTMLElement[] = [];
    const s = state.settings;
    out.push(
      h(
        'p',
        { class: 'cq-round', 'data-testid': 'round' },
        s.roundLimit > 0 ? t('status.roundLimit', { round: state.round, limit: s.roundLimit, target: s.target }) : t('status.round', { round: state.round, target: s.target })
      )
    );
    // A "Random" game names the worlds it drew (the start screen only said "Random").
    if (s.randomWorlds) out.push(h('p', { class: 'cq-worlds', 'data-testid': 'worlds' }, t('status.worlds', { worlds: s.worlds.map(worldName).join(t('r.separator')) })));
    if (together(state)) out.push(seatsLine());
    const note = clampedNote();
    if (note) out.push(note);
    out.push(renderPlayers());
    const next = h('div', { class: 'cq-next', 'data-testid': 'next' }, h('p', { class: 'cq-next-text', tabindex: '-1' }, nextText()));
    const hint = currentHint();
    if (hint) next.append(h('p', { class: 'cq-hint', 'data-testid': 'hint' }, t(`hint.${hint}`)));
    out.push(next);
    const recent = newEvents().filter((e) => e.e !== 'turn' || e.seat !== me);
    if (recent.length > 0 && state.phase !== 'over') {
      out.push(h('section', { class: 'cq-recent', 'aria-labelledby': 'cq-recent-title' }, h('h3', { id: 'cq-recent-title' }, t(me < 0 ? 'log.new.table' : 'log.new')), h('ul', {}, ...recent.slice(-12).map((e) => h('li', {}, eventText(e))))));
    }
    // Several people and nobody's decision in private: the table that everybody may see (design § 10.5f).
    if (me < 0) {
      if (state.fight) out.push(renderFight());
      out.push(renderTableTurn());
      out.push(renderLog());
      out.push(renderCoachToggle());
      return out;
    }
    // While a card is revealed, only the reveal and the log: the hand, the actions and the coach switch wait.
    if (pendingReveals().length > 0) {
      out.push(renderReveal());
      out.push(renderLog());
      return out;
    }
    if (state.fight) out.push(renderFight());
    out.push(renderActions());
    out.push(renderHand());
    out.push(renderMine());
    out.push(renderLog());
    out.push(renderCoachToggle());
    return out;
  }

  /* ---------------------------------------------------------------- several people (design § 10.5f) */

  /** Hands the device to `seat`: nothing of theirs is on the page until they say "I am …". */
  function handover(seat: number): HTMLElement {
    return createHandover({
      t,
      name: seatName(seat),
      open: () => {
        holder = seat;
        lookFor = null;
        render();
      }
    });
  }

  /** What the table does while nobody's private view is on the page: a handover, the fight question, an offer, a roll. */
  function renderTableTurn(): HTMLElement {
    const box = h('div', { class: 'cq-actions cq-table-turn', 'data-testid': 'table-turn' });
    const d = due(state);
    switch (d.k) {
      case 'turn':
        box.append(handover(d.seat));
        break;
      case 'ask': {
        const first = d.seats[0]!;
        if (chosenNow() === first) {
          box.append(handover(first));
          break;
        }
        chosen = null;
        const names = h('div', { class: 'cq-ask-names', role: 'group', 'aria-label': t('ask.label') });
        for (const seat of d.seats) {
          names.append(button(seatName(seat), () => {
            chosen = { seat, seq: state.logSeq };
            const others = d.seats.filter((x) => x !== seat);
            if (others.length > 0) state = decline(state, others);
            if (chosen.seq !== state.logSeq) chosen = null;
            context.requestSave();
            render();
            finishIfOver();
          }, { testid: `ask-${seat}` }));
        }
        box.append(
          h('p', { class: 'cq-muted' }, t('ask.label')),
          names,
          button(t('ask.nobody'), () => {
            state = decline(state, d.seats);
            context.requestSave();
            render();
            announce(live, [...newEvents().slice(-6).map(eventText), nextText()].join(' '));
            finishIfOver();
          }, { primary: true, testid: 'ask-nobody' })
        );
        break;
      }
      case 'offer':
        if (lookFor === d.seat) {
          box.append(handover(d.seat));
          break;
        }
        box.append(
          h('p', { class: 'cq-offer-text', 'data-testid': 'offer-text' }, nextText()),
          button(t('btn.accept'), () => act({ a: 'accept' }, d.seat), { primary: true, testid: 'accept' }),
          button(t('btn.decline'), () => act({ a: 'decline' }, d.seat), { primary: true, testid: 'decline' }),
          button(t('offer.look', { name: seatName(d.seat) }), () => {
            lookFor = d.seat;
            render();
          }, { testid: 'offer-look' })
        );
        break;
      case 'roll':
        box.append(button(t(currentMonsterNoFlee() ? 'btn.blunder.for' : 'btn.roll.for', { name: seatName(d.seat) }), () => act({ a: 'roll' }, d.seat), { primary: true, testid: 'roll' }));
        break;
      case 'none':
        break;
    }
    return box;
  }

  /** How many sit at the table, people and computer players (several people; design § 10.5f). */
  const seatsLine = () => h('p', { class: 'cq-worlds', 'data-testid': 'seats' }, t('status.seats', { people: peopleOf(state.settings), computers: state.settings.opponents }));

  /** Never changes a number silently: the start screen's computer players were clamped to 2–6 seats. */
  const clampedNote = () => (clamped ? h('p', { class: 'cq-hint', role: 'status', 'data-testid': 'clamped' }, t('status.clamped', clamped)) : null);

  /** Names before the deal (several people): as many as people, the last names of this device filled in. */
  function renderNames(): HTMLElement {
    const people = peopleOf(state.settings);
    const editor = createPeopleEditor({ t, min: people, max: people, names: context.people?.get(), change: () => {} });
    const deal = button(t('names.deal'), () => {
      const names = seatNames(editor.names(), people, people, (n) => t('party.player', { n }));
      // Keep the other names of this device for games with more people.
      const known = context.people?.get();
      const rest = Array.isArray(known) ? known.filter((n): n is string => typeof n === 'string' && !names.includes(n)) : [];
      context.people?.set([...names, ...rest].slice(0, 6));
      const next = step(state, HUMAN, { a: 'start', settings: state.settings, names });
      if (!next) return;
      letGo();
      clamped = null;
      state = advance(next);
      context.requestSave();
      render();
    }, { primary: true, testid: 'deal' });
    return h(
      'section',
      { class: 'cq-names wp-stack', 'data-testid': 'names' },
      editor.el,
      h('p', { class: 'cq-muted' }, t('names.order')),
      seatsLine(),
      clampedNote(),
      h('div', { class: 'cq-actions' }, deal)
    );
  }

  function strengthOf(seat: number): number {
    return sum(playerParts(state.players[seat] as Player));
  }

  function renderPlayers(): HTMLElement {
    const list = h('ul', { class: 'cq-players', 'data-testid': 'players' });
    state.players.forEach((p, seat) => {
      const facts = [t('table.level', { n: p.level }), t('table.strength', { n: strengthOf(seat) }), t('table.cards', { n: p.hand.length })];
      if (p.malus > 0) facts.push(t('table.malus', { n: p.malus }));
      facts.push(t('table.rep', { n: p.rep, max: REP_MAX }));
      if (p.favours.length > 0) facts.push(t('table.favours', { n: p.favours.length }));
      const withUpgrades = (item: string) => {
        const ups = upgradesOf(p, item);
        return ups.length > 0 ? t('gear.upgraded', { item: name(item), upgrades: ups.map(name).join(t('r.separator')) }) : name(item);
      };
      const gear = [...[...p.origins, ...p.professions].map(name), ...p.equipped.map(withUpgrades)].join(t('r.separator')) || t('table.nothing');
      list.append(
        h(
          'li',
          { class: 'cq-player', 'data-active': String(seat === state.active), 'data-testid': `player-${seat}` },
          h('details', {}, h(
            'summary',
            {},
            h('span', { class: 'cq-player-name' }, seatName(seat), p.personality ? h('span', { class: 'cq-muted' }, ` · ${t(`personality.${p.personality}`)}`) : null, seat === state.active ? h('span', { class: 'cq-turn' }, ` · ${t('table.active')}`) : null),
            h('span', { class: 'cq-player-facts' }, facts.join(' · '), h('span', { class: 'cq-stars', 'aria-hidden': 'true' }, ` ${'★'.repeat(p.rep)}${'☆'.repeat(REP_MAX - p.rep)}`))
          ), h('p', { class: 'cq-player-gear' }, p.personality ? `${t(`personality.${p.personality}.desc`)} ` : '', gear))
        )
      );
    });
    return h('section', { class: 'cq-table', 'aria-label': t('table.title') }, list);
  }

  function partsList(parts: Part[], seat: number): HTMLElement {
    const label = (p: Part) => {
      if (p.source === 'level') return t('part.level');
      if (p.source === 'malus') return t('part.malus');
      if (p.source.startsWith('set:')) return t('part.set', { name: t(`set.${p.source.slice(4)}`) });
      if (p.source.startsWith('vs:')) return t('part.vs', { name: seatName(seat) });
      if (p.source.startsWith('help:')) return t('part.help', { name: seatName(Number(p.source.slice(5))) });
      return name(p.source);
    };
    return h('ul', { class: 'cq-parts' }, ...parts.map((p) => h('li', {}, `${label(p)} ${p.value >= 0 ? '+' : '−'}${Math.abs(p.value)}`)));
  }

  function renderFight(): HTMLElement {
    const fight = state.fight!;
    const totals = fightTotals(state);
    const hero = seatName(state.active);
    const mine = state.active === me;
    const win = totals.hero > totals.monsters;
    const verdict = mine ? t(win ? 'fight.verdict.win' : 'fight.verdict.lose') : t(win ? 'fight.verdict.other.win' : 'fight.verdict.other.lose', { name: hero });
    // Hero against monsters side by side, each number under its label (owner UX review 2026-12-22).
    const side = (label: string, n: number, testid: string) =>
      h('div', { class: 'cq-side', 'data-testid': testid }, h('span', { class: 'cq-side-label' }, label), h('span', { class: 'cq-side-num' }, String(n)));
    const monsters = h('div', { class: 'cq-fight-monsters' });
    fight.monsters.forEach((m, i) => {
      const parts = monsterStrength(state, i);
      monsters.append(
        h(
          'div',
          { class: 'cq-fight-monster' },
          tile(m.card, { key: `fight-${i}`, onClick: () => select(m.card), testid: `fight-monster-${i}` }),
          h('p', { class: 'cq-strong' }, t('table.strength', { n: Math.max(1, sum(parts)) })),
          partsList(parts, state.active)
        )
      );
    });
    const levels = fight.monsters.reduce((a, m) => a + (defOf(m.card) as MonsterCard).levels, 0);
    const loot = fight.monsters.reduce((a, m) => a + monsterLoot(m), 0);
    const played = (ids: string[], label: string) => (ids.length > 0 ? h('p', {}, `${label}: ${ids.map(name).join(t('r.separator'))}`) : null);
    return h(
      'section',
      { class: 'cq-fight', 'aria-labelledby': 'cq-fight-title', 'data-testid': 'fight' },
      h('h3', { id: 'cq-fight-title' }, t('fight.title')),
      h(
        'div',
        { class: 'cq-compare', 'data-testid': 'compare' },
        side(hero, totals.hero, 'compare-hero'),
        h('span', { class: 'cq-compare-sep', 'aria-hidden': 'true' }, ':'),
        side(t('fight.side.monsters'), totals.monsters, 'compare-monsters')
      ),
      h('p', { class: 'cq-forecast', 'data-testid': 'forecast', 'data-win': String(win) }, h('span', { class: 'cq-forecast-icon', 'aria-hidden': 'true' }, win ? '▲' : '▼'), verdict),
      h('div', { class: 'cq-fight-hero' }, partsList(heroParts(state), state.active)),
      monsters,
      fight.helper !== null && fight.deal
        ? h('p', { 'data-testid': 'helper' }, t('fight.helper', { name: seatName(fight.helper), n: tableStrength(state, fight.helper), terms: termsOf(fight.deal) }))
        : null,
      fight.turncoat !== null ? h('p', { 'data-testid': 'turncoat' }, t('fight.turncoat', { name: seatName(fight.turncoat), n: tableStrength(state, fight.turncoat) })) : null,
      played(fight.hero, t('fight.for', { name: hero })),
      played(fight.against, t('fight.against')),
      h('p', { class: 'cq-muted' }, t('fight.reward', { levels, loot })),
      fight.rolls.length > 0 ? h('p', {}, t('fight.rolls', { rolls: fight.rolls.join(t('r.separator')) })) : null,
      renderHelpForm()
    );
  }

  /** The fighter's offers (design § 5.6): one player and one of the fixed terms, then "Make the offer". */
  function renderHelpForm(): HTMLElement | null {
    const fight = state.fight;
    if (!fight || state.phase !== 'fight' || state.active !== me || actorOf(state) !== me || fight.offer) return null;
    const offers = legalActions(state, me).filter((a): a is Extract<Action, { a: 'offer' }> => a.a === 'offer');
    if (offers.length === 0) return null;
    // Strongest possible helper first (ties: seat order).
    const seats = [...new Set(offers.map((o) => o.to))].sort((a, b) => tableStrength(state, b) - tableStrength(state, a) || a - b);
    if (!seats.includes(offerSeat)) offerSeat = seats[0]!;
    const who = h('select', { id: 'cq-help-who', 'data-testid': 'help-who', 'data-key': 'help-who' }) as HTMLSelectElement;
    for (const seat of seats) {
      const p = state.players[seat] as Player;
      who.append(h('option', { value: String(seat), selected: seat === offerSeat }, t('fight.help.option', { name: seatName(seat), n: tableStrength(state, seat), rep: p.rep, max: REP_MAX })));
    }
    const terms = h('select', { id: 'cq-help-terms', 'data-testid': 'help-terms', 'data-key': 'help-terms' }) as HTMLSelectElement;
    const mine = offers.filter((o) => o.to === offerSeat);
    mine.forEach((o, i) => terms.append(h('option', { value: String(i) }, termsOf(o.terms))));
    who.addEventListener('change', () => {
      offerSeat = Number(who.value);
      render();
    });
    return h(
      'fieldset',
      { class: 'cq-help', 'data-testid': 'help' },
      h('legend', {}, t('fight.help.title')),
      h('label', { for: 'cq-help-who' }, t('fight.help.who')),
      who,
      h('label', { for: 'cq-help-terms' }, t('fight.help.offer')),
      terms,
      button(t('fight.help.ask'), () => {
        const offer = mine[Number(terms.value)];
        if (offer) act(offer);
      }, { testid: 'help-ask' })
    );
  }

  function renderActions(): HTMLElement {
    const bar = h('div', { class: 'cq-actions', 'data-testid': 'actions' });
    const actor = actorOf(state);
    const calm = state.active === me && (state.phase === 'prepare' || state.phase === 'after' || state.phase === 'end');
    if (mode === 'sell') {
      const { total, levels } = sellValue();
      bar.append(
        h('p', { class: 'cq-muted' }, t('sell.title', { sum: total, levels }), ' ', t('sell.need', { rate: SELL_RATE })),
        button(t('btn.sell', { n: levels }), () => act({ a: 'sell', cards: [...picked] }), { primary: true, testid: 'sell', disabled: !sellLegal() }),
        button(t('btn.cancel'), () => {
          mode = 'play';
          picked.clear();
          render();
        }, { testid: 'cancel' })
      );
      return bar;
    }
    if (state.phase === 'over' || actor !== me) return bar;
    switch (state.phase) {
      case 'prepare':
        bar.append(button(t('btn.open'), () => act({ a: 'open' }), { primary: true, testid: 'open' }));
        break;
      case 'after':
        bar.append(button(t('btn.rummage'), () => act({ a: 'rummage' }), { primary: true, testid: 'rummage' }));
        break;
      case 'fight':
        if (state.fight?.offer) {
          // The offer is repeated next to its answers (on a phone the "next" box is far above), both answers equal.
          bar.append(
            h('p', { class: 'cq-offer-text', 'data-testid': 'offer-text' }, nextText()),
            button(t('btn.accept'), () => act({ a: 'accept' }), { primary: true, testid: 'accept' }),
            button(t('btn.decline'), () => act({ a: 'decline' }), { primary: true, testid: 'decline' })
          );
          break;
        }
        bar.append(button(t(state.active === me ? 'btn.fight' : 'btn.letBe'), () => act({ a: 'pass' }), { primary: true, testid: 'pass' }));
        break;
      case 'flee':
        bar.append(button(t(currentMonsterNoFlee() ? 'btn.blunder' : 'btn.roll'), () => act({ a: 'roll' }), { primary: true, testid: 'roll' }));
        break;
      case 'end': {
        const n = surplus(state);
        if (n === 0) bar.append(button(t('btn.end'), () => act({ a: 'end', give: [] }), { primary: true, testid: 'end' }));
        else if (mode !== 'give') {
          // Too many cards: "End turn" first asks which ones to give away.
          bar.append(
            button(t('btn.end'), () => {
              mode = 'give';
              picked.clear();
              selected = null;
              render();
            }, { primary: true, testid: 'end' })
          );
        } else {
          const label = charityTarget(state) >= 0 ? t('btn.give', { n }) : t('btn.discard', { n });
          bar.append(
            button(label, () => act({ a: 'end', give: [...picked] }), { primary: true, testid: 'end', disabled: picked.size !== n }),
            button(t('btn.cancel'), () => {
              mode = 'play';
              picked.clear();
              render();
            }, { testid: 'give-cancel' })
          );
        }
        break;
      }
    }
    if (calm && legalActions(state, me).some((a) => a.a === 'sell') && mode === 'play') {
      bar.append(
        button(t('btn.sellMode'), () => {
          mode = 'sell';
          picked.clear();
          selected = null;
          render();
        }, { testid: 'sell-mode' })
      );
    }
    return bar;
  }

  function sellValue(): { total: number; levels: number } {
    const self = state.players[me] as Player;
    const extra = self.professions.reduce((a, p) => a + ((defOf(p) as { sell?: number }).sell ?? 0), 0);
    const total = [...picked].reduce((a, c) => a + ((defOf(c) as { value?: number }).value ?? 0) + extra, 0);
    return { total, levels: Math.max(0, Math.min(Math.floor(total / SELL_RATE), state.settings.target - 1 - self.level)) };
  }

  const sellLegal = () => picked.size > 0 && step(state, me, { a: 'sell', cards: [...picked] }) !== null;

  /** Legal actions of the person that involve `card`. */
  function actionsFor(card: string): { label: string; action: Action; testid: string }[] {
    const out: { label: string; action: Action; testid: string }[] = [];
    for (const a of legalActions(state, me)) {
      switch (a.a) {
        case 'equip':
          if (a.card === card) out.push({ label: t('act.equip'), action: a, testid: 'act-equip' });
          break;
        case 'unequip':
          if (a.card === card) out.push({ label: t('act.unequip'), action: a, testid: 'act-unequip' });
          break;
        case 'play':
          if (a.card === card) out.push({ label: t('act.play'), action: a, testid: 'act-play' });
          break;
        case 'challenge':
          if (a.card === card) out.push({ label: t('act.challenge'), action: a, testid: 'act-challenge' });
          break;
        case 'upgrade':
          if (a.card === card) out.push({ label: t('act.upgrade', { name: name(a.item) }), action: a, testid: `act-upgrade-${a.item}` });
          break;
        case 'curse':
          if (a.card === card) out.push({ label: t('act.curse', { name: seatName(a.target) }), action: a, testid: `act-curse-${a.target}` });
          break;
        case 'boost':
          if (a.card === card) out.push({ label: t('act.boost', { name: name(state.fight!.monsters[a.monster]!.card) }), action: a, testid: `act-boost-${a.monster}` });
          break;
        case 'reinforce':
          if (a.card === card || a.monster === card) out.push({ label: t('act.reinforce', { name: name(a.monster) }), action: a, testid: `act-reinforce-${a.monster}` });
          break;
        case 'oneshot': {
          if (a.card !== card) break;
          const def = defOf(card);
          const label =
            def.type === 'oneshot' && def.turncoat
              ? t('act.switch')
              : def.type === 'oneshot' && def.escape
              ? t('act.escape')
              : a.side === 'monster'
                ? t('act.monster')
                : state.active === me
                  ? t('act.hero.you')
                  : t('act.hero.other', { name: seatName(state.active) });
          out.push({ label, action: a, testid: `act-oneshot-${a.side}` });
          break;
        }
        default:
          break;
      }
    }
    return out;
  }

  function select(card: string): void {
    selected = selected === card ? null : card;
    render();
    if (selected) main.querySelector<HTMLElement>('[data-testid="detail"]')?.focus();
    else focusCard(card);
  }

  /** Focus back on a card's info button (or its tile), e.g. after its detail was closed — never on a main action. */
  function focusCard(card: string): void {
    const info = [...main.querySelectorAll<HTMLElement>('.cq-info')].find((b) => b.dataset.testid === `info-${card}`);
    const tileEl = [...main.querySelectorAll<HTMLElement>('.cq-tile')].find((b) => b.dataset.card === card);
    (info ?? tileEl)?.focus();
  }

  function why(card: string): string {
    const def = defOf(card);
    const type = def.type;
    if (def.type === 'oneshot' && def.turncoat) return t('card.why.switch');
    if (type === 'booster' || type === 'oneshot' || type === 'reinforcement') return t('card.why.fightOnly');
    if (['item', 'upgrade', 'levelup', 'windfall', 'origin', 'profession', 'double'].includes(type)) return t('card.why.ownTurn');
    return t('card.why.notNow');
  }

  /** Whether a card can be picked in the current give-away or sell mode. */
  function pickable(card: string): boolean {
    const self = state.players[me] as Player;
    if (mode === 'give') return self.hand.includes(card);
    if (mode === 'sell') return ['item', 'oneshot'].includes(defOf(card).type) && (self.hand.includes(card) || self.pack.includes(card) || self.equipped.includes(card));
    return false;
  }

  function renderDetail(card: string): HTMLElement {
    const { type, lines } = cardRules(t, card);
    const blunder = cardBlunder(t, card);
    const actions =
      mode === 'play'
        ? actionsFor(card)
        : pickable(card)
          ? [{ label: t(picked.has(card) ? 'act.unpick' : 'act.pick'), action: null, testid: 'act-pick' }]
          : [];
    const close = button(t('btn.close'), () => {
      selected = null;
      render();
      focusCard(card);
    }, { testid: 'detail-close' });
    const big = bigPic(card);
    const self = state.players[me] as Player;
    const onItem = self.upgrades.find((u) => u.card === card)?.item;
    const ups = upgradesOf(self, card);
    return h(
      'section',
      { class: 'cq-detail', id: 'cq-detail', 'data-card': card, 'data-type': defOf(card).type, tabindex: '-1', 'data-testid': 'detail', 'aria-labelledby': 'cq-detail-title' },
      big,
      h('div', { class: 'cq-detail-head' }, big ? null : pic(card), h('div', {}, h('h3', { id: 'cq-detail-title' }, name(card)), h('p', { class: 'cq-tile-type' }, type))),
      h('ul', { class: 'cq-rules' }, ...lines.map((l) => h('li', {}, l))),
      onItem ? h('p', { class: 'cq-detail-attached', 'data-testid': 'detail-attached' }, t('eq.attached', { name: name(onItem) })) : null,
      ups.length > 0
        ? h('p', { class: 'cq-detail-attached', 'data-testid': 'detail-total' }, t('detail.total', { upgrades: ups.map(name).join(t('r.separator')), n: signed([card, ...ups].map(bonusOf).reduce((a, b) => a + b, 0)) }))
        : null,
      h('p', { class: 'cq-flavour' }, cardFlavour(t, card)),
      blunder ? h('p', { class: 'cq-blunder', 'data-testid': 'detail-blunder' }, t('detail.blunder', { text: blunder })) : null,
      h(
        'div',
        { class: 'cq-detail-actions' },
        ...actions.map((a) => button(a.label, () => (a.action ? act(a.action) : toggle(card)), { primary: true, testid: a.testid, key: `${a.testid}-${card}` })),
        actions.length === 0 && mode === 'play' && (state.players[me] as Player).hand.includes(card) ? h('p', { class: 'cq-muted' }, why(card)) : null,
        close
      )
    );
  }

  function renderHand(): HTMLElement {
    const self = state.players[me] as Player;
    const legal = legalActions(state, me);
    const playable = (c: string) => legal.some((a) => ('card' in a && a.card === c) || (a.a === 'reinforce' && a.monster === c));
    const grid = h('div', { class: 'cq-grid', role: 'group', 'aria-labelledby': 'cq-hand-title' });
    for (const c of self.hand) {
      grid.append(
        pickOrTile(c, 'hand', {
          pressed: mode === 'play' ? selected === c : undefined,
          hint: mode === 'play' && playable(c) ? t('hand.playable') : undefined
        })
      );
    }
    const section = h(
      'section',
      { class: 'cq-hand', 'data-testid': 'hand' },
      h('h3', { id: 'cq-hand-title' }, t('hand.title', { n: self.hand.length })),
      self.hand.length === 0 ? h('p', { class: 'cq-muted' }, t('hand.empty')) : grid
    );
    if (selected && (isVisible(selected) || self.origins.includes(selected) || self.professions.includes(selected) || self.doubles.includes(selected))) {
      section.append(renderDetail(selected));
    } else if (selected && !isVisible(selected)) selected = null;
    return section;
  }

  const isInFight = (card: string) => state.fight?.monsters.some((m) => m.card === card) ?? false;
  const isVisible = (card: string) => {
    const self = state.players[me] as Player;
    return self.hand.includes(card) || self.equipped.includes(card) || self.pack.includes(card) || self.upgrades.some((u) => u.card === card) || isInFight(card);
  };

  function toggle(card: string): void {
    if (picked.has(card)) picked.delete(card);
    else picked.add(card);
    render();
  }

  /**
   * A card tile. In the give-away and sell modes a pickable tile toggles its selection, and an info button next
   * to it opens the card detail, so the card can be read before it is chosen (owner feedback B1). Elsewhere the
   * tile opens the detail.
   */
  function pickOrTile(c: string, prefix: string, extra: { pressed?: boolean | undefined; hint?: string | undefined; parts?: readonly number[] | undefined } = {}): HTMLElement {
    if (!pickable(c)) return tile(c, { key: `${prefix}-${c}`, pressed: extra.pressed, hint: extra.hint, parts: extra.parts, onClick: () => select(c) });
    return h(
      'div',
      { class: 'cq-pick' },
      tile(c, { key: `${prefix}-${c}`, pressed: picked.has(c), hint: extra.hint, parts: extra.parts, onClick: () => toggle(c) }),
      h(
        'button',
        {
          type: 'button',
          class: 'cq-info',
          'data-testid': `info-${c}`,
          'data-key': `info-${prefix}-${c}`,
          'aria-label': t('card.info', { name: name(c) }),
          'aria-expanded': String(selected === c),
          'aria-controls': selected === c ? 'cq-detail' : undefined,
          onclick: () => select(c)
        },
        h('span', { 'aria-hidden': 'true' }, 'i')
      )
    );
  }

  function renderMine(): HTMLElement {
    const self = state.players[me] as Player;
    const tiles = (cards: string[], prefix: string) => h('div', { class: 'cq-grid' }, ...cards.map((c) => stack(c, prefix)));
    const character = [...self.origins, ...self.professions, ...self.doubles];
    return h(
      'section',
      { class: 'cq-mine', 'data-testid': 'mine', 'aria-labelledby': 'cq-mine-title' },
      h('h3', { id: 'cq-mine-title' }, t('mine.title')),
      self.equipped.length > 0 ? tiles(self.equipped, 'eq') : h('p', { class: 'cq-muted' }, t('table.nothing')),
      h('h4', {}, t('mine.character')),
      character.length > 0 ? tiles(character, 'ch') : h('p', { class: 'cq-muted' }, t('mine.none')),
      self.pack.length > 0 ? h('h4', {}, t('mine.pack')) : null,
      self.pack.length > 0 ? tiles(self.pack, 'pack') : null
    );
  }

  /** The upgrades attached to an item of the person, in the order they were attached. */
  const upgradesOf = (player: Player, item: string) => player.upgrades.filter((u) => u.item === item).map((u) => u.card);
  const bonusOf = (card: string) => {
    const def = defOf(card);
    return def.type === 'item' || def.type === 'upgrade' ? def.bonus : 0;
  };

  /**
   * A card of the person's own table. An item with upgrades (owner feedback 2026-10-24) is a stack: the item tile
   * shows the total bonus and its parts, the upgrades hang below it as their own small tiles that open their detail.
   */
  function stack(card: string, prefix: string): HTMLElement {
    const ups = upgradesOf(state.players[me] as Player, card);
    if (ups.length === 0) return pickOrTile(card, prefix);
    return h(
      'div',
      { class: 'cq-stack', 'data-testid': `stack-${card}` },
      pickOrTile(card, prefix, { parts: [bonusOf(card), ...ups.map(bonusOf)] }),
      h(
        'ul',
        { class: 'cq-attached', 'aria-label': t('eq.attached', { name: name(card) }) },
        ...ups.map((u) => h('li', {}, tile(u, { key: `up-${u}`, pressed: mode === 'play' ? selected === u : undefined, onClick: () => select(u) })))
      )
    );
  }

  function renderLog(): HTMLElement {
    const events = state.log.slice(-25).reverse();
    return h('details', { class: 'cq-log', 'data-testid': 'log' }, h('summary', {}, t('log.title')), h('ul', {}, ...events.map((e) => h('li', {}, eventText(e)))));
  }

  /** Coach tips are a display preference (ADR 0017): switchable during play, remembered for the next games. */
  function renderCoachToggle(): HTMLElement {
    const box = h('input', {
      type: 'checkbox',
      'data-testid': 'coach',
      'data-key': 'coach',
      checked: state.settings.coach,
      onchange: () => {
        state = { ...state, settings: { ...state.settings, worlds: [...state.settings.worlds], coach: box.checked } };
        context.preferences?.set(COACH_PREFERENCE, box.checked);
        context.requestSave();
        render();
      }
    });
    return h('label', { class: 'cq-check' }, box, h('span', {}, t('setup.coach')));
  }

  /* ---------------------------------------------------------------- instance */

  return {
    newGame(options: NewGameOptions) {
      state = started(options.seed, { ...readSettings(options.settings, options.difficulty, options.seed), coach: coachPreference() });
      letGo();
      const asked = (options.settings as Record<string, unknown> | undefined)?.opponents;
      clamped = typeof asked === 'number' && asked !== state.settings.opponents ? { from: asked, to: state.settings.opponents } : null;
      selected = null;
      mode = 'play';
      picked.clear();
      finishedSent = false;
      render();
    },
    restore(saved) {
      // Saves from before the start screen (ADR 0017) may still be in the game's own setup: deal with its settings.
      state = saved.phase === 'setup' ? started(saved.seed, saved.settings) : saved;
      letGo();
      selected = null;
      mode = 'play';
      picked.clear();
      finishedSent = state.phase === 'over';
      render();
      if (saved.phase === 'setup' && state.phase !== 'setup') context.requestSave();
      // Saves are written after the computer players moved; an older save may still owe their moves.
      if (computerToAct(state)) {
        state = advance(state);
        context.requestSave();
        render();
        finishIfOver();
      }
    },
    serialize: () => JSON.parse(JSON.stringify(state)) as CardQuestState,
    pause() {
      // Several people: whoever held the device lets go; the next decision starts at the handover (ADR 0025).
      if (!together(state) || holder === null) return;
      letGo();
      selected = null;
      render();
    },
    resume() {},
    reset() {
      state = started(state.seed, { ...state.settings, worlds: [...state.settings.worlds] });
      letGo();
      selected = null;
      mode = 'play';
      picked.clear();
      finishedSent = false;
      render();
    },
    dispose() {
      disposed = true;
      clear(root);
    }
  };
}
