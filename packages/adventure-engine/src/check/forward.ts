/**
 * P13, forward causality (docs/design/adventures.md § 9.6, T7): in every reachable state, what the player can do and
 * what it leads to must not depend on facts of a later era than the current one (era flags and solved time rooms of
 * later-era scenes). Every state is compared with a copy whose later-era facts are reset: the same moves must exist,
 * fire the same texts and lead to the same states (later-era facts set aside; a move that arrives in a later era is
 * compared by its existence only — there those facts may matter). `compile` rejects backward reads where the era of
 * the content is known; this finds them in content without a place (combinations, deductions, dialogues, goals,
 * chapters).
 *
 * Cost (design § 8.3, "checker performance"): the check runs inside the exploration (`explore`'s `visit` hook), so a
 * state's own moves are the ones the explorer just computed — only the reset copy is interpreted again, and only when
 * the state holds a later-era fact at all. The two move lists are first compared in order, structurally; only when
 * that finds a difference are they compared as the defined multisets of signatures (the exact definition), so the
 * verdict is the same as comparing the signatures of every state.
 */
import type { Compiled } from '../compile';
import { keyOf, moves, type AState, type Move } from './interpret';

/** Later-era facts of one era: flags and time rooms (as lists for stripping, as sets for comparing). */
interface Later {
  readonly flags: readonly string[];
  readonly rooms: readonly string[];
  readonly flagSet: ReadonlySet<string>;
  readonly roomSet: ReadonlySet<string>;
  /** A record of flags or stages → the record without the later-era facts (states share their records). */
  readonly stripped: WeakMap<Readonly<Record<string, number>>, Record<string, number>>;
}

export interface ForwardCheck {
  /** Explorer hook: state `i` with the moves the explorer computed for it. */
  readonly visit: (i: number, s: AState, ms: readonly Move[]) => void;
  /**
   * States that depend on a later-era fact: how many, and the first in exploration order (-1: none); also how many
   * states were compared with their reset copy and how many of those the ordered comparison decided alone.
   */
  readonly result: () => { readonly count: number; readonly first: number; readonly compared: number; readonly inOrder: number };
}

/** `rec` without the keys in `keys`: `rec` itself if it has none of them; one shared copy per frozen record. */
const without = (rec: Record<string, number>, keys: readonly string[], cache: Later['stripped']): Record<string, number> => {
  if (!keys.some((k) => Object.hasOwn(rec, k))) return rec;
  const known = cache.get(rec);
  if (known) return known;
  const out = { ...rec };
  for (const k of keys) delete out[k];
  Object.freeze(out);
  if (Object.isFrozen(rec)) cache.set(rec, out);
  return out;
};

/** A copy of `s` without the later-era facts (shallow: the interpreter and `keyOf` never write into a state). */
const strip = (s: AState, later: Later): AState => ({ ...s, flags: without(s.flags, later.flags, later.stripped), stages: without(s.stages, later.rooms, later.stripped) });

const holdsLater = (s: AState, later: Later): boolean =>
  later.flags.some((f) => Object.hasOwn(s.flags, f)) || later.rooms.some((r) => Object.hasOwn(s.stages, r));

/** Whether two lists hold the same strings as sets with repeats (what `keyOf` compares after sorting). */
const sameBag = (a: readonly string[], b: readonly string[]): boolean => {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  if (a.every((x, k) => x === b[k])) return true;
  const sa = [...a].sort();
  const sb = [...b].sort();
  return sa.every((x, k) => x === sb[k]);
};

/** Same own entries (`===` values), leaving out the keys in `skip`. */
const sameRecord = <V>(a: Readonly<Record<string, V>>, b: Readonly<Record<string, V>>, skip?: ReadonlySet<string>): boolean => {
  const ka = Object.keys(a).filter((k) => !skip?.has(k));
  const kb = Object.keys(b).filter((k) => !skip?.has(k));
  return ka.length === kb.length && ka.every((k) => Object.hasOwn(b, k) && a[k] === b[k]);
};

/**
 * Sound shortcut for `keyOf(strip(a)) === keyOf(strip(b))`: true only if both keys are equal. (Values are compared
 * with `===`, so a difference `keyOf` would not see — none occurs in states — merely sends the caller to the exact
 * comparison.)
 */
export function sameModuloLater(a: AState, b: AState, later: Pick<Later, 'flagSet' | 'roomSet'> & Partial<Later>): boolean {
  if (a === b) return true;
  if (a.scene !== b.scene || a.chapter !== b.chapter || a.ended !== b.ended) return false;
  if ((a.dialogue === null) !== (b.dialogue === null) || a.dialogue?.id !== b.dialogue?.id || a.dialogue?.node !== b.dialogue?.node) return false;
  // Records that strip to the same shared copy are equal without comparing them.
  const same = (x: Record<string, number>, y: Record<string, number>, keys: readonly string[] | undefined, set: ReadonlySet<string>): boolean =>
    x === y || (later.stripped !== undefined && keys !== undefined && without(x, keys, later.stripped) === without(y, keys, later.stripped)) || sameRecord(x, y, set);
  if (!same(a.flags, b.flags, later.flags, later.flagSet) || !same(a.stages, b.stages, later.rooms, later.roomSet)) return false;
  if (!sameBag(a.items, b.items) || !sameBag(a.used, b.used) || !sameBag(a.clues, b.clues) || !sameBag(a.visited, b.visited) || !sameBag(a.goalsDone, b.goalsDone)) return false;
  const ra = a.room;
  const rb = b.room;
  if (ra === null || rb === null) return ra === rb;
  if (ra.id !== rb.id || ra.busy !== rb.busy || !sameRecord(ra.objects, rb.objects) || !sameRecord(ra.effects, rb.effects)) return false;
  const ha = Object.keys(ra.history);
  return ha.length === Object.keys(rb.history).length && ha.every((k) => {
    const x = ra.history[k] as number[];
    const y = rb.history[k];
    return y !== undefined && x.length === y.length && x.every((v, n) => v === y[n]);
  });
}

export function forwardCheck(c: Compiled): ForwardCheck {
  const eraOf = (scene: string): number => c.sceneEra.get(scene) ?? -1;
  const laters = new Map<number, Later>();
  const laterOf = (era: number): Later => {
    let l = laters.get(era);
    if (!l) {
      const flags = [...c.flagEra].filter(([, e]) => e > era).map(([f]) => f);
      const rooms = [...c.rooms.values()].filter((r) => eraOf(r.def.scene) > era).map((r) => r.def.id);
      l = { flags, rooms, flagSet: new Set(flags), roomSet: new Set(rooms), stripped: new WeakMap() };
      laters.set(era, l);
    }
    return l;
  };
  /** The exact definition: the sorted signatures of the moves. */
  const signature = (ms: readonly Move[], era: number, later: Later): string =>
    JSON.stringify(
      ms.map((m) => JSON.stringify(eraOf(m.next.scene) > era ? [m.action] : [m.action, keyOf(strip(m.next, later)), [...m.fired].sort()])).sort()
    );
  /** Sound shortcut: the same moves in the same order with equal signatures. */
  const sameInOrder = (ms: readonly Move[], mt: readonly Move[], era: number, later: Later): boolean =>
    ms.length === mt.length &&
    ms.every((m, k) => {
      const n = mt[k] as Move;
      const beyond = eraOf(m.next.scene) > era;
      if (beyond !== eraOf(n.next.scene) > era || JSON.stringify(m.action) !== JSON.stringify(n.action)) return false;
      return beyond || (sameBag(m.fired, n.fired) && sameModuloLater(m.next, n.next, later));
    });
  let count = 0;
  let first = -1;
  let compared = 0;
  let inOrder = 0;
  return {
    visit: (i, s, ms) => {
      const era = eraOf(s.scene);
      const later = laterOf(era);
      // The reset copy equals the state itself: nothing to compare.
      if (!holdsLater(s, later)) return;
      const mt = moves(c, strip(s, later));
      compared++;
      if (sameInOrder(ms, mt, era, later)) {
        inOrder++;
        return;
      }
      if (signature(ms, era, later) === signature(mt, era, later)) return;
      count++;
      if (first < 0) first = i;
    },
    result: () => ({ count, first, compared, inOrder })
  };
}
