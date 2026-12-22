import { describe, expect, it } from 'vitest';
import type { Translator } from '@wp/game-core';
import { compile, initialState, step } from '@wp/adventure-engine';
import game from '../src';
import { messages } from '../src/messages';
import { ADVENTURE_A } from '../src/structure';
import { PROLOGUE_WALK, CHAPTER_1_WALK, WALKTHROUGH } from './walkthrough';

const t = ((key: string, params?: Readonly<Record<string, string | number>>) =>
  ((messages.en as Record<string, string>)[key] ?? key).replace(/\{(\w+)\}/g, (_, k: string) => String(params?.[k] ?? ''))) as Translator;

describe('Adventure A: the chooser label', () => {
  const c = compile(ADVENTURE_A);
  const play = (actions: readonly Parameters<typeof step>[2][]) => actions.reduce((s, a) => step(c, s, a).state, initialState(c, 1));
  it('starts with the prologue, then counts chapters after it', () => {
    expect(game.progressLabel?.(initialState(c, 1), t)).toBe('Prologue');
    expect(game.progressLabel?.(play(PROLOGUE_WALK), t)).toBe('Chapter 1');
    expect(game.progressLabel?.(play([...PROLOGUE_WALK, ...CHAPTER_1_WALK]), t)).toBe('Chapter 2');
  });
  it('at the provisional end of the second season so far: the last chapter done, more to come (not "Finished")', () => {
    const end = play(WALKTHROUGH);
    expect(end.ended).not.toBeNull();
    expect(game.progressLabel?.(end, t)).toBe('Chapter 17 ✓ · more to come');
  });
});
