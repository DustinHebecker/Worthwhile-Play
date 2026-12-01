import { describe, expect, it } from 'vitest';
import { compile, initialState, isValidAdventureState, migrateAdventureState, step, type AdventureState } from '@wp/adventure-engine';
import { MIGRATIONS } from '../src/migrations';
import { ADVENTURE_A } from '../src/structure';
import { CHAPTER_1_WALK, PROLOGUE_WALK } from './walkthrough';

const c = compile(ADVENTURE_A);
const play = (s: AdventureState, actions: typeof PROLOGUE_WALK): AdventureState =>
  actions.reduce((x, a) => {
    const r = step(c, x, a);
    expect(r.out.ok, JSON.stringify(a)).toBe(true);
    return r.state;
  }, s);

/**
 * A real version-1 save at the end of the prologue: the version-2 prologue played through, then turned back
 * into what version 1 stored (the game ended at the jetty; the far shore did not exist).
 */
function v1EndedSave(): AdventureState {
  const v2 = play(initialState(c, 3), PROLOGUE_WALK);
  return { ...v2, content: 1, scene: 'jetty', visited: v2.visited.filter((v) => v !== 'landing'), ended: 'prologue-end', chapter: 1 };
}

describe('Adventure A content migrations', () => {
  it('1 → 2: a save that ended with the prologue continues on the far shore and can finish chapter 1', () => {
    const old = v1EndedSave();
    expect(isValidAdventureState(c, old)).toBe(false);
    const m = migrateAdventureState(c, MIGRATIONS, structuredClone(old), 1);
    expect(m).toBeDefined();
    expect(m).toMatchObject({ content: 2, ended: null, dialogue: null, scene: 'landing', chapter: 1 });
    expect(m?.visited).toContain('landing');
    expect(play(m as AdventureState, CHAPTER_1_WALK).ended).toBe('shore-end');
  });

  it('1 → 2: a save in the middle of the prologue is kept as it is', () => {
    const mid = { ...play(initialState(c, 5), PROLOGUE_WALK.slice(0, 6)), content: 1 };
    expect(migrateAdventureState(c, MIGRATIONS, structuredClone(mid), 1)).toEqual({ ...mid, content: 2 });
  });

  it('1 → 2: does not add the landing twice', () => {
    const old = { ...v1EndedSave(), visited: [...v1EndedSave().visited, 'landing'] };
    expect(migrateAdventureState(c, MIGRATIONS, old, 1)?.visited.filter((v) => v === 'landing')).toHaveLength(1);
  });
});
