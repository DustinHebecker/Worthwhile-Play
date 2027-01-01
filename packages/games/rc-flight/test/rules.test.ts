import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { hullPoints } from '../src/contact';
import { add, axesOf, length, type Vec3 } from '../src/math';
import { ASSISTS, DT, NO_STICKS } from '../src/physics';
import { clearance, floorAt, nearest, overWater, wayFree, windAt } from '../src/place';
import { bridges, CROSSINGS, riverAt } from '../src/places/bridges';
import { classOf, PLANE_IDS, planeOf, type PlaneId } from '../src/planes';
import { COUNTDOWN, endFlight, HOLD, heightOf, isValidState, launch, newFlight, placeOf, step, TUMBLE, type FlightState } from '../src/rules';
import { distanceTo } from '../src/solids';
import { aloft, angles, CRUISE, run, thrown } from './fly';

describe('a flight', () => {
  it('waits in the hand, counts down, is thrown', () => {
    const s = newFlight({ seed: 5 });
    expect(s).toMatchObject({ phase: 'ready', timer: 0, tick: 0, assist: 'steady', mishaps: 0 });
    expect(step(s, CRUISE)).toBe(s);
    let h = launch(s);
    expect(h).toMatchObject({ phase: 'held', timer: COUNTDOWN });
    expect(launch(h)).toBe(h);
    for (let i = 0; i < COUNTDOWN - 1; i++) h = step(h, CRUISE);
    expect(h).toMatchObject({ phase: 'held', timer: 1, tick: 0 });
    h = step(h, CRUISE);
    expect(h).toMatchObject({ phase: 'flying', timer: 0 });
    expect(length(h.body.v)).toBeCloseTo(11, 9);
  });
  it('ends when the player ends it', () => {
    const s = endFlight(run(thrown(), 1));
    expect(s.phase).toBe('finished');
    expect(endFlight(s)).toBe(s);
    expect(step(s, CRUISE)).toBe(s);
  });
  it('takes the same sticks the same way, and junk as nothing', () => {
    const play = () => run(thrown('manual', 8), 3, (t) => ({ roll: Math.sin(t * 3), pitch: 0.2 }));
    expect(play()).toEqual(play());
    expect(step(aloft(), { roll: NaN, pitch: Infinity, yaw: NaN, throttle: NaN })).toEqual(step(aloft(), { ...NO_STICKS, throttle: aloft().throttle }));
  });
});

describe('the clock', () => {
  it('starts with the throw and runs on through mishaps', () => {
    let s = launch(newFlight({ seed: 1, mode: 'timed', assist: 'manual' }), 10);
    while (s.phase === 'held') s = step(s, CRUISE);
    expect(s.clock).toBe(0);
    s = run(s, 1);
    expect(s).toMatchObject({ clock: 60, tick: 60 });
    s = { ...s, body: aloft({ p: [-40, -52, 12], pitch: -1.2 }).body };
    while (s.phase === 'flying') s = step(s, CRUISE);
    const { clock, tick } = s;
    s = run(s, 1);
    expect(s).toMatchObject({ phase: 'tumble', clock: clock + 60, tick });
    s = run(s, 1);
    expect(s).toMatchObject({ phase: 'held', clock: clock + 120, tick });
  });
  it('is noted at each gate, in timed flights only', () => {
    const g = placeOf('bridges').course[0]!;
    const before = aloft({ p: [g.p[0] - Math.cos(g.h) * 3, g.p[1] - Math.sin(g.h) * 3, g.p[2]], h: g.h });
    const s = run({ ...before, mode: 'timed', clock: 100 }, 1);
    expect(s.gates).toHaveLength(1);
    expect(s.gates[0]).toBeGreaterThan(110);
    expect(s.gates[0]).toBeLessThan(125);
    expect(s.phase).toBe('flying');
    expect(run(before, 1).gates).toEqual([]);
  });
});

describe('without touching anything', () => {
  it('nobody crashes in the first seconds after the throw', () => {
    for (const [a, seconds] of [['steady', 10], ['helped', 10], ['manual', 6]] as const) for (const seed of [1, 2, 3, 77]) expect(run(thrown(a, seed), seconds).mishaps, `${a} ${seed}`).toBe(0);
  });
  it('steady and helped level out from a bank', () => {
    for (const assist of ['steady', 'helped'] as const) {
      const a = angles(run(aloft({ assist, bank: 1.1, pitch: -0.3 }), 4));
      expect(Math.abs(a.bank)).toBeLessThan(0.1);
      expect(Math.abs(a.pitch)).toBeLessThan(0.2);
    }
  });
  it('helped comes back from upside down', () => {
    expect(Math.abs(angles(run(aloft({ assist: 'helped', bank: 3 }), 4)).bank)).toBeLessThan(0.15);
  });
});

describe('helped', () => {
  it('flies a whole loop while the stick is pulled', () => {
    let s = aloft({ p: [-20, 0, 25], assist: 'helped', speed: 14 });
    let over = false;
    let done = false;
    for (let i = 0; i < 6 * 60 && !done; i++) {
      s = step(s, { ...CRUISE, throttle: 1, pitch: 1 });
      const a = angles(s);
      over ||= Math.abs(a.bank) > 2.8 && Math.abs(a.pitch) < 0.3;
      done = over && Math.abs(a.bank) < 0.3 && Math.abs(a.pitch) < 0.2;
    }
    expect(over).toBe(true);
    expect(done).toBe(true);
    expect(s.mishaps).toBe(0);
  });
});

describe('steep flight', () => {
  /** Nose straight up or down, then hands off. */
  const steep = (plane: PlaneId, pitch: number, z: number, speed: number): FlightState => ({ ...aloft({ p: [-20, 0, z], assist: 'helped', pitch, speed }), plane });
  const nose = (s: FlightState) => axesOf(s.body.q).f[2];
  it('"helped" holds a vertical climb: the aerobat as long as one likes, the others until they get slow', () => {
    const up = run(steep('aerobat', 1.35, 25, 14), 4, { throttle: 1 });
    expect(nose(up)).toBeGreaterThan(0.99);
    expect(up.body.v[2]).toBeGreaterThan(7);
    for (const plane of ['trainer', 'glider'] as const) {
      const start = steep(plane, 1.35, 25, 14);
      expect(nose(run(start, 0.7, { throttle: 1 })), plane).toBeGreaterThan(0.98);
      const later = run(start, 6, { throttle: 1 });
      expect(Math.abs(nose(later)), plane).toBeLessThan(0.5);
      expect(later.mishaps, plane).toBe(0);
    }
  });
  it('"helped" holds a vertical dive and pulls out before the water, from any height', () => {
    for (const plane of PLANE_IDS.filter((p) => classOf(p) === 'wings')) {
      expect(nose(run(steep(plane, -1.35, 70, 14), 1.2)), plane).toBeLessThan(-0.99);
      for (const z of [70, 55, 40, 30]) {
        let s = steep(plane, -1.45, z, 14);
        // Over the river, clear of the bridges.
        s = { ...s, body: { ...s.body, p: [-32, riverAt(-32), z] } };
        let low = z;
        // Until it flies level again; farther on stands a bridge.
        for (let i = 0; i < 300 && (i < 30 || Math.abs(nose(s)) > 0.15); i++) {
          s = step(s, CRUISE);
          low = Math.min(low, heightOf(s));
        }
        expect(s.mishaps, `${plane} from ${z}`).toBe(0);
        expect(low, `${plane} from ${z}`).toBeLessThan(z - 12);
        expect(Math.abs(nose(s)), `${plane} from ${z}`).toBeLessThan(0.15);
      }
    }
  });
  it('can be rolled while it climbs straight up', () => {
    const s = run(steep('aerobat', 1.4, 25, 15), 1.5, { throttle: 1, roll: 1 });
    expect(nose(s)).toBeGreaterThan(0.97);
    expect(s.body.w[0]).toBeGreaterThan(3);
  });
  it('"steady" climbs and dives at about fifty degrees with enough speed', () => {
    const climb = (s: FlightState) => Math.asin(s.body.v[2] / length(s.body.v));
    expect(climb(run({ ...aloft({ p: [-20, 0, 25], speed: 16 }), plane: 'aerobat' }, 1.5, { pitch: 1, throttle: 1 }))).toBeGreaterThan(0.75);
    expect(climb(run(aloft({ p: [-20, 0, 70] }), 1.5, { pitch: -1 }))).toBeLessThan(-0.75);
  });
});

describe('steady', () => {
  it('flies bends by bank, holds height and returns to level', () => {
    const right = run(aloft({ p: [-20, 0, 32] }), 3, { roll: 1 });
    expect(angles(right).bank).toBeGreaterThan(1);
    expect(angles(right).bank).toBeLessThan(1.2);
    expect(Math.abs(right.body.p[2] - 32)).toBeLessThan(1.5);
    expect(angles(run(aloft(), 1, { roll: 0.5 })).heading).toBeLessThan(-0.1);
    expect(angles(run(aloft(), 1, { roll: -0.5 })).heading).toBeGreaterThan(0.1);
  });
  it('climbs and dives with the stick but not into the ground', () => {
    expect(run(aloft(), 2, { pitch: 1 }).body.p[2]).toBeGreaterThan(35);
    expect(run(aloft(), 1.5, { pitch: -1 }).body.p[2]).toBeLessThan(27);
    const low = run(aloft({ p: [-60, 0, 8], h: 0.1 }), 4, { pitch: -1 });
    expect(low.mishaps).toBe(0);
    expect(heightOf(low)).toBeGreaterThan(0.3);
  });
  it('does not stall at full climb', () => {
    expect(length(run(aloft({ p: [-20, 0, 15] }), 5, { pitch: 1 }).body.v)).toBeGreaterThan(6.4);
  });
});

describe('ground', () => {
  const landing = () => run(aloft({ p: [-55, -52, 12], h: 0 }), 9, { throttle: 0 });
  it('lands softly with the motor off and stands still', () => {
    const s = landing();
    expect(s).toMatchObject({ mishaps: 0, landings: 1, ground: true, phase: 'flying' });
    expect(length(s.body.v)).toBeLessThan(0.05);
    expect(heightOf(s)).toBeCloseTo(0, 6);
    expect(Math.abs(angles(s).bank)).toBeLessThan(0.02);
  });
  it('takes off again under power', () => {
    const s = run(landing(), 6, { throttle: 1, pitch: 0.6 });
    expect(s.ground).toBe(false);
    expect(heightOf(s)).toBeGreaterThan(1);
  });
  it('a dive ends in a harmless tumble, then the flight goes on', () => {
    let s = aloft({ p: [-40, -52, 13], pitch: -1.2, assist: 'manual' });
    while (s.phase === 'flying') s = step(s, CRUISE);
    expect(s).toMatchObject({ phase: 'tumble', timer: TUMBLE, mishaps: 1, lastCrash: 'ground' });
    for (let i = 0; i < TUMBLE; i++) s = step(s, CRUISE);
    expect(s).toMatchObject({ phase: 'held', timer: HOLD });
    expect(run(s, 3).phase).toBe('flying');
  });
  it('water counts as a splash', () => {
    let s = aloft({ p: [-30, riverAt(-30), 5], pitch: -1.2, assist: 'manual' });
    while (s.phase === 'flying') s = step(s, CRUISE);
    expect(s.lastCrash).toBe('water');
  });
});

describe('setting back', () => {
  it('starts where the way was free a moment ago', () => {
    // Along the river towards the stone bridge's pier.
    let s = aloft({ p: [-20, riverAt(CROSSINGS.stone) + 8, 6], h: Math.PI });
    let flown = 0;
    while (s.phase === 'flying' && flown++ < 900) s = step(s, CRUISE);
    expect(s.lastCrash).toBe('thing');
    const spots = s.spots;
    expect(spots.length).toBeGreaterThan(0);
    for (let i = 0; i < TUMBLE; i++) s = step(s, CRUISE);
    expect(s.body.p).toEqual(spots[0]!.p);
    expect(s.spots).toEqual([]);
  });
  it('goes back to the field after a second crash in a row', () => {
    let s: FlightState = { ...aloft({ p: [-40, -52, 12], pitch: -1.2, assist: 'manual' }), since: 30, spots: [{ p: [0, 0, 30], h: 1 }] };
    while (s.phase !== 'held') s = step(s, CRUISE);
    expect(s.body.p).toEqual(placeOf('bridges').start.p);
  });
});

describe('edge of the area', () => {
  it('turns the aircraft back whatever the player does', () => {
    const [X, Y] = bridges.half;
    for (const [p, h] of [[[X - 3, 30, 22], 0], [[3 - X, 30, 22], Math.PI], [[20, Y - 3, 24], 1.57], [[0, 0, bridges.ceiling - 2], 0]] as const) {
      let s = aloft({ p: p as Vec3, h, assist: 'manual' });
      let was = false;
      for (let i = 0; i < 60 * 25 && !(was && !s.returning); i++) {
        s = step(s, { ...CRUISE, pitch: p[2] > 40 && !was ? 0.5 : 0 });
        was ||= s.returning;
      }
      expect(was).toBe(true);
      expect(s.returning).toBe(false);
      expect(s.mishaps).toBe(0);
    }
  });
});

describe('bridges', () => {
  const free = (from: Vec3, dir: Vec3, far: number) => wayFree(bridges, from, dir, far, 0.75);
  it('can be flown under, through and between', () => {
    for (const d of [-16, 0, 16]) expect(free([CROSSINGS.stone - 6, riverAt(CROSSINGS.stone) + d, d ? 7 : 5], [1, 0, 0], 12), `arch ${d}`).toBe(true);
    expect(free([CROSSINGS.truss, riverAt(CROSSINGS.truss) - 45, 14.5], [0, 1, 0], 90)).toBe(true);
    expect(free([CROSSINGS.suspension - 6, riverAt(CROSSINGS.suspension), 6], [1, 0, 0], 12)).toBe(true);
    expect(free([CROSSINGS.suspension, riverAt(CROSSINGS.suspension) - 13, 15], [0, 1, 0], 26)).toBe(true);
  });
  it('are solid', () => {
    expect(free([CROSSINGS.stone - 6, riverAt(CROSSINGS.stone) + 8, 5], [1, 0, 0], 12)).toBe(false);
    expect(nearest(bridges, [CROSSINGS.suspension, riverAt(CROSSINGS.suspension), 11])!.d).toBeLessThan(0);
  });
  it('leave the throw free, and the pilot stands on dry ground', () => {
    const { p, h } = bridges.start;
    expect(free(p, [Math.cos(h) * 0.95, Math.sin(h) * 0.95, 0.31], 30)).toBe(true);
    expect(overWater(bridges, ...bridges.pilot)).toBe(false);
    expect(floorAt(bridges, -20, riverAt(-20))).toBe(0);
  });
  it('have trees that stand on the ground and clear of the crossings', () => {
    const crowns = bridges.things.filter((t) => t.draw);
    expect(crowns.length).toBeGreaterThan(70);
    for (const c of crowns) if (c.solid.kind === 'ball') for (const x of Object.values(CROSSINGS)) expect(Math.abs(c.solid.at[0] - x) - c.solid.r).toBeGreaterThan(5);
  });
  it('have no tree in a building', () => {
    const walls = bridges.things.filter((t) => !t.draw && !t.soft && (t.solid.kind === 'box' || t.solid.kind === 'gable'));
    for (const t of bridges.things) if (t.draw && t.solid.kind === 'ball') for (const w of walls) expect(distanceTo(w.solid, t.solid.at) - t.solid.r, `${t.solid.at.join()} ${w.look}`).toBeGreaterThan(-0.01);
  });
  it('have wind that is weaker at the ground and never stronger than announced', () => {
    for (let t = 0; t < 60; t += 0.7) {
      const [low, high] = [windAt(bridges, [-46, -52, floorAt(bridges, -46, -52)], t, 9), windAt(bridges, [-46, -52, 30], t, 9)];
      expect(length(low)).toBeLessThan(length(high));
      expect(length(high)).toBeLessThan(length(bridges.wind) + bridges.gust * 1.3);
    }
    expect(windAt(bridges, [0, 0, 30], 5, 1)).not.toEqual(windAt(bridges, [0, 0, 30], 5, 2));
  });
});

describe('any input', () => {
  const axis = fc.double({ min: -1, max: 1, noNaN: true });
  const leg = fc.record({ roll: axis, pitch: axis, yaw: axis, throttle: fc.double({ min: 0, max: 1, noNaN: true }) });
  it('keeps the flight valid, inside the area and out of solid things', () => {
    const spec = planeOf('trainer');
    fc.assert(
      fc.property(fc.constantFrom(...ASSISTS), fc.nat(1000), fc.array(leg, { minLength: 4, maxLength: 9 }), (assist, seed, legs) => {
        let s = thrown(assist, seed);
        for (const l of legs)
          for (let i = 0; i < 90; i++) {
            s = step(s, l);
            if (s.phase === 'flying') for (const o of hullPoints(spec, s.body)) expect(nearest(bridges, add(s.body.p, o), s.clock * DT)?.d ?? 1).toBeGreaterThan(-0.12);
          }
        expect(isValidState(JSON.parse(JSON.stringify(s)))).toBe(true);
        expect(Math.abs(s.body.p[0])).toBeLessThan(bridges.half[0] + 40);
        expect(clearance(bridges, s.body.p, s.clock * DT)).toBeGreaterThan(-0.2);
      }),
      // This one flies where the train stood when the clock began. Values a hair off zero count: a stick that is touched, a motor that runs.
      { numRuns: 25, examples: [['steady', 0, [{ roll: -0.9258993100061743, pitch: -5e-324, yaw: -0.9999999999999987, throttle: 5e-324 }, { roll: 0, pitch: 0, yaw: 5e-324, throttle: 5e-324 }, { roll: 0, pitch: 0, yaw: 0, throttle: 5e-324 }, { roll: 0, pitch: 0, yaw: 0, throttle: 0 }]]] }
    );
  }, 60_000);
});

describe('isValidState', () => {
  const ok = run(thrown(), 1);
  it('accepts every phase', () => {
    for (const s of [newFlight({ seed: 0 }), launch(newFlight({ seed: 0 })), ok, endFlight(ok)]) expect(isValidState(JSON.parse(JSON.stringify(s)))).toBe(true);
  });
  it('rejects what a flight cannot be', () => {
    const bad: Record<string, unknown>[] = [
      { v: 0 }, { seed: -1 }, { place: 'moon' }, { mode: 'war' }, { plane: 'jet' }, { assist: '' }, { phase: 'x' }, { timer: 1 }, { timer: 0, phase: 'held' }, { timer: 9999, phase: 'tumble' },
      { clock: -1 }, { gates: [5] }, { gates: null }, { mode: 'timed', gates: [9, 9] }, { mode: 'timed', gates: [1e6] }, { mode: 'timed', gates: [0] }, { mode: 'timed', clock: 99, gates: Array.from({ length: 13 }, (_, i) => i + 1) },
      { tick: -1 }, { since: 0.5 }, { air: null }, { mishaps: '1' }, { landings: NaN }, { throttle: 1.1 }, { throttle: -0.1 }, { ground: 0 }, { returning: 1 }, { lastCrash: 'fire' }, { spots: [{ p: [0, 0], h: 0 }] },
      { spots: new Array(6).fill({ p: [0, 0, 9], h: 0 }) }, { spots: null }, { body: null }, { body: { ...ok.body, p: [999, 0, 0] } }, { body: { ...ok.body, p: [0, 999, 0] } }, { body: { ...ok.body, p: [0, 0, 999] } },
      { body: { ...ok.body, v: [0, NaN, 0] } }, { body: { ...ok.body, w: [0, 0, 101] } }, { body: { ...ok.body, q: [0, 0, 0, 0.5] } }, { body: { ...ok.body, q: [0, 0, 1] } }
    ];
    for (const b of bad) expect(isValidState({ ...ok, ...b }), JSON.stringify(b)).toBe(false);
    for (const b of [null, 3, 'x', [], {}]) expect(isValidState(b)).toBe(false);
  });
});
