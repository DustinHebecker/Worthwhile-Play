/**
 * DOM view: start menu, 3D stage with HUD and overlays, two-thumb touch sticks, keyboard, and the fixed-step loop. The
 * simulation advances only in `step` (rules.ts) at 60 Hz; frames interpolate. Saves on pause, after a mishap or landing and
 * every 2 s of flight; a restored flight starts paused. Without WebGL the game shows a message.
 */
import { isOneOf, type GameContext, type GameInstance, type NewGameOptions } from '@wp/game-core';
import { announce, clear, h, steeringKey } from '@wp/ui';
import { createFullScreen } from '@wp/scene3d/fullscreen';
import { createAutoQuality } from '@wp/scene3d/quality';
import { audioConstructor, createFlightAudio, SOUND_LEVELS, type SoundLevel } from './audio';
import { padsOf, readPad } from './gamepad';
import { createMenu, type DisplayChoice } from './menu';
import { add, length, sub } from './math';
import { climbOf } from './hover';
import { airOf, DT, HZ, stalled, type Sticks } from './physics';
import { overWater, pilotAt } from './place';
import { airAt } from './weather';
import { fitting } from './cargo';
import { classOf, planeOf } from './planes';
import { helpPicture } from './preview';
import { CAMERAS, createFlightRenderer, QUALITY_HIGH, QUALITY_LEAST, QUALITY_LOW, type CameraMode, type FlightRenderer } from './render3d';
import { REASONS, total, worth, type Figure } from './figures';
import { circle, COUNTDOWN, deviceOf, endFlight, firesOf, type FlightState, gearOf, hasCourse, hasFinished, heightOf, isValidState, launch, lineOf, loadButton, lying, newFlight, nextGate, offTarget, onTarget, ranking, ringOf, ropeButton, siteOf, specOf, START_THROTTLE, step, HOLD, STUNT_TICKS, surfacesOf, switched, timeOf, withAssist, withGear, withLoad, withRope } from './rules';
import { assistsFor, bestOf, bestShow, optionsOf, readBest, readSetup, setupOf, withHelp, withShow, withTime, type Best, type Setup } from './setup';
import { frameOf, soundsBetween, type Ears } from './sound';
import { flyStick, LEVER_RATE, SPRING_RATE, leverOf, rudderOf, STICK_REACH, towards, type Drag } from './sticks';
import { createProgress } from './progress';
import { easedFor, fulfilled, goalOf, nextMission, stepOf } from './story';
import { filled, storyTexts, type StoryTexts } from './story-texts';
import { inStory, leftOf, stepLine, taskLine, type ButtonNames } from './story-words';
import { MISSION_IDS, missionOf } from './missions';
import './styles.css';

export const QUALITIES = ['auto', 'high', 'low'] as const;
export type QualityPref = (typeof QUALITIES)[number];
/** Seam for tests: renderer factory and frame scheduler. */
export interface FlightDeps {
  readonly createRenderer?: typeof createFlightRenderer;
  readonly schedule?: (fn: (now: number) => void) => number;
  readonly cancel?: (id: number) => void;
  /** Constructor of the audio context (default: the browser's). */
  readonly audio?: ReturnType<typeof audioConstructor>;
}
/** Ticks between saves in flight (2 s). */
export const SAVE_EVERY = 2 * HZ;
/** Seconds before a paused flight moves again. */
export const RESUME_SECONDS = 3;

/** After the last gate: first only the news, then the results, while the aircraft circles over the field. */
export const BANNER_SECONDS = 1.6;
/** So long the new help level is written over the picture, s. */
export const HELP_SECONDS = 3;
export const CIRCLE_SECONDS = 25;
/** How long a recognised figure stands in the picture. */
export const FIGURE_SECONDS = 4;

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
  /* ---------- Story: words, and which missions are done ---------- */
  const progress = createProgress(context, t('mode.story'));
  let wordsFailed = false;
  /** The last mission could not be written down. */
  let unsaved = false;
  /** English where the own language could not be loaded. */
  let wordsThere = storyTexts.isLoaded(t.locale);
  const words = () => (wordsThere ? storyTexts.get(t.locale) : null);
  const names: ButtonNames = { take: t('load.take'), release: t('load.release'), rope: t('rope.down'), pour: t('device.pour'), blast: t('device.blast') };
  let progressRead = false;
  const deskTexts = () => (progressRead ? words() : null);
  let loading = false;
  /** Words and progress, once somebody wants the story. Afterwards menu or flight are drawn anew. */
  const loadStory = () => {
    if (loading) return;
    loading = true;
    wordsFailed = false;
    void Promise.allSettled([storyTexts.preload(t.locale), progress.ready]).then(([loaded]) => {
      loading = false;
      progressRead = true;
      wordsFailed = loaded.status === 'rejected';
      wordsThere = !wordsFailed;
      // On with the next one; done ones can still be chosen.
      if (progress.now().done.includes(setup.mission)) setup = { ...setup, mission: nextMission(progress.now()) };
      if (gone) return;
      // The flight that waits behind the menu is the one the page shows.
      if (inMenu && setup.mode === 'story') state = flightWith(state.seed, setup);
      if (inMenu) menuView.refresh();
      overlayKey = '';
      renderAll();
    });
  };
  let gone = false;
  /** A new flight with the choices made; after two missed limits with more time. */
  const flightWith = (seed: number, by: Setup): FlightState => newFlight({ seed, ...optionsOf(by), ease: easedFor(progress.now(), by.mission) });
  let best: Best = readBest(context.preferences?.get('best'));
  /** Best time before this flight, for the results. */
  let bestBefore: number | null = null;
  /** After the last gate: the aircraft circling behind the results (picture only; the saved flight stays as it was). */
  let after: FlightState | null = null;
  let circled = 0;
  /** Where the computer pilots were a tick ago. */
  let prevRivals = state.rivals;
  /** Loads and hook a tick ago. */
  let prevLoads: Pick<FlightState, 'items' | 'hoist'> = state;
  const shown = (): FlightState => after ?? state;
  // As on a real transmitter, pulling the stick back climbs, unless the player chose the other way.
  let inverted = context.preferences?.get('invert') !== false;
  /** Helicopters and drones go where the stick points, ahead is up: no choice there. */
  const rotors = () => classOf(state.plane) === 'rotors';
  const back = () => inverted || rotors();
  /** With help their lever springs back to its middle, where it holds the height: whoever lets go stands still. */
  const springs = () => rotors() && state.assist !== 'manual';
  let camera: CameraMode = pref('camera', CAMERAS, 'chase');
  let quality: QualityPref = pref('quality', QUALITIES, 'auto');
  let touch = coarse();
  /** The player has left the full screen during this flight. */
  let small = false;
  /** When help was last changed, in ticks of the flight. */
  let helpFrom: number | null = null;
  let soundLevel: SoundLevel = pref('sound', SOUND_LEVELS, 'normal');
  /** What M brings back. */
  let louder: SoundLevel = soundLevel === 'off' ? 'normal' : soundLevel;
  const audio = createFlightAudio(deps.audio ?? audioConstructor(), soundLevel);
  const ears = (): Ears => (camera === 'pilot' ? 'pilot' : 'aircraft');

  /* ---------- Sticks ---------- */
  const held = new Set<Held>();
  const drags = new Map<number, Drag>();
  let padView = false;
  let padDevice = false;
  let padGear = false;
  let padLoad = false;
  let padRope = false;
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
    keys = { roll: towards(keys.roll, on('right', 'left'), DT), pitch: towards(keys.pitch, on('up', 'down') * (back() ? -1 : 1), DT), yaw: towards(keys.yaw, on('yawRight', 'yawLeft'), DT) };
    const rate = springs() ? SPRING_RATE : LEVER_RATE;
    lever = Math.max(0, Math.min(1, lever + on('more', 'less') * rate * DT));
    const right = dragOf('right');
    const left = dragOf('left');
    const pad = readPad(padsOf(), back());
    if (pad) lever = Math.max(0, Math.min(1, lever + pad.lever * rate * DT));
    if (pad?.view && !padView) cameraBtn.click();
    padView = pad?.view === true;
    if (pad?.device && !padDevice) useDevice();
    padDevice = pad?.device === true;
    if (pad?.gear && !padGear) useGear();
    padGear = pad?.gear === true;
    if (pad?.grab && !padLoad) useLoad();
    padLoad = pad?.grab === true;
    if (pad?.rope && !padRope) useRope();
    padRope = pad?.rope === true;
    if (springs() && !left && on('more', 'less') === 0 && !pad?.lever) lever = START_THROTTLE;
    const idle = keys.roll === 0 && keys.pitch === 0;
    const fly = right ? flyStick(right, back()) : pad && idle ? pad : keys;
    if (left) lever = leverOf(left, springs());
    return { roll: fly.roll, pitch: fly.pitch, yaw: left ? rudderOf(left) : keys.yaw || (pad?.yaw ?? 0), throttle: lever };
  };

  /* ---------- DOM ---------- */
  const live = h('div', { class: 'wp-rcf__live', 'aria-live': 'polite', 'data-testid': 'live' });
  const chip = (id: string) => h('span', { 'data-testid': `hud-${id}` });
  const [speedEl, heightEl, throttleEl, gateEl, clockEl, noticeEl] = [chip('speed'), chip('height'), chip('throttle'), chip('gate'), chip('clock'), chip('notice')];
  const helpEl = chip('help');
  const [placeEl, pointsEl] = [chip('place'), chip('points')];
  noticeEl.classList.add('wp-rcf__notice');
  const figureEl = h('div', { class: 'wp-rcf__figure', 'data-testid': 'figure', hidden: true });
  const hud = h('div', { class: 'wp-rcf__hud' }, placeEl, gateEl, pointsEl, clockEl, speedEl, heightEl, throttleEl, helpEl, noticeEl);
  const taskEl = h('div', { class: 'wp-rcf__task', 'data-testid': 'task', hidden: true });
  const tankEl = chip('tank');
  const gearEl = chip('gear');
  throttleEl.after(tankEl, gearEl);
  /** Hover, fly on, drop water: only for aircraft that can. */
  const deviceBtn = h('button', { type: 'button', class: 'wp-rcf__device', 'data-testid': 'device', hidden: true });
  deviceBtn.addEventListener('click', () => useDevice());
  /** Landing gear up or down: only for aircraft whose gear moves. */
  const gearBtn = h('button', { type: 'button', class: 'wp-rcf__device', 'data-testid': 'gear', hidden: true });
  gearBtn.addEventListener('click', () => useGear());
  /** Take or let go of a load; rope down or up: only where that does something. */
  const loadBtn = h('button', { type: 'button', class: 'wp-rcf__device', 'data-testid': 'load', hidden: true });
  loadBtn.addEventListener('click', () => useLoad());
  const ropeBtn = h('button', { type: 'button', class: 'wp-rcf__device', 'data-testid': 'rope', hidden: true });
  ropeBtn.addEventListener('click', () => useRope());
  const devices = h('div', { class: 'wp-rcf__devices' }, deviceBtn, loadBtn, ropeBtn, gearBtn);
  const canvasBox = h('div', { class: 'wp-rcf__canvas' });
  const overlay = h('div', { class: 'wp-rcf__overlay', 'data-testid': 'overlay' });
  const knob = () => h('div', { class: 'wp-rcf__knob' });
  const [leftKnob, rightKnob] = [knob(), knob()];
  const leftStick = h('div', { class: 'wp-rcf__stick wp-rcf__stick--left' }, leftKnob);
  const rightStick = h('div', { class: 'wp-rcf__stick wp-rcf__stick--right' }, rightKnob);
  const leverFill = h('div', { class: 'wp-rcf__lever-fill' });
  const leverEl = h('div', { class: 'wp-rcf__lever' }, leverFill, h('span', { class: 'wp-rcf__lever-name' }, t('hud.lever')));
  const pad = h('div', { class: 'wp-rcf__pad', 'aria-hidden': 'true', 'data-testid': 'pad' }, leverEl, leftStick, rightStick);
  /** Points at the edge of the picture to a gate out of view. The HUD tells its distance in words. */
  const pointer = h('div', { class: 'wp-rcf__pointer', 'aria-hidden': 'true', 'data-testid': 'pointer', hidden: true }, '➤');
  const stage = h('div', { class: 'wp-rcf__stage', tabindex: '0', role: 'application', 'aria-label': t('stage.label'), 'data-testid': 'stage' }, canvasBox, pointer, pad, h('div', { class: 'wp-rcf__top' }, hud, taskEl), figureEl, devices, overlay);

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
      if (d?.side === 'left') lever = springs() ? START_THROTTLE : leverOf(d);
      drags.delete(e.pointerId);
      showSticks();
    });
  pad.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  pad.addEventListener('contextmenu', (e) => e.preventDefault());

  const helpName = () => t('button.assist', { name: t(`assist.${state.assist}`) });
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
    // Counts for this flight; for good it is chosen in the menu.
    small = full.active;
    if (full.active) full.leave();
    else full.enter();
  });
  const viewIcon = icon('camera-icon', '◉', t('button.view', { name: t(`camera.${camera}`) }), () => cameraBtn.click());
  const helpIcon = icon('help-icon', '', helpName(), () => helpBtn.click());
  overlay.before(h('div', { class: 'wp-rcf__icons' }, pauseIcon, helpIcon, viewIcon, fullIcon));
  const setSound = (next: SoundLevel) => {
    soundLevel = next;
    if (next !== 'off') louder = next;
    context.preferences?.set('sound', soundLevel);
    audio.setLevel(soundLevel);
    // Inside a press: a short sound tells how loud it is now.
    audio.wake();
    audio.play([{ id: 'gate', level: 1 }]);
    if (!shouldRun()) setTimeout(() => !shouldRun() && audio.rest(), 700);
    if (!inMenu) renderTools();
  };
  /** More or less help, also in the middle of a flight. */
  const nextHelp = () => {
    const all = assistsFor(state.mode);
    const loose = !springs();
    state = withAssist(state, all[(all.indexOf(state.assist) + 1) % all.length] ?? state.assist);
    setup = withHelp(setup.mode === state.mode ? setup : { ...setup, mode: state.mode }, state.assist);
    context.preferences?.set('setup', setup);
    context.requestSave();
    if (loose && springs()) centre();
    helpFrom = state.tick;
    announce(live, helpName());
    renderAll();
  };
  /** Lever to its middle, also below a thumb that lies there. */
  const centre = () => {
    lever = START_THROTTLE;
    for (const [id, d] of drags) if (d.side === 'left') drags.set(id, { ...d, y0: d.y, lever });
    showSticks();
  };
  /** What the aircraft's own button does now; nothing while the clock stands. */
  const deviceNow = () => (paused || inMenu || count() > 0 ? null : deviceOf(state));
  /** The aircraft's own button. Hovering begins with the lever where it holds the height. */
  function useDevice(): void {
    const device = deviceNow();
    if (!device) return;
    state = switched(state);
    if (device === 'hover') centre();
    context.requestSave();
    announce(live, t(`announce.${device}`));
    renderHud();
    stage.focus({ preventScroll: true });
  }
  const loadNow = () => (paused || inMenu || count() > 0 ? null : loadButton(state));
  function useLoad(): void {
    const what = loadNow();
    if (!what) return;
    state = withLoad(state);
    context.requestSave();
    announce(live, t(what === 'take' ? 'announce.take' : 'announce.release'));
    audio.play([{ id: 'gear', level: 1 }]);
    renderHud();
    stage.focus({ preventScroll: true });
  }
  const ropeNow = () => (paused || inMenu || count() > 0 ? null : ropeButton(state));
  function useRope(): void {
    const way = ropeNow();
    if (!way) return;
    state = withRope(state);
    context.requestSave();
    announce(live, t(`announce.rope.${way}`));
    audio.play([{ id: 'gear', level: 0.7 }]);
    renderHud();
    stage.focus({ preventScroll: true });
  }
  const gearNow = () => (paused || inMenu || count() > 0 ? null : gearOf(state));
  function useGear(): void {
    const way = gearNow();
    if (!way) return;
    state = withGear(state);
    context.requestSave();
    announce(live, t(`announce.gear.${way}`));
    renderHud();
    stage.focus({ preventScroll: true });
  }
  const helpBtn = button('assist', '', nextHelp);
  const setPitch = (v: boolean) => {
    inverted = v;
    context.preferences?.set('invert', inverted);
  };
  const pitchName = () => t('button.pitch', { name: t(`option.pitch.${inverted ? 'inverted' : 'normal'}`) });
  /** How it flies, to be seen and changed before the throw and in the pause. */
  const controls = () => {
    const again = (id: string) => overlay.querySelector<HTMLElement>(`[data-testid="${id}"]`)?.focus();
    return h('div', { class: 'wp-rcf__tools' }, button('overlay-assist', helpName(), () => {
      nextHelp();
      again('overlay-assist');
    }), rotors() ? null : button('overlay-pitch', pitchName(), () => {
      setPitch(!inverted);
      announce(live, pitchName());
      renderAll();
      again('overlay-pitch');
    }));
  };
  const soundBtn = button('sound', '', () => setSound(SOUND_LEVELS[(SOUND_LEVELS.indexOf(soundLevel) + 1) % SOUND_LEVELS.length] as SoundLevel));
  const tools = h('div', { class: 'wp-rcf__tools' }, helpBtn, cameraBtn, qualityBtn, soundBtn);
  const full = createFullScreen(stage, (active, byBrowser) => {
    const label = t(active ? 'button.exitFullscreen' : 'button.fullscreen');
    fullIcon.setAttribute('aria-label', label);
    fullIcon.title = label;
    if (byBrowser) pauseFlight();
    overlayKey = '';
    renderOverlay();
    fit();
  });
  // Until December 2026 leaving once by the button was kept as a wish under 'fullscreen': that name is not read any more.
  // By touch a flight fills the screen unless it is switched off, elsewhere only where it is switched on.
  const wantsFull = (): boolean => {
    const wish = context.preferences?.get('fill-screen');
    return coarse() ? wish !== 'off' : wish === 'on';
  };
  const fillScreen = () => {
    if (wantsFull() && !small) full.enter();
  };

  /* ---------- Menu ---------- */
  const display: readonly DisplayChoice[] = [
    {
      id: 'pitch',
      legend: t('option.pitch'),
      values: (['inverted', 'normal'] as const).map((value) => ({ value, label: t(`option.pitch.${value}`) })),
      get: () => (inverted ? 'inverted' : 'normal'),
      set: (v) => setPitch(v === 'inverted'),
      only: 'wings'
    },
    { id: 'camera', legend: t('option.camera'), values: CAMERAS.map((value) => ({ value, label: t(`camera.${value}`) })), get: () => camera, set: (v) => setCamera(v as CameraMode) },
    { id: 'quality', legend: t('option.quality'), values: QUALITIES.map((value) => ({ value, label: t(`quality.${value}`) })), get: () => quality, set: (v) => setQuality(v as QualityPref) },
    { id: 'sound', legend: t('option.sound'), values: SOUND_LEVELS.map((value) => ({ value, label: t(`sound.${value}`) })), get: () => soundLevel, set: (v) => setSound(v as SoundLevel) },
    { id: 'fullscreen', legend: t('option.fullscreen'), values: (['on', 'off'] as const).map((value) => ({ value, label: t(`option.${value}`) })), get: () => (wantsFull() ? 'on' : 'off'), set: (v) => context.preferences?.set('fill-screen', v) }
  ];
  /** How strong the computer pilots are, where there are any: the frame shows it beside "New game". */
  const tellSkill = () => context.setDifficulty?.(state.mode === 'race' ? state.skill : undefined);
  const menuView = createMenu({
    t,
    setup: () => setup,
    change: (next) => {
      setup = next;
      context.preferences?.set('setup', setup);
      // Always a flight that can be saved and started.
      state = flightWith(state.seed, setup);
      tellSkill();
      context.requestSave();
    },
    start: () => takeOff(),
    best: () => best,
    display,
    time: formatClock,
    clock: formatTime,
    story: { texts: deskTexts, progress: progress.now, failed: () => wordsFailed, load: loadStory }
  });
  const menu = menuView.el;
  const container = h('div', { class: 'wp-rcf', 'data-testid': 'rc-flight' }, menu, stage, tools, live);
  root.append(container);

  /* ---------- Renderer ---------- */
  let renderer: FlightRenderer | null = null;
  let rendererKey = '';
  let webglFailed = false;
  const auto = createAutoQuality([QUALITY_LOW, QUALITY_LEAST], (q) => renderer?.setQuality(q));
  const light = () => quality === 'low' || (quality === 'auto' && coarse());
  const ensureRenderer = () => {
    auto.reset(quality === 'auto', light() ? 0 : -1);
    const key = `${state.place}|${state.story?.id ?? ''}|${state.plane}|${light()}|${state.time}`;
    if (renderer && key === rendererKey) return renderer.setQuality(light() ? QUALITY_LOW : QUALITY_HIGH);
    renderer?.dispose();
    renderer = null;
    clear(canvasBox);
    rendererKey = key;
    try {
      renderer = makeRenderer(siteOf(state), planeOf(state.plane), { reducedMotion: context.reducedMotion, quality: light() ? QUALITY_LOW : QUALITY_HIGH, camera, time: state.time, weather: state.weather });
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
  /** The motor's real throttle: the assistance adds to the lever. */
  const pull = (s: FlightState): number => {
    if (s.phase !== 'flying') return 0;
    return after ? 0.45 : surfacesOf(s, sticks).throttle;
  };
  const draw = () => {
    const s = shown();
    const place = siteOf(s);
    const wind = airAt(place, s.weather, add(pilotAt(place), [0, 0, 5]), s.clock * DT, s.seed);
    const c = s.phase === 'flying' ? surfacesOf(s, sticks) : { ...sticks, throttle: s.phase === 'tumble' ? 0 : sticks.throttle };
    renderer?.render(prev, s.body, paused ? 1 : Math.min(1, acc / DT), { ...c, air: s.phase === 'flying' && !s.ground, seconds: s.clock * DT, wind, tilt: s.tilt, wheels: s.wheels, pouring: specOf(s).tank === true && s.on && s.load > 0, weather: s.weather, loads: { prev: prevLoads, cur: s, ring: ringOf(s), fires: firesOf(s), heat: s.heat, line: lineOf(s), inside: !planeOf(s.plane).rotor, fits: fitting(specOf(s), s.hoist, s.items) }, ...gateAndMark(s), others: s.rivals.map((o, i) => ({ prev: (prevRivals[i] ?? o).body, cur: o.body, throttle: o.phase === 'tumble' ? 0 : 0.5, air: o.phase === 'flying' && !o.ground, wheels: o.wheels })) });
    pointAt();
  };

  /** What marks the way: the gates of a course, or the ring and pillar of a mission. */
  const gateAndMark = (s: FlightState) => {
    const goal = goalHere(s);
    const step = s.story && missionOf(s.story.id).steps.at(-1);
    const blast = step?.do === 'blast' ? { blast: { p: step.at, rock: step.rock, on: fulfilled(s.story!) || (stepOf(s.story!)?.do === 'blast' && s.story!.count > 0) } } : {};
    const lit = s.story ? missionOf(s.story.id).steps.slice(0, s.story.step).flatMap((x) => (x.spark && 'zone' in x ? [x.zone.p] : [])) : [];
    return { ...blast, lit, mark: goal?.gate ? null : goal, ...(hasCourse(s) ? { gate: s.gates.length } : goal?.gate ? { gate: s.story!.count } : {}) };
  };
  /** Where the mission wants the aircraft now. */
  const goalHere = (s: FlightState) => (s.story && s.phase !== 'finished' && !after ? goalOf(s.story, s, siteOf(s)) : null);
  const pointAt = () => {
    const goal = nextGate(shown()) ?? goalHere(shown());
    const on = goal && renderer?.where(goal.p);
    const out = on && (!on.ahead || Math.abs(on.x) > 0.94 || Math.abs(on.y) > 0.9);
    pointer.hidden = !out;
    if (!out) return;
    // Behind the camera the shorter way round counts, so the arrow sits at the side.
    const [x, y] = on.ahead ? [on.x, on.y] : [on.x >= 0 ? 1 : -1, Math.max(-0.5, Math.min(0.5, on.y))];
    // At the top it stays below the task of a mission.
    const k = 1 / Math.max(Math.abs(x) / 0.86, Math.abs(y) / (state.story && y > 0 ? 0.3 : 0.72));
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
    const deck = onTarget(state) ? t('hud.deck', { far: Math.round(offTarget(state)) }) : '';
    const still = t(overWater(siteOf(state), ...state.body.p) ? 'hud.afloat' : 'hud.ground');
    if (lying(state)) return t('hud.belly');
    if (state.ground && length(state.body.v) < 1) return deck ? `${deck}. ${still}` : still;
    if (deck) return deck;
    const place = siteOf(state);
    const air = airOf(state.body, airAt(place, state.weather, state.body.p, state.clock * DT, state.seed));
    // While the thrust carries it, the wing need not.
    return !state.ground && !rotors() && state.tilt < 0.5 && stalled(planeOf(state.plane), air.attack) > 0.3 ? t('hud.stall') : '';
  };
  const put = (el: HTMLElement, text: string) => {
    if (el.textContent !== text) el.textContent = text;
  };
  /** "Loop: 16 points (figure 10, height kept 3, direction kept 3)" */
  const figureText = (f: Figure): string => {
    const why = REASONS.flatMap((k) => f.points.filter(([w]) => w === k)).map(([w, n]) => t(`reason.${w}`, { points: n > 0 ? n : `−${-n}` }));
    return `${t('figure.line', { name: t(`figure.${f.kind}`), points: worth(f) })} (${why.join(', ')})`;
  };
  /** The task of a mission: its number and distance, the time that is left, and what is to be done. */
  const renderTask = () => {
    const texts = inStory(state) && state.phase !== 'finished' ? words() : null;
    const line = taskText();
    taskEl.hidden = !line;
    stage.classList.toggle('has-task', texts !== null);
    if (!texts || !inStory(state)) return;
    put(taskEl, line);
    gateEl.hidden = false;
    put(gateEl, stepLine(state, texts));
    const left = leftOf(state);
    clockEl.hidden = left === null;
    if (left !== null) put(clockEl, filled(texts.say.left, { time: formatTime(left) }));
  };
  const renderHud = () => {
    put(speedEl, t('hud.speed', { value: Math.round(length(state.body.v) * 3.6) }));
    put(heightEl, t('hud.height', { value: Math.round(heightOf(state)) }));
    const device = deviceNow();
    deviceBtn.hidden = !device;
    if (device) put(deviceBtn, t(`device.${device}`));
    const grab = loadNow();
    loadBtn.hidden = !grab;
    if (grab) put(loadBtn, t(`load.${grab}`));
    const reel = ropeNow();
    ropeBtn.hidden = !reel;
    // With the rope out the middle of the lower edge belongs to what hangs on it.
    stage.classList.toggle('has-rope', reel === 'up');
    if (reel) put(ropeBtn, t(`rope.${reel}`));
    const way = gearNow();
    gearBtn.hidden = !way;
    if (way) put(gearBtn, t(`gear.${way}`));
    const { tank, hover, gear } = specOf(state);
    // Up is how one flies; then the button says enough.
    gearEl.hidden = !gear || state.wheels <= 0;
    if (gear) put(gearEl, t(state.wheels >= 1 ? 'hud.gear.down' : 'hud.gear.moving'));
    tankEl.hidden = !tank;
    if (tank) put(tankEl, t('hud.tank', { value: Math.round(state.load * 100) }));
    // With little throttle it does not get on to forward flight: the motor carries it and it sinks.
    const hovers = rotors() ? state.assist !== 'manual' : hover !== undefined && (state.on || (state.tilt > 0 && climbOf(lever) < 0));
    leverEl.classList.toggle('is-hover', hovers);
    if (hovers) put(throttleEl, t(climbOf(lever) > 0 ? 'hud.up' : climbOf(lever) < 0 ? 'hud.down' : 'hud.holding'));
    else put(throttleEl, lever <= 0 ? t('hud.motorOff') : t('hud.throttle', { value: Math.max(1, Math.round(lever * 100)) }));
    const gate = nextGate(state);
    const count = siteOf(state).course.length;
    gateEl.hidden = !gate;
    clockEl.hidden = state.mode === 'free' || state.mode === 'story';
    placeEl.hidden = state.mode !== 'race';
    if (state.mode === 'race') put(placeEl, t('hud.place', { place: ranking(state).indexOf(0) + 1, count: state.rivals.length + 1 }));
    pointsEl.hidden = state.mode !== 'stunt';
    if (state.mode === 'stunt') {
      put(pointsEl, t('hud.points', { points: total(state.figures) }));
      put(clockEl, t('hud.left', { time: formatTime(STUNT_TICKS - state.clock + HZ - 1) }));
    }
    renderTask();
    const latest = state.figures[state.figures.length - 1];
    const fresh = latest !== undefined && state.phase !== 'finished' && state.clock - latest.at < FIGURE_SECONDS * HZ;
    figureEl.hidden = !fresh;
    if (fresh) put(figureEl, figureText(latest));
    if (gate) put(gateEl, t('hud.gate', { gate: state.gates.length + 1, count, far: Math.round(length(sub(gate.p, state.body.p))) }));
    if (hasCourse(state)) put(clockEl, t('hud.time', { time: formatTime(hasFinished(state) ? timeOf(state) : state.clock) }));
    // What the button has just changed is written out for a moment.
    helpEl.hidden = helpFrom === null || state.phase === 'finished' || state.tick < helpFrom || state.tick - helpFrom > HELP_SECONDS * HZ;
    if (!helpEl.hidden) put(helpEl, helpName());
    const text = notice();
    put(noticeEl, text);
    noticeEl.hidden = !text;
    showSticks();
  };
  const renderTools = () => {
    cameraBtn.textContent = t('button.view', { name: t(`camera.${camera}`) });
    viewIcon.setAttribute('aria-label', cameraBtn.textContent);
    viewIcon.title = cameraBtn.textContent;
    helpBtn.textContent = helpName();
    // While the panel over the picture offers it, it is not shown twice.
    helpBtn.hidden = state.phase === 'finished' || state.phase === 'ready' || paused;
    qualityBtn.textContent = t('button.quality', { name: t(`quality.${quality}`) });
    soundBtn.textContent = t('button.sound', { name: t(`sound.${soundLevel}`) });
    pauseIcon.hidden = !canPause() || paused;
    helpIcon.hidden = helpBtn.hidden;
    helpIcon.setAttribute('aria-label', helpName());
    helpIcon.title = helpName();
    helpIcon.replaceChildren(helpPicture(state.assist));
  };
  let overlayKey = '';
  const upright = () => touch && stage.clientHeight > stage.clientWidth;
  const help = () => h('p', { class: 'wp-rcf__help', 'data-testid': 'help' }, t(`${touch ? 'ready.touch' : 'ready.keys'}${rotors() ? '.rotor' : ''}`), upright() ? h('strong', {}, ` ${t('ready.turn')}`) : null);
  const count = () => (resumeIn > 0 ? Math.ceil(resumeIn) : state.phase === 'held' && state.timer > HZ / 2 && (state.mishaps === 0 || state.timer > HOLD) ? Math.ceil(state.timer / HZ) : 0);
  const bannerText = () => (state.mode === 'story' ? (words()?.say[state.story?.out ? 'late' : 'won'] ?? '') : state.mode === 'race' ? t('finished.place', { place: ranking(state).indexOf(0) + 1, count: state.rivals.length + 1 }) : state.mode === 'stunt' ? t('finished.points', { points: total(state.figures) }) : formatClock(timeOf(state)));
  /** A mission has ended by itself: fulfilled, or its time is up. */
  const told = () => (inStory(state) && (fulfilled(state.story) || state.story.out) ? words() : null);
  /** What the client says, and how it goes on. */
  const tellEnd = (texts: StoryTexts): HTMLElement[] => {
    const { id } = state.story!;
    const won = fulfilled(state.story!);
    const all = won && progress.now().done.length >= MISSION_IDS.length;
    const about = won ? texts.missions[id].done : easedFor(progress.now(), id) ? texts.say.lateEased : texts.say.lateAbout;
    return [h('p', { 'data-testid': 'mission-end' }, about), ...(all ? [h('p', {}, texts.say.all)] : []), ...(unsaved ? [h('p', { role: 'alert' }, texts.say.unsaved)] : [])];
  };
  /** Leads to the page of the next mission, where it is explained; it does not begin by itself. */
  const nextButton = (texts: StoryTexts): HTMLElement | null => {
    const now = state.story!.id;
    const id = fulfilled(state.story!) ? MISSION_IDS[MISSION_IDS.indexOf(now) + 1] : undefined;
    if (!id) return null;
    return button('next-mission', filled(texts.say.next, { name: texts.missions[id].title }), () => {
      setup = { ...setupOf(state, setup), mission: id };
      context.preferences?.set('setup', setup);
      toMenu('mission-about');
    }, 'wp-rcf__primary');
  };
  const toMenu = (at = 'start') => {
    full.leave();
    show(flightWith(state.seed, setup), { menu: true });
    context.requestSave();
    menu.querySelector<HTMLElement>('[data-testid="start"]')?.focus({ preventScroll: at !== 'start' });
    if (at !== 'start') menu.querySelector<HTMLElement>(`[data-testid="${at}"]`)?.scrollIntoView?.({ block: 'center' });
  };
  /** Race: who came when. Stunt flying: every figure with its reasons. */
  const results = (): HTMLElement[] => {
    if (state.mode === 'race' && hasFinished(state)) {
      const world = shown();
      const count = siteOf(state).course.length;
      const list = h('ol', { class: 'wp-rcf__table', 'aria-label': t('finished.table'), 'data-testid': 'table' });
      // The player's part comes from the saved flight: behind the results the aircraft only circles.
      const all = { ...world, gates: state.gates };
      for (const i of ranking(all)) {
        const f = i === 0 ? state : world.rivals[i - 1]!;
        const done = f.gates.length === count;
        list.append(h('li', i === 0 ? { class: 'is-you' } : {}, `${i === 0 ? t('finished.you') : t('finished.pilot', { n: i })}: ${done ? formatClock(f.gates[count - 1]!) : t('finished.flying', { gate: f.gates.length + 1 })}`));
      }
      return [h('p', { class: 'wp-rcf__time', 'data-testid': 'result-place' }, bannerText()), list];
    }
    if (state.mode !== 'stunt') return [];
    if (!state.figures.length) return [h('p', {}, t('finished.none'))];
    const list = h('ol', { class: 'wp-rcf__table', 'aria-label': t('finished.figures'), tabindex: '0', 'data-testid': 'figures' });
    for (const f of state.figures) list.append(h('li', {}, figureText(f)));
    return [h('p', { class: 'wp-rcf__time' }, bannerText()), ...(bestBefore === null ? [] : [h('p', {}, `${t(`class.${classOf(state.plane)}`)}: ${t('finished.before', { points: bestBefore })}`)]), list];
  };
  /** First lines of the results. */
  const outcome = (): (string | HTMLElement)[] => {
    if (state.mode === 'free' || state.mode === 'story') return [t('finished.time', { time: formatTime(state.tick) }), h('br', {})];
    if (state.mode === 'stunt') return [];
    if (!hasFinished(state)) return [t('finished.gates', { gate: state.gates.length, count: siteOf(state).course.length }), h('br', {})];
    const time = timeOf(state);
    const than = bestBefore === null ? t('finished.first') : t(time < bestBefore ? 'finished.faster' : 'finished.slower', { time: formatClock(bestBefore) });
    return [h('strong', { class: 'wp-rcf__time' }, t('finished.clock', { time: formatClock(time) })), h('br', {}), than, h('br', {})];
  };
  /** What is to be done now, if this is a mission. */
  const taskText = (): string => {
    const texts = words();
    return texts && inStory(state) && state.phase !== 'finished' ? taskLine(state, texts, names) : '';
  };
  /** Which mission this is, before the start and in the pause. */
  const order = () => {
    const texts = words();
    return texts && state.story ? h('p', { 'data-testid': 'order' }, h('strong', {}, texts.missions[state.story.id].title), ` · ${taskText()}`) : null;
  };
  const renderOverlay = () => {
    if (inMenu) return;
    const key = [state.phase, after !== null && circled < BANNER_SECONDS, after?.rivals.map((r) => r.gates.length).join(), paused, restored, count(), upright(), full.active, touch, webglFailed, state.assist, inverted, state.story?.step, words() !== null, unsaved].join('|');
    if (key === overlayKey) return;
    overlayKey = key;
    // Which button had the focus before the overlay is drawn anew.
    const had = overlay.contains(document.activeElement) ? document.activeElement?.getAttribute('data-testid') : null;
    const focus = overlay.querySelector('[data-testid="banner"]') ? 'again' : had;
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
      overlay.append(h('div', { class: 'wp-rcf__count wp-rcf__banner', 'data-testid': 'banner' }, bannerText()));
      return;
    }
    if (state.phase === 'finished') {
      if (after) overlay.classList.add('is-aside');
      const texts = told();
      const next = texts && nextButton(texts);
      panel(
        texts ? texts.say[state.story!.out ? 'late' : 'won'] : t(hasFinished(state) ? 'finished.course' : 'finished.title'),
        ...(texts ? tellEnd(texts) : results()),
        h('p', { 'data-testid': 'result' }, ...outcome(), t('finished.landings', { count: state.landings }), h('br', {}), t('finished.mishaps', { count: state.mishaps })),
        h('div', { class: 'wp-rcf__tools' }, next, button('again', t('finished.again'), () => {
          show(flightWith((state.seed + 1) >>> 0, setupOf(state, setup)), { menu: false });
          takeOff();
        }, next ? undefined : 'wp-rcf__primary'), button('to-menu', texts?.say.missions ?? t('finished.menu'), () => toMenu()))
      );
      // When the results take the banner's place, the keyboard goes on from there. A redrawn table leaves the focus where it was.
      if (after && focus) overlay.querySelector<HTMLElement>(`[data-testid="${focus}"]`)?.focus();
      return;
    }
    if (paused)
      return panel(
        t('paused.title'),
        restored ? h('p', {}, t('paused.restored')) : null,
        order(),
        h('div', { class: 'wp-rcf__tools' }, button('continue-flight', t('paused.continue'), () => unpause(), 'wp-rcf__primary'), button('end-flight', t('paused.end'), () => finish())),
        controls(),
        help()
      );
    if (state.phase === 'ready') return panel(t('ready.title'), button('throw', t(rotors() ? 'ready.lift' : 'ready.throw'), () => throwIt(), 'wp-rcf__primary'), order(), controls(), help());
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
  /** Another aircraft has taken over: a new picture, and its name. */
  const takeOver = () => {
    clearHeld();
    audio.setScene(state.place, state.plane);
    ensureRenderer();
    renderer?.cut();
    overlayKey = '';
    const texts = words();
    if (texts) announce(live, filled(texts.say.crew, { name: t(`plane.${state.plane}`) }));
    renderTools();
  };
  /** A step of the mission is done, or a load came down beside its ring: heard, too. */
  const tellStep = (before: FlightState) => {
    const texts = words();
    if (!texts || !inStory(state) || !before.story) return;
    if (state.story.step > before.story.step) {
      announce(live, `${texts.say.stepDone} ${taskText()}`);
      sinceSave = SAVE_EVERY;
    } else if (state.story.astray > 0 && before.story.astray === 0) announce(live, texts.say.astray);
  };
  const advance = () => {
    if (after) {
      prev = after.body;
      prevLoads = after;
      prevRivals = after.rivals;
      after = circle(after);
      circled += DT;
      return;
    }
    const before = state;
    prev = before.body;
    prevLoads = before;
    prevRivals = before.rivals;
    sticks = readSticks();
    state = step(state, sticks);
    audio.play(soundsBetween(before, state, ears()));
    // Set back after a crash: a jump, not a flight there.
    if (length(sub(state.body.p, before.body.p)) > 2) {
      prev = state.body;
      renderer?.cut();
      lever = state.throttle;
    }
    if (state.phase === 'flying' && before.phase === 'held') announce(live, [t('announce.flying'), taskText()].filter(Boolean).join('. '));
    if (state.phase === 'tumble' && before.phase !== 'tumble' && state.lastCrash) announce(live, t(`crash.${state.lastCrash}`));
    if (state.landings > before.landings) announce(live, onTarget(state) ? t('announce.deck', { far: Math.round(offTarget(state)) }) : t('announce.landed'));
    if (state.figures.length > before.figures.length) {
      const f = state.figures[state.figures.length - 1]!;
      announce(live, t('announce.figure', { name: t(`figure.${f.kind}`), points: worth(f) }));
      sinceSave = SAVE_EVERY;
    }
    if (state.phase === 'finished') return arrive();
    if (state.plane !== before.plane) takeOver();
    else tellStep(before);
    if (state.gates.length > before.gates.length) {
      announce(live, t('announce.gate', { gate: state.gates.length, count: siteOf(state).course.length }));
      sinceSave = SAVE_EVERY;
    }
    if (state.returning && !before.returning) announce(live, t('hud.returning'));
    if (++sinceSave >= SAVE_EVERY || state.mishaps > before.mishaps || state.landings > before.landings) {
      sinceSave = 0;
      context.requestSave();
    }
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
    auto.frame(dt);
    if (resumeIn === 0) audio.update(frameOf(shown(), pull(shown()), ears()));
    renderHud();
    renderTools();
    renderOverlay();
    draw();
    if (shouldRun()) frame = schedule(tick);
    else if (!paused) audio.rest();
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
    small = false;
    fillScreen();
    show(state, { menu: false });
    if (!coarse()) throwIt();
    stage.focus();
  };
  const throwIt = () => {
    if (state.phase !== 'ready' || inMenu) return;
    audio.wake();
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
    audio.rest();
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
    audio.wake();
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
      outcome: state.story && fulfilled(state.story) ? 'won' : 'completed',
      stats: { seconds: Math.floor(state.tick / HZ), landings: state.landings, mishaps: state.mishaps, ...(hasFinished(state) ? { timeMs: Math.round((timeOf(state) * 1000) / HZ) } : {}), ...(hasFinished(state) && state.mode === 'race' ? { place: ranking(state).indexOf(0) + 1, pilots: state.rivals.length + 1 } : {}), ...(state.mode === 'stunt' ? { points: total(state.figures) } : {}) }
    });
  };
  const remember = () => {
    bestBefore = state.mode === 'stunt' ? bestShow(best, state) : bestOf(best, state);
    best = withShow(withTime(best, state), state);
    context.preferences?.set('best', best);
  };
  const lastOf = (s: FlightState) => (s.story ? missionOf(s.story.id).steps.at(-1) : undefined);
  const keepStory = (story: NonNullable<FlightState['story']>) => {
    const noted = progress.note(story);
    if (fulfilled(story)) setup = { ...setup, mission: nextMission(progress.now()) };
    void noted.then((kept) => {
      unsaved = !kept;
      if (!gone && !inMenu) renderOverlay();
    });
  };
  /** Through the last gate, a mission is over, or the two minutes of stunt flying are over. */
  const arrive = () => {
    clearHeld();
    remember();
    // What stands on the ground stays there, and so does what lies in pieces.
    after = state.ground || lastOf(state)?.do === 'crash' ? null : state;
    circled = 0;
    if (state.story) keepStory(state.story);
    announce(live, state.story ? [bannerText(), fulfilled(state.story) ? (words()?.missions[state.story.id].done ?? '') : ''].join('. ') : hasFinished(state) ? `${t('finished.course')}. ${state.mode === 'race' ? `${bannerText()}. ` : ''}${t('finished.clock', { time: formatClock(timeOf(state)) })}` : `${t('finished.title')}. ${bannerText()}`);
    report();
  };
  const finish = () => {
    if (state.phase === 'finished') return;
    audio.rest();
    stop();
    paused = false;
    state = endFlight(state);
    remember();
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
    const letter = steeringKey(e);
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
    } else if (letter === 'm') {
      setSound(soundLevel === 'off' ? louder : 'off');
      e.preventDefault();
    } else if (letter === 'e') {
      useDevice();
      e.preventDefault();
    } else if (letter === 'r') {
      useLoad();
      e.preventDefault();
    } else if (letter === 't') {
      useRope();
      e.preventDefault();
    } else if (letter === 'g') {
      useGear();
      e.preventDefault();
    } else if (letter === 'h') {
      if (state.phase !== 'finished') helpBtn.click();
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
    const k = KEYS[steeringKey(e)];
    if (k) held.delete(k);
  };
  const onBlur = () => clearHeld();
  const onVisibility = () => {
    if (document.hidden) {
      pauseFlight();
      audio.rest();
    } else {
      if (after) audio.wake();
      run();
    }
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
    tellSkill();
    prev = state.body;
    prevLoads = state;
    prevRivals = state.rivals;
    after = null;
    audio.rest();
    audio.setScene(state.place, state.plane);
    circled = 0;
    bestBefore = state.phase !== 'finished' ? null : state.mode === 'stunt' ? bestShow(best, state) : hasFinished(state) ? bestOf(best, state) : null;
    lever = state.throttle;
    sticks = { roll: 0, pitch: 0, yaw: 0, throttle: lever };
    inMenu = o.menu;
    paused = restored = o.restored === true;
    resumeIn = acc = sinceSave = 0;
    overlayKey = '';
    clearHeld();
    if (state.story && !deskTexts()) loadStory();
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
      setup = readSetup({ skill: o.difficulty }, setup);
      show(flightWith(o.seed, setup), { menu: true });
    },
    restore(saved: FlightState) {
      const next = isValidState(saved) ? clone(saved) : newFlight({ seed: 1 });
      if (next.phase === 'ready') setup = setupOf(next, setup);
      show(next, { menu: next.phase === 'ready', restored: next.phase !== 'ready' && next.phase !== 'finished' });
    },
    serialize: () => clone(state),
    pause: pauseFlight,
    resume() {
      // The player continues a paused flight; nothing moves by itself.
      renderAll();
    },
    reset() {
      show(flightWith(state.seed, setupOf(state, setup)), { menu: true });
      context.requestSave();
    },
    dispose() {
      gone = true;
      stop();
      full.dispose();
      observer?.disconnect();
      root.removeEventListener('keydown', onKeyDown);
      root.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('gamepaddisconnected', onPadGone);
      document.removeEventListener('visibilitychange', onVisibility);
      audio.dispose();
      renderer?.dispose();
      renderer = null;
      clear(root);
    }
  };
}
