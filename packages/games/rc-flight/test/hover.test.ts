import { describe, expect, it } from 'vitest';
import { climbOf, facing, paceOf, tiltAfter } from '../src/hover';
import { attitude, axesOf, length, type Vec3 } from '../src/math';
import { ASSISTS, NO_STICKS, START_LEVER, thrustAxis, type Assist, type Sticks } from '../src/physics';
import { riverAt } from '../src/places/bridges';
import { PLANE_IDS, planeOf, type PlaneId } from '../src/planes';
import { frameOf } from '../src/sound';
import { floorAt } from '../src/place';
import { SOFT_LANDING, touch } from '../src/contact';
import { deviceOf, isValidState, launch, newFlight, placeOf, step, surfacesOf, switched, type FlightState } from '../src/rules';

const HOVERS = PLANE_IDS.filter((id) => planeOf(id).hover);
const air = (plane: PlaneId, o: { p?: Vec3; assist?: Assist; h?: number; mode?: FlightState['mode'] } = {}): FlightState => {
  const h = o.h ?? 0;
  const v = planeOf(plane).cruise;
  return { ...newFlight({ seed: 5, place: 'carrier', plane, assist: o.assist ?? 'steady', mode: o.mode ?? 'free' }), phase: 'flying', since: 9999, air: 9999, clock: 100, body: { p: o.p ?? [-60, -50, 25], v: [v * Math.cos(h), v * Math.sin(h), 0], q: attitude(h, 0, 0), w: [0, 0, 0] } };
};
const go = (s: FlightState, seconds: number, sticks: Partial<Sticks> = {}): FlightState => {
  for (let i = 0; i < seconds * 60; i++) s = step(s, { ...NO_STICKS, throttle: START_LEVER, ...sticks });
  return s;
};
/** Standing still in the air. */
const still = (plane: PlaneId, assist?: Assist): FlightState => go(switched(air(plane, assist ? { assist } : {})), 7);

describe('the lever while hovering', () => {
  it('holds the height around its first place, climbs above and sinks below', () => {
    expect([climbOf(START_LEVER), climbOf(START_LEVER + 0.09), climbOf(START_LEVER - 0.09)]).toEqual([0, 0, 0]);
    expect(climbOf(1)).toBeCloseTo(4, 9);
    expect(climbOf(0)).toBeCloseTo(-3, 9);
    expect(climbOf(0.775)).toBeCloseTo(2, 9);
    expect(climbOf(0.175)).toBeCloseTo(-1.5, 9);
  });
});

describe('turning the thrust', () => {
  const s = planeOf('tiltrotor');
  it('takes a little under two seconds up, and down only as far as the wing carries', () => {
    expect(tiltAfter(s, 0, true, 12, 1)).toBeCloseTo(0.6, 9);
    expect(tiltAfter(s, 0.9, true, 0, 1)).toBe(1);
    expect(tiltAfter(s, 1, false, 0, 1)).toBeCloseTo(0.92, 9);
    expect(tiltAfter(s, 1, false, s.cruise * 0.375, 0.5)).toBeCloseTo(0.7, 9);
    expect(tiltAfter(s, 0.6, false, s.cruise * 0.375, 1)).toBeCloseTo(0.5, 9);
    expect(tiltAfter(s, 0.3, false, s.cruise, 1)).toBe(0);
  });
  it('turns back up when it is faster than the lever asks for, but never out of a glide', () => {
    expect([paceOf(s, 0), paceOf(s, -1)]).toEqual([0, 0]);
    expect(paceOf(s, START_LEVER / 2)).toBeCloseTo(0.75 * s.cruise, 9);
    expect(paceOf(s, 1)).toBeCloseTo(3 * s.cruise, 9);
    expect(tiltAfter(s, 0.5, false, 2, 0.5, 0)).toBeCloseTo(0.8, 9);
    expect(tiltAfter(s, 0.9, false, 2, 0.5, 0)).toBe(1);
    expect(tiltAfter(s, 0, false, 2, 0.5, 0)).toBe(0);
    // Slower than the lever asks for, or on its wing: on to forward flight.
    expect(tiltAfter(s, 0.95, false, 1, 0.5, 0.15)).toBeLessThan(0.93);
    expect(tiltAfter(s, 0.5, false, 0.76 * s.cruise, 0.5, 0)).toBeCloseTo(0.2, 9);
  });
  it('points it from the nose to the upper side; the tail-sitter turns itself instead', () => {
    const a = axesOf(attitude(0, 0, 0));
    expect(thrustAxis(s, a, 0)).toEqual(a.f);
    thrustAxis(s, a, 1).forEach((c, i) => expect(c).toBeCloseTo([0, 0, 1][i]!, 9));
    thrustAxis(s, a, 0.5).forEach((c, i) => expect(c).toBeCloseTo([Math.SQRT1_2, 0, Math.SQRT1_2][i]!, 9));
    expect(thrustAxis(planeOf('tailsitter'), a, 1)).toEqual(a.f);
  });
  it('knows where the aircraft faces, also on its tail', () => {
    for (const pitch of [0, 0.7, 1.5, -0.6]) {
      const h = facing({ q: attitude(0.8, pitch, 0) });
      expect(Math.atan2(h[1], h[0]), `${pitch}`).toBeCloseTo(0.8, 6);
    }
  });
});

describe.each(HOVERS)('%s', (plane) => {
  it('stops in the air and stays there, with every help', () => {
    for (const assist of ['steady', 'helped', 'manual'] as const) {
      const s = still(plane, assist);
      expect(s).toMatchObject({ phase: 'flying', on: true, tilt: 1, mishaps: 0 });
      expect(length(s.body.v), assist).toBeLessThan(0.8);
      const later = go(s, 4);
      expect(Math.abs(later.body.p[2] - s.body.p[2])).toBeLessThan(0.4);
      expect(Math.hypot(later.body.p[0] - s.body.p[0], later.body.p[1] - s.body.p[1])).toBeLessThan(3);
      expect(isValidState(later)).toBe(true);
    }
  });
  it('stops within a few lengths of the deck, without rising much', () => {
    for (const [id, far, high] of [['liftjet', 28, 2], ['tiltrotor', 20, 2], ['tailsitter', 20, 11]] as const) {
      let s = switched(air(id));
      const from = s.body.p;
      let top = 0;
      for (let i = 0; i < 4 * 60 && length(s.body.v) > 0.8; i++) {
        s = go(s, 1 / 60);
        top = Math.max(top, s.body.p[2] - from[2]);
      }
      expect(length(s.body.v), id).toBeLessThanOrEqual(0.8);
      expect(s.body.p[0] - from[0], id).toBeLessThan(far);
      expect(top, id).toBeLessThan(high);
    }
  });
  it('goes where the sticks say, as seen from the aircraft: ahead, back, right; turns; climbs and sinks', () => {
    const s = still(plane);
    const [ux, uy] = facing(s.body);
    const way = (t: FlightState): readonly [number, number] => [t.body.v[0] * ux + t.body.v[1] * uy, t.body.v[0] * uy - t.body.v[1] * ux];
    expect(way(go(s, 2.5, { pitch: -1 }))[0]).toBeGreaterThan(1.8);
    expect(way(go(s, 2.5, { pitch: 1 }))[0]).toBeLessThan(-3);
    expect(way(go(s, 2.5, { roll: 1 }))[1]).toBeGreaterThan(2);
    expect(way(go(s, 2.5, { roll: -1 }))[1]).toBeLessThan(-2);
    const turned = facing(go(s, 0.8, { yaw: 1 }).body);
    // To the right.
    expect(ux * turned[1] - uy * turned[0]).toBeLessThan(-0.6);
    expect(go(s, 2.5, { throttle: 1 }).body.v[2]).toBeGreaterThan(2);
    expect(go(s, 2, { throttle: 0.1 }).body.v[2]).toBeLessThan(-1);
  });
  it('lands softly on the spot, rests, rises again and flies on', () => {
    let s = still(plane);
    s = go({ ...s, body: { ...s.body, p: [-20, 0, 15] } }, 9, { throttle: 0 });
    expect(s).toMatchObject({ phase: 'flying', ground: true, mishaps: 0, landings: 1 });
    expect(Math.hypot(s.body.p[0] + 20, s.body.p[1])).toBeLessThan(4);
    expect(surfacesOf(s, { ...NO_STICKS, throttle: START_LEVER }).throttle).toBe(0);
    s = go(s, 3, { throttle: 1 });
    expect(s).toMatchObject({ ground: false, mishaps: 0 });
    expect(s.body.p[2]).toBeGreaterThan(17);
    s = go(switched(s), 5);
    expect(s).toMatchObject({ on: false, tilt: 0, mishaps: 0, phase: 'flying' });
    expect(length(s.body.v)).toBeGreaterThan(planeOf(plane).cruise * 0.8);
  });
  it('changes to forward flight and back without losing much height', () => {
    let s = go(still(plane), 0.1);
    const from = s.body.p[2];
    s = switched(s);
    let lowest = 99;
    for (let i = 0; i < 6 * 60; i++) lowest = Math.min(lowest, (s = step(s, { ...NO_STICKS, throttle: START_LEVER })).body.p[2]);
    expect(from - lowest).toBeLessThan(2);
  });
  it('gains no speed on the way to forward flight while the lever is at zero: it stands and sinks', () => {
    for (const id of HOVERS) {
      for (const assist of ASSISTS) {
        let s = go(switched(still(id, assist)), 5, { throttle: 0 });
        expect(Math.hypot(s.body.v[0], s.body.v[1]), `${id} ${assist}`).toBeLessThan(id === 'tailsitter' ? 2.5 : 1);
        expect(s.tilt).toBeGreaterThan(0.95);
        expect(s.body.v[2]).toBeCloseTo(-3, 0);
        // With throttle it flies on, the more the faster.
        s = go(s, 5, { throttle: 0.45 });
        expect(s, `${id} ${assist}`).toMatchObject({ tilt: 0, mishaps: 0 });
        expect(length(s.body.v)).toBeGreaterThan(planeOf(id).cruise * 0.7);
      }
      const reach = (throttle: number) => go(switched(still(id)), 2, { throttle }).body.v[0];
      expect(reach(0.15)).toBeLessThan(reach(0.45) * 0.7);
      // Gliding, the wing carries: the thrust turns forward without the motor.
      expect(go(switched(go(switched(air(id)), 0.4)), 2, { throttle: 0 }).tilt).toBe(0);
    }
  });
  it('gives up the way to forward flight when the throttle is cut in the middle of it, and takes it up again', () => {
    for (const assist of ASSISTS) {
      for (const cut of [0.2, 0.5, 0.8, 1]) {
        const s = go(switched(still(plane, assist)), cut, { throttle: 0.7 });
        expect(s.tilt).toBeGreaterThan(0);
        for (const throttle of [0, 0.02]) {
          let t = s;
          let top = 0;
          for (let i = 0; i < 4 * 60; i++) top = Math.max(top, Math.hypot((t = go(t, 1 / 60, { throttle })).body.v[0], t.body.v[1]));
          const what = `${assist} ${cut} s ${throttle}`;
          expect(top - Math.hypot(s.body.v[0], s.body.v[1]), what).toBeLessThan(plane === 'tailsitter' ? 2.5 : 1.5);
          expect(t, what).toMatchObject({ on: false, tilt: 1, mishaps: 0 });
          expect(Math.hypot(t.body.v[0], t.body.v[1]), what).toBeLessThan(1);
          expect(t.body.v[2], what).toBeLessThan(-2);
          t = go(t, 5, { throttle: 0.6 });
          expect(t, what).toMatchObject({ on: false, tilt: 0, mishaps: 0 });
          expect(length(t.body.v), what).toBeGreaterThan(planeOf(plane).cruise * 0.8);
        }
      }
    }
  });
  it('splashes when it comes down on water, and flies back by itself at the edge', () => {
    let s = still(plane);
    s = { ...s, body: { ...s.body, p: [-60, -50, 4] } };
    for (let i = 0; i < 900 && s.phase === 'flying'; i++) s = step(s, NO_STICKS);
    expect(s).toMatchObject({ phase: 'tumble', lastCrash: 'water' });
    const out = still(plane);
    const edge = go({ ...out, body: { ...out.body, p: [placeOf('carrier').half[0] + 8, 0, 30] } }, 0.1);
    expect(edge).toMatchObject({ returning: true, on: false });
  });
  it('after a mishap starts in forward flight', () => {
    let s = still(plane);
    s = { ...s, phase: 'tumble', timer: 1 };
    s = step(s);
    expect(s).toMatchObject({ phase: 'held', on: false, tilt: 0 });
  });
});

describe('the button of an aircraft', () => {
  it('offers what it can do now, in flight only', () => {
    const s = air('tiltrotor');
    expect(deviceOf(s)).toBe('hover');
    expect(deviceOf({ ...s, on: true })).toBe('ahead');
    expect(deviceOf({ ...s, phase: 'tumble' })).toBe(null);
    expect(deviceOf(air('trainer'))).toBe(null);
    expect(switched(air('trainer')).on).toBe(false);
    const boat = air('scooper');
    expect(deviceOf(boat)).toBe(null);
    expect(deviceOf({ ...boat, load: 0.5 })).toBe('pour');
    expect(deviceOf({ ...boat, load: 0.5, ground: true })).toBe(null);
    expect(deviceOf({ ...boat, load: 0.5, on: true })).toBe(null);
  });
  it('is never used by computer pilots', () => {
    let s = launch(newFlight({ seed: 2, place: 'halls', plane: 'liftjet', mode: 'race' }), 1);
    for (let i = 0; i < 1200; i++) s = step(s, NO_STICKS);
    for (const r of s.rivals) expect(r).toMatchObject({ on: false, tilt: 0, load: 0 });
  });
});

describe('the tail-sitter on its tail', () => {
  const s = planeOf('tailsitter');
  const [x, y] = [-30, 0];
  const floor = floorAt(placeOf('carrier'), x, y, 20);
  const down = (z: number, v: Vec3, lean = 0) => touch(s, { p: [x, y, floor + z], v, q: attitude(0, Math.PI / 2 - lean, 0), w: [0, 0, 0] }, { ...NO_STICKS, throttle: 0 }, placeOf('carrier'), 1 / 120, 0);
  it('bears a soft touch and stands where its fins end', () => {
    const t = down(0.4, [0.5, 0, -1]);
    expect(t).toMatchObject({ ground: true, crash: null });
    expect(t.body.p[2]).toBeCloseTo(floor + s.long / 2, 6);
    expect(t.body.v[0]).toBeCloseTo(0.5 * Math.exp(-8 / 120), 9);
    expect(t.body.v[2]).toBe(0);
    expect(down(0.45, [0, 0, -1], 0.4).body.p[2]).toBeCloseTo(floor + (s.long / 2) * Math.cos(0.4), 6);
    expect(down(s.long / 2 + 0.05, [0, 0, -1])).toMatchObject({ ground: false, crash: null });
  });
  it('tumbles when it comes down hard or sideways', () => {
    expect(down(0.4, [0, 0, -SOFT_LANDING - 0.1])).toMatchObject({ ground: false, crash: 'ground' });
    expect(down(0.4, [SOFT_LANDING + 0.1, 0, -0.5])).toMatchObject({ ground: false, crash: 'ground' });
    expect(down(0.4, [0, 0, SOFT_LANDING + 0.1]).crash).toBe(null);
  });
});

describe('the sound of hovering', () => {
  it('is the motor without the shudder of a stall, though the wing carries nothing', () => {
    for (const id of HOVERS) {
      const s = still(id);
      const sinking = { ...s, body: { ...s.body, v: [0, 0, -5] as const } };
      const heard = frameOf(sinking, surfacesOf(s, { ...NO_STICKS, throttle: START_LEVER }).throttle, 'aircraft');
      expect(heard.shake).toBe(0);
      expect(heard.propellers[0]!.level).toBeGreaterThan(0.5);
      // The same fall without the thrust is a stall: louder with speed, silent on the ground and before the start.
      const fall = (v: number, o: Partial<FlightState> = {}) => frameOf({ ...sinking, tilt: 0, body: { ...s.body, v: [0, 0, -v] }, ...o }, 0.5, 'aircraft').shake;
      expect(fall(12)).toBeCloseTo(1, 9);
      expect(fall(1.5)).toBeGreaterThan(0.05);
      expect(fall(1.5)).toBeLessThan(0.95);
      expect(fall(12, { ground: true })).toBe(0);
      expect(fall(12, { phase: 'held' })).toBe(0);
    }
  });
});

describe('the tank', () => {
  it('fills in two seconds of skimming, holds, and is empty about a second after the button', () => {
    const river: Vec3 = [90, riverAt(90), 0.25];
    let s: FlightState = { ...newFlight({ seed: 5, plane: 'scooper' }), phase: 'flying', since: 9999, air: 9999, clock: 100, body: { p: river, v: [-9, 0, 0], q: attitude(Math.PI, 0, 0), w: [0, 0, 0] } };
    s = go(s, 1, { throttle: 0.3, pitch: -0.3 });
    expect(s.mishaps).toBe(0);
    expect(s.load).toBeGreaterThan(0.3);
    expect(s.load).toBeLessThan(0.55);
    const slow = go({ ...s, body: { ...s.body, v: [-1, 0, 0] } }, 0.1);
    expect(slow.load).toBeCloseTo(s.load, 9);
    let up: FlightState = { ...s, ground: false, load: 1, body: { ...s.body, p: [40, 0, 25], v: [-10, 0, 0] } };
    up = go(up, 1);
    expect(up.load).toBe(1);
    up = go(switched(up), 0.6);
    expect(up.load).toBeCloseTo(0.5, 1);
    expect(up.on).toBe(true);
    up = go(up, 1);
    expect(up).toMatchObject({ load: 0, on: false, mishaps: 0 });
    const high = go({ ...s, load: 0.2, body: { ...s.body, p: [90, riverAt(90), 3] } }, 0.2);
    expect(high.load).toBe(0.2);
    // Floats without a tank stay empty.
    const plain = go({ ...s, plane: 'seaplane', load: 0 }, 1, { throttle: 0.5 });
    expect(plain.load).toBe(0);
  });
});

describe('stored flights', () => {
  it('go on hovering exactly where they were, and refuse what cannot be', () => {
    const s = go(switched(air('tailsitter')), 1.3);
    expect(s.tilt).toBeGreaterThan(0.4);
    expect(isValidState(s)).toBe(true);
    const copy = JSON.parse(JSON.stringify(s)) as FlightState;
    expect(go(copy, 2)).toEqual(go(s, 2));
    for (const bad of [{ on: 1 }, { tilt: 1.1 }, { tilt: -0.1 }, { load: 'x' }, { load: Number.NaN }]) expect(isValidState({ ...s, ...bad })).toBe(false);
  });
  it('hovering low is no low pass', () => {
    let s = still('tiltrotor');
    s = { ...s, mode: 'stunt', body: { ...s.body, p: [-20, 0, 13.4] } };
    s = go(s, 4);
    s = go(s, 3, { throttle: 1 });
    expect(s.figures).toEqual([]);
  });
});
