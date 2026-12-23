import {
  POWERS, VERBS, type Adventure, type Combination, type Cond, type Deduction, type Dialogue, type DialogueNode, type Effect, type EraLink, type Hotspot, type Duel, type Network, type Pursuit, type Rule,
  type Scene, type TimeNeeds, type TimeObject, type TimeRoom, type Verb
} from './types';
import { TICKS } from './time';

/** Lower-case letters, digits and hyphens, 1–48 characters (no dots: text keys are dot-separated). */
export const ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,47}$/;
/**
 * A valid id. Names of `Object.prototype` members (`constructor`) are refused: ids are keys of plain
 * objects in the state (`flags`, `hints`), where such a name would resolve to the inherited member.
 */
export const isId = (v: unknown): v is string => typeof v === 'string' && ID_PATTERN.test(v) && !Object.prototype.hasOwnProperty.call(Object.prototype, v);
export const MAX_FLAG = 1000;
/** The most era travels an adventure may declare (Adventure.maxEraTravels; § 9.1): one per chapter turn of a long adventure. */
export const MAX_DECLARED_ERA_TRAVELS = 32;
/** Size caps of time rooms (design § 5.1, § 9.5). */
export const TIME_CAPS = { objects: 16, rewindable: 12, states: 32, every: 16, stages: 8 } as const;

/** A time object with its transition table as state indexes. */
export interface CompiledObject {
  readonly def: TimeObject;
  readonly room: string;
  /** Sub-steps per state (four ticks per half beat, `TimeObject.every`). */
  readonly every: number;
  /** State index by state id. */
  readonly index: ReadonlyMap<string, number>;
  /** Successor index per state index. */
  readonly next: readonly number[];
  readonly rest: readonly boolean[];
  /** Per state index: the host it rests on in that state (rule T4 riding), or undefined. */
  readonly on: readonly (string | undefined)[];
}

export interface CompiledRoom {
  readonly def: TimeRoom;
  /** The room's objects in id order (the order in which they advance, § 9.3). */
  readonly order: readonly CompiledObject[];
}

/** An adventure with lookup tables. Built once per adventure; the engine functions take it instead of the raw data. */
export interface Compiled {
  readonly adv: Adventure;
  readonly scenes: ReadonlyMap<string, Scene>;
  /** Hotspot by `scene/hotspot`. */
  readonly hotspots: ReadonlyMap<string, Hotspot>;
  readonly items: ReadonlySet<string>;
  readonly clues: ReadonlySet<string>;
  readonly flags: ReadonlyMap<string, number>;
  /** Combination / deduction by the sorted pair `a+b`. */
  readonly combinations: ReadonlyMap<string, Combination>;
  readonly deductions: ReadonlyMap<string, Deduction>;
  readonly dialogues: ReadonlyMap<string, Dialogue>;
  /** Dialogue node by `dialogue/node`. */
  readonly nodes: ReadonlyMap<string, DialogueNode>;
  readonly goals: ReadonlySet<string>;
  readonly endings: ReadonlySet<string>;
  readonly networks: ReadonlyMap<string, Network>;
  readonly duels: ReadonlyMap<string, Duel>;
  readonly pursuits: ReadonlyMap<string, CompiledPursuit>;
  readonly rooms: ReadonlyMap<string, CompiledRoom>;
  /** Time room by its scene. */
  readonly roomOfScene: ReadonlyMap<string, string>;
  /** Time object by id (ids are unique across rooms). */
  readonly objects: ReadonlyMap<string, CompiledObject>;
  /** Eras (§ 9.6): index by id, earliest first (empty without eras). */
  readonly eras: ReadonlyMap<string, number>;
  /** Era index per scene (adventures with eras: every scene). */
  readonly sceneEra: ReadonlyMap<string, number>;
  /** Scene by `location/era`. */
  readonly sceneAt: ReadonlyMap<string, string>;
  /** Era index per era flag (a fact of that era's world). */
  readonly flagEra: ReadonlyMap<string, number>;
  readonly links: ReadonlyMap<string, EraLink>;
}

/** A pursuit with its places by index and, per pair of places, how many ways lie between them and the next place on the shortest route. */
export interface CompiledPursuit {
  readonly def: Pursuit;
  readonly index: ReadonlyMap<string, number>;
  /** `ways[a][b]`: how many ways from place a to place b. */
  readonly ways: readonly (readonly number[])[];
  /** `next[a][b]`: the neighbour of a one way closer to b (a itself for a = b). */
  readonly next: readonly (readonly number[])[];
}

/** Index of the era of the current scene (-1 in adventures without eras). */
export const eraNow = (c: Compiled, scene: string): number => c.sceneEra.get(scene) ?? -1;

export const pairKey = (a: string, b: string): string => (a < b ? `${a}+${b}` : `${b}+${a}`);

/**
 * Indexes an adventure and checks what the engine relies on: well-formed unique ids and references,
 * flag ranges. Throws on invalid authored content (it is bundled, never user input). The full content
 * checker (reachability, dead ends, translations) is a separate test-time tool.
 */
export function compile(adv: Adventure): Compiled {
  const errors: string[] = [];
  const fail = (msg: string): void => void errors.push(msg);
  const unique = <T extends { id: string }>(list: readonly T[], kind: string): Map<string, T> => {
    const map = new Map<string, T>();
    for (const x of list) {
      if (!isId(x.id)) fail(`${kind} id "${x.id}" is not a valid id`);
      if (map.has(x.id)) fail(`duplicate ${kind} id "${x.id}"`);
      map.set(x.id, x);
    }
    return map;
  };
  if (!isId(adv.id)) fail(`adventure id "${adv.id}" is not a valid id`);
  if (!Number.isInteger(adv.contentVersion) || adv.contentVersion < 1) fail('contentVersion must be a positive integer');

  const scenes = unique(adv.scenes, 'scene');
  const items = new Set(unique(adv.items, 'item').keys());
  const clues = new Set(unique(adv.clues, 'clue').keys());
  const dialogues = unique(adv.dialogues, 'dialogue');
  const goals = new Set(unique(adv.goals, 'goal').keys());
  unique(adv.chapters, 'chapter');
  const endings = new Set(unique(adv.endings, 'ending').keys());
  const flags = new Map<string, number>();
  const eras = new Map<string, number>();
  (adv.eras ?? []).forEach((e, i) => {
    if (!isId(e.id)) fail(`era id "${e.id}" is not a valid id`);
    if (eras.has(e.id)) fail(`duplicate era id "${e.id}"`);
    eras.set(e.id, i);
  });
  const flagEra = new Map<string, number>();
  for (const [id, { max, era }] of Object.entries(adv.flags)) {
    if (!isId(id)) fail(`flag id "${id}" is not a valid id`);
    if (!Number.isInteger(max) || max < 1 || max > MAX_FLAG) fail(`flag "${id}" max must be an integer 1…${MAX_FLAG}`);
    flags.set(id, max);
    if (era === undefined) continue;
    const i = eras.get(era);
    if (i === undefined) fail(`flag "${id}": unknown era "${era}"`);
    else flagEra.set(id, i);
  }
  const { sceneEra, sceneAt } = indexEras(adv, eras, fail);
  const links = unique(adv.links ?? [], 'link');
  if (links.size > 0 && eras.size === 0) fail('links need eras (Adventure.eras)');
  if (adv.maxEraTravels !== undefined) {
    if (eras.size === 0) fail('maxEraTravels needs eras (Adventure.eras)');
    if (!Number.isInteger(adv.maxEraTravels) || adv.maxEraTravels < 1 || adv.maxEraTravels > MAX_DECLARED_ERA_TRAVELS) {
      fail(`maxEraTravels must be an integer 1…${MAX_DECLARED_ERA_TRAVELS}`);
    }
  }
  /** The era of the scene a piece of content belongs to (undefined: not known there, e.g. a combination). */
  const eraAt = (at: string | undefined): number | undefined => (at === undefined ? undefined : sceneEra.get(at));
  /** Forward causality (§ 9.6, P13): content of an era reads facts of that era or earlier ones only. */
  const notLater = (what: string, factEra: number | undefined, where: string, at: string | undefined): void => {
    const here = eraAt(at);
    if (factEra !== undefined && here !== undefined && factEra > here) fail(`${where}: reads ${what}, a fact of a later era (changes flow only forward)`);
  };

  const networks = unique(adv.networks ?? [], 'network');
  const duels = unique(adv.duels ?? [], 'duel');
  for (const net of networks.values()) checkNetwork(net, flags, fail);
  const pursuits = new Map([...unique(adv.pursuits ?? [], 'pursuit')].map(([id, p]) => [id, indexPursuit(p, flags, scenes, fail)]));
  const { rooms, roomOfScene, objects } = indexTime(adv, scenes, flags, fail);

  /**
   * `room`: the time room whose objects the condition may read (inside a room only its own). `at`: the scene the
   * condition belongs to, if known (its era bounds what it may read).
   */
  const cond = (c: Cond, where: string, room?: string, at?: string): void => {
    if ('all' in c) return c.all.forEach((x) => cond(x, where, room, at));
    if ('any' in c) return c.any.forEach((x) => cond(x, where, room, at));
    if ('not' in c) return cond(c.not, where, room, at);
    if ('obj' in c) return objRef(c.obj, c.is, where, room);
    if ('link' in c) {
      const l = links.get(c.link);
      if (!l) return fail(`${where}: unknown link "${c.link}"`);
      return notLater(`link "${c.link}"`, eras.get(l.era), where, at);
    }
    if ('room' in c) {
      const r = rooms.get(c.room);
      if (!r) return fail(`${where}: unknown time room "${c.room}"`);
      if (c.stages !== undefined && (!Number.isInteger(c.stages) || c.stages < 1 || c.stages > r.def.stages.length)) fail(`${where}: time room "${c.room}" has no stage ${c.stages}`);
      return notLater(`time room "${c.room}"`, sceneEra.get(r.def.scene), where, at);
    }
    if ('flag' in c) {
      const max = flags.get(c.flag);
      if (max === undefined) return fail(`${where}: unknown flag "${c.flag}"`);
      notLater(`flag "${c.flag}"`, flagEra.get(c.flag), where, at);
      for (const v of [c.eq, c.gte, c.lte]) if (v !== undefined && (!Number.isInteger(v) || v < 0 || v > max)) fail(`${where}: flag "${c.flag}" compared with ${v} outside 0…${max}`);
      return;
    }
    if ('has' in c || 'used' in c) {
      const id = 'has' in c ? c.has : c.used;
      if (!items.has(id)) fail(`${where}: unknown item "${id}"`);
      return;
    }
    if ('knows' in c) return void (clues.has(c.knows) || fail(`${where}: unknown clue "${c.knows}"`));
    if ('visited' in c || 'in' in c) {
      const id = 'visited' in c ? c.visited : c.in;
      if (!scenes.has(id)) fail(`${where}: unknown scene "${id}"`);
      return;
    }
    if ('goal' in c) return void (goals.has(c.goal) || fail(`${where}: unknown goal "${c.goal}"`));
    fail(`${where}: unknown condition ${JSON.stringify(c)}`);
  };
  const objRef = (obj: string, state: string, where: string, room: string | undefined): void => {
    const o = objects.get(obj);
    if (!o) return fail(`${where}: unknown time object "${obj}"`);
    if (!o.index.has(state)) fail(`${where}: time object "${obj}" has no state "${state}"`);
    if (room !== undefined && o.room !== room) fail(`${where}: time object "${obj}" belongs to another room`);
  };
  /**
   * `room`: the time room whose objects the effect may change (`obj` effects exist only there). `at`: the scene the
   * effect belongs to, if known (era facts are set only in their era; story travel starts from a known place).
   */
  const effect = (e: Effect, where: string, room?: string, at?: string): void => {
    if ('obj' in e) {
      if (room === undefined) return fail(`${where}: time objects can only be changed by physical actions inside their room`);
      return objRef(e.obj, e.to, where, room);
    }
    if ('travelEra' in e) return travel(e, where, at);
    if ('set' in e || 'add' in e) {
      const id = 'set' in e ? e.set : e.add;
      const n = 'set' in e ? e.to : e.by;
      const max = flags.get(id);
      if (max === undefined) return fail(`${where}: unknown flag "${id}"`);
      if (!Number.isInteger(n) || ('set' in e ? n < 0 || n > max : n === 0 || Math.abs(n) > max)) fail(`${where}: bad value ${n} for flag "${id}"`);
      const fe = flagEra.get(id);
      if (fe !== undefined && eraAt(at) !== fe) fail(`${where}: flag "${id}" is a fact of era "${adv.eras?.[fe]?.id}": only scenes and time rooms of that era may set it`);
      return;
    }
    if ('give' in e || 'take' in e) {
      const id = 'give' in e ? e.give : e.take;
      if (!items.has(id)) fail(`${where}: unknown item "${id}"`);
      return;
    }
    if ('learn' in e) return void (clues.has(e.learn) || fail(`${where}: unknown clue "${e.learn}"`));
    if ('go' in e) {
      if (!scenes.has(e.go)) return fail(`${where}: unknown scene "${e.go}"`);
      const here = eraAt(at);
      if (here !== undefined && sceneEra.get(e.go) !== here) fail(`${where}: "go" cannot change the era (story travel: travelEra)`);
      return;
    }
    if ('dialogue' in e) return void (dialogues.has(e.dialogue) || fail(`${where}: unknown dialogue "${e.dialogue}"`));
    if ('flow' in e) return void (networks.has(e.flow) || fail(`${where}: unknown network "${e.flow}"`));
    if ('duel' in e) {
      const d = duels.get(e.duel);
      if (!d) return fail(`${where}: unknown duel "${e.duel}"`);
      if (!d.moves.some((m) => m.id === e.move)) fail(`${where}: duel "${e.duel}" has no move "${e.move}"`);
      return;
    }
    if ('pursue' in e) {
      const p = pursuits.get(e.pursue);
      if (!p) return fail(`${where}: unknown pursuit "${e.pursue}"`);
      if (!p.index.has(e.to)) fail(`${where}: pursuit "${e.pursue}" has no place "${e.to}"`);
      return;
    }
    fail(`${where}: unknown effect ${JSON.stringify(e)}`);
  };
  /** Story travel: a known era, and a target — `at` in that era, or the current scene's location there. */
  const travel = (e: { travelEra: string; at?: string }, where: string, at: string | undefined): void => {
    const to = eras.get(e.travelEra);
    if (to === undefined) return fail(`${where}: unknown era "${e.travelEra}"`);
    if (eraAt(at) === to) fail(`${where}: already in era "${e.travelEra}"`);
    if (e.at !== undefined) {
      if (!scenes.has(e.at)) return fail(`${where}: unknown scene "${e.at}"`);
      if (sceneEra.get(e.at) !== to) fail(`${where}: scene "${e.at}" is not in era "${e.travelEra}"`);
      return;
    }
    if (at === undefined) return fail(`${where}: travel to era "${e.travelEra}" needs a target scene (\`at\`): the current place is not known here`);
    const loc = scenes.get(at)?.location;
    if (loc === undefined || !sceneAt.has(`${loc}/${e.travelEra}`)) fail(`${where}: scene "${at}" has no location in era "${e.travelEra}" (give \`at\`)`);
  };
  /**
   * `inRoom`: rules of a hotspot in a time-room scene — they may only change the room's objects (`changes`:
   * physical actions, which cost a beat) or leave (`go`); everything global comes from solved stages (§ 9.2).
   */
  const rules = (list: readonly Rule[], where: string, inRoom?: { room: string; changes: boolean }, at?: string): void =>
    list.forEach((r, n) => {
      if (r.when) cond(r.when, `${where}[${n}]`, inRoom?.room, at);
      r.then?.forEach((e) => {
        if (inRoom && !('obj' in e) && !('go' in e)) fail(`${where}[${n}]: inside time room "${inRoom.room}" rules may only change time objects or leave`);
        effect(e, `${where}[${n}]`, inRoom?.changes ? inRoom.room : undefined, at);
      });
    });

  const hotspots = new Map<string, Hotspot>();
  for (const scene of adv.scenes) {
    if (!isId(scene.region)) fail(`scene "${scene.id}": region "${scene.region}" is not a valid id`);
    unique(scene.hotspots, `hotspot in scene "${scene.id}"`);
    if (scene.onEnter) rules(scene.onEnter, `scene ${scene.id} onEnter`, undefined, scene.id);
    const room = roomOfScene.get(scene.id);
    scene.desc?.forEach((d, n) => d.when && cond(d.when, `scene ${scene.id} desc[${n}]`, room, scene.id));
    // Physical actions (take, use, use an item) cost a beat and may change time objects; reading never does.
    const inRoom = (changes: boolean): { room: string; changes: boolean } | undefined => (room === undefined ? undefined : { room, changes });
    for (const hs of scene.hotspots) {
      const where = `hotspot ${scene.id}/${hs.id}`;
      hotspots.set(`${scene.id}/${hs.id}`, hs);
      if (hs.visible) cond(hs.visible, where, room, scene.id);
      for (const [verb, list] of Object.entries(hs.on ?? {})) {
        if (!VERBS.includes(verb as Verb)) fail(`${where}: unknown verb "${verb}"`);
        rules(list, `${where} ${verb}`, inRoom(verb === 'take' || verb === 'use'), scene.id);
      }
      for (const [item, list] of Object.entries(hs.items ?? {})) {
        if (!items.has(item)) fail(`${where}: unknown item "${item}"`);
        rules(list, `${where} item ${item}`, inRoom(true), scene.id);
      }
      for (const [clue, list] of Object.entries(hs.clues ?? {})) {
        if (!clues.has(clue)) fail(`${where}: unknown clue "${clue}"`);
        rules(list, `${where} clue ${clue}`, inRoom(false), scene.id);
      }
    }
  }

  const pairs = <T extends { rules: readonly Rule[] }>(list: readonly T[], get: (x: T) => readonly [string, string], known: ReadonlySet<string>, kind: string): Map<string, T> => {
    const map = new Map<string, T>();
    for (const x of list) {
      const [a, b] = get(x);
      if (!known.has(a) || !known.has(b) || a === b) fail(`${kind} ${a}+${b}: needs two different known ids`);
      const key = pairKey(a, b);
      if (map.has(key)) fail(`duplicate ${kind} ${key}`);
      map.set(key, x);
      rules(x.rules, `${kind} ${key}`);
    }
    return map;
  };
  const combinations = pairs(adv.combinations, (c) => c.items, items, 'combination');
  const deductions = pairs(adv.deductions, (d) => d.clues, clues, 'deduction');

  const nodes = new Map<string, DialogueNode>();
  for (const d of adv.dialogues) {
    if (d.nodes.length === 0) fail(`dialogue "${d.id}" has no nodes`);
    const ids = unique(d.nodes, `node in dialogue "${d.id}"`);
    for (const node of d.nodes) {
      nodes.set(`${d.id}/${node.id}`, node);
      if (node.options.length === 0) fail(`dialogue ${d.id}/${node.id} has no options`);
      unique(node.options, `option in ${d.id}/${node.id}`);
      for (const o of node.options) {
        const where = `dialogue ${d.id}/${node.id}/${o.id}`;
        if (o.when) cond(o.when, where);
        o.then?.forEach((e) => {
          if ('dialogue' in e || 'go' in e || 'travelEra' in e) fail(`${where}: dialogue options cannot start dialogues or change scenes`);
          effect(e, where);
        });
        if (o.next !== null && !ids.has(o.next)) fail(`${where}: unknown next node "${o.next}"`);
      }
      if (!node.options.some((o) => o.when === undefined)) fail(`dialogue ${d.id}/${node.id}: needs at least one unconditional option`);
    }
  }

  for (const g of adv.goals) {
    cond(g.active, `goal ${g.id} active`);
    cond(g.done, `goal ${g.id} done`);
  }
  for (const c of adv.chapters) cond(c.done, `chapter ${c.id}`);
  for (const e of adv.endings) cond(e.when, `ending ${e.id}`);
  if (adv.endings.length === 0) fail('an adventure needs at least one ending');
  for (const [id, g] of unique(adv.guises ?? [], 'guise')) cond(g.when, `guise ${id}`);

  for (const d of duels.values()) {
    const where = `duel "${d.id}"`;
    if (!scenes.has(d.scene)) fail(`${where}: unknown scene "${d.scene}"`);
    if (roomOfScene.has(d.scene)) fail(`${where}: a fight cannot take place in a time room`);
    const own = [d.foe, d.self, d.step];
    for (const f of own) if (!flags.has(f)) fail(`${where}: "${f}" is not a flag`);
    if (new Set(own).size !== own.length) fail(`${where}: foe, self and step must be three different flags`);
    if (d.intents.length === 0 || d.moves.length === 0) fail(`${where} needs at least one intent and one move`);
    if ((flags.get(d.step) ?? 0) < d.intents.length - 1) fail(`${where}: step flag "${d.step}" cannot count ${d.intents.length} intents`);
    const intents = new Set<string>();
    for (const i of d.intents) {
      if (!isId(i.id) || intents.has(i.id)) fail(`${where}: bad or duplicate intent "${i.id}"`);
      intents.add(i.id);
      if (!Number.isInteger(i.hits) || i.hits < 0) fail(`${where}: intent "${i.id}" hits must be a whole number ≥ 0`);
    }
    const moves = new Set<string>();
    for (const m of d.moves) {
      if (!isId(m.id) || moves.has(m.id)) fail(`${where}: bad or duplicate move "${m.id}"`);
      moves.add(m.id);
      if (!Number.isInteger(m.damage) || m.damage < 0) fail(`${where}: move "${m.id}" damage must be a whole number ≥ 0`);
      if (m.item !== undefined && !items.has(m.item)) fail(`${where}: move "${m.id}" needs unknown item "${m.item}"`);
      for (const b of m.blocks ?? []) if (!intents.has(b)) fail(`${where}: move "${m.id}" blocks unknown intent "${b}"`);
      if (m.on?.length === 0) fail(`${where}: move "${m.id}" must name at least one intent it lands on, or leave \`on\` out`);
      for (const o of m.on ?? []) if (!intents.has(o)) fail(`${where}: move "${m.id}" lands on unknown intent "${o}"`);
    }
    if (!d.moves.some((m) => m.damage > 0 && d.intents.some((i) => !i.guard && (m.on?.includes(i.id) ?? true)))) fail(`${where}: no move ever wounds the foe`);
    d.won?.forEach((e) => effect(e, `${where} won`, undefined, d.scene));
    for (const f of own) if (flagEra.has(f)) fail(`${where}: fight flag "${f}" cannot be an era fact`);
  }

  for (const r of rooms.values()) {
    const where = `time room "${r.def.id}"`;
    r.def.stages.forEach((st, n) => {
      for (const [obj, state] of Object.entries(st.entry ?? {})) objRef(obj, state, `${where} stage ${n} entry`, r.def.id);
      cond(st.goal, `${where} stage ${n} goal`, r.def.id, r.def.scene);
      if (st.failure) cond(st.failure, `${where} stage ${n} failure`, r.def.id, r.def.scene);
      st.solved?.forEach((e) => effect(e, `${where} stage ${n} solved`, undefined, r.def.scene));
    });
    r.def.rules?.forEach((rule, n) => {
      cond(rule.when, `${where} rule ${n}`, r.def.id, r.def.scene);
      if (rule.then.length === 0) fail(`${where} rule ${n} changes nothing`);
      rule.then.forEach((e) => ('obj' in e ? effect(e, `${where} rule ${n}`, r.def.id) : fail(`${where} rule ${n}: room rules may only change time objects`)));
    });
    for (const o of r.order) {
      if (o.def.trigger) cond(o.def.trigger, `time object "${o.def.id}" trigger`, r.def.id, r.def.scene);
      o.def.blocked?.forEach((b, n) => {
        if (b.power !== undefined && !POWERS.includes(b.power)) fail(`time object "${o.def.id}" blocked ${n}: unknown power "${b.power}"`);
        if (b.into !== undefined) {
          if (b.power !== 'rewind') fail(`time object "${o.def.id}" blocked ${n}: "into" applies to rewind only`);
          if (b.into.length === 0) fail(`time object "${o.def.id}" blocked ${n}: "into" names no state`);
          for (const st of b.into) if (!o.index.has(st)) fail(`time object "${o.def.id}" blocked ${n}: unknown state "${st}"`);
        }
        if (b.when) cond(b.when, `time object "${o.def.id}" blocked ${n}`, r.def.id, r.def.scene);
      });
    }
  }

  checkLinks(links, eras, flagEra, sceneEra, rooms, cond, fail);
  // Era facts belong to the world of one era: the device, fights, water networks and pursuits are the player's or timeless.
  const timeless = [...(adv.time ? [adv.time.capacity, ...Object.values(adv.time.powers)] : []), ...[...networks.values()].flatMap((n) => [...n.basins, ...n.sluices.map((sl) => sl.flag)]), ...[...pursuits.values()].flatMap((p) => [p.def.self, p.def.foe])];
  for (const f of new Set(timeless)) if (f !== undefined && flagEra.has(f)) fail(`flag "${f}" belongs to the device, a network or a pursuit and cannot be an era fact`);

  if (!scenes.has(adv.start.scene)) fail(`start scene "${adv.start.scene}" is unknown`);
  for (const i of adv.start.items ?? []) if (!items.has(i)) fail(`start item "${i}" is unknown`);
  for (const [f, v] of Object.entries(adv.start.flags ?? {})) {
    const max = flags.get(f);
    if (max === undefined || !Number.isInteger(v) || v < 0 || v > max) fail(`start flag "${f}"=${v} is invalid`);
  }

  if (errors.length > 0) throw new Error(`Invalid adventure "${adv.id}":\n- ${errors.join('\n- ')}`);
  return { adv, scenes, hotspots, items, clues, flags, combinations, deductions, dialogues, nodes, goals, endings, networks, duels, pursuits, rooms, roomOfScene, objects, eras, sceneEra, sceneAt, flagEra, links };
}

/**
 * Eras (§ 9.6): with `Adventure.eras`, every scene names a known era, and a location appears at most once per era
 * (`(location, era) → scene` is well defined). Without eras, scenes name neither.
 */
function indexEras(adv: Adventure, eras: ReadonlyMap<string, number>, fail: (m: string) => void): { sceneEra: Map<string, number>; sceneAt: Map<string, string> } {
  const sceneEra = new Map<string, number>();
  const sceneAt = new Map<string, string>();
  for (const scene of adv.scenes) {
    const where = `scene "${scene.id}"`;
    if (eras.size === 0) {
      if (scene.era !== undefined || scene.location !== undefined) fail(`${where}: era and location need eras (Adventure.eras)`);
      continue;
    }
    const i = scene.era === undefined ? undefined : eras.get(scene.era);
    if (i === undefined) {
      fail(`${where}: needs a known era (got "${scene.era}")`);
      continue;
    }
    sceneEra.set(scene.id, i);
    if (scene.location === undefined) continue;
    if (!isId(scene.location)) fail(`${where}: location "${scene.location}" is not a valid id`);
    const key = `${scene.location}/${scene.era}`;
    const other = sceneAt.get(key);
    if (other !== undefined) fail(`${where}: location "${scene.location}" already has scene "${other}" in era "${scene.era}"`);
    else sceneAt.set(key, scene.id);
  }
  return { sceneEra, sceneAt };
}

/**
 * Derived era facts (§ 9.6, T7): a link names a known era, and its `when` reads only facts of strictly earlier eras —
 * era flags, time rooms in scenes of earlier eras, links of earlier eras (with `all`/`any`/`not`). So no link reads
 * backwards, and links cannot form a cycle (checked separately for a clear message). A link is a condition and
 * never an effect: it cannot move the player, take an item or change a time object, so it can never remove the
 * player's location or an anchored item.
 */
function checkLinks(
  links: ReadonlyMap<string, EraLink>,
  eras: ReadonlyMap<string, number>,
  flagEra: ReadonlyMap<string, number>,
  sceneEra: ReadonlyMap<string, number>,
  rooms: ReadonlyMap<string, CompiledRoom>,
  cond: (c: Cond, where: string) => void,
  fail: (m: string) => void
): void {
  const uses = new Map<string, string[]>();
  for (const l of links.values()) {
    const where = `link "${l.id}"`;
    const era = eras.get(l.era);
    if (era === undefined) {
      fail(`${where}: unknown era "${l.era}"`);
      continue;
    }
    cond(l.when, where);
    const refs: string[] = [];
    const earlier = (what: string, e: number | undefined): void => {
      if (e === undefined || e >= era) fail(`${where}: reads ${what}, which is not a fact of an earlier era (backward link)`);
    };
    const visit = (c: Cond): void => {
      if ('all' in c) return c.all.forEach(visit);
      if ('any' in c) return c.any.forEach(visit);
      if ('not' in c) return visit(c.not);
      if ('flag' in c) return earlier(`flag "${c.flag}"`, flagEra.get(c.flag));
      if ('link' in c) {
        refs.push(c.link);
        const other = links.get(c.link);
        return earlier(`link "${c.link}"`, other && eras.get(other.era));
      }
      if ('room' in c) {
        const r = rooms.get(c.room);
        return earlier(`time room "${c.room}"`, r && sceneEra.get(r.def.scene));
      }
      fail(`${where}: a link reads only era facts (era flags, time rooms, other links), not ${JSON.stringify(c)}`);
    };
    visit(l.when);
    uses.set(l.id, refs);
  }
  const state = new Map<string, 'open' | 'done'>();
  const cyclic = (id: string): boolean => {
    if (state.get(id) === 'done') return false;
    if (state.get(id) === 'open') return true;
    state.set(id, 'open');
    const found = (uses.get(id) ?? []).some(cyclic);
    state.set(id, 'done');
    return found;
  };
  for (const id of uses.keys()) if (cyclic(id)) return fail(`links form a cycle through "${id}"`);
}

/**
 * Indexes the time rooms and checks their shape (design § 9): the device's flags exist, each room sits in its
 * own scene, objects sit on distinct hotspots of that scene, transition tables are total and name known states,
 * and the size caps hold. Conditions and effects inside rooms are checked by `compile` with the other rules.
 */
function indexTime(adv: Adventure, scenes: ReadonlyMap<string, Scene>, flags: ReadonlyMap<string, number>, fail: (m: string) => void): Pick<Compiled, 'rooms' | 'roomOfScene' | 'objects'> {
  const rooms = new Map<string, CompiledRoom>();
  const roomOfScene = new Map<string, string>();
  const objects = new Map<string, CompiledObject>();
  const time = adv.time;
  if (!time) return { rooms, roomOfScene, objects };
  if (!flags.has(time.capacity)) fail(`time: capacity "${time.capacity}" is not a flag`);
  for (const [power, flag] of Object.entries(time.powers)) {
    if (!POWERS.includes(power as (typeof POWERS)[number])) fail(`time: unknown power "${power}"`);
    if (flag === undefined || !flags.has(flag)) fail(`time: power "${power}" flag "${flag}" is not a flag`);
  }
  // Checker metadata (design § 9.8, *Powers and capacity*): what a stage can demand at most.
  const granted = Object.keys(time.powers).length;
  const most = flags.get(time.capacity) ?? 0;
  const needs = (n: TimeNeeds | undefined, where: string): void => {
    if (n?.powers !== undefined && (!Number.isInteger(n.powers) || n.powers < 1 || n.powers > granted)) fail(`${where}: needs.powers must be an integer 1…${granted} (the powers the device has)`);
    if (n?.capacity !== undefined && (!Number.isInteger(n.capacity) || n.capacity < 1 || n.capacity > most)) fail(`${where}: needs.capacity must be an integer 1…${most} (the capacity flag's max)`);
  };
  for (const room of time.rooms) {
    const where = `time room "${room.id}"`;
    if (!isId(room.id)) fail(`time room id "${room.id}" is not a valid id`);
    if (rooms.has(room.id)) fail(`duplicate time room id "${room.id}"`);
    const scene = scenes.get(room.scene);
    if (!scene) fail(`${where}: unknown scene "${room.scene}"`);
    if (roomOfScene.has(room.scene)) fail(`${where}: scene "${room.scene}" already has a time room`);
    roomOfScene.set(room.scene, room.id);
    if (room.stages.length === 0 || room.stages.length > TIME_CAPS.stages) fail(`${where} needs 1–${TIME_CAPS.stages} stages`);
    if (room.beatMs !== undefined && (!Number.isInteger(room.beatMs) || room.beatMs < 400 || room.beatMs > 4000)) fail(`${where}: beatMs must be an integer 400…4000`);
    needs(room.needs, where);
    room.stages.forEach((st, n) => needs(st.needs, `${where} stage ${n}`));
    if (room.objects.length === 0 || room.objects.length > TIME_CAPS.objects) fail(`${where} needs 1–${TIME_CAPS.objects} time objects`);
    if (room.objects.filter((o) => o.rewindable).length > TIME_CAPS.rewindable) fail(`${where}: more than ${TIME_CAPS.rewindable} rewindable objects`);
    const spots = new Set<string>();
    const order: CompiledObject[] = [];
    for (const o of room.objects) {
      const at = `time object "${o.id}"`;
      if (!isId(o.id)) fail(`time object id "${o.id}" is not a valid id`);
      if (objects.has(o.id)) fail(`duplicate time object id "${o.id}"`);
      if (!scene?.hotspots.some((h) => h.id === o.hs)) fail(`${at}: "${o.hs}" is not a hotspot of scene "${room.scene}"`);
      if (spots.has(o.hs)) fail(`${at}: hotspot "${o.hs}" already holds a time object`);
      spots.add(o.hs);
      if (![undefined, true, false, 'slow', 'hasten'].includes(o.scalable)) fail(`${at}: scalable must be true, false, "slow" or "hasten"`);
      const halves = o.every ?? 2;
      if (!Number.isInteger(halves) || halves < 1 || halves > TIME_CAPS.every) fail(`${at}: every must be an integer 1…${TIME_CAPS.every}`);
      const every = halves * TICKS;
      if (o.states.length === 0 || o.states.length > TIME_CAPS.states) fail(`${at} needs 1–${TIME_CAPS.states} states`);
      const index = new Map<string, number>();
      o.states.forEach((st, i) => {
        if (!isId(st) || index.has(st)) fail(`${at}: bad or duplicate state "${st}"`);
        index.set(st, i);
      });
      for (const from of Object.keys(o.next)) if (!index.has(from)) fail(`${at}: transition from unknown state "${from}"`);
      const next = o.states.map((st) => {
        const to = Object.hasOwn(o.next, st) ? o.next[st] : undefined;
        if (to === undefined) fail(`${at}: no transition from state "${st}" (the table must be total)`);
        else if (!index.has(to)) fail(`${at}: transition from "${st}" to unknown state "${to}"`);
        return index.get(to ?? '') ?? 0;
      });
      for (const r of o.rest ?? []) if (!index.has(r)) fail(`${at}: unknown rest state "${r}"`);
      const rest = o.states.map((st) => (o.rest ?? []).includes(st));
      for (const st of Object.keys(o.restsOn ?? {})) if (!index.has(st)) fail(`${at}: rests on something in unknown state "${st}"`);
      const on = o.states.map((st) => (o.restsOn && Object.hasOwn(o.restsOn, st) ? o.restsOn[st] : undefined));
      const compiled: CompiledObject = { def: o, room: room.id, every, index, next, rest, on };
      objects.set(o.id, compiled);
      order.push(compiled);
    }
    order.sort((a, b) => (a.def.id < b.def.id ? -1 : a.def.id > b.def.id ? 1 : 0));
    loose(order, fail);
    rooms.set(room.id, { def: room, order });
  }
  return { rooms, roomOfScene, objects };
}

/** A network's basins and sluices are known flags, each basin once, and the sluices form no cycle. */
function checkNetwork(net: Network, flags: ReadonlyMap<string, number>, fail: (m: string) => void): void {
  const where = `network "${net.id}"`;
  const basins = new Set<string>();
  for (const b of net.basins) {
    if (!flags.has(b)) fail(`${where}: basin "${b}" is not a flag`);
    if (basins.has(b)) fail(`${where}: basin "${b}" is listed twice`);
    basins.add(b);
  }
  if (net.sluices.length === 0) fail(`${where} has no sluices`);
  const next = new Map<string, string[]>();
  for (const sl of net.sluices) {
    if (!flags.has(sl.flag)) fail(`${where}: sluice flag "${sl.flag}" is not a flag`);
    if (basins.has(sl.flag)) fail(`${where}: sluice flag "${sl.flag}" is also a basin`);
    for (const b of [sl.from, sl.to]) if (!basins.has(b)) fail(`${where}: sluice "${sl.flag}" joins "${b}", which is not one of its basins`);
    if (sl.from === sl.to) fail(`${where}: sluice "${sl.flag}" runs from a basin into itself`);
    next.set(sl.from, [...(next.get(sl.from) ?? []), sl.to]);
  }
  // Depth-first search for a cycle: water could circle for ever.
  const state = new Map<string, 'open' | 'done'>();
  const visit = (b: string): boolean => {
    if (state.get(b) === 'done') return false;
    if (state.get(b) === 'open') return true;
    state.set(b, 'open');
    const cyclic = (next.get(b) ?? []).some(visit);
    state.set(b, 'done');
    return cyclic;
  };
  if ([...basins].some(visit)) fail(`${where}: its sluices form a cycle`);
}

/** A pursuit's plan: known flags that can hold every place, ways between known places, one connected plan, a hotspot that shows the follower. */
function indexPursuit(p: Pursuit, flags: ReadonlyMap<string, number>, scenes: ReadonlyMap<string, Scene>, fail: (m: string) => void): CompiledPursuit {
  const where = `pursuit "${p.id}"`;
  const n = p.places.length;
  const index = new Map(p.places.map((x, i) => [x, i]));
  if (n < 2) fail(`${where} needs at least two places`);
  if (index.size !== n) fail(`${where}: a place is listed twice`);
  for (const f of [p.self, p.foe]) if (flags.get(f) !== n - 1) fail(`${where}: flag "${f}" must have max ${n - 1} (one value per place)`);
  if (p.self === p.foe) fail(`${where}: you and the follower need a flag each`);
  if (!Number.isInteger(p.keeps) || p.keeps < 1) fail(`${where}: "keeps" must be a whole number from 1`);
  const near: number[][] = p.places.map(() => []);
  for (const [a, b] of p.ways) {
    const i = index.get(a);
    const j = index.get(b);
    if (i === undefined || j === undefined || i === j) fail(`${where}: bad way ${a}–${b}`);
    else {
      (near[i] as number[]).push(j);
      (near[j] as number[]).push(i);
    }
  }
  // Breadth-first from every place.
  const ways = p.places.map((_, from) => {
    const d = p.places.map(() => -1);
    d[from] = 0;
    const queue = [from];
    for (const at of queue)
      for (const x of near[at] as number[]) if (d[x] === -1) {
        d[x] = (d[at] as number) + 1;
        queue.push(x);
      }
    return d;
  });
  if (ways[0]?.includes(-1)) fail(`${where}: not every place can be reached`);
  const next = p.places.map((_, a) => p.places.map((__, b) => (a === b ? a : p.places.findIndex((___, x) => (near[a] as number[]).includes(x) && ways[x]?.[b] === (ways[a]?.[b] as number) - 1))));
  if (!scenes.get(p.shown.scene)?.hotspots.find((h) => h.id === p.shown.hs)?.on?.examine?.length) fail(`${where}: hotspot ${p.shown.scene}/${p.shown.hs} needs examine rules that say where the follower stands`);
  return { def: p, index, ways, next };
}

/**
 * Rule T4 riding: a loose thing rests on another object of its room, lies still while it rests, carries no marks
 * (powers reach its host, never what lies on it), and nothing rests — through others — on itself.
 */
function loose(order: readonly CompiledObject[], fail: (m: string) => void): void {
  const ids = new Set(order.map((o) => o.def.id));
  const hosts = new Map<string, string[]>();
  for (const o of order) {
    const at = `time object "${o.def.id}"`;
    const on = new Set<string>();
    o.on.forEach((host, i) => {
      if (host === undefined) return;
      const st = o.def.states[i] as string;
      if (host === o.def.id) fail(`${at}: cannot rest on itself`);
      else if (!ids.has(host)) fail(`${at}: rests on "${host}", which is not an object of its room`);
      else on.add(host);
      if (o.next[i] !== i) fail(`${at}: lies still while it rests on "${host}" (state "${st}" must lead to itself)`);
    });
    if (o.on.some((host) => host !== undefined) && (o.def.holdable === true || (o.def.scalable ?? false) !== false || o.def.rewindable === true)) fail(`${at}: a loose thing carries no marks (powers reach the object it rests on)`);
    hosts.set(o.def.id, [...on]);
  }
  // Whether following what an object rests on leads back to it (`path`: hosts already followed, so a circle
  // elsewhere ends the walk). Rooms hold at most 16 objects.
  const back = (target: string, id: string, path: readonly string[]): boolean =>
    id === target || (!path.includes(id) && (hosts.get(id) as string[]).some((h) => back(target, h, [...path, id])));
  const circle = order.find((o) => (hosts.get(o.def.id) as string[]).some((h) => back(o.def.id, h, [])));
  if (circle) fail(`time object "${circle.def.id}": loose things rest on each other in a circle`);
}
