import { describe, expect, it, vi } from 'vitest';
import fc from 'fast-check';
import { autopilot, curvatureAt } from '../src/ai';
import { carSpec } from '../src/cars';
import { NO_INPUT, type DriveInput } from '../src/physics';
import { ENVIRONMENTS } from '../src/environments';
import { COUNTDOWN_TICKS, environmentOf, isValidState, lapTimes, MAX_TICKS, newRace, startCountdown, step, trackById, TRACKS, type CarState, type RaceState } from '../src/rules';
import { nearestSample } from '../src/track';

// Compiles every track there is: seconds here, far more under mutation instrumentation (ADR 0021).
vi.setConfig({ testTimeout: 120_000 });

const P = (s: RaceState): CarState => s.cars[0]!;
/** The state with the player's car changed (other cars kept). */
const withP = (s: RaceState, patch: Record<string, unknown>): unknown => ({ ...s, cars: [{ ...s.cars[0]!, ...patch }, ...s.cars.slice(1)] });
/** A time trial (player alone), as R1 had it. */
const solo = (o: Parameters<typeof newRace>[0]): RaceState => newRace({ mode: 'time', ...o });

const toGo = (s: RaceState): RaceState => {
  let r = startCountdown(s);
  for (let i = 0; i < COUNTDOWN_TICKS; i++) r = step(r, NO_INPUT);
  return r;
};

const drive = (s: RaceState, ticks: number, input?: (s: RaceState) => DriveInput): RaceState => {
  let r = s;
  for (let i = 0; i < ticks && r.phase !== 'finished'; i++) {
    const track = trackById(r.track);
    r = step(r, input ? input(r) : autopilot(P(r), carSpec(P(r).car), track));
  }
  return r;
};

describe('tracks', () => {
  it('compile with walls at half the width from the centreline and gates across the road', () => {
    for (const def of TRACKS) {
      const t = trackById(def.id);
      const open = [...t.openLeft, ...t.openRight].filter(Boolean).length;
      if (!t.ways.length) expect(t.walls.length).toBe(t.centre.length * 2 - open + 3 * (def.narrows ?? []).length + 8 * (def.obstacles ?? []).length);
      expect(t.gates.length).toBe(def.gates);
      t.centre.forEach((c, i) => {
        const l = t.left[i] as readonly [number, number];
        expect(Math.hypot(l[0] - c[0], l[1] - c[1])).toBeCloseTo(t.half[i]!, 9);
      });
      // Start lies on the road, behind gate 0.
      expect(nearestSample(t, t.start.x, t.start.y)).not.toBe(-1);
    }
  });

  it('have no corner so tight that the inner wall folds over itself: at least 25 cm of radius are left there, 8 on the wide ones', () => {
    for (const def of TRACKS) {
      const t = trackById(def.id);
      t.centre.forEach((_, i) => expect(1 / curvatureAt(t, i, 3), `${def.id} ${i}`).toBeGreaterThan(t.half[i]! + (def.widths ? 0.08 : 0.25)));
    }
  });

  it('keep every wall point at least half a width from all of the centreline (no other part of the track runs through a wall)', () => {
    // At a crossroads two parts do meet.
    for (const def of TRACKS.filter((d) => !d.crossing)) {
      const t = trackById(def.id);
      let min = Infinity;
      // Where one part runs above another, only the parts at the same height count.
      for (const side of [t.left, t.right]) side.forEach((p, i) => t.centre.forEach((c, k) => {
        if (Math.abs(t.height[i]! - t.height[k]!) < 0.6) min = Math.min(min, Math.hypot(p[0] - c[0], p[1] - c[1]) - t.half[k]!);
      }));
      expect(min, def.id).toBeGreaterThan(-(def.width / 2) * (def.widths ? 0.16 : 0.05));
    }
  });
});

describe('race flow', () => {
  it('starts ready, ignores input until the countdown has run, then starts the clock at 0', () => {
    const s = solo({ seed: 1 });
    expect(s.phase).toBe('ready');
    expect(step(s, { steer: 0, throttle: 1, brake: 0 })).toBe(s);
    const c = startCountdown(s);
    expect(c.phase).toBe('countdown');
    expect(startCountdown(c)).toBe(c);
    const moved = step(c, { steer: 0, throttle: 1, brake: 0 });
    expect(moved.cars).toEqual(c.cars);
    const go = toGo(s);
    expect(go.phase).toBe('running');
    expect(go.tick).toBe(0);
  });

  it('completes the chosen number of laps with the autopilot and records increasing lap ends (all cars: balance.slow)', () => {
    const r = drive(toGo(solo({ seed: 2, car: 'buggy', laps: 3 })), 60 * 180);
    expect(r.phase).toBe('finished');
    expect(P(r).lapEnds.length).toBe(3);
    expect(lapTimes(r).every((t) => t > 60)).toBe(true);
    expect(P(r).lapEnds[2]).toBe(r.tick);
    expect(isValidState(r)).toBe(true);
    // Finished races ignore further input.
    expect(step(r, { steer: 1, throttle: 1, brake: 0 })).toBe(r);
  });

  it('cannot skip gates: reversing over the line and back does not count a lap', () => {
    let r = toGo(solo({ seed: 3, laps: 3 }));
    r = drive(r, 40, () => ({ steer: 0, throttle: 1, brake: 0 }));
    expect(P(r).lap).toBe(1);
    expect(P(r).nextGate).toBe(1);
    r = drive(r, 240, () => ({ steer: 0, throttle: 0, brake: 1 }));
    r = drive(r, 120, () => ({ steer: 0, throttle: 1, brake: 0 }));
    expect(P(r).lap).toBe(1);
    expect(P(r).lapEnds).toEqual([]);
  });

  it('is deterministic: the same inputs give the same state (property)', () => {
    fc.assert(
      fc.property(fc.array(fc.record({ steer: fc.double({ min: -1, max: 1, noNaN: true }), throttle: fc.double({ min: 0, max: 1, noNaN: true }), brake: fc.double({ min: 0, max: 1, noNaN: true }) }), { maxLength: 300 }), (inputs) => {
        const run = () => {
          let r = toGo(newRace({ seed: 9 }));
          for (const i of inputs) r = step(r, i);
          return r;
        };
        expect(run()).toEqual(run());
      }),
      { numRuns: 30 }
    );
  });

  it('stays valid and on the track under random driving (property)', () => {
    fc.assert(
      fc.property(fc.array(fc.record({ steer: fc.double({ min: -1, max: 1, noNaN: true }), throttle: fc.double({ min: 0, max: 1, noNaN: true }), brake: fc.double({ min: 0, max: 1, noNaN: true }) }), { maxLength: 600 }), (inputs) => {
        let r = toGo(newRace({ seed: 4, car: 'racer' }));
        for (const i of inputs) {
          r = step(r, i);
          expect(isValidState(r)).toBe(true);
        }
        // Still within half a width of the centreline (walls hold).
        const t = trackById(r.track);
        for (const car of r.cars) {
          const c = t.centre[nearestSample(t, car.x, car.y)] as readonly [number, number];
          expect(Math.hypot(c[0] - car.x, c[1] - car.y)).toBeLessThan(t.width / 2);
        }
      }),
      { numRuns: 30 }
    );
  });
});

describe('track lookup and limits', () => {
  it('compiles each track once and falls back to the first track for unknown ids', () => {
    const id = TRACKS[0]!.id;
    expect(trackById(id)).toBe(trackById(id));
    expect(trackById('nope').id).toBe(id);
    expect(environmentOf(id).tracks.map((t) => t.id)).toContain(id);
    expect(environmentOf('nope')).toBe(ENVIRONMENTS[0]);
    expect(newRace({ seed: 1, track: 'nope' }).track).toBe(id);
    expect(newRace({ seed: 1, track: id }).track).toBe(id);
  });

  it('ends a race that nobody finishes at the one-hour cap', () => {
    const go = toGo(newRace({ seed: 1 }));
    const late = { ...go, tick: MAX_TICKS - 1 };
    const end = step(late, NO_INPUT);
    expect(end.phase).toBe('finished');
    expect(end.tick).toBe(MAX_TICKS);
    expect(isValidState(end)).toBe(true);
    expect(step({ ...go, tick: MAX_TICKS - 2 }, NO_INPUT).phase).toBe('running');
  });
});

describe('isValidState', () => {
  it('accepts fresh and JSON-round-tripped states', () => {
    const s = newRace({ seed: 5 });
    expect(isValidState(s)).toBe(true);
    expect(isValidState(JSON.parse(JSON.stringify(drive(toGo(s), 300))))).toBe(true);
  });

  it('rejects junk and inconsistent states without throwing', () => {
    const s = newRace({ seed: 5 });
    const bad: unknown[] = [
      null,
      42,
      [],
      { ...s, v: 1 },
      { ...s, v: 2 },
      { ...s, v: 3 },
      { ...s, v: 99 },
      { ...s, mode: 'cup' },
      { ...s, difficulty: 'insane' },
      { ...s, cars: [] },
      { ...s, cars: s.cars.slice(0, 1) },
      { ...s, mode: 'time' },
      { ...s, cars: 'x' },
      { ...s, cars: [s.cars[0], { ...s.cars[1]!, lane: 0.5 }, s.cars[2], s.cars[3]] },
      withP(s, { lane: 0.1 }),
      { ...s, track: 'nope' },
      { ...s, laps: 4 },
      { ...s, phase: 'flying' },
      { ...s, phase: 'countdown', countdown: 0 },
      { ...s, countdown: 5 },
      { ...s, tick: -1 },
      withP(s, { car: 'tank' }),
      withP(s, { x: Number.NaN }),
      withP(s, { x: 1e9 }),
      withP(s, { nextGate: 99 }),
      withP(s, { lapEnds: [1] }),
      { ...s, phase: 'finished' },
      { ...s, cars: [null, ...s.cars.slice(1)] },
      withP(s, { h: 5 }),
      withP(s, { vx: 101 }),
      withP(s, { vy: -101 }),
      withP(s, { w: 1000 }),
      withP(s, { lapEnds: 'x' }),
      withP({ ...s, tick: 100 }, { lapEnds: [10, 20, 30, 40, 50, 60], lap: 6 }),
      withP({ ...s, tick: 100, phase: 'running' }, { lapEnds: [10], lap: 1 }),
      withP({ ...s, tick: 100, phase: 'running' }, { lapEnds: [10, 5], lap: 3 }),
      { ...s, autoThrottle: 'yes' },
      { ...s, autoThrottle: undefined }
    ];
    for (const b of bad) expect(isValidState(b)).toBe(false);
  });
});
