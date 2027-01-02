import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { SKILLS } from '../src/ai';
import { NO_BOOST } from '../src/boosters';
import { NO_INPUT } from '../src/physics';
import { OUT_SHORT, walledOff } from '../src/mishap';
import { isValidState, RACE_TRACK_IDS, step, trackById } from '../src/rules';
import { trackOn, windowOf } from '../src/track';
import { at, reference, started } from './drive';

/** Hundreds of drives with every mistake there is: seconds, far more under mutation instrumentation, so a slow suite (ADR 0021). */
describe('falling, rolling over and getting back', () => {
  it('whatever the player does, on any track: the state stays valid and the car comes back to the road (property)', () => {
    fc.assert(
      fc.property(fc.constantFrom(...RACE_TRACK_IDS), fc.nat(700), fc.array(fc.record({ steer: fc.constantFrom(-1, 0, 1), brake: fc.constantFrom(0, 0, 1), ticks: fc.integer({ min: 5, max: 60 }) }), { minLength: 3, maxLength: 8 }), fc.boolean(), fc.boolean(), (id, from, moves, spring, back) => {
        const t = trackById(id);
        let sample = from % t.centre.length;
        // Not over a gap and not inside an obstacle, where no car can get.
        const taken = (i: number) => t.pit[i] || t.obstacles.some((o) => Math.hypot(o.x - t.centre[i]![0], o.y - t.centre[i]![1]) < o.radius + 0.3);
        while (taken(sample)) sample = (sample + 1) % t.centre.length;
        let r = started(id, at(id, sample, 0, 4));
        if (spring) r = { ...r, cars: [{ ...r.cars[0]!, boost: { ...NO_BOOST, held: 'spring' } }] };
        for (const m of moves) for (let i = 0; i < m.ticks; i++) r = step(r, { steer: m.steer, throttle: m.brake ? 0 : 1, brake: m.brake, boost: true });
        if (back) for (let i = 0; i < 600; i++) r = step(r, { ...NO_INPUT, steer: Math.sin(i / 50) * 0.3, brake: 1 });
        expect(isValidState(r), id).toBe(true);
        // Let the computer take over: nearly always within eight seconds the car is on the road and gets on; one in ten thousand takes twenty
        // (standing across the bucket, say).
        let gate = r.cars[0]!.nextGate;
        let passed = false;
        for (let i = 0; i < 1500 && !passed; i++) {
          const returns = r.cars[0]!.out === 1;
          r = step(r, reference(r, SKILLS.easy));
          // It does not know the way round a house: as in a race, its car is taken back from there, also on another way.
          const car = r.cars[0]!;
          const own = trackOn(t, car.way);
          if (i === 60 && t.ground && !car.out && walledOff(own, car, windowOf(own, car.nextGate))) r = { ...r, cars: [{ ...car, out: OUT_SHORT }] };
          // Being set down before an earlier gate is not getting on.
          if (returns) gate = car.nextGate;
          passed = car.nextGate !== gate;
        }
        expect(passed, `${id} from ${sample}`).toBe(true);
        expect(isValidState(r), id).toBe(true);
      }),
      // Found at random once: it ends leaning on the den of the attic from outside, still on the way through it.
      { numRuns: 300, examples: [['attic-5', 414, [{ steer: -1, brake: 0, ticks: 50 }, { steer: 0, brake: 0, ticks: 25 }, { steer: -1, brake: 0, ticks: 7 }, { steer: 0, brake: 0, ticks: 5 }, { steer: 1, brake: 1, ticks: 47 }], false, true]] }
    );
  }, 120_000);
});
