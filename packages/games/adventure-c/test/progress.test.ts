import { describe, expect, it } from 'vitest';
import type { Translator } from '@wp/game-core';
import { compile, initialState, step } from '@wp/adventure-engine';
import game from '../src';
import { messages } from '../src/messages';
import { ADVENTURE_C } from '../src/structure';
import { CHAPTER_1_WALK, CHAPTER_2_WALK, PROLOGUE_WALK, through, WALKTHROUGH } from './walkthrough';

const t = ((key: string, params?: Readonly<Record<string, string | number>>) =>
  ((messages.en as Record<string, string>)[key] ?? key).replace(/\{(\w+)\}/g, (_, k: string) => String(params?.[k] ?? ''))) as Translator;

describe('Adventure C: the chooser label', () => {
  const c = compile(ADVENTURE_C);
  const play = (actions: readonly Parameters<typeof step>[2][]) => actions.reduce((s, a) => step(c, s, a).state, initialState(c, 1));
  it('starts with the prologue, then counts chapters after it; at the provisional end more is to come', () => {
    expect([[], PROLOGUE_WALK, [...PROLOGUE_WALK, ...CHAPTER_1_WALK], [...PROLOGUE_WALK, ...CHAPTER_1_WALK, ...CHAPTER_2_WALK], through(6), WALKTHROUGH].map((w) => game.progressLabel?.(play(w), t))).toEqual(['Prologue', 'Chapter 1', 'Chapter 2', 'Chapter 3', 'Chapter 7', 'Chapter 10 ✓ · more to come']);
  });
});
