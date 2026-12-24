/** What a player has chosen for the next flight, and own best times (pure). Kept on the device, read back as untrusted data. */
import { isInt, isOneOf, isRecord } from '@wp/game-core';
import { ASSISTS, type Assist } from './physics';
import { PLANE_IDS, type PlaneId } from './planes';
import { hasFinished, MODES, PLACE_IDS, timeOf, type FlightState, type Mode, type PlaceId } from './rules';

export interface Setup {
  readonly place: PlaceId;
  readonly mode: Mode;
  readonly plane: PlaneId;
  readonly assist: Assist;
}
export const DEFAULT_SETUP: Setup = { place: PLACE_IDS[0]!, mode: 'free', plane: 'trainer', assist: 'steady' };

export function readSetup(value: unknown, base: Setup = DEFAULT_SETUP): Setup {
  if (!isRecord(value)) return base;
  const pick = <T extends string>(v: unknown, all: readonly T[], other: T): T => (isOneOf(v, all) ? v : other);
  return { place: pick(value.place, PLACE_IDS, base.place), mode: pick(value.mode, MODES, base.mode), plane: pick(value.plane, PLANE_IDS, base.plane), assist: pick(value.assist, ASSISTS, base.assist) };
}
export const setupOf = ({ place, mode, plane, assist }: FlightState): Setup => ({ place, mode, plane, assist });

/** Best time in ticks by place and aircraft. */
export type Best = Readonly<Record<string, number>>;
const keyOf = (s: Pick<Setup, 'place' | 'plane'>): string => `${s.place}/${s.plane}`;
export const bestOf = (best: Best, s: Pick<Setup, 'place' | 'plane'>): number | null => best[keyOf(s)] ?? null;
export function readBest(value: unknown): Best {
  if (!isRecord(value)) return {};
  const out: Record<string, number> = {};
  for (const place of PLACE_IDS)
    for (const plane of PLANE_IDS) {
      const t = value[keyOf({ place, plane })];
      if (isInt(t, 1, 1e9)) out[keyOf({ place, plane })] = t;
    }
  return out;
}
/** Only flights through every gate count. */
export function withTime(best: Best, s: FlightState): Best {
  if (!hasFinished(s)) return best;
  const before = bestOf(best, s);
  return before !== null && before <= timeOf(s) ? best : { ...best, [keyOf(s)]: timeOf(s) };
}
