import { defineGame } from '@wp/game-core';
import { preloadContent } from './content';
import { metadata } from './metadata';
import { isValidState, type BetweenState } from './rules';
import { createBetween } from './view';

export type { BetweenState } from './rules';

export default defineGame<BetweenState>({
  metadata,
  // Names and choices are made in the game's own setup (ADR 0015, 0025).
  settings: [],
  preload: preloadContent,
  create: createBetween,
  isValidState
});
