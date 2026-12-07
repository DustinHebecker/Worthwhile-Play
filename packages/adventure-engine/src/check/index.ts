/**
 * Content checker (docs/design/adventures.md § 8.3). Test-time only: games call it from their test
 * suites (`@wp/adventure-engine/check`), so it is never part of a game chunk.
 */
import { compile, type Compiled } from '../compile';
import { MAX_HOPS } from '../engine';
import { textKeys } from '../text';
import type { Adventure, Cond, Effect, Rule, Shape } from '../types';
import { canFinish, explore, openGoals, pathTo, type Exploration } from './explore';
import { keyOf, moves, type AState } from './interpret';

export { abstractOf, keyOf, moves, startState, type ARoom, type AState, type Move } from './interpret';
export { canFinish, explore, pathTo, type Exploration } from './explore';

/** Scene view box (docs/design/adventures.md § 6). */
export const VIEW_W = 1600;
export const VIEW_H = 900;
/** 44 CSS px at the minimum scene width of 640 px. */
export const MIN_TARGET = 110;
export const DEFAULT_BUDGET = 200_000;
/** Longest shortest solution of a time-room stage, in beats (design § 9.3). */
export const MAX_ROOM_BEATS = 60;
/** Story travels between eras on the shortest solution (design § 9.1: "at most ~4 times per playthrough"). */
export const MAX_ERA_TRAVELS = 4;

export type Catalogues = Readonly<Record<string, Readonly<Record<string, string>>>>;

export interface CheckOptions {
  /** Content text per locale; the first locale listed (or `en`) is the reference. */
  readonly texts?: Catalogues;
  readonly budget?: number;
}

export interface CheckReport {
  /** Problems that make the adventure unfit to ship (dead ends, unreachable endings, missing texts …). */
  readonly errors: string[];
  /** Things to look at (tiny hotspots, flags never read …). */
  readonly warnings: string[];
  readonly metrics: {
    readonly states: number;
    readonly edges: number;
    /** Actions on the shortest path to any ending (-1: none). */
    readonly shortestSolution: number;
    readonly endings: Readonly<Record<string, number>>;
    /** Time rooms: beats on the shortest solution per `room/stage` (the longest over the contexts it is entered in). */
    readonly rooms: Readonly<Record<string, number>>;
    /** Adventures with eras: changes of era on the shortest solution. */
    readonly eraTravels?: number;
  };
}

const show = (path: readonly unknown[]): string => (path.length === 0 ? '(start)' : path.map((a) => JSON.stringify(a)).join(' → '));
const PLACEHOLDER = /\{(\w+)\}/g;
const placeholders = (t: string): string => [...t.matchAll(PLACEHOLDER)].map((m) => m[1]).sort().join(',');

/** Keys a rule, an onEnter rule, a dialogue, a chapter or an ending produces — the coverage targets. */
const isRuleKey = (k: string): boolean => {
  const parts = k.split('.');
  const kind = parts[0] ?? '';
  if (kind === 'goal' || kind === 'item' || kind === 'clue' || kind === 'era') return false;
  if (kind === 'scene') return parts.length !== 3;
  if (kind === 'hs') return parts.length !== 4;
  // A fight's name is shown by the view's fight status, not by a rule.
  if (kind === 'duel') return parts[2] !== 'name' && parts[2] !== 'move';
  // Time objects (`obj.<id>.<state>`, `obj.<id>.blocked.<n>`): every state must be seen at the end of some beat,
  // every blocked power must be refusable — both count as shown.
  return true;
};

function* conds(c: Cond): Generator<Cond> {
  yield c;
  if ('all' in c) for (const x of c.all) yield* conds(x);
  if ('any' in c) for (const x of c.any) yield* conds(x);
  if ('not' in c) yield* conds(c.not);
}

/** Every condition and effect of the content, for the static usage checks. */
function usage(adv: Adventure): { conds: Cond[]; effects: Effect[] } {
  const cs: Cond[] = [];
  const es: Effect[] = [];
  const addCond = (c: Cond | undefined): void => void (c && cs.push(...conds(c)));
  const rules = (list: readonly Rule[] | undefined): void =>
    list?.forEach((r) => {
      addCond(r.when);
      es.push(...(r.then ?? []));
    });
  for (const sc of adv.scenes) {
    rules(sc.onEnter);
    for (const hs of sc.hotspots) {
      addCond(hs.visible);
      Object.values(hs.on ?? {}).forEach(rules);
      Object.values(hs.items ?? {}).forEach(rules);
      Object.values(hs.clues ?? {}).forEach(rules);
    }
  }
  adv.combinations.forEach((x) => rules(x.rules));
  adv.deductions.forEach((x) => rules(x.rules));
  for (const d of adv.duels ?? []) es.push(...(d.won ?? []));
  for (const room of adv.time?.rooms ?? []) {
    for (const st of room.stages) {
      addCond(st.goal);
      addCond(st.failure);
      es.push(...(st.solved ?? []));
    }
    for (const r of room.rules ?? []) addCond(r.when);
    for (const o of room.objects) {
      addCond(o.trigger);
      o.blocked?.forEach((b) => addCond(b.when));
    }
  }
  for (const d of adv.dialogues) for (const n of d.nodes) for (const o of n.options) {
    addCond(o.when);
    es.push(...(o.then ?? []));
  }
  for (const g of adv.goals) {
    addCond(g.active);
    addCond(g.done);
  }
  adv.chapters.forEach((ch) => addCond(ch.done));
  adv.endings.forEach((e) => addCond(e.when));
  adv.links?.forEach((l) => addCond(l.when));
  return { conds: cs, effects: es };
}

const bbox = (s: Shape): { x0: number; y0: number; x1: number; y1: number } => {
  if ('points' in s) {
    const xs = s.points.map((p) => p[0]);
    const ys = s.points.map((p) => p[1]);
    return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
  }
  return { x0: s.x, y0: s.y, x1: s.x + s.w, y1: s.y + s.h };
};

function staticChecks(c: Compiled, opts: CheckOptions, errors: string[], warnings: string[]): void {
  const { adv } = c;
  // Hotspot geometry.
  for (const sc of adv.scenes) for (const hs of sc.hotspots) {
    const b = bbox(hs.shape);
    const where = `hotspot ${sc.id}/${hs.id}`;
    if ('points' in hs.shape && hs.shape.points.length < 3) errors.push(`${where}: a polygon needs at least 3 points`);
    if (b.x0 < 0 || b.y0 < 0 || b.x1 > VIEW_W || b.y1 > VIEW_H) errors.push(`${where}: outside the ${VIEW_W}×${VIEW_H} view box`);
    if (b.x1 - b.x0 < MIN_TARGET || b.y1 - b.y0 < MIN_TARGET) warnings.push(`${where}: smaller than ${MIN_TARGET}×${MIN_TARGET} (the renderer pads its hit area)`);
  }
  // Flags and items: written/given somewhere and read/used somewhere.
  const { conds: cs, effects: es } = usage(adv);
  const startFlags = new Set(Object.keys(adv.start.flags ?? {}));
  for (const f of c.flags.keys()) {
    // A flow reads its network's sluices and basins and changes the basins.
    const flowsInto = (e: (typeof es)[number]): boolean => 'flow' in e && (c.networks.get(e.flow)?.basins.includes(f) ?? false);
    const readByFlow = es.some((e) => 'flow' in e && (flowsInto(e) || (c.networks.get(e.flow)?.sluices.some((sl) => sl.flag === f) ?? false)));
    // A fight's turn reads and writes its foe, self and step flags.
    const fights = (e: (typeof es)[number]): boolean => {
      const d = 'duel' in e ? c.duels.get(e.duel) : undefined;
      return d !== undefined && [d.foe, d.self, d.step].includes(f);
    };
    // The fight action plays any duel's turns too, so a duel's own flags count as read and written.
    const duelFlag = [...c.duels.values()].some((d) => [d.foe, d.self, d.step].includes(f));
    // The device reads its capacity and power flags.
    const deviceFlag = adv.time !== undefined && (adv.time.capacity === f || Object.values(adv.time.powers).includes(f));
    const written = duelFlag || startFlags.has(f) || es.some((e) => ('set' in e && e.set === f) || ('add' in e && e.add === f) || flowsInto(e) || fights(e));
    const read = duelFlag || deviceFlag || readByFlow || es.some(fights) || cs.some((x) => 'flag' in x && x.flag === f);
    if (!written) errors.push(`flag "${f}" is never set`);
    if (!read) warnings.push(`flag "${f}" is never read`);
  }
  const startItems = new Set(adv.start.items ?? []);
  for (const item of c.items) {
    if (!startItems.has(item) && !es.some((e) => 'give' in e && e.give === item)) errors.push(`item "${item}" is never given`);
    const usedSomewhere =
      adv.combinations.some((x) => x.items.includes(item)) ||
      adv.scenes.some((sc) => sc.hotspots.some((hs) => hs.items?.[item] !== undefined)) ||
      (adv.duels ?? []).some((d) => d.moves.some((m) => m.item === item)) ||
      cs.some((x) => ('has' in x && x.has === item) || ('used' in x && x.used === item));
    if (!usedSomewhere) warnings.push(`item "${item}" is never used`);
  }
  for (const clue of c.clues) if (!es.some((e) => 'learn' in e && e.learn === clue)) errors.push(`clue "${clue}" is never learned`);
  // Dialogue nodes reachable from the first node.
  for (const d of adv.dialogues) {
    const seen = new Set<string>([d.nodes[0]?.id ?? '']);
    const queue = [...seen];
    while (queue.length > 0) {
      const node = d.nodes.find((n) => n.id === queue.pop());
      for (const o of node?.options ?? []) {
        if (o.next === null || seen.has(o.next)) continue;
        seen.add(o.next);
        queue.push(o.next);
      }
    }
    for (const n of d.nodes) if (!seen.has(n.id)) errors.push(`dialogue ${d.id}/${n.id} cannot be reached from its first node`);
  }
  // Texts.
  if (opts.texts) {
    const keys = textKeys(adv);
    const locales = Object.keys(opts.texts);
    const ref = opts.texts.en ?? opts.texts[locales[0] ?? ''];
    for (const locale of locales) {
      const cat = opts.texts[locale] ?? {};
      for (const k of keys) {
        const t = cat[k];
        if (t === undefined || t.trim() === '') errors.push(`${locale}: missing text "${k}"`);
        else if (ref?.[k] !== undefined && placeholders(t) !== placeholders(ref[k])) errors.push(`${locale}: placeholders of "${k}" differ from the reference`);
      }
      const known = new Set(keys);
      for (const k of Object.keys(cat)) if (!known.has(k)) errors.push(`${locale}: unused text "${k}"`);
    }
  }
}

function dynamicChecks(c: Compiled, x: Exploration, errors: string[], warnings: string[]): CheckReport['metrics'] {
  const { adv } = c;
  if (x.overflow) {
    const [from, action] = x.overflow;
    const where = action === null ? 'at the start' : show([...pathTo(x, from), action]);
    errors.push(`scene-change loop: an action leads through more than ${MAX_HOPS} onEnter scene changes (the engine stops there): ${where}`);
  }
  if (x.unsettled) {
    const [from, action] = x.unsettled;
    const where = action === null ? 'at the start' : show([...pathTo(x, from), action]);
    errors.push(`time-room rules do not settle within 8 rounds (one change keeps causing another): ${where}`);
  }
  if (x.truncated) errors.push(`state budget exceeded: more than ${x.states.length} reachable states — split the content into chapters or simplify a puzzle`);
  const finish = canFinish(x);
  const endings: Record<string, number> = Object.fromEntries(adv.endings.map((e) => [e.id, -1]));
  x.states.forEach((s, i) => {
    if (s.ended !== null && (endings[s.ended] ?? -1) < 0) endings[s.ended] = pathTo(x, i).length;
  });
  for (const [id, len] of Object.entries(endings)) if (len < 0) errors.push(`ending "${id}" is unreachable`);
  const lengths = Object.values(endings).filter((n) => n >= 0);
  if (!x.truncated) {
    const dead = finish.findIndex((ok) => !ok);
    if (dead >= 0) {
      const count = finish.filter((ok) => !ok).length;
      errors.push(`dead end: ${count} reachable state(s) can no longer reach an ending; shortest way into one: ${show(pathTo(x, dead))}`);
    }
  }
  // Coverage.
  const reached = (pick: (s: (typeof x.states)[number]) => readonly string[]): Set<string> => new Set(x.states.flatMap(pick));
  const scenes = reached((s) => s.visited);
  const items = reached((s) => [...s.items, ...s.used]);
  const clues = reached((s) => s.clues);
  const goals = reached((s) => s.goalsDone);
  for (const sc of adv.scenes) if (!scenes.has(sc.id)) errors.push(`scene "${sc.id}" is unreachable`);
  for (const i of c.items) if (!items.has(i)) errors.push(`item "${i}" can never be obtained`);
  for (const cl of c.clues) if (!clues.has(cl)) errors.push(`clue "${cl}" can never be learned`);
  for (const g of adv.goals) if (!goals.has(g.id)) warnings.push(`goal "${g.id}" is never done`);
  for (const k of textKeys(adv)) {
    if (!isRuleKey(k) || x.fired.has(k)) continue;
    const isObjState = k.startsWith('obj.') && k.split('.').length === 3;
    errors.push(isObjState ? `never shown: "${k}" (no beat ever ends with the time object in this state)` : `never shown: "${k}" (its rule, option or chapter can never fire)`);
  }
  // Hints: every state where the player acts on their own has an open goal.
  const noGoal = x.states.findIndex((s) => s.ended === null && s.dialogue === null && openGoals(c, s).length === 0);
  if (noGoal >= 0) errors.push(`no open goal (so no hint) after: ${show(pathTo(x, noGoal))}`);
  const rooms = x.truncated ? {} : roomChecks(x, errors);
  const metrics = { states: x.states.length, edges: x.edges.reduce((n, e) => n + e.length, 0), shortestSolution: lengths.length > 0 ? Math.min(...lengths) : -1, endings, rooms };
  if (c.eras.size === 0) return metrics;
  if (!x.truncated) forwardOnly(c, x, errors);
  return { ...metrics, eraTravels: eraTravels(c, x, errors) };
}

/** Changes of era along the shortest solution (story travel, § 9.1); more than MAX_ERA_TRAVELS is an error. */
function eraTravels(c: Compiled, x: Exploration, errors: string[]): number {
  const end = x.states.findIndex((s) => s.ended !== null);
  if (end < 0) return 0;
  const eras: number[] = [];
  for (let i: number | undefined = end; i !== undefined; i = x.parent[i]?.[0]) eras.unshift(c.sceneEra.get(x.states[i]?.scene ?? '') ?? -1);
  const n = eras.filter((e, i) => i > 0 && e !== eras[i - 1]).length;
  if (n > MAX_ERA_TRAVELS) errors.push(`story travel: the shortest solution changes the era ${n} times (at most ${MAX_ERA_TRAVELS}, design § 9.1)`);
  return n;
}

/**
 * P13, forward causality (§ 9.6, T7): in every reachable state, what the player can do and what it leads to must not
 * depend on facts of a later era than the current one (era flags and solved time rooms of later-era scenes). The
 * check compares every state with a copy whose later-era facts are reset: the same moves must exist, fire the same
 * texts and lead to the same states (later-era facts set aside; a move that arrives in a later era is compared by
 * its existence only — there those facts may matter). `compile` rejects backward reads where the era of the content
 * is known; this finds them in content without a place (combinations, deductions, dialogues, goals, chapters).
 */
function forwardOnly(c: Compiled, x: Exploration, errors: string[]): void {
  const laterFacts = (era: number): { flags: string[]; rooms: string[] } => ({
    flags: [...c.flagEra].filter(([, e]) => e > era).map(([f]) => f),
    rooms: [...c.rooms.values()].filter((r) => (c.sceneEra.get(r.def.scene) ?? -1) > era).map((r) => r.def.id)
  });
  const strip = (s: AState, later: { flags: string[]; rooms: string[] }): AState => {
    const t = structuredClone(s);
    for (const f of later.flags) delete t.flags[f];
    for (const r of later.rooms) delete t.stages[r];
    return t;
  };
  const signature = (s: AState, era: number, later: { flags: string[]; rooms: string[] }): string =>
    JSON.stringify(
      moves(c, s)
        .map((m) => JSON.stringify((c.sceneEra.get(m.next.scene) ?? -1) > era ? [m.action] : [m.action, keyOf(strip(m.next, later)), [...m.fired].sort()]))
        .sort()
    );
  let first = -1;
  let count = 0;
  x.states.forEach((s, i) => {
    const era = c.sceneEra.get(s.scene) ?? -1;
    const later = laterFacts(era);
    const t = strip(s, later);
    if (keyOf(t) === keyOf(s) || signature(s, era, later) === signature(t, era, later)) return;
    count++;
    if (first < 0) first = i;
  });
  if (first < 0) return;
  const era = c.adv.eras?.[c.sceneEra.get(x.states[first]?.scene ?? '') ?? -1]?.id;
  errors.push(`forward causality (P13): in ${count} state(s) of an earlier era, what the player can do depends on facts of a later era; first in era "${era}" after: ${show(pathTo(x, first))}`);
}

/**
 * Time rooms (§ 8.3.6, § 9.3): from every entry state the explorer reached (the target of a Reset room, so every
 * context the room is entered in), the current stage must be solvable inside the room — explored beat by beat,
 * so no reaction speed is assumed — and its shortest solution must take at most MAX_ROOM_BEATS beats.
 */
function roomChecks(x: Exploration, errors: string[]): Record<string, number> {
  const entries = new Set<number>();
  x.edges.forEach((out) => out.forEach(([a, j]) => a.a === 'resetRoom' && entries.add(j)));
  const best: Record<string, number> = {};
  const unsolvable = new Set<string>();
  for (const j of [...entries].sort((a, b) => a - b)) {
    const room = x.states[j]?.room;
    if (!room) continue;
    const stage = x.states[j]?.stages[room.id] ?? 0;
    const key = `${room.id}/${stage}`;
    const beats = shortestSolve(x, j, room.id, stage);
    if (beats >= 0) best[key] = Math.max(best[key] ?? 0, beats);
    else if (!unsolvable.has(key)) {
      unsolvable.add(key);
      errors.push(`time room "${room.id}" stage ${stage} cannot be solved from its entry state, reached by: ${show(pathTo(x, j))}`);
    }
  }
  for (const [key, beats] of Object.entries(best)) {
    if (beats > MAX_ROOM_BEATS) errors.push(`time room ${key}: the shortest solution takes ${beats} beats (at most ${MAX_ROOM_BEATS})`);
  }
  return best;
}

/** Fewest beats from state `from` until stage `stage` of room `id` is solved, moving only inside the room (-1: never). */
function shortestSolve(x: Exploration, from: number, id: string, stage: number): number {
  const dist = new Map<number, number>([[from, 0]]);
  const buckets: number[][] = [[from]];
  let found = -1;
  for (let d = 0; d < buckets.length && (found < 0 || d < found); d++) {
    for (const i of buckets[d] ?? []) {
      if (dist.get(i) !== d) continue;
      for (const [, j, b] of x.edges[i] ?? []) {
        const t = x.states[j];
        if (!t) continue;
        if ((t.stages[id] ?? 0) > stage) {
          if (found < 0 || d + b < found) found = d + b;
        } else if (t.room?.id === id && (t.stages[id] ?? 0) === stage && (dist.get(j) ?? Infinity) > d + b) {
          dist.set(j, d + b);
          (buckets[d + b] ??= []).push(j);
        }
      }
    }
  }
  return found;
}

/**
 * Checks an adventure: content structure (via `compile`), texts, geometry, usage, and an exhaustive
 * exploration with an independent interpreter — completable, every ending reachable, no dead ends,
 * full coverage, an open goal (hint) in every state.
 */
export function checkAdventure(adv: Adventure, opts: CheckOptions = {}): CheckReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  let c: Compiled;
  try {
    c = compile(adv);
  } catch (e) {
    return { errors: [(e as Error).message], warnings, metrics: { states: 0, edges: 0, shortestSolution: -1, endings: {}, rooms: {} } };
  }
  staticChecks(c, opts, errors, warnings);
  const metrics = dynamicChecks(c, explore(c, opts.budget ?? DEFAULT_BUDGET), errors, warnings);
  return { errors, warnings, metrics };
}
