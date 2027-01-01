/** Somebody who can work a winch: flies over a point, holds there, and uses the buttons. For tests only. */
import { length, sub, type Vec3 } from '../src/math';
import { START_LEVER } from '../src/physics';
import { flyTo } from '../src/pilot';
import { aheadOf } from '../src/rotor';
import { loadButton, ropeButton, specOf, step, withLoad, withRope, type FlightState } from '../src/rules';

const c = (v: number): number => Math.max(-1, Math.min(1, v));
/** Flies to a point and stands there until something is so, or the time is over. */
export function hold(s: FlightState, p: Vec3, seconds: number, until: (s: FlightState) => boolean = () => false): FlightState {
  for (let i = 0; i < seconds * 60 && !until(s); i++) {
    const way = sub(p, s.body.p);
    const flat = Math.hypot(way[0], way[1]);
    if (flat > 7) s = step(s, flyTo(specOf(s), s.body, [p[0], p[1], Math.max(p[2], s.body.p[2])]));
    else {
      const [x, y] = aheadOf(s.body);
      const up = flat > 0.8 ? 0 : way[2];
      s = step(s, { roll: c((way[0] * y - way[1] * x) * 0.25), pitch: c(-(way[0] * x + way[1] * y) * 0.18), yaw: 0, throttle: START_LEVER + (Math.abs(up) < 0.05 ? 0 : Math.sign(up) * (0.1 + Math.min(0.4, Math.abs(up) * 0.1))) });
    }
  }
  return s;
}
export const calmOver = (p: Vec3) => (s: FlightState): boolean => Math.hypot(s.body.p[0] - p[0], s.body.p[1] - p[1]) < 0.4 && length(s.body.v) < 0.4;
/** Comes from above, lets the rope down if there is one, and takes the load. */
export function fetch(s: FlightState, i: number): FlightState {
  const { p } = s.items[i]!;
  const winch = () => ropeButton(s) !== null;
  s = hold(s, [p[0], p[1], p[2] + 9], 40, calmOver(p));
  if (ropeButton(s) === 'down') s = withRope(s);
  s = hold(s, [p[0], p[1], p[2] + (winch() ? 5.5 : 0.5)], 20, (q) => loadButton(q) === 'take');
  return loadButton(s) === 'take' ? withLoad(s) : s;
}
/** Carries it over a point, sets it down and rises again. */
export function setDown(s: FlightState, p: Vec3): FlightState {
  const tall = 1;
  const winch = ropeButton(s) !== null;
  s = hold(s, [p[0], p[1], p[2] + 11], 60, calmOver(p));
  if (ropeButton(s) === 'down') s = withRope(s);
  s = hold(s, [p[0], p[1], p[2] + (winch ? 5 + tall * 0.55 : 0.2)], 12, (q) => q.ground);
  s = withLoad(s);
  return hold(s, [p[0], p[1], p[2] + 9], 4);
}
