import { beforeAll, describe, expect, it } from 'vitest';
import { compile, initialState, step, stateHash, type Action, type Catalogue } from '@wp/adventure-engine';
import { checkAdventure } from '@wp/adventure-engine/check';
import { SUPPORTED_LOCALES } from '@wp/localization';
import { CONTENT_LOADERS } from '../src/content';
import { ADVENTURE_A } from '../src/structure';
import { WALKTHROUGH } from './walkthrough';

const texts: Record<string, Catalogue> = {};
beforeAll(async () => {
  for (const l of SUPPORTED_LOCALES) texts[l] = await CONTENT_LOADERS[l]();
});

const PINNED_END_HASH = 2763429294;

describe('Adventure A (prologue, chapters 1–13): content', () => {
  it('passes the content checker in all 16 locales: completable, no dead ends, full coverage, complete texts', () => {
    const r = checkAdventure(ADVENTURE_A, { texts });
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
    // The golden walkthrough reads the keepers' plan in chapter 2 (one action the shortest solution skips).
    expect(r.metrics.shortestSolution).toBe(WALKTHROUGH.length - 1);
    // Its own budget: a whole-adventure checker run is several times slower on a loaded CI runner than locally.
  }, 120_000);

  it('the golden walkthrough reaches the ending (end state pinned)', () => {
    const c = compile(ADVENTURE_A);
    const end = WALKTHROUGH.reduce((s, a) => {
      const r = step(c, s, a);
      expect(r.out.ok, JSON.stringify(a)).toBe(true);
      return r.state;
    }, initialState(c, 1));
    expect(end.ended).toBe('restored-end');
    expect(end.chapter).toBe(14);
    // Every goal of the adventure so far is done by the golden walkthrough.
    expect([...end.goalsDone].sort()).toEqual(ADVENTURE_A.goals.map((g) => g.id).sort());
    // Pinned: a change of this number means the content or the engine changed the walkthrough's outcome.
    expect(stateHash(end)).toBe(PINNED_END_HASH);
    // Design § 5.1: a save of Adventure A stays within 12 kB, even at the very end.
    expect(JSON.stringify(end).length).toBeLessThan(12_000);
  });

  it('the hound cannot be beaten by trading blows: striking every turn wears the player out', () => {
    const c = compile(ADVENTURE_A);
    const run = (s: ReturnType<typeof initialState>, actions: readonly Action[]) => actions.reduce((x, a) => step(c, x, a).state, s);
    const pit = run(initialState(c, 1), WALKTHROUGH.slice(0, WALKTHROUGH.findIndex((a) => a.a === 'fight')));
    const after = run(pit, Array.from({ length: 6 }, () => ({ a: 'fight', move: 'strike' }) as const));
    expect(after.flags['hound-gone'] ?? 0).toBe(0);
    expect(after.flags['hound-wounds'] ?? 0).toBe(0);
    expect(after.log).toContain('duel.hound.lost');
  });

  it('stays within the text budget (design § 4.2: hard cap 18 k English words for the 13-chapter adventure)', () => {
    const words = Object.values(texts.en ?? {}).reduce((n, t) => n + t.split(/\s+/).length, 0);
    expect(words).toBeLessThan(18000);
  });

  it('has no text that names a direction a mirrored layout would contradict', () => {
    for (const t of Object.values(texts.en ?? {})) expect(t).not.toMatch(/\b(left|right)\b/i);
  });
});
