/**
 * DOM view: menu, 3D stage with its texts, one thumb and one button, keyboard, and the loop. The run advances only in `step`
 * (rules.ts) at 60 Hz; frames interpolate. Saved on pause, at lanterns, at every change between snow and glider and every 2 s;
 * a restored run starts paused.
 */
import { isOneOf, type GameContext, type GameInstance, type NewGameOptions } from '@wp/game-core';
import { announce, clear, h, steeringKey } from '@wp/ui';
import { createFullScreen } from '@wp/scene3d/fullscreen';
import { createAutoQuality } from '@wp/scene3d/quality';
import { audioConstructor, createSnowAudio, SOUND_LEVELS, type SoundLevel } from './audio';
import { padsOf, readPad, type PadInput } from './gamepad';
import { GEAR } from './gear';
import { length } from './math';
import { createMenu, type DisplayChoice } from './menu';
import { mountainOf } from './mountains';
import { DT, heightOver, HZ, type Body } from './physics';
import { arrowsOf, barOf, CALM, sense, type Feel } from './pace';
import { leeOf, nextTo, placeOf, ranking } from './race';
import { createSnowRenderer, QUALITY_HIGH, QUALITY_LEAST, QUALITY_LOW, type SnowRenderer } from './render3d';
import { brakesByHand, deedOf, endRun, goOn, IDLE, isDown, isSettled, isValidState, newRun, pressOf, rollOut, settle, start, step, type Press, type Rider, type RunState } from './rules';
import { frameOf, HEARD_SWING, SILENCE, soundsBetween } from './sound';
import { THEMES } from './themes';
import { bestOf, readBest, readSetup, setupOf, withTime, type Best, type Setup } from './setup';
import { follow, REACH, thumbInput, towards, type Thumb } from './touch';
import './styles.css';

export const QUALITIES = ['auto', 'high', 'low'] as const;
export type QualityPref = (typeof QUALITIES)[number];
/** Seam for tests: renderer factory and frame scheduler. */
export interface SnowDeps {
  readonly createRenderer?: typeof createSnowRenderer;
  readonly schedule?: (fn: (now: number) => void) => number;
  readonly cancel?: (id: number) => void;
  /** Constructor of the audio context (default: the browser's). */
  readonly audio?: ReturnType<typeof audioConstructor>;
}
export const SAVE_EVERY = 2 * HZ;
export const RESUME_SECONDS = 3;
/** Behind the results the figure glides to a stop, s. */
const COAST = 6;
/** From here on signs and text tell of an edge or a field, m. */
export const NOTICE = 160;

const coarse = (): boolean => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const clone = (s: RunState): RunState => JSON.parse(JSON.stringify(s)) as RunState;
/** m:ss.cc */
export function formatClock(ticks: number): string {
  const cs = Math.round((ticks * 100) / HZ);
  return `${Math.floor(cs / 6000)}:${String(Math.floor((cs % 6000) / 100)).padStart(2, '0')}.${String(cs % 100).padStart(2, '0')}`;
}
type Held = 'left' | 'right' | 'fast' | 'brake';
const KEYS: Readonly<Record<string, Held>> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'fast', ArrowDown: 'brake', a: 'left', d: 'right', w: 'fast', s: 'brake' };

export function createSnowGlide(context: GameContext, deps: SnowDeps = {}): GameInstance<RunState> {
  const { root, t } = context;
  const makeRenderer = deps.createRenderer ?? createSnowRenderer;
  const schedule = deps.schedule ?? ((fn) => requestAnimationFrame(fn));
  const cancel = deps.cancel ?? ((id) => cancelAnimationFrame(id));

  let state = newRun({ seed: 1 });
  let prev: Body = state.body;
  let inMenu = true;
  let paused = false;
  let restored = false;
  let resumeIn = 0;
  let acc = 0;
  let last = 0;
  let frame = 0;
  let sinceSave = 0;
  let setup: Setup = readSetup(context.preferences?.get('setup'));
  let best: Best = readBest(context.preferences?.get('best'));
  let bestBefore: number | null = null;
  /** The figure behind the results (picture only). */
  let after: Body | null = null;
  /** The others as drawn: behind the results they are still on their way there, while `state` already knows their times. */
  let field: RunState = state;
  let fieldBefore: readonly Body[] = [];
  let coasted = 0;
  const storedQuality = context.preferences?.get('quality');
  let quality: QualityPref = isOneOf(storedQuality, QUALITIES) ? storedQuality : 'auto';
  let touch = coarse();
  const storedSound = context.preferences?.get('sound');
  let soundLevel: SoundLevel = isOneOf(storedSound, SOUND_LEVELS) ? storedSound : 'normal';
  /** What M and the button bring back. */
  let louder: SoundLevel = soundLevel === 'off' ? 'normal' : soundLevel;
  const audio = createSnowAudio(deps.audio ?? audioConstructor(), soundLevel);

  /* ---------- Input ---------- */
  const held = new Set<Held>();
  let thumb: { id: number; at: Thumb } | null = null;
  let keys = { steer: 0, pace: 0 };
  /** A press waits here until the next tick reads it. */
  let pressed = false;
  let input: Press = IDLE;
  /** What the figure does with the help of the hand, and what comes of it. */
  let doing: Press = IDLE;
  let feel: Feel = CALM;
  /** The gamepad as last read: a button that is held is one press. */
  let gamepad: PadInput | null = null;
  const lookAtPad = () => {
    const before = gamepad;
    gamepad = readPad(padsOf());
    const menuButton = gamepad?.pause === true && !before?.pause;
    if (gamepad?.act && !before?.act) {
      if (paused) unpause();
      else if (state.phase === 'ready') go();
      else act();
    } else if (menuButton) {
      if (paused) unpause();
      else pauseRun();
    }
  };
  /** While the picture stands still, a gamepad still has to be asked: it sends no events. */
  let padWatch: ReturnType<typeof setInterval> | undefined;
  const watchPad = () => {
    padWatch ??= setInterval(() => !inMenu && !document.hidden && !shouldRun() && lookAtPad(), 80);
  };
  const padGone = () => {
    if (readPad(padsOf())) return;
    clearInterval(padWatch);
    padWatch = undefined;
    // Nobody steers any more.
    if (gamepad) pauseRun();
    gamepad = null;
  };
  const letGo = () => {
    held.clear();
    thumb = null;
    pressed = false;
    keys = { steer: 0, pace: 0 };
    showThumb();
  };
  const readInput = (): Press => {
    const on = (a: Held, b: Held) => Number(held.has(a)) - Number(held.has(b));
    keys = { steer: towards(keys.steer, on('left', 'right'), DT), pace: towards(keys.pace, on('fast', 'brake'), DT) };
    const idle = keys.steer === 0 && keys.pace === 0;
    const { steer, pace } = thumb ? thumbInput(thumb.at) : gamepad && idle ? gamepad : keys;
    const now = { steer, pace, act: pressed };
    pressed = false;
    return now;
  };

  /* ---------- DOM ---------- */
  const live = h('div', { class: 'wp-sg__live', 'aria-live': 'polite', 'data-testid': 'live' });
  const chip = (id: string) => h('span', { 'data-testid': `hud-${id}` });
  const [placeEl, clockEl, leftEl, groundEl, litEl, noticeEl] = ['place', 'clock', 'left', 'ground', 'lanterns', 'notice'].map(chip) as [HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement];
  noticeEl.classList.add('wp-sg__notice');
  const hud = h('div', { class: 'wp-sg__hud' }, placeEl, clockEl, leftEl, groundEl, litEl);
  /** Speed, whether it grows or shrinks, and why: near the figure, where one looks anyway. Told by shape and word, not by colour. */
  const [upEl, downEl] = [h('span', { class: 'is-up', 'data-testid': 'why-up' }), h('span', { class: 'is-down', 'data-testid': 'why-down' })];
  const speedEl = h('span', { 'data-testid': 'hud-speed' });
  const arrowEl = h('span', { class: 'wp-sg__arrow', 'aria-hidden': 'true', 'data-testid': 'trend' });
  const bar = h('div', { class: 'wp-sg__bar', 'aria-hidden': 'true' }, h('span', {}), h('span', {}));
  const gauge = h('div', { class: 'wp-sg__gauge', 'data-testid': 'gauge' }, h('div', { class: 'wp-sg__speed' }, speedEl, arrowEl), bar, h('div', { class: 'wp-sg__why' }, upEl, downEl));
  const canvasBox = h('div', { class: 'wp-sg__canvas' });
  const knob = h('div', { class: 'wp-sg__knob' });
  const stick = h('div', { class: 'wp-sg__stick' }, knob);
  const pad = h('div', { class: 'wp-sg__pad', 'aria-hidden': 'true', 'data-testid': 'pad' }, stick);
  const deedBtn = h('button', { type: 'button', class: 'wp-sg__deed', 'data-testid': 'deed' });
  const overlay = h('div', { class: 'wp-sg__overlay', 'data-testid': 'overlay' });
  const stage = h('div', { class: 'wp-sg__stage', tabindex: '0', role: 'application', 'aria-label': t('stage.label'), 'data-testid': 'stage' }, canvasBox, pad, h('div', { class: 'wp-sg__top' }, hud, noticeEl), gauge, deedBtn, overlay);

  function showThumb(): void {
    stick.classList.toggle('is-down', thumb !== null);
    if (!thumb) return;
    const { x0, y0, x, y } = thumb.at;
    stick.style.transform = `translate(${x0}px, ${y0}px)`;
    const short = (v: number) => Math.max(-REACH, Math.min(REACH, v));
    knob.style.transform = `translate(${short(x - x0)}px, ${short(y - y0)}px)`;
  }
  const act = () => {
    if (inMenu || paused || state.phase === 'finished') return;
    pressed = true;
  };
  deedBtn.addEventListener('click', () => {
    act();
    stage.focus({ preventScroll: true });
  });
  // Left half: the thumb steers. Right half: a tap anywhere is the button.
  pad.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.pointerType === 'touch') setTouch(true);
    const r = pad.getBoundingClientRect();
    const [x, y] = [e.clientX - r.left, e.clientY - r.top];
    if (x > r.width / 2 && thumb?.id !== e.pointerId) act();
    else {
      pad.setPointerCapture?.(e.pointerId);
      thumb = { id: e.pointerId, at: { x0: x, y0: y, x, y } };
      showThumb();
    }
    stage.focus({ preventScroll: true });
    e.preventDefault();
  });
  pad.addEventListener('pointermove', (e) => {
    if (thumb?.id !== e.pointerId) return;
    const r = pad.getBoundingClientRect();
    thumb = { id: thumb.id, at: follow(thumb.at, e.clientX - r.left, e.clientY - r.top) };
    showThumb();
  });
  for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
    pad.addEventListener(end, (e) => {
      if (thumb?.id !== e.pointerId) return;
      thumb = null;
      showThumb();
    });
  pad.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  pad.addEventListener('contextmenu', (e) => e.preventDefault());

  const button = (testid: string, label: string, run: () => void, cls = 'wp-sg__tool') => {
    const b = h('button', { type: 'button', class: cls, 'data-testid': testid }, label);
    b.addEventListener('click', run);
    return b;
  };
  const icon = (testid: string, glyph: string, label: string, run: () => void) => {
    const b = h('button', { type: 'button', class: 'wp-sg__icon', 'aria-label': label, title: label, 'data-testid': testid }, h('span', { 'aria-hidden': 'true' }, glyph));
    b.addEventListener('click', run);
    return b;
  };
  const pauseIcon = icon('pause', '❚❚', t('button.pause'), () => pauseRun());
  const fullIcon = icon('fullscreen', '⛶', t('button.fullscreen'), () => {
    // The button counts for this run only; the menu's option stays.
    small = full.active;
    if (full.active) full.leave();
    else full.enter();
  });
  const setSound = (next: SoundLevel) => {
    soundLevel = next;
    if (next !== 'off') louder = next;
    context.preferences?.set('sound', soundLevel);
    audio.setLevel(soundLevel);
    // Inside a press: a short sound tells how loud it is now.
    audio.wake();
    audio.play([{ id: 'lantern', level: 1 }]);
    if (!shouldRun()) setTimeout(() => !shouldRun() && audio.rest(), 900);
    showSound();
  };
  const soundIcon = icon('sound', '♪', '', () => {
    setSound(soundLevel === 'off' ? louder : 'off');
    // Back to riding: the space bar must not press this button again.
    if (going() && !paused) stage.focus({ preventScroll: true });
  });
  const showSound = () => {
    const label = t('button.sound', { name: t(`sound.${soundLevel}`) });
    soundIcon.setAttribute('aria-label', label);
    soundIcon.title = label;
    soundIcon.classList.toggle('is-off', soundLevel === 'off');
  };
  showSound();
  overlay.before(h('div', { class: 'wp-sg__icons' }, soundIcon, pauseIcon, fullIcon));
  const full = createFullScreen(stage, (active, byBrowser) => {
    const label = t(active ? 'button.exitFullscreen' : 'button.fullscreen');
    fullIcon.setAttribute('aria-label', label);
    fullIcon.title = label;
    if (byBrowser) {
      small = true;
      pauseRun();
    }
    fit();
  });
  /** The player left the full screen during this run. */
  let small = false;
  const wantsFull = (): boolean => {
    const wish = context.preferences?.get('fullscreen');
    return coarse() ? wish !== 'off' : wish === 'on';
  };

  const display: readonly DisplayChoice[] = [
    { id: 'quality', legend: t('option.quality'), values: QUALITIES.map((value) => ({ value, label: t(`quality.${value}`) })), get: () => quality, set: (v) => {
      quality = v as QualityPref;
      context.preferences?.set('quality', quality);
    } },
    { id: 'sound', legend: t('option.sound'), values: SOUND_LEVELS.map((value) => ({ value, label: t(`sound.${value}`) })), get: () => soundLevel, set: (v) => setSound(v as SoundLevel) },
    { id: 'fullscreen', legend: t('option.fullscreen'), values: (['on', 'off'] as const).map((value) => ({ value, label: t(`option.${value}`) })), get: () => (wantsFull() ? 'on' : 'off'), set: (v) => context.preferences?.set('fullscreen', v) }
  ];
  const menu = createMenu({
    t,
    setup: () => setup,
    change(next) {
      setup = next;
      context.preferences?.set('setup', setup);
      state = newRun({ seed: state.seed, ...setup });
      context.requestSave();
    },
    start: () => begin(),
    best: () => best,
    display,
    time: formatClock
  });
  const container = h('div', { class: 'wp-sg', 'data-testid': 'snow-glide' }, menu.el, stage, live);
  root.append(container);

  /* ---------- Renderer ---------- */
  let renderer: SnowRenderer | null = null;
  let rendererKey = '';
  let noPicture = false;
  const auto = createAutoQuality([QUALITY_LOW, QUALITY_LEAST], (q) => renderer?.setQuality(q));
  const light = () => quality === 'low' || (quality === 'auto' && coarse());
  const ensureRenderer = () => {
    auto.reset(quality === 'auto', light() ? 0 : -1);
    const key = [state.mountain, state.figure, state.gear, light(), state.mode === 'race'].join('|');
    if (renderer && key === rendererKey) return;
    renderer?.dispose();
    renderer = null;
    clear(canvasBox);
    rendererKey = key;
    noPicture = false;
    try {
      renderer = makeRenderer(mountainOf(state.mountain), { reducedMotion: context.reducedMotion, quality: light() ? QUALITY_LOW : QUALITY_HIGH, rider: { figure: state.figure, gear: state.gear }, others: state.rivals.map(({ figure, gear }) => ({ figure, gear, name: t(`name.${figure}`) })) });
      canvasBox.append(renderer.canvas);
    } catch {
      noPicture = true;
      canvasBox.append(h('p', { class: 'wp-sg__nowebgl', 'data-testid': 'no-webgl' }, t('noWebgl')));
    }
  };
  const fit = () => {
    if (inMenu) return;
    renderer?.resize(canvasBox.clientWidth || 640, canvasBox.clientHeight || 360);
    renderOverlay();
    draw();
  };
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(() => fit()) : null;
  observer?.observe(canvasBox);
  const draw = () => {
    const seconds = state.clock * DT + coasted;
    renderer?.render(prev, after ?? state.body, paused ? 1 : Math.min(1, acc / DT), { seconds, pace: after ? -0.5 : doing.pace, lee: leeNow(), glow: Math.min(1, feel.legs / 3), lit: state.lit.length, tumbling: state.phase === 'tumble', others: field.rivals.map((r, i) => ({ prev: fieldBefore[i] ?? r.body, cur: r.body, pace: r.phase === 'finished' ? -0.5 : r.hand.pace, tumbling: r.phase === 'tumble' })) });
  };

  /* ---------- Texts ---------- */
  const put = (el: HTMLElement, text: string) => {
    if (el.textContent !== text) el.textContent = text;
  };
  const nextEdge = () => mountainOf(state.mountain).def.launches.map((x) => x - state.body.p[0]).find((d) => d > 0 && d < NOTICE);
  /** Metres to a place where flying off is worth it although the way goes on. */
  const nextExit = () => mountainOf(state.mountain).def.exits?.map((x) => x - state.body.p[0]).find((d) => d > -12 && d < 70);
  /** A gain worth telling, and the tick until which it stands. */
  let gain = { speed: 0, until: 0 };
  /** The place last announced, and when: not at every change. */
  let toldPlace = 0;
  let toldAt = 0;
  const notice = (): string => {
    if (state.phase === 'tumble' && state.lastHit) return t(`hud.mishap.${state.lastHit}`);
    if (state.phase !== 'running') return '';
    const edge = nextEdge();
    if (edge !== undefined && state.body.ground) return t('hud.edge', { value: Math.ceil(edge / 10) * 10 });
    if (state.clock < gain.until) return t('hud.swing', { value: Math.round(gain.speed * 3.6) });
    return state.body.ground && nextExit() !== undefined ? t('hud.exit') : '';
  };
  const leeNow = () => (state.rivals.length ? leeOf(state.body, state.rivals.map((r) => r.body)) : 0);
  const renderGauge = () => {
    const b = after ?? state.body;
    const speed = length(b.v);
    gauge.hidden = count() > 0 || !(going() || after !== null) || paused;
    put(speedEl, t('hud.speed', { value: Math.round(speed * 3.6) }));
    const arrows = arrowsOf(feel.trend);
    put(arrowEl, arrows === 0 ? '＝' : (arrows > 0 ? '▲' : '▼').repeat(Math.abs(arrows)));
    gauge.classList.toggle('is-faster', arrows > 0);
    gauge.classList.toggle('is-slower', arrows < 0);
    const { now, soon } = barOf(speed, feel.trend);
    bar.style.setProperty('--now', `${(now * 100).toFixed(1)}%`);
    bar.style.setProperty('--from', `${(Math.min(now, soon) * 100).toFixed(1)}%`);
    bar.style.setProperty('--to', `${(Math.max(now, soon) * 100).toFixed(1)}%`);
    const { words } = THEMES[mountainOf(state.mountain).def.theme];
    put(upEl, feel.up ? `▲ ${t(feel.up === 'lee' ? 'hud.lee' : `why.${feel.up}`)}` : '');
    put(downEl, feel.down ? `▼ ${t(feel.down === 'loose' ? `hud.${words}.loose` : `why.${feel.down}`)}` : '');
  };
  const renderHud = () => {
    const m = mountainOf(state.mountain);
    const b = state.body;
    clockEl.hidden = state.mode === 'journey';
    put(clockEl, formatClock(state.clock).slice(0, -1));
    renderGauge();
    put(leftEl, t('hud.left', { value: Math.max(0, Math.ceil((m.def.end - b.p[0]) / 10) * 10) }));
    const snow = m.snow(b.p[0], b.p[1]);
    put(groundEl, b.ground ? t(`hud.${THEMES[m.def.theme].words}.${snow.ice > 0.5 ? 'ice' : snow.piste > 0.5 ? 'piste' : 'loose'}`) : t('hud.high', { value: Math.round(heightOver(m, b)) }));
    // In a race the lanterns only shine; who is where counts.
    const near = nextTo(state, state.rivals);
    put(litEl, near ? t(near.ahead ? 'hud.ahead' : 'hud.behind', { name: t(`name.${near.figure}`), value: Math.round(near.metres) }) : t('hud.lanterns', { lit: state.lit.length, count: m.def.lanterns.length }));
    // Before the start nobody is ahead.
    placeEl.hidden = !near || state.clock === 0;
    litEl.hidden = near !== null && (state.clock === 0 || state.phase === 'finished');
    if (near) put(placeEl, t('hud.place', { place: placeOf(state, state.rivals), count: state.rivals.length + 1 }));
    const text = notice();
    // While counting, the number stands in its place.
    noticeEl.hidden = !text || count() > 0;
    put(noticeEl, text);
    const deed = deedOf(state);
    deedBtn.hidden = paused || !going();
    deedBtn.classList.toggle('is-idle', deed === null);
    deedBtn.classList.toggle('is-wing', deed === 'open' || deed === 'pack');
    put(deedBtn, t(`deed.${deed ?? 'none'}`));
    pauseIcon.hidden = paused || !going();
  };
  const count = () => (resumeIn > 0 ? Math.ceil(resumeIn) : state.phase === 'countdown' ? Math.ceil(state.timer / HZ) : 0);
  const upright = () => touch && stage.clientHeight > stage.clientWidth;
  const helpText = () => h('p', { class: 'wp-sg__help', 'data-testid': 'help' }, t(touch ? 'ready.touch' : 'ready.keys'), upright() ? h('strong', {}, ` ${t('ready.turn')}`) : null);
  let overlayKey = '';
  function renderOverlay(): void {
    if (inMenu) return;
    const key = [state.phase, paused, restored, count(), upright(), touch, noPicture, isSettled(state)].join('|');
    if (key === overlayKey) return;
    overlayKey = key;
    clear(overlay);
    overlay.hidden = false;
    overlay.className = 'wp-sg__overlay';
    const panel = (title: string, ...rest: (Node | null)[]) => overlay.append(h('div', { class: 'wp-sg__panel' }, h('h2', {}, title), ...rest));
    if (state.phase === 'finished') {
      overlay.classList.add('is-aside');
      const all = mountainOf(state.mountain).def.lanterns.length;
      const done = isDown(state);
      const race = done && state.rivals.length > 0;
      const order = race
        ? h('ol', { class: 'wp-sg__order', 'aria-label': t('finished.others'), 'data-testid': 'order' }, ...ranking<Rider>(state, state.rivals).map((r) => {
          const name = t(`name.${r.figure}`);
          return h('li', { class: r === state ? 'is-own' : '' }, h('span', {}, r === state ? t('finished.you', { name }) : name), h('span', {}, r.phase === 'finished' ? formatClock(r.clock) : t('finished.out')));
        }))
        : null;
      const times = done && state.mode === 'timed' ? [h('p', { class: 'wp-sg__time', 'data-testid': 'result-time' }, t('finished.time', { time: formatClock(state.clock) })), h('p', {}, bestBefore === null ? t('finished.first') : t(state.clock < bestBefore ? 'finished.faster' : 'finished.slower', { time: formatClock(bestBefore) }))] : [];
      return panel(
        race ? t('finished.place', { place: placeOf(state, state.rivals), count: state.rivals.length + 1 }) : t(done ? 'finished.title' : 'finished.ended'),
        order,
        ...times,
        h('p', {}, t('finished.lit', { lit: state.lit.length, count: all }), h('br', {}), t('finished.mishaps', { count: state.mishaps })),
        h('div', { class: 'wp-sg__tools' }, button('again', t('finished.again'), () => {
          setup = setupOf(state);
          show(newRun({ seed: (state.seed + 1) >>> 0, ...setup }), { menu: false });
          begin();
        }, 'wp-sg__primary'), button('to-menu', t('finished.menu'), () => {
          full.leave();
          show(newRun({ seed: state.seed, ...setup }), { menu: true });
          context.requestSave();
          menu.el.querySelector<HTMLElement>('[data-testid="start"]')?.focus();
        }))
      );
    }
    if (paused)
      return panel(t('paused.title'), restored ? h('p', {}, t('paused.restored')) : null, h('div', { class: 'wp-sg__tools' }, button('continue-run', t('paused.continue'), () => unpause(), 'wp-sg__primary'), button('end-run', t('paused.end'), () => finish(endRun(state)))), helpText());
    if (state.phase === 'ready') return panel(t('ready.title'), button('go', t('ready.go'), () => go(), 'wp-sg__primary'), helpText());
    const n = count();
    if (n > 0) {
      overlay.classList.add('is-clear');
      overlay.append(h('div', { class: 'wp-sg__count', 'aria-hidden': 'true', 'data-testid': 'countdown' }, String(n)), helpText());
      return;
    }
    overlay.hidden = true;
  }
  const renderAll = () => {
    menu.el.hidden = !inMenu;
    stage.hidden = inMenu;
    stage.toggleAttribute('data-autofocus', !inMenu);
    if (inMenu) return;
    renderHud();
    renderOverlay();
    draw();
  };
  function setTouch(on: boolean): void {
    if (touch === on) return;
    touch = on;
    renderOverlay();
  }

  /* ---------- Loop ---------- */
  const going = () => state.phase === 'countdown' || state.phase === 'running' || state.phase === 'tumble';
  const shouldRun = () => !inMenu && !paused && !noPicture && (going() || (after !== null && coasted < COAST)) && !document.hidden;
  const advance = () => {
    if (after) {
      prev = after;
      after = rollOut(mountainOf(state.mountain), { gear: state.gear, body: after });
      fieldBefore = field.rivals.map((r) => r.body);
      if (field.rivals.length) field = goOn({ ...field, body: after });
      coasted += DT;
      return;
    }
    const before = state;
    const [edge, exit] = [nextEdge(), nextExit()];
    prev = before.body;
    // While counting down nothing moves; a press then is meant for later and must not be a jump at the start.
    input = readInput();
    doing = pressOf(state, input);
    state = step(state, input);
    feel = state.phase === 'running' && before.phase === 'running' ? sense(mountainOf(state.mountain), GEAR[state.gear], feel, before.body, state.body, doing, leeNow(), brakesByHand(input, doing)) : CALM;
    fieldBefore = before.rivals.map((r) => r.body);
    field = state;
    audio.play(soundsBetween(before, state));
    if (state.phase === 'running' && before.phase === 'tumble') {
      prev = state.body;
      renderer?.cut();
    }
    if (state.phase === 'finished') return finish(state);
    if (state.phase === 'running' && before.phase === 'countdown') announce(live, t('announce.go'));
    if (state.phase === 'tumble' && before.phase !== 'tumble' && state.lastHit) announce(live, t(`hud.mishap.${state.lastHit}`));
    const change = state.body.wing !== before.body.wing;
    if (change && state.body.wing) announce(live, t('announce.open'));
    if (state.landing !== before.landing) announce(live, t('announce.landed'));
    if (state.rivals.length && state.clock > toldAt + 4 * HZ && placeOf(state, state.rivals) !== toldPlace) {
      [toldPlace, toldAt] = [placeOf(state, state.rivals), state.clock];
      announce(live, t('hud.place', { place: toldPlace, count: state.rivals.length + 1 }));
    }
    if (edge === undefined && nextEdge() !== undefined) announce(live, t('announce.edge'));
    if (exit === undefined && nextExit() !== undefined && state.body.ground) announce(live, t('hud.exit'));
    // Legs straight again: was it worth it?
    if (state.body.legs === 0 && before.body.legs > 0 && state.body.swing > HEARD_SWING) gain = { speed: state.body.swing, until: state.clock + HZ };
    if (++sinceSave >= SAVE_EVERY || change || state.lit.length > before.lit.length || state.mishaps > before.mishaps) {
      sinceSave = 0;
      context.requestSave();
    }
  };
  const tick = (now: number) => {
    frame = 0;
    lookAtPad();
    if (!shouldRun()) return;
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    if (resumeIn > 0) resumeIn = Math.max(0, resumeIn - dt);
    else {
      acc += dt;
      while (acc >= DT && shouldRun()) {
        advance();
        acc -= DT;
      }
    }
    // The others' times, a little in every picture, so that nothing stutters at the finish.
    if (after && !isSettled(state)) {
      state = settle(state, 90);
      if (isSettled(state)) context.requestSave();
    }
    auto.frame(dt);
    audio.update(resumeIn > 0 || after ? SILENCE : frameOf(state, doing.steer, doing.pace));
    renderHud();
    renderOverlay();
    draw();
    run();
    if (!frame) audio.rest();
  };
  function run(): void {
    if (!frame && shouldRun()) frame = schedule(tick);
  }
  const stop = () => {
    if (frame) cancel(frame);
    frame = last = 0;
  };

  /* ---------- Actions ---------- */
  /** From the menu to the top. By touch the picture fills the screen and waits for a tap: the phone is turned first. */
  function begin(): void {
    small = false;
    if (wantsFull()) full.enter();
    show(state, { menu: false });
    if (!coarse()) go();
    stage.focus();
  }
  function go(): void {
    if (state.phase !== 'ready' || inMenu) return;
    audio.wake();
    state = start(state);
    context.requestSave();
    renderAll();
    stage.focus();
    run();
  }
  function pauseRun(): void {
    if (paused || inMenu || !going()) return;
    paused = true;
    resumeIn = 0;
    audio.rest();
    stop();
    letGo();
    context.requestSave();
    announce(live, t('announce.paused'));
    renderAll();
    root.querySelector<HTMLElement>('[data-testid="continue-run"]')?.focus();
  }
  function unpause(): void {
    if (!paused) return;
    if (wantsFull() && !small) full.enter();
    audio.wake();
    paused = restored = false;
    // Hands and eyes need a moment before it goes on at speed.
    if (state.phase !== 'countdown') resumeIn = RESUME_SECONDS;
    renderAll();
    stage.focus();
    run();
  }
  function finish(done: RunState): void {
    letGo();
    state = field = done;
    paused = false;
    bestBefore = bestOf(best, state);
    best = withTime(best, state);
    context.preferences?.set('best', best);
    if (isDown(state)) {
      after = state.body;
      feel = CALM;
      announce(live, `${state.rivals.length ? t('finished.place', { place: placeOf(state, state.rivals), count: state.rivals.length + 1 }) : t('finished.title')}.${state.mode === 'timed' ? ` ${t('finished.time', { time: formatClock(state.clock) })}` : ''}`);
    } else {
      stop();
      audio.rest();
    }
    context.requestSave();
    context.finished({ outcome: 'completed', stats: { seconds: Math.floor(state.clock / HZ), mishaps: state.mishaps, ...(isDown(state) && state.mode === 'timed' ? { timeMs: Math.round((state.clock * 1000) / HZ) } : {}) } });
    renderAll();
    root.querySelector<HTMLElement>('[data-testid="again"]')?.focus();
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (inMenu || e.ctrlKey || e.metaKey || e.altKey) return;
    const letter = steeringKey(e);
    const k = KEYS[letter];
    if (k) {
      // Paused or down, the arrows belong to the page again.
      if (paused || !going()) return;
      setTouch(false);
      held.add(k);
      e.preventDefault();
    } else if (letter === 'p' || e.key === 'Escape') {
      if (paused) unpause();
      else pauseRun();
      e.preventDefault();
    } else if (letter === 'm') {
      soundIcon.click();
      e.preventDefault();
    } else if (letter === 'f') {
      fullIcon.click();
      e.preventDefault();
    } else if ((e.key === ' ' || e.key === 'Enter') && e.target === stage) {
      if (paused) unpause();
      else if (state.phase === 'ready') go();
      else if (!e.repeat) act();
      e.preventDefault();
    }
  };
  const onKeyUp = (e: KeyboardEvent) => {
    const k = KEYS[steeringKey(e)];
    if (k) held.delete(k);
  };
  const onVisibility = () => {
    if (document.hidden) {
      pauseRun();
      audio.rest();
    } else run();
  };
  root.addEventListener('keydown', onKeyDown);
  root.addEventListener('keyup', onKeyUp);
  window.addEventListener('gamepadconnected', watchPad);
  window.addEventListener('gamepaddisconnected', padGone);
  if (readPad(padsOf())) watchPad();
  window.addEventListener('blur', letGo);
  document.addEventListener('visibilitychange', onVisibility);

  function show(next: RunState, o: { menu: boolean; restored?: boolean }): void {
    stop();
    audio.rest();
    audio.setScene(mountainOf(next.mountain).def.theme);
    // The page may have been left before the others were down.
    state = field = next.phase === 'finished' ? settle(next) : next;
    fieldBefore = [];
    toldPlace = toldAt = 0;
    prev = state.body;
    after = null;
    coasted = 0;
    input = doing = IDLE;
    feel = CALM;
    gain = { speed: 0, until: 0 };
    bestBefore = state.phase === 'finished' ? bestOf(best, state) : null;
    inMenu = o.menu;
    paused = restored = o.restored === true;
    resumeIn = acc = sinceSave = 0;
    overlayKey = '';
    letGo();
    if (inMenu) menu.show();
    else {
      ensureRenderer();
      renderer?.cut();
    }
    renderAll();
    fit();
    run();
  }

  return {
    newGame: (o: NewGameOptions) => show(newRun({ seed: o.seed, ...setup }), { menu: true }),
    restore(saved: RunState) {
      const next = isValidState(saved) ? clone(saved) : newRun({ seed: 1 });
      if (next.phase === 'ready') setup = setupOf(next);
      show(next, { menu: next.phase === 'ready', restored: next.phase !== 'ready' && next.phase !== 'finished' });
    },
    serialize: () => clone(state),
    pause: pauseRun,
    // The player continues a paused run; nothing moves by itself.
    resume: renderAll,
    reset() {
      show(newRun({ seed: state.seed, ...setupOf(state) }), { menu: true });
      context.requestSave();
    },
    dispose() {
      stop();
      full.dispose();
      observer?.disconnect();
      root.removeEventListener('keydown', onKeyDown);
      root.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('gamepadconnected', watchPad);
      window.removeEventListener('gamepaddisconnected', padGone);
      clearInterval(padWatch);
      window.removeEventListener('blur', letGo);
      audio.dispose();
      document.removeEventListener('visibilitychange', onVisibility);
      renderer?.dispose();
      renderer = null;
      clear(root);
    }
  };
}
