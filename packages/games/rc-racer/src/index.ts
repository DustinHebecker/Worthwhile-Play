import { defineGame, type SettingSpec } from '@wp/game-core';
import { CAR_IDS } from './cars';
import { metadata } from './metadata';
import { DEFAULT_LAPS, isValidState, LAP_CHOICES, type RaceState } from './rules';
import { createRcRacer } from './view';

export type { RaceState } from './rules';

/** Start-screen settings (ADR 0017): car, laps, auto-throttle. Display options (view, graphics) live in the game. */
export const RC_SETTINGS: readonly SettingSpec[] = [
  { kind: 'choice', id: 'car', labelKey: 'setting.car', hintKey: 'setting.car.hint', valueKey: 'car', values: CAR_IDS, default: CAR_IDS[0] as string, display: 'radio' },
  { kind: 'choice', id: 'laps', labelKey: 'setting.laps', valueKey: 'laps', values: LAP_CHOICES, default: DEFAULT_LAPS },
  { kind: 'toggle', id: 'autoThrottle', labelKey: 'setting.autoThrottle', default: false }
];

export default defineGame<RaceState>({
  metadata,
  settings: RC_SETTINGS,
  settingsOf: (state) => ({ car: state.player.car, laps: state.laps, autoThrottle: state.autoThrottle }),
  create: (context) => createRcRacer(context),
  isValidState
});
