/** What a player has chosen for the next flight, and own best times (pure). Kept on the device, read back as untrusted data. */
import { isInt, isOneOf, isRecord } from '@wp/game-core';
import { ASSISTS, type Assist } from './physics';
import { total } from './figures';
import { SKILLS, type Skill } from './pilot';
import { CLASSES, classOf, PLANE_IDS, planeOf, planesAt, RETIRED, successorOf, type PlaneClass, type PlaneId } from './planes';
import { MISSION_IDS, missionOf, type MissionId } from './missions';
import { TIMES, WEATHERS, type Time, type Weather } from './weather';
import { hasFinished, MODES, PLACE_IDS, placeOf, RIVAL_COUNTS, timeOf, type FlightState, type Mode, type PlaceId } from './rules';

export const STUNT_ASSISTS = ['helped', 'manual'] as const;
export type StuntAssist = (typeof STUNT_ASSISTS)[number];
export interface Setup {
  readonly place: PlaceId;
  readonly mode: Mode;
  readonly plane: PlaneId;
  /** Help chosen for an aircraft; without an entry the aircraft's own (`PlaneSpec.help`). */
  readonly assists: Readonly<Partial<Record<PlaneId, Assist>>>;
  /** Help in stunt flying, where `steady` would forbid every figure. */
  readonly stunt: StuntAssist;
  readonly skill: Skill;
  readonly rivals: number;
  /** Time of day and weather of free flight. */
  readonly time: Time;
  readonly weather: Weather;
  /** Story: the chosen mission, and the aircraft for it. Place and aircraft of the other modes stay as they are. */
  readonly mission: MissionId;
  readonly flyer: PlaneId;
}
export const DEFAULT_SETUP: Setup = { place: PLACE_IDS[0]!, mode: 'free', plane: 'trainer', assists: {}, stunt: 'helped', skill: 'medium', rivals: 3, time: 'day', weather: 'clear', mission: MISSION_IDS[0], flyer: 'trainer' };

/** Before there was a help per aircraft one choice (`assist`) counted for all. `steady` was its default, so it tells nothing. */
function readHelp(value: Record<string, unknown>, base: Setup): Setup['assists'] {
  const { assists, assist } = value;
  if (isRecord(assists)) {
    // The choice for an aircraft that is gone counts for the one that took its place, unless that has one of its own.
    const all: Record<string, unknown> = { ...Object.fromEntries(Object.entries(RETIRED).map(([old, now]) => [now, assists[old]])), ...assists };
    return Object.fromEntries(PLANE_IDS.flatMap((p) => (isOneOf(all[p], ASSISTS) ? [[p, all[p]]] : [])));
  }
  return assist === 'helped' || assist === 'manual' ? Object.fromEntries(PLANE_IDS.map((p) => [p, assist])) : base.assists;
}
export function readSetup(value: unknown, base: Setup = DEFAULT_SETUP): Setup {
  if (!isRecord(value)) return base;
  const pick = <T extends string | number>(v: unknown, all: readonly T[], other: T): T => (isOneOf(v, all) ? v : other);
  return { place: pick(value.place, PLACE_IDS, base.place), mode: pick(value.mode, MODES, base.mode), plane: pick(successorOf(value.plane), PLANE_IDS, base.plane), assists: readHelp(value, base), stunt: pick(value.stunt, STUNT_ASSISTS, base.stunt), skill: pick(value.skill, SKILLS, base.skill), rivals: pick<number>(value.rivals, RIVAL_COUNTS, base.rivals), time: pick(value.time, TIMES, base.time), weather: pick(value.weather, WEATHERS, base.weather), mission: pick(value.mission, MISSION_IDS, base.mission), flyer: pick(successorOf(value.flyer), PLANE_IDS, base.flyer) };
}
/** The help that counts in the chosen mode, the ones to choose from, and the choices with another one. */
export function assistOf(s: Setup): Assist {
  const { plane } = flownBy(s);
  return s.mode === 'stunt' ? s.stunt : (s.assists[plane] ?? planeOf(plane).help);
}
export const assistsFor = (mode: Mode): readonly Assist[] => (mode === 'stunt' ? STUNT_ASSISTS : ASSISTS);
export function withHelp(s: Setup, assist: Assist): Setup {
  if (s.mode === 'stunt') return { ...s, stunt: assist === 'manual' ? 'manual' : 'helped' };
  const { plane } = flownBy(s);
  const { [plane]: _, ...others } = s.assists;
  return { ...s, assists: assist === planeOf(plane).help ? others : { ...others, [plane]: assist } };
}
/** The choices as they are flown: the chosen aircraft, or the trainer where that one is not offered; a mission brings its own place and aircraft. The choices themselves stay. */
export function flownBy(s: Setup): Setup {
  if (s.mode !== 'story') return planesAt(s.place).includes(s.plane) ? s : { ...s, plane: 'trainer' };
  const { place, planes } = missionOf(s.mission);
  return { ...s, place: place.id as PlaceId, plane: planes.includes(s.flyer) ? s.flyer : planes[0]! };
}
/** What `newFlight` needs of the choices. */
export const optionsOf = (chosen: Setup) => optionsAs(flownBy(chosen));
const optionsAs = (s: Setup) => ({ place: s.place, mode: s.mode, plane: s.plane, assist: assistOf(s), skill: s.skill, rivals: s.rivals, time: s.time, weather: s.weather, mission: s.mission });

/** The choices a flight was started with; what it cannot tell comes from `base`. */
export const setupOf = ({ place, mode, plane, assist, skill, rivals, time, weather, story }: FlightState, base: Setup = DEFAULT_SETUP): Setup =>
  withHelp(story ? { ...base, mode, mission: story.id, flyer: plane } : { ...base, ...(mode === 'free' ? { time, weather } : {}), place, mode, plane, skill, rivals: rivals.length || base.rivals }, assist);

/** Best time in ticks by place and aircraft (timed flights and races alike: same gates); best stunt points by place and class. */
export type Best = Readonly<Record<string, number>>;
const keyOf = (s: { readonly place: PlaceId; readonly plane: string }): string => `${s.place}@${placeOf(s.place).edition}/${s.plane}`;
export const bestOf = (best: Best, s: Pick<Setup, 'place' | 'plane'>): number | null => best[keyOf(s)] ?? null;
export function readBest(value: unknown): Best {
  if (!isRecord(value)) return {};
  const out: Record<string, number> = {};
  for (const place of PLACE_IDS)
    // Times of an aircraft that is gone are kept, not shown: another one did not fly them.
    for (const plane of [...PLANE_IDS, ...Object.keys(RETIRED)]) {
      const t = value[keyOf({ place, plane })];
      if (isInt(t, 1, 1e9)) out[keyOf({ place, plane })] = t;
    }
  for (const place of PLACE_IDS)
    for (const kind of CLASSES) {
      const points = value[showOf(place, kind)];
      if (isInt(points, 1, 1e6)) out[showOf(place, kind)] = points;
    }
  return out;
}
/** Until January 2027 there were aeroplanes only: theirs is the name without an addition. */
const showOf = (place: PlaceId, kind: PlaneClass): string => `${place}/stunt${kind === 'wings' ? '' : `-${kind}`}`;
/** Aeroplanes and helicopters have a best show each: they are never compared. */
export const bestShow = (best: Best, s: Pick<Setup, 'place' | 'plane'>): number | null => best[showOf(s.place, classOf(s.plane))] ?? null;
export function withShow(best: Best, s: FlightState): Best {
  const points = total(s.figures);
  return s.mode !== 'stunt' || points <= (bestShow(best, s) ?? 0) ? best : { ...best, [showOf(s.place, classOf(s.plane))]: points };
}
/** Only flights through every gate count. */
export function withTime(best: Best, s: FlightState): Best {
  if (!hasFinished(s)) return best;
  const before = bestOf(best, s);
  return before !== null && before <= timeOf(s) ? best : { ...best, [keyOf(s)]: timeOf(s) };
}
