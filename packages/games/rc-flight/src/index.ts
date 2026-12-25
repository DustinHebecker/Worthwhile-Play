import { defineGame } from '@wp/game-core';
import { metadata } from './metadata';
import { isValidState, migrateState, type FlightState } from './rules';
import { createRcFlight } from './view';

export type { FlightState } from './rules';

export default defineGame<FlightState>({
  metadata,
  // ADR 0017 opt-out: place, help and controls are chosen in the game's own menu.
  settings: [],
  settingsOf: (state) => (metadata.difficulties?.includes(state?.skill) ? { difficulty: state.skill } : {}),
  create: (context) => createRcFlight(context),
  isValidState,
  migrateState
});
