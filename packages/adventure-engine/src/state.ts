import { isInt, isRecord, isUint32 } from '@wp/game-core';
import { isId, type Compiled, type CompiledObject } from './compile';
import { HINT_TIERS, LOG_MAX } from './engine';
import { marked, RING, stateIndex, TICKS } from './time';
import type { AdventureState } from './types';

const STATE_KEYS = 'actions,chapter,clues,content,dialogue,ended,flags,goalsDone,hints,items,log,scene,seed,selected,used,v,visited';
/** `time` is optional: adventures without time rooms never have it, saves from before time rooms lack it. */
const TIME_STATE_KEYS = 'actions,chapter,clues,content,dialogue,ended,flags,goalsDone,hints,items,log,scene,seed,selected,time,used,v,visited';
const TEXT_KEY = /^[a-z0-9][a-z0-9.-]{0,199}$/;

const isIdList = (v: unknown, known: ReadonlySet<string> | ReadonlyMap<string, unknown>): v is string[] =>
  Array.isArray(v) && v.length <= known.size && v.every((x) => isId(x) && known.has(x)) && new Set(v).size === v.length;

/**
 * Structural validation of an untrusted saved state against the adventure it belongs to (ids known,
 * flags within range, no duplicates, consistent dialogue/scene). Never throws.
 */
export function isValidAdventureState(c: Compiled, value: unknown): value is AdventureState {
  try {
    if (!isRecord(value)) return false;
    const keys = Object.keys(value).sort().join(',');
    if (keys !== STATE_KEYS && !(keys === TIME_STATE_KEYS && c.rooms.size > 0 && isValidTime(c, value.time, value.scene, value.flags))) return false;
    const s = value;
    if (s.v !== 1 || s.content !== c.adv.contentVersion || !isUint32(s.seed)) return false;
    if (typeof s.scene !== 'string' || !c.scenes.has(s.scene)) return false;
    if (!isIdList(s.items, c.items) || !isIdList(s.used, c.items) || s.items.some((i) => (s.used as string[]).includes(i))) return false;
    if (!(s.selected === null || (typeof s.selected === 'string' && s.items.includes(s.selected)))) return false;
    if (!isIdList(s.clues, c.clues) || !isIdList(s.visited, c.scenes) || !s.visited.includes(s.scene)) return false;
    if (!isIdList(s.goalsDone, c.goals)) return false;
    if (!isRecord(s.flags) || !Object.entries(s.flags).every(([f, n]) => c.flags.has(f) && isInt(n, 1, c.flags.get(f)))) return false;
    if (!isRecord(s.hints) || !Object.entries(s.hints).every(([g, n]) => c.goals.has(g) && isInt(n, 1, HINT_TIERS))) return false;
    if (s.dialogue !== null) {
      if (!isRecord(s.dialogue) || Object.keys(s.dialogue).sort().join(',') !== 'id,node') return false;
      if (typeof s.dialogue.id !== 'string' || typeof s.dialogue.node !== 'string' || !c.nodes.has(`${s.dialogue.id}/${s.dialogue.node}`)) return false;
    }
    if (!isInt(s.chapter, 0, c.adv.chapters.length) || !isInt(s.actions, 0)) return false;
    if (!(s.ended === null || (typeof s.ended === 'string' && c.endings.has(s.ended)))) return false;
    if (s.ended !== null && s.dialogue !== null) return false;
    return Array.isArray(s.log) && s.log.length <= LOG_MAX && s.log.every((k) => typeof k === 'string' && TEXT_KEY.test(k));
  } catch {
    return false;
  }
}

/**
 * The time part (design § 5.1, § 9.5): solved stages within each room's count; the room in progress belongs to
 * the current scene with an unsolved stage, has a position for exactly its objects, lasting effects only on
 * objects marked for them and within capacity (rewinds aside, which need a memory), and a history ring (1–24 states, no
 * two neighbours equal, the current one last) for exactly its rewindable objects.
 */
function isValidTime(c: Compiled, time: unknown, scene: unknown, flags: unknown): boolean {
  if (!isRecord(time) || Object.keys(time).sort().join(',') !== 'room,stages' || !isRecord(time.stages)) return false;
  const stages = time.stages;
  if (!Object.entries(stages).every(([id, n]) => c.rooms.has(id) && isInt(n, 1, c.rooms.get(id)?.def.stages.length))) return false;
  const run = time.room;
  if (run === null) return true;
  if (!isRecord(run) || Object.keys(run).sort().join(',') !== 'busy,effects,history,id,objects,ticks') return false;
  const room = c.rooms.get(run.id as string);
  if (!room || room.def.scene !== scene || !isInt(run.ticks, 0) || !isInt(run.busy, 0, TICKS)) return false;
  const solved = Object.hasOwn(stages, room.def.id) ? (stages[room.def.id] as number) : 0;
  if (solved >= room.def.stages.length) return false;
  const { objects, effects, history } = run;
  if (!isRecord(objects) || !isRecord(effects) || !isRecord(history)) return false;
  const pos = new Map(room.order.map((o) => [o.def.id, o]));
  const inRange = (id: string, p: unknown): boolean => {
    const o = pos.get(id);
    return o !== undefined && isInt(p, 0, o.def.states.length * o.every - 1);
  };
  if (Object.keys(objects).length !== pos.size || !Object.entries(objects).every(([id, p]) => inRange(id, p))) return false;
  const capacity = isRecord(flags) && c.adv.time && isInt(flags[c.adv.time.capacity], 1) ? (flags[c.adv.time.capacity] as number) : 0;
  if (Object.values(effects).filter((e) => e !== 'rewind').length > capacity) return false;
  for (const [id, e] of Object.entries(effects)) {
    const o = pos.get(id);
    if (!o || !(e === 'hold' || e === 'slow' || e === 'hasten' || e === 'rewind') || !marked(o, e)) return false;
    if (e === 'rewind' && !(Array.isArray(history[id]) && (history[id] as unknown[]).length > 1)) return false;
  }
  const rewindable = room.order.filter((o) => o.def.rewindable).map((o) => o.def.id);
  if (Object.keys(history).length !== rewindable.length) return false;
  return rewindable.every((id) => {
    const ring = history[id];
    const o = pos.get(id) as CompiledObject;
    return Array.isArray(ring) && ring.length >= 1 && ring.length <= RING && ring.every((p, i) => isInt(p, 0, o.def.states.length - 1) && p !== ring[i - 1]) && ring[ring.length - 1] === stateIndex(o, objects[id] as number);
  });
}

/** JSON with object keys sorted recursively (stable across engines and insertion orders). */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (isRecord(value)) {
    return `{${Object.keys(value)
      .sort()
      .filter((k) => value[k] !== undefined)
      .map((k) => `${JSON.stringify(k)}:${canonicalJson(value[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(value);
}

/** FNV-1a (32 bit) over the canonical JSON: a compact fingerprint for replays and golden walkthroughs. */
export function stateHash(state: AdventureState): number {
  let h = 0x811c9dc5;
  const text = canonicalJson(state);
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}
