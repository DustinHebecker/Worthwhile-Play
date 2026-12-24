import { expect, it } from 'vitest';
import { SKILLS } from '../src/pilot';
import { PLANE_IDS } from '../src/planes';
import { launch, newFlight, placeOf, step, type FlightState } from '../src/rules';
import { aloft, CRUISE } from './fly';

// The player circles high above, so that the race goes on until every computer pilot is home.
it('every computer pilot comes home with every aircraft; quicker skills are quicker', () => {
  const GATES = placeOf('bridges').course.length;
  for (const plane of PLANE_IDS) {
    const best = SKILLS.map((skill) => {
      const times: number[] = [];
      for (const seed of [1, 2, 3, 4]) {
        let s: FlightState = { ...launch(newFlight({ seed, plane, skill, mode: 'race' }), 1), phase: 'flying', timer: 0, since: 9999, body: aloft({ p: [-20, -30, 34] }).body };
        for (let i = 0; i < 180 * 60 && s.rivals.some((r) => r.gates.length < GATES); i++) s = step(s, { ...CRUISE, roll: 0.7 });
        expect(s.rivals.map((r) => r.gates.length), `${plane} ${skill} ${seed}`).toEqual([GATES, GATES, GATES]);
        times.push(...s.rivals.map((r) => r.gates[GATES - 1]!));
      }
      return times.sort((a, b) => a - b)[Math.floor(times.length / 2)]!;
    });
    expect(best[0]).toBeGreaterThan(best[1]!);
    expect(best[1]).toBeGreaterThan(best[2]!);
  }
}, 120_000);
