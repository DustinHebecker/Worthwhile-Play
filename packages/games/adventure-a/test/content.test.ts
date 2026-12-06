import { beforeAll, describe, expect, it } from 'vitest';
import { compile, initialState, step, stateHash, type Catalogue } from '@wp/adventure-engine';
import { checkAdventure } from '@wp/adventure-engine/check';
import { SUPPORTED_LOCALES } from '@wp/localization';
import { CONTENT_LOADERS } from '../src/content';
import { ADVENTURE_A } from '../src/structure';
import { WALKTHROUGH } from './walkthrough';

const texts: Record<string, Catalogue> = {};
beforeAll(async () => {
  for (const l of SUPPORTED_LOCALES) texts[l] = await CONTENT_LOADERS[l]();
});

const PINNED_END_HASH = 4281959424;

describe('Adventure A (prologue, chapters 1–3): content', () => {
  it('passes the content checker in all 16 locales: completable, no dead ends, full coverage, complete texts', () => {
    const r = checkAdventure(ADVENTURE_A, { texts });
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
    // The golden walkthrough reads the keepers' plan in chapter 2 (one action the shortest solution skips).
    expect(r.metrics.shortestSolution).toBe(WALKTHROUGH.length - 1);
  });

  it('the golden walkthrough reaches the ending (end state pinned)', () => {
    const c = compile(ADVENTURE_A);
    const end = WALKTHROUGH.reduce((s, a) => {
      const r = step(c, s, a);
      expect(r.out.ok, JSON.stringify(a)).toBe(true);
      return r.state;
    }, initialState(c, 1));
    expect(end.ended).toBe('archive-end');
    expect(end.chapter).toBe(4);
    expect([...end.goalsDone].sort()).toEqual(['ask-keeper', 'ask-warden', 'cross', 'descend', 'drain-room', 'enter-stacks', 'enter-works', 'find-key', 'find-ledger', 'find-warden', 'fix-wheels', 'go-down', 'light-lamp', 'open-gate', 'open-lock', 'open-tower', 'read-cards', 'read-ledger', 'read-plan', 'win-warden']);
    // Pinned: a change of this number means the content or the engine changed the walkthrough's outcome.
    expect(stateHash(end)).toBe(PINNED_END_HASH);
  });

  it('stays within the text budget (design § 4.2: hard cap 14 k English words for the whole adventure)', () => {
    const words = Object.values(texts.en ?? {}).reduce((n, t) => n + t.split(/\s+/).length, 0);
    expect(words).toBeLessThan(8000);
  });

  it('has no text that names a direction a mirrored layout would contradict', () => {
    for (const t of Object.values(texts.en ?? {})) expect(t).not.toMatch(/\b(left|right)\b/i);
  });
});
