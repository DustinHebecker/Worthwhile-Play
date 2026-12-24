/** Test helpers: a race under way with the player's car put somewhere. */
import { NO_INPUT } from '../src/physics';
import { COUNTDOWN_TICKS, newRace, startCountdown, step, trackById, type CarState, type RaceState } from '../src/rules';

export const started = (track: string, patch: Partial<CarState>): RaceState => {
  let r = startCountdown(newRace({ seed: 1, track, mode: 'time', laps: 3 }));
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
