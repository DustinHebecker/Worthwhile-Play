import { defineGame } from '@wp/game-core';
import { preloadContent } from './content';
import { metadata } from './metadata';
import { isValidState, type WhoState } from './rules';
import { createWhoAmI } from './view';

export type { WhoState } from './rules';

export default defineGame<WhoState>({
  metadata,
  // Names, way and kinds are chosen in the game's own setup (ADR 0015, 0025).
  settings: [],
  preload: preloadContent,
  create: createWhoAmI,
  isValidState
});
