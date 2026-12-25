/** Slow checks of one place's course: every aircraft at every skill, and pilots dropped anywhere. One file per place, so that they run side by side. */
import { createRng } from '@wp/game-core';
import { expect, it } from 'vitest';
import type { Vec3 } from '../src/math';
import { clearance } from '../src/place';
import { aimOf, flyTo, SKILLS } from '../src/pilot';
import { planeOf, planesAt } from '../src/planes';
import { circle, launch, newFlight, placeOf, step, type FlightState, type PlaceId, type Rival } from '../src/rules';
import { checkEdge, checkReturn } from './edge-check';
import { aloft, CRUISE } from './fly';

export function checkCourse(place: PlaceId): void {
  it('every aircraft comes back from beyond the edge', () => {
    checkEdge(place, planesAt(place));
  }, 120_000);

  it('nobody is steered into anything at the edge, all around', () => {
    checkReturn(place, planesAt(place));
  }, 120_000);

  // The player circles high above, so that the race goes on until every computer pilot is home.
  it.each(planesAt(place))('every computer pilot comes home: %s; quicker skills are quicker', (plane) => {
    const GATES = placeOf(place).course.length;
    const best = SKILLS.map((skill) => {
      const times: number[] = [];
      for (const seed of [1]) {
        let s: FlightState = { ...launch(newFlight({ seed, place, plane, skill, mode: 'race' }), 1), phase: 'flying', timer: 0, since: 9999, body: aloft({ p: [-20, -30, 34] }).body };
        for (let i = 0; i < 180 * 60 && s.rivals.some((r) => r.gates.length < GATES); i++) s = step(s, { ...CRUISE, roll: 0.7 });
        expect(s.rivals.map((r) => r.gates.length), `${plane} ${skill} ${seed}`).toEqual([GATES, GATES, GATES]);
        times.push(...s.rivals.map((r) => r.gates[GATES - 1]!));
      }
      return times.sort((a, b) => a - b)[Math.floor(times.length / 2)]!;
    });
    expect(best[0]).toBeGreaterThan(best[1]!);
    expect(best[1]).toBeGreaterThan(best[2]!);
  }, 120_000);

  it.each(planesAt(place))('is flown to its end and on round the field without a mishap: %s', (plane) => {
    for (const seed of [1, 9]) {
      let s = launch(newFlight({ seed, place, plane, mode: 'timed' }), 1);
      for (let i = 0; i < 120 * 60 && s.phase !== 'finished'; i++) s = step(s, flyTo(planeOf(plane), s.body, aimOf(placeOf(place), s.body, s.gates.length)));
      expect(`${s.phase} ${s.mishaps} ${s.gates.length}`).toBe(`finished 0 ${placeOf(place).course.length}`);
      // Behind the results it flies on by itself, as computer pilots do after their last gate.
      for (let i = 0; i < 40 * 60; i++) s = circle(s);
      expect(`${s.phase} ${s.mishaps}`, 'after the last gate').toBe('flying 0');
    }
  }, 60_000);

  it('a computer pilot finds its gate from anywhere, with every aircraft', () => {
    const def = placeOf(place);
    const planes = planesAt(place);
    const rng = createRng(77);
    for (let n = 0; n < 54; n++) {
      const base = newFlight({ seed: n, place, plane: planes[n % planes.length]!, skill: SKILLS[Math.floor(n / planes.length) % 3]!, mode: 'race' });
      const rivals = base.rivals.map((r): Rival => {
        let p: Vec3;
        do p = [(rng.next() - 0.5) * 220, (rng.next() - 0.5) * 140, 2 + rng.next() * 44];
        while (clearance(def, p) < 3);
        const gates = rng.int(0, def.course.length - 1);
        return { ...r, phase: 'flying', since: 900, air: 900, gates: Array.from({ length: gates }, (_, i) => 1990 + i - gates), body: aloft({ p, h: rng.next() * 6.28, bank: (rng.next() - 0.5) * 2 }).body };
      });
      let s: FlightState = { ...base, phase: 'flying', since: 9999, clock: 2000, body: aloft({ p: [-20, -30, 40] }).body, rivals };
      const done = new Set<number>();
      for (let i = 0; i < 90 * 60 && done.size < 3; i++) {
        s = step(s, { ...CRUISE, roll: 0.7 });
        s.rivals.forEach((r, k) => r.gates.length > rivals[k]!.gates.length && done.add(k));
      }
      expect(done.size, `${base.plane} ${base.skill} ${JSON.stringify(rivals.map((r) => [r.gates.length + 1, r.body.p]))}`).toBe(3);
    }
  }, 120_000);
}
