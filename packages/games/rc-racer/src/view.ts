/**
 * DOM view: a 3D stage, a HUD, overlays (ready, countdown, paused, finish), touch controls and the fixed-step loop.
 * The simulation advances only in `step` (rules.ts) at 60 Hz; frames interpolate. Saves on pause, on every gate and
 * lap, and every 2 s of driving; a restored race starts paused. Without WebGL the game shows a message (no crash).
 */
import { isOneOf, type GameContext, type GameInstance, type NewGameOptions } from '@wp/game-core';
import { announce, clear, h } from '@wp/ui';
import { CAR_IDS, carSpec, type CarId } from './cars';
import { DT, HZ, NO_INPUT, type DriveInput } from './physics';
import { CAMERAS, CAR_COLOURS, createRaceRenderer, QUALITY_HIGH, QUALITY_LOW, type CameraMode, type RaceRenderer } from './render3d';
import { environmentOf, isValidState, lapTimes, LAP_CHOICES, newRace, startCountdown, step, trackById, type RaceState } from './rules';
import { surfaceAt } from './track';
import './styles.css';

export const QUALITIES = ['auto', 'high', 'low'] as const;
export type QualityPref = (typeof QUALITIES)[number];

/** Seam for tests: a renderer factory (default three.js) and a frame scheduler (default requestAnimationFrame). */
export interface RcDeps {
  readonly createRenderer?: typeof createRaceRenderer;
  readonly schedule?: (fn: (now: number) => void) => number;
  readonly cancel?: (id: number) => void;
}

/** Ticks between throttled saves while driving (2 s). */
export const SAVE_EVERY = 2 * HZ;

/** m:ss.cc from simulation ticks. */
export function formatTicks(ticks: number): string {
  const cs = Math.round((Math.max(0, ticks) * 100) / HZ);
  const m = Math.floor(cs / 6000);
  const s = Math.floor((cs % 6000) / 100);
  const c = cs % 100;
  return `${m}:${String(s).padStart(2, '0')}.${String(c).padStart(2, '0')}`;
}

/**
 * The preset "automatic" starts with: light on touch devices (phones and tablets: a conservative default, because real
 * phone GPUs were not measured yet), high elsewhere; in both cases slow frames during the first seconds drop to light.
 */
export function autoStartsLight(coarsePointer: boolean): boolean {
  return coarsePointer;
}

const coarse = (): boolean => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

const clone = (s: RaceState): RaceState => JSON.parse(JSON.stringify(s)) as RaceState;

const KEYS: Readonly<Record<string, keyof Held>> = {
  ArrowLeft: 'left',
  a: 'left',
  A: 'left',
  ArrowRight: 'right',
  d: 'right',
  D: 'right',
  ArrowUp: 'throttle',
  w: 'throttle',
  W: 'throttle',
  ArrowDown: 'brake',
  s: 'brake',
  S: 'brake'
};

interface Held {
  left: boolean;
  right: boolean;
  throttle: boolean;
  brake: boolean;
}

export function createRcRacer(context: GameContext, deps: RcDeps = {}): GameInstance<RaceState> {
  const { root, t } = context;
  const makeRenderer = deps.createRenderer ?? createRaceRenderer;
  const schedule = deps.schedule ?? ((fn) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(fn) : (setTimeout(() => fn(performance.now()), 16) as unknown as number)));
  const cancel = deps.cancel ?? ((id) => (typeof cancelAnimationFrame === 'function' ? cancelAnimationFrame(id) : clearTimeout(id)));

  let state: RaceState = newRace({ seed: 1 });
  let prev = state.player;
  let acc = 0;
  let last = 0;
  let frame = 0;
  /** View-level pause (never part of the state). */
  let paused = false;
  let restored = false;
  let reported = false;
  let sinceSave = 0;
  const held: Held = { left: false, right: false, throttle: false, brake: false };

  const prefString = <T extends string>(key: string, values: readonly T[], fallback: T): T => {
    const v = context.preferences?.get(key);
    return isOneOf(v, values) ? v : fallback;
  };
  let camera: CameraMode = prefString('camera', CAMERAS, context.reducedMotion ? 'high' : 'chase');
  let quality: QualityPref = prefString('quality', QUALITIES, 'auto');
  /** Auto quality: frame times of the first seconds of driving decide (once per renderer). */
  let autoSamples: number[] = [];
  let autoDecided = false;

  /* ---------- DOM ---------- */
  const live = h('div', { class: 'wp-rcr__live', 'aria-live': 'polite', 'data-testid': 'live' });
  const lapEl = h('span', { 'data-testid': 'hud-lap' });
  const timeEl = h('span', { 'data-testid': 'hud-time' });
  const bestEl = h('span', { 'data-testid': 'hud-best' });
  const surfaceEl = h('span', { class: 'wp-rcr__surface', 'data-testid': 'hud-surface' });
  const hud = h('div', { class: 'wp-rcr__hud' }, lapEl, timeEl, bestEl, surfaceEl);
  const overlay = h('div', { class: 'wp-rcr__overlay', 'data-testid': 'overlay' });
  const canvasBox = h('div', { class: 'wp-rcr__canvas' });
  const stage = h('div', { class: 'wp-rcr__stage', tabindex: '0', role: 'application', 'aria-label': t('stage.label'), 'data-autofocus': '', 'data-testid': 'stage' }, canvasBox, hud, overlay);

  const pauseBtn = h('button', { type: 'button', class: 'wp-rcr__tool', 'data-testid': 'pause' }, t('button.pause'));
  const cameraBtn = h('button', { type: 'button', class: 'wp-rcr__tool', 'data-testid': 'camera' });
  const qualityBtn = h('button', { type: 'button', class: 'wp-rcr__tool', 'data-testid': 'quality' });
  const tools = h('div', { class: 'wp-rcr__tools' }, pauseBtn, cameraBtn, qualityBtn);

  const pad = (key: keyof Held, label: string, glyph: string, testid: string) => {
    const b = h('button', { type: 'button', class: `wp-rcr__pad wp-rcr__pad--${key}`, 'aria-label': label, 'data-testid': testid }, h('span', { 'aria-hidden': 'true' }, glyph));
    const on = (e: PointerEvent) => {
      e.preventDefault();
      held[key] = true;
      b.setPointerCapture?.(e.pointerId);
      b.classList.add('is-down');
    };
    const off = () => {
      held[key] = false;
      b.classList.remove('is-down');
    };
    b.addEventListener('pointerdown', on);
    b.addEventListener('pointerup', off);
    b.addEventListener('pointercancel', off);
    b.addEventListener('lostpointercapture', off);
    // Keyboard users have the arrow keys; the buttons are for pointers and touch.
    b.tabIndex = -1;
    return b;
  };
  // Steering stays left/right in every writing direction; the clusters' sides follow the inline direction.
  const steerPads = h('div', { class: 'wp-rcr__cluster wp-rcr__cluster--steer' }, pad('left', t('control.left'), '◀', 'pad-left'), pad('right', t('control.right'), '▶', 'pad-right'));
  const pedalPads = h('div', { class: 'wp-rcr__cluster wp-rcr__cluster--pedals' }, pad('brake', t('control.brake'), '▼', 'pad-brake'), pad('throttle', t('control.throttle'), '▲', 'pad-throttle'));
  const controls = h('div', { class: 'wp-rcr__controls' }, steerPads, pedalPads);
  stage.append(controls);

  const container = h('div', { class: 'wp-rcr', 'data-testid': 'rc-racer' }, stage, tools, live);
  root.append(container);

  /* ---------- Renderer ---------- */
  let renderer: RaceRenderer | null = null;
  let rendererKey = '';
  let webglFailed = false;
  const ensureRenderer = () => {
    const key = `${state.track}|${state.player.car}`;
    if (renderer && key === rendererKey) return;
    renderer?.dispose();
    renderer = null;
    clear(canvasBox);
    rendererKey = key;
    try {
      renderer = makeRenderer(environmentOf(state.track), trackById(state.track), carSpec(state.player.car), {
        reducedMotion: context.reducedMotion,
        quality: quality === 'low' || (quality === 'auto' && autoStartsLight(coarse())) ? QUALITY_LOW : QUALITY_HIGH,
        camera,
        carColour: CAR_COLOURS[state.player.car] ?? 0xffffff
      });
      canvasBox.append(renderer.canvas);
      webglFailed = false;
      autoSamples = [];
      autoDecided = quality !== 'auto';
      fit();
    } catch {
      webglFailed = true;
      canvasBox.append(h('p', { class: 'wp-rcr__nowebgl', 'data-testid': 'no-webgl' }, t('noWebgl')));
    }
  };
  const fit = () => {
    if (!renderer) return;
    const w = canvasBox.clientWidth || 640;
    const hgt = canvasBox.clientHeight || 360;
    renderer.resize(w, hgt);
    draw();
  };
  const resizeObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(() => fit()) : null;
  resizeObserver?.observe(canvasBox);

  const draw = () => {
    const p = state.player;
    renderer?.render(prev, p, paused || state.phase !== 'running' ? 1 : Math.min(1, acc / DT), Math.hypot(p.vx, p.vy));
  };

  /* ---------- HUD and overlays ---------- */
  const bestLap = (): number | null => {
    const times = lapTimes(state);
    return times.length ? Math.min(...times) : null;
  };
  const renderHud = () => {
    const lap = Math.min(Math.max(state.player.lap, 1), state.laps);
    lapEl.textContent = t('hud.lap', { lap, laps: state.laps });
    timeEl.textContent = t('hud.time', { time: formatTicks(state.tick) });
    const best = bestLap();
    bestEl.textContent = best === null ? t('hud.bestNone') : t('hud.best', { time: formatTicks(best) });
    const track = trackById(state.track);
    const onCarpet = surfaceAt(track, state.player.x, state.player.y) === 'carpet';
    surfaceEl.textContent = onCarpet ? t('hud.carpet') : '';
    surfaceEl.hidden = !onCarpet;
  };
  const renderTools = () => {
    cameraBtn.textContent = t('button.camera', { name: t(`camera.${camera}`) });
    qualityBtn.textContent = t('button.quality', { name: t(`quality.${quality}`) });
    pauseBtn.disabled = !(state.phase === 'running' || state.phase === 'countdown') || paused;
  };

  let overlayKey = '';
  const renderOverlay = () => {
    const countdownNumber = state.phase === 'countdown' ? Math.ceil(state.countdown / HZ) : 0;
    const key = `${state.phase}|${paused}|${restored}|${countdownNumber}|${state.lapEnds.length}|${webglFailed}`;
    if (key === overlayKey) return;
    overlayKey = key;
    clear(overlay);
    overlay.hidden = false;
    overlay.className = 'wp-rcr__overlay';
    if (paused && (state.phase === 'running' || state.phase === 'countdown')) {
      const go = h('button', { type: 'button', class: 'wp-rcr__primary', 'data-testid': 'continue-race' }, t('paused.continue'));
      go.addEventListener('click', () => unpause());
      overlay.append(h('div', { class: 'wp-rcr__panel' }, h('h2', {}, t('paused.title')), restored ? h('p', {}, t('paused.restored')) : null, go, h('p', { class: 'wp-rcr__keys' }, t('ready.keys'))));
      return;
    }
    if (state.phase === 'ready') {
      const go = h('button', { type: 'button', class: 'wp-rcr__primary', 'data-testid': 'start' }, t('ready.start'));
      go.addEventListener('click', () => begin());
      overlay.append(h('div', { class: 'wp-rcr__panel' }, h('h2', {}, t('ready.title')), go, h('p', { class: 'wp-rcr__keys' }, t('ready.keys'))));
      return;
    }
    if (state.phase === 'countdown') {
      overlay.classList.add('wp-rcr__overlay--count');
      overlay.append(h('div', { class: 'wp-rcr__count', 'aria-hidden': 'true', 'data-testid': 'countdown' }, String(countdownNumber)));
      return;
    }
    if (state.phase === 'finished') {
      const times = lapTimes(state);
      const best = bestLap();
      const list = h('ol', { class: 'wp-rcr__laps', 'data-testid': 'lap-list' });
      times.forEach((lt, i) =>
        list.append(h('li', {}, t('finished.lap', { lap: i + 1, time: formatTicks(lt) }), lt === best ? h('span', { class: 'wp-rcr__best' }, ` ★ ${t('finished.best')}`) : null))
      );
      overlay.append(h('div', { class: 'wp-rcr__panel', 'data-testid': 'results' }, h('h2', {}, t('finished.title')), h('p', { class: 'wp-rcr__total' }, t('finished.total', { time: formatTicks(state.tick) })), list));
      return;
    }
    overlay.hidden = true;
  };
  const renderAll = () => {
    renderHud();
    renderTools();
    renderOverlay();
    draw();
  };

  /* ---------- Loop ---------- */
  const shouldRun = () => !paused && (state.phase === 'countdown' || state.phase === 'running') && !webglFailed && !(typeof document !== 'undefined' && document.hidden);
  const input = (): DriveInput => {
    if (state.phase !== 'running') return NO_INPUT;
    return { steer: (held.right ? 1 : 0) - (held.left ? 1 : 0), throttle: held.throttle ? 1 : 0, brake: held.brake ? 1 : 0 };
  };

  const advance = () => {
    const before = state;
    prev = state.player;
    state = step(state, input());
    if (before.phase === 'countdown' && state.phase === 'running') {
      announce(live, t('announce.go'));
      overlayKey = '';
    }
    if (state.phase !== 'running' && state.phase !== 'finished') return;
    sinceSave++;
    const gate = state.player.nextGate !== before.player.nextGate;
    if (state.player.lap !== before.player.lap && state.phase === 'running') {
      announce(live, state.player.lap === state.laps ? `${t('announce.lap', { lap: state.player.lap, laps: state.laps })} · ${t('announce.finalLap')}` : t('announce.lap', { lap: state.player.lap, laps: state.laps }));
    }
    if (state.phase === 'finished' && before.phase !== 'finished') {
      finish();
      return;
    }
    if (gate || sinceSave >= SAVE_EVERY) {
      sinceSave = 0;
      context.requestSave();
    }
  };

  const finish = () => {
    sinceSave = 0;
    context.requestSave();
    announce(live, t('announce.finish', { time: formatTicks(state.tick) }));
    if (!reported) {
      reported = true;
      const best = bestLap();
      context.finished({ outcome: 'completed', stats: { timeMs: Math.round((state.tick * 1000) / HZ), ...(best !== null ? { bestLapMs: Math.round((best * 1000) / HZ) } : {}) } });
    }
  };

  const tick = (now: number) => {
    frame = 0;
    if (!shouldRun()) return;
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    acc += dt;
    while (acc >= DT && shouldRun()) {
      advance();
      acc -= DT;
    }
    if (!autoDecided && state.phase === 'running' && dt > 0) {
      autoSamples.push(dt);
      if (autoSamples.length >= 120) {
        autoDecided = true;
        const avg = autoSamples.reduce((a, b) => a + b, 0) / autoSamples.length;
        // Below ~45 fps on average: drop to the light setting for this race.
        if (avg > 1 / 45) renderer?.setQuality(QUALITY_LOW);
      }
    }
    renderHud();
    renderOverlay();
    renderTools();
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
  const begin = () => {
    if (state.phase !== 'ready') return;
    state = startCountdown(state);
    context.requestSave();
    renderAll();
    stage.focus();
    run();
  };
  const pauseRace = () => {
    if (paused || !(state.phase === 'running' || state.phase === 'countdown')) return;
    paused = true;
    stop();
    clearHeld();
    context.requestSave();
    announce(live, t('announce.paused'));
    renderAll();
    root.querySelector<HTMLElement>('[data-testid="continue-race"]')?.focus();
  };
  const unpause = () => {
    if (!paused) return;
    paused = false;
    restored = false;
    renderAll();
    stage.focus();
    run();
  };
  const clearHeld = () => {
    held.left = held.right = held.throttle = held.brake = false;
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement) return;
    const k = KEYS[e.key];
    if (k) {
      held[k] = true;
      e.preventDefault();
      return;
    }
    if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
      if (paused) unpause();
      else pauseRace();
      e.preventDefault();
    } else if (e.key === 'c' || e.key === 'C') {
      cycleCamera();
      e.preventDefault();
    } else if ((e.key === 'Enter' || e.key === ' ') && e.target === stage) {
      if (state.phase === 'ready') begin();
      else if (paused) unpause();
      e.preventDefault();
    }
  };
  const onKeyUp = (e: KeyboardEvent) => {
    const k = KEYS[e.key];
    if (k) held[k] = false;
  };
  const onBlur = () => clearHeld();
  const onVisibility = () => {
    if (typeof document !== 'undefined' && document.hidden) pauseRace();
  };
  root.addEventListener('keydown', onKeyDown);
  root.addEventListener('keyup', onKeyUp);
  if (typeof window !== 'undefined') window.addEventListener('blur', onBlur);
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisibility);

  const cycleCamera = () => {
    camera = CAMERAS[(CAMERAS.indexOf(camera) + 1) % CAMERAS.length] as CameraMode;
    context.preferences?.set('camera', camera);
    renderer?.setCamera(camera);
    renderTools();
    draw();
  };
  cameraBtn.addEventListener('click', cycleCamera);
  qualityBtn.addEventListener('click', () => {
    quality = QUALITIES[(QUALITIES.indexOf(quality) + 1) % QUALITIES.length] as QualityPref;
    context.preferences?.set('quality', quality);
    renderer?.setQuality(quality === 'low' || (quality === 'auto' && autoStartsLight(coarse())) ? QUALITY_LOW : QUALITY_HIGH);
    autoSamples = [];
    autoDecided = quality !== 'auto';
    renderTools();
    draw();
  });
  pauseBtn.addEventListener('click', () => pauseRace());

  const show = (next: RaceState, opts: { paused: boolean; restored: boolean }) => {
    stop();
    state = next;
    prev = state.player;
    acc = 0;
    sinceSave = 0;
    paused = opts.paused;
    restored = opts.restored;
    reported = state.phase === 'finished';
    overlayKey = '';
    clearHeld();
    ensureRenderer();
    renderAll();
    run();
  };

  const optionsOf = (o: NewGameOptions) => {
    const car = o.settings?.car;
    const laps = o.settings?.laps;
    return {
      seed: o.seed,
      car: isOneOf(car, CAR_IDS) ? (car as CarId) : undefined,
      laps: typeof laps === 'number' && (LAP_CHOICES as readonly number[]).includes(laps) ? laps : undefined,
      autoThrottle: o.settings?.autoThrottle === true
    };
  };

  return {
    newGame(o: NewGameOptions) {
      const { seed, car, laps, autoThrottle } = optionsOf(o);
      let next = newRace({ seed, autoThrottle, ...(car ? { car } : {}), ...(laps ? { laps } : {}) });
      // The player just pressed Start on the host's start screen: go straight to the countdown.
      if (o.begin === true) next = startCountdown(next);
      show(next, { paused: false, restored: false });
    },
    restore(saved: RaceState) {
      const next = isValidState(saved) ? clone(saved) : newRace({ seed: 1 });
      const live = next.phase === 'running' || next.phase === 'countdown';
      show(next, { paused: live, restored: live });
    },
    serialize: () => clone(state),
    pause() {
      pauseRace();
    },
    resume() {
      // The player resumes a paused race explicitly (Continue); nothing restarts by itself.
      renderAll();
    },
    reset() {
      show(newRace({ seed: state.seed, car: state.player.car, laps: state.laps, autoThrottle: state.autoThrottle }), { paused: false, restored: false });
      context.requestSave();
    },
    dispose() {
      stop();
      resizeObserver?.disconnect();
      root.removeEventListener('keydown', onKeyDown);
      root.removeEventListener('keyup', onKeyUp);
      if (typeof window !== 'undefined') window.removeEventListener('blur', onBlur);
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisibility);
      renderer?.dispose();
      renderer = null;
      clear(root);
    }
  };
}
