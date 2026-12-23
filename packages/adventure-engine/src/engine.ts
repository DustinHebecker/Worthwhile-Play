import { pairKey, type Compiled, type CompiledObject, type CompiledRoom } from './compile';
import { holds, own } from './cond';
import {
  blockedKey, chapterKey, clueOnKey, comboKey, deduceKey, duelKey, endingKey, enterKey, hintKey, hotspotKey, intentKey, itemOnKey, lineKey, optionKey, roomKey, sceneDescKey, sceneKey, verbKey
} from './text';
import {
  advance, blockedBy, current, enterRoom, granted, marked, MAX_WAIT, normalizeTime, powerRefusal, pushHistory, rewindTarget, setEffect, setObject, settleRules, startRoom, TICKS, timeOf
} from './time';
import { POWERS, type Action, type AdventureState, type Duel, type Effect, type GameEvent, type Hotspot, type Power, type RefusalReason, type RoomRun, type Rule, type StepResult, type Verb } from './types';

export { holds };

/** Text keys kept in `state.log` (display only). */
export const LOG_MAX = 50;
/** Hint tiers per goal. */
export const HINT_TIERS = 3;
/** Scene changes in one step (onEnter rules may move on). Further moves are ignored; the content checker (`checkAdventure`) reports such loops as errors. */
export const MAX_HOPS = 8;

const firstMatch = (c: Compiled, rules: readonly Rule[] | undefined, s: AdventureState): number =>
  rules ? rules.findIndex((r) => r.when === undefined || holds(r.when, s, c)) : -1;

// ── Effects (mutate the step's private working copy) ───────────────────────────────────────────

interface Work {
  readonly c: Compiled;
  readonly s: AdventureState;
  readonly text: string[];
  readonly events: GameEvent[];
}

const setFlag = (w: Work, id: string, value: number): void => {
  const v = Math.max(0, Math.min(w.c.flags.get(id) ?? 0, value));
  if (v === 0) delete w.s.flags[id];
  else w.s.flags[id] = v;
};

function apply(w: Work, effects: readonly Effect[] | undefined, hops = 0): void {
  for (const e of effects ?? []) {
    const { s } = w;
    if ('set' in e) setFlag(w, e.set, e.to);
    else if ('add' in e) setFlag(w, e.add, own(s.flags, e.add) + e.by);
    else if ('give' in e) {
      if (!s.items.includes(e.give) && !s.used.includes(e.give)) {
        s.items.push(e.give);
        w.events.push({ type: 'gained', item: e.give });
      }
    } else if ('take' in e) {
      const i = s.items.indexOf(e.take);
      if (i >= 0) {
        s.items.splice(i, 1);
        s.used.push(e.take);
        if (s.selected === e.take) s.selected = null;
        w.events.push({ type: 'used', item: e.take });
      }
    } else if ('learn' in e) {
      if (!s.clues.includes(e.learn)) {
        s.clues.push(e.learn);
        w.events.push({ type: 'learned', clue: e.learn });
      }
    } else if ('go' in e) enter(w, e.go, hops + 1);
    else if ('travelEra' in e) travelEra(w, e.travelEra, e.at, hops);
    else if ('obj' in e) {
      const run = s.time?.room;
      if (run) setObject(w.c, run, e.obj, e.to);
    } else if ('flow' in e) flow(w, e.flow);
    else if ('duel' in e) duel(w, e.duel, e.move, hops);
    else if ('pursue' in e) pursue(w, e.pursue, e.to);
    else {
      const node = w.c.dialogues.get(e.dialogue)?.nodes[0];
      if (node) {
        s.dialogue = { id: e.dialogue, node: node.id };
        w.text.push(lineKey(e.dialogue, node.id));
        w.events.push({ type: 'dialogue', id: e.dialogue, node: node.id });
      }
    }
  }
}

/**
 * Story travel (§ 9.1, § 9.6): to `at`, or to the current scene's location in the target era (`compile` makes sure
 * one of them exists where the effect can fire). The era is derived from the scene, so nothing else is stored.
 */
function travelEra(w: Work, era: string, at: string | undefined, hops: number): void {
  const loc = w.c.scenes.get(w.s.scene)?.location;
  const to = at ?? (loc === undefined ? undefined : w.c.sceneAt.get(`${loc}/${era}`));
  if (to === undefined) return;
  if (w.c.sceneEra.get(to) !== w.c.sceneEra.get(w.s.scene)) w.events.push({ type: 'era', era });
  enter(w, to, hops + 1);
}

/** Lets a network's water settle: the first open sluice that can move a unit downhill does, until none can. */
function flow(w: Work, id: string): void {
  const net = w.c.networks.get(id);
  if (!net) return;
  const level = (b: string): number => own(w.s.flags, b);
  for (;;) {
    const sl = net.sluices.find((x) => own(w.s.flags, x.flag) > 0 && level(x.from) > 0 && level(x.to) < (w.c.flags.get(x.to) ?? 0));
    if (!sl) return;
    setFlag(w, sl.from, level(sl.from) - 1);
    setFlag(w, sl.to, level(sl.to) + 1);
  }
}

/** You go to a place of the plan; then the follower takes one way along the shortest route, unless near enough already. */
function pursue(w: Work, id: string, place: string): void {
  const p = w.c.pursuits.get(id);
  const to = p?.index.get(place);
  if (!p || to === undefined) return;
  setFlag(w, p.def.self, to);
  const at = own(w.s.flags, p.def.foe);
  const stands = (p.ways[at]?.[to] ?? 0) > p.def.keeps ? (p.next[at]?.[to] ?? at) : at;
  setFlag(w, p.def.foe, stands);
  const { scene, hs } = p.def.shown;
  const n = firstMatch(w.c, w.c.scenes.get(scene)?.hotspots.find((h) => h.id === hs)?.on?.examine, w.s);
  if (n >= 0) w.text.push(verbKey(scene, hs, 'examine', n));
}

/** One turn of a fight: the move meets the foe's current intent; then the next intent is announced (§ 10.4). */
function duel(w: Work, id: string, moveId: string, hops: number): void {
  const d = w.c.duels.get(id);
  const move = d?.moves.find((m) => m.id === moveId);
  if (!d || !move) return;
  const { s } = w;
  const max = (f: string): number => w.c.flags.get(f) ?? 0;
  const intent = d.intents[own(s.flags, d.step) % d.intents.length] as Duel['intents'][number];
  const armed = move.item === undefined || s.items.includes(move.item);
  const lands = move.on === undefined || move.on.includes(intent.id);
  const dealt = intent.guard || !armed || !lands ? 0 : move.damage;
  setFlag(w, d.foe, own(s.flags, d.foe) + dealt);
  if (own(s.flags, d.foe) >= max(d.foe)) {
    setFlag(w, d.step, 0);
    w.text.push(duelKey(id, 'won'));
    apply(w, d.won, hops);
    return;
  }
  const taken = move.blocks?.includes(intent.id) ? 0 : intent.hits;
  setFlag(w, d.self, own(s.flags, d.self) + taken);
  if (own(s.flags, d.self) >= max(d.self)) {
    for (const f of [d.foe, d.self, d.step]) setFlag(w, f, 0);
    w.text.push(duelKey(id, 'lost'), intentKey(id, (d.intents[0] as Duel['intents'][number]).id));
    return;
  }
  const next = (own(s.flags, d.step) + 1) % d.intents.length;
  setFlag(w, d.step, next);
  w.text.push(intentKey(id, (d.intents[next] as Duel['intents'][number]).id));
}

/** Moves to a scene and runs its first matching onEnter rule. */
function enter(w: Work, scene: string, hops: number): void {
  if (hops > MAX_HOPS) return;
  const { s } = w;
  s.scene = scene;
  if (!s.visited.includes(scene)) s.visited.push(scene);
  w.events.push({ type: 'moved', scene });
  enterRoom(w.c, s, scene);
  const rules = w.c.scenes.get(scene)?.onEnter;
  const n = firstMatch(w.c, rules, s);
  if (n >= 0) {
    w.text.push(enterKey(scene, n));
    apply(w, rules?.[n]?.then, hops);
  }
}

/** Goals done, chapter ends and the ending, checked after every successful action. */
function settle(w: Work): void {
  const { c, s } = w;
  // Goals may depend on other goals (`{ goal }`), in any order: repeat until nothing changes.
  for (let changed = true; changed; ) {
    changed = false;
    for (const g of c.adv.goals) {
      if (!s.goalsDone.includes(g.id) && holds(g.done, s, c)) {
        s.goalsDone.push(g.id);
        w.events.push({ type: 'goal', goal: g.id });
        changed = true;
      }
    }
  }
  for (let ch = c.adv.chapters[s.chapter]; ch && holds(ch.done, s, c); ch = c.adv.chapters[s.chapter]) {
    s.chapter++;
    w.text.push(chapterKey(ch.id));
    w.events.push({ type: 'chapter', chapter: ch.id });
  }
  const ending = c.adv.endings.find((e) => holds(e.when, s, c));
  if (ending) {
    s.ended = ending.id;
    s.dialogue = null;
    w.text.push(endingKey(ending.id));
    w.events.push({ type: 'ended', ending: ending.id });
  }
}

// ── State creation ──────────────────────────────────────────────────────────────────────────────

export function initialState(c: Compiled, seed: number): AdventureState {
  const { adv } = c;
  const s: AdventureState = {
    v: 1,
    content: adv.contentVersion,
    seed: seed >>> 0,
    scene: adv.start.scene,
    selected: null,
    flags: {},
    items: [...(adv.start.items ?? [])],
    used: [],
    clues: [],
    visited: [],
    goalsDone: [],
    dialogue: null,
    hints: {},
    chapter: 0,
    log: [],
    actions: 0,
    ended: null
  };
  for (const [f, v] of Object.entries(adv.start.flags ?? {})) if (v !== 0) s.flags[f] = v;
  if (c.rooms.size > 0) s.time = { stages: {}, room: null };
  const w: Work = { c, s, text: [], events: [] };
  enter(w, adv.start.scene, 0);
  settle(w);
  s.log = w.text.slice(-LOG_MAX);
  return s;
}

// ── Queries ─────────────────────────────────────────────────────────────────────────────────────

const visibleHotspot = (c: Compiled, s: AdventureState, id: string): Hotspot | undefined => {
  const hs = c.hotspots.get(`${s.scene}/${id}`);
  return hs && (hs.visible === undefined || holds(hs.visible, s, c)) ? hs : undefined;
};

export const visibleHotspots = (c: Compiled, s: AdventureState): Hotspot[] =>
  (c.scenes.get(s.scene)?.hotspots ?? []).filter((hs) => hs.visible === undefined || holds(hs.visible, s, c));

/**
 * The text key of the current scene's description: its first conditional variant that holds (`Scene.desc`), else the
 * static `scene.<id>.desc` (checker rule P18).
 */
export function sceneDescription(c: Compiled, s: AdventureState): string {
  const n = c.scenes.get(s.scene)?.desc?.findIndex((d) => d.when === undefined || holds(d.when, s, c)) ?? -1;
  return n < 0 ? sceneKey(s.scene, 'desc') : sceneDescKey(s.scene, n);
}

/** Goals that are active and not done, in authored order (journal "open questions", hint panel). */
export const activeGoals = (c: Compiled, s: AdventureState): string[] =>
  c.adv.goals.filter((g) => !s.goalsDone.includes(g.id) && holds(g.active, s, c)).map((g) => g.id);

/**
 * The map travels between visited scenes of the current region and era (a region is a chapter's area: crossing to
 * another one is a story step; so is changing the era).
 */
const canTravel = (c: Compiled, s: AdventureState, scene: string): boolean => {
  const to = c.scenes.get(scene);
  const here = c.scenes.get(s.scene);
  return (
    scene !== s.scene && s.visited.includes(scene) && to !== undefined && here !== undefined && to.map !== false && here.map !== false && to.region === here.region && to.era === here.era
  );
};

/** The fight of the current scene, while its foe still stands. */
export const activeDuel = (c: Compiled, s: AdventureState): Duel | undefined =>
  c.adv.duels?.find((d) => d.scene === s.scene && own(s.flags, d.foe) < (c.flags.get(d.foe) ?? 0));

const isPerson = (hs: Hotspot): boolean => hs.on?.talk !== undefined || hs.clues !== undefined;

/**
 * Everything the player can try now — the single source of truth for the view, the content checker
 * and the fuzzers (docs/design/adventures.md § 3.1). Trying may still be refused with an explanation
 * ("nothing happens"), which leaves the state unchanged.
 */
export function available(c: Compiled, state: AdventureState): Action[] {
  if (state.ended !== null) return [];
  // Time rooms: queries see the state as `step` will (a save from before time rooms starts its room).
  const s = c.rooms.size > 0 ? normalized(c, state) : state;
  const hints: Action[] = activeGoals(c, s).filter((g) => own(s.hints, g) < HINT_TIERS).map((goal) => ({ a: 'hint', goal }));
  if (s.dialogue) {
    const node = c.nodes.get(`${s.dialogue.id}/${s.dialogue.node}`);
    return [...(node?.options ?? []).filter((o) => o.when === undefined || holds(o.when, s, c)).map((o): Action => ({ a: 'choose', option: o.id })), ...hints];
  }
  const out: Action[] = [];
  const spots = visibleHotspots(c, s);
  for (const hs of spots) {
    out.push({ a: 'examine', hs: hs.id });
    for (const verb of ['take', 'use', 'talk'] as const) if (hs.on?.[verb]) out.push({ a: verb, hs: hs.id });
  }
  for (const item of s.items) for (const hs of spots) out.push({ a: 'useItem', item, hs: hs.id });
  for (const clue of s.clues) for (const hs of spots) if (isPerson(hs)) out.push({ a: 'present', clue, hs: hs.id });
  for (let i = 0; i < s.items.length; i++) for (let j = i + 1; j < s.items.length; j++) out.push({ a: 'combine', x: s.items[i] as string, y: s.items[j] as string });
  for (let i = 0; i < s.clues.length; i++) for (let j = i + 1; j < s.clues.length; j++) out.push({ a: 'deduce', x: s.clues[i] as string, y: s.clues[j] as string });
  for (const scene of s.visited) if (canTravel(c, s, scene)) out.push({ a: 'travel', scene });
  for (const m of activeDuel(c, s)?.moves ?? []) out.push({ a: 'fight', move: m.id });
  out.push(...roomActions(c, s, spots));
  out.push({ a: 'select', item: null }, ...s.items.map((item): Action => ({ a: 'select', item })), ...hints);
  return out;
}

const normalized = (c: Compiled, state: AdventureState): AdventureState => {
  const s = structuredClone(state);
  normalizeTime(c, s);
  return s;
};

/**
 * Time-room actions (§ 9): per object on a visible hotspot (declaration order) its release, then each granted power it
 * is marked for and not under (rewind once it remembers a change); then wait 1–24, a tick and reset. Capacity is not
 * pre-checked: trying explains it.
 */
function roomActions(c: Compiled, s: AdventureState, spots: readonly Hotspot[]): Action[] {
  const cur = current(c, s);
  if (!cur) return [];
  const out: Action[] = [];
  for (const def of cur.room.def.objects) {
    const o = c.objects.get(def.id);
    if (!o || !spots.some((h) => h.id === def.hs)) continue;
    const effect = cur.run.effects[def.id];
    if (effect) out.push({ a: 'release', obj: def.id });
    for (const power of POWERS) {
      if (power === effect || !granted(c, s, power) || !marked(o, power)) continue;
      if (power !== 'rewind' || (cur.run.history[def.id] as number[]).length > 1) out.push({ a: 'power', power, obj: def.id });
    }
  }
  for (let beats = 1; beats <= MAX_WAIT; beats++) out.push({ a: 'wait', beats });
  out.push({ a: 'tick' }, { a: 'resetRoom' });
  return out;
}

/** Whether the current stage's failure condition holds. */
const failing = (c: Compiled, s: AdventureState, room: CompiledRoom): boolean => {
  const failure = room.def.stages[own(timeOf(s).stages, room.def.id)]?.failure;
  return failure !== undefined && holds(failure, s, c);
};

/**
 * After a tick or a physical action in the room: (3) room rules → (4) goal / failure → (5) history. Returns whether
 * the stage is failing now, or null when it was solved (which ends the run). `wasFailing`: before (the failure's
 * text shows only when it starts to hold).
 */
function judge(w: Work, run: RoomRun, wasFailing: boolean): boolean | null {
  const { c, s } = w;
  const room = c.rooms.get(run.id) as CompiledRoom;
  const t = timeOf(s);
  settleRules(c, s, room, run);
  const stage = own(t.stages, run.id);
  const def = room.def.stages[stage];
  if (def && holds(def.goal, s, c)) {
    t.stages[run.id] = stage + 1;
    t.room = null;
    w.text.push(roomKey(run.id, 'solved', stage));
    w.events.push({ type: 'room', room: run.id, stage, outcome: 'solved' });
    apply(w, def.solved);
    // Still here (no `go`): the next stage starts, or the room shows its finished state.
    if (t.room === null && s.scene === room.def.scene) startRoom(c, s, run.id);
    return null;
  }
  const now = failing(c, s, room);
  if (now && !wasFailing) {
    w.text.push(roomKey(run.id, 'failed', stage));
    w.events.push({ type: 'room', room: run.id, stage, outcome: 'failed' });
  }
  pushHistory(room, run);
  return now;
}

/** Lets `n` ticks pass (§ 9.3), each: (2) advance the objects, then `judge`. Stops when the run ends (solved). */
function pass(w: Work, run: RoomRun, n: number, wasFailing: boolean): boolean | null {
  const room = w.c.rooms.get(run.id) as CompiledRoom;
  let before: boolean | null = wasFailing;
  for (let i = 0; i < n && before !== null; i++) {
    run.ticks++;
    if (run.busy > 0) run.busy--;
    w.text.push(...advance(w.c, w.s, room, run));
    before = judge(w, run, before);
  }
  return before;
}

// ── Step ────────────────────────────────────────────────────────────────────────────────────────

const refuse = (state: AdventureState, reason: RefusalReason): StepResult => ({ state, out: { ok: false, reason } });

/** Whether a place has an answer to a physical action at all (one that has none is refused without letting time pass). */
const answers = (hs: Hotspot | undefined, action: Action & { hs: string }, s: AdventureState): boolean =>
  action.a === 'useItem' ? s.items.includes(action.item) && hs?.items?.[action.item] !== undefined : hs?.on?.[action.a as Verb] !== undefined;

/**
 * Applies one player action. Pure: the input state is never mutated. Never throws for any action
 * (also malformed or unavailable ones): those are refused with a reason and the state unchanged.
 */
export function step(c: Compiled, state: AdventureState, action: Action): StepResult {
  if (state.ended !== null) return refuse(state, 'ended');
  if (!isActionShape(action)) return refuse(state, 'invalid');
  if (state.dialogue && action.a !== 'choose' && action.a !== 'hint') return refuse(state, 'in-dialogue');

  const s = structuredClone(state);
  normalizeTime(c, s);
  const w: Work = { c, s, text: [], events: [] };
  // Time rooms: the run before the action and whether its failure held (§ 9.3).
  const cur = current(c, s);
  let failed: boolean | null = cur !== undefined && failing(c, s, cur.room);
  const physical = action.a === 'take' || action.a === 'use' || action.a === 'useItem';
  if (cur && physical && cur.run.busy > 0 && answers(visibleHotspot(c, s, action.hs), action, s)) {
    // Your hands finish what they are doing first. When that ends the room, there is nothing left to do here.
    failed = pass(w, cur.run, cur.run.busy, failed);
    if (failed === null) return finish(w);
  }
  const run = (rules: readonly Rule[] | undefined, key: (n: number) => string): RefusalReason | null => {
    const n = firstMatch(c, rules, s);
    if (n < 0) return 'nothing-happens';
    w.text.push(key(n));
    apply(w, rules?.[n]?.then);
    return null;
  };

  let refusal: RefusalReason | null = null;
  switch (action.a) {
    case 'examine':
    case 'take':
    case 'use':
    case 'talk': {
      const hs = visibleHotspot(c, s, action.hs);
      if (!hs) return refuse(state, 'not-here');
      const rules = hs.on?.[action.a];
      if (action.a === 'examine' && !rules) w.text.push(hotspotKey(s.scene, hs.id, 'desc'));
      else refusal = run(rules, (n) => verbKey(s.scene, hs.id, action.a as Verb, n));
      break;
    }
    case 'useItem': {
      if (!s.items.includes(action.item)) return refuse(state, 'not-held');
      const hs = visibleHotspot(c, s, action.hs);
      if (!hs) return refuse(state, 'not-here');
      refusal = run(hs.items?.[action.item], (n) => itemOnKey(s.scene, hs.id, action.item, n));
      break;
    }
    case 'present': {
      if (!s.clues.includes(action.clue)) return refuse(state, 'not-known');
      const hs = visibleHotspot(c, s, action.hs);
      if (!hs) return refuse(state, 'not-here');
      refusal = run(hs.clues?.[action.clue], (n) => clueOnKey(s.scene, hs.id, action.clue, n));
      break;
    }
    case 'combine': {
      if (action.x === action.y) return refuse(state, 'invalid');
      if (!s.items.includes(action.x) || !s.items.includes(action.y)) return refuse(state, 'not-held');
      const combo = c.combinations.get(pairKey(action.x, action.y));
      if (!combo) return refuse(state, 'no-combination');
      refusal = run(combo.rules, (n) => comboKey(action.x, action.y, n));
      break;
    }
    case 'deduce': {
      if (action.x === action.y) return refuse(state, 'invalid');
      if (!s.clues.includes(action.x) || !s.clues.includes(action.y)) return refuse(state, 'not-known');
      const ded = c.deductions.get(pairKey(action.x, action.y));
      if (!ded) return refuse(state, 'no-connection');
      refusal = run(ded.rules, (n) => deduceKey(action.x, action.y, n)) === null ? null : 'no-connection';
      break;
    }
    case 'choose': {
      if (!s.dialogue) return refuse(state, 'invalid');
      const { id, node } = s.dialogue;
      const option = c.nodes.get(`${id}/${node}`)?.options.find((o) => o.id === action.option);
      if (!option || (option.when !== undefined && !holds(option.when, s, c))) return refuse(state, 'invalid');
      w.text.push(optionKey(id, node, option.id));
      apply(w, option.then);
      if (option.next === null) s.dialogue = null;
      else {
        s.dialogue = { id, node: option.next };
        w.text.push(lineKey(id, option.next));
      }
      w.events.push({ type: 'dialogue', id, node: option.next });
      break;
    }
    case 'travel':
      if (!canTravel(c, s, action.scene)) return refuse(state, 'not-reachable');
      enter(w, action.scene, 0);
      break;
    case 'select':
      if (action.item !== null && !s.items.includes(action.item)) return refuse(state, 'not-held');
      s.selected = action.item;
      break;
    case 'fight': {
      const d = activeDuel(c, s);
      if (!d || !d.moves.some((m) => m.id === action.move)) return refuse(state, 'not-here');
      duel(w, d.id, action.move, 0);
      break;
    }
    case 'power': {
      const o = c.objects.get(action.obj);
      const reason = o && visibleHotspot(c, s, o.def.hs) ? powerRefusal(c, s, action.power, action.obj) : 'not-here';
      if (reason || !o || !cur) return refuse(state, reason ?? 'not-here');
      const blocked = blockedBy(c, s, o, action.power, action.power === 'rewind' ? rewindTarget(cur.run, o) : undefined);
      if (blocked >= 0) w.text.push(blockedKey(action.obj, blocked));
      else setEffect(cur.run, o, action.power);
      break;
    }
    case 'release':
      if (!cur || !Object.hasOwn(cur.run.effects, action.obj)) return refuse(state, cur && Object.hasOwn(cur.run.objects, action.obj) ? 'nothing-happens' : 'not-here');
      setEffect(cur.run, c.objects.get(action.obj) as CompiledObject, null);
      break;
    case 'wait':
    case 'tick':
      if (!cur) return refuse(state, 'not-here');
      pass(w, cur.run, action.a === 'tick' ? 1 : action.beats * TICKS, failed);
      break;
    case 'resetRoom':
      if (!cur) return refuse(state, 'not-here');
      startRoom(c, s, cur.run.id);
      break;
    case 'hint': {
      const tier = own(s.hints, action.goal) + 1;
      if (!activeGoals(c, s).includes(action.goal) || tier > HINT_TIERS) return refuse(state, 'no-hint');
      s.hints[action.goal] = tier;
      w.text.push(hintKey(action.goal, tier));
      break;
    }
  }
  if (refusal) return refuse(state, refusal);
  // What you did shows at once, then your hands are busy for a beat (unless it ended or left the room, T6).
  if (cur && physical && s.time?.room === cur.run && judge(w, cur.run, failed) !== null) cur.run.busy = TICKS;
  return finish(w, action.a === 'tick' ? 0 : 1);
}

/** Goals, chapters and endings; then the outcome. `acted`: 0 for a tick of the clock, which is nothing the player did. */
function finish(w: Work, acted = 1): StepResult {
  settle(w);
  w.s.actions += acted;
  w.s.log = [...w.s.log, ...w.text].slice(-LOG_MAX);
  return { state: w.s, out: { ok: true, text: w.text, events: w.events } };
}

// ── Action shape (untrusted input) ──────────────────────────────────────────────────────────────

const str = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 64;

/** Structural check of an action; ids are checked against the state by `step`. Never throws. */
export function isActionShape(v: unknown): v is Action {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return false;
  const a = v as Record<string, unknown>;
  const keys = Object.keys(a).sort().join(',');
  switch (a.a) {
    case 'examine':
    case 'take':
    case 'use':
    case 'talk':
      return keys === 'a,hs' && str(a.hs);
    case 'useItem':
      return keys === 'a,hs,item' && str(a.item) && str(a.hs);
    case 'present':
      return keys === 'a,clue,hs' && str(a.clue) && str(a.hs);
    case 'combine':
    case 'deduce':
      return keys === 'a,x,y' && str(a.x) && str(a.y);
    case 'choose':
      return keys === 'a,option' && str(a.option);
    case 'travel':
      return keys === 'a,scene' && str(a.scene);
    case 'select':
      return keys === 'a,item' && (a.item === null || str(a.item));
    case 'hint':
      return keys === 'a,goal' && str(a.goal);
    case 'fight':
      return keys === 'a,move' && str(a.move);
    case 'power':
      return keys === 'a,obj,power' && str(a.obj) && POWERS.includes(a.power as Power);
    case 'release':
      return keys === 'a,obj' && str(a.obj);
    case 'wait':
      return keys === 'a,beats' && Number.isInteger(a.beats) && (a.beats as number) >= 1 && (a.beats as number) <= MAX_WAIT;
    case 'tick':
    case 'resetRoom':
      return keys === 'a';
    default:
      return false;
  }
}
