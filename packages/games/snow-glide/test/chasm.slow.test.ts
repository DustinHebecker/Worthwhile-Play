import { describe, expect, it } from 'vitest';
import { GEAR_IDS } from '../src/gear';
import { mountainOf } from '../src/mountains';
import { isDown } from '../src/rules';
import { at, away, until } from './run';

/** Whoever flies into the chasm and lets go is brought on by the helping hand: along its middle, up at its end, to the village. */
describe('hands off in the chasm of the Twin Gorge', () => {
  const m = mountainOf('gorge');
  for (const gear of GEAR_IDS)
    for (const x of [300, 450, 600, 760])
      for (const high of [0, 25, 50])
        it(`${gear} from ${x} m, ${high ? `${high} m up` : 'on the floor'}`, () => {
          const base = at(away({ gear, mountain: 'gorge' }), x, -42, { v: [14, 0, -3] });
          const s = until(high ? { ...base, body: { ...base.body, ground: false, wing: true, p: [x, base.body.p[1], base.body.p[2] + high] } } : base, () => false, undefined, 200);
          expect(isDown(s)).toBe(true);
          expect(s.mishaps).toBeLessThanOrEqual(1);
          // The whole way from the top takes the hand 100 s; from here on it may be a little slower than on the piste.
          expect((s.clock - base.clock) / 60).toBeLessThan((m.def.end - x) / 11 + 12);
        });
});
