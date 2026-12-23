import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { autopilot, curvatureAt } from '../src/ai';
import { CAR_IDS, carSpec } from '../src/cars';
import { NO_INPUT, type DriveInput } from '../src/physics';
import { ENVIRONMENTS } from '../src/environments';
import { COUNTDOWN_TICKS, environmentOf, isValidState, lapTimes, MAX_TICKS, newRace, startCountdown, step, trackById, TRACKS, type RaceState } from '../src/rules';
import { compileTrack, nearestSample } from '../src/track';

const toGo = (s: RaceState): RaceState => {
  let r = startCountdown(s);
  for (let i = 0; i < COUNTDOWN_TICKS; i++) r = step(r, NO_INPUT);
  return r;
};

const drive = (s: RaceState, ticks: number, input?: (s: RaceState) => DriveInput): RaceState => {
  let r = s;
  for (let i = 0; i < ticks && r.phase !== 'finished'; i++) {
    const track = trackById(r.track);
    r = step(r, input ? input(r) : autopilot(r.player, carSpec(r.player.car), track));
  }
  return r;
};

describe('tracks', () => {
  it('compile with walls at half the width from the centreline and gates across the road', () => {
    for (const def of TRACKS) {
      const t = compileTrack(def);
      expect(t.walls.length).toBe(t.centre.length * 2);
      expect(t.gates.length).toBe(def.gates);
      t.centre.forEach((c, i) => {
        const l = t.left[i] as readonly [number, number];
        expect(Math.hypot(l[0] - c[0], l[1] - c[1])).toBeCloseTo(def.width / 2, 9);
      });
      // Start lies on the road, behind gate 0.
      expect(nearestSample(t, t.start.x, t.start.y)).not.toBe(-1);
    }
  });

  it('have no corner tighter than 0.75 × the width, so offset walls never fold over themselves', () => {
    for (const def of TRACKS) {
      const t = compileTrack(def);
      t.centre.forEach((_, i) => expect(1 / curvatureAt(t, i, 1)).toBeGreaterThan(def.width * 0.75));
    }
  });

  it('keep every wall point at least half a width from all of the centreline (no other part of the track runs through a wall)', () => {
    for (const def of TRACKS) {
      const t = compileTrack(def);
      for (const p of [...t.left, ...t.right]) {
        for (const c of t.centre) expect(Math.hypot(p[0] - c[0], p[1] - c[1])).toBeGreaterThan((def.width / 2) * 0.95);
      }
    }
  });
});

describe('race flow', () => {
  it('starts ready, ignores input until the countdown has run, then starts the clock at 0', () => {
    const s = newRace({ seed: 1 });
    expect(s.phase).toBe('ready');
    expect(step(s, { steer: 0, throttle: 1, brake: 0 })).toBe(s);
    const c = startCountdown(s);
    expect(c.phase).toBe('countdown');
    expect(startCountdown(c)).toBe(c);
    const moved = step(c, { steer: 0, throttle: 1, brake: 0 });
    expect(moved.player).toEqual(c.player);
    const go = toGo(s);
    expect(go.phase).toBe('running');
    expect(go.tick).toBe(0);
  });

  it('completes the chosen number of laps with the autopilot and records increasing lap ends (all cars: balance.slow)', () => {
    const r = drive(toGo(newRace({ seed: 2, car: CAR_IDS[0], laps: 3 })), 60 * 180);
    expect(r.phase).toBe('finished');
    expect(r.lapEnds.length).toBe(3);
    expect(lapTimes(r).every((t) => t > 60)).toBe(true);
    expect(r.lapEnds[2]).toBe(r.tick);
    expect(isValidState(r)).toBe(true);
    // Finished races ignore further input.
    expect(step(r, { steer: 1, throttle: 1, brake: 0 })).toBe(r);
  });

  it('cannot skip gates: reversing over the line and back does not count a lap', () => {
    let r = toGo(newRace({ seed: 3, laps: 3 }));
    r = drive(r, 40, () => ({ steer: 0, throttle: 1, brake: 0 }));
    expect(r.player.lap).toBe(1);
    expect(r.player.nextGate).toBe(1);
    r = drive(r, 240, () => ({ steer: 0, throttle: 0, brake: 1 }));
    r = drive(r, 120, () => ({ steer: 0, throttle: 1, brake: 0 }));
    expect(r.player.lap).toBe(1);
    expect(r.lapEnds).toEqual([]);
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
        const c = t.centre[nearestSample(t, r.player.x, r.player.y)] as readonly [number, number];
        expect(Math.hypot(c[0] - r.player.x, c[1] - r.player.y)).toBeLessThan(t.width / 2);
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
      { ...s, v: 2 },
      { ...s, track: 'nope' },
      { ...s, laps: 4 },
      { ...s, phase: 'flying' },
      { ...s, phase: 'countdown', countdown: 0 },
      { ...s, countdown: 5 },
      { ...s, tick: -1 },
      { ...s, player: { ...s.player, car: 'tank' } },
      { ...s, player: { ...s.player, x: Number.NaN } },
      { ...s, player: { ...s.player, x: 1e9 } },
      { ...s, player: { ...s.player, nextGate: 99 } },
      { ...s, lapEnds: [1] },
      { ...s, phase: 'finished' },
      { ...s, player: null },
      { ...s, player: { ...s.player, h: 5 } },
      { ...s, player: { ...s.player, vx: 101 } },
      { ...s, player: { ...s.player, vy: -101 } },
      { ...s, player: { ...s.player, w: 1000 } },
      { ...s, lapEnds: 'x' },
      { ...s, tick: 100, lapEnds: [10, 20, 30, 40, 50, 60], player: { ...s.player, lap: 6 } },
      { ...s, tick: 100, phase: 'running', lapEnds: [10], player: { ...s.player, lap: 1 } },
      { ...s, tick: 100, phase: 'running', lapEnds: [10, 5], player: { ...s.player, lap: 3 } },
      { ...s, autoThrottle: 'yes' },
      { ...s, autoThrottle: undefined }
    ];
    for (const b of bad) expect(isValidState(b)).toBe(false);
  });
});
