/**
 * Content checker (docs/design/adventures.md § 8.3). Test-time only: games call it from their test
 * suites (`@wp/adventure-engine/check`), so it is never part of a game chunk.
 */
import { compile, type Compiled } from '../compile';
import { MAX_HOPS } from '../engine';
import { optionalTextKeys, sceneDescKey, textKeys } from '../text';
import { POWERS, type Action, type Adventure, type Cond, type Effect, type Power, type Rule, type Shape, type TimeRoom } from '../types';
import { staleExamine, staleScenes } from './examine';
import { canFinish, explore, openGoals, pathTo, type Exploration } from './explore';
import { forwardCheck, type ForwardCheck } from './forward';
import { identities, moves, test, type AState, type Move } from './interpret';

export { abstractOf, keyOf, moves, readClues, startState, type ARoom, type AState, type Move } from './interpret';
export { canFinish, explore, pathTo, type Exploration } from './explore';

/** Scene view box (docs/design/adventures.md § 6). */
export const VIEW_W = 1600;
export const VIEW_H = 900;
/** 44 CSS px at the minimum scene width of 640 px. */
export const MIN_TARGET = 110;
export const DEFAULT_BUDGET = 200_000;
/** Longest shortest solution of a time-room stage, in beats (design § 9.3). */
export const MAX_ROOM_BEATS = 60;
/** Story travels between eras on the shortest solution unless the adventure declares `maxEraTravels` (design § 9.1). */
export const MAX_ERA_TRAVELS = 4;

export type Catalogues = Readonly<Record<string, Readonly<Record<string, string>>>>;

export interface CheckOptions {
  /** Content text per locale; the first locale listed (or `en`) is the reference. */
  readonly texts?: Catalogues;
  readonly budget?: number;
  /** States the capacity check (P16) may visit per room stage (default DEFAULT_BUDGET, design § 8.3: ≤ 200 k per room). */
  readonly roomBudget?: number;
  /**
   * Profiling (tests and docs only): milliseconds per phase are added here — `compile`, `static` (geometry, usage,
   * texts), `explore` (the breadth-first search), `p13` (forward causality, run inside the search), `graph` (dead
   * ends, coverage, hints), `p17` (stale examine texts and scene descriptions, P17 and P18), `roomShortest`, `p15`, `minCapacity`, `p16`, `eraTravels`.
   */
  readonly timings?: Record<string, number>;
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
    /**
     * Adventures with time rooms: the fewest distinct powers that solve each `room/stage` (the fewest over the contexts
     * it is entered in; P15 holds it to the room's `needs.powers`).
     */
    readonly minPowers?: Readonly<Record<string, number>>;
    /**
     * Adventures with time rooms: the smallest capacity that solves each `room/stage` (over its contexts). Left out
     * when a condition reads the capacity flag (it is computed by leaving out moves, which is exact only otherwise);
     * P16 re-explores declared rooms either way.
     */
    readonly minCapacity?: Readonly<Record<string, number>>;
    /** Adventures with eras: changes of era on the shortest solution. */
    readonly eraTravels?: number;
  };
}

/** Runs `f`, adding its milliseconds to `phase` (no-op without a timings record). */
type Timer = <R>(phase: string, f: () => R) => R;
const timer = (into: Record<string, number> | undefined): Timer =>
  into === undefined
    ? (_phase, f) => f()
    : (phase, f) => {
        const t0 = performance.now();
        try {
          return f();
        } finally {
          into[phase] = (into[phase] ?? 0) + performance.now() - t0;
        }
      };

const show = (path: readonly unknown[]): string => (path.length === 0 ? '(start)' : path.map((a) => JSON.stringify(a)).join(' → '));
const PLACEHOLDER = /\{(\w+)\}/g;
const placeholders = (t: string): string => [...t.matchAll(PLACEHOLDER)].map((m) => m[1]).sort().join(',');

/** Keys a rule, an onEnter rule, a dialogue, a chapter or an ending produces — the coverage targets. */
const isRuleKey = (k: string): boolean => {
  const parts = k.split('.');
  const kind = parts[0] ?? '';
  if (kind === 'goal' || kind === 'item' || kind === 'clue' || kind === 'era' || kind === 'guise') return false;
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
  adv.guises?.forEach((x) => addCond(x.when));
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
    // A step of a pursuit reads and writes where you and the follower are.
    const follows = (e: (typeof es)[number]): boolean => {
      const p = 'pursue' in e ? c.pursuits.get(e.pursue)?.def : undefined;
      return p !== undefined && [p.self, p.foe].includes(f);
    };
    // The fight action plays any duel's turns too, so a duel's own flags count as read and written.
    const duelFlag = [...c.duels.values()].some((d) => [d.foe, d.self, d.step].includes(f));
    // The device reads its capacity and power flags.
    const deviceFlag = adv.time !== undefined && (adv.time.capacity === f || Object.values(adv.time.powers).includes(f));
    const written = duelFlag || startFlags.has(f) || es.some((e) => ('set' in e && e.set === f) || ('add' in e && e.add === f) || flowsInto(e) || fights(e) || follows(e));
    const read = duelFlag || deviceFlag || readByFlow || es.some(fights) || es.some(follows) || cs.some((x) => 'flag' in x && x.flag === f);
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
      const id = queue.pop();
      const node = d.nodes.find((n) => n.id === id);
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
    const optional = optionalTextKeys(adv);
    const locales = Object.keys(opts.texts);
    const ref = opts.texts.en ?? opts.texts[locales[0] ?? ''];
    for (const locale of locales) {
      const cat = opts.texts[locale] ?? {};
      for (const k of keys) {
        const t = cat[k];
        if (t === undefined || t.trim() === '') errors.push(`${locale}: missing text "${k}"`);
        else if (ref?.[k] !== undefined && placeholders(t) !== placeholders(ref[k])) errors.push(`${locale}: placeholders of "${k}" differ from the reference`);
      }
      // Optional keys (way labels): once the reference has one, every locale must; a locale may not have one the
      // reference lacks (it would show a label the reference locale never shows).
      for (const k of optional) {
        if (ref?.[k] === undefined) {
          if (cat[k] !== undefined) errors.push(`${locale}: has a way label the reference lacks: "${k}"`);
          continue;
        }
        const t = cat[k];
        if (t === undefined || t.trim() === '') errors.push(`${locale}: missing text "${k}"`);
        else if (placeholders(t) !== placeholders(ref[k])) errors.push(`${locale}: placeholders of "${k}" differ from the reference`);
      }
      const known = new Set([...keys, ...optional]);
      for (const k of Object.keys(cat)) if (!known.has(k)) errors.push(`${locale}: unused text "${k}"`);
    }
  }
}

/** Endings, dead ends, coverage and hints over the explored graph. */
function graphChecks(c: Compiled, x: Exploration, errors: string[], warnings: string[]): { endings: Record<string, number>; lengths: number[] } {
  const { adv } = c;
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
  const clues = x.learned;
  const goals = reached((s) => s.goalsDone);
  for (const sc of adv.scenes) if (!scenes.has(sc.id)) errors.push(`scene "${sc.id}" is unreachable`);
  for (const i of c.items) if (!items.has(i)) errors.push(`item "${i}" can never be obtained`);
  for (const cl of c.clues) if (!clues.has(cl)) errors.push(`clue "${cl}" can never be learned`);
  for (const g of adv.goals) if (!goals.has(g.id)) warnings.push(`goal "${g.id}" is never done`);
  // Scene description variants are shown in every state where they are the first to hold.
  const descs = new Set<string>();
  for (const s of x.states) {
    const n = c.scenes.get(s.scene)?.desc?.findIndex((d) => d.when === undefined || test(d.when, s, c)) ?? -1;
    if (n >= 0) descs.add(sceneDescKey(s.scene, n));
  }
  for (const k of textKeys(adv)) {
    if (!isRuleKey(k) || x.fired.has(k) || descs.has(k)) continue;
    const isObjState = k.startsWith('obj.') && k.split('.').length === 3;
    const isDesc = /^scene\.[^.]+\.desc\.\d+$/.test(k);
    errors.push(
      isObjState
        ? `never shown: "${k}" (no beat ever ends with the time object in this state)`
        : isDesc
          ? `never shown: "${k}" (no reachable state is described by this variant)`
          : `never shown: "${k}" (its rule, option or chapter can never fire)`
    );
  }
  // Hints: every state where the player acts on their own has an open goal.
  const noGoal = x.states.findIndex((s) => s.ended === null && s.dialogue === null && openGoals(c, s).length === 0);
  if (noGoal >= 0) errors.push(`no open goal (so no hint) after: ${show(pathTo(x, noGoal))}`);
  return { endings, lengths };
}

function dynamicChecks(c: Compiled, x: Exploration, forward: ForwardCheck | null, errors: string[], warnings: string[], budget: number, tm: Timer): CheckReport['metrics'] {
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
  const { endings, lengths } = tm('graph', () => graphChecks(c, x, errors, warnings));
  if (!x.truncated) errors.push(...tm('p17', () => [...staleExamine(c, x, show), ...staleScenes(c, x, show)]));
  const room = x.truncated ? { rooms: {}, minPowers: {}, minCapacity: {} } : roomChecks(c, x, errors, budget, tm);
  const metrics = {
    states: x.states.length,
    edges: x.edges.reduce((n, e) => n + e.length, 0),
    shortestSolution: lengths.length > 0 ? Math.min(...lengths) : -1,
    endings,
    rooms: room.rooms,
    ...(adv.time ? { minPowers: room.minPowers, minCapacity: room.minCapacity } : {})
  };
  if (c.eras.size === 0) return metrics;
  if (!x.truncated && forward) forwardReport(c, x, forward, errors);
  return { ...metrics, eraTravels: tm('eraTravels', () => eraTravels(c, x, errors)) };
}

/** Reports P13 (forward causality, see `forward.ts`): the states of an earlier era that depend on a later-era fact. */
function forwardReport(c: Compiled, x: Exploration, forward: ForwardCheck, errors: string[]): void {
  const { count, first } = forward.result();
  if (first < 0) return;
  const era = c.adv.eras?.[c.sceneEra.get(x.states[first]?.scene ?? '') ?? -1]?.id;
  errors.push(`forward causality (P13): in ${count} state(s) of an earlier era, what the player can do depends on facts of a later era; first in era "${era}" after: ${show(pathTo(x, first))}`);
}

/** Changes of era along the shortest solution (story travel, § 9.1); more than the adventure's limit is an error. */
function eraTravels(c: Compiled, x: Exploration, errors: string[]): number {
  const end = x.states.findIndex((s) => s.ended !== null);
  if (end < 0) return 0;
  const eras: number[] = [];
  for (let i: number | undefined = end; i !== undefined; i = x.parent[i]?.[0]) eras.unshift(c.sceneEra.get(x.states[i]?.scene ?? '') ?? -1);
  const n = eras.filter((e, i) => i > 0 && e !== eras[i - 1]).length;
  const max = c.adv.maxEraTravels ?? MAX_ERA_TRAVELS;
  if (n > max) errors.push(`story travel: the shortest solution changes the era ${n} times (at most ${max}, design § 9.1)`);
  return n;
}

/** Per `room/stage` results of the time-room checks (see CheckReport metrics). */
interface RoomMetrics {
  rooms: Record<string, number>;
  minPowers: Record<string, number>;
  minCapacity: Record<string, number>;
}

/**
 * Time rooms (§ 8.3.6, § 9.3, § 9.8): from every entry state the explorer reached (the target of a Reset room, so every
 * context the room is entered in), the current stage must be solvable inside the room — explored beat by beat,
 * so no reaction speed is assumed — and its shortest solution must take at most MAX_ROOM_BEATS beats. Per stage the
 * checker also measures the fewest distinct powers and the smallest capacity that solve it, and holds the stage to
 * its declared `needs` (P15, P16).
 */
function roomChecks(c: Compiled, x: Exploration, errors: string[], budget: number, tm: Timer): RoomMetrics {
  const entries = new Set<number>();
  x.edges.forEach((out) => out.forEach(([a, j]) => a.a === 'resetRoom' && entries.add(j)));
  const best: Record<string, number> = {};
  const unsolvable = new Set<string>();
  /** Entry states per `room/stage`, in breadth-first order (shortest paths first). */
  const byStage = new Map<string, number[]>();
  for (const j of [...entries].sort((a, b) => a - b)) {
    const room = x.states[j]?.room;
    if (!room) continue;
    const stage = x.states[j]?.stages[room.id] ?? 0;
    const key = `${room.id}/${stage}`;
    const beats = tm('roomShortest', () => shortestSolve(x, j, room.id, stage));
    if (beats >= 0) {
      best[key] = Math.max(best[key] ?? 0, beats);
      byStage.set(key, [...(byStage.get(key) ?? []), j]);
    } else if (!unsolvable.has(key)) {
      unsolvable.add(key);
      errors.push(`time room "${room.id}" stage ${stage} cannot be solved from its entry state, reached by: ${show(pathTo(x, j))}`);
    }
  }
  for (const [key, beats] of Object.entries(best)) {
    if (beats > MAX_ROOM_BEATS) errors.push(`time room ${key}: the shortest solution takes ${beats} beats (at most ${MAX_ROOM_BEATS})`);
  }
  const minPowers: Record<string, number> = {};
  const minCapacity: Record<string, number> = {};
  const time = c.adv.time;
  if (!time) return { rooms: best, minPowers, minCapacity };
  // Leaving out lasting powers is the same as having less capacity only while no condition reads the capacity flag.
  const capacityRead = usage(c.adv).conds.some((k) => 'flag' in k && k.flag === time.capacity);
  for (const [key, list] of byStage) {
    const [id, n] = key.split('/') as [string, string];
    const stage = Number(n);
    const room = time.rooms.find((r) => r.id === id) as TimeRoom;
    const needs = { ...room.needs, ...room.stages[stage]?.needs };
    // Powers (P15): the fewest over the entry contexts; the first context that reaches it is reported.
    let fewest: { entry: number; powers: readonly Power[] } | null = null;
    for (const j of list) {
      const p = tm('p15', () => fewestPowers(x, j, id, stage));
      if (fewest === null || p.length < fewest.powers.length) fewest = { entry: j, powers: p };
    }
    const f = fewest as { entry: number; powers: readonly Power[] };
    minPowers[key] = f.powers.length;
    if (needs.powers !== undefined && f.powers.length < needs.powers) {
      const which = f.powers.length === 0 ? 'none' : f.powers.join(', ');
      errors.push(`time room "${id}" stage ${stage} can be solved with ${f.powers.length} distinct power(s) (${which}), fewer than its needs.powers ${needs.powers} (P15); entered by: ${show(pathTo(x, f.entry))}`);
    }
    if (!capacityRead) minCapacity[key] = tm('minCapacity', () => Math.min(...list.map((j) => smallestCapacity(x, j, id, stage, flagOf(x.states[j] as AState, time.capacity)))));
    // Capacity (P16): explore the room again from every entry context with one unit of capacity less than declared.
    const capacity = needs.capacity;
    if (capacity === undefined) continue;
    const below = tm('p16', () => solvesAtCapacity(c, x, list, id, stage, capacity - 1, budget));
    if (below === 'budget') errors.push(`time room "${id}" stage ${stage}: the capacity check (P16) stopped at the state budget of ${budget} — needs.capacity ${capacity} is not proven`);
    else if (below >= 0) errors.push(`time room "${id}" stage ${stage} can still be solved with capacity ${capacity - 1}, below its needs.capacity ${capacity} (P16); entered by: ${show(pathTo(x, below))}`);
  }
  return { rooms: best, minPowers, minCapacity };
}

const flagOf = (s: AState, f: string): number => s.flags[f] ?? 0;
/** Capacity in use in a state's room run (rewinds take none), leaving out the object a power is put on. */
const inUse = (s: AState, except: string): number => Object.entries(s.room?.effects ?? {}).filter(([o, p]) => o !== except && p !== 'rewind').length;
/** Every set of powers, smallest first (bit k = POWERS[k]). */
const POWER_SETS: readonly (readonly Power[])[] = Array.from({ length: 1 << POWERS.length }, (_, m) => POWERS.filter((_p, k) => (m >> k) % 2 === 1)).sort((a, b) => a.length - b.length);

/**
 * Whether stage `stage` of room `id` can be solved from state `from` inside the room, taking only the explored moves
 * `allow` keeps. Leaving out moves only removes edges, so this needs no new states.
 */
function solvesWithin(x: Exploration, from: number, id: string, stage: number, allow: (s: AState, a: Action) => boolean): boolean {
  const seen = new Set<number>([from]);
  const queue = [from];
  while (queue.length > 0) {
    const i = queue.pop() as number;
    const s = x.states[i] as AState;
    for (const [a, j] of x.edges[i] ?? []) {
      if (!allow(s, a)) continue;
      const t = x.states[j] as AState;
      if ((t.stages[id] ?? 0) > stage) return true;
      if (t.room?.id === id && !seen.has(j)) {
        seen.add(j);
        queue.push(j);
      }
    }
  }
  return false;
}

/**
 * The fewest distinct powers that solve the stage from `from` (P15): the smallest set of powers such that the stage
 * is solvable with power moves of that set only — exactly the fewest power kinds any solving path applies (a path
 * applying the set U is allowed under U). Releases, waits and refused (blocked) uses change nothing and do not count.
 * The caller knows the stage is solvable, so the set of all powers always succeeds.
 */
function fewestPowers(x: Exploration, from: number, id: string, stage: number): readonly Power[] {
  return POWER_SETS.find((set) => solvesWithin(x, from, id, stage, (_s, a) => a.a !== 'power' || set.includes(a.power))) as readonly Power[];
}

/**
 * The smallest capacity that solves the stage from `from` (metric only): with capacity k a lasting power can be
 * used only while fewer than k effects are active, so this keeps those moves of the exploration only. Exact while no
 * condition reads the capacity flag (the caller checks); `most` (the capacity at entry) always succeeds.
 */
function smallestCapacity(x: Exploration, from: number, id: string, stage: number, most: number): number {
  let k = 0;
  while (k < most && !solvesWithin(x, from, id, stage, (s, a) => a.a !== 'power' || a.power === 'rewind' || inUse(s, a.obj) < k)) k++;
  return k;
}

/**
 * P16: explores the room again with the interpreter, from every entry context with its capacity flag set to
 * `capacity` (the room restarted under it, so its entry is exact even if content reads the flag), within the room
 * and stage. Returns the first entry from which the stage is still solved, -1 if none is, or 'budget' when more than
 * `budget` states would be needed (contexts that differ only in their capacity share their states). Exported for tests.
 */
export function solvesAtCapacity(c: Compiled, x: Exploration, entries: readonly number[], id: string, stage: number, capacity: number, budget: number): number | 'budget' {
  const flag = (c.adv.time as { capacity: string }).capacity;
  const idOf = identities(c);
  const seen = new Set<string>();
  for (const j of entries) {
    const from = x.states[j] as AState;
    const s: AState = { ...from, flags: { ...from.flags, [flag]: capacity } };
    const queue = moves(c, s).filter((m) => m.action.a === 'resetRoom').map((m) => m.next);
    for (const q of queue) seen.add(idOf(q));
    while (queue.length > 0) {
      for (const m of moves(c, queue.pop() as AState)) {
        const t = m.next;
        if ((t.stages[id] ?? 0) > stage) return j;
        const key = idOf(t);
        if (t.room?.id !== id || seen.has(key)) continue;
        if (seen.size >= budget) return 'budget';
        seen.add(key);
        queue.push(t);
      }
    }
  }
  return -1;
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
  const tm = timer(opts.timings);
  let c: Compiled;
  try {
    c = tm('compile', () => compile(adv));
  } catch (e) {
    return { errors: [(e as Error).message], warnings, metrics: { states: 0, edges: 0, shortestSolution: -1, endings: {}, rooms: {} } };
  }
  tm('static', () => staticChecks(c, opts, errors, warnings));
  // P13 runs inside the exploration, on the moves the explorer computes anyway.
  const forward = c.eras.size > 0 ? forwardCheck(c) : null;
  const visit = forward && opts.timings ? (i: number, s: AState, ms: readonly Move[]) => tm('p13', () => forward.visit(i, s, ms)) : forward?.visit;
  const p13Before = opts.timings?.p13 ?? 0;
  const x = tm('explore', () => explore(c, opts.budget ?? DEFAULT_BUDGET, visit));
  // The search's own time, without the P13 hook.
  if (opts.timings) opts.timings.explore = (opts.timings.explore ?? 0) - ((opts.timings.p13 ?? 0) - p13Before);
  // Who you pass for: every guise is the first that holds in some state.
  const shown = new Set(adv.guises ? x.states.map((s) => adv.guises?.find((u) => test(u.when, s, c))?.id) : []);
  for (const u of adv.guises ?? []) if (!shown.has(u.id)) errors.push(`guise "${u.id}" is never shown`);
  const metrics = dynamicChecks(c, x, forward, errors, warnings, opts.roomBudget ?? DEFAULT_BUDGET, tm);
  return { errors, warnings, metrics };
}
