import { defineGame } from '@wp/game-core';
import { preloadContent } from './content';
import { metadata } from './metadata';
import { isValidState, type SameWaveState } from './rules';
import { createSameWave } from './view';

export type { SameWaveState } from './rules';

export default defineGame<SameWaveState>({
  metadata,
  settings: [],
  create: createSameWave,
  isValidState,
  preload: preloadContent
});
