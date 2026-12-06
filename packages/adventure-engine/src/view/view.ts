import './styles.css';
import type { GameContext, GameInstance, NewGameOptions } from '@wp/game-core';
import { announce, clear, h } from '@wp/ui';
import type { Compiled } from '../compile';
import { activeDuel, activeGoals, available, HINT_TIERS, initialState, step } from '../engine';
import { clueKey, duelKey, goalKey, hintKey, hotspotKey, itemKey, lineKey, moveKey, optionKey, sceneKey } from '../text';
import type { Action, AdventureState, GameEvent, Hotspot, Shape } from '../types';
import { shapeElement, svg, VIEW_BOX, type ArtProvider } from './art';

/** Content texts of one locale: text key → text. */
export type Catalogue = Readonly<Record<string, string>>;

export interface AdventureViewOptions {
  readonly compiled: Compiled;
  readonly art: ArtProvider;
  /** Content texts for a UI locale (already preloaded by the host, ADR 0011). */
  readonly texts: (locale: string) => Catalogue;
  /** Speech output for "read aloud"; `undefined` hides the option (no speech synthesis available). */
  readonly speech?: Speech | undefined;
}

export interface Speech {
  speak(text: string, lang: string): void;
  cancel(): void;
}

/** Browser speech synthesis, if present (best effort: voices vary by device). */
export function browserSpeech(): Speech | undefined {
  const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
  if (!synth || typeof SpeechSynthesisUtterance === 'undefined') return undefined;
  return {
    speak(text, lang) {
      synth.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang;
      synth.speak(u);
    },
    cancel: () => synth.cancel()
  };
}

const VERBS = ['examine', 'take', 'use', 'talk'] as const;
const VIEW_W = 1600;
const VIEW_H = 900;
/** Share of the picture height a popover needs beside a place before it goes on top of the place instead. */
const POP_ROOM = 0.34;
const pct = (v: number): string => `${Math.round(v * 10000) / 100}%`;

/** The bounding box of a hotspot shape, in scene units. */
export function shapeBox(shape: Shape): { x: number; y: number; w: number; h: number } {
  if (!('points' in shape)) return { x: shape.x, y: shape.y, w: shape.w, h: shape.h };
  const xs = shape.points.map((p) => p[0]);
  const ys = shape.points.map((p) => p[1]);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

/**
 * Where the actions of a place open on the picture (as CSS offsets of the picture box): beside the place —
 * below or above, wherever there is more room — or on top of it when neither side has room; horizontally
 * centred on it, or aligned to its edge near the picture's edges. The picture is never mirrored, so these are
 * physical picture positions (the figure is always left-to-right).
 */
export function popoverPlacement(shape: Shape): Record<string, string> {
  const b = shapeBox(shape);
  const below = 1 - (b.y + b.h) / VIEW_H;
  const above = b.y / VIEW_H;
  const style: Record<string, string> = {};
  if (below >= POP_ROOM && below >= above) style['top'] = pct((b.y + b.h) / VIEW_H);
  else if (above >= POP_ROOM) style['bottom'] = pct(1 - b.y / VIEW_H);
  else style['top'] = pct(b.y / VIEW_H);
  const cx = (b.x + b.w / 2) / VIEW_W;
  if (cx < 0.25) style['left'] = pct(Math.max(0, b.x / VIEW_W));
  else if (cx > 0.75) style['right'] = pct(Math.max(0, 1 - (b.x + b.w) / VIEW_W));
  else {
    style['left'] = pct(cx);
    style['transform'] = 'translateX(-50%)';
  }
  return style;
}
const same = (a: Action, b: Action): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * The adventure view kit (docs/design/adventures.md § 2, § 6): a picture with clickable places, and — the
 * complete, keyboard- and screen-reader-playable path — a text view of the same scene (things here with their
 * actions, inventory, conversation, journal, map, hints). Every action goes through `step`; the view keeps only
 * presentation state (open menu, marked clues, last outcome), which a reload may lose without losing progress.
 */
export function createAdventureView(context: GameContext, options: AdventureViewOptions): GameInstance<AdventureState> {
  const { root, t } = context;
  const { compiled: c, art, speech } = options;
  let state: AdventureState | undefined;
  let menuFor: string | null = null;
  /** Where the open menu is shown: on the picture (pointer, touch) or in the list of things (keyboard). */
  let menuAt: 'picture' | 'list' = 'list';
  /** The place whose popover shows the clues to present (kept apart so the popover stays small). */
  let cluesFor: string | null = null;
  let marked: string[] = [];
  let lastText: string[] = [];
  let chapterBreak: string | null = null;
  let reveal = false;
  let readAloud = false;
  let finishedSent = false;
  let paused = false;
  let focusKey: string | null = null;

  const live = h('p', { class: 'wp-adv__live', 'aria-live': 'polite', role: 'status' });
  const main = h('div', { class: 'wp-adv' });
  root.append(main);

  const text = (key: string): string => {
    const own = options.texts(t.locale)[key];
    return own !== undefined && own !== '' ? own : key;
  };
  const sceneName = (id: string): string => text(sceneKey(id, 'name'));
  const itemName = (id: string): string => text(itemKey(id, 'name'));
  const hotspotName = (id: string): string => text(hotspotKey(state?.scene ?? '', id, 'name'));

  const keepFocus = (key: string): void => {
    focusKey = key;
  };
  const button = (label: string, key: string, onclick: () => void, attrs: Record<string, string | boolean | undefined> = {}): HTMLButtonElement =>
    h('button', { type: 'button', class: 'wp-adv__btn', 'data-testid': key, 'data-focus': key, onclick: () => (keepFocus(key), onclick()), ...attrs }, label);

  const say = (texts: readonly string[]): void => {
    const message = texts.join(' ');
    if (message === '') return;
    announce(live, message);
    if (readAloud && speech && !paused) speech.speak(message, t.locale);
  };

  // ── Acting ────────────────────────────────────────────────────────────────────────────────────

  function act(action: Action): void {
    if (!state || paused) return;
    const r = step(c, state, action);
    // A connection attempt, right or wrong, clears the marks: the next pair starts fresh (owner play-test).
    if (action.a === 'deduce') marked = [];
    if (!r.out.ok) {
      lastText = [t(`adv.refuse.${r.out.reason}`)];
      render();
      say(lastText);
      return;
    }
    state = r.state;
    lastText = r.out.text.map(text);
    onEvents(r.out.events);
    // After an action on a place, its menu closes; from the list, the keyboard focus returns to the place (if
    // still there). From the picture, the focus stays put: moving it to the list would scroll the page away.
    if ('hs' in action) {
      if (menuAt === 'list') keepFocus(`hs-${action.hs}`);
      else focusKey = null;
      menuFor = null;
    }
    marked = marked.filter((m) => state?.clues.includes(m));
    context.requestSave();
    render();
    say(lastText);
  }

  function onEvents(events: readonly GameEvent[]): void {
    for (const e of events) {
      if (e.type === 'chapter') chapterBreak = e.chapter;
      // Say where a new clue went, so the journal (and connecting clues in it) is noticed (owner play-test).
      if (e.type === 'learned') lastText.push(t('adv.learned', { clue: text(clueKey(e.clue)) }));
      if (e.type === 'ended' && !finishedSent && state) {
        finishedSent = true;
        const hints = Object.values(state.hints).reduce((n, v) => n + v, 0);
        context.finished({ outcome: 'completed', stats: { actions: state.actions, hints } });
      }
    }
  }

  // ── Rendering ─────────────────────────────────────────────────────────────────────────────────

  function picture(s: AdventureState, spots: readonly Hotspot[], acts: readonly Action[]): HTMLElement {
    const scene = c.scenes.get(s.scene);
    const pic = svg('svg', { viewBox: VIEW_BOX, class: reveal ? 'wp-adv__picture wp-adv__picture--reveal' : 'wp-adv__picture', role: 'img', 'aria-label': text(sceneKey(s.scene, 'desc')) });
    if (scene) pic.append(art.render(scene, s));
    // A tap on the picture beside every place closes an open popover.
    pic.addEventListener('click', () => {
      if (menuFor === null || menuAt !== 'picture') return;
      menuFor = null;
      render();
    });
    for (const hs of spots) {
      const shape = shapeElement(hs.shape);
      const open = menuFor === hs.id && menuAt === 'picture';
      shape.setAttribute('class', open ? 'wp-adv__spot wp-adv__spot--open' : 'wp-adv__spot');
      shape.setAttribute('data-testid', `spot-${hs.id}`);
      // Pointer and touch: a tap opens the place's actions right there on the picture (never acts directly).
      // Keyboard and screen readers use the "things here" list, which offers the same actions.
      shape.setAttribute('aria-hidden', 'true');
      const title = svg('title');
      title.textContent = hotspotName(hs.id);
      shape.append(title);
      shape.addEventListener('click', (event) => {
        event.stopPropagation();
        const opening = !open;
        menuFor = opening ? hs.id : null;
        menuAt = 'picture';
        cluesFor = null;
        focusKey = null;
        render();
        if (opening) placePopover();
      });
      pic.append(shape);
    }
    const stage = h('div', { class: 'wp-adv__stage' }, pic);
    const hs = menuAt === 'picture' && menuFor ? spots.find((x) => x.id === menuFor) : undefined;
    if (hs) {
      const pop = menu(s, hs, acts, 'picture');
      for (const [k, v] of Object.entries(popoverPlacement(hs.shape))) pop.style.setProperty(k, v);
      stage.append(pop);
    }
    return stage;
  }

  /** Keeps an opened popover inside the picture and in view (phones pan wide pictures; review L4). */
  function placePopover(): void {
    const pop = main.querySelector<HTMLElement>('.wp-adv__menu--pop');
    const stage = pop?.parentElement;
    if (!pop || !stage) return;
    const p = pop.getBoundingClientRect();
    const box = stage.getBoundingClientRect();
    const margin = parseFloat(getComputedStyle(pop).marginTop) || 0;
    if (p.height > 0 && p.bottom + margin > box.bottom) {
      pop.style.setProperty('top', `${Math.max(0, box.height - p.height - margin)}px`);
      pop.style.removeProperty('bottom');
    } else if (p.height > 0 && p.top < box.top) {
      pop.style.setProperty('top', '0px');
      pop.style.removeProperty('bottom');
    }
    if (typeof pop.scrollIntoView === 'function') pop.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  function menu(s: AdventureState, hs: Hotspot, acts: readonly Action[], at: 'picture' | 'list'): HTMLElement {
    const pop = at === 'picture';
    const list = h('div', {
      class: pop ? 'wp-adv__menu wp-adv__menu--pop' : 'wp-adv__menu',
      role: 'group',
      'aria-label': hotspotName(hs.id),
      // The picture is always left-to-right; the actions on it follow the page's reading direction.
      ...(pop ? { dir: root.closest('[dir]')?.getAttribute('dir') ?? 'ltr', 'data-testid': 'popover' } : {})
    });
    const offered = (a: Action): boolean => acts.some((b) => same(a, b));
    if (pop) list.append(h('p', { class: 'wp-adv__pop-title' }, hotspotName(hs.id)));
    const close = button(t('adv.close'), `act-close-${hs.id}`, () => ((menuFor = null), pop ? (focusKey = null) : keepFocus(`hs-${hs.id}`), render()));
    const presentButtons = s.clues.flatMap((clue) => {
      const a: Action = { a: 'present', clue, hs: hs.id };
      return offered(a) ? [button(t('adv.present', { clue: text(clueKey(clue)) }), `act-present-${clue}-${hs.id}`, () => act(a))] : [];
    });
    // On the picture, the clues to present open as a second step: a popover with every clue would cover it.
    if (pop && cluesFor === hs.id) {
      list.append(...presentButtons, button(t('adv.back'), `back-${hs.id}`, () => ((cluesFor = null), render(), placePopover())), close);
      return list;
    }
    if (s.selected) {
      const a: Action = { a: 'useItem', item: s.selected, hs: hs.id };
      if (offered(a)) list.append(button(t('adv.useItem', { item: itemName(s.selected) }), `act-useItem-${hs.id}`, () => act(a), { class: 'wp-adv__btn wp-adv__btn--primary' }));
    }
    for (const verb of VERBS) {
      const a: Action = { a: verb, hs: hs.id };
      if (offered(a)) list.append(button(t(`adv.verb.${verb}`), `act-${verb}-${hs.id}`, () => act(a)));
    }
    if (pop && presentButtons.length > 0) list.append(button(t('adv.presentMenu'), `present-${hs.id}`, () => ((cluesFor = hs.id), render(), placePopover())));
    else list.append(...presentButtons);
    list.append(close);
    return list;
  }

  function things(s: AdventureState, acts: readonly Action[], spots: readonly Hotspot[]): HTMLElement {
    const items = spots.map((hs) =>
      h(
        'li',
        {},
        button(
          hotspotName(hs.id),
          `hs-${hs.id}`,
          () => {
            menuFor = menuFor === hs.id && menuAt === 'list' ? null : hs.id;
            menuAt = 'list';
            render();
          },
          { 'aria-expanded': menuFor === hs.id && menuAt === 'list' ? 'true' : 'false' }
        ),
        menuFor === hs.id && menuAt === 'list' ? menu(s, hs, acts, 'list') : null
      )
    );
    return h('section', { class: 'wp-adv__things', 'aria-labelledby': 'wp-adv-things' }, h('h3', { id: 'wp-adv-things' }, t('adv.things')), h('ul', { class: 'wp-adv__list' }, ...items));
  }

  function inventory(s: AdventureState): HTMLElement {
    const sec = h('section', { class: 'wp-adv__inventory', 'aria-labelledby': 'wp-adv-inv' }, h('h3', { id: 'wp-adv-inv' }, t('adv.inventory')));
    if (s.items.length === 0) {
      sec.append(h('p', { class: 'wp-adv__muted' }, t('adv.inventory.empty')));
      return sec;
    }
    sec.append(h('p', { class: 'wp-adv__muted' }, t('adv.inventory.help')));
    const list = h('ul', { class: 'wp-adv__list wp-adv__list--row' });
    for (const item of s.items) {
      const pressed = s.selected === item;
      const onclick = (): void => {
        if (!state) return;
        if (state.selected === null || pressed) act({ a: 'select', item: pressed ? null : item });
        else act({ a: 'combine', x: state.selected, y: item });
      };
      list.append(h('li', {}, button(itemName(item), `item-${item}`, onclick, { 'aria-pressed': pressed ? 'true' : 'false' })));
    }
    sec.append(list);
    if (s.selected) {
      sec.append(
        h('p', { class: 'wp-adv__selected' }, t('adv.selected', { item: itemName(s.selected) }), ' ', text(itemKey(s.selected, 'desc'))),
        button(t('adv.deselect'), 'deselect', () => act({ a: 'select', item: null }))
      );
    }
    return sec;
  }

  function dialogue(s: AdventureState, acts: readonly Action[]): HTMLElement | null {
    if (!s.dialogue) return null;
    const { id, node } = s.dialogue;
    const options = acts.flatMap((a) => (a.a === 'choose' ? [a] : []));
    return h(
      'section',
      { class: 'wp-adv__dialogue', 'aria-labelledby': 'wp-adv-dlg' },
      h('h3', { id: 'wp-adv-dlg' }, t('adv.dialogue')),
      h('p', { class: 'wp-adv__line' }, text(lineKey(id, node))),
      h('ul', { class: 'wp-adv__list' }, ...options.map((a) => h('li', {}, button(text(optionKey(id, node, a.option)), `opt-${a.option}`, () => act(a)))))
    );
  }

  function journal(s: AdventureState): HTMLElement {
    const goals = activeGoals(c, s);
    const clues = s.clues.map((clue) => {
      const on = marked.includes(clue);
      return h(
        'li',
        {},
        button(text(clueKey(clue)), `clue-${clue}`, () => {
          marked = on ? marked.filter((m) => m !== clue) : [...marked.slice(-1), clue];
          render();
        }, { 'aria-pressed': on ? 'true' : 'false' })
      );
    });
    const [x, y] = marked;
    return h(
      'details',
      { class: 'wp-adv__panel', 'data-testid': 'journal' },
      h('summary', {}, t('adv.journal')),
      h('h4', {}, t('adv.goals')),
      goals.length > 0 ? h('ul', { class: 'wp-adv__list' }, ...goals.map((g) => h('li', {}, text(goalKey(g))))) : h('p', { class: 'wp-adv__muted' }, t('adv.goals.none')),
      h('h4', {}, t('adv.clues')),
      clues.length > 0 ? h('ul', { class: 'wp-adv__list' }, ...clues) : h('p', { class: 'wp-adv__muted' }, t('adv.clues.none')),
      x !== undefined && y !== undefined ? button(t('adv.connect'), 'connect', () => act({ a: 'deduce', x, y })) : null
    );
  }

  function map(acts: readonly Action[]): HTMLElement {
    const trips = acts.flatMap((a) => (a.a === 'travel' ? [a] : []));
    return h(
      'details',
      { class: 'wp-adv__panel', 'data-testid': 'map' },
      h('summary', {}, t('adv.map')),
      trips.length > 0
        ? h('ul', { class: 'wp-adv__list' }, ...trips.map((a) => h('li', {}, button(t('adv.travel', { scene: sceneName(a.scene) }), `travel-${a.scene}`, () => act(a)))))
        : h('p', { class: 'wp-adv__muted' }, t('adv.map.none'))
    );
  }

  function hints(s: AdventureState): HTMLElement {
    const goals = activeGoals(c, s);
    return h(
      'details',
      { class: 'wp-adv__panel', 'data-testid': 'hints' },
      h('summary', {}, t('adv.hints')),
      goals.length === 0
        ? h('p', { class: 'wp-adv__muted' }, t('adv.hint.none'))
        : h(
            'ul',
            { class: 'wp-adv__list' },
            ...goals.map((g) => {
              const tier = s.hints[g] ?? 0;
              return h(
                'li',
                {},
                h('strong', {}, text(goalKey(g))),
                ...Array.from({ length: tier }, (_, i) => h('p', { class: 'wp-adv__hint' }, text(hintKey(g, i + 1)))),
                tier < HINT_TIERS ? button(t('adv.hint.show'), `hint-${g}`, () => act({ a: 'hint', goal: g })) : null
              );
            })
          )
    );
  }

  /**
   * The fight in this scene, while it lasts (§ 10.4): the foe's remaining strength and the player's, in words
   * (the dots are decoration), and one button per move — right below the picture, no menu to open.
   */
  function fightPanel(s: AdventureState): HTMLElement | null {
    const d = activeDuel(c, s);
    if (!d || s.dialogue) return null;
    const max = (f: string): number => c.flags.get(f) ?? 0;
    const wounds = s.flags[d.foe] ?? 0;
    const taken = s.flags[d.self] ?? 0;
    const left = (f: string, n: number): string => `${'●'.repeat(max(f) - n)}${'○'.repeat(n)}`;
    return h(
      'section',
      { class: 'wp-adv__fight', 'data-testid': 'fight', 'aria-label': text(duelKey(d.id, 'name')) },
      h(
        'p',
        {},
        h('span', { 'aria-hidden': 'true' }, left(d.foe, wounds), ' '),
        t('adv.fight.foe', { name: text(duelKey(d.id, 'name')), left: max(d.foe) - wounds, max: max(d.foe) }),
        ' · ',
        h('span', { 'aria-hidden': 'true' }, left(d.self, taken), ' '),
        t('adv.fight.self', { left: max(d.self) - taken, max: max(d.self) })
      ),
      h('div', { class: 'wp-adv__menu' }, ...d.moves.map((m) => button(text(moveKey(d.id, m.id)), `move-${m.id}`, () => act({ a: 'fight', move: m.id }))))
    );
  }

  function render(): void {
    const open = new Set([...main.querySelectorAll('details[open]')].map((d) => d.getAttribute('data-testid')));
    clear(main);
    if (!state) return;
    const s = state;
    const acts = available(c, s);
    const spots = (c.scenes.get(s.scene)?.hotspots ?? []).filter((hs) => acts.some((a) => 'hs' in a && a.hs === hs.id));

    if (chapterBreak) {
      main.append(
        h(
          'section',
          { class: 'wp-adv__chapter', 'aria-labelledby': 'wp-adv-chapter' },
          h('h2', { id: 'wp-adv-chapter' }, t('adv.chapter')),
          h('p', {}, text(`chapter.${chapterBreak}`)),
          button(t('adv.continue'), 'chapter-continue', () => ((chapterBreak = null), render()))
        ),
        live
      );
      restoreFocus('chapter-continue');
      return;
    }

    const tools = h(
      'div',
      { class: 'wp-adv__tools' },
      h('label', { class: 'wp-adv__toggle' }, h('input', { type: 'checkbox', 'data-testid': 'reveal', checked: reveal, onchange: (e: Event) => ((reveal = (e.target as HTMLInputElement).checked), render()) }), t('adv.reveal')),
      speech
        ? h('label', { class: 'wp-adv__toggle' }, h('input', { type: 'checkbox', 'data-testid': 'read-aloud', checked: readAloud, onchange: (e: Event) => ((readAloud = (e.target as HTMLInputElement).checked), readAloud || speech.cancel()) }), t('adv.readAloud'))
        : null
    );
    // Picture first, and what the player needs next to it right below: the outcome of the last action and the
    // conversation or the inventory — so playing on the picture needs no scrolling to a menu.
    const talk = dialogue(s, acts);
    main.append(
      h('h2', { class: 'wp-adv__scene', 'data-testid': 'scene-name' }, sceneName(s.scene)),
      h('figure', { class: 'wp-adv__figure' }, picture(s, spots, acts)),
      h('div', { class: 'wp-adv__outcome', 'data-testid': 'outcome' }, ...lastText.map((p) => h('p', {}, p))),
      ...[fightPanel(s)].filter((x) => x !== null),
      live,
      talk ?? inventory(s),
      tools,
      h('p', { class: 'wp-adv__desc' }, text(sceneKey(s.scene, 'desc')))
    );
    if (!talk) main.append(things(s, acts, spots));
    main.append(journal(s), map(acts), hints(s));
    for (const d of main.querySelectorAll('details')) if (open.has(d.getAttribute('data-testid'))) d.setAttribute('open', '');
    restoreFocus(null);
  }

  function restoreFocus(fallback: string | null): void {
    const key = focusKey ?? fallback;
    if (!key || !root.isConnected) return;
    const el = main.querySelector<HTMLElement>(`[data-focus="${CSS.escape(key)}"]`) ?? (fallback ? main.querySelector<HTMLElement>(`[data-focus="${CSS.escape(fallback)}"]`) : null);
    el?.focus();
  }

  const onKey = (event: KeyboardEvent): void => {
    if (event.key === 'Escape' && menuFor) {
      if (menuAt === 'list') keepFocus(`hs-${menuFor}`);
      menuFor = null;
      render();
    }
  };
  root.addEventListener('keydown', onKey);

  const start = (s: AdventureState, texts: readonly string[]): void => {
    state = s;
    menuFor = null;
    marked = [];
    chapterBreak = null;
    finishedSent = s.ended !== null;
    focusKey = null;
    lastText = texts.map(text);
    render();
  };

  return {
    newGame(opts: NewGameOptions) {
      const s = initialState(c, opts.seed);
      start(s, s.log);
    },
    restore(s) {
      start(structuredClone(s), []);
    },
    serialize() {
      if (!state) throw new Error('adventure: no game started');
      return structuredClone(state);
    },
    pause() {
      paused = true;
      speech?.cancel();
    },
    resume() {
      paused = false;
    },
    reset() {
      if (!state) return;
      const s = initialState(c, state.seed);
      start(s, s.log);
    },
    dispose() {
      speech?.cancel();
      root.removeEventListener('keydown', onKey);
      clear(root);
      state = undefined;
    }
  };
}
