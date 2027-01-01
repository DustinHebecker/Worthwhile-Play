import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { AIRFRAMES } from '../src/airframes';
import { hullPoints, touch } from '../src/contact';
import { total } from '../src/figures';
import { attitude, axesOf, headingOf, length, wrapAngle, type Vec3 } from '../src/math';
import { ASSISTS, DT, G, NO_STICKS, START_LEVER, type Assist, type Body, type Sticks } from '../src/physics';
import { flyTo } from '../src/pilot';
import { floorAt } from '../src/place';
import { DECK, TARGET } from '../src/places/carrier';
import { riverAt } from '../src/places/bridges';
import { CLASSES, classOf, PLANE_IDS, planeOf, type PlaneId } from '../src/planes';
import { aheadOf, climbFor, flyRotor, leverFor, rotorOf, rotorWish, whirl } from '../src/rotor';
import { clearOf, deviceOf, heightOf, HOSE, isValidState, launch, newFlight, offTarget, placeOf, step, surfacesOf, switched, wayBack, type FlightState } from '../src/rules';
import { frameOf } from '../src/sound';

const ROTORS = PLANE_IDS.filter((id) => classOf(id) === 'rotors');
const CALM: Vec3 = [0, 0, 0];
/** Standing in the air over open water, or wherever asked. */
const air = (plane: PlaneId, o: { p?: Vec3; v?: Vec3; h?: number; assist?: Assist; place?: FlightState['place']; mode?: FlightState['mode'] } = {}): FlightState => ({ ...newFlight({ seed: 5, place: o.place ?? 'carrier', plane, assist: o.assist ?? 'steady', mode: o.mode ?? 'free' }), phase: 'flying', since: 9999, air: 9999, clock: 100, body: { p: o.p ?? [-60, -50, 20], v: o.v ?? [0, 0, 0], q: attitude(o.h ?? 0), w: [0, 0, 0] } });
const go = (s: FlightState, seconds: number, sticks: Partial<Sticks> = {}, seen?: (s: FlightState) => void): FlightState => {
  for (let i = 0; i < Math.round(seconds * 60); i++) {
    s = step(s, { ...NO_STICKS, throttle: START_LEVER, ...sticks });
    seen?.(s);
  }
  return s;
};
const flat = (s: FlightState): number => Math.hypot(s.body.v[0], s.body.v[1]);
const up = (s: FlightState): number => axesOf(s.body.q).u[2];
/** Rotors alone, without world or wind. */
const alone = (plane: PlaneId, level: Assist, seconds: number, sticks: Partial<Sticks> = {}, b: Body = { p: [0, 0, 50], v: [0, 0, 0], q: attitude(0), w: [0, 0, 0] }): Body => {
  const s = planeOf(plane);
  for (let i = 0; i < seconds * 120; i++) b = flyRotor(s, b, rotorWish(s, b, { ...NO_STICKS, throttle: START_LEVER, ...sticks }, level, CALM, 50, false), CALM, DT / 2);
  return b;
};

describe('two classes', () => {
  it('part aeroplanes from helicopters and drones; the gyroplane is an aeroplane', () => {
    expect(CLASSES).toEqual(['wings', 'rotors']);
    expect(ROTORS).toEqual(['heli', 'coax', 'tandem', 'synchro', 'seacopter', 'firecopter', 'crane', 'camdrone', 'racedrone']);
    expect(classOf('gyro')).toBe('wings');
    expect(classOf('tiltrotor')).toBe('wings');
  });
  it('touch things where their drawn rotors are', () => {
    for (const id of ROTORS) {
      const s = planeOf(id);
      const points = hullPoints(s, { q: attitude(0) });
      const drawn = AIRFRAMES[id as keyof typeof AIRFRAMES].rotors!.filter((r) => !r.tail);
      // Axes: nose ahead is x, left is y here; in the model right is z and up is y.
      const ends = (i: 0 | 1, k: 0 | 2) => [Math.min, Math.max].map((f) => [f(...points.map((p) => p[i])), f(...drawn.flatMap((r) => (r.single ? [1] : [-1, 1]).flatMap((side) => [-r.r, r.r].map((e) => (k === 2 ? side : 1) * r.at[k] + e))))] as const);
      for (const [touched, seen] of ends(1, 2)) expect(Math.abs(touched - seen), `${id} across`).toBeLessThan(0.04);
      const high = Math.max(...points.map((p) => p[2]));
      const tops = drawn.map((r) => r.at[1]);
      expect(high, `${id} high`).toBeGreaterThan(Math.min(...tops) - 0.03);
      expect(high, `${id} high`).toBeLessThan(Math.max(...tops) + 0.03);
    }
  });
});

describe('the lever', () => {
  it('holds in the middle, climbs above and sinks below, and can be asked back', () => {
    const s = planeOf('heli');
    expect([climbFor(s, START_LEVER), climbFor(s, START_LEVER + 0.09), climbFor(s, START_LEVER - 0.09)]).toEqual([0, 0, 0]);
    expect(climbFor(s, 1)).toBeCloseTo(7, 9);
    expect(climbFor(s, 0)).toBeCloseTo(-5.5, 9);
    for (const id of ROTORS) for (const k of [-1, -0.6, -0.1, 0, 0.2, 0.7, 1]) {
      const r = rotorOf(planeOf(id));
      const climb = k * (k > 0 ? r.climb : r.sink);
      expect(climbFor(planeOf(id), leverFor(planeOf(id), climb)), `${id} ${k}`).toBeCloseTo(climb, 9);
    }
    expect([leverFor(s, 99), leverFor(s, -99)]).toEqual([1, 0]);
  });
  it('climbs, sinks and holds as fast as it says, with "Steady" and "Helped"', () => {
    for (const id of ROTORS) for (const level of ['steady', 'helped'] as const) {
      const r = rotorOf(planeOf(id));
      expect(alone(id, level, 3, { throttle: 1 }).v[2], `${id} ${level}`).toBeCloseTo(r.climb, 0);
      expect(alone(id, level, 3, { throttle: 0 }).v[2], `${id} ${level}`).toBeCloseTo(-r.sink, 0);
      expect(alone(id, level, 20).p[2], `${id} ${level}`).toBeCloseTo(50, 1);
    }
  });
});

describe('up and down', () => {
  it('is brisk: most of the way within a second, twenty metres down in a few', () => {
    for (const id of ROTORS) for (const level of ['steady', 'helped'] as const) {
      const { climb, sink } = rotorOf(planeOf(id));
      expect(Math.min(climb, sink), id).toBeGreaterThanOrEqual(4.5);
      expect(alone(id, level, 1, { throttle: 1 }).v[2], `${id} ${level}`).toBeGreaterThan(climb * 0.7);
      expect(alone(id, level, 1, { throttle: 0 }).v[2], `${id} ${level}`).toBeLessThan(-sink * 0.7);
      // Gently set down all the same.
      let took = 0;
      const s = go(air(id, { p: [TARGET[0], 0, DECK + 20], assist: level }), 9, { throttle: 0 }, (q) => (took += q.ground ? 0 : 1 / 60));
      expect(s, `${id} ${level}`).toMatchObject({ ground: true, mishaps: 0, landings: 1 });
      expect(took, `${id} ${level}`).toBeLessThan(7.5);
    }
  });
});

describe('flying ahead', () => {
  const ahead = (id: PlaneId, level: 'steady' | 'helped', pitch = -1): Body => alone(id, level, 4, { pitch });
  it('climbs and sinks almost as quickly as standing still, however far it leans', () => {
    for (const id of ROTORS) for (const level of ['steady', 'helped'] as const) {
      const start = ahead(id, level);
      for (const throttle of [0, 1]) {
        const still = alone(id, level, 0.5, { throttle }).v[2];
        const fast = alone(id, level, 0.5, { throttle, pitch: -1 }, start).v[2];
        expect(fast / still, `${id} ${level} ${throttle}`).toBeGreaterThan(0.8);
      }
      // And keeps most of its speed meanwhile.
      const up1 = alone(id, level, 1, { throttle: 1, pitch: -1 }, start);
      expect(Math.hypot(up1.v[0], up1.v[1]), `${id} ${level}`).toBeGreaterThan(0.75 * Math.hypot(start.v[0], start.v[1]));
    }
  });
  it('the racing drone goes round and aside no more wildly than it can be followed', () => {
    for (const level of ['steady', 'helped'] as const) {
      const turned = [-0.5, -1].map((pitch) => {
        const b = alone('racedrone', level, 1, { pitch, roll: 1 }, ahead('racedrone', level, pitch));
        return Math.abs(Math.atan2(b.v[1], b.v[0]));
      });
      for (const rad of turned) expect(rad, level).toBeLessThan(1.5);
      for (const rad of turned) expect(rad, level).toBeGreaterThan(0.45);
      expect(Math.abs(alone('racedrone', level, 1, { roll: 1 }).v[1]), level).toBeLessThan(7.5);
    }
    // The others never pulled that hard.
    for (const id of ROTORS.filter((x) => x !== 'racedrone')) expect(Math.tan(rotorOf(planeOf(id)).most) * G, id).toBeLessThan(10.5);
  });
});

describe('the rotors that are seen', () => {
  it('turn as long as it flies, without a motor too, and slowly on the ground', () => {
    const s = planeOf('heli');
    expect(whirl(s, { throttle: 0.5, speed: 0, air: true })).toBe(20);
    expect(whirl(s, { throttle: 0, speed: 6, air: true })).toBe(20);
    expect(whirl(s, { throttle: 0.5, speed: 0, air: false })).toBe(20);
    expect(whirl(s, { throttle: 0, speed: 0, air: false })).toBe(5);
  });
  it('of the gyroplane turn in the wind of its flight, never by its motor', () => {
    const s = planeOf('gyro');
    expect([0, 2, 9, 30].map((speed) => whirl(s, { throttle: 0, speed, air: speed > 0 }))).toEqual([0, 5, 20, 20]);
    expect(whirl(s, { throttle: 1, speed: 0, air: false })).toBe(0);
  });
  it('are heard while it glides without a motor, and not on the ground', () => {
    const s = air('heli', { v: [6, 0, -2], assist: 'manual' });
    expect(frameOf(s, 0, 'aircraft').propellers[0]).toMatchObject({ load: 0, level: 1 });
    expect(frameOf(s, 0, 'aircraft').propellers[0]!.rev).toBeGreaterThan(0.3);
    expect(frameOf({ ...s, ground: true }, 0, 'aircraft').propellers[0]!.rev).toBe(0);
    expect(frameOf({ ...s, plane: 'trainer' }, 0, 'aircraft').propellers[0]!.rev).toBe(0);
  });
});

describe('where it points', () => {
  it('does not change when it leans, however far, in any direction', () => {
    for (const h of [0, 1.3, -2.5]) {
      for (const [pitch, bank] of [[0, 0], [-1, 0], [0.9, 0], [0, 1.2], [0, -1.2]] as const) {
        const [x, y] = aheadOf({ q: attitude(h, pitch, bank) });
        expect(Math.abs(wrapAngle(Math.atan2(y, x) - h)), `${h} ${pitch} ${bank}`).toBeLessThan(1e-6);
      }
    }
    expect(length(aheadOf({ q: attitude(0.4, 0, Math.PI) }))).toBeCloseTo(1, 9);
  });
});

describe('"Steady"', () => {
  it('stands still in the wind, over water and at its height', () => {
    for (const id of ROTORS) {
      const from = air(id);
      const s = go(from, 10);
      expect(length([s.body.p[0] + 60, s.body.p[1] + 50, s.body.p[2] - 20]), id).toBeLessThan(0.8);
      expect(length(s.body.v), id).toBeLessThan(0.3);
      expect(up(s), id).toBeGreaterThan(0.97);
    }
  });
  it('flies ahead at its cruising speed, slower back and aside; let go and it stops within three seconds', () => {
    for (const id of ROTORS) {
      const { cruise } = planeOf(id);
      const ahead = alone(id, 'steady', 5, { pitch: -1 });
      expect(ahead.v[0], id).toBeGreaterThan(cruise * 0.9);
      expect(ahead.v[0], id).toBeLessThan(cruise * 1.1);
      expect(Math.abs(ahead.p[2] - 50), id).toBeLessThan(0.7);
      expect(alone(id, 'steady', 5, { pitch: 1 }).v[0], id).toBeCloseTo(-cruise / 2, 0);
      const right = alone(id, 'steady', 4, { roll: 1 });
      expect(right.v[1], id).toBeLessThan(-0.45 * cruise);
      expect(length(alone(id, 'steady', 3, {}, ahead).v), id).toBeLessThan(0.4);
    }
  });
  it('turns on the spot with the left stick, and through a bend with the right one at speed', () => {
    for (const id of ROTORS) {
      const spot = alone(id, 'steady', 0.6, { yaw: 1 });
      expect(headingOf(axesOf(spot.q)), id).toBeLessThan(-0.5);
      expect(length([spot.p[0], spot.p[1], 0]), id).toBeLessThan(0.2);
      const fast = alone(id, 'steady', 4, { pitch: -1 });
      const bend = alone(id, 'steady', 1.5, { pitch: -1, roll: 1 }, fast);
      const course = Math.atan2(bend.v[1], bend.v[0]);
      expect(course, id).toBeLessThan(-0.5);
      // It points where it flies.
      expect(Math.abs(wrapAngle(headingOf(axesOf(bend.q)) - course)), id).toBeLessThan(0.5);
      expect(Math.abs(bend.p[2] - fast.p[2]), id).toBeLessThan(0.8);
    }
  });
  it('flies straight on in the wind without a hand on the rudder, however far it leans, with "Helped" too', () => {
    for (const id of ROTORS) for (const assist of ['steady', 'helped'] as const) for (const pitch of [-1, -0.5, 0.8]) {
      const s = go(air(id, { assist, h: 0.7 }), 3, { pitch });
      const [x, y] = aheadOf(s.body);
      expect(Math.abs(wrapAngle(Math.atan2(y, x) - 0.7)), `${id} ${assist} ${pitch}`).toBeLessThan(0.02);
    }
  });
  it('never turns over, whatever the sticks do', () => {
    fc.assert(
      fc.property(fc.constantFrom(...ROTORS), fc.array(fc.tuple(fc.double({ min: -1, max: 1, noNaN: true }), fc.double({ min: -1, max: 1, noNaN: true }), fc.double({ min: -1, max: 1, noNaN: true }), fc.double({ min: 0, max: 1, noNaN: true })), { minLength: 3, maxLength: 8 }), (id, moves) => {
        let b: Body = { p: [0, 0, 50], v: [0, 0, 0], q: attitude(0), w: [0, 0, 0] };
        for (const [roll, pitch, yaw, throttle] of moves) {
          b = alone(id, 'steady', 0.5, { roll, pitch, yaw, throttle }, b);
          expect(axesOf(b.q).u[2]).toBeGreaterThan(0.25);
          expect(length(b.v)).toBeLessThan(planeOf(id).cruise * 1.5);
        }
      }),
      { numRuns: 60 }
    );
  });
});

describe('"Helped" and "Manual"', () => {
  it('"Helped" leans as far as the stick says and glides on when let go', () => {
    for (const id of ROTORS) {
      const ahead = alone(id, 'helped', 3, { pitch: -1 });
      expect(Math.acos(axesOf(ahead.q).u[2]), id).toBeCloseTo(rotorOf(planeOf(id)).most, 0);
      const on = alone(id, 'helped', 1.5, {}, ahead);
      expect(axesOf(on.q).u[2], id).toBeGreaterThan(0.97);
      expect(on.v[0], id).toBeGreaterThan(ahead.v[0] * 0.35);
      expect(Math.abs(on.p[2] - 50), id).toBeLessThan(2);
    }
  });
  it('"Manual" turns it all the way round, both ways, and nothing brings it back', () => {
    for (const id of ROTORS) {
      let over = 1;
      let s = air(id, { assist: 'manual', p: [-60, -50, 45] });
      s = go(s, 0.5, { throttle: 1 });
      s = go(s, 1.9, { roll: 1, throttle: 0.5 }, (q) => (over = Math.min(over, up(q))));
      expect(over, id).toBeLessThan(-0.5);
      const leaning = alone(id, 'manual', 0.3, { pitch: -1 });
      expect(axesOf(alone(id, 'manual', 1, {}, leaning).q).u[2], id).toBeLessThan(axesOf(leaning.q).u[2] + 0.01);
    }
  });
  it('the lever is the lift in "Manual": the middle carries it, all of it lifts quickly', () => {
    for (const id of ROTORS) {
      const s = planeOf(id);
      const lift = (throttle: number, ground = false) => rotorWish(s, { p: [0, 0, 9], v: [0, 0, 0], q: attitude(0), w: [0, 0, 0] }, { ...NO_STICKS, throttle }, 'manual', CALM, 9, ground).throttle * s.thrust;
      expect(lift(START_LEVER), id).toBeCloseTo(G, 9);
      expect([lift(0), lift(1)], id).toEqual([0, 0.75 * s.thrust]);
      // Gentle round the middle, where it is carried: a small step there changes little.
      expect(lift(START_LEVER / 2), id).toBeCloseTo(G * (1 - 0.5 ** 1.5), 9);
      expect(lift(START_LEVER + 0.275), id).toBeCloseTo(G + (0.75 * s.thrust - G) * 0.5 ** 1.5, 9);
      expect(Math.abs(lift(START_LEVER + 0.05) / G - 1), id).toBeLessThan(0.08);
      expect(Math.abs(lift(START_LEVER - 0.05) / G - 1), id).toBeLessThan(0.04);
      expect([lift(0.19, true), lift(0.21, true) > 0]).toEqual([0, true]);
    }
  });
  it('a single rotor pulls it round when the lift changes; pairs that turn against each other do not', () => {
    const turned = (id: PlaneId) => Math.abs(headingOf(axesOf(alone(id, 'manual', 1, { throttle: 1 }).q)));
    for (const id of ['heli', 'seacopter', 'firecopter', 'crane'] as const) expect(turned(id), id).toBeGreaterThan(0.15);
    for (const id of ['coax', 'tandem', 'synchro', 'camdrone', 'racedrone'] as const) expect(turned(id), id).toBeLessThan(1e-9);
    // With help nobody notices.
    for (const id of ROTORS) expect(Math.abs(headingOf(axesOf(alone(id, 'helped', 1, { throttle: 1 }).q))), id).toBeLessThan(0.02);
  });
  it('the racing drone rolls and loops for points, in "Manual" only', () => {
    const flip = (assist: Assist, stick: 'roll' | 'pitch') => {
      let s = air('racedrone', { assist, mode: 'stunt', p: [-60, -50, 30] });
      s = go(s, 1, { throttle: assist === 'manual' ? 0.7 : START_LEVER });
      // Once round, then hands off: the stick turns it at its own speed.
      const round = (2 * Math.PI) / (0.6 * planeOf('racedrone')[stick]);
      s = go(s, round, { [stick]: 1, throttle: 0.5 });
      return go(s, 1);
    };
    expect(flip('manual', 'roll').figures.map((f) => f.kind)).toEqual(['roll']);
    expect(flip('manual', 'pitch').figures.map((f) => f.kind)).toEqual(['loop']);
    expect(flip('helped', 'roll').figures).toEqual([]);
  });
});

describe('coming down', () => {
  const land = (s: FlightState) => go(s, 14, { throttle: 0 });
  it('sinks gently onto the deck with the lever down, stays there and takes off again', () => {
    for (const id of ROTORS) {
      for (const assist of ['steady', 'helped'] as const) {
        const s = land(air(id, { p: [TARGET[0], 0, DECK + 6], assist, mode: 'stunt' }));
        expect(s, `${id} ${assist}`).toMatchObject({ phase: 'flying', ground: true, landings: 1, mishaps: 0 });
        expect(s.body.p[2] - DECK).toBeCloseTo(planeOf(id).stands ?? 0.2, 6);
        // "Steady" keeps its place; with "Helped" the wind carries it a little.
        expect(offTarget(s), `${id} ${assist}`).toBeLessThan(assist === 'steady' ? 1.5 : 5);
        expect(total(s.figures)).toBe(assist === 'steady' ? 20 : offTarget(s) < 1.5 ? 20 : 17);
        expect(heightOf(s)).toBeCloseTo(0, 9);
        expect(surfacesOf(s, { ...NO_STICKS, throttle: 0 }).throttle).toBe(0);
        const on = go(s, 3, { throttle: 1 });
        expect(on, id).toMatchObject({ ground: false, mishaps: 0 });
        expect(heightOf(on), id).toBeGreaterThan(5);
        expect(isValidState(s)).toBe(true);
      }
    }
  });
  it('the sea helicopter lands on water and takes off from it, the others splash', () => {
    for (const id of ROTORS) {
      const s = land(air(id, { p: [-60, -50, 6] }));
      if (id === 'seacopter') {
        expect(s).toMatchObject({ phase: 'flying', ground: true, landings: 1, mishaps: 0 });
        expect(heightOf(go(s, 3, { throttle: 1 }))).toBeGreaterThan(4);
        // It drifts on a little, as a boat does.
        expect(flat(go(s, 1, { pitch: -1, throttle: 0 }))).toBeLessThan(0.3);
      } else expect(s.mishaps, id).toBeGreaterThan(0);
    }
  });
  it('a hard landing, a slanting one and one on its rotor are crashes', () => {
    const s = planeOf('heli');
    const place = placeOf('carrier');
    const down = (v: Vec3, pitch = 0, bank = 0) => touch(s, { p: [TARGET[0], 0, DECK + 0.15], v, q: attitude(0, pitch, bank), w: [0, 0, 1] }, { roll: 0, pitch: 0, yaw: 0, throttle: 0 }, place, 1 / 120);
    expect(down([0, 0, -2])).toMatchObject({ ground: true, crash: null });
    expect(down([0, 0, -5]).crash).toBe('ground');
    for (const t of [down([0, 0, -1], 0, 1), down([0, 0, -1], 0, Math.PI), down([0, 0, -1], -0.9)]) expect(t.crash).toBe('ground');
    // Skids rub: it does not roll on.
    const slid = down([4, 1, -1]);
    expect(slid.body.v[0]).toBeCloseTo(4 * Math.exp(-7 / 120), 9);
    expect(slid.body.v[2]).toBe(0);
    expect(slid.body.w).toEqual([0, 0, Math.exp(-7 / 120)]);
  });
  it('flying fast it keeps clear of the ground ahead, standing or slow it may land', () => {
    const place = placeOf('bridges');
    const at = (v: Vec3, z: number): Body => ({ p: [60, 60, floorAt(place, 60, 60, 99) + z], v, q: attitude(0), w: [0, 0, 0] });
    expect(clearOf(place, at([1, 0, 0], 1))).toBe(-Infinity);
    expect(clearOf(place, at([9, 0, 0], 0.5))).toBeGreaterThan(0);
    expect(clearOf(place, at([9, 0, 0], 30))).toBeLessThan(-10);
    for (const id of ROTORS) {
      const s = go(air(id, { place: 'bridges', p: [-60, 60, floorAt(place, -60, 60, 99) + 3], v: [6, 0, 0], h: 0 }), 4, { pitch: -1, throttle: START_LEVER });
      expect(s.lastCrash === 'ground', id).toBe(false);
    }
  });
});

describe('the tank', () => {
  it('fills through a hose while it hovers low, not higher, and the water falls on request', () => {
    const river: Vec3 = [-32, riverAt(-32), 0];
    const at = (z: number) => ({ ...air('firecopter', { place: 'bridges', p: [river[0], river[1], placeOf('bridges').water + 0.2 + z] }), load: 0 });
    expect(go(at(HOSE + 1), 2).load).toBe(0);
    // As fast as a plane fills it: half in half the time.
    expect(go(at(HOSE - 1), 1).load).toBeGreaterThan(0.2);
    expect(go(at(HOSE - 1), 1).load).toBeLessThan(0.9);
    expect(go({ ...at(1), body: { ...at(1).body, p: [river[0], river[1] + 40, floorAt(placeOf('bridges'), river[0], river[1] + 40, 99) + 1] } }, 1).load).toBe(0);
    const full = go(at(HOSE - 1), 4);
    expect(full).toMatchObject({ load: 1, mishaps: 0 });
    expect(deviceOf(full)).toBe('pour');
    const pouring = go(switched(full), 0.5);
    expect(pouring.load).toBeLessThan(1);
    expect(isValidState(pouring)).toBe(true);
    expect(deviceOf({ ...full, load: 0 })).toBeNull();
    expect(deviceOf(air('crane'))).toBeNull();
  });
});

describe('in the world', () => {
  it('starts standing still in the air, without a throw', () => {
    for (const id of ROTORS) {
      const s = newFlight({ seed: 2, plane: id, mode: 'free' });
      const t = go(launch(s, 1), 0.1);
      expect(t.phase, id).toBe('flying');
      expect(length(t.body.v), id).toBeLessThan(0.3);
      const later = go(t, 4);
      expect(length([later.body.p[0] - s.body.p[0], later.body.p[1] - s.body.p[1], 0]), id).toBeLessThan(0.7);
      expect(later.mishaps, id).toBe(0);
    }
  });
  it('turns round at the edge by itself, whatever the stick says', () => {
    for (const id of ROTORS) {
      const place = placeOf('carrier');
      const s = go(air(id, { p: [place.half[0] - 15, -60, 25], v: [8, 0, 0] }), 14, { pitch: -1 });
      expect(Math.abs(s.body.p[0]), id).toBeLessThan(place.half[0] + 25);
      expect(s.mishaps, id).toBe(0);
    }
    const back = wayBack(placeOf('carrier'), planeOf('heli'), air('heli', { p: [placeOf('carrier').half[0] + 5, 0, 25] }).body);
    expect(back.pitch).toBeCloseTo(0, 9);
    expect(Math.abs(back.yaw)).toBe(1);
  });
  it('on the way back turns first, then flies, and keeps its height between ground and ceiling', () => {
    const place = placeOf('carrier');
    const s = planeOf('heli');
    const low = place.water;
    const at = (h: number, z: number): Sticks => wayBack(place, s, { p: [place.half[0] + 5, 0, z], v: [0, 0, 0], q: attitude(h), w: [0, 0, 0] });
    // Back is west of here.
    expect(at(Math.PI, low + 30)).toMatchObject({ roll: 0, pitch: -1, throttle: START_LEVER });
    expect(at(Math.PI, low + 30).yaw).toBeCloseTo(0, 9);
    expect(at(Math.PI - 1, low + 30).pitch).toBeCloseTo(-Math.cos(1) * 1.4, 9);
    // Left to go to the left, gently when it is nearly there.
    expect(at(Math.PI - 0.5, low + 30).yaw).toBeCloseTo((-0.5 * 2.4) / s.yaw, 9);
    expect(at(-Math.PI + 0.5, low + 30).yaw).toBeCloseTo((0.5 * 2.4) / s.yaw, 9);
    const climbs = (z: number) => climbFor(s, at(Math.PI, z).throttle);
    expect([low + 6.9, low + 7.1, low + 13.9, low + 14.1, place.ceiling - 6.1, place.ceiling - 5.9].map((z) => Math.round(climbs(z) * 1e6) / 1e6)).toEqual([7, 1.5, 1.5, 0, 0, -2]);
  });
  it('the slowest climb allowed follows the highest ground of the next two seconds', () => {
    // Flat as far as x = 10, then a step of four metres.
    const step4 = { ...placeOf('carrier'), things: [], movers: [], water: -9, ground: (x: number) => (x > 10 ? 4 : 0) };
    const at = (v: Vec3, z = 3): number => clearOf(step4, { p: [0, 0, z], v, q: attitude(0), w: [0, 0, 0] });
    expect(at([2.4, 0, 0])).toBe(-Infinity);
    expect(at([0, 2.6, 0])).toBeCloseTo((1.2 - 3) / 1.8, 9);
    expect(at([1.9, 1.9, 0])).toBeCloseTo((1.2 - 3) / 1.8, 9);
    expect(at([-9, 0, 0])).toBeCloseTo((1.2 - 3) / 1.8, 9);
    expect(at([6, 0, 0])).toBeCloseTo((4 + 1.2 - 3) / 1.8, 9);
    expect(at([9, 0, 0])).toBeCloseTo((4 + 1.2 - 3) / 1.2, 9);
    expect(at([17, 0, 0])).toBeCloseTo((4 + 1.2 - 3) / 0.6, 9);
  });
  it('the computer pilot flies to a point, slows down for what lies behind it and climbs on the way', () => {
    const s = planeOf('heli');
    const b = (v: Vec3 = [0, 0, 0]): Body => ({ p: [0, 0, 20], v, q: attitude(0), w: [0, 0, 0] });
    expect(flyTo(s, b(), [40, 0, 20])).toMatchObject({ roll: 0, pitch: -1, throttle: START_LEVER });
    expect(flyTo(s, b(), [40, 0, 20]).yaw).toBeCloseTo(0, 9);
    expect(flyTo(s, b(), [-40, 1, 20]).pitch).toBeCloseTo(0, 9);
    expect(flyTo(s, b(), [0, 40, 20]).yaw).toBe(-1);
    expect(flyTo(s, b(), [0, -40, 20]).yaw).toBe(1);
    expect(flyTo(s, b([8, 0, 0]), [20, 0, 24]).throttle).toBeGreaterThan(START_LEVER + 0.1);
    expect(flyTo(s, b([8, 0, 0]), [20, 0, 16]).throttle).toBeLessThan(START_LEVER - 0.1);
    // Steeply up: slowly ahead.
    expect(flyTo(s, b(), [10, 0, 40]).pitch).toBeGreaterThan(-0.3);
  });
  it('a lost computer pilot does not settle on a deck above its gate, but goes over the edge and down', () => {
    // Its gate lies in the hall below.
    const base = newFlight({ seed: 23, place: 'carrier', plane: 'racedrone', skill: 'easy', mode: 'race' });
    const on: Body = { p: [-54, 1, DECK + 0.07], v: [0, 0, 0], q: attitude(0), w: [0, 0, 0] };
    let s: FlightState = { ...base, phase: 'flying', since: 9999, air: 9999, clock: 2000, body: { ...on, p: [-60, -50, 40] }, rivals: [{ ...base.rivals[0]!, phase: 'flying', since: 900, air: 900, ground: true, gates: [1985, 1986, 1987, 1988, 1989], body: on }] };
    for (let i = 0; i < 60 * 60 && s.rivals[0]!.gates.length === 5; i++) s = step(s, { ...NO_STICKS, throttle: START_LEVER });
    expect(s.rivals[0]).toMatchObject({ mishaps: 0 });
    expect(s.rivals[0]!.gates.length).toBe(6);
  });
  it('is saved and goes on exactly as it was, with every kind of help', () => {
    for (const id of ROTORS) for (const assist of ASSISTS) {
      const s = go(air(id, { assist }), 1, { pitch: -0.5, roll: 0.3, yaw: 0.2, throttle: 0.6 });
      const loaded = JSON.parse(JSON.stringify(s)) as FlightState;
      expect(isValidState(loaded), id).toBe(true);
      expect(go(loaded, 1, { pitch: -1 })).toEqual(go(s, 1, { pitch: -1 }));
    }
  });
  it('has no stall to hear, and its rotors run as long as they carry', () => {
    const s = air('heli', { v: [0, 0, -3] });
    expect(frameOf(s, 0.5, 'aircraft').shake).toBe(0);
    expect(frameOf(s, 0.5, 'aircraft').propellers[0]!.rev).toBeGreaterThan(0.4);
  });
});
