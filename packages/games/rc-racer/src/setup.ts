/** What a player has chosen for the next race (pure). Kept on the device; read back as untrusted data. */
import { PICKUP_MODES, type PickupMode } from './boosters';
import { CAR_IDS, type CarId } from './cars';
import { PARTS, type Mods } from './garage';
import { DEFAULT_LAPS, DEFAULT_OPPONENTS, DIFFICULTIES, LAP_CHOICES, MODES, newRace, OPPONENT_CHOICES, playerOf, RACE_TRACK_IDS, type Difficulty, type Mode, type RaceState, type TrackId } from './rules';

export interface Setup extends Mods {
  readonly track: TrackId;
  readonly mode: Mode;
  readonly opponents: number;
  readonly difficulty: Difficulty;
  readonly boosters: PickupMode;
  readonly car: CarId;
  readonly laps: number;
  readonly autoThrottle: boolean;
}

export const DEFAULT_SETUP: Setup = {
  track: RACE_TRACK_IDS[0] as TrackId,
  mode: 'race',
  opponents: DEFAULT_OPPONENTS,
  difficulty: 'medium',
  boosters: 'random',
  car: CAR_IDS[0] as CarId,
  tyres: 'standard',
  gearing: 'standard',
  weight: 'standard',
  laps: DEFAULT_LAPS,
  autoThrottle: false
};

/** The values each choice can have (everything but the switch for the throttle). */
export const CHOICES = {
  track: RACE_TRACK_IDS,
  mode: MODES,
  opponents: OPPONENT_CHOICES,
  difficulty: DIFFICULTIES,
  boosters: PICKUP_MODES,
  car: CAR_IDS,
  ...PARTS,
  laps: LAP_CHOICES
} as const satisfies Readonly<Record<Exclude<keyof Setup, 'autoThrottle'>, readonly (string | number)[]>>;

/** Known values of a stored or passed choice; anything else comes from `base`. */
export function readSetup(value: unknown, base: Setup = DEFAULT_SETUP): Setup {
  if (typeof value !== 'object' || value === null) return base;
  const v = value as Readonly<Record<string, unknown>>;
  const next: Record<string, unknown> = { ...base };
  for (const [key, values] of Object.entries(CHOICES)) if ((values as readonly unknown[]).includes(v[key])) next[key] = v[key];
  if (typeof v.autoThrottle === 'boolean') next.autoThrottle = v.autoThrottle;
  return next as unknown as Setup;
}

const placeOf = (id: TrackId): string => id.replace(/-\d.*$/, '');

/** The choices a race was started with. What a time trial does not have (opponents, boosters) comes from `base`. */
export function setupOf(s: RaceState, base: Setup = DEFAULT_SETUP): Setup {
  return readSetup(
    {
      // A saved race may run on an older layout of the place (`attic-1`): today's layout stands for it.
      track: RACE_TRACK_IDS.find((id) => placeOf(id) === placeOf(s.track)),
      mode: s.mode,
      ...(s.mode === 'race' ? { opponents: s.cars.length - 1, boosters: s.pickups } : {}),
      difficulty: s.difficulty,
      car: playerOf(s).car,
      ...s.mods,
      laps: s.laps,
      autoThrottle: s.autoThrottle
    },
    base
  );
}

export function raceOf(seed: number, { boosters, tyres, gearing, weight, ...rest }: Setup): RaceState {
  return newRace({ seed, ...rest, pickups: boosters, mods: { tyres, gearing, weight } });
}
