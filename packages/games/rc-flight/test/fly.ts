import { axesOf, attitude, bankOf, headingOf, pitchOf, type Vec3 } from '../src/math';
import { NO_STICKS, type Assist, type Sticks } from '../src/physics';
import { launch, newFlight, step, type FlightState } from '../src/rules';

export const CRUISE: Sticks = { ...NO_STICKS, throttle: 0.45 };
/** A flight in the air at a chosen place, thrown long ago. */
export function aloft(o: { p?: Vec3; h?: number; bank?: number; pitch?: number; speed?: number; assist?: Assist; seed?: number } = {}): FlightState {
  const h = o.h ?? 0;
  const v = o.speed ?? 11;
  const c = Math.cos(o.pitch ?? 0);
  const s = newFlight({ seed: o.seed ?? 3, assist: o.assist ?? 'steady' });
  return { ...s, phase: 'flying', since: 9999, air: 9999, body: { p: o.p ?? [-20, 0, 30], v: [Math.cos(h) * v * c, Math.sin(h) * v * c, v * Math.sin(o.pitch ?? 0)], q: attitude(h, o.pitch ?? 0, o.bank ?? 0), w: [0, 0, 0] } };
}
export function run(s: FlightState, seconds: number, sticks: Partial<Sticks> | ((t: number, s: FlightState) => Partial<Sticks>) = {}): FlightState {
  for (let i = 0; i < Math.round(seconds * 60); i++) s = step(s, { ...CRUISE, ...(typeof sticks === 'function' ? sticks(i / 60, s) : sticks) });
  return s;
}
export const thrown = (assist: Assist = 'steady', seed = 3): FlightState => step(launch(newFlight({ seed, assist }), 1), CRUISE);
export const angles = (s: FlightState) => {
  const a = axesOf(s.body.q);
  return { bank: bankOf(a), pitch: pitchOf(a), heading: headingOf(a) };
};
