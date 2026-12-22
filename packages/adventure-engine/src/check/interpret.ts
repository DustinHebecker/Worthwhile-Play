/**
 * An independent, minimal interpreter of adventure content for the content checker
 * (docs/design/adventures.md § 8.3: "no generator validating itself"). It deliberately shares no
 * logic with `engine.ts` — only the content types, the indexes built by `compile` and the text-key
 * scheme. A property test checks that both agree on every reachable state of the fixtures.
 *
 * It works on the abstract state: everything that can change what the player can do or reach.
 * Display-only parts (log, action count, revealed hints, the selected item, the seed) are left out.
 */
import type { Compiled } from '../compile';
import {
  chapterKey, clueOnKey, comboKey, deduceKey, duelKey, endingKey, enterKey, intentKey, itemOnKey, lineKey, optionKey, verbKey
} from '../text';
import type { Action, AdventureState, Cond, Effect, Rule, TimeObject, TimeRoom } from '../types';
import { blockedKey, objStateKey, roomKey } from '../text';

/** A time room in progress, as the interpreter sees it (the beat counter is display-only and left out). */
export interface ARoom {
  id: string;
  /** Position per object: state index × every + phase (the engine's encoding, so states compare directly). */
  objects: Record<string, number>;
  effects: Record<string, string>;
  history: Record<string, number[]>;
}

export interface AState {
  scene: string;
  flags: Record<string, number>;
  items: string[];
  used: string[];
  clues: string[];
  visited: string[];
  goalsDone: string[];
  dialogue: { id: string; node: string } | null;
  chapter: number;
  ended: string | null;
  /** Solved stages per time room. */
  stages: Record<string, number>;
  room: ARoom | null;
}

export interface Move {
  readonly action: Action;
  readonly next: AState;
  /** Text keys of the rules that fired (for coverage). */
  readonly fired: readonly string[];
  /** The action hit the scene-change limit (an onEnter chain longer than the engine follows). */
  readonly overflow: boolean;
  /** Beats the action let pass in a time room (0 outside rooms). */
  readonly beats: number;
  /** A time room's rules did not settle within the engine's rounds. */
  readonly unsettled: boolean;
}

/** Scene changes per action, as specified for the engine (MAX_HOPS). */
const HOPS = 8;
/** Time rooms as specified in design § 9.3–9.5: sub-steps per scale, ring length, longest wait, rule rounds. */
const SCALE: Readonly<Record<string, number>> = { hold: 0, slow: 1, none: 2, hasten: 8 };
/** Frames per rewindable object; a frame is recorded only when the position changed. */
const MEMORY = 24;
const LONGEST_WAIT = 24;
const ROUNDS = 8;

const copyRoom = (r: ARoom): ARoom => ({
  id: r.id,
  objects: { ...r.objects },
  effects: { ...r.effects },
  history: Object.fromEntries(Object.entries(r.history).map(([k, v]) => [k, [...v]]))
});

export const abstractOf = (s: AdventureState): AState => ({
  scene: s.scene,
  flags: { ...s.flags },
  items: [...s.items],
  used: [...s.used],
  clues: [...s.clues],
  visited: [...s.visited],
  goalsDone: [...s.goalsDone],
  dialogue: s.dialogue ? { ...s.dialogue } : null,
  chapter: s.chapter,
  ended: s.ended,
  stages: { ...(s.time?.stages ?? {}) },
  room: s.time?.room ? copyRoom(s.time.room) : null
});

/**
 * The lists and the records of flags and solved stages of the states the interpreter makes are frozen and never
 * written to: an action that changes one replaces it, so a copy of a state shares its unchanged parts, and `keyOf` and
 * `identities` serialise each part once (cached per frozen part) instead of sorting it again for every state that has
 * it. Inside a time room nearly every move changes the room only, while flags and stages grow with every chapter.
 */
const frozen = (xs: readonly string[]): string[] => (Object.isFrozen(xs) ? xs : Object.freeze([...xs])) as string[];
type Rec = Record<string, number>;
const frozenRec = (r: Rec): Rec => (Object.isFrozen(r) ? r : Object.freeze({ ...r }));
/** `r` with `k` set to `v` (or without `k`): the same record if nothing changes. */
const withKey = (r: Rec, k: string, v: number | undefined): Rec => {
  if (v === undefined ? !Object.hasOwn(r, k) : Object.hasOwn(r, k) && r[k] === v) return r;
  const next = { ...r };
  if (v === undefined) delete next[k];
  else next[k] = v;
  return Object.freeze(next);
};
const plus = (xs: readonly string[], x: string): string[] => Object.freeze([...xs, x]) as string[];

/** A list as a set, serialised: sorted, as JSON. */
const setJson = (xs: readonly string[]): string => JSON.stringify([...xs].sort());
const setJsonCache = new WeakMap<readonly string[], string>();
const readJsonCache = new WeakMap<ReadonlySet<string>, WeakMap<readonly string[], string>>();
const listKey = (xs: readonly string[], read?: ReadonlySet<string>): string => {
  const build = (): string => setJson(read ? xs.filter((x) => read.has(x)) : xs);
  if (!Object.isFrozen(xs)) return build();
  let cache = setJsonCache;
  if (read) {
    cache = readJsonCache.get(read) ?? new WeakMap();
    readJsonCache.set(read, cache);
  }
  let k = cache.get(xs);
  if (k === undefined) {
    k = build();
    cache.set(xs, k);
  }
  return k;
};

const recJsonCache = new WeakMap<Readonly<Record<string, unknown>>, string>();
/** A record's own entries as JSON, sorted by key. */
const recordKey = (rec: Readonly<Record<string, unknown>>): string => {
  const build = (): string => JSON.stringify(Object.keys(rec).sort().map((k) => [k, rec[k]]));
  if (!Object.isFrozen(rec)) return build();
  let k = recJsonCache.get(rec);
  if (k === undefined) {
    k = build();
    recJsonCache.set(rec, k);
  }
  return k;
};

/**
 * The identity of a state for the explorer. Collections are compared as sets: no rule reads the order in
 * which things were picked up, learned or visited (that order only lays out lists), so states that differ
 * only in it behave alike — without this, every pickup order would count as a separate state. With `read`,
 * only the clues in it count (see `readClues`). The key is the JSON of [scene, sorted flags, sorted items,
 * used, clues, visited, goals done, dialogue, chapter, ending, sorted stages, room].
 */
export const keyOf = (s: AState, read?: ReadonlySet<string>): string => {
  /** One element of a JSON array (`undefined` is written as null there). */
  const j = (v: unknown): string => JSON.stringify(v) ?? 'null';
  const entries = recordKey;
  const r = s.room;
  return `[${j(s.scene)},${entries(s.flags)},${listKey(s.items)},${listKey(s.used)},${listKey(s.clues, read)},${listKey(s.visited)},${listKey(s.goalsDone)},${j(s.dialogue && [s.dialogue.id, s.dialogue.node])},${j(s.chapter)},${j(s.ended)},${entries(s.stages)},${r ? `[${j(r.id)},${entries(r.objects)},${entries(r.effects)},${entries(r.history)}]` : 'null'}]`;
};

/**
 * Short identities for a search: two states get the same identity exactly when `keyOf(·, read)` is the same. Each part
 * of the key is numbered by its serialised value (equal values ⇔ equal numbers), so a search over many states hashes
 * and keeps a few numbers per state instead of the whole story so far. A numbering belongs to one search.
 */
export function identities(c: Compiled, read?: ReadonlySet<string>): (s: AState) => string {
  const numbers = new Map<string, number>();
  const number = (json: string): number => {
    let n = numbers.get(json);
    if (n === undefined) {
      n = numbers.size;
      numbers.set(json, n);
    }
    return n;
  };
  const cache = new WeakMap<object, number>();
  /** A frozen part's number is looked up once per part. (Clues have their own store: only the read ones count, so a list has another value there.) */
  const part = (x: object, json: () => string, store: WeakMap<object, number> = cache): number => {
    if (!Object.isFrozen(x)) return number(json());
    let n = store.get(x);
    if (n === undefined) {
      n = number(json());
      store.set(x, n);
    }
    return n;
  };
  const clueCache = new WeakMap<object, number>();
  const roomPart = (r: ARoom): string => {
    const def = roomDef(c, r.id);
    // Every object of the room has a position; effects and memory are listed per object, in one fixed order.
    const ids = def ? sortedIds(def) : [];
    if (ids.length !== Object.keys(r.objects).length || !ids.every((o) => Object.hasOwn(r.objects, o))) return `?${recordKey(r.objects)}${recordKey(r.effects)}${recordKey(r.history)}`;
    let k = '';
    let used = 0;
    let kept = 0;
    for (const o of ids) {
      const fx = r.effects[o];
      const h = r.history[o];
      k += `,${r.objects[o] as number}`;
      if (fx !== undefined) {
        used++;
        k += fx;
      }
      if (h !== undefined) {
        kept++;
        k += `(${h.join(' ')})`;
      }
    }
    // Entries of unknown objects (never made by the interpreter) would be lost: fall back to the full key.
    return used === Object.keys(r.effects).length && kept === Object.keys(r.history).length ? k : `?${recordKey(r.objects)}${recordKey(r.effects)}${recordKey(r.history)}`;
  };
  return (s) => {
    const d = s.dialogue;
    const r = s.room;
    return `${number(JSON.stringify([s.scene, d && [d.id, d.node], s.chapter, s.ended, r && r.id]))}.${part(s.flags, () => recordKey(s.flags))}.${part(s.items, () => listKey(s.items))}.${part(s.used, () => listKey(s.used))}.${part(s.clues, () => listKey(s.clues, read), clueCache)}.${part(s.visited, () => listKey(s.visited))}.${part(s.goalsDone, () => listKey(s.goalsDone))}.${part(s.stages, () => recordKey(s.stages))}${r ? roomPart(r) : ''}`;
  };
}

/**
 * The clues some rule can tell apart: read by a condition (`knows`), part of a deduction, or answered by a
 * hotspot when shown. Any other clue only fills the journal — no rule, goal or action depends on it — so
 * the explorer may leave it out of a state's identity (`keyOf(s, readClues(c))`). Without this, every
 * optional clue learned in an early chapter would double the states of every later chapter.
 */
export function readClues(c: Compiled): ReadonlySet<string> {
  const read = new Set<string>();
  const walk = (v: unknown): void => {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v !== null && typeof v === 'object') {
      for (const [k, x] of Object.entries(v)) {
        if (k === 'knows' && typeof x === 'string') read.add(x);
        walk(x);
      }
    }
  };
  walk(c.adv);
  for (const d of c.adv.deductions) d.clues.forEach((x) => read.add(x));
  for (const h of c.hotspots.values()) Object.keys(h.clues ?? {}).forEach((x) => read.add(x));
  return read;
}

const flagOf = (s: AState, f: string): number => (Object.hasOwn(s.flags, f) ? (s.flags[f] as number) : 0);

/**
 * Lookups the interpreter builds itself from the raw adventure (not from `compile`'s indexes), once per content: the
 * checker interprets the same content hundreds of thousands of times, and scanning lists per lookup dominated its cost.
 */
const memo = <K extends object, V>(build: (k: K) => V): ((k: K) => V) => {
  const cache = new WeakMap<K, V>();
  return (k) => {
    let v = cache.get(k);
    if (v === undefined) {
      v = build(k);
      cache.set(k, v);
    }
    return v;
  };
};
/** The first element per key, as `find` would return it. */
const byKey = <T>(list: readonly T[], key: (x: T) => string): ReadonlyMap<string, T> => {
  const m = new Map<string, T>();
  for (const x of list) if (!m.has(key(x))) m.set(key(x), x);
  return m;
};
const roomsById = memo((c: Compiled) => byKey(c.adv.time?.rooms ?? [], (r) => r.id));
const roomsByScene = memo((c: Compiled) => byKey(c.adv.time?.rooms ?? [], (r) => r.scene));
const objectsById = memo((room: TimeRoom) => byKey(room.objects, (o) => o.id));
/** A room's object ids in sorted order (the order beats advance them in). */
const sortedIds = memo((room: TimeRoom) => room.objects.map((o) => o.id).sort());
const roomDef = (c: Compiled, id: string): TimeRoom | undefined => roomsById(c).get(id);
const objDef = (room: TimeRoom, id: string): TimeObject | undefined => objectsById(room).get(id);
const per = (o: TimeObject): number => o.every ?? 2;
/** The named state of an object at a position. */
const named = (o: TimeObject, pos: number): string => o.states[Math.trunc(pos / per(o))] as string;

/** Eras, looked up from the raw adventure: the position of an era in `eras`, of a scene's era (-1: none). */
const eraPos = (cc: Compiled, era: string | undefined): number => (cc.adv.eras ?? []).findIndex((e) => e.id === era);
const sceneEras = memo((cc: Compiled) => new Map([...byKey(cc.adv.scenes, (x) => x.id)].map(([id, x]) => [id, eraPos(cc, x.era)] as const)));
const sceneEraPos = (cc: Compiled, scene: string): number => sceneEras(cc).get(scene) ?? eraPos(cc, undefined);
const linksById = memo((cc: Compiled) => byKey(cc.adv.links ?? [], (l) => l.id));
/** The kind of a condition: its one key besides the comparison operands. */
const kindOf = memo((c: Cond): string | undefined => Object.keys(c).find((k) => k !== 'eq' && k !== 'gte' && k !== 'lte' && k !== 'is' && k !== 'stages'));

export function test(c: Cond, s: AState, cc?: Compiled): boolean {
  const kind = kindOf(c);
  const v = (c as Record<string, unknown>)[kind ?? ''];
  switch (kind) {
    case 'link': {
      // A derived fact of a later era does not exist yet in an earlier one.
      const link = cc ? linksById(cc).get(v as string) : undefined;
      if (!cc || !link || sceneEraPos(cc, s.scene) < eraPos(cc, link.era)) return false;
      return test(link.when, s, cc);
    }
    case 'obj': {
      const room = s.room && cc ? roomDef(cc, s.room.id) : undefined;
      const o = room ? objDef(room, v as string) : undefined;
      return o !== undefined && s.room !== null && named(o, s.room.objects[o.id] ?? 0) === (c as { is: string }).is;
    }
    case 'room': {
      const total = cc ? roomDef(cc, v as string)?.stages.length : undefined;
      const want = (c as { stages?: number }).stages ?? total;
      return want !== undefined && (s.stages[v as string] ?? 0) >= want;
    }
    case 'all':
      for (const x of v as Cond[]) if (!test(x, s, cc)) return false;
      return true;
    case 'any':
      for (const x of v as Cond[]) if (test(x, s, cc)) return true;
      return false;
    case 'not':
      return !test(v as Cond, s, cc);
    case 'flag': {
      const { eq, gte, lte } = c as { eq?: number; gte?: number; lte?: number };
      const n = flagOf(s, v as string);
      if (eq === undefined && gte === undefined && lte === undefined) return n > 0;
      return !(eq !== undefined && n !== eq) && !(gte !== undefined && n < gte) && !(lte !== undefined && n > lte);
    }
    case 'has':
      return s.items.indexOf(v as string) >= 0;
    case 'used':
      return s.used.indexOf(v as string) >= 0;
    case 'knows':
      return s.clues.indexOf(v as string) >= 0;
    case 'visited':
      return s.visited.indexOf(v as string) >= 0;
    case 'in':
      return s.scene === v;
    case 'goal':
      return s.goalsDone.indexOf(v as string) >= 0;
    default:
      throw new Error(`checker: unknown condition ${JSON.stringify(c)}`);
  }
}

/** A copy to act on: the room copied, everything else shared (frozen, see `frozen`). */
const clone = (s: AState): AState => ({
  scene: s.scene,
  flags: frozenRec(s.flags),
  items: frozen(s.items),
  used: frozen(s.used),
  clues: frozen(s.clues),
  visited: frozen(s.visited),
  goalsDone: frozen(s.goalsDone),
  dialogue: s.dialogue ? { ...s.dialogue } : null,
  chapter: s.chapter,
  ended: s.ended,
  stages: frozenRec(s.stages),
  room: s.room && copyRoom(s.room)
});

/** Whether a goal, chapter or ending reads a time object — then a change of the room alone may fire one. */
const settleReadsRoom = memo((c: Compiled): boolean => {
  const reads = (v: unknown): boolean => (Array.isArray(v) ? v.some(reads) : v !== null && typeof v === 'object' && (Object.hasOwn(v, 'obj') || Object.values(v).some(reads)));
  return reads([c.adv.goals.map((g) => g.done), c.adv.chapters.map((x) => x.done), c.adv.endings.map((e) => e.when), (c.adv.links ?? []).map((l) => l.when)]);
});

class Run {
  readonly fired: string[] = [];
  overflow = false;
  unsettled = false;
  /** Beats that passed. */
  beats = 0;
  /** Room runs started during this action (a new run means the room was left or re-entered). */
  runs = 0;
  /** Object rewound by this action (it does not advance in the action's beat). */
  skip: string | null = null;
  constructor(readonly c: Compiled, readonly s: AState) {}

  // ── Time rooms (written independently of engine.ts / time.ts) ──

  /** Starts the room at its current stage's entry (or clears the run when every stage is solved). */
  begin(room: TimeRoom): void {
    this.runs += 1;
    const stage = room.stages[this.s.stages[room.id] ?? 0];
    if (!stage) {
      this.s.room = null;
      return;
    }
    const objects: Record<string, number> = {};
    for (const o of room.objects) {
      const want = stage.entry && Object.hasOwn(stage.entry, o.id) ? stage.entry[o.id] : undefined;
      objects[o.id] = (want === undefined ? 0 : o.states.indexOf(want)) * per(o);
    }
    const r: ARoom = { id: room.id, objects, effects: {}, history: {} };
    this.s.room = r;
    this.roomRules(room);
    this.see(room, r);
    for (const o of room.objects) if (o.rewindable === true) r.history[o.id] = [r.objects[o.id] as number];
  }

  /** Object states the room shows now (coverage of `obj.<id>.<state>`). */
  see(room: TimeRoom, r: ARoom): void {
    for (const o of room.objects) this.fired.push(objStateKey(o.id, named(o, r.objects[o.id] ?? 0)));
  }

  setObj(id: string, to: string): boolean {
    const r = this.s.room;
    const room = r ? roomDef(this.c, r.id) : undefined;
    const o = room ? objDef(room, id) : undefined;
    if (!r || !o || named(o, r.objects[id] ?? 0) === to) return false;
    r.objects[id] = o.states.indexOf(to) * per(o);
    return true;
  }

  /** Room rules, round after round, as the engine does (at most 8); notes content that would go on changing. */
  roomRules(room: TimeRoom): void {
    const round = (): boolean => {
      let changed = false;
      for (const rule of room.rules ?? []) {
        if (!test(rule.when, this.s, this.c)) continue;
        for (const e of rule.then) if (this.setObj(e.obj, e.to)) changed = true;
      }
      return changed;
    };
    for (let n = 0; n < ROUNDS; n++) if (!round()) return;
    const kept = copyRoom(this.s.room as ARoom);
    if (!round()) return;
    this.unsettled = true;
    Object.assign(this.s.room as ARoom, kept);
  }

  failing(): boolean {
    const r = this.s.room;
    const room = r ? roomDef(this.c, r.id) : undefined;
    const failure = room?.stages[this.s.stages[room.id] ?? 0]?.failure;
    return failure !== undefined && test(failure, this.s, this.c);
  }

  /**
   * `n` beats (see `beat`), as long as the room run this action started in goes on: the run ends when the stage is
   * solved or the room is left or restarted.
   */
  passBeats(n: number, wasFailing: boolean): void {
    const run = this.runs;
    let prev: boolean | null = wasFailing;
    for (let b = 0; b < n && prev !== null && this.s.room !== null && this.runs === run; b++) prev = this.beat(prev, b === 0 ? this.skip : null);
  }

  /**
   * One beat: advance (id order, `skip` stays), rules, goal / failure, memory. `prev`: whether the stage was failing
   * before. Returns whether it is failing now, or null when the beat solved the stage (which ends the run).
   */
  beat(prev: boolean, skip: string | null): boolean | null {
    const r = this.s.room as ARoom;
    const room = roomDef(this.c, r.id) as TimeRoom;
    this.beats += 1;
    for (const id of sortedIds(room)) {
      const o = objDef(room, id) as TimeObject;
      if (id === skip || (o.trigger !== undefined && !test(o.trigger, this.s, this.c))) continue;
      const fx = r.effects[id];
      let pos = r.objects[id] as number;
      for (let sub = SCALE[fx ?? 'none'] as number; sub > 0; sub--) {
        const name = named(o, pos);
        const to = o.next[name] as string;
        if (to === name || ((o.rest ?? []).indexOf(name) >= 0 && fx !== 'hasten')) break;
        pos += 1;
        if (pos % per(o) === 0) pos = o.states.indexOf(to) * per(o);
      }
      r.objects[id] = pos;
    }
    this.roomRules(room);
    this.see(room, r);
    const k = this.s.stages[room.id] ?? 0;
    const stage = room.stages[k];
    if (stage && test(stage.goal, this.s, this.c)) {
      this.s.stages = withKey(this.s.stages, room.id, k + 1);
      this.s.room = null;
      this.fired.push(roomKey(room.id, 'solved', k));
      this.effects(stage.solved ?? [], 0);
      if (this.s.room === null && this.s.scene === room.scene) this.begin(room);
      return null;
    }
    const now = this.failing();
    if (now && !prev) this.fired.push(roomKey(room.id, 'failed', k));
    for (const o of room.objects) {
      const h = r.history[o.id];
      if (!h || h[h.length - 1] === r.objects[o.id]) continue;
      h.push(r.objects[o.id] as number);
      if (h.length > MEMORY) h.splice(0, h.length - MEMORY);
    }
    return now;
  }

  /** An independent copy of this run so far (state and bookkeeping). */
  fork(): Run {
    const f = new Run(this.c, clone(this.s));
    f.fired.push(...this.fired);
    f.overflow = this.overflow;
    f.unsettled = this.unsettled;
    f.beats = this.beats;
    f.runs = this.runs;
    f.skip = this.skip;
    return f;
  }

  rule(rules: readonly Rule[] | undefined, key: (n: number) => string): boolean {
    for (let n = 0; n < (rules?.length ?? 0); n++) {
      const r = rules?.[n] as Rule;
      if (r.when && !test(r.when, this.s, this.c)) continue;
      this.fired.push(key(n));
      this.effects(r.then ?? [], 0);
      return true;
    }
    return false;
  }

  effects(list: readonly Effect[], depth: number): void {
    for (const e of list) this.effect(e, depth);
  }

  effect(e: Effect, depth: number): void {
    const s = this.s;
    if ('obj' in e) {
      this.setObj(e.obj, e.to);
      return;
    }
    if ('travelEra' in e) {
      // Written independently of the engine: search the scenes for the same place in the target era.
      const here = this.c.adv.scenes.find((x) => x.id === s.scene);
      const target = e.at ?? this.c.adv.scenes.find((x) => x.era === e.travelEra && x.location !== undefined && x.location === here?.location)?.id;
      if (target !== undefined) this.enter(target, depth + 1);
      return;
    }
    const [kind] = Object.keys(e);
    const max = (f: string): number => this.c.flags.get(f) ?? 0;
    const setFlag = (f: string, n: number): void => {
      const v = n < 0 ? 0 : n > max(f) ? max(f) : n;
      s.flags = withKey(s.flags, f, v > 0 ? v : undefined);
    };
    switch (kind) {
      case 'set':
        return setFlag((e as { set: string }).set, (e as { to: number }).to);
      case 'add': {
        const f = (e as { add: string }).add;
        return setFlag(f, flagOf(s, f) + (e as { by: number }).by);
      }
      case 'give': {
        const item = (e as { give: string }).give;
        if (s.items.indexOf(item) < 0 && s.used.indexOf(item) < 0) s.items = plus(s.items, item);
        return;
      }
      case 'take': {
        const item = (e as { take: string }).take;
        const at = s.items.indexOf(item);
        if (at < 0) return;
        s.items = frozen(s.items.filter((x) => x !== item));
        s.used = plus(s.used, item);
        return;
      }
      case 'learn': {
        const clue = (e as { learn: string }).learn;
        if (s.clues.indexOf(clue) < 0) s.clues = plus(s.clues, clue);
        return;
      }
      case 'go':
        return this.enter((e as { go: string }).go, depth + 1);
      case 'dialogue': {
        const id = (e as { dialogue: string }).dialogue;
        const first = this.c.dialogues.get(id)?.nodes[0]?.id;
        if (first !== undefined) {
          s.dialogue = { id, node: first };
          this.fired.push(lineKey(id, first));
        }
        return;
      }
      case 'flow': {
        // Written independently of the engine: scan the sluices by index and start over after every unit.
        const net = this.c.adv.networks?.find((n) => n.id === (e as { flow: string }).flow);
        if (!net) return;
        let i = 0;
        while (i < net.sluices.length) {
          const sl = net.sluices[i] as { flag: string; from: string; to: string };
          if (flagOf(s, sl.flag) !== 0 && flagOf(s, sl.from) >= 1 && flagOf(s, sl.to) + 1 <= max(sl.to)) {
            setFlag(sl.from, flagOf(s, sl.from) - 1);
            setFlag(sl.to, flagOf(s, sl.to) + 1);
            i = 0;
          } else i++;
        }
        return;
      }
      case 'duel': {
        // Written independently of the engine: compute the whole turn first, then write the flags once.
        const { duel: id, move: moveId } = e as { duel: string; move: string };
        const d = this.c.adv.duels?.find((x) => x.id === id);
        const mv = d?.moves.find((x) => x.id === moveId);
        if (!d || !mv) return;
        const at = flagOf(s, d.step) % d.intents.length;
        const intent = d.intents[at] as { id: string; hits: number; guard?: boolean };
        const misses = intent.guard === true || (mv.item !== undefined && s.items.indexOf(mv.item) < 0) || (mv.on !== undefined && mv.on.indexOf(intent.id) < 0);
        const wounds = flagOf(s, d.foe) + (misses ? 0 : mv.damage);
        if (wounds >= max(d.foe)) {
          setFlag(d.foe, wounds);
          setFlag(d.step, 0);
          this.fired.push(duelKey(id, 'won'));
          this.effects(d.won ?? [], depth);
          return;
        }
        const taken = flagOf(s, d.self) + ((mv.blocks ?? []).indexOf(intent.id) >= 0 ? 0 : intent.hits);
        if (taken >= max(d.self)) {
          setFlag(d.foe, 0);
          setFlag(d.self, 0);
          setFlag(d.step, 0);
          this.fired.push(duelKey(id, 'lost'), intentKey(id, (d.intents[0] as { id: string }).id));
          return;
        }
        const next = at + 1 === d.intents.length ? 0 : at + 1;
        setFlag(d.foe, wounds);
        setFlag(d.self, taken);
        setFlag(d.step, next);
        this.fired.push(intentKey(id, (d.intents[next] as { id: string }).id));
        return;
      }
      default:
        throw new Error(`checker: unknown effect ${JSON.stringify(e)}`);
    }
  }

  enter(scene: string, depth: number): void {
    if (depth > HOPS) {
      this.overflow = true;
      return;
    }
    this.s.scene = scene;
    if (this.s.visited.indexOf(scene) < 0) this.s.visited = plus(this.s.visited, scene);
    this.s.room = null;
    const room = roomsByScene(this.c).get(scene);
    if (room) this.begin(room);
    const rules = this.c.scenes.get(scene)?.onEnter ?? [];
    for (let n = 0; n < rules.length; n++) {
      const r = rules[n] as Rule;
      if (r.when && !test(r.when, this.s, this.c)) continue;
      this.fired.push(enterKey(scene, n));
      this.effects(r.then ?? [], depth);
      return;
    }
  }

  /**
   * Goals, chapters, ending — after every successful action. `from`: the state the action started in, if nothing is left
   * to fire in it (`settled`): an action that changed nothing but its room (which no goal, chapter or ending reads) fires
   * nothing either.
   */
  settle(from: AState | null): void {
    const { c, s } = this;
    if (
      from !== null && s.scene === from.scene && s.flags === from.flags && s.stages === from.stages && s.items === from.items &&
      s.used === from.used && s.clues === from.clues && s.visited === from.visited && s.goalsDone === from.goalsDone && s.chapter === from.chapter && s.ended === from.ended
    ) return;
    let before = -1;
    while (before !== s.goalsDone.length) {
      before = s.goalsDone.length;
      for (const g of c.adv.goals) if (s.goalsDone.indexOf(g.id) < 0 && test(g.done, s, c)) s.goalsDone = plus(s.goalsDone, g.id);
    }
    while (s.chapter < c.adv.chapters.length) {
      const ch = c.adv.chapters[s.chapter];
      if (!ch || !test(ch.done, s, c)) break;
      this.fired.push(chapterKey(ch.id));
      s.chapter += 1;
    }
    for (const e of c.adv.endings) {
      if (!test(e.when, s, c)) continue;
      s.ended = e.id;
      s.dialogue = null;
      this.fired.push(endingKey(e.id));
      break;
    }
  }
}

/** `s` if nothing is left to fire in it and a change of its room alone fires nothing (see `Run.settle`), else null. */
const settled = (c: Compiled, s: AState): AState | null => {
  if (settleReadsRoom(c)) return null;
  const run = new Run(c, clone(s));
  run.settle(null);
  return run.fired.length === 0 && run.s.goalsDone.length === s.goalsDone.length && run.s.chapter === s.chapter && run.s.ended === s.ended ? s : null;
};

export function startState(c: Compiled): { state: AState; fired: string[]; overflow: boolean; unsettled: boolean } {
  const flags: Record<string, number> = {};
  for (const [f, n] of Object.entries(c.adv.start.flags ?? {})) if (n > 0) flags[f] = n;
  const s: AState = { scene: c.adv.start.scene, flags: frozenRec(flags), items: frozen(c.adv.start.items ?? []), used: frozen([]), clues: frozen([]), visited: frozen([]), goalsDone: frozen([]), dialogue: null, chapter: 0, ended: null, stages: frozenRec({}), room: null };
  const run = new Run(c, s);
  run.enter(c.adv.start.scene, 0);
  run.settle(null);
  return { state: s, fired: run.fired, overflow: run.overflow, unsettled: run.unsettled };
}

const shown = (c: Compiled, s: AState): string[] =>
  (c.scenes.get(s.scene)?.hotspots ?? []).filter((h) => !h.visible || test(h.visible, s, c)).map((h) => h.id);

/**
 * Every successful action from `s` with its result. Examining without rules, selecting and hints
 * never change the abstract state and are left out; refused actions have no move.
 */
export function moves(c: Compiled, s: AState): Move[] {
  if (s.ended !== null) return [];
  const out: Move[] = [];
  // Its parts are shared with every copy the moves act on, so `settle` can tell what a move changed.
  const base = settled(c, s);
  /** `cost`: beats the action lets pass if it succeeds and the room it started in is still running. */
  const attempt = (action: Action, body: (run: Run) => boolean, cost = 0): void => {
    const run = new Run(c, clone(s));
    const wasFailing = run.failing();
    if (!body(run)) return;
    if (cost > 0 && run.s.room !== null && run.runs === 0) run.passBeats(cost, wasFailing);
    run.settle(base);
    out.push({ action, next: run.s, fired: run.fired, overflow: run.overflow, beats: run.beats, unsettled: run.unsettled });
  };
  if (s.dialogue) {
    const { id, node } = s.dialogue;
    for (const o of c.nodes.get(`${id}/${node}`)?.options ?? []) {
      if (o.when && !test(o.when, s, c)) continue;
      attempt({ a: 'choose', option: o.id }, (run) => {
        run.fired.push(optionKey(id, node, o.id));
        run.effects(o.then ?? [], 0);
        run.s.dialogue = o.next === null ? null : { id, node: o.next };
        if (o.next !== null) run.fired.push(lineKey(id, o.next));
        return true;
      });
    }
    return out;
  }
  const spots = shown(c, s);
  for (const hsId of spots) {
    const hs = c.hotspots.get(`${s.scene}/${hsId}`);
    for (const verb of ['examine', 'take', 'use', 'talk'] as const) {
      const rules = hs?.on?.[verb];
      if (rules) attempt({ a: verb, hs: hsId }, (run) => run.rule(rules, (n) => verbKey(s.scene, hsId, verb, n)), verb === 'take' || verb === 'use' ? 1 : 0);
    }
    for (const item of s.items) {
      const rules = hs?.items?.[item];
      if (rules) attempt({ a: 'useItem', item, hs: hsId }, (run) => run.rule(rules, (n) => itemOnKey(s.scene, hsId, item, n)), 1);
    }
    for (const clue of s.clues) {
      const rules = hs?.clues?.[clue];
      if (rules) attempt({ a: 'present', clue, hs: hsId }, (run) => run.rule(rules, (n) => clueOnKey(s.scene, hsId, clue, n)));
    }
  }
  for (const combo of c.adv.combinations) {
    const [x, y] = combo.items;
    if (s.items.indexOf(x) >= 0 && s.items.indexOf(y) >= 0) attempt({ a: 'combine', x, y }, (run) => run.rule(combo.rules, (n) => comboKey(x, y, n)));
  }
  for (const ded of c.adv.deductions) {
    const [x, y] = ded.clues;
    if (s.clues.indexOf(x) >= 0 && s.clues.indexOf(y) >= 0) attempt({ a: 'deduce', x, y }, (run) => run.rule(ded.rules, (n) => deduceKey(x, y, n)));
  }
  // Fight moves in the scene's fight while its foe stands (looked up independently of the engine). Several
  // fights in one scene are phases: only the first one still standing, in declaration order, is fought.
  const fight = (c.adv.duels ?? []).find((d) => d.scene === s.scene && flagOf(s, d.foe) < (c.flags.get(d.foe) ?? 0));
  if (fight) {
    for (const mv of fight.moves) {
      attempt({ a: 'fight', move: mv.id }, (run) => {
        run.effects([{ duel: fight.id, move: mv.id }], 0);
        return true;
      });
    }
  }
  if (s.room) roomMoves(c, s, base, spots, attempt, out);
  if (c.scenes.get(s.scene)?.map !== false) {
    for (const scene of s.visited) {
      const to = c.scenes.get(scene);
      const here = c.scenes.get(s.scene);
      if (scene === s.scene || to?.map === false || to?.region !== here?.region || to?.era !== here?.era) continue;
      attempt({ a: 'travel', scene }, (run) => {
        run.enter(scene, 0);
        return true;
      });
    }
  }
  return out;
}

type Attempt = (action: Action, body: (run: Run) => boolean, cost?: number) => void;

/**
 * The waits of 1 … LONGEST_WAIT beats. Waiting n + 1 beats is waiting n beats and one more (the run ends at the same
 * beat either way), so one run is advanced beat by beat and each wait is a copy of it, settled — the same moves as
 * `attempt` gives for each wait from scratch, with a sixth of the beats.
 */
function waits(c: Compiled, s: AState, base: AState | null, out: Move[]): void {
  const run = new Run(c, clone(s));
  let prev: boolean | null = run.failing();
  for (let n = 1; n <= LONGEST_WAIT; n++) {
    if (prev !== null && run.s.room !== null && run.runs === 0) prev = run.beat(prev, null);
    const w = run.fork();
    w.settle(base);
    out.push({ action: { a: 'wait', beats: n }, next: w.s, fired: w.fired, overflow: w.overflow, beats: w.beats, unsettled: w.unsettled });
  }
}

/** Powers, releases, waits and reset inside a time room (rules T1–T5, T8). */
function roomMoves(c: Compiled, s: AState, base: AState | null, spots: readonly string[], attempt: Attempt, out: Move[]): void {
  const r = s.room as ARoom;
  const room = roomDef(c, r.id) as TimeRoom;
  const time = c.adv.time;
  const has = (p: 'hold' | 'slow' | 'hasten' | 'rewind'): boolean => {
    const f = time?.powers[p];
    return f !== undefined && flagOf(s, f) > 0;
  };
  const inUse = Object.keys(r.effects).length;
  for (const o of room.objects) {
    if (spots.indexOf(o.hs) < 0) continue;
    if (r.effects[o.id] !== undefined) {
      attempt({ a: 'release', obj: o.id }, (run) => {
        delete (run.s.room as ARoom).effects[o.id];
        return true;
      });
      continue;
    }
    // `to`: the state a rewind returns to (an entry with `into` refuses only rewinds into those states, rule T4).
    const blocked = (p: string, to?: string): number =>
      (o.blocked ?? []).findIndex((b) => (b.power === undefined || b.power === p) && (b.into === undefined || b.into.some((x) => x === to)) && (b.when === undefined || test(b.when, s, c)));
    for (const p of ['hold', 'slow', 'hasten'] as const) {
      const mark = p === 'hold' ? o.holdable : o.scalable;
      if (!has(p) || mark !== true || inUse >= flagOf(s, time?.capacity ?? '')) continue;
      const b = blocked(p);
      attempt({ a: 'power', power: p, obj: o.id }, (run) => {
        if (b >= 0) run.fired.push(blockedKey(o.id, b));
        else (run.s.room as ARoom).effects[o.id] = p;
        return true;
      }, b >= 0 ? 0 : 1);
    }
    if (!has('rewind') || o.rewindable !== true) continue;
    // Rewind granted and marked ⇒ the object has its frames.
    const frames = r.history[o.id] as number[];
    for (let k = 1; k < frames.length; k++) {
      const b = blocked('rewind', named(o, frames[frames.length - 1 - k] as number));
      attempt({ a: 'power', power: 'rewind', obj: o.id, k }, (run) => {
        if (b >= 0) {
          run.fired.push(blockedKey(o.id, b));
          return true;
        }
        const ring = (run.s.room as ARoom).history[o.id] as number[];
        ring.splice(ring.length - k, k);
        (run.s.room as ARoom).objects[o.id] = ring[ring.length - 1] as number;
        run.skip = o.id;
        return true;
      }, b >= 0 ? 0 : 1);
    }
  }
  waits(c, s, base, out);
  attempt({ a: 'resetRoom' }, (run) => {
    run.begin(room);
    return true;
  });
}

/** Goals that are active and not done (independent of `activeGoals` in the engine). */
export const openGoals = (c: Compiled, s: AState): string[] =>
  c.adv.goals.filter((g) => s.goalsDone.indexOf(g.id) < 0 && test(g.active, s, c)).map((g) => g.id);
