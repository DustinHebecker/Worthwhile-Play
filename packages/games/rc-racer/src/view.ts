/**
 * DOM view: a 3D stage, a HUD, overlays (ready, countdown, paused, finish), touch controls and the fixed-step loop.
 * The simulation advances only in `step` (rules.ts) at 60 Hz; frames interpolate. Saves on pause, on every gate and
 * lap, and every 2 s of driving; a restored race starts paused. Without WebGL the game shows a message (no crash).
 */
import { loopPose } from './loops';
import { isOneOf, type GameContext, type GameInstance, type NewGameOptions } from '@wp/game-core';
import { announce, clear, h, shortcutKey } from '@wp/ui';
import { FAN_TICKS, padPositions, type BoosterKind, type CarBoost } from './boosters';
import { CAR_COLOURS, carSpec } from './cars';
import { audioConstructor, createRaceAudio, SAMPLE_MS, SOUND_LEVELS, type SoundLevel } from './audio';
import { createFullScreen } from '@wp/scene3d/fullscreen';
import { boosterIcon, draftIcon } from './icons';
import { createMenu, type DisplayChoice } from './menu';
import { createMiniMap, type MiniMap } from './minimap';
import { DT, HZ, NO_INPUT, type DriveInput } from './physics';
import { CAMERAS, createRaceRenderer, OPPONENT_COLOURS, QUALITY_HIGH, QUALITY_LEAST, QUALITY_LOW, type Pose, type RaceRenderer } from './render3d';
import { softAt } from './movers';
import { cruise, draftsOf, environmentOf, hasFinished, isValidState, lapTimes, newRace, playerOf, playerPlace, rocketComing, standings, startCountdown, step, trackById, type CarState, type RaceState } from './rules';
import { DEFAULT_SETUP, raceOf, readSetup, setupOf, type Setup } from './setup';
import { frameOf, soundsBetween } from './sound';
import { addRecord, NO_STATS, readStats, recordOf, type Stats } from './stats';
import { TIP_TICKS, whereIs } from './mishap';
import { groundHeight, groundVelocity, levelAt, surfaceAt, trackOn, windowOf } from './track';
import type { CameraMode } from './gfx/camera';
import { Fingers, steerCurve, steerTowards, touchZone, type Zone } from './touch';
import './styles.css';

export const QUALITIES = ['auto', 'high', 'low'] as const;
export type QualityPref = (typeof QUALITIES)[number];

/** Seam for tests: a renderer factory (default three.js) and a frame scheduler (default requestAnimationFrame). */
export interface RcDeps {
  readonly createRenderer?: typeof createRaceRenderer;
  readonly schedule?: (fn: (now: number) => void) => number;
  readonly cancel?: (id: number) => void;
  /** The audio context's constructor (default: the browser's). */
  readonly audio?: ReturnType<typeof audioConstructor>;
}

/** Ticks between throttled saves while driving (2 s). */
export const SAVE_EVERY = 2 * HZ;
/** Seconds of drawing after which automatic graphics judges the frame rate. */
export const AUTO_SPAN = 1.5;
/** Pause before a race continued by touch moves again. */
export const RESUME_SECONDS = 3;

/** After the finish the cars roll on for a while (seconds) so that a race does not break off; the results come a moment later. */
export const ROLL_SECONDS = 20;
export const BANNER_SECONDS = 1.6;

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

/** What acts on a car right now, told by the booster it came from (its own or somebody else's). */
export const effectsOf = (b: CarBoost): BoosterKind[] =>
  ([[b.turbo, 'turbo'], [b.spikes, 'spikes'], [b.bumper, 'bumper'], [b.slick, 'oil'], [b.stuck, 'tape']] as const).filter(([left]) => (left ?? 0) > 0).map(([, kind]) => kind);

const clone = (s: RaceState): RaceState => JSON.parse(JSON.stringify(s)) as RaceState;

const KEYS: Readonly<Record<string, keyof Held>> = {
  ArrowLeft: 'left',
  a: 'left',
  ArrowRight: 'right',
  d: 'right',
  ArrowUp: 'throttle',
  w: 'throttle',
  ArrowDown: 'brake',
  s: 'brake'
};

/**
 * The key's letter on any keyboard layout (`shortcutKey`), also while an input method (Japanese, Chinese, Korean) takes
 * the key and the browser reports "Process": driving is no text entry, so the physical key counts there.
 */
export function keyOf(e: Pick<KeyboardEvent, 'key' | 'code'>): string {
  const physical = e.key === 'Process' ? /^Key([A-Z])$/.exec(e.code) : null;
  return physical ? (physical[1] as string).toLowerCase() : shortcutKey(e);
}

interface Held {
  left: boolean;
  right: boolean;
  throttle: boolean;
  brake: boolean;
}

/** Ticks after which the road's own ground is no longer news. */
const FAMILIAR = 5 / DT;

export function createRcRacer(context: GameContext, deps: RcDeps = {}): GameInstance<RaceState> {
  const { root, t } = context;
  const makeRenderer = deps.createRenderer ?? createRaceRenderer;
  const schedule = deps.schedule ?? ((fn) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(fn) : (setTimeout(() => fn(performance.now()), 16) as unknown as number)));
  const cancel = deps.cancel ?? ((id) => (typeof cancelAnimationFrame === 'function' ? cancelAnimationFrame(id) : clearTimeout(id)));

  let state: RaceState = newRace({ seed: 1 });
  /** The track as a car sees it: with the way it is on. */
  const under = (s: RaceState, c: CarState) => trackOn(trackById(s.track), c.way);
  const poses = (s: RaceState): Pose[] => {
    return s.cars.map((c) => ({
      ...(c.loop ? { loop: loopPose(under(s, c), c.loop) } : {}),
      x: c.x,
      y: c.y,
      h: c.h,
      g: c.nextGate,
      ...(c.way ? { way: c.way } : {}),
      z: whereIs(under(s, c), c.x, c.y, windowOf(under(s, c), c.nextGate)).level + (c.boost.z || groundHeight(under(s, c), c.x, c.y)),
      ...(c.tip ? { tip: 1 - c.tip / TIP_TICKS } : {}),
      ...((c.out ?? 0) > 0 ? { out: true } : {})
    }));
  };
  let prev = poses(state);
  let acc = 0;
  let last = 0;
  let frame = 0;
  /** View-level pause (never part of the state). */
  let paused = false;
  let restored = false;
  /** The player has left the full screen during this race. */
  let small = false;
  /** Seconds until a race continued by touch moves again (view only, never part of the state). */
  let resumeIn = 0;
  /** After the finish: the cars rolling on behind the results (view only; the saved race stays as it was at the line). */
  let after: RaceState | null = null;
  let rolled = 0;
  const shown = (): RaceState => after ?? state;
  let reported = false;
  let sinceSave = 0;
  const held: Held = { left: false, right: false, throttle: false, brake: false };

  const prefString = <T extends string>(key: string, values: readonly T[], fallback: T): T => {
    const v = context.preferences?.get(key);
    return isOneOf(v, values) ? v : fallback;
  };
  /** The last choices and the player's own finished races, both on this device. */
  let setup: Setup = readSetup(context.preferences?.get('setup'));
  let stats: Stats = readStats(context.preferences?.get('stats'));
  /** What the last race beat, for the results (view only). */
  let bestBefore: number | null = null;
  /** The start menu is shown instead of the race. */
  let inMenu = false;
  let soundLevel: SoundLevel = prefString('sound', SOUND_LEVELS, 'normal');
  let musicLevel: SoundLevel = prefString('music', SOUND_LEVELS, 'off');
  const audio = createRaceAudio(deps.audio ?? audioConstructor(), soundLevel, musicLevel);
  /** The last tick's two states: what motors and tyres sound like is read from them. */
  let heardStep: readonly [RaceState, RaceState] | null = null;
  const listen = (before: RaceState, now: RaceState) => {
    heardStep = [before, now];
    audio.play(soundsBetween(before, now));
  };
  let camera: CameraMode = prefString('camera', CAMERAS, context.reducedMotion ? 'high' : 'chase');
  let quality: QualityPref = prefString('quality', QUALITIES, 'auto');
  /** Auto quality: frame times of the first seconds of driving decide (once per renderer). */
  let autoSamples: number[] = [];
  let autoDecided = false;
  /** Last level the automatic tried: −1 none, 0 light, 1 least. */
  let autoLevel = -1;

  /* ---------- DOM ---------- */
  const live = h('div', { class: 'wp-rcr__live', 'aria-live': 'polite', 'data-testid': 'live' });
  const lapEl = h('span', { 'data-testid': 'hud-lap' });
  const placeEl = h('span', { 'data-testid': 'hud-place' });
  const timeEl = h('span', { 'data-testid': 'hud-time' });
  const bestEl = h('span', { 'data-testid': 'hud-best' });
  const surfaceEl = h('span', { class: 'wp-rcr__surface', 'data-testid': 'hud-surface' });
  const boosterEl = h('span', { class: 'wp-rcr__booster', 'data-testid': 'hud-booster' });
  const effectsEl = h('span', { class: 'wp-rcr__booster', 'data-testid': 'hud-effects' });
  const draftEl = h('span', { class: 'wp-rcr__booster', 'data-testid': 'hud-draft', hidden: true }, draftIcon(), t('hud.draft'));
  const warnEl = h('strong', { class: 'wp-rcr__warn', 'data-testid': 'hud-warning', hidden: true }, boosterIcon('rocket'), t('hud.rocketBehind'));
  const mapBox = h('div', { class: 'wp-rcr__mapbox' });
  // What comes and goes stands beside the map, so nothing moves or covers it.
  const hud = h('div', { class: 'wp-rcr__hud' }, h('div', { class: 'wp-rcr__chips' }, lapEl, placeEl, timeEl, bestEl), h('div', { class: 'wp-rcr__beside' }, mapBox, h('div', { class: 'wp-rcr__chips wp-rcr__chips--now' }, boosterEl, effectsEl, draftEl, surfaceEl)));
  const overlay = h('div', { class: 'wp-rcr__overlay', 'data-testid': 'overlay' });
  const canvasBox = h('div', { class: 'wp-rcr__canvas' });
  const stage = h('div', { class: 'wp-rcr__stage', tabindex: '0', role: 'application', 'aria-label': t('stage.label'), 'data-autofocus': '', 'data-testid': 'stage' }, canvasBox, hud, warnEl, overlay);

  const pauseBtn = h('button', { type: 'button', class: 'wp-rcr__tool', 'data-testid': 'pause' }, t('button.pause'));
  const cameraBtn = h('button', { type: 'button', class: 'wp-rcr__tool', 'data-testid': 'camera' });
  const qualityBtn = h('button', { type: 'button', class: 'wp-rcr__tool', 'data-testid': 'quality' });
  const soundBtn = h('button', { type: 'button', class: 'wp-rcr__tool', 'data-testid': 'sound' });
  const musicBtn = h('button', { type: 'button', class: 'wp-rcr__tool', 'data-testid': 'music' });
  const tools = h('div', { class: 'wp-rcr__tools' }, pauseBtn, cameraBtn, qualityBtn, soundBtn, musicBtn);

  /* Touch: the whole picture steers (left and right half) and brakes (bottom edge); throttle is automatic. */
  const fingers = new Fingers();
  /** Driving by touch: automatic throttle. Ends when a driving key is pressed (tablet with a keyboard). */
  let touch = coarse();
  /** Where the steering wheel is now (−1 … 1); follows keys and fingers smoothly. */
  let wheel = 0;
  const zone = (name: Zone, glyph: string) => h('div', { class: `wp-rcr__zone wp-rcr__zone--${name}`, 'data-testid': `zone-${name}` }, h('span', {}, glyph));
  const zoneEls: Readonly<Record<Zone, HTMLElement>> = { left: zone('left', '◀'), right: zone('right', '▶'), brake: zone('brake', '▼') };
  const zones = h('div', { class: 'wp-rcr__zones', 'aria-hidden': 'true', 'data-testid': 'zones' }, zoneEls.left, zoneEls.right, zoneEls.brake);
  const showFingers = () => {
    zoneEls.left.classList.toggle('is-down', fingers.steer < 0);
    zoneEls.right.classList.toggle('is-down', fingers.steer > 0);
    zoneEls.brake.classList.toggle('is-down', fingers.brake);
  };
  const place = (e: PointerEvent) => {
    const r = zones.getBoundingClientRect();
    if (fingers.put(e.pointerId, touchZone(e.clientX - r.left, e.clientY - r.top, r.width, r.height))) showFingers();
  };
  zones.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.pointerType === 'touch') setTouch(true);
    zones.setPointerCapture?.(e.pointerId);
    place(e);
    stage.focus({ preventScroll: true });
    e.preventDefault();
  });
  zones.addEventListener('pointermove', (e) => {
    if (fingers.has(e.pointerId)) place(e);
  });
  for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
    zones.addEventListener(end, (e) => {
      fingers.lift(e.pointerId);
      showFingers();
    });
  // No page scrolling, zooming or selection callout under a driving thumb.
  zones.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  zones.addEventListener('contextmenu', (e) => e.preventDefault());
  const setTouch = (on: boolean) => {
    if (touch === on) return;
    touch = on;
    stage.classList.toggle('is-touch', touch);
    overlayKey = '';
    renderOverlay();
  };
  /** Set by Space or the booster button; the held booster is used in the next simulation tick in which the car can. */
  let boostPending = false;
  /** Shows what is held; a small star while there is nothing. */
  const boostGlyph = h('span', { 'aria-hidden': 'true' }, '✦');
  const boostBtn = h('button', { type: 'button', class: 'wp-rcr__boost', 'aria-label': t('control.boost'), 'data-testid': 'pad-boost' }, boostGlyph);
  boostBtn.tabIndex = -1;
  boostBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    boostPending = true;
  });
  const icon = (testid: string, glyph: string, label: string, run: () => void) => {
    const b = h('button', { type: 'button', class: 'wp-rcr__icon', 'aria-label': label, title: label, 'data-testid': testid }, h('span', { 'aria-hidden': 'true' }, glyph));
    b.addEventListener('click', run);
    return b;
  };
  const pauseIcon = icon('pause-icon', '❚❚', t('button.pause'), () => pauseRace());
  const fullIcon = icon('fullscreen', '⛶', t('button.fullscreen'), () => {
    // Counts for this race; for good it is chosen in the menu.
    small = full.active;
    if (full.active) full.leave();
    else full.enter();
  });
  const icons = h('div', { class: 'wp-rcr__icons' }, pauseIcon, fullIcon);
  // The zones lie under HUD, buttons and overlays, right above the picture.
  canvasBox.after(zones);
  overlay.before(boostBtn, icons);
  stage.classList.toggle('is-touch', touch);
  const full = createFullScreen(stage, (active, byBrowser) => {
    const label = t(active ? 'button.exitFullscreen' : 'button.fullscreen');
    fullIcon.setAttribute('aria-label', label);
    fullIcon.title = label;
    // Left with Escape or the back gesture: the page moved under the player's hands, so stop the race.
    if (byBrowser) pauseRace();
    overlayKey = '';
    renderOverlay();
    fit();
  });
  /**
   * On touch devices, and only there, a race fills the screen unless the player chose otherwise in the menu. (Until December 2026 leaving once
   * by the button was kept as a wish under 'fullscreen': that name is not read any more.)
   */
  const wantsFull = (): boolean => (coarse() ? context.preferences?.get('fill-screen') !== 'off' : context.preferences?.get('fill-screen') === 'on');
  const fillScreen = () => {
    if (wantsFull() && !small) full.enter();
  };

  /** Graphics and view can be chosen before the race, too; the buttons beside the picture change them while driving. */
  const display: readonly DisplayChoice[] = [
    { id: 'sound', legend: t('setting.sound'), values: SOUND_LEVELS.map((value) => ({ value, label: t(`sound.${value}`) })), get: () => soundLevel, set: (v) => setSound(v as SoundLevel) },
    { id: 'music', legend: t('setting.music'), values: SOUND_LEVELS.map((value) => ({ value, label: t(`music.${value}`) })), get: () => musicLevel, set: (v) => setMusic(v as SoundLevel) },
    { id: 'camera', legend: t('setting.camera'), values: CAMERAS.map((value) => ({ value, label: t(`camera.${value}`) })), get: () => camera, set: (v) => setCamera(v as CameraMode) },
    { id: 'quality', legend: t('setting.quality'), values: QUALITIES.map((value) => ({ value, label: t(`quality.${value}`) })), get: () => quality, set: (v) => setQuality(v as QualityPref) },
    { id: 'fullscreen', legend: t('setting.fullscreen'), values: (['on', 'off'] as const).map((value) => ({ value, label: t(`fullscreen.${value}`) })), get: () => (wantsFull() ? 'on' : 'off'), set: (v) => context.preferences?.set('fill-screen', v) }
  ];
  const menu = createMenu({
    t,
    setup: () => setup,
    change: (next) => {
      choose(next);
      // Always a race that can be saved and started; drawn only when it starts.
      state = raceOf(state.seed, setup);
      context.requestSave();
    },
    start: () => {
      audio.wake();
      inMenu = false;
      small = false;
      fillScreen();
      // With a keyboard this is enough: straight to the countdown. By touch the picture changes to full screen and the
      // phone is turned first, so the race waits for a tap there.
      show(coarse() ? state : startCountdown(state), { paused: false, restored: false });
      context.requestSave();
      stage.focus();
    },
    stats: () => stats,
    clearStats: () => {
      stats = NO_STATS;
      context.preferences?.set('stats', stats);
    },
    display,
    time: formatTicks
  });
  const choose = (next: Setup) => {
    setup = next;
    context.preferences?.set('setup', setup);
    context.setDifficulty?.(setup.difficulty);
  };
  const openMenu = (focus: boolean) => {
    full.leave();
    show(raceOf(state.seed, setup), { paused: false, restored: false, menu: true });
    if (focus) menu.el.querySelector<HTMLElement>('input[name="rcr-track"]:checked')?.focus();
  };

  const container = h('div', { class: 'wp-rcr', 'data-testid': 'rc-racer' }, menu.el, stage, tools, live);
  root.append(container);

  /* ---------- Renderer ---------- */
  let renderer: RaceRenderer | null = null;
  let rendererKey = '';
  let webglFailed = false;
  /** Which of the two levels the player's choice means on this device. */
  const lightGraphics = () => quality === 'low' || (quality === 'auto' && autoStartsLight(coarse()));
  let map: MiniMap | null = null;
  let mapKey = '';
  const colourOf = (c: RaceState['cars'][number], i: number) => (i === 0 ? CAR_COLOURS[c.car] : OPPONENT_COLOURS[(i - 1) % OPPONENT_COLOURS.length]) ?? 0xffffff;
  const ensureMap = () => {
    const key = `${state.track}|${state.cars.map((c) => c.car).join(',')}`;
    if (key === mapKey) return;
    mapKey = key;
    map = createMiniMap(trackById(state.track), state.cars.map(colourOf));
    clear(mapBox);
    mapBox.append(map.el);
  };
  const ensureRenderer = () => {
    ensureMap();
    const key = `${state.track}|${state.cars.map((c) => c.car).join(',')}|${state.pickups}|${Object.values(state.mods).join(',')}|${lightGraphics()}`;
    if (renderer && key === rendererKey) return;
    renderer?.dispose();
    renderer = null;
    clear(canvasBox);
    rendererKey = key;
    try {
      const looks = state.cars.map((c, i) => ({ spec: carSpec(c.car), ...(i === 0 ? { mods: state.mods } : {}), colour: colourOf(c, i) }));
      renderer = makeRenderer(environmentOf(state.track), trackById(state.track), looks, {
        reducedMotion: context.reducedMotion,
        quality: lightGraphics() ? QUALITY_LOW : QUALITY_HIGH,
        camera
      }, padLooks());
      canvasBox.append(renderer.canvas);
      webglFailed = false;
      autoSamples = [];
      autoDecided = quality !== 'auto';
      autoLevel = lightGraphics() ? 0 : -1;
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
    // Turned: the hint to turn the phone comes or goes.
    if (touch) renderOverlay();
    draw();
  };
  const resizeObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(() => fit()) : null;
  resizeObserver?.observe(canvasBox);

  const padLooks = () => {
    if (state.pickups === 'off') return [];
    const track = trackById(state.track);
    const m = track.centre.length;
    return padPositions(track, track.pads).map(([x, y], k) => {
      const pad = track.pads[k]!;
      const tg = track.tangent[((pad.sample % m) + m) % m]!;
      return { x, y, z: levelAt(track, pad.sample, pad.offset), h: Math.atan2(tg[1], tg[0]), kind: state.pickups === 'random' ? null : pad.kind };
    });
  };
  const dynamic = (s: RaceState) => ({ bumpers: s.cars.map((c) => Boolean(c.boost.bumper)), gusts: s.cars.map((c) => (c.boost.gust ? 1 - c.boost.gust / FAN_TICKS : undefined)), heights: s.cars.map((c) => c.boost.z || groundHeight(under(s, c), c.x, c.y)), padsReady: s.pads.map((p) => p === 0), oil: s.oil, rockets: s.rockets, time: s.tick * DT, grounds: s.cars.map((c) => softAt(under(s, c), s.tick, c.x, c.y) ?? surfaceAt(under(s, c), c.x, c.y, windowOf(under(s, c), c.nextGate))), turbo: s.cars.map((c) => c.boost.turbo > 0), drafts: draftsOf(s), aside: after !== null && rolled >= BANNER_SECONDS });
  const draw = () => {
    const s = shown();
    const p = playerOf(s);
    renderer?.render(prev, poses(s), paused || (state.phase !== 'running' && !after) ? 1 : Math.min(1, acc / DT), Math.hypot(p.vx, p.vy), dynamic(s));
    map?.update(s.cars);
  };

  /* ---------- HUD and overlays ---------- */
  const bestLap = (): number | null => {
    const times = lapTimes(state);
    return times.length ? Math.min(...times) : null;
  };
  let drafted: number | null = null;
  const renderHud = () => {
    const lap = Math.min(Math.max(playerOf(state).lap, 1), state.laps);
    lapEl.textContent = t('hud.lap', { lap, laps: state.laps });
    timeEl.textContent = t('hud.time', { time: formatTicks(state.tick) });
    const best = bestLap();
    bestEl.textContent = best === null ? t('hud.bestNone') : t('hud.best', { time: formatTicks(best) });
    const me = playerOf(state);
    const track = under(state, me);
    const part = windowOf(track, me.nextGate);
    const [bx, by] = track.belts.length ? groundVelocity(track, me.x, me.y, part) : [0, 0];
    const ground = bx || by ? 'belt' : (softAt(track, state.tick, me.x, me.y) ?? surfaceAt(track, me.x, me.y, part));
    // What the road is made of all along is named at the start; after that only what differs from it, and the ground beside the road.
    const usual = ground === track.base && state.tick > FAMILIAR && whereIs(track, me.x, me.y, part).place !== 'beside';
    const holding = playerOf(state).boost.held;
    if ((boosterEl.dataset.kind ?? '') !== (holding ?? '')) {
      boosterEl.dataset.kind = holding ?? '';
      clear(boosterEl);
      clear(boostGlyph);
      if (holding) {
        // What it does stands beside it all the time: nobody has to know the pictures by heart.
        boosterEl.append(boosterIcon(holding), h('span', { class: 'wp-rcr__what' }, h('strong', {}, t(`booster.${holding}`)), h('span', { 'data-testid': 'hud-booster-what' }, t(`booster.${holding}.short`))));
        boostGlyph.append(boosterIcon(holding));
      } else boostGlyph.append('✦');
    }
    const working = state.phase === 'finished' ? [] : effectsOf(playerOf(state).boost);
    if ((effectsEl.dataset.kinds ?? '') !== working.join(',')) {
      effectsEl.dataset.kinds = working.join(',');
      clear(effectsEl);
      effectsEl.append(...working.flatMap((k) => [boosterIcon(k), t(`booster.${k}`)]));
    }
    effectsEl.hidden = !working.length;
    warnEl.hidden = !rocketComing(state);
    // It stays for half a second after the last moment in the slipstream: no flicker.
    if (state.phase === 'running' && draftsOf(state)[0]! > 0.2) drafted = state.tick;
    draftEl.hidden = state.phase !== 'running' || drafted === null || state.tick < drafted || state.tick - drafted > 30;
    boosterEl.hidden = !holding || state.phase === 'finished';
    boostBtn.hidden = state.pickups === 'off' || state.phase === 'finished';
    boostBtn.setAttribute('aria-label', holding ? t('control.boostWith', { name: t(`booster.${holding}`) }) : t('control.boost'));
    boostBtn.classList.toggle('is-ready', Boolean(holding));
    placeEl.hidden = state.mode !== 'race';
    placeEl.textContent = state.mode === 'race' ? t('hud.place', { place: playerPlace(state), count: state.cars.length }) : '';
    // Any surface but the smooth reference floor is named, with how it drives (text, not only its colour).
    surfaceEl.textContent = ground === 'floor' ? '' : t(`surface.${ground}`);
    surfaceEl.hidden = ground === 'floor' || usual;
  };
  const renderTools = () => {
    cameraBtn.textContent = t('button.camera', { name: t(`camera.${camera}`) });
    qualityBtn.textContent = t('button.quality', { name: t(`quality.${quality}`) });
    soundBtn.textContent = t('button.sound', { name: t(`sound.${soundLevel}`) });
    musicBtn.textContent = t('button.music', { name: t(`music.${musicLevel}`) });
    pauseBtn.disabled = !(state.phase === 'running' || state.phase === 'countdown') || paused;
    pauseIcon.hidden = pauseBtn.disabled;
  };

  let overlayKey = '';
  const upright = () => touch && stage.clientHeight > stage.clientWidth;
  const help = () => {
    // Where the browser cannot hold landscape (iPhone), say what turning the phone gives.
    return h('p', { class: 'wp-rcr__keys', 'data-testid': 'help' }, t(touch ? 'ready.touch' : 'ready.keys'), h('span', { class: 'wp-rcr__turn' }, t('ready.drift')), upright() ? h('strong', { class: 'wp-rcr__turn' }, t('ready.turn')) : null);
  };
  const exitButton = () => {
    const b = h('button', { type: 'button', class: 'wp-rcr__tool', 'data-testid': 'exit-fullscreen' }, t('button.exitFullscreen'));
    b.addEventListener('click', () => {
      // Left in the middle of a race: stay out until its end. The next race fills the screen again.
      small = true;
      full.leave();
    });
    return b;
  };
  const renderOverlay = () => {
    if (inMenu) return;
    const countdownNumber = state.phase === 'countdown' ? Math.ceil(state.countdown / HZ) : 0;
    const key = `${state.phase}|${paused}|${restored}|${countdownNumber}|${playerOf(state).lapEnds.length}|${webglFailed}|${upright()}|${Math.ceil(resumeIn)}|${after ? `${rolled < BANNER_SECONDS}|${after.cars.filter((c) => hasFinished(state, c)).length}` : ''}`;
    if (key === overlayKey) return;
    overlayKey = key;
    clear(overlay);
    if (tools.parentElement !== container) stage.after(tools);
    zones.classList.toggle('is-shown', (state.phase === 'countdown' || state.phase === 'ready' || resumeIn > 0) && !paused);
    overlay.hidden = false;
    overlay.className = 'wp-rcr__overlay';
    if (paused && (state.phase === 'running' || state.phase === 'countdown')) {
      const go = h('button', { type: 'button', class: 'wp-rcr__primary', 'data-testid': 'continue-race' }, t('paused.continue'));
      go.addEventListener('click', () => unpause());
      const panel = h('div', { class: 'wp-rcr__panel' }, h('h2', {}, t('paused.title')), restored ? h('p', {}, t('paused.restored')) : null, go, help());
      // Full screen hides the page: view, graphics and the way out come into the panel.
      if (full.active) panel.append(tools, h('div', { class: 'wp-rcr__tools' }, exitButton()));
      overlay.append(panel);
      return;
    }
    if (state.phase === 'ready') {
      const go = h('button', { type: 'button', class: 'wp-rcr__primary', 'data-testid': 'start' }, t('ready.start'));
      go.addEventListener('click', () => begin());
      overlay.append(h('div', { class: 'wp-rcr__panel' }, h('h2', {}, t('ready.title')), go, help()));
      return;
    }
    if (state.phase === 'countdown' || resumeIn > 0) {
      overlay.classList.add('wp-rcr__overlay--count');
      if (touch) overlay.append(help());
      overlay.append(h('div', { class: 'wp-rcr__count', 'aria-hidden': 'true', 'data-testid': 'countdown' }, String(resumeIn > 0 ? Math.ceil(resumeIn) : countdownNumber)));
      return;
    }
    // First only the news, over the moving picture; the results a moment later.
    if (state.phase === 'finished' && after && rolled < BANNER_SECONDS) {
      overlay.classList.add('wp-rcr__overlay--count');
      const place = state.mode === 'race' ? h('span', { class: 'wp-rcr__banner-place' }, t('finished.place', { place: playerPlace(state), count: state.cars.length })) : null;
      overlay.append(h('div', { class: 'wp-rcr__banner', 'data-testid': 'finish-banner' }, t('finished.title'), place));
      return;
    }
    if (state.phase === 'finished') {
      overlay.classList.add('wp-rcr__overlay--end');
      const world = shown();
      const times = lapTimes(state);
      const best = bestLap();
      const list = h('ol', { class: 'wp-rcr__laps', 'data-testid': 'lap-list' });
      times.forEach((lt, i) =>
        list.append(h('li', {}, t('finished.lap', { lap: i + 1, time: formatTicks(lt) }), lt === best ? h('span', { class: 'wp-rcr__best' }, ` ★ ${t('finished.best')}`) : null))
      );
      const panel = h('div', { class: 'wp-rcr__panel', 'data-testid': 'results' }, h('h2', {}, t('finished.title')));
      if (state.mode === 'race') {
        panel.append(h('p', { class: 'wp-rcr__total', 'data-testid': 'result-place' }, t('finished.place', { place: playerPlace(state), count: state.cars.length })));
        const table = h('ol', { class: 'wp-rcr__standings', 'data-testid': 'standings' });
        for (const i of standings(world)) {
          const c = world.cars[i]!;
          const who = i === 0 ? t('driver.you') : t('driver.computer', { n: i });
          const done = hasFinished(state, c) ? formatTicks(c.lapEnds[c.lapEnds.length - 1] ?? 0) : t('finished.racing', { lap: Math.max(1, c.lap) });
          table.append(h('li', i === 0 ? { class: 'is-you' } : {}, `${who} (${t(`car.${c.car}.name`)}) — ${done}`));
        }
        panel.append(table);
      }
      panel.append(h('p', { class: 'wp-rcr__total' }, t('finished.total', { time: formatTicks(state.tick) })), list);
      const again = h('button', { type: 'button', class: 'wp-rcr__primary', 'data-testid': 'race-again' }, t('finished.again'));
      again.addEventListener('click', () => {
        // Another start of the same race: the drivers' lines and the order of random boosters are drawn anew.
        show(raceOf((state.seed + 1) >>> 0, setupOf(state, setup)), { paused: false, restored: false });
        begin();
      });
      const other = h('button', { type: 'button', class: 'wp-rcr__tool', 'data-testid': 'to-menu' }, t('finished.menu'));
      other.addEventListener('click', () => {
        openMenu(true);
        context.requestSave();
      });
      if (best !== null && bestBefore !== null) panel.append(h('p', { 'data-testid': 'best-before' }, t(best < bestBefore ? 'finished.faster' : 'finished.bestHere', { time: formatTicks(bestBefore) })));
      panel.append(h('div', { class: 'wp-rcr__tools wp-rcr__actions' }, again, other, full.active ? exitButton() : null));
      overlay.append(panel);
      return;
    }
    overlay.hidden = true;
  };
  const renderAll = () => {
    menu.el.hidden = !inMenu;
    stage.hidden = tools.hidden = inMenu;
    // The host puts the focus here.
    stage.toggleAttribute('data-autofocus', !inMenu);
    menu.el.querySelector('input[name="rcr-track"]:checked')?.toggleAttribute('data-autofocus', inMenu);
    if (inMenu) return;
    renderHud();
    renderTools();
    renderOverlay();
    draw();
  };

  /* ---------- Loop ---------- */
  const shouldRun = () => !paused && (state.phase === 'countdown' || state.phase === 'running' || (after !== null && rolled < ROLL_SECONDS)) && !webglFailed && !(typeof document !== 'undefined' && document.hidden);
  const input = (): DriveInput => {
    if (state.phase !== 'running') return NO_INPUT;
    const wanted = fingers.steer || (held.right ? 1 : 0) - (held.left ? 1 : 0);
    wheel = steerTowards(wheel, wanted, DT);
    const brake = held.brake || fingers.brake;
    // By touch the car minds the throttle itself; a mouse on the picture drives like that while its button is down.
    const auto = !held.throttle && (touch || fingers.any);
    return { steer: steerCurve(wheel), throttle: held.throttle && !brake ? 1 : 0, brake: brake ? 1 : 0, boost: boostPending, ...(auto && !brake ? { auto } : {}) };
  };

  const advance = () => {
    if (after) {
      prev = poses(after);
      const was = after;
      after = cruise(after);
      listen(was, after);
      rolled += DT;
      return;
    }
    const before = state;
    prev = poses(state);
    state = step(state, input());
    listen(before, state);
    const was = playerOf(before).boost;
    const now = playerOf(state).boost;
    // A press while the car spins from a hit (or a spring in the air) cannot act yet. It waits for the booster it was meant
    // for instead of being lost; without a booster there is nothing to wait for.
    if (state.phase === 'running' && !(was.held && now.held === was.held)) boostPending = false;
    if (now.held && now.held !== was.held) announce(live, `${t('announce.got', { name: t(`booster.${now.held}`) })} – ${t(`booster.${now.held}.short`)}`);
    if (now.spin > 0 && was.spin === 0) announce(live, t('announce.hit'));
    if (before.phase === 'countdown' && state.phase === 'running') {
      announce(live, t('announce.go'));
      overlayKey = '';
    }
    if (state.phase !== 'running' && state.phase !== 'finished') return;
    sinceSave++;
    const me = playerOf(state);
    const gate = me.nextGate !== playerOf(before).nextGate;
    if (me.lap !== playerOf(before).lap && state.phase === 'running') {
      const parts = [t('announce.lap', { lap: me.lap, laps: state.laps })];
      if (me.lap === state.laps) parts.push(t('announce.finalLap'));
      if (state.mode === 'race') parts.push(t('hud.place', { place: playerPlace(state), count: state.cars.length }));
      announce(live, parts.join(' · '));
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
    after = webglFailed ? null : state;
    rolled = 0;
    sinceSave = 0;
    const record = reported ? null : recordOf(state, Date.now());
    bestBefore = stats.tracks[state.track]?.best ?? null;
    if (record) {
      stats = addRecord(stats, record);
      context.preferences?.set('stats', stats);
    }
    context.requestSave();
    announce(live, state.mode === 'race' ? `${t('announce.finish', { time: formatTicks(state.tick) })} · ${t('finished.place', { place: playerPlace(state), count: state.cars.length })}` : t('announce.finish', { time: formatTicks(state.tick) }));
    if (!reported) {
      reported = true;
      const best = bestLap();
      context.finished({
        outcome: 'completed',
        stats: { timeMs: Math.round((state.tick * 1000) / HZ), ...(best !== null ? { bestLapMs: Math.round((best * 1000) / HZ) } : {}), ...(state.mode === 'race' ? { place: playerPlace(state), cars: state.cars.length } : {}) }
      });
    }
  };

  const tick = (now: number) => {
    frame = 0;
    if (!shouldRun()) return;
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    // Continuing by touch: hands and eyes need a moment before the race moves again.
    if (resumeIn > 0) {
      const number = Math.ceil(resumeIn);
      resumeIn = Math.max(0, resumeIn - dt);
      if (Math.ceil(resumeIn) !== number || resumeIn + dt >= RESUME_SECONDS) audio.play([{ id: resumeIn > 0 ? 'count' : 'go', level: 0.8, pan: 0 }]);
      renderOverlay();
      draw();
      if (shouldRun()) frame = schedule(tick);
      return;
    }
    acc += dt;
    while (acc >= DT && shouldRun()) {
      advance();
      acc -= DT;
    }
    if (!autoDecided && dt > 0) {
      autoSamples.push(dt);
      const time = autoSamples.reduce((a, b) => a + b, 0);
      // Judged every 1.5 s, countdown included, so a slow device is relieved before the race starts.
      if (time >= AUTO_SPAN) {
        const slow = time / autoSamples.length > 1 / 45;
        autoSamples = [];
        autoLevel++;
        const next = [QUALITY_LOW, QUALITY_LEAST][autoLevel];
        if (slow && next) renderer?.setQuality(next);
        else autoDecided = true;
      }
    }
    renderHud();
    renderOverlay();
    renderTools();
    draw();
    if (heardStep) audio.update(frameOf(...heardStep));
    if (shouldRun()) frame = schedule(tick);
    // The cars have rolled out behind the results.
    else audio.rest(true);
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
    audio.wake();
    fillScreen();
    state = startCountdown(state);
    context.requestSave();
    renderAll();
    stage.focus();
    run();
  };
  const pauseRace = () => {
    if (paused || !(state.phase === 'running' || state.phase === 'countdown')) return;
    paused = true;
    resumeIn = 0;
    audio.rest();
    stop();
    clearHeld();
    context.requestSave();
    announce(live, t('announce.paused'));
    renderAll();
    root.querySelector<HTMLElement>('[data-testid="continue-race"]')?.focus();
  };
  const unpause = () => {
    if (!paused) return;
    audio.wake();
    fillScreen();
    paused = false;
    restored = false;
    if (touch && state.phase === 'running') resumeIn = RESUME_SECONDS;
    renderAll();
    stage.focus();
    run();
  };
  const clearHeld = () => {
    held.left = held.right = held.throttle = held.brake = false;
    boostPending = false;
    fingers.clear();
    wheel = 0;
    showFingers();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (inMenu) return;
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement) return;
    // Browser shortcuts (copy, print …) stay the browser's.
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = KEYS[keyOf(e)];
    if (k) {
      setTouch(false);
      held[k] = true;
      e.preventDefault();
      return;
    }
    if (keyOf(e) === 'p' || e.key === 'Escape') {
      if (paused) unpause();
      else pauseRace();
      e.preventDefault();
    } else if (keyOf(e) === 'f') {
      fullIcon.click();
      e.preventDefault();
    } else if (keyOf(e) === 'm') {
      muteAll();
      e.preventDefault();
    } else if (keyOf(e) === 'c') {
      cycleCamera();
      e.preventDefault();
    } else if (e.key === ' ' && state.phase === 'running' && !paused) {
      boostPending = true;
      e.preventDefault();
    } else if ((e.key === 'Enter' || e.key === ' ') && e.target === stage) {
      if (state.phase === 'ready') begin();
      else if (paused) unpause();
      e.preventDefault();
    }
  };
  const onKeyUp = (e: KeyboardEvent) => {
    const k = KEYS[keyOf(e)];
    if (k) held[k] = false;
  };
  const onBlur = () => clearHeld();
  const onVisibility = () => {
    if (typeof document !== 'undefined' && document.hidden) {
      pauseRace();
      audio.rest();
    } else if (after) {
      // Back again after the finish: the cars roll on and the results appear.
      audio.wake();
      run();
    }
  };
  root.addEventListener('keydown', onKeyDown);
  root.addEventListener('keyup', onKeyUp);
  if (typeof window !== 'undefined') window.addEventListener('blur', onBlur);
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisibility);

  const setCamera = (next: CameraMode) => {
    camera = next;
    context.preferences?.set('camera', camera);
    renderer?.setCamera(camera);
    renderTools();
  };
  const cycleCamera = () => {
    setCamera(CAMERAS[(CAMERAS.indexOf(camera) + 1) % CAMERAS.length] as CameraMode);
    draw();
  };
  cameraBtn.addEventListener('click', cycleCamera);
  const setQuality = (next: QualityPref) => {
    quality = next;
    context.preferences?.set('quality', quality);
    renderer?.setQuality(lightGraphics() ? QUALITY_LOW : QUALITY_HIGH);
    autoSamples = [];
    autoDecided = quality !== 'auto';
    autoLevel = lightGraphics() ? 0 : -1;
    renderTools();
  };
  qualityBtn.addEventListener('click', () => {
    setQuality(QUALITIES[(QUALITIES.indexOf(quality) + 1) % QUALITIES.length] as QualityPref);
    // Another level of detail needs another scene.
    ensureRenderer();
    draw();
  });
  /** What M brings back: sound and music as they were before it silenced both. */
  let before: readonly [SoundLevel, SoundLevel] = [soundLevel === 'off' && musicLevel === 'off' ? 'normal' : soundLevel, musicLevel];
  const keep = () => {
    if (soundLevel !== 'off' || musicLevel !== 'off') before = [soundLevel, musicLevel];
    context.preferences?.set('sound', soundLevel);
    context.preferences?.set('music', musicLevel);
    renderTools();
    audio.wake();
  };
  /** While nothing moves, a choice is heard for a moment and then it is silent again. */
  const idle = () => inMenu || !shouldRun();
  const setSound = (next: SoundLevel) => {
    soundLevel = next;
    audio.setLevel(soundLevel);
    keep();
    audio.play([{ id: 'pickup', level: 1, pan: 0 }]);
    if (idle()) audio.rest(true);
  };
  const setMusic = (next: SoundLevel) => {
    musicLevel = next;
    audio.setMusic(musicLevel);
    keep();
    if (!idle()) return;
    audio.setPlace(environmentOf(state.track).id, state.seed);
    audio.sample();
    audio.rest(true, SAMPLE_MS);
  };
  const muteAll = () => {
    const silent = soundLevel === 'off' && musicLevel === 'off';
    [soundLevel, musicLevel] = silent ? before : ['off', 'off'];
    audio.setLevel(soundLevel);
    audio.setMusic(musicLevel);
    keep();
    if (idle()) audio.rest(true);
  };
  const following = (level: SoundLevel) => SOUND_LEVELS[(SOUND_LEVELS.indexOf(level) + 1) % SOUND_LEVELS.length] as SoundLevel;
  soundBtn.addEventListener('click', () => setSound(following(soundLevel)));
  musicBtn.addEventListener('click', () => setMusic(following(musicLevel)));
  pauseBtn.addEventListener('click', () => pauseRace());

  const show = (next: RaceState, opts: { paused: boolean; restored: boolean; menu?: boolean }) => {
    stop();
    state = next;
    inMenu = opts.menu === true;
    bestBefore = null;
    prev = poses(state);
    acc = 0;
    sinceSave = 0;
    after = null;
    paused = opts.paused;
    resumeIn = 0;
    restored = opts.restored;
    reported = state.phase === 'finished';
    overlayKey = '';
    clearHeld();
    heardStep = null;
    if (inMenu) {
      audio.rest(true);
      menu.show('home');
    } else {
      audio.setPlace(environmentOf(state.track).id, state.seed);
      menu.hide();
      ensureRenderer();
    }
    renderAll();
    run();
  };

  return {
    newGame(o: NewGameOptions) {
      small = false;
      // The menu opens with the last choices; choices passed along with a start (tests, links) start that race at once.
      const direct = o.begin === true && o.settings !== undefined;
      setup = readSetup({ ...o.settings, ...(o.difficulty === undefined ? {} : { difficulty: o.difficulty }) }, direct ? DEFAULT_SETUP : setup);
      const next = raceOf(o.seed, setup);
      if (!direct) return show(next, { paused: false, restored: false, menu: true });
      fillScreen();
      show(coarse() ? next : startCountdown(next), { paused: false, restored: false });
    },
    restore(saved: RaceState) {
      small = false;
      const next = isValidState(saved) ? clone(saved) : newRace({ seed: 1 });
      const live = next.phase === 'running' || next.phase === 'countdown';
      const menuNext = next.phase === 'ready';
      if (menuNext) setup = setupOf(next, setup);
      show(next, { paused: live, restored: live, menu: menuNext });
    },
    serialize: () => clone(state),
    pause() {
      pauseRace();
      audio.rest();
    },
    resume() {
      if (after) audio.wake();
      // The player resumes a paused race explicitly (Continue); nothing restarts by itself.
      renderAll();
    },
    reset() {
      small = false;
      show(raceOf(state.seed, setupOf(state, setup)), { paused: false, restored: false, menu: inMenu });
      context.requestSave();
    },
    dispose() {
      stop();
      menu.hide();
      audio.dispose();
      full.dispose();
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
