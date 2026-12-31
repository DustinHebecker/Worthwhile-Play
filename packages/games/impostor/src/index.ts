import { defineGame } from '@wp/game-core';
import { preloadContent } from './content';
import { metadata } from './metadata';
import { isValidState, type PretendState } from './rules';
import { createPretend } from './view';

export type { PretendState } from './rules';

export default defineGame<PretendState>({
  metadata,
  // Names and way are chosen in the game's own setup (ADR 0015, 0025).
  settings: [],
  preload: preloadContent,
  create: createPretend,
  isValidState
});
