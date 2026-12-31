import { defineGame } from '@wp/game-core';
import { metadata } from './metadata';
import { isValidState, type TrailState } from './rules';
import { createTrailDuel } from './view';

export type { TrailState } from './rules';

export default defineGame<TrailState>({
  metadata,
  // ADR 0017 opt-out: who plays, computers, pace and steering are chosen at the table, in the game's own menu.
  settings: [],
  create: (context) => createTrailDuel(context),
  isValidState
});
