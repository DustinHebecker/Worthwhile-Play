/** What a player has chosen for the next flight, and own best times (pure). Kept on the device, read back as untrusted data. */
import { isInt, isOneOf, isRecord } from '@wp/game-core';
import { ASSISTS, type Assist } from './physics';
import { total } from './figures';
import { SKILLS, type Skill } from './pilot';
import { PLANE_IDS, type PlaneId } from './planes';
import { hasFinished, MODES, PLACE_IDS, placeOf, RIVAL_COUNTS, timeOf, type FlightState, type Mode, type PlaceId } from './rules';

export interface Setup {
  readonly place: PlaceId;
  readonly mode: Mode;
  readonly plane: PlaneId;
  readonly assist: Assist;
  readonly skill: Skill;
  readonly rivals: number;
}
export const DEFAULT_SETUP: Setup = { place: PLACE_IDS[0]!, mode: 'free', plane: 'trainer', assist: 'steady', skill: 'medium', rivals: 3 };

export function readSetup(value: unknown, base: Setup = DEFAULT_SETUP): Setup {
  if (!isRecord(value)) return base;
  const pick = <T extends string | number>(v: unknown, all: readonly T[], other: T): T => (isOneOf(v, all) ? v : other);
  return { place: pick(value.place, PLACE_IDS, base.place), mode: pick(value.mode, MODES, base.mode), plane: pick(value.plane, PLANE_IDS, base.plane), assist: pick(value.assist, ASSISTS, base.assist), skill: pick(value.skill, SKILLS, base.skill), rivals: pick<number>(value.rivals, RIVAL_COUNTS, base.rivals) };
}
/** The choices a flight was started with; how many pilots race is known only from a race. */
export const setupOf = ({ place, mode, plane, assist, skill, rivals }: FlightState, base: Setup = DEFAULT_SETUP): Setup => ({ place, mode, plane, assist, skill, rivals: rivals.length || base.rivals });

/** Best time in ticks by place and aircraft (timed flights and races alike: same gates); best stunt points by place. */
export type Best = Readonly<Record<string, number>>;
const keyOf = (s: Pick<Setup, 'place' | 'plane'>): string => `${s.place}@${placeOf(s.place).edition}/${s.plane}`;
export const bestOf = (best: Best, s: Pick<Setup, 'place' | 'plane'>): number | null => best[keyOf(s)] ?? null;
export function readBest(value: unknown): Best {
  if (!isRecord(value)) return {};
  const out: Record<string, number> = {};
  for (const place of PLACE_IDS)
    for (const plane of PLANE_IDS) {
      const t = value[keyOf({ place, plane })];
      if (isInt(t, 1, 1e9)) out[keyOf({ place, plane })] = t;
    }
  for (const place of PLACE_IDS) if (isInt(value[showOf(place)], 1, 1e6)) out[showOf(place)] = value[showOf(place)] as number;
  return out;
}
const showOf = (place: PlaceId): string => `${place}/stunt`;
export const bestShow = (best: Best, place: PlaceId): number | null => best[showOf(place)] ?? null;
export function withShow(best: Best, s: FlightState): Best {
  const points = total(s.figures);
  return s.mode !== 'stunt' || points <= (bestShow(best, s.place) ?? 0) ? best : { ...best, [showOf(s.place)]: points };
}
/** Only flights through every gate count. */
export function withTime(best: Best, s: FlightState): Best {
  if (!hasFinished(s)) return best;
  const before = bestOf(best, s);
  return before !== null && before <= timeOf(s) ? best : { ...best, [keyOf(s)]: timeOf(s) };
}
