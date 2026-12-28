import { mountainOf } from '../src/mountains';
import { drive } from '../src/pilot';
import { IDLE, newRun, start, step, type Press, type RunOptions, type RunState } from '../src/rules';

/** A run just after the countdown. */
export function away(o: Partial<RunOptions> = {}): RunState {
  let s = start(newRun({ seed: 7, ...o }));
  while (s.phase === 'countdown') s = step(s, IDLE);
  return s;
}
/** Goes on until `done` or for `seconds` at most. */
export function until(s: RunState, done: (s: RunState) => boolean, press: (s: RunState) => Press = () => IDLE, seconds = 240): RunState {
  for (let i = 0; i < seconds * 60 && !done(s) && s.phase !== 'finished'; i++) s = step(s, press(s));
  return s;
}
export const pilot = (speed: number) => (s: RunState): Press => drive(mountainOf(s.mountain), s.body, speed);
/** The same run with the figure put somewhere else. */
export function at(s: RunState, x: number, u: number, more: Partial<RunState['body']> = {}): RunState {
  const m = mountainOf(s.mountain);
  const y = m.centre(x) + u;
  return { ...s, body: { ...s.body, p: [x, y, m.height(x, y)], v: [0, 0, 0], h: 0, lean: 0, ground: true, wing: false, since: 0, ...more }, lit: m.def.lanterns.filter((l) => l <= x).map(() => 0) };
}
