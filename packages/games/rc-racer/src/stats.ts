/** A player's own finished races (pure): totals per track and the latest few. Kept on the device; read back as untrusted data. */
import { isOneOf } from '@wp/game-core';
import { CAR_IDS, type CarId } from './cars';
import { hasFinished, lapTimes, MODES, playerOf, playerPlace, type Mode, type RaceState } from './rules';

export interface RaceRecord {
  readonly track: string;
  readonly mode: Mode;
  readonly car: CarId;
  readonly laps: number;
  /** Whole race and best lap in simulation ticks. */
  readonly ticks: number;
  readonly best: number;
  /** Place and number of cars (races only). */
  readonly place?: number;
  readonly cars?: number;
  /** When it was finished, milliseconds since 1970. */
  readonly at: number;
}

export interface TrackTotals {
  /** Finished races and time trials. */
  readonly runs: number;
  /** Races against others, and how many of them were won. */
  readonly races: number;
  readonly wins: number;
  readonly best: number;
  readonly bestCar: CarId;
}

export interface Stats {
  readonly tracks: Readonly<Record<string, TrackTotals>>;
  /** Latest first. */
  readonly latest: readonly RaceRecord[];
}

export const NO_STATS: Stats = { tracks: {}, latest: [] };
/** So many races are listed one by one; the totals keep counting. */
export const LATEST = 20;

/** The record of a race the player has driven to the end; `null` for any other state. */
export function recordOf(s: RaceState, at: number): RaceRecord | null {
  const me = playerOf(s);
  if (s.phase !== 'finished' || !hasFinished(s, me)) return null;
  return {
    track: s.track,
    mode: s.mode,
    car: me.car,
    laps: s.laps,
    ticks: s.tick,
    best: Math.min(...lapTimes(s)),
    ...(s.mode === 'race' ? { place: playerPlace(s), cars: s.cars.length } : {}),
    at
  };
}

export function addRecord(stats: Stats, r: RaceRecord): Stats {
  const old = stats.tracks[r.track];
  const faster = !old || r.best < old.best;
  const totals: TrackTotals = {
    runs: (old?.runs ?? 0) + 1,
    races: (old?.races ?? 0) + (r.mode === 'race' ? 1 : 0),
    wins: (old?.wins ?? 0) + (r.place === 1 ? 1 : 0),
    best: faster ? r.best : old.best,
    bestCar: faster ? r.car : old.bestCar
  };
  return { tracks: { ...stats.tracks, [r.track]: totals }, latest: [r, ...stats.latest].slice(0, LATEST) };
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const count = (v: unknown, min = 0): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= min;

/** Keeps every readable entry of stored statistics and drops the rest; never throws. */
export function readStats(value: unknown): Stats {
  if (!isObj(value)) return NO_STATS;
  const tracks: Record<string, TrackTotals> = {};
  if (isObj(value.tracks))
    for (const [id, t] of Object.entries(value.tracks))
      if (isObj(t) && count(t.runs, 1) && count(t.races) && t.races <= t.runs && count(t.wins) && t.wins <= t.races && count(t.best, 1) && isOneOf(t.bestCar, CAR_IDS))
        tracks[id] = { runs: t.runs, races: t.races, wins: t.wins, best: t.best, bestCar: t.bestCar };
  const latest = (Array.isArray(value.latest) ? value.latest : []).flatMap((r: unknown): RaceRecord[] => {
    if (!isObj(r) || typeof r.track !== 'string' || !isOneOf(r.mode, MODES) || !isOneOf(r.car, CAR_IDS)) return [];
    if (!count(r.laps, 1) || !count(r.ticks, 1) || !count(r.best, 1) || !count(r.at)) return [];
    const placed = r.mode === 'race';
    if (placed && !(count(r.place, 1) && count(r.cars, r.place))) return [];
    return [{ track: r.track, mode: r.mode, car: r.car, laps: r.laps, ticks: r.ticks, best: r.best, ...(placed ? { place: r.place as number, cars: r.cars as number } : {}), at: r.at }];
  });
  return { tracks, latest: latest.slice(0, LATEST) };
}
