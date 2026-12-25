import { expect, it } from 'vitest';
import { launch, newFlight, step } from '../src/rules';
import { checkCourse } from './course-check';
import { CRUISE } from './fly';

checkCourse('bridges');

// Two of 675 pilots circled for ever around a point inside their tightest bend (found in the review of #194).
it('no computer pilot gets stuck: the two races in which one did', () => {
  for (const [skill, seed] of [['easy', 71271], ['hard', 102947]] as const) {
    let s = launch(newFlight({ seed, plane: 'trainer', skill, mode: 'race' }));
    for (let i = 0; i < 120 * 60 && s.rivals.some((r) => r.gates.length < 13); i++) s = step(s, { ...CRUISE, roll: 0.7 });
    expect(s.rivals.map((r) => r.gates.length), `${skill} ${seed}`).toEqual([13, 13, 13]);
  }
}, 60_000);
