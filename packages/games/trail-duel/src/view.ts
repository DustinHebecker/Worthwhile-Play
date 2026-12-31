/**
 * DOM view: the menu, the table with cloth and places for the thumbs, keys, and the loop. The threads move only in `step`
 * (rules.ts) at 60 Hz. They run only while everybody still in the round has a thumb down (or plays with keys); whoever lifts it
 * stops all of them, and nothing can happen to a thread nobody holds. A restored round waits in the same way.
 */
import { type GameContext, type GameInstance, type NewGameOptions } from '@wp/game-core';
import { seatNames } from '@wp/party';
import { createFullScreen } from '@wp/scene3d/fullscreen';
import { announce, clear, h, steeringKey } from '@wp/ui';
import { computerTurns } from './ai';
import { audioConstructor, createAudio } from './audio';
import { createPicture, DARK, LIGHT, SIGNS, signPoints } from './draw';
import { layoutOf, padAt, toField, type Layout, type Pad } from './layout';
import { createMenu, readChoice } from './menu';
import { begin, bendPerStep, cloneState, EDGE, endGame, fieldFor, HZ, isPerson, leaders, newState, nextRound, run, SEATS, step, targetOf, trailsOf, type Choice, type Hit, type Line, type Trails, type TrailState } from './rules';
import { follow, pointed, slid, towards, type Thumb } from './steering';
import './styles.css';

/** Seam for tests: frames, audio, fingers. */
export interface Deps {
  readonly schedule?: (fn: (now: number) => void) => number;
  readonly cancel?: (id: number) => void;
  readonly audio?: ReturnType<typeof audioConstructor>;
  readonly fingers?: number;
}
/** A lost thumb may come back for so long before everything stops, steps. */
export const GRACE = 18;
/** Three beats before the threads run, steps each. */
export const BEAT = 42;
export const BEATS = 3;
/** After a round thumbs that still press do not start the next one, ms. */
export const BREATH = 1000;
/** Rings around a fresh hit, steps. */
const RING = 84;
const SAVE_EVERY = 2 * HZ;
/** Left and right by seat; the arrows are everybody's who plays alone. */
export const KEYS: readonly (readonly [string, string])[] = [['a', 'd'], ['ArrowLeft', 'ArrowRight'], ['j', 'l'], ['v', 'n']];
const shown = (key: string): string => (key === 'ArrowLeft' ? '←' : key === 'ArrowRight' ? '→' : key.toUpperCase());

const SVG = 'http://www.w3.org/2000/svg';
export function signPicture(seat: number): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '-1.5 -1.5 3 3');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', `wp-td__sign is-seat-${seat}`);
  svg.dataset.sign = SIGNS[seat];
  const path = document.createElementNS(SVG, 'polygon');
  path.setAttribute('points', signPoints(seat).map(([x, y]) => `${x.toFixed(3)},${y.toFixed(3)}`).join(' '));
  svg.append(path);
  return svg;
}

export function createTrailDuel(context: GameContext, deps: Deps = {}): GameInstance<TrailState> {
  const { root, t } = context;
  const schedule = deps.schedule ?? ((fn) => requestAnimationFrame(fn));
  const cancel = deps.cancel ?? ((id) => cancelAnimationFrame(id));
  const fingers = deps.fingers ?? (typeof matchMedia === 'function' && matchMedia('(any-pointer: coarse)').matches ? Math.max(1, navigator.maxTouchPoints || 0) : 0);
  const coarse = (): boolean => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

  const people = () => seatNames(context.people?.get(), 1, SEATS, (n) => t('party.player', { n }));
  let state = newState(1, readChoice(context.preferences?.get('choice'), people()));
  let trails: Trails = trailsOf(state);
  let layout: Layout | null = null;
  let prev: readonly { x: number; y: number }[] = [];
  /** `play`: the threads run. `wait`: for thumbs. `count`: all are there. */
  let mode: 'wait' | 'count' | 'play' = 'wait';
  let counted = 0;
  let endedAt = -Infinity;
  let acc = 0;
  let last = 0;
  let frame = 0;
  let sinceSave = 0;
  let signs = 1;
  let muted = context.preferences?.get('sound') === 'off';
  const audio = createAudio('audio' in deps ? deps.audio : audioConstructor(), muted);

  /* ---------- Hands ---------- */
  interface Hand {
    thumb: { id: number; at: Thumb } | null;
    /** Steps since the thumb was lost. */
    gone: number;
    /** Plays with keys; stays so until the next stop. */
    keys: boolean;
    left: boolean;
    right: boolean;
    /** Pressed since the last stop or end of a round. */
    ready: boolean;
    turn: number;
  }
  const newHand = (): Hand => ({ thumb: null, gone: 0, keys: false, left: false, right: false, ready: false, turn: 0 });
  let hands: Hand[] = [];
  const hand = (seat: number): Hand => (hands[seat] ??= newHand());
  /** People who have to be there: in a round under way only those still in it. */
  const needed = (): number[] => state.people.map((_, seat) => seat).filter((seat) => state.phase !== 'running' || (state.lines[seat] as Line).alive);
  const isThere = (seat: number): boolean => hand(seat).ready && (hand(seat).keys || hand(seat).thumb !== null);
  const missing = (): number[] => needed().filter((seat) => !isThere(seat));
  const turnFor = (seat: number): number => {
    const me = hand(seat);
    const line = state.lines[seat] as Line;
    if (me.left !== me.right) return me.left ? -100 : 100;
    if (!me.thumb || !layout) return 0;
    if (state.steering === 'slide') return slid(me.thumb.at, (layout.pads[seat] as Pad).facing);
    const at = pointed(me.thumb.at);
    return towards(line.h, at === null ? null : toField(layout, at), me.turn, bendPerStep(state.speed));
  };

  /* ---------- DOM ---------- */
  const live = h('div', { class: 'wp-td__live', 'aria-live': 'polite', 'data-testid': 'live' });
  const picture = createPicture();
  const padBox = h('div', { class: 'wp-td__pads' });
  const overlay = h('div', { class: 'wp-td__overlay', 'data-testid': 'overlay' });
  const table = h('div', { class: 'wp-td__table' }, picture.el, padBox, overlay);
  const stage = h('div', { class: 'wp-td__stage', tabindex: '0', role: 'application', 'aria-label': t('stage.label'), 'data-testid': 'stage' }, table);
  const nameOf = (seat: number): string => (isPerson(state, seat) ? (state.people[seat] as string) : t('computer', { n: seat - state.people.length + 1 }));
  const button = (testid: string, label: string, act: () => void, cls = '') => {
    const b = h('button', { type: 'button', class: cls, 'data-testid': testid }, label);
    b.addEventListener('click', act);
    return b;
  };
  const icon = (testid: string, glyph: string, label: string, act: () => void, cls = '') => {
    const b = h('button', { type: 'button', class: `wp-td__icon ${cls}`.trim(), 'aria-label': label, title: label, 'data-testid': testid }, h('span', { 'aria-hidden': 'true' }, glyph));
    b.addEventListener('click', act);
    return b;
  };
  const pauseBtn = h('button', { type: 'button', class: 'wp-td__pause', 'aria-label': t('button.pause'), title: t('button.pause'), 'data-testid': 'pause' }, h('span', { 'aria-hidden': 'true' }, '❚❚'));
  pauseBtn.addEventListener('click', () => {
    stop();
    stage.focus({ preventScroll: true });
  });
  table.append(pauseBtn);

  interface Place {
    readonly el: HTMLElement;
    readonly inner: HTMLElement;
    readonly score: HTMLElement;
    readonly text: HTMLElement;
    readonly ring: HTMLElement;
    readonly knob: HTMLElement;
  }
  let places: Place[] = [];
  const makePlaces = () => {
    clear(padBox);
    places = state.people.map((name, seat) => {
      const score = h('span', { class: 'wp-td__score', 'data-testid': `points-${seat + 1}` });
      const text = h('p', { class: 'wp-td__text', 'data-testid': `told-${seat + 1}` });
      const knob = h('div', { class: 'wp-td__knob' });
      const ring = h('div', { class: 'wp-td__ring', 'aria-hidden': 'true' }, knob);
      const inner = h('div', { class: 'wp-td__inner', dir: t.direction }, h('p', { class: 'wp-td__who' }, signPicture(seat), h('span', { class: 'wp-td__name', dir: 'auto' }, name), score), text);
      const el = h('div', { class: `wp-td__pad is-seat-${seat}`, 'data-testid': `pad-${seat + 1}` }, inner, ring);
      padBox.append(el);
      return { el, inner, score, text, ring, knob };
    });
  };
  const put = (el: HTMLElement, text: string) => {
    if (el.textContent !== text) el.textContent = text;
  };
  const reason = (hit: Hit): string => (hit.by === EDGE ? t('out.edge') : hit.by === hit.seat ? t('out.own') : t('out.other', { name: nameOf(hit.by) }));
  const showPlaces = () => {
    places.forEach((p, seat) => {
      const me = hand(seat);
      const hit = state.hits.find((k) => k.seat === seat);
      put(p.score, String(state.points[seat]));
      const waiting = mode === 'wait' && state.phase !== 'done' && missing().includes(seat);
      const [l, r] = KEYS[seat] as readonly [string, string];
      const keys = t('wait.keys', { left: shown(l), right: shown(r) });
      put(p.text, hit ? reason(hit) : waiting ? (fingers > 0 ? t('wait.thumb') : keys) : '');
      p.el.classList.toggle('is-waiting', waiting);
      p.el.classList.toggle('is-out', hit !== undefined && state.phase === 'running');
      p.el.classList.toggle('is-down', me.thumb !== null);
      showThumb(seat);
    });
  };
  function showThumb(seat: number): void {
    const p = places[seat];
    const at = hand(seat).thumb?.at;
    const pad = layout?.pads[seat];
    if (!p || !pad) return;
    p.ring.hidden = fingers === 0 && !at;
    const [x, y] = at ? [at.x0 - pad.x, at.y0 - pad.y] : [pad.w / 2, pad.h / 2];
    p.ring.style.transform = `translate(${x}px, ${y}px)`;
    p.knob.style.transform = at ? `translate(${at.x - at.x0}px, ${at.y - at.y0}px)` : '';
  }

  /* ---------- Overlay ---------- */
  const soundLabel = () => t(muted ? 'button.sound.on' : 'button.sound.off');
  const toggleSound = () => {
    muted = !muted;
    context.preferences?.set('sound', muted ? 'off' : 'on');
    audio.mute(muted);
    audio.wake();
    audio.play('ready');
    renderOverlay();
  };
  const scores = () => {
    const list = h('ol', { class: 'wp-td__scores', 'data-testid': 'scores' });
    state.lines
      .map((_, seat) => seat)
      .sort((a, b) => (state.points[b] as number) - (state.points[a] as number) || a - b)
      .forEach((seat) => {
        const more = state.gained[seat] as number;
        list.append(h('li', {}, signPicture(seat), h('span', { class: 'wp-td__name', dir: 'auto' }, nameOf(seat)), h('span', {}, `${state.points[seat]}${state.phase === 'over' && more > 0 ? ` (+${more})` : ''}`)));
      });
    return list;
  };
  const renderOverlay = () => {
    const kept = overlay.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.testid : undefined;
    clear(overlay);
    overlay.className = `wp-td__overlay is-${mode}`;
    overlay.dir = t.direction;
    pauseBtn.hidden = mode === 'wait';
    // First the cloth alone: everybody wants to see where it happened.
    if (state.phase === 'setup' || mode === 'play' || (since < RING && (state.phase === 'over' || state.phase === 'done'))) return;
    if (mode === 'count') {
      overlay.append(h('p', { class: 'wp-td__count', 'data-testid': 'count', 'aria-hidden': 'true' }, String(BEATS - Math.floor(counted / BEAT))));
      return;
    }
    const target = targetOf(state);
    const head =
      state.phase === 'done' ? t('result.done') : state.phase === 'over' ? t('result.round', { n: state.round }) : state.phase === 'running' ? t('common.paused') : t(state.steering === 'slide' && fingers > 0 ? 'how.slide' : fingers > 0 ? 'how.point' : 'how.keys');
    const card = h('div', { class: 'wp-td__card' }, h('p', { class: 'wp-td__head', 'data-testid': 'headline' }, head));
    if (state.phase === 'over' || state.phase === 'done') card.append(scores());
    if (state.phase === 'done') {
      const first = leaders(state);
      if (first.length === 1 && state.points[first[0] as number] !== 0) card.append(h('p', { 'data-testid': 'first' }, t('result.first', { name: nameOf(first[0] as number) })));
    } else {
      if (Number.isFinite(target) && state.phase !== 'running') card.append(h('p', { class: 'wp-td__small' }, t('goal.target', { n: target })));
      const away = missing();
      if (state.people.length > 1 && away.length > 0) card.append(h('p', { class: 'wp-td__small', 'data-testid': 'missing' }, t('wait.for', { names: away.map((s) => nameOf(s)).join(', ') })));
      const tools = h('div', { class: 'wp-td__tools' });
      // Keys need no thumb: one press for all of them.
      if (fingers === 0 || state.people.some((_, s) => hand(s).keys)) tools.append(button('go', t('wait.go'), () => allByKeys(), 'primary'));
      tools.append(icon('sound', '♪', soundLabel(), toggleSound, muted ? 'is-off' : ''), icon('fullscreen', '⛶', t(full.active ? 'button.exitFullscreen' : 'button.fullscreen'), () => (full.active ? full.leave() : full.enter())));
      if (state.round > 1 || state.phase !== 'ready') tools.append(button('finish', t('button.finish'), finish));
      card.append(tools);
    }
    overlay.append(card);
    if (kept) overlay.querySelector<HTMLElement>(`[data-testid="${kept}"]`)?.focus({ preventScroll: true });
  };
  const render = () => {
    menu.el.hidden = state.phase !== 'setup';
    stage.hidden = state.phase === 'setup';
    stage.dataset.phase = state.phase;
    stage.dataset.mode = mode;
    showPlaces();
    renderOverlay();
    draw();
  };

  /* ---------- Picture ---------- */
  const dark = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;
  const measure = (field: { w: number; h: number } | null) => layoutOf(table.clientWidth || 360, table.clientHeight || 640, state.people.length, fingers > 0, field);
  const fit = () => {
    if (state.phase === 'setup') return;
    layout = measure(state.field);
    picture.fit(layout, dark?.matches ? DARK : LIGHT);
    layout.pads.forEach((pad, seat) => {
      const p = places[seat];
      if (!p) return;
      Object.assign(p.el.style, { left: `${pad.x}px`, top: `${pad.y}px`, width: `${pad.w}px`, height: `${pad.h}px` });
      const across = pad.facing % 18000 !== 0;
      Object.assign(p.inner.style, { width: `${across ? pad.h : pad.w}px`, height: `${across ? pad.w : pad.h}px`, transform: `translate(-50%, -50%) rotate(${pad.facing / 100}deg)` });
    });
    const { x, y, w, h: tall } = layout.pause;
    Object.assign(pauseBtn.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${tall}px` });
    const f = layout.field;
    Object.assign(overlay.style, { left: `${f.x}px`, top: `${f.y}px`, width: `${f.w}px`, height: `${f.h}px` });
    showPlaces();
    draw();
  };
  const draw = () => {
    if (state.phase === 'setup' || !layout) return;
    const fresh = (hit: Hit) => (context.reducedMotion ? Number(state.t - hit.t < RING) * 0.4 : Math.max(0, 1 - (state.t - hit.t + (state.phase === 'running' ? 0 : since)) / RING));
    picture.show({ state, prev, part: mode === 'play' ? Math.min(1, acc) : 1, signs, fresh });
  };
  /** Steps since the last round ended: the rings run on behind the result. */
  let since = 0;

  /* ---------- Waiting, counting, running ---------- */
  const shouldRun = () => state.phase !== 'setup' && !document.hidden && (mode !== 'wait' || ((state.phase === 'over' || state.phase === 'done') && since < RING));
  const kick = () => {
    if (frame || !shouldRun()) return;
    last = 0;
    frame = schedule(loop);
  };
  /** Everything stops; everybody has to put the thumb down anew. */
  const stop = () => {
    if (state.phase === 'setup' || state.phase === 'done') return;
    mode = 'wait';
    acc = 0;
    for (const me of hands) if (me) Object.assign(me, { ready: false, keys: false, left: false, right: false, turn: 0 });
    context.requestSave();
    render();
  };
  const check = () => {
    if (mode !== 'wait' || state.phase === 'setup' || state.phase === 'done' || missing().length > 0) return render();
    if (state.phase === 'over') {
      since = RING;
      nextRound(state);
      trails = trailsOf(state);
      prev = [];
      context.requestSave();
    }
    mode = 'count';
    counted = 0;
    signs = 1;
    audio.play('count');
    render();
    kick();
  };
  const join = (seat: number, how: Partial<Hand>) => {
    const me = hand(seat);
    Object.assign(me, how, { gone: 0 });
    if (me.ready || mode !== 'wait' || state.phase === 'done') return showPlaces();
    // A thumb that still pressed when the round ended does not mean the next one.
    if (state.phase === 'over' && performance.now() - endedAt < BREATH) return showPlaces();
    if (!needed().includes(seat)) return showPlaces();
    me.ready = true;
    audio.wake();
    audio.play('ready', seat);
    check();
  };
  const allByKeys = () => {
    for (const seat of missing()) Object.assign(hand(seat), { keys: true, ready: true });
    audio.wake();
    stage.focus({ preventScroll: true });
    check();
  };
  /** The pause after a round is over: the points, or the end. */
  const conclude = () => {
    since = RING;
    if (state.phase === 'done') ended();
    else renderOverlay();
  };
  const finish = () => {
    endGame(state);
    mode = 'wait';
    since = RING;
    context.requestSave();
    ended();
  };
  const ended = () => {
    const first = leaders(state);
    const name = nameOf(first[0] as number);
    full.leave();
    render();
    announce(live, first.length === 1 ? `${t('result.done')} ${t('result.first', { name })}` : t('result.done'));
    const alone = state.people.length === 1;
    context.finished({ outcome: alone && first.length === 1 && first[0] === 0 ? 'won' : 'completed', stats: { rounds: state.round } });
  };
  const tick = () => {
    if (mode === 'count') {
      if (missing().length > 0) {
        mode = 'wait';
        render();
        return;
      }
      counted++;
      if (counted >= BEAT * BEATS) {
        run(state);
        mode = 'play';
        sinceSave = 0;
        audio.play('go');
        context.requestSave();
        render();
      } else if (counted % BEAT === 0) {
        audio.play('count');
        renderOverlay();
      }
      return;
    }
    if (mode !== 'play') {
      since++;
      if (since === RING) conclude();
      return;
    }
    for (const seat of needed()) {
      const me = hand(seat);
      if (isThere(seat)) me.gone = 0;
      else if (++me.gone > GRACE) return stop();
    }
    prev = state.lines.map(({ x, y }) => ({ x, y }));
    signs = Math.max(0, signs - 1 / 60);
    const turns = computerTurns(state, trails);
    state.people.forEach((_, seat) => (turns[seat] = hand(seat).turn = turnFor(seat)));
    const before = state.hits.length;
    step(state, trails, turns);
    for (const hit of state.hits.slice(before)) {
      audio.play('out', hit.seat);
      announce(live, `${nameOf(hit.seat)}: ${reason(hit)}`);
    }
    if (state.hits.length > before) showPlaces();
    if (state.phase !== 'running') {
      mode = 'wait';
      since = 0;
      acc = 0;
      endedAt = performance.now();
      for (const me of hands) if (me) Object.assign(me, { ready: false, keys: false });
      audio.play('round');
      context.requestSave();
      render();
    } else if (++sinceSave >= SAVE_EVERY) {
      sinceSave = 0;
      context.requestSave();
    }
  };
  function loop(now: number): void {
    frame = 0;
    // A slow frame makes the threads slower, never blind.
    if (last > 0) acc += Math.min(5, ((now - last) / 1000) * HZ);
    last = now;
    while (acc >= 1) {
      acc -= 1;
      tick();
      if (!shouldRun()) break;
    }
    draw();
    if (shouldRun()) frame = schedule(loop);
  }

  /* ---------- Fingers and keys ---------- */
  const spot = (e: PointerEvent): [number, number] => {
    const r = table.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  stage.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !layout || (e.target as Element).closest('button')) return;
    const [x, y] = spot(e);
    const seat = padAt(layout, x, y);
    if (seat === null) return;
    e.preventDefault();
    stage.focus({ preventScroll: true });
    // The finger may wander anywhere without losing its thread.
    stage.setPointerCapture?.(e.pointerId);
    join(seat, { thumb: { id: e.pointerId, at: { x0: x, y0: y, x, y } }, keys: false });
  });
  const holder = (e: PointerEvent) => hands.findIndex((me) => me?.thumb?.id === e.pointerId);
  stage.addEventListener('pointermove', (e) => {
    const seat = holder(e);
    if (seat < 0) return;
    const me = hand(seat);
    const [x, y] = spot(e);
    if (me.thumb) me.thumb = { id: e.pointerId, at: follow(me.thumb.at, x, y) };
    showThumb(seat);
  });
  for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
    stage.addEventListener(end, (e) => {
      const seat = holder(e);
      if (seat < 0) return;
      const me = hand(seat);
      me.thumb = null;
      // While the threads run a thumb may come back at once (GRACE); before that it simply is not there.
      if (mode !== 'play') me.ready = me.keys;
      if (mode === 'wait') render();
      else showPlaces();
    });
  // Browsers scroll, zoom or go back on touches unless told otherwise.
  stage.addEventListener('touchstart', (e) => e.cancelable && !(e.target as Element).closest('button') && e.preventDefault(), { passive: false });
  stage.addEventListener('contextmenu', (e) => e.preventDefault());

  const keyOf = (e: KeyboardEvent): { seat: number; side: 'left' | 'right' } | null => {
    const key = steeringKey(e);
    const seat = KEYS.findIndex((pair) => pair.includes(key));
    const mine = state.people.length === 1 && seat === 1 ? 0 : seat;
    if (mine < 0 || mine >= state.people.length) return null;
    return { seat: mine, side: KEYS[seat]?.[0] === key ? 'left' : 'right' };
  };
  stage.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = keyOf(e);
    if (k) {
      e.preventDefault();
      if (!e.repeat) join(k.seat, { [k.side]: true, keys: true });
      return;
    }
    const key = steeringKey(e);
    if (key === 'm' && !e.repeat) toggleSound();
    else if ((key === 'p' || key === 'Escape') && mode !== 'wait') stop();
    else if ((key === ' ' || key === 'Enter') && e.target === stage && mode === 'wait' && state.phase !== 'done') {
      if (performance.now() - endedAt >= BREATH) allByKeys();
    } else return;
    e.preventDefault();
  });
  stage.addEventListener('keyup', (e) => {
    const k = keyOf(e);
    if (k) hand(k.seat)[k.side] = false;
  });
  // Without the focus the letting go of a key would be missed.
  stage.addEventListener('blur', () => hands.some((me) => me?.keys) && mode !== 'wait' && stop());

  /* ---------- Start ---------- */
  const menu = createMenu({
    t,
    fingers,
    choice: () => state,
    change(next: Choice) {
      state = newState(state.seed, next);
      const { people: names, ...rest } = next;
      context.people?.set(names);
      context.preferences?.set('choice', { computers: rest.computers, skill: rest.skill, speed: rest.speed, goal: rest.goal, steering: rest.steering });
      context.requestSave();
    },
    start() {
      const choice = state;
      begin(state);
      stage.hidden = false;
      menu.el.hidden = true;
      if (coarse()) full.enter();
      // The cloth takes the shape of the room there is now, and keeps it.
      const { field } = measure(null);
      state = newState(choice.seed, choice, fieldFor(field.w, field.h));
      begin(state);
      audio.wake();
      show();
      context.requestSave();
      stage.focus({ preventScroll: true });
    }
  });
  const full = createFullScreen(stage, (_active, byBrowser) => {
    if (byBrowser) stop();
    fit();
    renderOverlay();
  }, 'asIs');
  const show = () => {
    if (frame) cancel(frame);
    frame = 0;
    hands = [];
    mode = 'wait';
    acc = 0;
    since = RING;
    signs = 1;
    endedAt = -Infinity;
    prev = [];
    trails = trailsOf(state);
    if (state.phase === 'setup') {
      full.leave();
      menu.show();
    } else {
      makePlaces();
    }
    render();
    fit();
  };
  const container = h('div', { class: 'wp-td', 'data-testid': 'trail-duel' }, menu.el, stage, live);
  root.append(container);
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(() => fit()) : null;
  observer?.observe(table);
  dark?.addEventListener?.('change', fit);
  const onHidden = () => document.hidden && stop();
  document.addEventListener('visibilitychange', onHidden);

  return {
    newGame({ seed }: NewGameOptions) {
      state = newState(seed, readChoice(context.preferences?.get('choice'), people()));
      show();
    },
    restore(saved) {
      state = cloneState(saved);
      show();
    },
    serialize: () => cloneState(state),
    pause: () => {
      if (mode !== 'wait') stop();
      // Closed while the last hit was still shown: the end counts all the same.
      else if (since < RING) conclude();
      audio.rest();
    },
    resume: () => render(),
    reset() {
      state = newState(state.seed, state);
      show();
    },
    dispose() {
      if (frame) cancel(frame);
      observer?.disconnect();
      dark?.removeEventListener?.('change', fit);
      document.removeEventListener('visibilitychange', onHidden);
      full.dispose();
      audio.dispose();
      container.remove();
    }
  };
}
