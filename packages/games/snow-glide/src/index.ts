import { defineGame } from '@wp/game-core';
import { metadata } from './metadata';
import { isValidState, migrateState, type RunState } from './rules';
import { createSnowGlide } from './view';

export type { RunState } from './rules';

export default defineGame<RunState>({
  metadata,
  // ADR 0017 opt-out: mode, figure and gear are chosen in the game's own menu.
  settings: [],
  create: (context) => createSnowGlide(context),
  isValidState,
  migrateState
});
