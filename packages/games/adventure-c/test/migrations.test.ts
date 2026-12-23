import { describe, expect, it } from 'vitest';
import { compile, isValidAdventureState, migrateAdventureState, step, type Action, type AdventureState } from '@wp/adventure-engine';
import { MIGRATIONS } from '../src/migrations';
import { ADVENTURE_C } from '../src/structure';
import V1_MID from './fixtures/v1-mid-porter.json';
import V1_ENDED from './fixtures/v1-ticket-ended.json';
import { CHAPTER_2_WALK, CHAPTER_3_WALK, CHAPTER_4_WALK, CHAPTER_5_WALK, CHAPTER_6_WALK } from './walkthrough';

/** Fixtures were written by the released version 1 (golden walkthrough, up to the porter's first question and to the end). */
describe('Adventure C: saves of version 1', () => {
  const c = compile(ADVENTURE_C);
  const migrate = (s: unknown): AdventureState => {
    const m = migrateAdventureState(c, MIGRATIONS, structuredClone(s), 1);
    expect(m).toBeDefined();
    expect(isValidAdventureState(c, m)).toBe(true);
    return m as AdventureState;
  };
  const play = (actions: readonly Action[], from: AdventureState): AdventureState =>
    actions.reduce((s, a) => {
      const r = step(c, s, a);
      expect(r.out.ok, JSON.stringify(a)).toBe(true);
      return r.state;
    }, from);
  const LATER = [...CHAPTER_3_WALK, ...CHAPTER_4_WALK, ...CHAPTER_5_WALK, ...CHAPTER_6_WALK];

  it('the provisional end with the ticket in hand becomes the platform; the story goes on from there to the new end', () => {
    expect(V1_ENDED.ended).toBe('ticket-end');
    const m = migrate(V1_ENDED);
    expect(m).toMatchObject({ content: 2, ended: null, scene: 'platform', chapter: 3 });
    expect(m.items).toEqual(V1_ENDED.items);
    expect(m.visited.filter((x) => x === 'platform')).toHaveLength(1);
    expect(play(LATER, m).ended).toBe('marked-end');
  });

  it('a save in the middle of the porter’s questions goes on with the next one', () => {
    const m = migrate(V1_MID);
    expect(m).toMatchObject({ scene: 'hotel-hall', ended: null });
    expect(play([...CHAPTER_2_WALK.slice(CHAPTER_2_WALK.findIndex((a) => a.a === 'fight' && a.move === 'lift-foot')), ...LATER], m).ended).toBe('marked-end');
  });

  it('damaged saves are refused, never thrown at the player', () => {
    for (const bad of [null, 7, {}, { ...V1_ENDED, visited: 'x' }, { ...V1_ENDED, items: ['no-such-thing'] }]) expect(() => migrateAdventureState(c, MIGRATIONS, bad, 1)).not.toThrow();
    expect(migrateAdventureState(c, MIGRATIONS, { ...V1_ENDED, items: ['no-such-thing'] }, 1)).toBeUndefined();
  });
});
