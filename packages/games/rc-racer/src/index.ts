import { defineGame } from '@wp/game-core';
import { metadata } from './metadata';
import { isValidState, migrateState, type RaceState } from './rules';
import { createRcRacer } from './view';

export type { RaceState } from './rules';

export default defineGame<RaceState>({
  metadata,
  // ADR 0017 opt-out: track, mode, car and settings are chosen in the game's own menu (`menu.ts`), with pictures and subpages.
  // The computer drivers' skill goes to the host with `setDifficulty` and is read back from a save here.
  settings: [],
  settingsOf: (state) => (metadata.difficulties?.includes(state?.difficulty) ? { difficulty: state.difficulty } : {}),
  create: (context) => createRcRacer(context),
  isValidState,
  migrateState
});
