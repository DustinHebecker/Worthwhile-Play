/**
 * Time rooms (docs/design/adventures.md § 9): the mechanics of one room run — entry state, sub-steps, room
 * rules, history rings, powers. Pure functions on the step's private working copy; `engine.ts` drives the
 * beats (§ 9.3: action → advance → rules → goal/failure → history) and applies solved effects.
 */
import { holds, own } from './cond';
import type { Compiled, CompiledObject, CompiledRoom } from './compile';
import type { AdventureState, Power, RefusalReason, RoomRun, TimeContent, TimeEffect, TimeState } from './types';

/** Sub-steps per beat for each scale (§ 9.3): integers, so `hasten(1) ≡ normal(4)` and `slow(2) ≡ normal(1)`. */
export const SUBSTEPS: Readonly<Record<TimeEffect | 'normal', number>> = { hold: 0, slow: 1, normal: 2, hasten: 8 };
/**
 * History ring length per rewindable object (§ 9.5): the current position and the 23 before it. A frame is
 * recorded at the end of a beat only when the position changed, so rewind k goes back k *changes* ("when it was
 * still a vine"), a held object does not use up memory, and the checker's state space stays small.
 */
export const RING = 24;
/** Longest wait in one action. */
export const MAX_WAIT = 24;
/** Rounds of room rules per beat before the engine stops (content that does not settle fails the checker). */
export const MAX_ROUNDS = 8;

/** Which mark a power needs (rule T1). */
const MARK: Readonly<Record<Power, 'holdable' | 'scalable' | 'rewindable'>> = { hold: 'holdable', slow: 'scalable', hasten: 'scalable', rewind: 'rewindable' };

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

/** Step 5: every rewindable object remembers its position at the end of the beat, if it changed. */
export function pushHistory(room: CompiledRoom, run: RoomRun): void {
  for (const o of room.order) {
    if (!o.def.rewindable) continue;
    const ring = (run.history[o.def.id] ??= []);
    const pos = run.objects[o.def.id] ?? 0;
    if (ring[ring.length - 1] === pos) continue;
    ring.push(pos);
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
  const run: RoomRun = { id, beat: 0, objects, effects: {}, history: {} };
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
 * Step 2: every object that is not held and whose trigger holds takes its scale's sub-steps, in id order.
 * A rest state stops it unless hastened; a state that leads to itself stops it. `skip`: rewound this beat.
 */
export function advance(c: Compiled, s: AdventureState, room: CompiledRoom, run: RoomRun, skip: string | null): void {
  for (const o of room.order) {
    const id = o.def.id;
    const effect = run.effects[id];
    if (id === skip || (o.def.trigger && !holds(o.def.trigger, s, c))) continue;
    let pos = run.objects[id] ?? 0;
    for (let i = 0; i < SUBSTEPS[effect ?? 'normal']; i++) {
      const st = stateIndex(o, pos);
      const next = o.next[st] as number;
      if (next === st || (o.rest[st] && effect !== 'hasten')) break;
      pos = (pos % o.every) + 1 === o.every ? next * o.every : pos + 1;
    }
    run.objects[id] = pos;
  }
}

/** The power flag is set (the story granted it). */
export const granted = (c: Compiled, s: AdventureState, power: Power): boolean => {
  const flag = c.adv.time?.powers[power];
  return own(s.flags, flag ?? '') > 0;
};

export const marked = (o: CompiledObject, power: Power): boolean => o.def[MARK[power]] === true;

/**
 * Why a power cannot be used on an object now (`null`: it can). Checked in this order: the object is in the
 * room in progress, the power is granted, the object is marked for it, it is free, memory, capacity.
 */
export function powerRefusal(c: Compiled, s: AdventureState, power: Power, obj: string, k: number): RefusalReason | null {
  const cur = current(c, s);
  const o = c.objects.get(obj);
  if (!cur || !o || o.room !== cur.run.id) return 'not-here';
  if (!granted(c, s, power)) return 'no-power';
  if (!marked(o, power)) return 'not-marked';
  if (Object.hasOwn(cur.run.effects, obj)) return 'busy';
  // Marked rewindable ⇒ it has a ring; rooms exist ⇒ the device (and its capacity flag) exists.
  if (power === 'rewind') return k >= (cur.run.history[obj] as number[]).length ? 'beyond-memory' : null;
  return Object.keys(cur.run.effects).length >= own(s.flags, (c.adv.time as TimeContent).capacity) ? 'capacity' : null;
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

/** The state a rewind of k frames would return the object to (the ring holds more than k frames). */
export const rewindTarget = (run: RoomRun, o: CompiledObject, k: number): string => {
  const ring = run.history[o.def.id] as number[];
  return o.def.states[stateIndex(o, ring[ring.length - 1 - k] as number)] as string;
};

/** Rewind k (rule T4): the exact position k frames (changes) ago; the ring is cut back to it. */
export function rewind(run: RoomRun, obj: string, k: number): void {
  const ring = run.history[obj] ?? [];
  ring.length -= k;
  run.objects[obj] = ring[ring.length - 1] as number;
}
