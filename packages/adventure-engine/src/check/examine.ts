/**
 * P17 (docs/design/adventures.md § 5.3, § 8.3): stale examine texts. A hotspot whose own rules change the world
 * (an item taken from it or put into it, a flag set, a time object moved) must show an examine text that can follow
 * that change: its `examine` rules — or its visibility, when it vanishes — must read something the rule changes.
 * Otherwise examining it after the change still describes it as it was ("something glints under the stern" once
 * the key is taken). A hotspot whose description is right in every state says so with `timeless: true`.
 *
 * Two steps: a static pass over the rules finds the candidates (`staleRules`), the explored graph confirms them
 * (`staleExamine`): the change really happens on some move and the hotspot can be examined after it.
 */
import type { Compiled } from '../compile';
import type { Action, Cond, Effect, Hotspot, Rule } from '../types';
import { pathTo, type Exploration } from './explore';
import { test, type AState } from './interpret';

/** What an effect changes, as atoms `item:<id>`, `flag:<id>`, `obj:<id>` (learning, moving and talking change nothing here). */
export function changedBy(c: Compiled, e: Effect): string[] {
  if ('give' in e) return [`item:${e.give}`];
  if ('take' in e) return [`item:${e.take}`];
  if ('set' in e) return [`flag:${e.set}`];
  if ('add' in e) return [`flag:${e.add}`];
  if ('obj' in e) return [`obj:${e.obj}`];
  if ('flow' in e) return (c.networks.get(e.flow)?.basins ?? []).map((b) => `flag:${b}`);
  if ('pursue' in e) {
    const p = c.pursuits.get(e.pursue)?.def;
    return p ? [`flag:${p.self}`, `flag:${p.foe}`] : [];
  }
  if ('duel' in e) {
    const d = c.duels.get(e.duel);
    return d ? [d.foe, d.self, d.step].map((f) => `flag:${f}`).concat((d.won ?? []).flatMap((w) => changedBy(c, w))) : [];
  }
  return [];
}

/** The atoms a condition reads; links and goals are read through their own conditions. */
export function readBy(c: Compiled, cond: Cond | undefined, into: Set<string> = new Set(), seen: Set<string> = new Set()): Set<string> {
  if (cond === undefined) return into;
  if ('all' in cond) cond.all.forEach((x) => readBy(c, x, into, seen));
  else if ('any' in cond) cond.any.forEach((x) => readBy(c, x, into, seen));
  else if ('not' in cond) readBy(c, cond.not, into, seen);
  else if ('has' in cond) into.add(`item:${cond.has}`);
  else if ('used' in cond) into.add(`item:${cond.used}`);
  else if ('flag' in cond) into.add(`flag:${cond.flag}`);
  else if ('obj' in cond) into.add(`obj:${cond.obj}`);
  else if ('link' in cond && !seen.has(`link:${cond.link}`)) {
    seen.add(`link:${cond.link}`);
    readBy(c, c.links.get(cond.link)?.when, into, seen);
  } else if ('goal' in cond && !seen.has(`goal:${cond.goal}`)) {
    seen.add(`goal:${cond.goal}`);
    const g = c.adv.goals.find((x) => x.id === cond.goal);
    readBy(c, g?.active, into, seen);
    readBy(c, g?.done, into, seen);
  }
  return into;
}

/** A rule of a hotspot by the text-key suffix of its list (`use`, `item.rope`, `clue.x`) and its position. */
const ruleLists = (hs: Hotspot): [string, readonly Rule[], string | undefined][] => [
  ...Object.entries(hs.on ?? {}).filter(([verb]) => verb !== 'examine').map(([verb, list]): [string, readonly Rule[], undefined] => [verb, list, undefined]),
  ...Object.entries(hs.items ?? {}).map(([item, list]): [string, readonly Rule[], string] => [`item.${item}`, list, item]),
  ...Object.entries(hs.clues ?? {}).map(([clue, list]): [string, readonly Rule[], undefined] => [`clue.${clue}`, list, undefined])
];

/**
 * The hotspot's rules that change something its examine text cannot follow, by `<list>.<n>` (see `ruleLists`) with the
 * atoms each changes. Using an item up on the hotspot (`take` of the item being used) is the player's inventory, not
 * the hotspot, and does not count. Static: whether the hotspot can be examined after such a change is left to
 * `staleExamine`.
 */
export function staleRules(c: Compiled, hs: Hotspot): Map<string, readonly string[]> {
  const out = new Map<string, readonly string[]>();
  if (hs.timeless === true) return out;
  const follows = readBy(c, hs.visible);
  for (const r of hs.on?.examine ?? []) readBy(c, r.when, follows);
  for (const [label, list, used] of ruleLists(hs)) {
    list.forEach((r, n) => {
      const changes = (r.then ?? []).filter((e) => !('take' in e && e.take === used)).flatMap((e) => changedBy(c, e));
      if (changes.length > 0 && !changes.some((a) => follows.has(a))) out.set(`${label}.${n}`, changes);
    });
  }
  return out;
}

/** Whether an atom has a different value in two states. */
const differs = (a: AState, b: AState, atom: string): boolean => {
  const id = atom.slice(atom.indexOf(':') + 1);
  if (atom.startsWith('item:')) return a.items.includes(id) !== b.items.includes(id) || a.used.includes(id) !== b.used.includes(id);
  if (atom.startsWith('flag:')) return (a.flags[id] ?? 0) !== (b.flags[id] ?? 0);
  return a.room?.objects[id] !== b.room?.objects[id];
};

/**
 * Whether an action waits for busy hands first (time rooms): the room goes on meanwhile, so what the state before says
 * about its rule, and what changed, prove nothing. The same action is explored from the state after the wait as well.
 */
const delayed = (s: AState, a: Action): boolean => (s.room?.busy ?? 0) > 0 && (a.a === 'use' || a.a === 'take' || a.a === 'useItem');

/** The rule list an action on a hotspot runs (see `ruleLists`), or undefined for other actions. */
const listOf = (hs: Hotspot, a: Action): [string, readonly Rule[] | undefined] | undefined => {
  if (a.a === 'take' || a.a === 'use' || a.a === 'talk') return [a.a, hs.on?.[a.a]];
  if (a.a === 'useItem') return [`item.${a.item}`, hs.items?.[a.item]];
  if (a.a === 'present') return [`clue.${a.clue}`, hs.clues?.[a.clue]];
  return undefined;
};

/**
 * P17 errors for the whole adventure, over the explored graph: a hotspot is reported when one of its `staleRules`
 * changes the world on some explored move and the hotspot can be examined afterwards (a later state in its scene,
 * outside a conversation, where it is visible). A change after which it is never seen again (the player leaves the
 * chapter for good, the adventure ends) leaves no stale text. Each candidate hotspot costs at most one forward search
 * over the graph, and most end at once (the hotspot is still there after the move).
 */
export function staleExamine(c: Compiled, x: Exploration, show: (path: readonly Action[]) => string): string[] {
  const errors: string[] = [];
  /** Candidates by scene: hotspot and its stale rules. */
  const byScene = new Map<string, [Hotspot, Map<string, readonly string[]>][]>();
  for (const sc of c.adv.scenes) for (const hs of sc.hotspots) {
    const rules = staleRules(c, hs);
    if (rules.size > 0) byScene.set(sc.id, [...(byScene.get(sc.id) ?? []), [hs, rules]]);
  }
  /** Per candidate `scene/hotspot`: the moves (from, action, to) on which a stale rule changed the world. */
  const changes = new Map<string, [number, Action, number][]>();
  x.states.forEach((s, i) => {
    const here = byScene.get(s.scene);
    if (!here) return;
    for (const [a, j] of x.edges[i] ?? []) {
      if (!('hs' in a) || delayed(s, a)) continue;
      const found = here.find(([hs]) => hs.id === a.hs);
      const run = found && listOf(found[0], a);
      if (!found || !run) continue;
      const n = (run[1] ?? []).findIndex((r) => r.when === undefined || test(r.when, s, c));
      const atoms = found[1].get(`${run[0]}.${n}`);
      if (atoms?.some((atom) => differs(s, x.states[j] as AState, atom))) {
        const key = `${s.scene}/${a.hs}`;
        changes.set(key, [...(changes.get(key) ?? []), [i, a, j]]);
      }
    }
  });
  for (const [scene, list] of byScene) for (const [hs, rules] of list) {
    const moves = changes.get(`${scene}/${hs.id}`) ?? [];
    const shown = (s: AState): boolean => s.scene === scene && s.dialogue === null && s.ended === null && (hs.visible === undefined || test(hs.visible, s, c));
    const seen = new Set<number>();
    const again = moves.find(([, , j]) => reaches(x, j, shown, seen));
    if (!again) continue;
    const shows = hs.on?.examine ? 'its examine rules read' : 'its description (it has no examine rules) reads';
    errors.push(
      `stale examine text (P17): hotspot ${scene}/${hs.id} changes the world (${[...rules.keys()].join(', ')}) and can be examined again, but ${shows} nothing those rules change — add examine rules conditioned on the change, or mark it timeless if its text is right in every state; changed after: ${show([...pathTo(x, again[0]), again[1]])}`
    );
  }
  return errors;
}

// ── P18: stale scene descriptions ─────────────────────────────────────────────────────────────────

/** Something in a scene that changes the world, with what it changes and whether it fired on an explored move. */
interface Source {
  readonly label: string;
  readonly atoms: readonly string[];
  /** Whether this source fired on the move `a` from `s` to `t` (s in the scene, or t for an entry). */
  readonly fired: (s: AState, a: Action, t: AState) => boolean;
}

/** Whether a move from `s` ran rule `n` of the hotspot's list `label` (see `ruleLists`). */
const runs = (c: Compiled, hs: Hotspot, label: string, n: number) => (s: AState, a: Action): boolean => {
  if (!('hs' in a) || a.hs !== hs.id || delayed(s, a)) return false;
  const run = a.a === 'examine' ? (['examine', hs.on?.examine] as const) : listOf(hs, a);
  if (!run || run[0] !== label) return false;
  return (run[1] ?? []).findIndex((r) => r.when === undefined || test(r.when, s, c)) === n;
};

/**
 * What changes the world in a scene (P18): rules of its hotspots (examine included; using up the item being used does
 * not count), its onEnter rules, its fights and its time room's solved stages. The scene is a candidate — all its
 * sources are returned — when its `desc` variants read none of the atoms any of them changes; once the description
 * follows one change, the author has reviewed the scene, and the rest is a matter of reading (a scene says much more
 * than one hotspot, so the checker cannot tell which changes its text mentions). Static; `staleScenes` confirms the
 * candidates over the explored graph.
 */
export function staleSources(c: Compiled, sceneId: string): Source[] {
  const scene = c.scenes.get(sceneId);
  if (!scene || scene.timeless === true) return [];
  const follows = new Set<string>();
  for (const d of scene.desc ?? []) readBy(c, d.when, follows);
  const out: Source[] = [];
  const add = (label: string, effects: readonly Effect[] | undefined, fired: Source['fired'], used?: string): void => {
    const atoms = (effects ?? []).filter((e) => !('take' in e && e.take === used)).flatMap((e) => changedBy(c, e));
    if (atoms.length > 0) out.push({ label, atoms, fired });
  };
  for (const hs of scene.hotspots) {
    const lists: [string, readonly Rule[], string | undefined][] = [...(hs.on?.examine ? [['examine', hs.on.examine, undefined] as [string, readonly Rule[], undefined]] : []), ...ruleLists(hs)];
    for (const [label, list, used] of lists) list.forEach((r, n) => add(`${hs.id} ${label}.${n}`, r.then, (st, a) => st.scene === sceneId && runs(c, hs, label, n)(st, a), used));
  }
  scene.onEnter?.forEach((r, n) => add(`onEnter.${n}`, r.then, (s, _a, t) => s.scene !== sceneId && t.scene === sceneId));
  for (const d of c.adv.duels ?? []) if (d.scene === sceneId) add(`duel ${d.id}`, [{ duel: d.id, move: d.moves[0]?.id ?? '' }], (st, a) => st.scene === sceneId && a.a === 'fight');
  const room = c.adv.time?.rooms.find((r) => r.scene === sceneId);
  room?.stages.forEach((st, n) => add(`room ${room.id} stage ${n}`, st.solved, (from, _a, t) => from.scene === sceneId && (from.stages[room.id] ?? 0) === n && (t.stages[room.id] ?? 0) > n));
  return out.some((src) => src.atoms.some((x) => follows.has(x))) ? [] : out;
}

/**
 * P18 errors: a scene is reported when one of its `staleSources` changes the world on some explored move (from a state
 * in the scene, or entering it) and the scene is seen afterwards (a later state in it, before the end). A scene whose
 * description is right in every state says so with `timeless: true`. One forward search per candidate scene.
 */
export function staleScenes(c: Compiled, x: Exploration, show: (path: readonly Action[]) => string): string[] {
  const byScene = new Map<string, Source[]>();
  for (const sc of c.adv.scenes) {
    const sources = staleSources(c, sc.id);
    if (sources.length > 0) byScene.set(sc.id, sources);
  }
  const changes = new Map<string, [number, Action, number, Source][]>();
  x.states.forEach((s, i) => {
    for (const [a, j] of x.edges[i] ?? []) {
      const t = x.states[j] as AState;
      for (const scene of new Set([s.scene, t.scene])) {
        const hit = byScene.get(scene)?.find((src) => src.fired(s, a, t) && src.atoms.some((atom) => differs(s, t, atom)));
        if (hit) changes.set(scene, [...(changes.get(scene) ?? []), [i, a, j, hit]]);
      }
    }
  });
  const errors: string[] = [];
  for (const [scene, sources] of byScene) {
    const seen = new Set<number>();
    const again = changes.get(scene)?.find(([, , j]) => reaches(x, j, (s) => s.scene === scene && s.ended === null, seen));
    if (!again) continue;
    const shows = c.scenes.get(scene)?.desc ? 'its description variants read' : 'its description (it has no variants) reads';
    errors.push(
      `stale scene description (P18): scene ${scene} changes the world (${sources.map((src) => src.label).join(', ')}) and is seen again, but ${shows} nothing any of them changes — add description variants conditioned on what the text describes, or mark the scene timeless if its text is right in every state; changed by ${again[3].label} after: ${show([...pathTo(x, again[0]), again[1]])}`
    );
  }
  return errors;
}

/**
 * Whether a state satisfying `ok` is reachable from state `from` (forward search). `seen` is shared by the searches of
 * one question: a state an earlier, unsuccessful search visited leads nowhere either, so each question costs at most
 * one pass over the graph.
 */
function reaches(x: Exploration, from: number, ok: (s: AState) => boolean, seen: Set<number>): boolean {
  if (seen.has(from)) return false;
  seen.add(from);
  const queue = [from];
  while (queue.length > 0) {
    const k = queue.pop() as number;
    if (ok(x.states[k] as AState)) return true;
    for (const [, m] of x.edges[k] ?? []) {
      if (seen.has(m)) continue;
      seen.add(m);
      queue.push(m);
    }
  }
  return false;
}
