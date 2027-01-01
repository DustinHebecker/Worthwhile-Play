import { describe, expect, it, vi } from 'vitest';
import fc from 'fast-check';
import { autopilot, SKILLS } from '../src/ai';
import { carSpec } from '../src/cars';
import { collideCars, DT, moveAll, NO_INPUT, type CarBody } from '../src/physics';
import { COUNTDOWN_TICKS, cruise, gridSlot, hasFinished, isValidState, MAX_LANE, migrateState, newRace, playerPlace, progress, RACE_TRACK_IDS, standings, startCountdown, step, trackById, type RaceState } from '../src/rules';
import { nearestSample } from '../src/track';

// Compiles every track there is: seconds here, far more under mutation instrumentation (ADR 0021).
vi.setConfig({ testTimeout: 120_000 });

const body = (o: Partial<CarBody>): CarBody => ({ x: 0, y: 0, h: 0, vx: 0, vy: 0, w: 0, ...o });
const toGo = (s: RaceState): RaceState => {
  let r = startCountdown(s);
  for (let i = 0; i < COUNTDOWN_TICKS; i++) r = step(r, NO_INPUT);
  return r;
};

describe('car-to-car contact', () => {
  it('pushes overlapping cars apart to exactly touching and conserves momentum', () => {
    const a = body({ x: 0, vx: 3 });
    const b = body({ x: 0.2, vx: -1 });
    expect(collideCars(a, 0.15, b, 0.15)).toBe(true);
    expect(b.x - a.x).toBeCloseTo(0.3, 12);
    expect(a.vx + b.vx).toBeCloseTo(2, 12);
    // Closing speed 4 → separating speed 4 × restitution 0.3.
    expect(b.vx - a.vx).toBeCloseTo(1.2, 12);
  });

  it('leaves separating or distant cars alone', () => {
    const a = body({ x: 0, vx: -1 });
    const b = body({ x: 0.2, vx: 1 });
    expect(collideCars(a, 0.15, b, 0.15)).toBe(true);
    expect([a.vx, b.vx]).toEqual([-1, 1]);
    const c = body({ x: 0 });
    const d = body({ x: 0.31, vx: -5 });
    expect(collideCars(c, 0.15, d, 0.15)).toBe(false);
    expect(d.vx).toBe(-5);
    const e = body({ y: 0 });
    const f = body({ y: 0.1, vy: -2 });
    collideCars(e, 0.15, f, 0.15);
    expect(f.y - e.y).toBeCloseTo(0.3, 12);
    expect(e.x).toBe(0);
  });

  it('pushes along the line between the centres, wherever the cars are', () => {
    const a = body({ x: 2, y: 3 });
    const b = body({ x: 2.1, y: 3.1 });
    collideCars(a, 0.15, b, 0.15);
    expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeCloseTo(0.3, 12);
    // Symmetric push, along the diagonal.
    expect(a.x + b.x).toBeCloseTo(4.1, 12);
    expect(a.y + b.y).toBeCloseTo(6.1, 12);
    expect(b.x - a.x).toBeCloseTo(b.y - a.y, 12);
  });

  it('separates cars standing exactly on top of each other', () => {
    const a = body({});
    const b = body({});
    collideCars(a, 0.15, b, 0.15);
    expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeCloseTo(0.3, 12);
  });

  it('never lets two cars pass through each other head-on, at any speed (property)', () => {
    fc.assert(
      fc.property(fc.double({ min: 1, max: 20, noNaN: true }), fc.double({ min: 1, max: 20, noNaN: true }), fc.double({ min: -0.1, max: 0.1, noNaN: true }), (va, vb, dy) => {
        const a = body({ x: -1, vx: va });
        const b = body({ x: 1, y: dy, vx: -vb });
        for (let i = 0; i < 60; i++) moveAll([a, b], [0.15, 0.15], [], DT);
        expect(a.x).toBeLessThan(b.x);
        expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeGreaterThan(0.3 - 1e-6);
      })
    );
  });
});

describe('starting grid', () => {
  it('puts every car on the road, facing the line, without overlaps, the player in the middle of the field', () => {
    const track = trackById(newRace({ seed: 1 }).track);
    for (const n of [2, 3, 4]) {
      const r = newRace({ seed: 7, opponents: n - 1 });
      expect(r.cars).toHaveLength(n);
      r.cars.forEach((c, i) => {
        const near = track.centre[nearestSample(track, c.x, c.y)]!;
        expect(Math.hypot(near[0] - c.x, near[1] - c.y)).toBeLessThan(track.width / 2 - carSpec(c.car).radius);
        for (let j = i + 1; j < n; j++) {
          const o = r.cars[j]!;
          expect(Math.hypot(o.x - c.x, o.y - c.y)).toBeGreaterThan(carSpec(c.car).radius + carSpec(o.car).radius);
        }
      });
      // The player's grid slot is ⌊n/2⌋.
      const slot = gridSlot(track, Math.floor(n / 2), n);
      expect([r.cars[0]!.x, r.cars[0]!.y]).toEqual([slot.x, slot.y]);
    }
    // Front row is closer to the line than the second row.
    const front = gridSlot(track, 0, 4);
    const back = gridSlot(track, 2, 4);
    expect(front.x).toBeGreaterThan(back.x);
    expect(gridSlot(track, 0, 1)).toEqual({ x: track.start.x, y: track.start.y, h: Math.atan2(track.start.dy, track.start.dx) });
  });

  it('draws computer cars and their lines from the seed (deterministic, within bounds), the player keeps the centre line', () => {
    const a = newRace({ seed: 11 });
    expect(newRace({ seed: 11 })).toEqual(a);
    expect(a.cars[0]!.lane).toBe(0);
    for (const c of a.cars.slice(1)) expect(Math.abs(c.lane)).toBeLessThanOrEqual(MAX_LANE);
    const lanes = new Set<number>();
    const models = new Set<string>();
    for (let seed = 0; seed < 30; seed++) for (const c of newRace({ seed }).cars.slice(1)) {
      lanes.add(c.lane);
      models.add(c.car);
    }
    expect(lanes.size).toBeGreaterThan(20);
    expect(models).toEqual(new Set(['buggy', 'racer', 'truck']));
  });

  it('a computer driver aims at its own line: a positive lane steers to the left of the centre line, a negative one to the right', () => {
    const track = trackById('kids-room-1');
    const c = track.centre[10]!;
    const t = track.tangent[10]!;
    const car = { x: c[0], y: c[1], h: Math.atan2(t[1], t[0]), vx: 0, vy: 0, w: 0 };
    const centre = autopilot(car, carSpec('buggy'), track, SKILLS.medium, 0).steer;
    expect(autopilot(car, carSpec('buggy'), track, SKILLS.medium, 0.15).steer).toBeLessThan(centre - 0.1);
    expect(autopilot(car, carSpec('buggy'), track, SKILLS.medium, -0.15).steer).toBeGreaterThan(centre + 0.1);
  });

  it('has no computer cars in a time trial, and 1–3 in a race', () => {
    expect(newRace({ seed: 1, mode: 'time', opponents: 3 }).cars).toHaveLength(1);
    expect(newRace({ seed: 1, opponents: 1 }).cars).toHaveLength(2);
    expect(newRace({ seed: 1, opponents: 5 }).cars).toHaveLength(4);
    expect(newRace({ seed: 1 }).mode).toBe('race');
    expect(newRace({ seed: 1, difficulty: 'hard' }).difficulty).toBe('hard');
  });
});

describe('standings', () => {
  it('ranks finished cars by finishing tick, then the rest by progress; ties keep the grid order', () => {
    const s = newRace({ seed: 2, laps: 3 });
    const at = (i: number, patch: object) => ({ ...s.cars[i]!, ...patch });
    const r: RaceState = {
      ...s,
      phase: 'running',
      tick: 3000,
      cars: [at(0, { lap: 2, nextGate: 5, lapEnds: [900] }), at(1, { lap: 4, nextGate: 1, lapEnds: [700, 1400, 2100] }), at(2, { lap: 4, nextGate: 1, lapEnds: [650, 1300, 2000] }), at(3, { lap: 2, nextGate: 3, lapEnds: [950] })]
    };
    expect(hasFinished(r, r.cars[1]!)).toBe(true);
    expect(standings(r)).toEqual([2, 1, 0, 3]);
    expect(playerPlace(r)).toBe(3);
    // On the grid: front row first (cars 1 and 2), then the player in the second row beside car 3.
    const grid = newRace({ seed: 2 });
    expect(standings(grid).slice(0, 2)).toEqual([1, 2]);
    expect(playerPlace(grid)).toBe(3);
    expect(standings(newRace({ seed: 2, mode: 'time' }))).toEqual([0]);
  });

  it('progress counts gates and grows while a computer car drives on', () => {
    let r = toGo(newRace({ seed: 3 }));
    // Behind the line: negative, less than a tenth of a lap.
    expect(progress(r, 1)).toBeLessThan(0);
    expect(progress(r, 1)).toBeGreaterThan(-0.1);
    let last = -1;
    for (let i = 0; i < 600; i++) {
      r = step(r, NO_INPUT);
      if (i % 60 === 59) {
        const p = progress(r, 1);
        expect(p).toBeGreaterThan(last);
        last = p;
      }
    }
    const c = r.cars[1]!;
    expect(Math.floor(progress(r, 1))).toBe((c.lap - 1) * 12 + (c.nextGate === 0 ? 12 : c.nextGate));
    expect(progress(r, 9)).toBe(0);
  });
});

describe('race steps', () => {
  it('keeps every state valid and every car on the road under random player input (property)', () => {
    fc.assert(
      fc.property(fc.array(fc.record({ steer: fc.double({ min: -1, max: 1, noNaN: true }), throttle: fc.double({ min: 0, max: 1, noNaN: true }), brake: fc.double({ min: 0, max: 1, noNaN: true }) }), { maxLength: 400 }), (inputs) => {
        let r = toGo(newRace({ seed: 13, difficulty: 'hard' }));
        const track = trackById(r.track);
        for (const i of inputs) r = step(r, i);
        expect(isValidState(r)).toBe(true);
        for (const c of r.cars) {
          const near = track.centre[nearestSample(track, c.x, c.y)]!;
          expect(Math.hypot(near[0] - c.x, near[1] - c.y)).toBeLessThan(track.width / 2);
        }
        for (let i = 0; i < r.cars.length; i++) for (let j = i + 1; j < r.cars.length; j++) {
          const a = r.cars[i]!;
          const b = r.cars[j]!;
          expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(carSpec(a.car).radius + carSpec(b.car).radius - 0.02);
        }
      }),
      { numRuns: 15 }
    );
  });

  it('ends the race when the player finishes, even if computer cars are still racing', () => {
    const s = toGo(newRace({ seed: 4, laps: 3 }));
    const track = trackById(s.track);
    const r: RaceState = { ...s, tick: 2000, cars: [{ ...s.cars[0]!, lap: 3, nextGate: 0, lapEnds: [600, 1300], x: track.start.x, y: track.start.y, vx: track.start.dx * 5, vy: track.start.dy * 5 }, ...s.cars.slice(1)] };
    let e = r;
    for (let i = 0; i < 30 && e.phase === 'running'; i++) e = step(e, NO_INPUT);
    expect(e.phase).toBe('finished');
    expect(e.cars[0]!.lapEnds).toHaveLength(3);
    expect(e.cars.slice(1).every((c) => !hasFinished(e, c))).toBe(true);
    expect(playerPlace(e)).toBe(1);
  });
});

describe('migrateState', () => {
  const v1 = {
    v: 1,
    seed: 5,
    track: 'kids-room-1',
    laps: 3,
    phase: 'running',
    countdown: 0,
    tick: 400,
    player: { car: 'racer', x: 4, y: 1.05, h: 0, vx: 3, vy: 0, w: 0, nextGate: 4, lap: 1 },
    lapEnds: [],
    autoThrottle: true
  };

  it('turns an R1 save into a time trial with the same car, place on the track and laps', () => {
    const m = migrateState(v1, 1)!;
    expect(isValidState(m)).toBe(true);
    expect(m.mode).toBe('time');
    expect(m.cars).toHaveLength(1);
    expect(m.cars[0]).toMatchObject({ car: 'racer', x: 4, nextGate: 4, lap: 1, lapEnds: [], lane: 0 });
    expect([m.tick, m.laps, m.autoThrottle, m.phase]).toEqual([400, 3, true, 'running']);
    // It keeps the R1 layout of the track, whose gates its progress refers to.
    expect(m.track).toBe('kids-room-1-r1');
  });

  it('keeps the R1 layout exactly: same geometry, start/finish line where R1 had it, never offered for new races', () => {
    const r1 = trackById('kids-room-1-r1');
    const now = trackById('kids-room-1');
    expect(r1.centre.length).toBe(now.centre.length);
    // Same ring of samples, rotated by 4 control points × 4 samples.
    expect(r1.centre[16]![0]).toBeCloseTo(now.centre[0]![0], 9);
    expect(r1.centre[16]![1]).toBeCloseTo(now.centre[0]![1], 9);
    expect(r1.start.x).toBeLessThan(now.start.x - 1.5);
    expect(RACE_TRACK_IDS).toEqual(['kids-room-4', 'garden-6', 'bathroom-4', 'building-site-4', 'street-4', 'attic-4', 'field-6', 'factory-4', 'tree-house-5', 'car-park-5', 'skate-park-5', 'kitchen-4']);
    expect(newRace({ seed: 1, track: 'kids-room-1-r1' }).track).toBe('kids-room-4');
  });

  it('counts the next lap of a migrated R1 race at the R1 line (no lap lost or added)', () => {
    const t = trackById('kids-room-1-r1');
    const m = migrateState({ ...v1, tick: 1300, lapEnds: [600, 1200], player: { ...v1.player, x: t.start.x, y: t.start.y, vx: 5, lap: 3, nextGate: 0 } }, 1)!;
    let r = m;
    for (let i = 0; i < 30 && r.phase === 'running'; i++) r = step(r, NO_INPUT);
    expect(r.phase).toBe('finished');
    expect(r.cars[0]!.lapEnds).toHaveLength(3);
  });

  it('covers every v1 phase: ready, countdown, mid-race, finished, and ended by the time cap', () => {
    const states = [
      { ...v1, phase: 'ready', tick: 0, player: { ...v1.player, x: 3.31, nextGate: 0, lap: 0, vx: 0 } },
      { ...v1, phase: 'countdown', countdown: 90, tick: 0, player: { ...v1.player, x: 3.31, nextGate: 0, lap: 0, vx: 0 } },
      { ...v1, phase: 'running', tick: 1300, lapEnds: [600, 1200], player: { ...v1.player, lap: 3, nextGate: 7 } },
      { ...v1, phase: 'finished', tick: 1800, lapEnds: [600, 1200, 1800], player: { ...v1.player, lap: 4, nextGate: 1 } },
      { ...v1, phase: 'finished', tick: 216000, lapEnds: [600], player: { ...v1.player, lap: 2, nextGate: 3 } }
    ];
    for (const old of states) {
      const m = migrateState(old, 1);
      expect(m, old.phase).toBeDefined();
      expect(isValidState(m)).toBe(true);
      expect([m!.phase, m!.tick, m!.countdown]).toEqual([old.phase, old.tick, old.countdown]);
      expect(m!.cars[0]!.lapEnds).toEqual(old.lapEnds);
      expect(m!.cars[0]!.lap).toBe(old.player.lap);
      // A migrated race continues like a time trial: stepping it keeps it valid.
      expect(isValidState(step(m!, NO_INPUT))).toBe(true);
    }
  });

  it('rejects other versions and broken saves without throwing', () => {
    expect(migrateState(v1, 2)).toBeUndefined();
    expect(migrateState(null, 1)).toBeUndefined();
    expect(migrateState({ ...v1, player: 'x' }, 1)).toBeUndefined();
    expect(migrateState({ ...v1, laps: 4 }, 1)).toBeUndefined();
    expect(migrateState({ ...v1, lapEnds: [1] }, 1)).toBeUndefined();
  });
});

describe('after the finish', () => {
  /** A race whose player is about to cross the line for the last time at full speed; the others are a lap behind on the grid. */
  const atTheLine = (track: string, mode: 'race' | 'time'): RaceState => {
    const { start } = trackById(track);
    const s = newRace({ seed: 2, track, laps: 3, opponents: 3, mode, pickups: 'off' });
    const h = Math.atan2(start.dy, start.dx);
    return {
      ...s,
      phase: 'running',
      tick: 3000,
      cars: s.cars.map((c, i) => ({ ...c, ...(i ? {} : { x: start.x, y: start.y, h, vx: start.dx * 5, vy: start.dy * 5 }), lap: i ? 2 : 3, nextGate: 0, lapEnds: i ? [900] : [900, 1900] }))
    };
  };
  const finishFrom = (from: RaceState): RaceState => {
    let r = from;
    for (let i = 0; i < 60 && r.phase === 'running'; i++) r = step(r, { ...NO_INPUT, throttle: 1 });
    expect(r.phase).toBe('finished');
    return r;
  };

  it("the player's car rolls on calmly on every track: no hard stop, no bump, still rolling after 20 seconds", () => {
    for (const id of RACE_TRACK_IDS) {
      let r = finishFrom(atTheLine(id, 'time'));
      let hardest = 0;
      for (let i = 0; i < 60 * 20; i++) {
        const was = r.cars[0]!;
        r = cruise(r);
        // Up the front of a loop it loses speed to its own weight.
        if (was.loop) continue;
        hardest = Math.max(hardest, Math.hypot(was.vx, was.vy) - Math.hypot(r.cars[0]!.vx, r.cars[0]!.vy));
      }
      // In m/s per tick: 0.15 is 9 m/s², three quarters of full braking.
      expect(hardest, id).toBeLessThan(0.15);
      expect(Math.hypot(r.cars[0]!.vx, r.cars[0]!.vy), id).toBeGreaterThan(1);
    }
  });

  it('the others finish their race, the result at the line stands, and nothing rolls on before the finish', () => {
    const before = atTheLine(RACE_TRACK_IDS[0]!, 'race');
    expect(cruise(before)).toBe(before);
    const end = finishFrom(before);
    const frozen = JSON.stringify(end);
    expect(step(end, NO_INPUT)).toBe(end);
    let r = end;
    for (let i = 0; i < 60 * 20; i++) r = cruise(r);
    expect(JSON.stringify(end)).toBe(frozen);
    expect(r.phase).toBe('finished');
    expect(r.cars[0]!.lapEnds).toEqual(end.cars[0]!.lapEnds);
    expect(standings(r)[0]).toBe(0);
    for (const c of r.cars.slice(1)) expect(c.lapEnds.length).toBeGreaterThan(1);
  });
});
