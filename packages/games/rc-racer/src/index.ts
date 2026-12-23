import { defineGame, type SettingSpec } from '@wp/game-core';
import { CAR_IDS } from './cars';
import { PARTS, SLOTS } from './garage';
import { metadata } from './metadata';
import { PICKUP_MODES } from './boosters';
import { DEFAULT_LAPS, DEFAULT_OPPONENTS, RACE_TRACK_IDS, isValidState, LAP_CHOICES, migrateState, MODES, OPPONENT_CHOICES, playerOf, type RaceState } from './rules';
import { createRcRacer } from './view';

export type { RaceState } from './rules';

/**
 * Start-screen settings (ADR 0017): track, mode, opponents, their skill and boosters (race only), car and its parts, laps, auto-throttle. Display options
 * (view, graphics) live in the game.
 */
export const RC_SETTINGS: readonly SettingSpec[] = [
  { kind: 'choice', id: 'track', labelKey: 'setting.track', valueKey: 'track', values: RACE_TRACK_IDS, default: RACE_TRACK_IDS[0] as string, display: 'radio' },
  { kind: 'choice', id: 'mode', labelKey: 'setting.mode', valueKey: 'mode', values: MODES, default: 'race', display: 'radio' },
  { kind: 'choice', id: 'opponents', labelKey: 'setting.opponents', valueKey: 'opponents', values: OPPONENT_CHOICES, default: DEFAULT_OPPONENTS, when: { mode: ['race'] } },
  { kind: 'difficulty', labelKey: 'setting.difficulty', hintKey: 'setting.difficulty.hint', default: 'medium', when: { mode: ['race'] } },
  { kind: 'choice', id: 'boosters', labelKey: 'setting.boosters', hintKey: 'setting.boosters.hint', valueKey: 'boosters', values: PICKUP_MODES, default: 'fixed', display: 'radio', when: { mode: ['race'] } },
  { kind: 'choice', id: 'car', labelKey: 'setting.car', hintKey: 'setting.car.hint', valueKey: 'car', values: CAR_IDS, default: CAR_IDS[0] as string, display: 'radio' },
  // Garage: every part is there from the start; each hint names what an option gives and what it costs.
  ...SLOTS.map((id): SettingSpec => ({ kind: 'choice', id, labelKey: `setting.${id}`, hintKey: `setting.${id}.hint`, valueKey: id, values: PARTS[id], default: 'standard', display: 'select' })),
  { kind: 'choice', id: 'laps', labelKey: 'setting.laps', valueKey: 'laps', values: LAP_CHOICES, default: DEFAULT_LAPS },
  { kind: 'toggle', id: 'autoThrottle', labelKey: 'setting.autoThrottle', hintKey: 'setting.autoThrottle.hint', default: false }
];

export default defineGame<RaceState>({
  metadata,
  settings: RC_SETTINGS,
  settingsOf: (state) => ({
    // A save on a legacy layout (R1) names no selectable track.
    ...(RACE_TRACK_IDS.includes(state.track) ? { track: state.track } : {}),
    mode: state.mode,
    ...(state.mode === 'race' ? { opponents: state.cars.length - 1, difficulty: state.difficulty, boosters: state.pickups } : {}),
    car: playerOf(state).car,
    ...state.mods,
    laps: state.laps,
    autoThrottle: state.autoThrottle
  }),
  create: (context) => createRcRacer(context),
  isValidState,
  migrateState
});
