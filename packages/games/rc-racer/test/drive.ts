/** Test helpers: a race under way with the player's car put somewhere. */
import { autopilot, DEFAULT_SKILL, type DriverSkill } from '../src/ai';
import { solidParts } from '../src/movers';
import { NO_INPUT, type DriveInput } from '../src/physics';
import { trackOn } from '../src/track';
import { COUNTDOWN_TICKS, newRace, specOf, startCountdown, step, trackById, type CarState, type RaceState } from '../src/rules';

export const started = (track: string, patch: Partial<CarState>): RaceState => {
  // Also on layouts that are no longer offered: races saved there go on exactly as before.
  let r = startCountdown({ ...newRace({ seed: 1, track, mode: 'time', laps: 3 }), track });
  for (let i = 0; i < COUNTDOWN_TICKS; i++) r = step(r, NO_INPUT);
  return { ...r, cars: [{ ...r.cars[0]!, ...patch }] };
};
/** Puts the player at a sample, with the gate that fits. */
export const at = (id: string, sample: number, off: number, v: number, turn = 0): Partial<CarState> => {
  const t = trackById(id);
  const [c, g] = [t.centre[sample]!, t.tangent[sample]!];
  const h = Math.atan2(g[1], g[0]) + turn;
  const next = t.gateSample.findIndex((s) => s > sample);
  return { x: c[0] - g[1] * off, y: c[1] + g[0] * off, h, vx: Math.cos(h) * v, vy: Math.sin(h) * v, lap: 1, nextGate: Math.max(0, next) };
};

/**
 * What the reference driver does with the player's car: on the way it is on, minding everything that moves. `way`: the one it wants to take.
 * It drives on its tyres' grip like the computer's cars: brake and steering together do not make it drift.
 */
export const reference = (r: RaceState, skill: DriverSkill = DEFAULT_SKILL, way?: number): DriveInput => {
  const track = trackById(r.track);
  const c = r.cars[0]!;
  return { ...autopilot(c, specOf(r, 0), trackOn(track, way ?? c.way), skill, 0, (t) => solidParts(track, r.tick + t)), drift: false };
};

/**
 * Takes away everything that moves: a train or a press makes everybody wait for the same moment, and the differences between cars
 * and parts drown in that.
 */
export const standStill = (id: string): void => {
  const track = trackById(id) as { movers: unknown };
  track.movers = [];
};
