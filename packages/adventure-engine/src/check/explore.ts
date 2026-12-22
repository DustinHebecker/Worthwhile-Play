import type { Compiled } from '../compile';
import type { Action } from '../types';
import { identities, moves, openGoals, readClues, startState, type AState, type Move } from './interpret';

export interface Exploration {
  /** Reachable abstract states in breadth-first order (index 0 = start). */
  readonly states: readonly AState[];
  /** Outgoing edges per state: [action, target index, beats that passed in a time room]. */
  readonly edges: readonly (readonly (readonly [Action, number, number])[])[];
  /** Breadth-first parent of each state (start: -1), for shortest paths. */
  readonly parent: readonly (readonly [number, Action] | null)[];
  /** Every text key a rule produced somewhere. */
  readonly fired: ReadonlySet<string>;
  /** Every clue known in some reached state (unread clues are not part of a state's identity, so a state alone may not show them). */
  readonly learned: ReadonlySet<string>;
  /** True if the state budget stopped the search (all other results are then incomplete). */
  readonly truncated: boolean;
  /** First move that hit the scene-change limit: [from state, action]; [-1, null] for the start itself; or null. */
  readonly overflow: readonly [number, Action | null] | null;
  /** First move after which a time room's rules did not settle: [from state, action]; [-1, null] for the start; or null. */
  readonly unsettled: readonly [number, Action | null] | null;
}

/**
 * Breadth-first search over all abstract states reachable from the start, up to `budget` states. `visit` sees every
 * state once, in index order, with the moves just computed for it (per-state checks reuse them instead of
 * interpreting the state again).
 */
export function explore(c: Compiled, budget: number, visit?: (i: number, s: AState, ms: readonly Move[]) => void): Exploration {
  const start = startState(c);
  // Clues no rule reads are left out of the identity: such states behave alike (see `readClues`).
  const idOf = identities(c, readClues(c));
  const states: AState[] = [start.state];
  const index = new Map<string, number>([[idOf(start.state), 0]]);
  const edges: [Action, number, number][][] = [];
  const parent: ([number, Action] | null)[] = [null];
  const fired = new Set(start.fired);
  const learned = new Set(start.state.clues);
  let truncated = false;
  let overflow: [number, Action | null] | null = start.overflow ? [-1, null] : null;
  let unsettled: [number, Action | null] | null = start.unsettled ? [-1, null] : null;
  for (let i = 0; i < states.length; i++) {
    const out: [Action, number, number][] = [];
    const ms = moves(c, states[i] as AState);
    visit?.(i, states[i] as AState, ms);
    let known = states[i]?.clues;
    for (const m of ms) {
      for (const k of m.fired) fired.add(k);
      // Most moves share the clues of the state they start in (its own were noted when it was reached).
      if (m.next.clues !== known) {
        known = m.next.clues;
        for (const k of known) learned.add(k);
      }
      if (m.overflow && !overflow) overflow = [i, m.action];
      if (m.unsettled && !unsettled) unsettled = [i, m.action];
      const key = idOf(m.next);
      let j = index.get(key);
      if (j === undefined) {
        if (states.length >= budget) {
          truncated = true;
          continue;
        }
        j = states.length;
        index.set(key, j);
        states.push(m.next);
        parent.push([i, m.action]);
      }
      out.push([m.action, j, m.beats]);
    }
    edges.push(out);
  }
  return { states, edges, parent, fired, learned, truncated, overflow, unsettled };
}

/** The actions leading from the start to state `i` (a shortest path). */
export function pathTo(x: Exploration, i: number): Action[] {
  const path: Action[] = [];
  for (let p = x.parent[i]; p; p = x.parent[p[0]]) path.unshift(p[1]);
  return path;
}

/** States from which some ending is reachable (reverse reachability from the ended states). */
export function canFinish(x: Exploration): boolean[] {
  const ok = x.states.map((s) => s.ended !== null);
  const into: number[][] = x.states.map(() => []);
  x.edges.forEach((out, i) => out.forEach(([, j]) => into[j]?.push(i)));
  const queue = ok.flatMap((v, i) => (v ? [i] : []));
  while (queue.length > 0) {
    const j = queue.pop() as number;
    for (const i of into[j] ?? []) {
      if (!ok[i]) {
        ok[i] = true;
        queue.push(i);
      }
    }
  }
  return ok;
}

export { openGoals };
