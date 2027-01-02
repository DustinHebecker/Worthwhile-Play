import { describe, expect, it } from 'vitest';
import { BELLY, GEAR, touch } from '../src/contact';
import { gearAfter, LOW, onBelly, TRAVEL, type Legs } from '../src/gear';
import { attitude, length, type Vec3 } from '../src/math';
import { NO_STICKS, type Assist, type Sticks } from '../src/physics';
import { riverAt } from '../src/places/bridges';
import { PLANE_IDS, planeOf, type PlaneId } from '../src/planes';
import { gearOf, isValidState, launch, lying, newFlight, placeOf, step, withAssist, withGear, type FlightState } from '../src/rules';
import { soundsBetween } from '../src/sound';

const MOVING = PLANE_IDS.filter((id) => planeOf(id).gear);
const jet = planeOf('stealth');
const up = { gear: false, self: false, wheels: 0 } as const;
const now = { high: 30, air: 600, throttle: 0.5, hovers: false, ground: false, wet: false, speed: 12, returning: false };
const air = (plane: PlaneId, assist: Assist, o: { p?: Vec3; place?: FlightState['place']; legs?: Partial<Legs> } = {}): FlightState => {
  const v = planeOf(plane).cruise;
  return { ...newFlight({ seed: 5, place: o.place ?? 'carrier', plane, assist }), phase: 'flying', since: 9999, air: 9999, clock: 100, body: { p: o.p ?? [-60, -50, 30], v: [v, 0, 0], q: attitude(0, 0, 0), w: [0, 0, 0] }, ...o.legs };
};
const go = (s: FlightState, seconds: number, sticks: Partial<Sticks> = {}): FlightState => {
  for (let i = 0; i < seconds * 60; i++) s = step(s, { ...NO_STICKS, throttle: 0.45, ...sticks });
  return s;
};
/** Comes down gently on the runway of the carrier, until it lies still. */
const landing = (plane: PlaneId, assist: Assist, legs: Partial<Legs>): FlightState => {
  let s = air(plane, assist, { p: [-58, 0, 13.4], legs });
  for (let i = 0; i < 14 * 60 && !(s.ground && length(s.body.v) < 0.1); i++) s = step(s, NO_STICKS);
  return s;
};

describe('the legs', () => {
  it('belong to aircraft that have them in life: jets, passenger aircraft, the amphibian, the tilt-rotor', () => {
    expect(MOVING).toEqual(['stealth', 'twinjet', 'jumbo', 'hauler', 'freighter', 'scooper', 'liftjet', 'tiltrotor']);
    const l = { gear: true, self: true, wheels: 1 };
    expect(gearAfter(l, planeOf('trainer'), now)).toBe(l);
    expect(onBelly(up, planeOf('trainer'))).toBe(false);
  });
  it('take their time up and down', () => {
    let l: Legs = { ...up, gear: true };
    for (let i = 0; i < TRAVEL * 30; i++) l = gearAfter(l, jet, now);
    expect(l.wheels).toBeCloseTo(0.5, 6);
    for (let i = 0; i < TRAVEL * 60; i++) l = gearAfter(l, jet, now);
    expect(l).toEqual({ gear: true, self: false, wheels: 1 });
    for (let i = 0; i < TRAVEL * 60 + 2; i++) l = gearAfter({ ...l, gear: false }, jet, now);
    expect(l.wheels).toBe(0);
  });
  it('stay as the player wants them, but stand up again when it lies still', () => {
    for (const high of [1, 30]) for (const throttle of [0, 1]) for (const gear of [true, false]) expect(gearAfter({ gear, self: false, wheels: 1 }, jet, { ...now, high, throttle }).gear).toBe(gear);
    expect(gearAfter(up, jet, { ...now, ground: true, speed: 0.6 }).gear).toBe(false);
    expect(gearAfter(up, jet, { ...now, ground: true, speed: 0.4 }).gear).toBe(true);
  });
  it('work by themselves with "Steady": up after the start, down to land or to come down on the spot', () => {
    const auto = (gear: boolean, o: Partial<typeof now>) => gearAfter({ gear, self: true, wheels: 0.5 }, jet, { ...now, ...o }).gear;
    expect(auto(true, {})).toBe(false);
    expect(auto(true, { high: 3, air: 30 })).toBe(true);
    expect(auto(true, { high: 3, air: 120 })).toBe(false);
    expect(auto(true, { high: 30, air: 30 })).toBe(true);
    expect(auto(false, { high: LOW - 1 })).toBe(false);
    // Computer pilots that brake do not land.
    expect(auto(false, { high: LOW - 1, throttle: 0.05 })).toBe(false);
    expect(auto(false, { high: LOW - 1, throttle: 0.04 })).toBe(true);
    expect(auto(false, { high: LOW + 1, throttle: 0 })).toBe(false);
    expect(auto(false, { high: LOW - 1, hovers: true })).toBe(true);
    expect(auto(false, { high: LOW - 1, throttle: 0, returning: true })).toBe(false);
    expect(auto(false, { ground: true, speed: 9 })).toBe(true);
  });
  it('stay up on water when they work by themselves, and as the player left them otherwise', () => {
    for (const ground of [true, false]) {
      const on = (l: Legs) => gearAfter(l, planeOf('scooper'), { ...now, wet: true, ground, high: 0.3, speed: 0, throttle: 0 }).gear;
      expect([on({ gear: true, self: true, wheels: 1 }), on({ gear: false, self: true, wheels: 0 })]).toEqual([false, false]);
      expect([on({ gear: true, self: false, wheels: 1 }), on(up)]).toEqual([true, false]);
    }
  });
});

describe('the button', () => {
  it('takes the gear up and puts it down in the air, and from then on the player works it', () => {
    const s = air('jumbo', 'steady');
    expect([gearOf(s), gearOf({ ...s, gear: false }), gearOf({ ...s, ground: true }), gearOf({ ...s, phase: 'held' }), gearOf(air('trainer', 'steady'))]).toEqual(['up', 'down', null, null, null]);
    expect(withGear(s)).toMatchObject({ gear: false, self: false });
    expect(go(withGear(withGear(s)), 5)).toMatchObject({ gear: true, wheels: 1 });
    expect(withGear({ ...s, ground: true })).toMatchObject({ gear: true, self: true });
    // Another help: by itself with "Steady", by hand with the others.
    expect([withAssist(s, 'helped').self, withAssist(withAssist(s, 'helped'), 'steady').self]).toEqual([false, true]);
    expect([newFlight({ seed: 1, plane: 'jumbo', assist: 'helped' }).self, newFlight({ seed: 1, plane: 'jumbo', assist: 'steady' }).self]).toEqual([false, true]);
    expect(newFlight({ seed: 1, plane: 'jumbo', assist: 'manual', mode: 'race' }).rivals.every((r) => r.self)).toBe(true);
  });
  it('is heard', () => {
    const s = air('jumbo', 'helped');
    expect(soundsBetween(s, withGear(s), 'aircraft').map((x) => x.id)).toEqual(['gear']);
    const t = air('trainer', 'helped');
    expect(soundsBetween(t, { ...t, gear: false }, 'aircraft')).toEqual([]);
    expect(soundsBetween(s, s, 'aircraft')).toEqual([]);
    // After a mishap it stands on its wheels again, which is not heard.
    expect(soundsBetween({ ...s, ...up, phase: 'tumble' }, { ...s, phase: 'held' }, 'aircraft').map((x) => x.id)).not.toContain('gear');
  });
  it('is heard softly when it touches down on its belly, once', () => {
    const s = air('jumbo', 'helped', { p: [-58, 0, 12.1], legs: up });
    const down = { ...s, ground: true };
    expect(lying(down)).toBe(true);
    expect(soundsBetween(s, down, 'aircraft')).toEqual([{ id: 'ground', level: 0.5 }]);
    expect(soundsBetween(down, down, 'aircraft')).toEqual([]);
    expect(soundsBetween({ ...s, gear: true, wheels: 1 }, { ...down, gear: true, wheels: 1 }, 'aircraft')).toEqual([]);
  });
});

describe('flying with it', () => {
  it('brakes while it is down', () => {
    for (const plane of MOVING) {
      const fast = (gear: boolean) => length(go(air(plane, 'helped', { p: [-150, -50, 40], legs: { gear, wheels: gear ? 1 : 0 } }), 8, { throttle: 1 }).body.v);
      expect(fast(true), plane).toBeLessThan(fast(false) * 0.985);
      expect(fast(true), plane).toBeGreaterThan(fast(false) * 0.7);
    }
  });
  it('is up a few seconds after the start with "Steady", and computer pilots do the same', () => {
    let s = launch(newFlight({ seed: 3, plane: 'twinjet', mode: 'race' }), 1);
    expect(s).toMatchObject({ gear: true, wheels: 1 });
    s = go(s, 6);
    expect(s.wheels).toBe(0);
    for (const r of s.rivals) expect(r.wheels).toBe(0);
    const h = go(launch(newFlight({ seed: 3, plane: 'twinjet', assist: 'helped' }), 1), 6);
    expect(h.wheels).toBe(1);
  });
  it('lands on its wheels by itself with "Steady"', () => {
    for (const plane of ['jumbo', 'tiltrotor'] as const) {
      const s = landing(plane, 'steady', { self: true, gear: false, wheels: 0 });
      expect(s, plane).toMatchObject({ ground: true, landings: 1, mishaps: 0, gear: true, wheels: 1 });
      expect(lying(s)).toBe(false);
      expect(s.body.p[2]).toBeCloseTo(12 + GEAR, 3);
    }
  });
});

describe('a forgotten gear', () => {
  it('is no mishap: it slides to a stop on its belly, which does not count, stands up and can start again', () => {
    for (const plane of MOVING) {
      let s = air(plane, 'steady', { p: [-58, 0, 13], legs: up });
      let slid = false;
      let low = 99;
      for (let i = 0; i < 12 * 60 && !(slid && s.gear && !lying(s)); i++) {
        // Full throttle does not help it along.
        s = step(s, { ...NO_STICKS, throttle: s.ground ? 1 : 0 });
        slid ||= lying(s);
        if (lying(s)) low = Math.min(low, s.body.p[2]);
      }
      expect(slid, plane).toBe(true);
      expect(low, plane).toBeCloseTo(12 + BELLY, 2);
      expect(s, plane).toMatchObject({ mishaps: 0, landings: 0, gear: true, ground: true });
      s = go(s, 5, { throttle: 1, pitch: 0.4 });
      expect(s, plane).toMatchObject({ mishaps: 0 });
      expect(length(s.body.v), plane).toBeGreaterThan(5);
    }
  });
  it('rubs harder than wheels, and only on land and with legs that move', () => {
    const rub = (plane: PlaneId, wheels: number, throttle = 0) => {
      const s = air(plane, 'helped', { p: [-58, 0, 12] });
      return (6 - touch(planeOf(plane), { ...s.body, v: [6, 0, 0] }, { ...NO_STICKS, throttle }, placeOf('carrier'), 1 / 120, 0, wheels).body.v[0]) * 120;
    };
    for (const throttle of [0, 1]) expect(rub('stealth', 0.4, throttle)).toBeCloseTo(7, 6);
    expect(rub('stealth', 0.5, 1)).toBeCloseTo(0.5, 6);
    expect(rub('stealth', 0.5)).toBeCloseTo(2.2, 6);
    expect(rub('trainer', 0)).toBeCloseTo(2.2, 6);
  });
  it('stops it sooner than wheels do', () => {
    const slide = (legs: Partial<Legs>) => {
      let s = air('stealth', 'steady', { p: [-58, 0, 13], legs: { self: false, ...legs } });
      while (!s.ground) s = step(s, NO_STICKS);
      const from = s.body.p[0];
      return go(s, 5, { throttle: 0 }).body.p[0] - from;
    };
    expect(slide(up)).toBeLessThan(slide({ gear: true, wheels: 1 }) * 0.6);
  });
  it('is right on water: there the wheels hold the amphibian back', () => {
    const on = (legs: Partial<Legs>) => {
      const s = go(air('scooper', 'helped', { place: 'bridges', p: [90, riverAt(90), GEAR + 0.02], legs: { self: false, ...legs } }), 1, { throttle: 0.3 });
      expect(s).toMatchObject({ mishaps: 0, ground: true });
      expect(lying(s)).toBe(false);
      return length(s.body.v);
    };
    expect(on({ gear: true, wheels: 1 })).toBeLessThan(on({ gear: false, wheels: 0 }) - 1);
    expect(on({ self: true, gear: false, wheels: 0 })).toBeCloseTo(on(up), 9);
  });
  it('the amphibian with "Steady" lands on water with its wheels up, and on the deck with its wheels down', () => {
    let s = air('scooper', 'steady', { p: [-60, -50, 3], legs: { self: true, gear: false, wheels: 0 } });
    for (let i = 0; i < 900 && !s.ground; i++) s = step(s, NO_STICKS);
    expect(s).toMatchObject({ ground: true, mishaps: 0, gear: false, wheels: 0 });
    expect(landing('scooper', 'steady', { self: true, gear: false, wheels: 0 })).toMatchObject({ ground: true, landings: 1, mishaps: 0, gear: true, wheels: 1 });
  });
  it('the amphibian gets off the water also with its wheels down', () => {
    let s = air('scooper', 'helped', { place: 'bridges', p: [90, riverAt(90), GEAR], legs: { self: false, gear: true, wheels: 1 } });
    s = { ...s, ground: true, body: { ...s.body, v: [0, 0, 0] } };
    for (let i = 0; i < 480 && s.phase === 'flying' && s.body.p[2] < 3; i++) s = step(s, { ...NO_STICKS, throttle: 1, pitch: 0.4 });
    expect(s).toMatchObject({ mishaps: 0, gear: true });
    expect(s.body.p[2]).toBeGreaterThanOrEqual(3);
  });
});

it('a flight is stored with the legs half-way and goes on the same', () => {
  const s = go(withGear(air('stealth', 'helped')), 0.5);
  expect(s.wheels).toBeGreaterThan(0.4);
  expect(s.wheels).toBeLessThan(0.8);
  expect(isValidState(s)).toBe(true);
  expect(go(JSON.parse(JSON.stringify(s)) as FlightState, 2)).toEqual(go(s, 2));
  for (const bad of [{ gear: 1 }, { self: null }, { wheels: 1.1 }, { wheels: -0.1 }, { wheels: Number.NaN }]) expect(isValidState({ ...s, ...bad })).toBe(false);
});
