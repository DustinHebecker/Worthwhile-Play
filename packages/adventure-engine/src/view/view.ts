import './styles.css';
import type { GameContext, GameInstance, NewGameOptions } from '@wp/game-core';
import { announce, clear, h, shortcutKey } from '@wp/ui';
import type { Compiled, CompiledObject, CompiledRoom } from '../compile';
import { holds, own } from '../cond';
import { activeDuel, activeGoals, available, HINT_TIERS, initialState, sceneDescription, step } from '../engine';
import { clueKey, duelKey, endingKey, eraKey, goalKey, guiseKey, hintKey, hotspotKey, intentKey, itemKey, lineKey, moveKey, objStateKey, optionKey, sceneKey, wayKey } from '../text';
import { current, granted, inUse, marked as markedFor, normalizeTime, powerRefusal, stateIndex, SUBSTEPS, TICKS } from '../time';
import { POWERS, type Action, type AdventureState, type GameEvent, type Hotspot, type Power, type RoomRun, type Shape } from '../types';
import { shapeElement, svg, VIEW_BOX, type ArtProvider } from './art';
import { createMotion, type Motion, type Near } from './motion';

/** Content texts of one locale: text key → text. */
export type Catalogue = Readonly<Record<string, string>>;

export interface AdventureViewOptions {
  readonly compiled: Compiled;
  readonly art: ArtProvider;
  /** Content texts for a UI locale (already preloaded by the host, ADR 0011). */
  readonly texts: (locale: string) => Catalogue;
  /** Speech output for "read aloud"; `undefined` hides the option (no speech synthesis available). */
  readonly speech?: Speech | undefined;
  /** Timer for the running time of time rooms (default: `setInterval`); tests inject a manual one. */
  readonly clock?: Scheduler | undefined;
}

/** Repeats `tick` every `ms` milliseconds until the returned function is called. */
export interface Scheduler {
  every(ms: number, tick: () => void): () => void;
}

export const intervalScheduler: Scheduler = {
  every(ms, tick) {
    const id = setInterval(tick, ms);
    return () => clearInterval(id);
  }
};

/** How long a beat of a time room takes while its time runs (§ 9.3), unless the room says otherwise. */
export const BEAT_MS = 1600;
/** The player's choice of tempo: as authored, or calmer (every beat takes longer). */
export const TEMPO = { normal: 1, calm: 1.75 } as const;
export type Tempo = keyof typeof TEMPO;

/** Glyphs of the device (§ 6): always shown together with words, never alone. */
export const TIME_GLYPHS: Readonly<Record<Power | 'marked' | 'era', string>> = { marked: '◆', hold: '‖', slow: '◁', hasten: '≫', rewind: '↺', era: '⧖' };
const isMarked = (o: CompiledObject): boolean => POWERS.some((p) => markedFor(o, p));

/** The room in progress as the next action will see it (a save from before time rooms gets its run first). */
function roomNow(c: Compiled, s: AdventureState): { s: AdventureState; run: RoomRun; room: CompiledRoom } | undefined {
  if (c.rooms.size === 0) return undefined;
  let ts = s;
  if (!s.time?.room && c.roomOfScene.has(s.scene)) {
    ts = structuredClone(s);
    normalizeTime(c, ts);
  }
  const cur = current(c, ts);
  return cur ? { s: ts, ...cur } : undefined;
}

/**
 * The ways on of a time room in progress (§ 9.8 T3): every visible place that is not a device target (marked time
 * object) and has *use* or *take*, with the action its button takes — the one that does something now, if any.
 */
export function waysOf(c: Compiled, s: AdventureState, spots: readonly Hotspot[], acts: readonly Action[]): Way[] {
  const now = roomNow(c, s);
  if (!now || s.dialogue) return [];
  const devices = new Set(
    now.room.def.objects.flatMap((def) => {
      const o = c.objects.get(def.id);
      return o && isMarked(o) ? [def.hs] : [];
    })
  );
  return spots.flatMap((hs): Way[] => {
    if (devices.has(hs.id)) return [];
    const offered = (['use', 'take'] as const).flatMap((a): Action[] => (acts.some((b) => b.a === a && 'hs' in b && b.hs === hs.id) ? [{ a, hs: hs.id }] : []));
    const open = offered.find((a) => effective(c, s, a));
    if (!open) {
      // Something you carry that does its work here: one tap as well, while time runs there is none for a menu.
      const item = s.items.find((x) => hs.items?.[x] !== undefined && effective(c, s, { a: 'useItem', item: x, hs: hs.id }));
      if (item !== undefined) return [{ hs, action: { a: 'useItem', item, hs: hs.id }, open: true, exit: false }];
    }
    const action = open ?? offered[0];
    if (!action) return [];
    const exit = (hs.on?.[action.a as 'use' | 'take'] ?? []).some((r) => (r.then ?? []).some((e) => 'go' in e || 'travelEra' in e));
    return [{ hs, action, open: open !== undefined, exit }];
  });
}

/**
 * Where a label of a place sits on the picture, as CSS offsets of the picture box: on its top edge (an effect on
 * an object) or on its middle (a way on: a sign on the place it names); centred on it — or aligned with its
 * outer edge near the picture's sides, so the label stays inside the picture.
 */
export function anchorAt(shape: Shape, ySide: 'top' | 'middle'): Record<string, string> {
  const b = shapeBox(shape);
  const top = pct((ySide === 'top' ? b.y : b.y + b.h / 2) / VIEW_H);
  const cx = (b.x + b.w / 2) / VIEW_W;
  if (cx < 0.2) return { top, left: pct(b.x / VIEW_W), '--wp-adv-tx': '0%' };
  if (cx > 0.8) return { top, right: pct(1 - (b.x + b.w) / VIEW_W), '--wp-adv-tx': '0%' };
  return { top, left: pct(cx), '--wp-adv-tx': '-50%' };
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

/** Smallest touch target (CSS px) and the widest the picture ever needs to be for it (110 scene units ≥ 44 px). */
const TOUCH_PX = 44;
const MAX_STAGE_PX = 640;

/**
 * The narrowest the picture may get so every place on it stays a 44 px target (§ 6): a scene whose places are all
 * large fits a phone's width without panning (owner playtest 2026-12-08: the lab's shutter was off screen);
 * at most 640 px, the width that the checker's 110-unit minimum needs.
 */
export function stageMinWidth(spots: readonly Hotspot[]): number {
  const side = Math.min(...spots.map((hs) => Math.min(shapeBox(hs.shape).w, shapeBox(hs.shape).h)));
  return Number.isFinite(side) ? Math.min(MAX_STAGE_PX, Math.ceil((TOUCH_PX * VIEW_W) / Math.max(side, 1))) : 0;
}

/** A box on screen (CSS px), as `getBoundingClientRect` gives it. */
export interface ScreenBox {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/**
 * Where a popover's border box must sit, relative to its picture, to lie fully inside it — or `null` when it does
 * already (or nothing is laid out). Too wide or too tall a popover keeps its start edge at the picture's start.
 */
export function fitInto(p: ScreenBox, box: ScreenBox): { left: number; top: number } | null {
  if (p.width === 0 || box.width === 0) return null;
  const clamp = (v: number, size: number, room: number): number => Math.max(0, Math.min(v, room - size));
  const left = clamp(p.left - box.left, p.width, box.width);
  const top = clamp(p.top - box.top, p.height, box.height);
  return Math.abs(left - (p.left - box.left)) < 0.5 && Math.abs(top - (p.top - box.top)) < 0.5 ? null : { left, top };
}

/** Whether two boxes overlap, or come closer than `gap` (CSS px; touching edges do not count without a gap). */
export function boxesOverlap(a: ScreenBox, b: ScreenBox, gap = 0): boolean {
  return a.left < b.left + b.width + gap - 0.5 && b.left < a.left + a.width + gap - 0.5 && a.top < b.top + b.height + gap - 0.5 && b.top < a.top + a.height + gap - 0.5;
}

/** The free distance between two boxes (0 when they touch or overlap). */
function boxGap(a: ScreenBox, b: ScreenBox): number {
  const dx = Math.max(0, b.left - (a.left + a.width), a.left - (b.left + b.width));
  const dy = Math.max(0, b.top - (a.top + a.height), a.top - (b.top + b.height));
  return Math.hypot(dx, dy);
}

/** Whether a point (scene units) lies in a place's shape. */
function inShape(shape: Shape, x: number, y: number): boolean {
  if (!('points' in shape)) return x >= shape.x && x <= shape.x + shape.w && y >= shape.y && y <= shape.y + shape.h;
  let inside = false;
  const p = shape.points;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, yi] = p[i] as readonly [number, number];
    const [xj, yj] = p[j] as readonly [number, number];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Room kept between a way's button and what it must not cover, and the picture's edge (CSS px). */
const WAY_GAP = 4;
/** Clearance beyond which one spot is as good as another: then the one nearest the place's middle wins. */
const WAY_CLEAR = 24;

/**
 * Where a way's button may sit on the picture (§ 9.8 T3, phone review): its middle on a point of its own place,
 * fully inside the picture, and clear of every obstacle (the boxes of marked time objects, their ◆, the other
 * ways). Of the spots that fit, the one furthest from the obstacles wins (up to `WAY_CLEAR`), then the one nearest
 * the place's middle. Offsets of the button's border box from the picture's top-left (CSS px), or `null` when no
 * spot fits — the button then goes to the row of ways below the picture.
 */
export function wayPosition(
  shape: Shape,
  scale: number,
  size: { readonly width: number; readonly height: number },
  obstacles: readonly ScreenBox[],
  picture: { readonly width: number; readonly height: number }
): { left: number; top: number } | null {
  const b = shapeBox(shape);
  if (scale <= 0 || size.width + 2 * WAY_GAP > picture.width || size.height + 2 * WAY_GAP > picture.height) return null;
  const place: ScreenBox = { left: b.x * scale, top: b.y * scale, width: b.w * scale, height: b.h * scale };
  const mid = { x: place.left + place.width / 2, y: place.top + place.height / 2 };
  const clamp = (v: number, room: number): number => Math.max(WAY_GAP, Math.min(v, room - WAY_GAP));
  let best: { left: number; top: number; clear: number; far: number } | null = null;
  const steps = 12;
  for (let i = 0; i <= steps; i++)
    for (let j = 0; j <= steps; j++) {
      const x = b.x + (b.w * i) / steps;
      const y = b.y + (b.h * j) / steps;
      if (!inShape(shape, x, y)) continue;
      const left = clamp(x * scale - size.width / 2, picture.width - size.width);
      const top = clamp(y * scale - size.height / 2, picture.height - size.height);
      const box: ScreenBox = { left, top, width: size.width, height: size.height };
      // Clamped into the picture, the button must still sit on its place.
      if (!boxesOverlap(box, place) || obstacles.some((o) => boxesOverlap(box, o, WAY_GAP))) continue;
      const clear = Math.min(WAY_CLEAR, ...obstacles.map((o) => boxGap(box, o)));
      const far = Math.hypot(left + size.width / 2 - mid.x, top + size.height / 2 - mid.y);
      if (!best || clear > best.clear + 0.5 || (Math.abs(clear - best.clear) <= 0.5 && far < best.far - 0.5)) best = { left, top, clear, far };
    }
  return best ? { left: Math.round(best.left), top: Math.round(best.top) } : null;
}

/** Pictures narrower than this (CSS px) open a place's actions as a sheet below the picture, not on it. */
export const SHEET_BELOW_PX = 560;
/** Whether a picture this wide opens a place's actions as a sheet (0: not laid out — the popover on the picture). */
export const opensAsSheet = (pictureWidth: number): boolean => pictureWidth > 0 && pictureWidth < SHEET_BELOW_PX;

/**
 * Which side of the picture the sheet goes (viewport CSS px): below, unless the target and the sheet together
 * would not fit the viewport that way while they would fit better with the sheet above — so the target and its
 * state stay in view while the player chooses.
 */
export function sheetSide(target: { top: number; bottom: number }, picture: { top: number; bottom: number }, sheetHeight: number, viewportHeight: number): 'below' | 'above' {
  const below = picture.bottom - target.top + sheetHeight;
  const above = target.bottom - picture.top + sheetHeight;
  return below > viewportHeight && above < below ? 'above' : 'below';
}

/** The picture edge nearest to a place: where a way out of the scene sits, as a compact arrow (§ 9.8 T3). */
export type Edge = 'left' | 'right' | 'top' | 'bottom';
export function nearestEdge(shape: Shape): Edge {
  const b = shapeBox(shape);
  const cx = (b.x + b.w / 2) / VIEW_W;
  const cy = (b.y + b.h / 2) / VIEW_H;
  const d: [Edge, number][] = [['left', cx], ['right', 1 - cx], ['top', cy], ['bottom', 1 - cy]];
  return d.reduce((best, x) => (x[1] < best[1] ? x : best))[0];
}

/** Offsets of an exit's arrow button on its edge, at the height (or across the width) of its place. */
export function edgeAnchor(shape: Shape, edge: Edge): Record<string, string> {
  const b = shapeBox(shape);
  const along = edge === 'left' || edge === 'right' ? { top: pct((b.y + b.h / 2) / VIEW_H) } : { left: pct((b.x + b.w / 2) / VIEW_W) };
  return { ...along, [edge]: '0.375rem', '--wp-adv-tx': edge === 'top' || edge === 'bottom' ? '-50%' : '0%' };
}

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
/** The places of a scene the player can act on now (a hotspot with at least one action offered). */
const spotsOf = (c: Compiled, s: AdventureState, acts: readonly Action[]): Hotspot[] =>
  (c.scenes.get(s.scene)?.hotspots ?? []).filter((hs) => acts.some((a) => 'hs' in a && a.hs === hs.id));
const same = (a: Action, b: Action): boolean => JSON.stringify(a) === JSON.stringify(b);

/** What an action leaves behind in the story and the room run (beats, log and counters aside). */
const footprint = (s: AdventureState): string =>
  JSON.stringify([s.scene, s.flags, s.items, s.used, s.clues, s.time?.stages ?? {}, s.time?.room?.objects ?? null, s.time?.room?.effects ?? null]);

/**
 * Whether an action does something at this moment (§ 9.8 T3): the way through a fan is open only while crawling gets
 * you further. Pure: tried with the engine on a copy whose hands are free.
 */
export function effective(c: Compiled, s: AdventureState, action: Action): boolean {
  const run = s.time?.room;
  const free = run && run.busy > 0 ? { ...s, time: { ...s.time, stages: s.time?.stages ?? {}, room: { ...run, busy: 0 } } } : s;
  const r = step(c, free, action);
  return r.out.ok && footprint(r.state) !== footprint(free);
}

/** A way on in a time room (§ 9.8 T3): a place's action shown on the picture, open when it does something now. */
export interface Way {
  readonly hs: Hotspot;
  readonly action: Action;
  readonly open: boolean;
  /** It leaves the scene (a rule of its verb goes or travels elsewhere): shown as an arrow at the picture's edge. */
  readonly exit: boolean;
}

/** The first-time tips of a time room, in order (§ 9.8 T3). */
export const COACH_STEPS = ['flow', 'power', 'way'] as const;
export type CoachStep = (typeof COACH_STEPS)[number];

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
  /** The running time of a room (§ 9.3): how to stop it (null: it stands still), and its tempo (presentation only). */
  let clockStop: (() => void) | null = null;
  let tempo: Tempo = 'normal';
  const clock = options.clock ?? intervalScheduler;
  /** The player moves time step by step: acting does not start it. */
  let stepwise = false;
  /** What the hands do next, once they are free (a way on tapped while they were busy). */
  let queued: Action | null = null;
  /** A finger or button is down on the page: time waits for the tap to finish, so no tap is lost or late. */
  let pressing = false;
  /** The gliding picture of the current time room, what it shows, when the last tick was, and where things came from. */
  let motion: { scene: string; view: Motion; shown: string } | null = null;
  let tickAt = 0;
  let frameAt = 0;
  let frame = 0;
  const cameFrom = new Map<string, number>();
  /** What the last full drawing depended on (a tick redraws only the picture and some words otherwise). */
  let drawn = '';
  /** Ways on that the last action opened (highlighted once, § 9.8 T3). */
  let freshWays: string[] = [];
  /** First-time tips: the ones done or skipped, and whether the player switched them off (presentation only). */
  const coachDone = new Set<CoachStep>();
  let coachOff = false;
  /** The width of the picture as last laid out (CSS px; 0 before any layout): a narrow one opens sheets. */
  let pictureWidth = 0;
  /** The ways of the states asked for (the view asks several times per render and action). */
  const waysMemo = new WeakMap<AdventureState, Way[]>();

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
  /** A button; `attrs['data-focus']` names where the focus returns after a press (default: the button itself). */
  const button = (label: string, key: string, onclick: () => void, attrs: Record<string, string | boolean | undefined> = {}): HTMLButtonElement => {
    const focus = typeof attrs['data-focus'] === 'string' ? attrs['data-focus'] : key;
    return h('button', { type: 'button', class: 'wp-adv__btn', 'data-testid': key, 'data-focus': key, onclick: () => (keepFocus(focus), onclick()), ...attrs }, label);
  };

  const say = (texts: readonly string[]): void => {
    const message = texts.join(' ');
    if (message === '') return;
    announce(live, message);
    if (readAloud && speech && !paused) speech.speak(message, t.locale);
  };

  // ── Acting ────────────────────────────────────────────────────────────────────────────────────

  function act(action: Action, fromClock = false): void {
    if (!state || paused) return;
    const physical = action.a === 'take' || action.a === 'use' || action.a === 'useItem';
    const run = state.time?.room;
    if (physical && run && run.busy > 0 && !stepwise && !waysNow(state).some((w) => w.exit && same(w.action, action))) {
      // One thing after the other: it comes next, as soon as the hands are free. (Leaving needs no waiting.)
      queued = action;
      menuFor = null;
      if (!clockStop) startClock();
      render();
      return;
    }
    // Restarting the room, and moving time by hand, stop the running time.
    if (action.a === 'resetRoom' || action.a === 'wait') stopClock();
    const before = state;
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
    if (fromClock) noteMoves(before, r.state);
    else cameFrom.clear();
    freshWays = [];
    // A clock beat with nothing to say keeps the last outcome readable.
    if (!fromClock || r.out.text.length > 0) lastText = r.out.text.map(text);
    // A time action the engine has nothing to say about still gets a line, so the old outcome does not linger.
    if (!fromClock && r.out.text.length === 0) {
      const did = timeLine(action, r.state);
      if (did) lastText = [did];
    }
    if (!fromClock && action.a !== 'resetRoom') lastText.push(...roomChanges(before, r.state, 'hs' in action ? action.hs : null));
    onEvents(r.out.events);
    coachSeen(action, before);
    // A solved or failed stage, and leaving the room, stop the clock (a room is paused on entry, § 9.3).
    if (r.out.events.some((e) => e.type === 'room' || e.type === 'moved')) stopClock();
    // Doing something with your hands takes time, so time runs from there on (unless the player moves it by hand).
    else if (physical && run && !stepwise && !clockStop && state.time?.room) startClock();
    // After an action on a place, its menu closes; from the list, the keyboard focus returns to the place (if
    // still there). From the picture, the focus stays put: moving it to the list would scroll the page away.
    if ('hs' in action) {
      if (menuFor !== null) {
        if (menuAt === 'list') keepFocus(`hs-${action.hs}`);
        else focusKey = null;
      }
      menuFor = null;
    }
    // A power or a release chosen on the picture closes its popover, so the picture shows what it did.
    if ((action.a === 'power' || action.a === 'release') && menuAt === 'picture') {
      menuFor = null;
      focusKey = null;
    }
    marked = marked.filter((m) => state?.clues.includes(m));
    context.requestSave();
    render();
    say(lastText);
  }

  /** "Beat 4: you hold the near fan." — the interface line of a silent wait, lasting power or release. */
  function timeLine(action: Action, s: AdventureState): string | undefined {
    const run = roomNow(c, s)?.run;
    if (!run) return undefined;
    const beat = Math.floor(run.ticks / TICKS);
    if (action.a === 'wait') return t('adv.time.did.wait', { beat });
    const kind = action.a === 'release' ? 'release' : action.a === 'power' ? action.power : undefined;
    const o = kind && 'obj' in action ? c.objects.get(action.obj) : undefined;
    return kind && o ? t(`adv.time.did.${kind}`, { beat, obj: hotspotName(o.def.hs) }) : undefined;
  }

  /** The ways on of a state (memoized for the state object: renders ask several times). */
  function waysNow(s: AdventureState): Way[] {
    const known = waysMemo.get(s);
    if (known) return known;
    const acts = available(c, s);
    const list = waysOf(c, s, spotsOf(c, s, acts), acts);
    waysMemo.set(s, list);
    return list;
  }

  /**
   * What a player's action changed in the room, in one short line each (§ 9.8 T3): the objects whose state
   * changed ("Near fan – gap at the floor"), and the ways on it opened ("Now possible: Way through the duct").
   * The time object on the place the player acted on (`acted`) is always reported, changed or not: when the room
   * undid what the action did (the duct's draft pushes you back to where you were), its state in words is the
   * feedback, every time. Nothing when the action left the room or the room was restarted.
   */
  function roomChanges(before: AdventureState, after: AdventureState, acted: string | null = null): string[] {
    const was = roomNow(c, before);
    const is = roomNow(c, after);
    freshWays = [];
    if (!was || !is || was.run.id !== is.run.id || after.scene !== before.scene || is.run.ticks < was.run.ticks) return [];
    const visible = new Set(spotsOf(c, after, available(c, after)).map((hs) => hs.id));
    const changed = is.room.def.objects.flatMap((def) => {
      const o = c.objects.get(def.id) as CompiledObject;
      const from = stateIndex(o, was.run.objects[def.id] ?? 0);
      const to = stateIndex(o, is.run.objects[def.id] ?? 0);
      if ((from === to && def.hs !== acted) || !visible.has(def.hs)) return [];
      return [t('adv.time.change', { obj: hotspotName(def.hs), state: text(objStateKey(def.id, o.def.states[to] ?? '')) })];
    });
    const open = new Set(waysNow(before).flatMap((w) => (w.open ? [w.hs.id] : [])));
    const opened = waysNow(after).filter((w) => w.open && !open.has(w.hs.id) && !w.exit);
    freshWays = opened.map((w) => w.hs.id);
    const lines = changed.length > 0 ? [changed.join(' · ')] : [];
    for (const w of opened) lines.push(t('adv.time.wayOpen', { way: wayLabel(w) }));
    return lines;
  }

  /** A tip is done once the player did what it shows (time running, power, way on), whichever order. */
  function coachSeen(action: Action, before: AdventureState): void {
    if (action.a === 'power' || action.a === 'release') coachDone.add('power');
    if (action.a === 'wait' || action.a === 'tick') coachDone.add('flow');
    if ((action.a === 'use' || action.a === 'take' || action.a === 'useItem') && waysNow(before).some((w) => w.hs.id === action.hs)) coachDone.add('way');
  }

  /**
   * The tip to show now: only in a time room, only until the save has solved its first time-room stage. A tip is
   * also done when the room shows it was (an effect on, time passed) — so a reload does not repeat it.
   */
  function coachStep(s: AdventureState): CoachStep | null {
    const now = roomNow(c, s);
    if (coachOff || !now || s.dialogue || Object.keys(now.s.time?.stages ?? {}).length > 0) return null;
    const shown = (k: CoachStep): boolean => coachDone.has(k) || (k === 'power' && Object.keys(now.run.effects).length > 0) || (k === 'flow' && now.run.ticks > 0);
    return COACH_STEPS.find((k) => !shown(k)) ?? null;
  }

  function onEvents(events: readonly GameEvent[]): void {
    for (const e of events) {
      if (e.type === 'chapter') chapterBreak = e.chapter;
      // Story travel: say the new era first, before what the arrival shows.
      if (e.type === 'era') lastText.unshift(t('adv.era', { era: text(eraKey(e.era)) }));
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

  /**
   * The picture with its ways and badges, and the open place's actions: on a wide picture a popover beside the
   * place; on a narrow one (a phone, `opensAsSheet`) a sheet below the picture, linked to the outlined place, so
   * the place and its state stay visible (phone review of T3).
   */
  function picture(s: AdventureState, spots: readonly Hotspot[], acts: readonly Action[]): HTMLElement[] {
    const scene = c.scenes.get(s.scene);
    const now = s.dialogue ? undefined : roomNow(c, s);
    const tip = coachStep(s);
    const cls = ['wp-adv__picture', reveal ? 'wp-adv__picture--reveal' : '', now ? 'wp-adv__picture--time' : '', tip === 'power' ? 'wp-adv__picture--coach' : ''].filter((x) => x !== '');
    const pic = svg('svg', { viewBox: VIEW_BOX, class: cls.join(' '), role: 'img', 'aria-label': text(sceneDescription(c, s)) });
    if (scene) pic.append(now ? movingPicture(scene, now.s, now.run, now.room) : art.render(scene, s));
    // A tap on the picture beside every place closes an open popover.
    pic.addEventListener('click', () => {
      if (menuFor === null || menuAt !== 'picture') return;
      menuFor = null;
      render();
    });
    for (const hs of spots) {
      const shape = shapeElement(hs.shape);
      const open = menuFor === hs.id && menuAt === 'picture';
      const linked = open && opensAsSheet(pictureWidth);
      const device = now?.room.def.objects.some((def) => def.hs === hs.id && isMarked(c.objects.get(def.id) as CompiledObject)) === true;
      shape.setAttribute('class', ['wp-adv__spot', open ? 'wp-adv__spot--open' : '', linked ? 'wp-adv__spot--linked' : '', device ? 'wp-adv__spot--device' : ''].filter((x) => x !== '').join(' '));
      shape.setAttribute('data-testid', `spot-${hs.id}`);
      // Pointer and touch: a tap opens the place's actions right there on the picture (never acts directly).
      // Keyboard and screen readers use the "things here" list, which offers the same actions.
      shape.setAttribute('aria-hidden', 'true');
      const title = svg('title');
      title.textContent = hotspotName(hs.id);
      shape.append(title);
      shape.addEventListener('click', (event) => {
        event.stopPropagation();
        // In a time room, a tap on a marked thing is the device's button: it acts at once (§ 9.3).
        if (!open && tapDevice(hs)) return;
        const opening = !open;
        menuFor = opening ? hs.id : null;
        menuAt = 'picture';
        cluesFor = null;
        focusKey = null;
        render();
        if (opening) placePopover();
      });
      pic.append(shape);
      const glyph = timeGlyph(s, hs);
      if (glyph) pic.append(glyph);
    }
    const stage = h('div', { class: 'wp-adv__stage' }, pic);
    // In a time room, and in a scene that has to be seen as a whole, the picture is as narrow as its places allow (a way
    // on has its own 44 px button, so only the other places count); elsewhere it keeps the 640 px of § 6, where popovers
    // have room for every verb.
    if (now || scene?.whole) {
      const ways = now ? waysNow(s) : [];
      stage.style.setProperty('inline-size', `max(100%, ${stageMinWidth(spots.filter((x) => !ways.some((w) => w.hs.id === x.id)))}px)`);
    }
    if (now) stage.append(...wayButtons(s, tip === 'way'), ...effectChips(now.run, spots));
    const hs = menuAt === 'picture' && menuFor ? spots.find((x) => x.id === menuFor) : undefined;
    if (!hs) return [stage];
    const pop = menu(s, hs, acts, 'picture');
    if (opensAsSheet(pictureWidth)) {
      pop.classList.replace('wp-adv__menu--pop', 'wp-adv__menu--sheet');
      // The notch points at the place (physical: the picture is never mirrored); refined after layout (fitSheet).
      const b = shapeBox(hs.shape);
      pop.style.setProperty('--wp-adv-notch', pct((b.x + b.w / 2) / VIEW_W));
      return [stage, pop];
    }
    for (const [k, v] of Object.entries(popoverPlacement(hs.shape))) pop.style.setProperty(k, v);
    stage.append(pop);
    return [stage];
  }

  /**
   * The ways on of a time room, on the picture (§ 9.8 T3): always visible, labelled with what they do ("Crawl
   * through"; the place's name when the content gives no label), solid with ▸ when they do something now, dashed
   * (and said so) when not. One the last action made possible pulses once — no badge: possible is not right.
   * A way out of the scene is a compact arrow at the picture's nearest edge, so it covers nothing.
   */
  function wayButtons(s: AdventureState, coach: boolean): HTMLElement[] {
    return waysNow(s).map((w) => {
      const fresh = w.open && freshWays.includes(w.hs.id);
      const edge = w.exit ? nearestEdge(w.hs.shape) : null;
      const cls = ['wp-adv__way', w.open ? 'wp-adv__way--open' : 'wp-adv__way--closed', queued !== null && same(queued, w.action) ? 'wp-adv__way--next' : '', edge ? `wp-adv__way--exit wp-adv__way--${edge}` : '', fresh ? 'wp-adv__way--fresh' : '', coach ? 'wp-adv__coach-target' : ''];
      const b = button('', `way-${w.hs.id}`, () => act(w.action), { class: cls.filter((x) => x !== '').join(' ') });
      // The picture is never mirrored: an exit's arrow points at its edge; the label keeps its own direction.
      const text = queued !== null && same(queued, w.action) ? t('adv.time.queued', { way: wayLabel(w) }) : wayLabel(w);
      const label = h('span', { dir: 'auto', class: 'wp-adv__way-label' }, text);
      // An exit may shrink to its arrow on a narrow picture (compactExits): its label stays its name and tooltip.
      if (edge) {
        b.setAttribute('aria-label', w.open ? text : `${text} (${t('adv.way.closed')})`);
        b.setAttribute('title', text);
      }
      const arrow = (g: string): HTMLElement => h('span', { 'aria-hidden': 'true', class: 'wp-adv__way-arrow' }, g);
      if (edge === 'left' || edge === 'top') b.append(arrow(edge === 'left' ? '←' : '↑'), ' ', label);
      else if (edge) b.append(label, ' ', arrow(edge === 'right' ? '→' : '↓'));
      else b.append(label, ...(w.open ? [' ', arrow('▸')] : []));
      if (!w.open) b.append(h('span', { class: 'wp-adv__live' }, ` (${t('adv.way.closed')})`));
      for (const [k, v] of Object.entries(edge ? edgeAnchor(w.hs.shape, edge) : anchorAt(w.hs.shape, 'middle'))) b.style.setProperty(k, v);
      return b;
    });
  }

  /** A way's label: the content's verb for it if given ("Crawl through"), else the place's name. */
  function wayLabel(w: Way): string {
    if (w.action.a === 'useItem') return t('adv.useItem', { item: itemName(w.action.item) });
    const own = options.texts(t.locale)[wayKey(state?.scene ?? '', w.hs.id, w.action.a as 'use' | 'take')];
    return own !== undefined && own.trim() !== '' ? own : hotspotName(w.hs.id);
  }

  /** Active effects as badges on their objects (§ 9.8 T3): glyph, word and ✕ — a tap lets go. */
  function effectChips(run: RoomRun, spots: readonly Hotspot[]): HTMLElement[] {
    return Object.entries(run.effects).flatMap(([obj, effect]) => {
      const o = c.objects.get(obj);
      const hs = o ? spots.find((x) => x.id === o.def.hs) : undefined;
      if (!hs) return [];
      const word = t(`adv.time.effect.${effect}`);
      const b = button('', `chip-${obj}`, () => act({ a: 'release', obj }), { class: 'wp-adv__chip', 'aria-label': t('adv.time.letGo', { obj: hotspotName(hs.id), effect: word }) });
      b.append(glyph(TIME_GLYPHS[effect]), ' ', word, ' ', h('span', { 'aria-hidden': 'true' }, '✕'));
      for (const [k, v] of Object.entries(anchorAt(hs.shape, 'top'))) b.style.setProperty(k, v);
      return [b];
    });
  }

  /**
   * On a narrow picture (under 480 px) — or where an exit's label would cover another way, an effect badge or a
   * device target — exits show only their arrow; the label stays their accessible name and tooltip.
   */
  function compactExits(): void {
    const exits = [...main.querySelectorAll<HTMLElement>('.wp-adv__way--exit')];
    const stage = exits[0]?.parentElement;
    if (!stage) return;
    const width = stage.getBoundingClientRect().width;
    if (width === 0) return;
    const others = [...main.querySelectorAll<Element>('.wp-adv__way:not(.wp-adv__way--exit), .wp-adv__chip, .wp-adv__spot--device')].map((e) => e.getBoundingClientRect());
    for (const exit of exits) {
      const r = exit.getBoundingClientRect();
      const covers = others.some((o) => r.left < o.right && o.left < r.right && r.top < o.bottom && o.top < r.bottom);
      if (width < 480 || covers) exit.classList.add('wp-adv__way--compact');
    }
  }

  /**
   * Places the ways on so that none covers a marked time object, its ◆ or another way (phone review of T3: on a
   * Pixel 7 "Crawl through" sat on the far fan, and a tap on the fan's edge hit the way). Each way tries spots on
   * its own place (`wayPosition`), first on one line, then wrapped step by step narrower, to three lines at most
   * (hyphenated in the page's language, never broken inside a word without one); an exit keeps its edge unless it
   * covers a marked object. A way that fits nowhere goes to the row of ways right below the picture, with the same
   * label, and its place is outlined (lit while the button is hovered or focused). Measured after layout; without
   * layout nothing moves.
   */
  function placeWays(): void {
    const stage = main.querySelector<HTMLElement>('.wp-adv__stage');
    const ways = stage ? [...stage.querySelectorAll<HTMLElement>(':scope > .wp-adv__way')] : [];
    const box = stage?.getBoundingClientRect();
    if (!stage || !box || box.width === 0 || ways.length === 0) return;
    const rel = (r: DOMRect): ScreenBox => ({ left: r.left - box.left, top: r.top - box.top, width: r.width, height: r.height });
    const marked = [...stage.querySelectorAll('.wp-adv__spot--device, .wp-adv__mark')].map((e) => rel(e.getBoundingClientRect())).filter((r) => r.width > 0);
    const scene = c.scenes.get(state?.scene ?? '');
    const taken: ScreenBox[] = [];
    const row: HTMLElement[] = [];
    const exits = ways.filter((w) => w.classList.contains('wp-adv__way--exit'));
    for (const w of exits) {
      const r = rel(w.getBoundingClientRect());
      if (marked.some((m) => boxesOverlap(r, m))) row.push(w);
      else taken.push(r);
    }
    for (const w of ways.filter((x) => !exits.includes(x))) {
      const hs = scene?.hotspots.find((x) => `way-${x.id}` === w.getAttribute('data-testid'));
      const at = hs ? fitWay(w, hs.shape, box.width / VIEW_W, [...marked, ...taken], box) : null;
      if (at) taken.push(at);
      else row.push(w);
    }
    if (row.length === 0) return;
    const list = h('div', { class: 'wp-adv__ways', 'data-testid': 'ways-row' });
    for (const w of row) {
      for (const k of ['left', 'right', 'top', 'bottom', 'max-inline-size', 'white-space', '--wp-adv-tx']) w.style.removeProperty(k);
      w.classList.remove('wp-adv__way--compact', 'wp-adv__way--placed');
      w.classList.add('wp-adv__way--row');
      const id = (w.getAttribute('data-testid') ?? '').slice('way-'.length);
      const spot = stage.querySelector(`[data-testid="spot-${CSS.escape(id)}"]`);
      spot?.classList.add('wp-adv__spot--way');
      const lit = (on: boolean) => (): void => void spot?.classList.toggle('wp-adv__spot--lit', on);
      for (const [type, on] of [['pointerenter', true], ['pointerleave', false], ['focus', true], ['blur', false]] as const) w.addEventListener(type, lit(on));
      list.append(w);
    }
    // Right below the picture — after an open sheet, which stays next to the place it belongs to.
    const next = stage.nextElementSibling;
    (next?.classList.contains('wp-adv__menu--sheet') ? next : stage).after(list);
  }

  /** Tries a way's button on one line and then wrapped narrower; places it and returns its box, or `null`. */
  function fitWay(w: HTMLElement, shape: Shape, scale: number, obstacles: readonly ScreenBox[], picture: DOMRect): ScreenBox | null {
    w.style.setProperty('white-space', 'nowrap');
    w.style.setProperty('max-inline-size', 'none');
    const natural = w.getBoundingClientRect().width;
    // At most three lines: a taller label would hide the place it names (the row of ways takes it instead).
    const css = getComputedStyle(w);
    const px = (k: string): number => parseFloat(css.getPropertyValue(k)) || 0;
    const tallest = 3 * (px('line-height') || 1.2 * (px('font-size') || 16)) + px('padding-top') + px('padding-bottom') + px('border-top-width') + px('border-bottom-width') + 1;
    // The widest that fits wins (fewest lines): one line, then a few px narrower at a time.
    for (let width = natural; width >= TOUCH_PX; width = width === natural ? Math.floor(natural) - 4 : width - 6) {
      if (width !== natural) {
        w.style.setProperty('white-space', 'normal');
        w.style.setProperty('max-inline-size', `${Math.floor(width)}px`);
        // A word that cannot break (no hyphenation for the language) would overflow its button: try no narrower.
        if (w.scrollWidth > w.clientWidth + 1) break;
      }
      const r = w.getBoundingClientRect();
      if (r.height > tallest) break;
      const at = wayPosition(shape, scale, { width: r.width, height: r.height }, obstacles, picture);
      if (!at) continue;
      for (const k of ['right', 'bottom', '--wp-adv-tx']) w.style.removeProperty(k);
      w.classList.add('wp-adv__way--placed');
      w.style.setProperty('left', `${at.left}px`);
      w.style.setProperty('top', `${at.top}px`);
      return { ...at, width: r.width, height: r.height };
    }
    w.style.removeProperty('white-space');
    w.style.removeProperty('max-inline-size');
    return null;
  }

  /**
   * The sheet of a narrow picture: above the picture when the place and the sheet would not both fit the viewport
   * below it (`sheetSide`), its notch over the place. Measured after layout.
   */
  function fitSheet(): void {
    const sheet = main.querySelector<HTMLElement>('.wp-adv__menu--sheet');
    const stage = main.querySelector<HTMLElement>('.wp-adv__stage');
    const spot = main.querySelector('.wp-adv__spot--open');
    if (!sheet || !stage || !spot) return;
    const p = stage.getBoundingClientRect();
    const target = spot.getBoundingClientRect();
    const r = sheet.getBoundingClientRect();
    if (p.width === 0 || r.height === 0) return;
    if (sheetSide(target, p, r.height, window.innerHeight) === 'above') {
      sheet.classList.add('wp-adv__menu--above');
      stage.before(sheet);
    }
    const s = sheet.getBoundingClientRect();
    const x = Math.max(16, Math.min(s.width - 16, target.left + target.width / 2 - s.left));
    sheet.style.setProperty('--wp-adv-notch', `${Math.round(x)}px`);
  }

  /** Scrolls the page (only as much as needed) so the open place and its sheet are both in view. */
  function showSheet(sheet: HTMLElement): void {
    const spot = main.querySelector('.wp-adv__spot--open');
    if (!spot) return;
    const a = spot.getBoundingClientRect();
    const b = sheet.getBoundingClientRect();
    const top = Math.min(a.top, b.top) - 8;
    const bottom = Math.max(a.bottom, b.bottom) + 8;
    const dy = bottom > window.innerHeight ? Math.min(bottom - window.innerHeight, top) : top < 0 ? top : 0;
    if (Math.abs(dy) >= 1) window.scrollBy({ top: dy });
  }

  /**
   * Keeps effect badges off the ways on and off each other (small places, narrow pictures): a badge that overlaps
   * one moves just above or below it, whichever is nearer and inside the picture. Ways stay where they are (they name their
   * place). Measured after layout; without layout (no sizes) nothing moves.
   */
  function separateLabels(): void {
    const taken = [...main.querySelectorAll<HTMLElement>('.wp-adv__way')].map((w) => w.getBoundingClientRect());
    for (const chip of main.querySelectorAll<HTMLElement>('.wp-adv__chip')) {
      const box = chip.parentElement?.getBoundingClientRect();
      const r = chip.getBoundingClientRect();
      if (!box || r.height === 0) continue;
      let top = r.top;
      for (let tries = 0; tries < 4; tries++) {
        const hit = taken.find((w) => r.left < w.right && w.left < r.right && top < w.bottom && w.top < top + r.height);
        if (!hit) break;
        // The nearer free side that stays inside the picture: above the obstacle or below it.
        const above = hit.top - 4 - r.height;
        const below = hit.bottom + 4;
        const fits = (y: number): boolean => y >= box.top && y + r.height <= box.bottom;
        top = fits(above) && (!fits(below) || top - above <= below - top) ? above : below;
      }
      if (top !== r.top) chip.style.setProperty('translate', `0 ${Math.round(top - r.top)}px`);
      taken.push(new DOMRect(r.left, top, r.width, r.height));
    }
  }

  /**
   * Keeps an open popover fully inside the picture (narrow phones, places near an edge): measured after layout,
   * moved to the nearest place inside on both axes.
   */
  function fitPopover(): void {
    const pop = main.querySelector<HTMLElement>('.wp-adv__menu--pop');
    const stage = pop?.parentElement;
    if (!pop || !stage) return;
    const fit = fitInto(pop.getBoundingClientRect(), stage.getBoundingClientRect());
    if (!fit) return;
    // Offsets place the margin box; the vertical margin sits above the border box.
    const margin = parseFloat(getComputedStyle(pop).marginTop) || 0;
    for (const k of ['right', 'bottom', 'transform']) pop.style.removeProperty(k);
    pop.style.setProperty('left', `${fit.left}px`);
    pop.style.setProperty('top', `${fit.top - margin}px`);
  }

  /** Brings an opened popover into view (phones pan wide pictures; review L4). */
  function placePopover(): void {
    fitPopover();
    const sheet = main.querySelector<HTMLElement>('.wp-adv__menu--sheet');
    if (sheet) {
      showSheet(sheet);
      return;
    }
    const pop = main.querySelector<HTMLElement>('.wp-adv__menu--pop');
    if (pop && typeof pop.scrollIntoView === 'function') pop.scrollIntoView({ block: 'nearest', inline: 'nearest' });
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
    const back = (): HTMLButtonElement => button(t('adv.back'), `back-${hs.id}`, () => ((cluesFor = null), render(), placePopover()));
    if (pop && cluesFor === hs.id) {
      list.append(...presentButtons, back(), close);
      return list;
    }
    list.append(...deviceActions(s, hs));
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
    // Chips in rows, so the list stays short on a phone; the open one takes a row of its own for its menu.
    const items = spots.map((hs) =>
      h(
        'li',
        menuFor === hs.id && menuAt === 'list' ? { class: 'wp-adv__thing--open' } : {},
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
    return h('section', { class: 'wp-adv__things', 'aria-labelledby': 'wp-adv-things' }, h('h3', { id: 'wp-adv-things' }, t('adv.things')), h('ul', { class: 'wp-adv__list wp-adv__list--row' }, ...items));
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
   * (the dots are decoration), and one button per move — right below the picture, no menu to open. What the foe is
   * about to do is always readable: by the outcome of the last turn, or here when that is not (or no longer) on
   * screen — as the fight begins, after a look around, after a reload.
   */
  function fightPanel(s: AdventureState): HTMLElement | null {
    const d = activeDuel(c, s);
    if (!d || s.dialogue) return null;
    const max = (f: string): number => c.flags.get(f) ?? 0;
    const wounds = s.flags[d.foe] ?? 0;
    const taken = s.flags[d.self] ?? 0;
    const intent = d.intents[(s.flags[d.step] ?? 0) % d.intents.length];
    const announced = intent ? text(intentKey(d.id, intent.id)) : '';
    const left = (f: string, n: number): string => `${'●'.repeat(max(f) - n)}${'○'.repeat(n)}`;
    return h(
      'section',
      { class: 'wp-adv__fight', 'data-testid': 'fight', 'aria-label': text(duelKey(d.id, 'name')) },
      h(
        'p',
        {},
        h('span', { 'aria-hidden': 'true' }, left(d.foe, wounds), ' '),
        t(d.talk ? 'adv.talk.foe' : 'adv.fight.foe', { name: text(duelKey(d.id, 'name')), left: max(d.foe) - wounds, max: max(d.foe) }),
        ' · ',
        h('span', { 'aria-hidden': 'true' }, left(d.self, taken), ' '),
        t(d.talk ? 'adv.talk.self' : 'adv.fight.self', { left: max(d.self) - taken, max: max(d.self) })
      ),
      ...(announced && !lastText.includes(announced) ? [h('p', { class: 'wp-adv__intent', 'data-testid': 'fight-intent' }, announced)] : []),
      h('div', { class: 'wp-adv__menu' }, ...d.moves.map((m) => button(text(moveKey(d.id, m.id)), `move-${m.id}`, () => act({ a: 'fight', move: m.id }))))
    );
  }

  /** The marks of a time object on the picture (decoration: the time panel says the same in words). */
  function timeGlyph(s: AdventureState, hs: Hotspot): SVGElement | null {
    const now = roomNow(c, s);
    const def = now?.room.def.objects.find((o) => o.hs === hs.id);
    const o = def ? c.objects.get(def.id) : undefined;
    if (!now || !o || !isMarked(o)) return null;
    const effect = now.run.effects[o.def.id];
    const b = shapeBox(hs.shape);
    const label = svg('text', { x: String(b.x + 12), y: String(b.y + 52), class: 'wp-adv__mark', 'aria-hidden': 'true', 'data-testid': `mark-${o.def.id}` });
    // An effect shows as its own badge on the object (effectChips), which also says the device reaches it.
    if (effect) return null;
    label.textContent = TIME_GLYPHS.marked;
    return label;
  }

  const glyph = (g: string): HTMLElement => h('span', { class: 'wp-adv__glyph', 'aria-hidden': 'true' }, g);

  /** Who the player is passing for, in words under the scene's name; only in adventures with guises. */
  function guiseLine(s: AdventureState): HTMLElement | null {
    const now = c.adv.guises?.find((x) => holds(x.when, s, c));
    return now ? h('p', { class: 'wp-adv__guise', 'data-testid': 'guise' }, t('adv.guise', { guise: text(guiseKey(now.id)) })) : null;
  }

  /** The current era in the scene header (§ 9.6): glyph + its name in words; only in adventures with eras. */
  function eraBadge(s: AdventureState): HTMLElement | null {
    const era = c.scenes.get(s.scene)?.era;
    return era === undefined ? null : h('p', { class: 'wp-adv__tag wp-adv__era', 'data-testid': 'era' }, glyph(TIME_GLYPHS.era), ' ', t('adv.era', { era: text(eraKey(era)) }));
  }

  /** The time object on a place of the room in progress, if any. */
  function objectAt(s: AdventureState, hs: Hotspot): { s: AdventureState; run: RoomRun; o: CompiledObject } | undefined {
    const now = s.dialogue ? undefined : roomNow(c, s);
    const def = now?.room.def.objects.find((d) => d.hs === hs.id);
    const o = def ? c.objects.get(def.id) : undefined;
    return now && o ? { s: now.s, run: now.run, o } : undefined;
  }

  /** The powers the player has that reach an object. */
  const powersFor = (s: AdventureState, o: CompiledObject): Power[] => POWERS.filter((p) => granted(c, s, p) && markedFor(o, p));

  /**
   * A tap on a marked thing in the picture (§ 9.3): under an effect, it lets go; if one power reaches it, that power
   * goes on it at once. With several, its powers open next to it (and time waits). Returns false when the tap is not
   * the device's: it opens the place's menu.
   */
  function tapDevice(hs: Hotspot): boolean {
    const at = state ? objectAt(state, hs) : undefined;
    if (!at || !isMarked(at.o)) return false;
    const powers = powersFor(at.s, at.o);
    // An item in hand that is made for this place comes first (the menu offers it); any other one is not in the way.
    const item = state?.selected ?? null;
    if (powers.length === 0 || (item !== null && hs.items?.[item] !== undefined)) return false;
    focusKey = null;
    if (Object.hasOwn(at.run.effects, at.o.def.id)) act({ a: 'release', obj: at.o.def.id });
    else if (powers.length === 1) usePower(powers[0] as Power, at.o.def.id);
    else return false;
    return true;
  }
  
  /** Puts a power on an object. A device that manages one thing at a time lets go of the other one by itself. */
  function usePower(power: Power, obj: string): void {
    const now = state ? roomNow(c, state) : undefined;
    if (!now) return;
    const others = inUse(now.run, obj);
    if (powerRefusal(c, now.s, power, obj) === 'capacity' && others.length === 1) act({ a: 'release', obj: others[0] as string });
    act({ a: 'power', power, obj });
  }

  /**
   * What the device can do at a place, first in its menu: the object's state in words, then the powers that reach it —
   * the one that is on it pressed, a press lets go. While the menu is open, time waits.
   */
  function deviceActions(s: AdventureState, hs: Hotspot): HTMLElement[] {
    const at = objectAt(s, hs);
    if (!at) return [];
    const id = at.o.def.id;
    const effect = at.run.effects[id];
    const state = h('p', { class: 'wp-adv__pop-state', 'data-testid': `menu-state-${id}` }, stateText(at.run, at.o), effect ? ` · ${TIME_GLYPHS[effect]} ${t(`adv.time.effect.${effect}`)}` : '');
    return isMarked(at.o) ? [state, ...powersFor(at.s, at.o).map((p) => powerButton('time', at.s, at.run, p, id))] : [state];
  }

  const stateText = (run: RoomRun, o: CompiledObject): string => text(objStateKey(o.def.id, o.def.states[stateIndex(o, run.objects[o.def.id] ?? 0)] ?? ''));

  /**
   * The time bar right under the picture (§ 9.3): the one big button that lets time run or pauses it (key P), Reset room
   * (first and prominent after a failure), the beat and the effects in use; under "More", time step by step (key N) and
   * the tempo.
   */
  function timeBar(s: AdventureState): HTMLElement | null {
    const now = roomNow(c, s);
    if (!now || s.dialogue) return null;
    const { run, room } = now;
    const ts = now.s;
    const stage = room.def.stages[own(ts.time?.stages ?? {}, run.id)];
    const failed = stage?.failure !== undefined && holds(stage.failure, ts, c);
    const capacity = own(ts.flags, c.adv.time?.capacity ?? '');
    const running = clockStop !== null;
    const reset = button(t('adv.time.reset'), 'time-reset', () => act({ a: 'resetRoom' }), failed ? { class: 'wp-adv__btn wp-adv__btn--primary' } : {});
    const play = button('', 'time-play', toggleTime, {
      class: `wp-adv__btn wp-adv__next${failed ? '' : ' wp-adv__btn--primary'}${coachStep(s) === 'flow' ? ' wp-adv__coach-target' : ''}`,
      'aria-keyshortcuts': 'P'
    });
    play.append(h('span', { 'aria-hidden': 'true' }, running ? '❚❚' : '▶'), ' ', t(running ? 'adv.time.pause' : 'adv.time.play'), ' ', h('kbd', { class: 'wp-adv__kbd', 'aria-hidden': 'true' }, 'P'));
    const step1 = button('', 'time-wait-1', () => stepBeat(), { 'aria-keyshortcuts': 'N' });
    step1.append(t('adv.time.step'), ' ', h('kbd', { class: 'wp-adv__kbd', 'aria-hidden': 'true' }, 'N'));
    const tempoButton = (tp: Tempo): HTMLButtonElement => button(t(`adv.time.tempo.${tp}`), `tempo-${tp}`, () => setTempo(tp), { 'aria-pressed': tempo === tp ? 'true' : 'false' });
    return h(
      'section',
      { class: 'wp-adv__timebar', 'data-testid': 'time-bar', 'aria-label': t('adv.time.panel') },
      failed ? h('div', { class: 'wp-adv__time-failed', 'data-testid': 'time-failed' }, h('p', {}, t('adv.time.failed')), reset) : null,
      h(
        'div',
        { class: 'wp-adv__timebar-row' },
        play,
        failed ? null : reset,
        h(
          'p',
          { class: 'wp-adv__time-status' },
          h('span', { 'data-testid': 'time-beat' }, t('adv.time.beat', { n: Math.floor(run.ticks / TICKS) })),
          capacity > 1 ? h('span', { 'data-testid': 'time-capacity' }, t('adv.time.capacity', { used: inUse(run).length, max: capacity })) : null,
          h('span', { class: 'wp-adv__muted', 'data-testid': 'time-flow' }, t(running ? 'adv.time.running' : 'adv.time.paused'))
        )
      ),
      desk(ts, run, room),
      h(
        'details',
        { class: 'wp-adv__more', 'data-testid': 'time-more' },
        h('summary', {}, t('adv.time.more')),
        h('p', { class: 'wp-adv__muted' }, t('adv.time.stepHelp')),
        h('div', { class: 'wp-adv__menu' }, step1),
        h('div', { class: 'wp-adv__menu', role: 'group', 'aria-label': t('adv.time.tempo') }, tempoButton('normal'), tempoButton('calm'))
      )
    );
  }

  /** Every marked thing in sight with its state in words and its powers as switches: the device without the picture. */
  function desk(s: AdventureState, run: RoomRun, room: CompiledRoom): HTMLElement | null {
    const visible = new Set(spotsOf(c, s, available(c, s)).map((hs) => hs.id));
    const rows = room.def.objects.flatMap((def) => {
      const o = c.objects.get(def.id) as CompiledObject;
      const powers = powersFor(s, o);
      if (!visible.has(def.hs) || powers.length === 0) return [];
      return [
        h(
          'li',
          { class: 'wp-adv__desk-row', role: 'group', 'aria-label': hotspotName(def.hs) },
          h('p', { class: 'wp-adv__time-name' }, h('strong', {}, hotspotName(def.hs)), ' ', h('span', { 'data-testid': `desk-state-${def.id}` }, stateText(run, o))),
          h('div', { class: 'wp-adv__desk-powers' }, ...powers.map((p) => powerButton('desk', s, run, p, def.id)))
        )
      ];
    });
    return rows.length > 0 ? h('ul', { class: 'wp-adv__list wp-adv__desk', 'data-testid': 'desk' }, ...rows) : null;
  }

  /** The first-time tips (§ 9.8 T3): one at a time, never blocking; "Got it" moves on, "No more tips" ends them. */
  function coach(s: AdventureState): HTMLElement | null {
    const tip = coachStep(s);
    if (!tip) return null;
    const n = COACH_STEPS.indexOf(tip) + 1;
    return h(
      'aside',
      { class: 'wp-adv__coach', 'data-testid': 'coach', 'aria-label': t('adv.coach.title') },
      h('p', {}, h('strong', {}, t('adv.coach.count', { n, of: COACH_STEPS.length })), ' ', t(`adv.coach.${tip}`)),
      h(
        'div',
        { class: 'wp-adv__menu' },
        button(t('adv.coach.next'), 'coach-next', () => (coachDone.add(tip), render())),
        button(t('adv.coach.off'), 'coach-off', () => ((coachOff = true), render()), { 'data-focus': 'time-play' })
      )
    );
  }

  /**
   * What the device shows, in words (§ 9.4, § 6) — the text path to every time object on a visible place: its
   * state, its mark (or that the device does not reach it), its effect and what rests on what. The actions are
   * in each place's menu and on the time bar.
   */
  function timePanel(s: AdventureState, spots: readonly Hotspot[]): HTMLElement | null {
    const now = roomNow(c, s);
    if (!now || s.dialogue) return null;
    const { run, room } = now;
    const rows = room.def.objects.flatMap((def) => {
      const o = c.objects.get(def.id);
      return o && spots.some((x) => x.id === def.hs) ? [objectRow(run, o)] : [];
    });
    return h(
      'details',
      { class: 'wp-adv__panel wp-adv__time', 'data-testid': 'time-panel' },
      h('summary', {}, t('adv.time.inWords')),
      h('ul', { class: 'wp-adv__list wp-adv__time-objects' }, ...rows)
    );
  }

  /** One time object in words: name, state, mark (or not reached), effect, riding. */
  function objectRow(run: RoomRun, o: CompiledObject): HTMLElement {
    const id = o.def.id;
    const effect = run.effects[id];
    const name = hotspotName(o.def.hs);
    const row = h(
      'li',
      { class: 'wp-adv__time-object', 'data-testid': `time-obj-${id}`, role: 'group', 'aria-label': name },
      h('p', { class: 'wp-adv__time-name' }, h('strong', {}, name), ' ', h('span', { 'data-testid': `time-state-${id}` }, stateText(run, o))),
      h(
        'p',
        { class: 'wp-adv__time-tags' },
        isMarked(o) ? h('span', { class: 'wp-adv__tag', 'data-testid': `time-marked-${id}` }, glyph(TIME_GLYPHS.marked), ' ', t('adv.time.marked')) : h('span', { class: 'wp-adv__muted' }, t('adv.time.unmarked')),
        effect ? h('span', { class: 'wp-adv__tag wp-adv__tag--effect', 'data-testid': `time-effect-${id}` }, glyph(TIME_GLYPHS[effect]), ' ', t(`adv.time.effect.${effect}`)) : null
      ),
      ...riding(run, o)
    );
    return row;
  }

  /**
   * Rule T4 riding, in words: what this object rests on now ("Resting on Crate: moves with it") and what rests on
   * it ("Carries Cargo: it rides along"), so the player knows before rewinding what will come along.
   */
  function riding(run: RoomRun, o: CompiledObject): HTMLElement[] {
    const id = o.def.id;
    const restingOn = (x: CompiledObject): string | undefined => x.on[stateIndex(x, run.objects[x.def.id] as number)];
    const host = restingOn(o);
    const out: HTMLElement[] = [];
    if (host !== undefined) out.push(h('p', { class: 'wp-adv__muted', 'data-testid': `time-rests-${id}` }, t('adv.time.restsOn', { host: hotspotName((c.objects.get(host) as CompiledObject).def.hs) })));
    for (const x of c.objects.values())
      if (x.room === o.room && restingOn(x) === id) out.push(h('p', { class: 'wp-adv__muted', 'data-testid': `time-carries-${id}-${x.def.id}` }, t('adv.time.carries', { name: hotspotName(x.def.hs) })));
    return out;
  }

  /**
   * A power as a switch: pressed while it is on the object, and pressing it again lets go. One that cannot be used now
   * stays focusable, says why, and explains in full when pressed (§ 6).
   */
  function powerButton(where: 'time' | 'desk', s: AdventureState, run: RoomRun, power: Power, obj: string): HTMLButtonElement {
    const on = run.effects[obj] === power;
    const refusal = on ? null : powerRefusal(c, s, power, obj);
    const others = inUse(run, obj);
    const names = (): string => others.map((x) => hotspotName((c.objects.get(x) as CompiledObject).def.hs)).join(', ');
    const why = refusal === 'beyond-memory' ? t('adv.time.noFrames') : refusal === 'capacity' && others.length > 1 ? t('adv.time.why.capacityOf', { names: names() }) : null;
    const press = (): void => (on ? act({ a: 'release', obj }) : usePower(power, obj));
    const b = button('', `${where}-${power}-${obj}`, press, { 'aria-pressed': on ? 'true' : 'false', ...(why ? { 'aria-disabled': 'true', class: 'wp-adv__btn wp-adv__btn--refused' } : {}) });
    b.append(glyph(TIME_GLYPHS[power]), ' ', t(`adv.time.power.${power}`));
    if (why) b.append(h('span', { class: 'wp-adv__why' }, why));
    return b;
  }

  // ── Running time (§ 9.3) ──────────────────────────────────────────────────────────────────────

  const tickMs = (): number => ((state ? roomNow(c, state)?.room.def.beatMs : undefined) ?? BEAT_MS) * TEMPO[tempo] / TICKS;

  function startClock(): void {
    stopClock();
    tickAt = performance.now();
    clockStop = clock.every(tickMs(), tick);
    animate();
  }

  function stopClock(): void {
    clockStop?.();
    clockStop = null;
    queued = null;
  }

  /** Let time run, or pause it. */
  function toggleTime(): void {
    if (clockStop) stopClock();
    else {
      stepwise = false;
      startClock();
    }
    render();
  }

  /** Time by hand: exactly one beat, or what the hands were about to do next; from now on acting starts no running time. */
  function stepBeat(): void {
    stepwise = true;
    const next = queued;
    stopClock();
    act(next ?? { a: 'wait', beats: 1 });
  }

  function setTempo(tp: Tempo): void {
    tempo = tp;
    if (clockStop) startClock();
    render();
  }

  /** Time waits while the player chooses in a menu, reads the journal or a hint, talks, or has a finger down. */
  const waiting = (): boolean => pressing || menuFor !== null || (state?.dialogue ?? null) !== null || main.querySelector('details[open]:not([data-testid^="time-"])') !== null;

  function tick(): void {
    if (!state || paused || document.hidden || !roomNow(c, state)) {
      stopClock();
      render();
      return;
    }
    tickAt = performance.now();
    if (waiting()) return;
    const before = state;
    const r = step(c, before, { a: 'tick' });
    if (!r.out.ok) return;
    const heard = r.out.text.length > 0 || r.out.events.length > 0;
    if (heard || lookOf(r.state) !== drawn) {
      // Keep the keyboard focus where the player has moved it since the last press.
      focusKey = focusedKey();
      act({ a: 'tick' }, true);
    } else {
      state = r.state;
      noteMoves(before, r.state);
      retell(r.state);
      if ((state.time?.room?.ticks ?? 0) % TICKS === 0) context.requestSave();
    }
    const next = queued;
    if (next === null || (state?.time?.room?.busy ?? 0) > 0) return;
    queued = null;
    act(next);
  }

  const focusedKey = (): string | null => {
    const el = document.activeElement instanceof HTMLElement && main.contains(document.activeElement) ? document.activeElement.closest('[data-focus]') : null;
    return el?.getAttribute('data-focus') ?? null;
  };

  /** What decides which buttons a time room shows and how: a tick that leaves it as it is redraws none of them. */
  function lookOf(s: AdventureState): string {
    const now = roomNow(c, s);
    if (!now) return '';
    const { run } = now;
    return JSON.stringify([s.scene, run.effects, Object.values(run.history).map((h) => h.length > 1), waysNow(s).map((w) => [w.hs.id, w.open, w.action]), spotsOf(c, s, available(c, s)).map((x) => x.id), sceneDescription(c, s)]);
  }

  /** After a quiet tick: the picture moves on, and the states in words follow. */
  function retell(s: AdventureState): void {
    const now = roomNow(c, s);
    if (!now) return;
    const { run, room } = now;
    const put = (key: string, words: string): void => {
      const el = main.querySelector(`[data-testid="${key}"]`);
      if (el && el.textContent !== words) el.textContent = words;
    };
    for (const def of room.def.objects) {
      const words = stateText(run, c.objects.get(def.id) as CompiledObject);
      put(`desk-state-${def.id}`, words);
      put(`time-state-${def.id}`, words);
    }
    put('time-beat', t('adv.time.beat', { n: Math.floor(run.ticks / TICKS) }));
    const scene = c.scenes.get(s.scene);
    if (scene) movingPicture(scene, now.s, run, room);
  }

  /** Remembers which state each object just left by itself, so the picture shows it arriving from there. */
  function noteMoves(before: AdventureState, after: AdventureState): void {
    const was = before.time?.room;
    const is = after.time?.room;
    if (!was || !is || was.id !== is.id) return cameFrom.clear();
    for (const [id, pos] of Object.entries(is.objects)) {
      const o = c.objects.get(id) as CompiledObject;
      const from = stateIndex(o, was.objects[id] ?? 0);
      if (from !== stateIndex(o, pos)) cameFrom.set(id, from);
    }
  }

  /** Whether time moves an object now, and to which state: forwards, backwards or not at all. */
  function heading(s: AdventureState, run: RoomRun, o: CompiledObject): { to: number; pace: number } | null {
    const id = o.def.id;
    const effect = run.effects[id];
    if (effect === 'rewind') {
      const ring = run.history[id] ?? [];
      const to = ring[ring.length - 2];
      return to === undefined ? null : { to, pace: o.every / TICKS };
    }
    const at = stateIndex(o, run.objects[id] ?? 0);
    const to = o.next[at] as number;
    if (effect === 'hold' || to === at || (o.rest[at] === true && effect !== 'hasten') || (o.def.trigger && !holds(o.def.trigger, s, c))) return null;
    return { to, pace: SUBSTEPS[effect ?? 'normal'] };
  }

  /**
   * The picture of a time room: things on the move glide. A state lasts from halfway after the one before to halfway
   * before the next, so a fan's gap is at the floor in the middle of its time — what you see is what the device takes.
   * Without motion (reduced motion) each state is one still picture.
   */
  function movingPicture(scene: Parameters<ArtProvider['render']>[0], s: AdventureState, run: RoomRun, room: CompiledRoom): SVGElement {
    if (context.reducedMotion) {
      const still = motion?.scene === scene.id ? motion : { scene: scene.id, view: createMotion(), shown: '' };
      motion = still;
      still.view.show(art.render(scene, s), [], 0);
      return still.view.root;
    }
    const fresh = motion?.scene !== scene.id;
    if (!motion || fresh) motion = { scene: scene.id, view: createMotion(), shown: '' };
    const m = motion;
    const moving = room.def.objects.flatMap((def) => {
      const o = c.objects.get(def.id) as CompiledObject;
      const way = heading(s, run, o);
      return way ? [{ o, id: def.id, ...way, from: cameFrom.get(def.id) }] : [];
    });
    const at = (id: string): number => stateIndex(c.objects.get(id) as CompiledObject, run.objects[id] ?? 0);
    const key = JSON.stringify([s.items, s.used, s.flags, s.time?.stages, room.def.objects.map((d) => at(d.id)), run.effects, moving.map((x) => [x.id, x.to, x.from])]);
    if (key === m.shown) return m.view.root;
    /** How far through its present state an object is (0 … 1), between two ticks as well. */
    const progress = (o: CompiledObject, pace: number): number => {
      const pos = state?.time?.room?.objects[o.def.id] ?? 0;
      const between = clockStop && !waiting() ? Math.min(1, Math.max(0, (performance.now() - tickAt) / tickMs())) : 0;
      return Math.min(1, ((pos % o.every) + pace * between) / o.every);
    };
    const near = moving.flatMap(({ o, id, to, pace, from }): Near[] => {
      const other = (index: number): SVGElement => art.render(scene, { ...s, time: { stages: s.time?.stages ?? {}, room: { ...run, objects: { ...run.objects, [id]: index * o.every } } } });
      return [
        { picture: other(to), weight: () => Math.max(0, progress(o, pace) - 0.5) },
        ...(from === undefined || from === at(id) ? [] : [{ picture: other(from), weight: () => Math.max(0, 0.5 - progress(o, pace)) }])
      ];
    });
    m.view.show(art.render(scene, s), near, fresh || m.shown === '' ? 0 : clockStop ? 0.25 : 0.5);
    m.shown = key;
    animate();
    return m.view.root;
  }

  /** Draws frames while time runs or something is still gliding into place. */
  function animate(): void {
    if (frame !== 0 || context.reducedMotion || typeof requestAnimationFrame !== 'function') return;
    frameAt = performance.now();
    const draw = (): void => {
      frame = 0;
      const now = performance.now();
      const moving = motion?.view.frame(Math.min(0.1, (now - frameAt) / 1000)) ?? false;
      frameAt = now;
      if ((moving || clockStop) && root.isConnected) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
  }

  const onPress = (): void => {
    pressing = true;
  };
  const onLift = (): void => {
    pressing = false;
  };
  main.addEventListener('pointerdown', onPress);
  for (const e of ['pointerup', 'pointercancel', 'blur'] as const) window.addEventListener(e, onLift);

  const onVisibility = (): void => {
    if (!document.hidden || !clockStop) return;
    stopClock();
    render();
  };
  document.addEventListener('visibilitychange', onVisibility);

  function render(): void {
    const open = new Set([...main.querySelectorAll('details[open]')].map((d) => d.getAttribute('data-testid')));
    const laidOut = main.querySelector('.wp-adv__stage')?.getBoundingClientRect().width ?? 0;
    if (laidOut > 0) pictureWidth = laidOut;
    clear(main);
    if (!state) return;
    const s = state;
    drawn = lookOf(s);
    if (!roomNow(c, s)) motion = null;
    const acts = available(c, s);
    const spots = spotsOf(c, s, acts);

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
    // In a time room the time bar and the first-time tip sit right under the picture, before the outcome.
    main.append(
      ...[h('h2', { class: 'wp-adv__scene', 'data-testid': 'scene-name' }, sceneName(s.scene)), eraBadge(s), guiseLine(s)].filter((x) => x !== null),
      h('figure', { class: 'wp-adv__figure' }, ...picture(s, spots, acts)),
      ...[timeBar(s), coach(s)].filter((x) => x !== null),
      h('div', { class: 'wp-adv__outcome', 'data-testid': 'outcome' }, ...lastText.map((p) => h('p', {}, p))),
      ...[fightPanel(s), timePanel(s, spots)].filter((x) => x !== null),
      live,
      talk ?? inventory(s),
      tools,
      h('p', { class: 'wp-adv__desc' }, text(sceneDescription(c, s)))
    );
    if (!talk) main.append(things(s, acts, spots));
    main.append(journal(s), map(acts), hints(s));
    for (const d of main.querySelectorAll('details')) if (open.has(d.getAttribute('data-testid'))) d.setAttribute('open', '');
    if (root.isConnected) {
      compactExits();
      placeWays();
      separateLabels();
      fitPopover();
      fitSheet();
    }
    restoreFocus(null);
  }

  /**
   * Where the keyboard focus goes when the pressed time control is gone (an effect let go, a way on gone, a menu
   * closed): to the button that lets time run.
   */
  function timeFocusBackup(key: string): string[] {
    return /^(time|desk|tempo|chip|way|coach)-/.test(key) ? ['time-play'] : [];
  }

  function restoreFocus(fallback: string | null): void {
    const key = focusKey ?? fallback;
    if (!key || !root.isConnected) return;
    const find = (k: string): HTMLElement | null => main.querySelector<HTMLElement>(`[data-focus="${CSS.escape(k)}"]`);
    const el = find(key) ?? (fallback ? find(fallback) : timeFocusBackup(key).reduce<HTMLElement | null>((found, k) => found ?? find(k), null));
    // While time runs, the page must not scroll by itself: the player is looking at the picture.
    el?.focus({ preventScroll: clockStop !== null });
  }

  const onKey = (event: KeyboardEvent): void => {
    if (event.key === 'Escape' && menuFor) {
      if (menuAt === 'list') keepFocus(`hs-${menuFor}`);
      menuFor = null;
      render();
    }
  };
  root.addEventListener('keydown', onKey);

  /** P lets time run or pauses it, N moves it on by one beat, wherever the focus is — except while typing or choosing. */
  const onShortcut = (event: KeyboardEvent): void => {
    const key = shortcutKey(event);
    if ((key !== 'n' && key !== 'p') || event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented || !root.isConnected) return;
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest('input, select, textarea, [contenteditable="true"]')) return;
    if (!state || paused || chapterBreak || !main.querySelector('[data-testid="time-play"]')) return;
    event.preventDefault();
    focusKey = focusedKey();
    if (key === 'n') stepBeat();
    else toggleTime();
  };
  document.addEventListener('keydown', onShortcut);

  const start = (s: AdventureState, texts: readonly string[]): void => {
    stopClock();
    state = s;
    menuFor = null;
    marked = [];
    chapterBreak = null;
    finishedSent = s.ended !== null;
    focusKey = null;
    motion = null;
    cameFrom.clear();
    stepwise = false;
    pressing = false;
    freshWays = [];
    lastText = texts.map(text);
    render();
  };

  return {
    newGame(opts: NewGameOptions) {
      const s = initialState(c, opts.seed);
      start(s, s.log);
    },
    restore(s) {
      // A finished adventure opened again says how it ended (its scene has nothing left to do).
      start(structuredClone(s), s.ended === null ? [] : [endingKey(s.ended)]);
    },
    serialize() {
      if (!state) throw new Error('adventure: no game started');
      return structuredClone(state);
    },
    pause() {
      paused = true;
      speech?.cancel();
      if (!clockStop) return;
      stopClock();
      render();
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
      stopClock();
      document.removeEventListener('visibilitychange', onVisibility);
      for (const e of ['pointerup', 'pointercancel', 'blur'] as const) window.removeEventListener(e, onLift);
      if (frame !== 0) cancelAnimationFrame(frame);
      frame = 0;
      document.removeEventListener('keydown', onShortcut);
      speech?.cancel();
      root.removeEventListener('keydown', onKey);
      clear(root);
      state = undefined;
    }
  };
}
