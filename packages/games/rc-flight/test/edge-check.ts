import { expect } from 'vitest';
import { attitude } from '../src/math';
import { planeOf, type PlaneId } from '../src/planes';
import { isValidState, newFlight, placeOf, step, type FlightState, type PlaceId } from '../src/rules';
import { CRUISE } from './fly';

/** Farthest anything flies beyond the area, m, and longest time until it is back inside, s. */
const BEYOND = 50;
const BACK = 16;
/** Side at which it leaves, and heading. */
export const WAYS = [[[1, 0], 0], [[-1, 0], Math.PI], [[0, 1], Math.PI / 2], [[0, -1], -Math.PI / 2], [[0.8, 1], 0.7]] as const;

/** Whichever way an aircraft leaves the area, slow or fast, and whatever the stick does: it comes back, and could be stored at any moment. */
export function checkEdge(place: PlaceId, planes: readonly PlaneId[], ways: readonly (typeof WAYS)[number][] = WAYS): void {
  const def = placeOf(place);
  for (const plane of planes)
    for (const [side, h] of ways)
      for (const throttle of [CRUISE.throttle, 1]) {
        // As fast as a dive with full throttle makes it.
        const v = planeOf(plane).cruise * (throttle === 1 ? 2.1 : 1);
        const before = throttle === 1 ? 30 : 2;
        const z = Math.min(def.ceiling - 12, 72);
        let s: FlightState = { ...newFlight({ seed: 900, place, plane }), phase: 'flying', since: 9999, air: 9999, body: { p: [side[0] * (def.half[0] - before), side[1] * (def.half[1] - before), z], v: [v * Math.cos(h), v * Math.sin(h), 0], q: attitude(h, 0, 0), w: [0, 0, 0] } };
        let [out, beyond, longest] = [0, 0, 0];
        for (let i = 0; i < 22 * 60; i++) {
          s = step(s, { ...CRUISE, throttle, roll: i % 400 < 200 ? 0 : 0.6 });
          out = s.returning ? out + 1 : 0;
          longest = Math.max(longest, out);
          beyond = Math.max(beyond, Math.abs(s.body.p[0]) - def.half[0], Math.abs(s.body.p[1]) - def.half[1]);
          if (i % 30 === 0) expect(isValidState(s), `${plane} ${h}`).toBe(true);
        }
        expect(beyond, `${plane} ${h} ${throttle}`).toBeLessThan(BEYOND);
        expect(longest / 60, `${plane} ${h} ${throttle}`).toBeLessThan(BACK);
      }
}
