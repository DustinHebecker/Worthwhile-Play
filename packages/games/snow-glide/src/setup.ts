/** What a player has chosen for the next run, and own best times (pure). Kept on the device, read back as untrusted data. */
import { isInt, isOneOf, isRecord } from '@wp/game-core';
import { FIGURE_IDS, type FigureId } from './figures';
import { GEAR_IDS, type GearId } from './gear';
import { LEVELS, type Level } from './race';
import { MOUNTAIN_IDS, mountainOf, type MountainId } from './mountains';
import { HELPS, isDown, MODES, type Help, type Mode, type RunState } from './rules';

export interface Setup {
  readonly mountain: MountainId;
  readonly mode: Mode;
  readonly gear: GearId;
  readonly figure: FigureId;
  readonly help: Help;
  readonly level: Level;
}
export const DEFAULT_SETUP: Setup = { mountain: 'lights', mode: 'timed', gear: 'ski', figure: 'mika', help: 'guided', level: 'even' };
export function readSetup(value: unknown, base: Setup = DEFAULT_SETUP): Setup {
  if (!isRecord(value)) return base;
  const pick = <T extends string>(v: unknown, all: readonly T[], other: T): T => (isOneOf(v, all) ? v : other);
  return { mountain: pick(value.mountain, MOUNTAIN_IDS, base.mountain), mode: pick(value.mode, MODES, base.mode), gear: pick(value.gear, GEAR_IDS, base.gear), figure: pick(value.figure, FIGURE_IDS, base.figure), help: pick(value.help, HELPS, base.help), level: pick(value.level, LEVELS, base.level) };
}
export const setupOf = ({ mountain, mode, gear, figure, help, level }: Setup): Setup => ({ mountain, mode, gear, figure, help, level });

/** Best time in ticks by mountain, its edition and gear. */
export type Best = Readonly<Record<string, number>>;
const keyOf = (s: Pick<Setup, 'mountain' | 'gear'>): string => `${s.mountain}@${mountainOf(s.mountain).def.edition}/${s.gear}`;
export const bestOf = (best: Best, s: Pick<Setup, 'mountain' | 'gear'>): number | null => best[keyOf(s)] ?? null;
export function readBest(value: unknown): Best {
  if (!isRecord(value)) return {};
  const out: Record<string, number> = {};
  for (const mountain of MOUNTAIN_IDS)
    for (const gear of GEAR_IDS) {
      const t = value[keyOf({ mountain, gear })];
      if (isInt(t, 1, 1e9)) out[keyOf({ mountain, gear })] = t;
    }
  return out;
}
/** Only whole runs against the clock count. */
export function withTime(best: Best, s: RunState): Best {
  if (s.mode !== 'timed' || !isDown(s)) return best;
  const before = bestOf(best, s);
  return before !== null && before <= s.clock ? best : { ...best, [keyOf(s)]: s.clock };
}
