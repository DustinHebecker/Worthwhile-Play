import { describe, expect, it } from 'vitest';
import { compile, isValidAdventureState, migrateAdventureState, step, type Action, type AdventureState } from '@wp/adventure-engine';
import { MIGRATIONS } from '../src/migrations';
import { ADVENTURE_C } from '../src/structure';
import { HE_STARTS, PLACES } from '../src/town';
import V1_MID from './fixtures/v1-mid-porter.json';
import V1_ENDED from './fixtures/v1-ticket-ended.json';
import V2_MID from './fixtures/v2-mid-trays.json';
import V2_ENDED from './fixtures/v2-marked-ended.json';
import V3_MID from './fixtures/v3-mid-dark.json';
import V3_ENDED from './fixtures/v3-ball-ended.json';
import { CHAPTER_10_WALK, CHAPTER_2_WALK, CHAPTER_6_WALK, through } from './walkthrough';

/** Fixtures were written by the released versions: golden walkthrough, once in the middle of something and once to the end. */
describe('Adventure C: saves of released versions', () => {
  const c = compile(ADVENTURE_C);
  const migrate = (s: unknown, from = 1): AdventureState => {
    const m = migrateAdventureState(c, MIGRATIONS, structuredClone(s), from);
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
  const LATER = through(13).slice(through(2).length);

  it('the provisional end with the ticket in hand becomes the platform; the story goes on from there to the new end', () => {
    expect(V1_ENDED.ended).toBe('ticket-end');
    const m = migrate(V1_ENDED);
    expect(m).toMatchObject({ content: 4, ended: null, scene: 'platform', chapter: 3 });
    expect(m.items).toEqual(V1_ENDED.items);
    expect(m.visited.filter((x) => x === 'platform')).toHaveLength(1);
    expect(play(LATER, m).ended).toBe('nobody-retires');
  });

  it('version 2: the provisional end after chapter 6 becomes the old town, with the follower across the canal', () => {
    expect(V2_ENDED.ended).toBe('marked-end');
    const m = migrate(V2_ENDED, 2);
    expect(m).toMatchObject({ content: 4, ended: null, scene: 'old-town', chapter: 7 });
    expect(PLACES[m.flags['walk-foe'] ?? 0]).toBe(HE_STARTS);
    expect(PLACES[m.flags['walk-self'] ?? 0]).toBe('post');
    expect(play(through(13).slice(through(6).length), m).ended).toBe('nobody-retires');
  });

  it('version 2: a save with the slips in the trays goes on in the tea kitchen', () => {
    const m = migrate(V2_MID, 2);
    expect(m.scene).toBe('long-corridor');
    expect(play([...CHAPTER_6_WALK.slice(-6), ...through(13).slice(through(6).length)], m).ended).toBe('nobody-retires');
  });

  it('version 3: the hand on your sleeve after the ball leads to the harbour police; the story goes on to its end', () => {
    expect(V3_ENDED.ended).toBe('ball-end');
    const m = migrate(V3_ENDED, 3);
    expect(m).toMatchObject({ content: 4, ended: null, scene: 'watch-bench', chapter: 11 });
    expect(m.items).toEqual(V3_ENDED.items);
    expect(play(through(13).slice(through(10).length), m).ended).toBe('nobody-retires');
  });

  it('version 3: a save in the dark house goes on in the dark house', () => {
    const m = migrate(V3_MID, 3);
    expect(m).toMatchObject({ scene: 'gallery', ended: null, flags: V3_MID.flags });
    const cut = CHAPTER_10_WALK.findIndex((a) => 'hs' in a && a.hs === 'switchboard') + 1;
    expect(play([...CHAPTER_10_WALK.slice(cut), ...through(13).slice(through(10).length)], m).ended).toBe('nobody-retires');
  });

  it('a save in the middle of the porter’s questions goes on with the next one', () => {
    const m = migrate(V1_MID);
    expect(m).toMatchObject({ scene: 'hotel-hall', ended: null });
    expect(play([...CHAPTER_2_WALK.slice(CHAPTER_2_WALK.findIndex((a) => a.a === 'fight' && a.move === 'lift-foot')), ...LATER], m).ended).toBe('nobody-retires');
  });

  it('damaged saves are refused, never thrown at the player', () => {
    for (const bad of [null, 7, {}, { ...V1_ENDED, visited: 'x' }, { ...V1_ENDED, items: ['no-such-thing'] }]) expect(() => migrateAdventureState(c, MIGRATIONS, bad, 1)).not.toThrow();
    expect(migrateAdventureState(c, MIGRATIONS, { ...V1_ENDED, items: ['no-such-thing'] }, 1)).toBeUndefined();
  });
});
