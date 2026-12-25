import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { length, sub } from '../src/math';
import { aimOf, flyTo } from '../src/pilot';
import { clearance } from '../src/place';
import { planeOf } from '../src/planes';
import { circle, isValidState, launch, newFlight, PLACE_IDS, placeOf, ranking, step, type FlightState } from '../src/rules';
import { CRUISE } from './fly';

const GATES = placeOf('bridges').course.length;
/** A race in which the player is flown by the computer, too. */
function race(o: Partial<Parameters<typeof newFlight>[0]>): FlightState {
  let s = launch(newFlight({ seed: 1, mode: 'race', ...o }), 1);
  for (let i = 0; i < 150 * 60 && s.phase !== 'finished'; i++) s = step(s, flyTo(planeOf(s.plane), s.body, aimOf(placeOf(s.place), s.body, s.gates.length)));
  return s;
}

describe('race', () => {
  it('starts side by side with room between the aircraft and free air ahead', () => {
    for (const rivals of [1, 2, 3]) {
      const s = newFlight({ seed: 4, mode: 'race', rivals });
      expect(s.rivals).toHaveLength(rivals);
      const all = [s, ...s.rivals];
      all.forEach((a, i) => {
        expect(clearance(placeOf('bridges'), a.body.p)).toBeGreaterThan(1);
        for (const b of all.slice(i + 1)) expect(length(sub(a.body.p, b.body.p))).toBeGreaterThan(planeOf('glider').span + 0.4);
      });
    }
    expect(newFlight({ seed: 4, mode: 'timed', rivals: 3 }).rivals).toEqual([]);
  });
  it('throws everybody in the same tick and flies the same way again', () => {
    let s = launch(newFlight({ seed: 9, mode: 'race' }), 5);
    for (let i = 0; i < 4; i++) s = step(s, CRUISE);
    expect([s, ...s.rivals].map((f) => f.phase)).toEqual(['held', 'held', 'held', 'held']);
    s = step(s, CRUISE);
    expect([s, ...s.rivals].map((f) => f.phase)).toEqual(['flying', 'flying', 'flying', 'flying']);
    expect(race({ seed: 7 })).toEqual(race({ seed: 7 }));
    expect(race({ seed: 7 }).rivals.map((r) => r.side)).not.toEqual(race({ seed: 8 }).rivals.map((r) => r.side));
  }, 30_000);
  it('ends when the player is through the last gate, with everybody ranked', () => {
    const s = race({});
    expect(s.phase).toBe('finished');
    expect(isValidState(JSON.parse(JSON.stringify(s)))).toBe(true);
    expect([...ranking(s)].sort()).toEqual([0, 1, 2, 3]);
    const ahead = s.rivals.filter((r) => r.gates.length === GATES).length;
    expect(ranking(s).indexOf(0)).toBe(ahead);
  }, 30_000);
  it('ranks by gates, then by time at the last gate or the way to the next one', () => {
    const s = newFlight({ seed: 1, mode: 'race' });
    const [a, b, c] = s.rivals;
    const gates = (n: number, last: number) => Array.from({ length: n }, (_, i) => last - n + 1 + i);
    const next = placeOf('bridges').course[3]!.p;
    const near = { ...b!, gates: gates(3, 500), body: { ...b!.body, p: next } };
    expect(ranking({ ...s, gates: gates(3, 400), rivals: [{ ...a!, gates: gates(4, 900) }, near, { ...c!, gates: gates(2, 100) }] })).toEqual([1, 2, 0, 3]);
    expect(ranking({ ...s, gates: gates(GATES, 900), rivals: [{ ...a!, gates: gates(GATES, 950) }, { ...b!, gates: gates(GATES, 800) }, { ...c!, gates: gates(GATES - 1, 100) }] })).toEqual([2, 0, 1, 3]);
  });
  it('sets an aircraft down on the way to its gate after two mishaps before it', () => {
    let s: FlightState = { ...launch(newFlight({ seed: 1, mode: 'race' }), 1), stumbles: 2, mishaps: 2, phase: 'tumble', timer: 1, gates: [60], clock: 400 };
    s = step(s, CRUISE);
    const { course } = placeOf('bridges');
    expect(length(sub(s.body.p, course[1]!.p))).toBeLessThan(length(sub(course[0]!.p, course[1]!.p)));
    expect(s.phase).toBe('held');
  });
  it('lets the others fly on behind the results', () => {
    let s = race({ skill: 'easy' });
    const behind = s.rivals.filter((r) => r.gates.length < GATES).length;
    expect(behind).toBeGreaterThan(0);
    for (let i = 0; i < 25 * 60; i++) s = circle(s);
    expect(s.rivals.every((r) => r.gates.length === GATES)).toBe(true);
  }, 30_000);
  it('rejects what a race cannot be', () => {
    const s = race({ seed: 3 });
    const [r] = s.rivals;
    for (const bad of [{ rivals: [] }, { rivals: [...s.rivals, r] }, { rivals: null }, { rivals: [{ ...r, side: 9 }] }, { rivals: [{ ...r, phase: 'finished' }] }, { rivals: [{ ...r, gates: [5, 4] }] }, { rivals: [{ ...r, body: null }] }, { skill: 'god' }, { stumbles: -1 }, { mode: 'timed' }, { figures: [{}] }, { figures: null }, { trace: null }, { trace: { ...s.trace, up: NaN } }]) expect(isValidState({ ...s, ...bad }), JSON.stringify(bad).slice(0, 60)).toBe(false);
    const show = { ...newFlight({ seed: 1, mode: 'stunt' }) };
    expect(isValidState({ ...show, figures: [{ kind: 'loop', points: [['figure', 10]], at: 3 }] })).toBe(true);
    for (const f of [{ kind: 'x', points: [['figure', 1]], at: 3 }, { kind: 'loop', points: [], at: 3 }, { kind: 'loop', points: [['luck', 1]], at: 3 }, { kind: 'loop', points: [['figure', 1.5]], at: 3 }, { kind: 'loop', points: [['figure', 1]], at: -3 }]) expect(isValidState({ ...show, figures: [f] })).toBe(false);
  }, 30_000);
});

it('every place has its slow check', () => {
  expect(readdirSync(new URL('.', import.meta.url)).filter((f) => /^race-.*\.slow\.test\.ts$/.test(f)).sort()).toEqual(PLACE_IDS.map((id) => `race-${id}.slow.test.ts`).sort());
});
