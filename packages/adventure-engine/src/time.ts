/**
 * Time rooms (docs/design/adventures.md § 9): the mechanics of one room run — entry state, sub-steps, room
 * rules, history rings, powers. Pure functions on the step's private working copy; `engine.ts` drives the
 * ticks (§ 9.3: advance → rules → goal/failure → history) and applies solved effects.
 */
import { holds, own } from './cond';
import type { Compiled, CompiledObject, CompiledRoom } from './compile';
import { blockedKey } from './text';
import type { AdventureState, Power, RefusalReason, RoomRun, TimeContent, TimeEffect, TimeState } from './types';

/** Ticks per beat: time advances in ticks, so the player can act between any two of them (§ 9.3). */
export const TICKS = 4;
/**
 * Sub-steps per tick for each scale (§ 9.3): integers, so `hasten(1) ≡ normal(4)` and `slow(2) ≡ normal(1)`. A state
 * lasts `4 × every` sub-steps. (A rewind does not use them: it goes back one state per beat, see `advance`.)
 */
export const SUBSTEPS: Readonly<Record<Exclude<TimeEffect, 'rewind'> | 'normal', number>> = { hold: 0, slow: 1, normal: 2, hasten: 8 };
/**
 * History ring length per rewindable object (§ 9.5): the current state and the 23 before it. A state is remembered
 * when it changed, so a held object does not use up memory and the checker's state space stays small.
 */
export const RING = 24;
/** Longest wait in one action. */
export const MAX_WAIT = 24;
/** Rounds of room rules per tick before the engine stops (content that does not settle fails the checker). */
export const MAX_ROUNDS = 8;


export const stateIndex = (o: CompiledObject, pos: number): number => Math.floor(pos / o.every);

/** The time part of a working copy, created on first use (saves from before time rooms lack it). */
export const timeOf = (s: AdventureState): TimeState => (s.time ??= { stages: {}, room: null });

/** The room in progress and its definition. */
export function current(c: Compiled, s: AdventureState): { run: RoomRun; room: CompiledRoom } | undefined {
  const run = s.time?.room;
  // A run always names a room of this adventure (isValidState and the engine guarantee it).
  return run ? { run, room: c.rooms.get(run.id) as CompiledRoom } : undefined;
}

/**
 * Puts an object into a state (position at phase 0); a no-op when it is in that state already (its phase is
 * kept). Returns whether it changed. `compile` allows `{ obj, to }` only for objects of the room whose scene the
 * rule belongs to, and a run exists only in its own scene, so the object is always one of the run's.
 */
export function setObject(c: Compiled, run: RoomRun, obj: string, state: string): boolean {
  const o = c.objects.get(obj) as CompiledObject;
  const to = o.index.get(state) as number;
  if (stateIndex(o, run.objects[obj] as number) === to) return false;
  run.objects[obj] = to * o.every;
  return true;
}

/** Step 3: room rules, every matching rule in order, repeated until nothing changes (at most MAX_ROUNDS rounds). */
export function settleRules(c: Compiled, s: AdventureState, room: CompiledRoom, run: RoomRun): void {
  for (let round = 0; round < MAX_ROUNDS; round++) {
    let changed = false;
    for (const rule of room.def.rules ?? []) {
      if (!holds(rule.when, s, c)) continue;
      for (const e of rule.then) changed = setObject(c, run, e.obj, e.to) || changed;
    }
    if (!changed) return;
  }
}

/** Step 5: every rewindable object remembers its state at the end of the tick, if it changed. */
export function pushHistory(room: CompiledRoom, run: RoomRun): void {
  for (const o of room.order) {
    if (!o.def.rewindable) continue;
    const ring = (run.history[o.def.id] ??= []);
    const now = stateIndex(o, run.objects[o.def.id] ?? 0);
    if (ring[ring.length - 1] === now) continue;
    ring.push(now);
    if (ring.length > RING) ring.shift();
  }
}

/**
 * Starts (or restarts) a room at the entry state of its current stage: entry positions, room rules, the first
 * history entry. Clears the run when every stage is solved.
 */
export function startRoom(c: Compiled, s: AdventureState, id: string): void {
  const t = timeOf(s);
  const room = c.rooms.get(id);
  const stage = room?.def.stages[own(t.stages, id)];
  if (!room || !stage) {
    t.room = null;
    return;
  }
  const entry = stage.entry ?? {};
  const objects: Record<string, number> = {};
  for (const o of room.order) objects[o.def.id] = (o.index.get(Object.hasOwn(entry, o.def.id) ? (entry[o.def.id] as string) : '') ?? 0) * o.every;
  const run: RoomRun = { id, ticks: 0, busy: 0, objects, effects: {}, history: {} };
  t.room = run;
  settleRules(c, s, room, run);
  pushHistory(room, run);
}

/** Entering a scene ends the effects and memory of any room (rule T6) and starts the scene's own room. */
export function enterRoom(c: Compiled, s: AdventureState, scene: string): void {
  if (c.rooms.size === 0) return;
  timeOf(s).room = null;
  const id = c.roomOfScene.get(scene);
  if (id !== undefined) startRoom(c, s, id);
}

/**
 * Brings a valid state into the shape the engine works with: saves from before time rooms get the time part, and
 * a room scene with an unsolved stage gets its run (isValidState already rejects a run of another scene).
 */
export function normalizeTime(c: Compiled, s: AdventureState): void {
  if (c.rooms.size === 0) return;
  const id = c.roomOfScene.get(s.scene);
  if (!timeOf(s).room && id !== undefined) startRoom(c, s, id);
}

/**
 * Step 2 of a tick, in id order: a rewound object runs back (`back`); every other one that is not held and whose
 * trigger holds takes its scale's sub-steps. A rest state stops it unless hastened; a state that leads to itself stops
 * it. Returns the texts of rewinds that came to something solid (`obj.<id>.blocked.<n>`).
 */
export function advance(c: Compiled, s: AdventureState, room: CompiledRoom, run: RoomRun): string[] {
  const texts: string[] = [];
  for (const o of room.order) {
    const id = o.def.id;
    const effect = run.effects[id];
    if (effect === 'rewind') {
      const blocked = back(c, s, run, o);
      if (blocked >= 0) texts.push(blockedKey(id, blocked));
      continue;
    }
    if (o.def.trigger && !holds(o.def.trigger, s, c)) continue;
    let pos = run.objects[id] ?? 0;
    for (let i = 0; i < SUBSTEPS[effect ?? 'normal']; i++) {
      const st = stateIndex(o, pos);
      const next = o.next[st] as number;
      if (next === st || (o.rest[st] && effect !== 'hasten')) break;
      pos = (pos % o.every) + 1 === o.every ? next * o.every : pos + 1;
    }
    run.objects[id] = pos;
  }
  return texts;
}

/**
 * One tick of a rewind (rule T4): the object goes back through the states it was in, one per beat — its phase counts
 * the way back — and arrives at the start of each. It stops, and the effect ends, where the memory ends or before a
 * state that is refused now (its entry's index is returned, else -1).
 */
function back(c: Compiled, s: AdventureState, run: RoomRun, o: CompiledObject): number {
  const id = o.def.id;
  const ring = run.history[id] as number[];
  const pos = (run.objects[id] as number) + o.every / TICKS;
  if (pos % o.every !== 0) {
    run.objects[id] = pos;
    return -1;
  }
  const to = ring[ring.length - 2];
  const blocked = to === undefined ? -1 : blockedBy(c, s, o, 'rewind', o.def.states[to]);
  if (to !== undefined && blocked < 0) ring.pop();
  run.objects[id] = (ring[ring.length - 1] as number) * o.every;
  if (blocked >= 0 || ring.length < 2) delete run.effects[id];
  return blocked;
}

/** Puts a power on an object, in place of the one on it. A rewind starts, and ends, at the start of a state. */
export function setEffect(run: RoomRun, o: CompiledObject, power: TimeEffect | null): void {
  const id = o.def.id;
  if (power === 'rewind' || run.effects[id] === 'rewind') run.objects[id] = stateIndex(o, run.objects[id] as number) * o.every;
  if (power === null) delete run.effects[id];
  else run.effects[id] = power;
}

/** The power flag is set (the story granted it). */
export const granted = (c: Compiled, s: AdventureState, power: Power): boolean => {
  const flag = c.adv.time?.powers[power];
  return own(s.flags, flag ?? '') > 0;
};

/** Whether a power reaches an object (rule T1). */
export function marked(o: CompiledObject, power: Power): boolean {
  if (power === 'hold') return o.def.holdable === true;
  if (power === 'rewind') return o.def.rewindable === true;
  return o.def.scalable === true || o.def.scalable === power;
}

/** Effects that occupy capacity (rule T5: a rewind does not), leaving out the one on `except`. */
export const inUse = (run: RoomRun, except?: string): string[] => Object.keys(run.effects).filter((id) => id !== except && run.effects[id] !== 'rewind');

/**
 * Why a power cannot be used on an object now (`null`: it can). Checked in this order: the object is in the
 * room in progress, the power is granted, the object is marked for it, it is not under this very power, memory,
 * capacity (the effect it replaces is free again).
 */
export function powerRefusal(c: Compiled, s: AdventureState, power: Power, obj: string): RefusalReason | null {
  const cur = current(c, s);
  const o = c.objects.get(obj);
  if (!cur || !o || o.room !== cur.run.id) return 'not-here';
  if (!granted(c, s, power)) return 'no-power';
  if (!marked(o, power)) return 'not-marked';
  if (cur.run.effects[obj] === power) return 'busy';
  // Marked rewindable ⇒ it has a ring; rooms exist ⇒ the device (and its capacity flag) exists.
  if (power === 'rewind') return (cur.run.history[obj] as number[]).length < 2 ? 'beyond-memory' : null;
  return inUse(cur.run, obj).length >= own(s.flags, (c.adv.time as TimeContent).capacity) ? 'capacity' : null;
}

/**
 * First `blocked` entry of the object that refuses this power now (rules T4/T8), or -1. `into`: a rewind's target
 * state — an entry with `into` refuses only rewinds into one of its states ("solid in the way up there"); such an
 * entry is always a rewind's (compile), so `into` is given whenever one is read.
 */
export const blockedBy = (c: Compiled, s: AdventureState, o: CompiledObject, power: Power, into?: string): number =>
  (o.def.blocked ?? []).findIndex(
    (b) => (b.power === undefined || b.power === power) && (b.into === undefined || b.into.includes(into as string)) && (b.when === undefined || holds(b.when, s, c))
  );

/** The state a rewind returns the object to next (it remembers more than the current one). */
export const rewindTarget = (run: RoomRun, o: CompiledObject): string => {
  const ring = run.history[o.def.id] as number[];
  return o.def.states[ring[ring.length - 2] as number] as string;
};
