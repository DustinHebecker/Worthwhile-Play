/**
 * DOM view: start menu, 3D stage with HUD and overlays, two-thumb touch sticks, keyboard, and the fixed-step loop. The
 * simulation advances only in `step` (rules.ts) at 60 Hz; frames interpolate. Saves on pause, after a mishap or landing and
 * every 2 s of flight; a restored flight starts paused. Without WebGL the game shows a message.
 */
import { isOneOf, type GameContext, type GameInstance, type NewGameOptions } from '@wp/game-core';
import { announce, clear, h, shortcutKey } from '@wp/ui';
import { createFullScreen } from '@wp/scene3d/fullscreen';
import { padsOf, readPad } from './gamepad';
import { createMenu, type DisplayChoice } from './menu';
import { length, sub } from './math';
import { airOf, assisted, DT, HZ, stalled, type Sticks } from './physics';
import { windAt } from './place';
import { planeOf } from './planes';
import { CAMERAS, createFlightRenderer, QUALITY_HIGH, QUALITY_LEAST, QUALITY_LOW, type CameraMode, type FlightRenderer } from './render3d';
import { circle, COUNTDOWN, endFlight, hasFinished, heightOf, isValidState, launch, newFlight, nextGate, placeOf, START_THROTTLE, step, timeOf, type FlightState } from './rules';
import { bestOf, readBest, readSetup, setupOf, withTime, type Best, type Setup } from './setup';
import { flyStick, LEVER_RATE, leverOf, rudderOf, STICK_REACH, towards, type Drag } from './sticks';
import './styles.css';

export const QUALITIES = ['auto', 'high', 'low'] as const;
export type QualityPref = (typeof QUALITIES)[number];
/** Seam for tests: renderer factory and frame scheduler. */
export interface FlightDeps {
  readonly createRenderer?: typeof createFlightRenderer;
  readonly schedule?: (fn: (now: number) => void) => number;
  readonly cancel?: (id: number) => void;
}
/** Ticks between saves in flight (2 s). */
export const SAVE_EVERY = 2 * HZ;
/** Seconds of drawing after which automatic graphics judges the frame rate. */
export const AUTO_SPAN = 1.5;
/** Seconds before a paused flight moves again. */
export const RESUME_SECONDS = 3;

/** After the last gate: first only the news, then the results, while the aircraft circles over the field. */
export const BANNER_SECONDS = 1.6;
export const CIRCLE_SECONDS = 25;

const coarse = (): boolean => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const clone = (s: FlightState): FlightState => JSON.parse(JSON.stringify(s)) as FlightState;
export function formatTime(ticks: number): string {
  const s = Math.floor(ticks / HZ);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** m:ss.cc */
export function formatClock(ticks: number): string {
  const cs = Math.round((ticks * 100) / HZ);
  return `${Math.floor(cs / 6000)}:${String(Math.floor((cs % 6000) / 100)).padStart(2, '0')}.${String(cs % 100).padStart(2, '0')}`;
}

type Held = 'left' | 'right' | 'up' | 'down' | 'more' | 'less' | 'yawLeft' | 'yawRight';
const KEYS: Readonly<Record<string, Held>> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', w: 'more', s: 'less', a: 'yawLeft', d: 'yawRight' };
/** The key's letter on any layout, also while an input method takes the key ("Process"). */
export function keyOf(e: Pick<KeyboardEvent, 'key' | 'code'>): string {
  const physical = e.key === 'Process' ? /^Key([A-Z])$/.exec(e.code) : null;
  return physical ? (physical[1] as string).toLowerCase() : shortcutKey(e);
}

export function createRcFlight(context: GameContext, deps: FlightDeps = {}): GameInstance<FlightState> {
  const { root, t } = context;
  const makeRenderer = deps.createRenderer ?? createFlightRenderer;
  const schedule = deps.schedule ?? ((fn) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(fn) : (setTimeout(() => fn(performance.now()), 16) as unknown as number)));
  const cancel = deps.cancel ?? ((id) => (typeof cancelAnimationFrame === 'function' ? cancelAnimationFrame(id) : clearTimeout(id)));
  const pref = <T extends string>(key: string, values: readonly T[], fallback: T): T => {
    const v = context.preferences?.get(key);
    return isOneOf(v, values) ? v : fallback;
  };

  let state = newFlight({ seed: 1 });
  let prev = state.body;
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
  /** Best time before this flight, for the results. */
  let bestBefore: number | null = null;
  /** After the last gate: the aircraft circling behind the results (picture only; the saved flight stays as it was). */
  let after: FlightState | null = null;
  let circled = 0;
  const shown = (): FlightState => after ?? state;
  let inverted = context.preferences?.get('invert') === true;
  let camera: CameraMode = pref('camera', CAMERAS, 'chase');
  let quality: QualityPref = pref('quality', QUALITIES, 'auto');
  let touch = coarse();

  /* ---------- Sticks ---------- */
  const held = new Set<Held>();
  const drags = new Map<number, Drag>();
  let padView = false;
  let lever = START_THROTTLE;
  let keys = { roll: 0, pitch: 0, yaw: 0 };
  let sticks: Sticks = { roll: 0, pitch: 0, yaw: 0, throttle: lever };
  const dragOf = (side: Drag['side']) => [...drags.values()].filter((d) => d.side === side).pop();
  const clearHeld = () => {
    held.clear();
    drags.clear();
    keys = { roll: 0, pitch: 0, yaw: 0 };
    showSticks();
  };
  /** Reads fingers and keys once per tick. */
  const readSticks = (): Sticks => {
    const on = (a: Held, b: Held) => (held.has(a) ? 1 : 0) - (held.has(b) ? 1 : 0);
    keys = { roll: towards(keys.roll, on('right', 'left'), DT), pitch: towards(keys.pitch, on('up', 'down') * (inverted ? -1 : 1), DT), yaw: towards(keys.yaw, on('yawRight', 'yawLeft'), DT) };
    lever = Math.max(0, Math.min(1, lever + on('more', 'less') * LEVER_RATE * DT));
    const right = dragOf('right');
    const left = dragOf('left');
    const pad = readPad(padsOf(), inverted);
    if (pad) lever = Math.max(0, Math.min(1, lever + pad.lever * LEVER_RATE * DT));
    if (pad?.view && !padView) cameraBtn.click();
    padView = pad?.view === true;
    const idle = keys.roll === 0 && keys.pitch === 0;
    const fly = right ? flyStick(right, inverted) : pad && idle ? pad : keys;
    if (left) lever = leverOf(left);
    return { roll: fly.roll, pitch: fly.pitch, yaw: left ? rudderOf(left) : keys.yaw || (pad?.yaw ?? 0), throttle: lever };
  };

  /* ---------- DOM ---------- */
  const live = h('div', { class: 'wp-rcf__live', 'aria-live': 'polite', 'data-testid': 'live' });
  const chip = (id: string) => h('span', { 'data-testid': `hud-${id}` });
  const [speedEl, heightEl, throttleEl, gateEl, clockEl, noticeEl] = [chip('speed'), chip('height'), chip('throttle'), chip('gate'), chip('clock'), chip('notice')];
  noticeEl.classList.add('wp-rcf__notice');
  const hud = h('div', { class: 'wp-rcf__hud' }, gateEl, clockEl, speedEl, heightEl, throttleEl, noticeEl);
  const canvasBox = h('div', { class: 'wp-rcf__canvas' });
  const overlay = h('div', { class: 'wp-rcf__overlay', 'data-testid': 'overlay' });
  const knob = () => h('div', { class: 'wp-rcf__knob' });
  const [leftKnob, rightKnob] = [knob(), knob()];
  const leftStick = h('div', { class: 'wp-rcf__stick wp-rcf__stick--left' }, leftKnob);
  const rightStick = h('div', { class: 'wp-rcf__stick wp-rcf__stick--right' }, rightKnob);
  const leverFill = h('div', { class: 'wp-rcf__lever-fill' });
  const leverEl = h('div', { class: 'wp-rcf__lever' }, leverFill);
  const pad = h('div', { class: 'wp-rcf__pad', 'aria-hidden': 'true', 'data-testid': 'pad' }, leverEl, leftStick, rightStick);
  /** Points at the edge of the picture to a gate out of view. The HUD tells its distance in words. */
  const pointer = h('div', { class: 'wp-rcf__pointer', 'aria-hidden': 'true', 'data-testid': 'pointer', hidden: true }, '➤');
  const stage = h('div', { class: 'wp-rcf__stage', tabindex: '0', role: 'application', 'aria-label': t('stage.label'), 'data-testid': 'stage' }, canvasBox, pointer, pad, hud, overlay);

  function showSticks(): void {
    for (const [side, el, k] of [['left', leftStick, leftKnob], ['right', rightStick, rightKnob]] as const) {
      const d = dragOf(side);
      el.classList.toggle('is-down', Boolean(d));
      el.style.transform = d ? `translate(${d.x0}px, ${d.y0}px)` : '';
      const short = (v: number) => Math.max(-STICK_REACH, Math.min(STICK_REACH, v));
      k.style.transform = d ? `translate(${short(d.x - d.x0)}px, ${short(d.y - d.y0)}px)` : '';
    }
    leverFill.style.blockSize = `${Math.round(lever * 100)}%`;
  }
  const spotOf = (e: PointerEvent) => {
    const r = pad.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width };
  };
  pad.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.pointerType === 'touch') setTouch(true);
    pad.setPointerCapture?.(e.pointerId);
    const { x, y, w } = spotOf(e);
    drags.set(e.pointerId, { side: x < w / 2 ? 'left' : 'right', x0: x, y0: y, x, y, lever });
    showSticks();
    stage.focus({ preventScroll: true });
    e.preventDefault();
  });
  pad.addEventListener('pointermove', (e) => {
    const d = drags.get(e.pointerId);
    if (!d) return;
    const { x, y } = spotOf(e);
    drags.set(e.pointerId, { ...d, x, y });
    showSticks();
  });
  for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
    pad.addEventListener(end, (e) => {
      const d = drags.get(e.pointerId);
      // The lever stays where the finger left it, even if no tick ran in between.
      if (d?.side === 'left') lever = leverOf(d);
      drags.delete(e.pointerId);
      showSticks();
    });
  pad.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  pad.addEventListener('contextmenu', (e) => e.preventDefault());

  const button = (testid: string, label: string, run: () => void, cls = 'wp-rcf__tool') => {
    const b = h('button', { type: 'button', class: cls, 'data-testid': testid }, label);
    b.addEventListener('click', run);
    return b;
  };
  const icon = (testid: string, glyph: string, label: string, run: () => void) => {
    const b = h('button', { type: 'button', class: 'wp-rcf__icon', 'aria-label': label, title: label, 'data-testid': testid }, h('span', { 'aria-hidden': 'true' }, glyph));
    b.addEventListener('click', run);
    return b;
  };
  const cameraBtn = button('camera', '', () => setCamera(CAMERAS[(CAMERAS.indexOf(camera) + 1) % CAMERAS.length] as CameraMode));
  const setQuality = (next: QualityPref) => {
    quality = next;
    context.preferences?.set('quality', quality);
    if (inMenu) return;
    ensureRenderer();
    renderAll();
  };
  const qualityBtn = button('quality', '', () => setQuality(QUALITIES[(QUALITIES.indexOf(quality) + 1) % QUALITIES.length] as QualityPref));
  const pauseIcon = icon('pause', '❚❚', t('button.pause'), () => pauseFlight());
  const fullIcon = icon('fullscreen', '⛶', t('button.fullscreen'), () => {
    context.preferences?.set('fullscreen', full.active ? 'off' : 'on');
    if (full.active) full.leave();
    else full.enter();
  });
  const viewIcon = icon('camera-icon', '◉', t('button.view', { name: t(`camera.${camera}`) }), () => cameraBtn.click());
  overlay.before(h('div', { class: 'wp-rcf__icons' }, pauseIcon, viewIcon, fullIcon));
  const tools = h('div', { class: 'wp-rcf__tools' }, cameraBtn, qualityBtn);
  const full = createFullScreen(stage, (active, byBrowser) => {
    const label = t(active ? 'button.exitFullscreen' : 'button.fullscreen');
    fullIcon.setAttribute('aria-label', label);
    fullIcon.title = label;
    if (byBrowser) pauseFlight();
    overlayKey = '';
    renderOverlay();
    fit();
  });
  const wantsFull = (): boolean => {
    const wish = context.preferences?.get('fullscreen');
    return coarse() ? wish !== 'off' : wish === 'on';
  };
  const fillScreen = () => {
    if (wantsFull()) full.enter();
  };

  /* ---------- Menu ---------- */
  const display: readonly DisplayChoice[] = [
    {
      id: 'pitch',
      legend: t('option.pitch'),
      values: (['normal', 'inverted'] as const).map((value) => ({ value, label: t(`option.pitch.${value}`) })),
      get: () => (inverted ? 'inverted' : 'normal'),
      set: (v) => {
        inverted = v === 'inverted';
        context.preferences?.set('invert', inverted);
      }
    },
    { id: 'camera', legend: t('option.camera'), values: CAMERAS.map((value) => ({ value, label: t(`camera.${value}`) })), get: () => camera, set: (v) => setCamera(v as CameraMode) },
    { id: 'quality', legend: t('option.quality'), values: QUALITIES.map((value) => ({ value, label: t(`quality.${value}`) })), get: () => quality, set: (v) => setQuality(v as QualityPref) },
    { id: 'fullscreen', legend: t('option.fullscreen'), values: (['on', 'off'] as const).map((value) => ({ value, label: t(`option.${value}`) })), get: () => (wantsFull() ? 'on' : 'off'), set: (v) => context.preferences?.set('fullscreen', v) }
  ];
  const menuView = createMenu({
    t,
    setup: () => setup,
    change: (next) => {
      setup = next;
      context.preferences?.set('setup', setup);
      // Always a flight that can be saved and started.
      state = newFlight({ seed: state.seed, ...setup });
      context.requestSave();
    },
    start: () => takeOff(),
    best: () => best,
    display,
    time: formatClock
  });
  const menu = menuView.el;
  const container = h('div', { class: 'wp-rcf', 'data-testid': 'rc-flight' }, menu, stage, tools, live);
  root.append(container);

  /* ---------- Renderer ---------- */
  let renderer: FlightRenderer | null = null;
  let rendererKey = '';
  let webglFailed = false;
  let autoSamples: number[] = [];
  let autoDecided = false;
  let autoLevel = -1;
  const light = () => quality === 'low' || (quality === 'auto' && coarse());
  const ensureRenderer = () => {
    autoSamples = [];
    autoDecided = quality !== 'auto';
    autoLevel = light() ? 0 : -1;
    const key = `${state.place}|${state.plane}|${light()}`;
    if (renderer && key === rendererKey) return renderer.setQuality(light() ? QUALITY_LOW : QUALITY_HIGH);
    renderer?.dispose();
    renderer = null;
    clear(canvasBox);
    rendererKey = key;
    try {
      renderer = makeRenderer(placeOf(state.place), planeOf(state.plane), { reducedMotion: context.reducedMotion, quality: light() ? QUALITY_LOW : QUALITY_HIGH, camera });
      canvasBox.append(renderer.canvas);
      webglFailed = false;
      fit();
    } catch {
      webglFailed = true;
      canvasBox.append(h('p', { class: 'wp-rcf__nowebgl', 'data-testid': 'no-webgl' }, t('noWebgl')));
    }
  };
  const fit = () => {
    if (!renderer || inMenu) return;
    renderer.resize(canvasBox.clientWidth || 640, canvasBox.clientHeight || 360);
    renderOverlay();
    draw();
  };
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(() => fit()) : null;
  observer?.observe(canvasBox);
  const draw = () => {
    const s = shown();
    const place = placeOf(s.place);
    const wind = windAt(place, [place.pilot[0], place.pilot[1], place.ground(...place.pilot) + 5], s.tick * DT, s.seed);
    const c = s.phase === 'flying' ? assisted(planeOf(s.plane), s.body, sticks, s.assist, wind) : { ...sticks, throttle: s.phase === 'tumble' ? 0 : sticks.throttle };
    renderer?.render(prev, s.body, paused ? 1 : Math.min(1, acc / DT), { ...c, seconds: s.tick * DT, wind, ...(s.mode === 'timed' ? { gate: s.gates.length } : {}) });
    pointAt();
  };

  const pointAt = () => {
    const gate = nextGate(shown());
    const on = gate && renderer?.where(gate.p);
    const out = on && (!on.ahead || Math.abs(on.x) > 0.94 || Math.abs(on.y) > 0.9);
    pointer.hidden = !out;
    if (!out) return;
    // Behind the camera the shorter way round counts, so the arrow sits at the side.
    const [x, y] = on.ahead ? [on.x, on.y] : [on.x >= 0 ? 1 : -1, Math.max(-0.5, Math.min(0.5, on.y))];
    const k = 1 / Math.max(Math.abs(x) / 0.86, Math.abs(y) / 0.72);
    pointer.style.left = `${50 + x * k * 50}%`;
    pointer.style.top = `${50 - y * k * 50}%`;
    pointer.style.transform = `translate(-50%, -50%) rotate(${(-Math.atan2(y, x) * 180) / Math.PI}deg)`;
  };

  /* ---------- HUD and overlays ---------- */
  const notice = (): string => {
    if (state.phase === 'tumble' && state.lastCrash) return t(`crash.${state.lastCrash}`);
    if (state.phase === 'held' && state.mishaps > 0) return t('crash.again');
    if (state.phase !== 'flying') return '';
    if (state.returning) return t('hud.returning');
    if (state.ground && length(state.body.v) < 1) return t('hud.ground');
    const place = placeOf(state.place);
    const air = airOf(state.body, windAt(place, state.body.p, state.tick * DT, state.seed));
    return !state.ground && stalled(planeOf(state.plane), air.attack) > 0.3 ? t('hud.stall') : '';
  };
  const put = (el: HTMLElement, text: string) => {
    if (el.textContent !== text) el.textContent = text;
  };
  const renderHud = () => {
    put(speedEl, t('hud.speed', { value: Math.round(length(state.body.v) * 3.6) }));
    put(heightEl, t('hud.height', { value: Math.round(heightOf(state)) }));
    put(throttleEl, lever <= 0 ? t('hud.motorOff') : t('hud.throttle', { value: Math.max(1, Math.round(lever * 100)) }));
    const gate = nextGate(state);
    const count = placeOf(state.place).course.length;
    gateEl.hidden = !gate;
    clockEl.hidden = state.mode !== 'timed';
    if (gate) put(gateEl, t('hud.gate', { gate: state.gates.length + 1, count, far: Math.round(length(sub(gate.p, state.body.p))) }));
    if (state.mode === 'timed') put(clockEl, t('hud.time', { time: formatTime(hasFinished(state) ? timeOf(state) : state.clock) }));
    const text = notice();
    put(noticeEl, text);
    noticeEl.hidden = !text;
    showSticks();
  };
  const renderTools = () => {
    cameraBtn.textContent = t('button.view', { name: t(`camera.${camera}`) });
    viewIcon.setAttribute('aria-label', cameraBtn.textContent);
    viewIcon.title = cameraBtn.textContent;
    qualityBtn.textContent = t('button.quality', { name: t(`quality.${quality}`) });
    pauseIcon.hidden = !canPause() || paused;
  };
  let overlayKey = '';
  const upright = () => touch && stage.clientHeight > stage.clientWidth;
  const help = () => h('p', { class: 'wp-rcf__help', 'data-testid': 'help' }, t(touch ? 'ready.touch' : 'ready.keys'), upright() ? h('strong', {}, ` ${t('ready.turn')}`) : null);
  const count = () => (resumeIn > 0 ? Math.ceil(resumeIn) : state.phase === 'held' && state.timer > HZ / 2 && state.mishaps === 0 ? Math.ceil(state.timer / HZ) : 0);
  /** First lines of the results. */
  const outcome = (): (string | HTMLElement)[] => {
    if (state.mode === 'free') return [t('finished.time', { time: formatTime(state.tick) }), h('br', {})];
    if (!hasFinished(state)) return [t('finished.gates', { gate: state.gates.length, count: placeOf(state.place).course.length }), h('br', {})];
    const time = timeOf(state);
    const than = bestBefore === null ? t('finished.first') : t(time < bestBefore ? 'finished.faster' : 'finished.slower', { time: formatClock(bestBefore) });
    return [h('strong', { class: 'wp-rcf__time' }, t('finished.clock', { time: formatClock(time) })), h('br', {}), than, h('br', {})];
  };
  const renderOverlay = () => {
    if (inMenu) return;
    const key = [state.phase, after !== null && circled < BANNER_SECONDS, paused, restored, count(), upright(), full.active, touch, webglFailed].join('|');
    if (key === overlayKey) return;
    overlayKey = key;
    clear(overlay);
    if (tools.parentElement !== container) stage.after(tools);
    overlay.hidden = false;
    overlay.className = 'wp-rcf__overlay';
    const panel = (title: string, ...rest: (Node | null)[]) => {
      const p = h('div', { class: 'wp-rcf__panel' }, h('h2', {}, title), ...rest);
      if (full.active) p.append(tools, button('exit-fullscreen', t('button.exitFullscreen'), () => fullIcon.click()));
      overlay.append(p);
    };
    if (after && circled < BANNER_SECONDS) {
      overlay.classList.add('is-clear');
      overlay.append(h('div', { class: 'wp-rcf__count wp-rcf__banner', 'data-testid': 'banner' }, formatClock(timeOf(state))));
      return;
    }
    if (state.phase === 'finished') {
      if (after) overlay.classList.add('is-aside');
      return panel(
        t(hasFinished(state) ? 'finished.course' : 'finished.title'),
        h('p', { 'data-testid': 'result' }, ...outcome(), t('finished.landings', { count: state.landings }), h('br', {}), t('finished.mishaps', { count: state.mishaps })),
        h('div', { class: 'wp-rcf__tools' }, button('again', t('finished.again'), () => {
          show(newFlight({ seed: (state.seed + 1) >>> 0, ...setupOf(state) }), { menu: false });
          takeOff();
        }, 'wp-rcf__primary'), button('to-menu', t('finished.menu'), () => {
          full.leave();
          show(newFlight({ seed: state.seed, ...setup }), { menu: true });
          context.requestSave();
          menu.querySelector<HTMLElement>('[data-testid="start"]')?.focus();
        }))
      );
    }
    if (paused)
      return panel(
        t('paused.title'),
        restored ? h('p', {}, t('paused.restored')) : null,
        h('div', { class: 'wp-rcf__tools' }, button('continue-flight', t('paused.continue'), () => unpause(), 'wp-rcf__primary'), button('end-flight', t('paused.end'), () => finish())),
        help()
      );
    if (state.phase === 'ready') return panel(t('ready.title'), button('throw', t('ready.throw'), () => throwIt(), 'wp-rcf__primary'), help());
    const n = count();
    if (n > 0) {
      overlay.classList.add('is-clear');
      overlay.append(h('div', { class: 'wp-rcf__count', 'aria-hidden': 'true', 'data-testid': 'countdown' }, String(n)), help());
      return;
    }
    overlay.hidden = true;
  };
  const renderAll = () => {
    menu.hidden = !inMenu;
    stage.hidden = tools.hidden = inMenu;
    stage.toggleAttribute('data-autofocus', !inMenu);
    if (inMenu) return;
    renderHud();
    renderTools();
    renderOverlay();
    draw();
  };
  function setTouch(on: boolean): void {
    if (touch === on) return;
    touch = on;
    renderOverlay();
  }

  /* ---------- Loop ---------- */
  const moving = () => state.phase === 'held' || state.phase === 'flying' || state.phase === 'tumble';
  const canPause = () => moving() && !inMenu;
  const shouldRun = () => !inMenu && !paused && (moving() || (after !== null && circled < CIRCLE_SECONDS)) && !webglFailed && !(typeof document !== 'undefined' && document.hidden);
  const advance = () => {
    if (after) {
      prev = after.body;
      after = circle(after);
      circled += DT;
      return;
    }
    const before = state;
    prev = before.body;
    sticks = readSticks();
    state = step(state, sticks);
    // Set back after a crash: a jump, not a flight there.
    if (length(sub(state.body.p, before.body.p)) > 2) {
      prev = state.body;
      renderer?.cut();
      lever = state.throttle;
    }
    if (state.phase === 'flying' && before.phase === 'held') announce(live, t('announce.flying'));
    if (state.phase === 'tumble' && before.phase !== 'tumble' && state.lastCrash) announce(live, t(`crash.${state.lastCrash}`));
    if (state.landings > before.landings) announce(live, t('announce.landed'));
    if (state.gates.length > before.gates.length) {
      if (hasFinished(state)) return arrive();
      announce(live, t('announce.gate', { gate: state.gates.length, count: placeOf(state.place).course.length }));
      sinceSave = SAVE_EVERY;
    }
    if (state.returning && !before.returning) announce(live, t('hud.returning'));
    if (++sinceSave >= SAVE_EVERY || state.mishaps > before.mishaps || state.landings > before.landings) {
      sinceSave = 0;
      context.requestSave();
    }
  };
  const judge = (dt: number) => {
    if (autoDecided || dt <= 0) return;
    autoSamples.push(dt);
    const time = autoSamples.reduce((a, b) => a + b, 0);
    if (time < AUTO_SPAN) return;
    const slow = time / autoSamples.length > 1 / 45;
    autoSamples = [];
    autoLevel++;
    const next = [QUALITY_LOW, QUALITY_LEAST][autoLevel];
    if (slow && next) renderer?.setQuality(next);
    else autoDecided = true;
  };
  const tick = (now: number) => {
    frame = 0;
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
    judge(dt);
    renderHud();
    renderTools();
    renderOverlay();
    draw();
    if (shouldRun()) frame = schedule(tick);
  };
  const run = () => {
    if (frame || !shouldRun()) return;
    last = 0;
    frame = schedule(tick);
  };
  const stop = () => {
    if (frame) cancel(frame);
    frame = 0;
  };

  /* ---------- Actions ---------- */
  /** From the menu to the field. By touch the picture fills the screen and waits for a tap: the phone is turned first. */
  const takeOff = () => {
    fillScreen();
    show(state, { menu: false });
    if (!coarse()) throwIt();
    stage.focus();
  };
  const throwIt = () => {
    if (state.phase !== 'ready' || inMenu) return;
    state = launch(state, COUNTDOWN);
    context.requestSave();
    renderAll();
    stage.focus();
    run();
  };
  function pauseFlight(): void {
    if (paused || !canPause()) return;
    paused = true;
    resumeIn = 0;
    stop();
    clearHeld();
    context.requestSave();
    announce(live, t('announce.paused'));
    renderAll();
    root.querySelector<HTMLElement>('[data-testid="continue-flight"]')?.focus();
  }
  const unpause = () => {
    if (!paused) return;
    fillScreen();
    paused = restored = false;
    // Hands and eyes need a moment before an aircraft in the air moves on.
    if (state.phase === 'flying') resumeIn = RESUME_SECONDS;
    renderAll();
    stage.focus();
    run();
  };
  const report = () => {
    context.requestSave();
    context.finished({
      outcome: 'completed',
      stats: { seconds: Math.floor(state.tick / HZ), landings: state.landings, mishaps: state.mishaps, ...(hasFinished(state) ? { timeMs: Math.round((timeOf(state) * 1000) / HZ) } : {}) }
    });
  };
  /** Through the last gate. */
  const arrive = () => {
    clearHeld();
    bestBefore = bestOf(best, state);
    best = withTime(best, state);
    context.preferences?.set('best', best);
    after = state;
    circled = 0;
    announce(live, `${t('finished.course')}. ${t('finished.clock', { time: formatClock(timeOf(state)) })}`);
    report();
  };
  const finish = () => {
    if (state.phase === 'finished') return;
    stop();
    paused = false;
    state = endFlight(state);
    report();
    renderAll();
    root.querySelector<HTMLElement>('[data-testid="again"]')?.focus();
  };
  function setCamera(next: CameraMode): void {
    camera = next;
    context.preferences?.set('camera', camera);
    renderer?.setCamera(camera);
    if (inMenu) return;
    announce(live, t('button.view', { name: t(`camera.${camera}`) }));
    renderAll();
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (inMenu || e.ctrlKey || e.metaKey || e.altKey) return;
    const letter = keyOf(e);
    const k = KEYS[letter];
    if (k) {
      // Paused or finished, the arrows belong to the page again (scrolling).
      if (paused || !moving()) return;
      setTouch(false);
      held.add(k);
      e.preventDefault();
    } else if (letter === 'p' || e.key === 'Escape') {
      if (paused) unpause();
      else pauseFlight();
      e.preventDefault();
    } else if (letter === 'c') {
      cameraBtn.click();
      e.preventDefault();
    } else if (letter === 'f') {
      fullIcon.click();
      e.preventDefault();
    } else if ((e.key === 'Enter' || e.key === ' ') && e.target === stage) {
      if (paused) unpause();
      else throwIt();
      e.preventDefault();
    }
  };
  const onKeyUp = (e: KeyboardEvent) => {
    const k = KEYS[keyOf(e)];
    if (k) held.delete(k);
  };
  const onBlur = () => clearHeld();
  const onVisibility = () => {
    if (document.hidden) pauseFlight();
    else run();
  };
  root.addEventListener('keydown', onKeyDown);
  root.addEventListener('keyup', onKeyUp);
  /** The transmitter is gone: nobody flies. */
  const onPadGone = () => pauseFlight();
  window.addEventListener('blur', onBlur);
  window.addEventListener('gamepaddisconnected', onPadGone);
  document.addEventListener('visibilitychange', onVisibility);

  function show(next: FlightState, o: { menu: boolean; restored?: boolean }): void {
    stop();
    state = next;
    prev = state.body;
    after = null;
    circled = 0;
    bestBefore = hasFinished(state) ? bestOf(best, state) : null;
    lever = state.throttle;
    sticks = { roll: 0, pitch: 0, yaw: 0, throttle: lever };
    inMenu = o.menu;
    paused = restored = o.restored === true;
    resumeIn = acc = sinceSave = 0;
    overlayKey = '';
    clearHeld();
    if (inMenu) menuView.show();
    else {
      ensureRenderer();
      renderer?.cut();
    }
    renderAll();
    if (!inMenu) fit();
    run();
  }

  return {
    newGame(o: NewGameOptions) {
      show(newFlight({ seed: o.seed, ...setup }), { menu: true });
    },
    restore(saved: FlightState) {
      const next = isValidState(saved) ? clone(saved) : newFlight({ seed: 1 });
      if (next.phase === 'ready') setup = setupOf(next);
      show(next, { menu: next.phase === 'ready', restored: next.phase !== 'ready' && next.phase !== 'finished' });
    },
    serialize: () => clone(state),
    pause: pauseFlight,
    resume() {
      // The player continues a paused flight; nothing moves by itself.
      renderAll();
    },
    reset() {
      show(newFlight({ seed: state.seed, ...setupOf(state) }), { menu: true });
      context.requestSave();
    },
    dispose() {
      stop();
      full.dispose();
      observer?.disconnect();
      root.removeEventListener('keydown', onKeyDown);
      root.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('gamepaddisconnected', onPadGone);
      document.removeEventListener('visibilitychange', onVisibility);
      renderer?.dispose();
      renderer = null;
      clear(root);
    }
  };
}
