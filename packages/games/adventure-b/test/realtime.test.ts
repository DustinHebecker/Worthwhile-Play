import { describe, expect, it } from 'vitest';
import { compile, initialState, step, TICKS, type Action, type AdventureState } from '@wp/adventure-engine';
import { createRng } from '@wp/game-core';
import { ADVENTURE_B } from '../src/structure';
import { WALKTHROUGH } from './walkthrough';

/**
 * Time rooms while time runs (docs/design/adventures.md § 9.3): the golden solution of every room must also work for a
 * player who acts on what they see, and late. The player waits until the room looks as it does in the solution (every
 * thing in its state, however far through it; where a glance at one or two things is enough, only those), then takes up to `late` ticks to act — a tick is 0.4 seconds at the normal
 * tempo. Nobody has to be quick, as time can be paused at any moment; this keeps it from feeling as if they had to.
 */
const c = compile(ADVENTURE_B);
const physical = (a: Action): boolean => a.a === 'use' || a.a === 'take' || a.a === 'useItem';
/** Rooms where the player watches some things only: these, or just the one they act on. */
const WATCHED: Readonly<Record<string, readonly string[] | 'own'>> = {
  duct: 'own',
  shear: ['cell', 'port-ring'],
  'late-wall': 'own',
  'far-heart': 'own',
  'in-step': ['steam-a', 'arm-b'],
  retune: ['dial', 'climb']
};
const look = (s: AdventureState, a: Action): string => {
  const run = s.time?.room;
  const room = run && c.rooms.get(run.id);
  const watched = run ? WATCHED[run.id] : undefined;
  const seen = (id: string): boolean => (watched === undefined ? true : watched === 'own' ? !('obj' in a) || a.obj === id : watched.includes(id));
  return run && room ? room.order.filter((o) => seen(o.def.id)).map((o) => o.def.states[Math.floor((run.objects[o.def.id] ?? 0) / o.every)]).join(' ') : '';
};
const go = (s: AdventureState, a: Action): AdventureState => {
  const r = step(c, s, a);
  if (!r.out.ok) throw new Error(`refused (${r.out.reason}): ${JSON.stringify(a)}`);
  return r.state;
};

interface Solution {
  readonly room: string;
  readonly entry: AdventureState;
  /** Actions with the look of the room they answer to (null: as soon as the hands are free). */
  readonly plan: { readonly action: Action; readonly cue: string | null }[];
}

function solutions(): Solution[] {
  const out: Solution[] = [];
  let s = initialState(c, 7);
  for (const a of WALKTHROUGH) {
    const run = s.time?.room ?? null;
    if (run && out.at(-1)?.room !== run.id) out.push({ room: run.id, entry: s, plan: [] });
    if (run && a.a !== 'wait') out.at(-1)?.plan.push({ action: a, cue: physical(a) && run.busy > 0 ? null : look(s, a) });
    s = go(s, a);
  }
  return out;
}

/** Plays a solution once, each action up to `late` ticks after its cue. */
function play({ room, entry, plan }: Solution, late: () => number): boolean {
  let s = entry;
  const solved = (): boolean => (s.time?.stages[room] ?? 0) > (entry.time?.stages[room] ?? 0);
  const tick = (): void => void (s = go(s, { a: 'tick' }));
  for (const { action, cue } of plan) {
    const ready = (): boolean => !(physical(action) && (s.time?.room?.busy ?? 0) > 0) && (cue === null || look(s, action) === cue);
    for (let n = 0; !solved() && !ready(); n++) {
      if (n > 40 * TICKS) return false;
      tick();
    }
    // A tap while the hands are busy is kept: what comes next follows without delay.
    for (let d = cue === null ? 0 : late(); d > 0 && !solved(); d--) tick();
    if (solved()) return true;
    const r = step(c, s, action);
    if (!r.out.ok) return false;
    s = r.state;
  }
  for (let n = 0; n < 20 * TICKS && !solved(); n++) tick();
  return solved();
}

describe('Adventure B: time rooms forgive a late tap', () => {
  const all = solutions();
  it('has a solution for every time room', () => {
    expect(all.map((x) => x.room)).toEqual(ADVENTURE_B.time?.rooms.map((r) => r.id).sort((a, b) => all.findIndex((x) => x.room === a) - all.findIndex((x) => x.room === b)));
  });
  it.each(all.map((x) => [x.room, x] as const))('%s', (_id, solution) => {
    const rng = createRng(11);
    const rate = (most: number): number => Array.from({ length: 60 }, () => play(solution, () => rng.int(0, most))).filter(Boolean).length / 60;
    const got = [rate(0), rate(1), rate(2)];
    expect(got[0]).toBe(1);
    expect(got[1]).toBeGreaterThanOrEqual(0.95);
    expect(got[2]).toBeGreaterThanOrEqual(0.7);
  });
});
