/**
 * DOM view: start menu, 3D stage with HUD and overlays, two-thumb touch sticks, keyboard, and the fixed-step loop. The
 * simulation advances only in `step` (rules.ts) at 60 Hz; frames interpolate. Saves on pause, after a mishap or landing and
 * every 2 s of flight; a restored flight starts paused. Without WebGL the game shows a message.
 */
import { isOneOf, type GameContext, type GameInstance, type NewGameOptions } from '@wp/game-core';
import { announce, clear, h, shortcutKey } from '@wp/ui';
import { createFullScreen } from '@wp/scene3d/fullscreen';
import { length, sub } from './math';
import { airOf, ASSISTS, assisted, DT, HZ, stalled, type Assist, type Sticks } from './physics';
import { windAt } from './place';
import { planeOf } from './planes';
import { CAMERAS, createFlightRenderer, QUALITY_HIGH, QUALITY_LEAST, QUALITY_LOW, type CameraMode, type FlightRenderer } from './render3d';
import { COUNTDOWN, endFlight, heightOf, isValidState, launch, newFlight, placeOf, START_THROTTLE, step, type FlightState } from './rules';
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

const coarse = (): boolean => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const clone = (s: FlightState): FlightState => JSON.parse(JSON.stringify(s)) as FlightState;
export function formatTime(ticks: number): string {
  const s = Math.floor(ticks / HZ);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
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
  let assist: Assist = pref('assist', ASSISTS, 'steady');
  let inverted = context.preferences?.get('invert') === true;
  let camera: CameraMode = pref('camera', CAMERAS, 'chase');
  let quality: QualityPref = pref('quality', QUALITIES, 'auto');
  let touch = coarse();

  /* ---------- Sticks ---------- */
  const held = new Set<Held>();
  const drags = new Map<number, Drag>();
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
    const fly = right ? flyStick(right, inverted) : keys;
    if (left) lever = leverOf(left);
    return { roll: fly.roll, pitch: fly.pitch, yaw: left ? rudderOf(left) : keys.yaw, throttle: lever };
  };

  /* ---------- DOM ---------- */
  const live = h('div', { class: 'wp-rcf__live', 'aria-live': 'polite', 'data-testid': 'live' });
  const chip = (id: string) => h('span', { 'data-testid': `hud-${id}` });
  const [speedEl, heightEl, throttleEl, noticeEl] = [chip('speed'), chip('height'), chip('throttle'), chip('notice')];
  noticeEl.classList.add('wp-rcf__notice');
  const hud = h('div', { class: 'wp-rcf__hud' }, speedEl, heightEl, throttleEl, noticeEl);
  const canvasBox = h('div', { class: 'wp-rcf__canvas' });
  const overlay = h('div', { class: 'wp-rcf__overlay', 'data-testid': 'overlay' });
  const knob = () => h('div', { class: 'wp-rcf__knob' });
  const [leftKnob, rightKnob] = [knob(), knob()];
  const leftStick = h('div', { class: 'wp-rcf__stick wp-rcf__stick--left' }, leftKnob);
  const rightStick = h('div', { class: 'wp-rcf__stick wp-rcf__stick--right' }, rightKnob);
  const leverFill = h('div', { class: 'wp-rcf__lever-fill' });
  const leverEl = h('div', { class: 'wp-rcf__lever' }, leverFill);
  const pad = h('div', { class: 'wp-rcf__pad', 'aria-hidden': 'true', 'data-testid': 'pad' }, leverEl, leftStick, rightStick);
  const stage = h('div', { class: 'wp-rcf__stage', tabindex: '0', role: 'application', 'aria-label': t('stage.label'), 'data-testid': 'stage' }, canvasBox, pad, hud, overlay);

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
  const qualityBtn = button('quality', '', () => {
    quality = QUALITIES[(QUALITIES.indexOf(quality) + 1) % QUALITIES.length] as QualityPref;
    context.preferences?.set('quality', quality);
    ensureRenderer();
    renderAll();
  });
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
  const fillScreen = () => {
    const wish = context.preferences?.get('fullscreen');
    if (coarse() ? wish !== 'off' : wish === 'on') full.enter();
  };

  /* ---------- Menu ---------- */
  const menu = h('form', { class: 'wp-rcf__menu', 'data-testid': 'menu' });
  const drawMenu = () => {
    clear(menu);
    const choices = h('fieldset', { class: 'wp-rcf__choices', 'data-testid': 'choose-assist' }, h('legend', {}, t('menu.assist')));
    for (const a of ASSISTS) {
      const input = h('input', { type: 'radio', name: 'rcf-assist', value: a });
      input.checked = a === assist;
      input.addEventListener('change', () => {
        assist = a;
        context.preferences?.set('assist', assist);
        state = newFlight({ seed: state.seed, assist });
        context.requestSave();
      });
      choices.append(h('label', { class: 'wp-rcf__choice' }, input, h('span', {}, h('strong', {}, t(`assist.${a}`)), h('small', {}, t(`assist.${a}.about`)))));
    }
    const invert = h('input', { type: 'checkbox', 'data-testid': 'invert' });
    invert.checked = inverted;
    invert.addEventListener('change', () => {
      inverted = invert.checked;
      context.preferences?.set('invert', inverted);
    });
    const start = h('button', { type: 'submit', class: 'wp-rcf__primary', 'data-testid': 'start', 'data-autofocus': '' }, t('menu.start'));
    menu.append(
      h('h2', {}, t('menu.title')),
      h('div', { class: 'wp-rcf__place' }, h('strong', {}, `${t('menu.place')}: ${t('place.bridges')}`), h('p', {}, t('place.bridges.about'))),
      choices,
      h('label', { class: 'wp-rcf__check' }, invert, h('span', {}, t('menu.invert'))),
      start,
      h('p', { class: 'wp-rcf__honest' }, t('menu.honest'))
    );
  };
  menu.addEventListener('submit', (e) => {
    e.preventDefault();
    takeOff();
  });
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
    const place = placeOf(state.place);
    const wind = windAt(place, [place.pilot[0], place.pilot[1], place.ground(...place.pilot) + 5], state.tick * DT, state.seed);
    const c = state.phase === 'flying' ? assisted(planeOf(state.plane), state.body, sticks, state.assist, wind) : { ...sticks, throttle: state.phase === 'tumble' ? 0 : sticks.throttle };
    renderer?.render(prev, state.body, paused ? 1 : Math.min(1, acc / DT), { ...c, seconds: state.tick * DT, wind });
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
  const renderOverlay = () => {
    if (inMenu) return;
    const key = [state.phase, paused, restored, count(), upright(), full.active, touch, webglFailed].join('|');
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
    if (state.phase === 'finished')
      return panel(
        t('finished.title'),
        h('p', { 'data-testid': 'result' }, t('finished.time', { time: formatTime(state.tick) }), h('br', {}), t('finished.landings', { count: state.landings }), h('br', {}), t('finished.mishaps', { count: state.mishaps })),
        h('div', { class: 'wp-rcf__tools' }, button('again', t('finished.again'), () => {
          show(newFlight({ seed: (state.seed + 1) >>> 0, assist }), { menu: false });
          takeOff();
        }, 'wp-rcf__primary'), button('to-menu', t('finished.menu'), () => {
          full.leave();
          show(newFlight({ seed: state.seed, assist }), { menu: true });
          context.requestSave();
          menu.querySelector<HTMLElement>('[data-testid="start"]')?.focus();
        }))
      );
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
  const shouldRun = () => !inMenu && !paused && moving() && !webglFailed && !(typeof document !== 'undefined' && document.hidden);
  const advance = () => {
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
  const finish = () => {
    if (state.phase === 'finished') return;
    stop();
    paused = false;
    state = endFlight(state);
    context.requestSave();
    context.finished({ outcome: 'completed', stats: { seconds: Math.floor(state.tick / HZ), landings: state.landings, mishaps: state.mishaps } });
    renderAll();
    root.querySelector<HTMLElement>('[data-testid="again"]')?.focus();
  };
  function setCamera(next: CameraMode): void {
    camera = next;
    context.preferences?.set('camera', camera);
    renderer?.setCamera(camera);
    announce(live, t('button.view', { name: t(`camera.${camera}`) }));
    renderAll();
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (inMenu || e.ctrlKey || e.metaKey || e.altKey) return;
    const letter = keyOf(e);
    const k = KEYS[letter];
    if (k) {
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
  };
  root.addEventListener('keydown', onKeyDown);
  root.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  document.addEventListener('visibilitychange', onVisibility);

  function show(next: FlightState, o: { menu: boolean; restored?: boolean }): void {
    stop();
    state = next;
    prev = state.body;
    lever = state.throttle;
    sticks = { roll: 0, pitch: 0, yaw: 0, throttle: lever };
    inMenu = o.menu;
    paused = restored = o.restored === true;
    resumeIn = acc = sinceSave = 0;
    overlayKey = '';
    clearHeld();
    if (inMenu) drawMenu();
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
      show(newFlight({ seed: o.seed, assist }), { menu: true });
    },
    restore(saved: FlightState) {
      const next = isValidState(saved) ? clone(saved) : newFlight({ seed: 1 });
      if (next.phase === 'ready') assist = next.assist;
      show(next, { menu: next.phase === 'ready', restored: next.phase !== 'ready' && next.phase !== 'finished' });
    },
    serialize: () => clone(state),
    pause: pauseFlight,
    resume() {
      // The player continues a paused flight; nothing moves by itself.
      renderAll();
    },
    reset() {
      show(newFlight({ seed: state.seed, assist: state.assist }), { menu: true });
      context.requestSave();
    },
    dispose() {
      stop();
      full.dispose();
      observer?.disconnect();
      root.removeEventListener('keydown', onKeyDown);
      root.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibility);
      renderer?.dispose();
      renderer = null;
      clear(root);
    }
  };
}
