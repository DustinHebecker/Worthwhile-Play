import { describe, expect, it } from 'vitest';
import type { Translator } from '@wp/game-core';
import { compile, initialState, step } from '@wp/adventure-engine';
import game from '../src';
import { messages } from '../src/messages';
import { ADVENTURE_B } from '../src/structure';
import { CHAPTER_1_WALK, WALKTHROUGH } from './walkthrough';

const t = ((key: string, params?: Readonly<Record<string, string | number>>) =>
  ((messages.en as Record<string, string>)[key] ?? key).replace(/\{(\w+)\}/g, (_, k: string) => String(params?.[k] ?? ''))) as Translator;

describe('Adventure B: the chooser label', () => {
  const c = compile(ADVENTURE_B);
  const play = (actions: readonly Parameters<typeof step>[2][]) => actions.reduce((s, a) => step(c, s, a).state, initialState(c, 1));
  it('counts chapters from 1 (no prologue)', () => {
    expect(game.progressLabel?.(initialState(c, 1), t)).toBe('Chapter 1');
    expect(game.progressLabel?.(play(CHAPTER_1_WALK), t)).toBe('Chapter 2');
  });
  it('the whole story is told: either ending reads "Finished"', () => {
    const end = play(WALKTHROUGH);
    const other = play([...WALKTHROUGH.slice(0, -1), { a: 'use', hs: 'last-fold' }]);
    expect([end.ended, other.ended]).toEqual(['steady-end', 'keeper-end']);
    for (const s of [end, other]) expect(game.progressLabel?.(s, t)).toBe('Finished');
    // Before the choice it is still the last chapter.
    expect(game.progressLabel?.(play(WALKTHROUGH.slice(0, -1)), t)).not.toBe('Finished');
  });
});
