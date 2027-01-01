import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { carryOf, CHUTE_SINK, fitting, isHoist, isItems, itemAt, ITEM_KINDS, ITEMS, NO_HOIST, PODS, ROPE_IN, ROPE_OUT, type Item } from '../src/cargo';
import { attitude, length, sub, type Vec3 } from '../src/math';
import { NO_STICKS, START_LEVER, type Sticks } from '../src/physics';
import { floorAt, overWater } from '../src/place';
import { PLANE_IDS, planeOf, type PlaneId } from '../src/planes';
import { deviceOf, firesOf, isValidState, launch, lineOf, loadButton, newFlight, PLACE_IDS, placeOf, podOf, ringOf, ropeButton, specOf, step, switched, withLoad, withRope, type FlightState, type PlaceId } from '../src/rules';
import { yardOf } from '../src/yard';
import { fetch, hold, setDown } from './hoist';

const go = (s: FlightState, seconds: number, sticks: Partial<Sticks> = {}): FlightState => {
  for (let i = 0; i < Math.round(seconds * 60); i++) s = step(s, { ...NO_STICKS, throttle: START_LEVER, ...sticks });
  return s;
};
const start = (plane: PlaneId, place: PlaceId = 'bridges'): FlightState => go(launch(newFlight({ seed: 3, plane, place, assist: 'steady' }), 1), 0.1);
const find = (s: FlightState, kind: Item['kind']): number => s.items.findIndex((i) => i.kind === kind);
/** In the air with a load already aboard or on the hook. */
const carrying = (plane: PlaneId, kind: Item['kind'], p: Vec3, v: Vec3 = [0, 0, 0], place: PlaceId = 'bridges'): FlightState => {
  const s = newFlight({ seed: 3, plane, place });
  const i = find(s, kind);
  const hoist = { ...s.hoist, held: i, rope: ROPE_IN, hook: [p[0], p[1], p[2] - 0.12 - ROPE_IN] as Vec3, swing: v };
  return { ...s, phase: 'flying', since: 9999, air: 9999, clock: 100, body: { p, v, q: attitude(Math.atan2(v[1], v[0])), w: [0, 0, 0] }, hoist, items: s.items.map((x, k) => (k === i ? { ...x, at: 'hung', p } : x)) };
};

describe('who carries how', () => {
  it('aeroplanes drop, drones clamp, helicopters have a winch, the crane its modules, the fire-fighter a hose', () => {
    expect(Object.fromEntries(['trainer', 'gyro', 'heli', 'tandem', 'seacopter', 'crane', 'firecopter', 'camdrone', 'racedrone'].map((id) => [id, carryOf(planeOf(id as PlaneId))]))).toEqual({ trainer: 'hatch', gyro: 'hatch', heli: 'winch', tandem: 'winch', seacopter: 'winch', crane: 'frame', firecopter: 'none', camdrone: 'clamp', racedrone: 'clamp' });
    const s = start('camdrone');
    const fits = (q: FlightState) => q.items.filter((_, i) => fitting(specOf(q), q.hoist, q.items)[i]).map((i) => i.kind);
    expect(fits(s)).toEqual(['parcel', 'food', 'bulb']);
    expect(fits(start('tandem'))).toEqual(['parcel', 'food', 'crate', 'pot', 'beam', 'bulb']);
    expect(fits(start('firecopter'))).toEqual([]);
    expect([lineOf(s), lineOf(start('heli')), lineOf(start('firecopter')), lineOf(start('trainer'))]).toEqual([null, 'rope', 'hose', null]);
  });
});

describe('taking and setting down', () => {
  it.each([['heli', 'parcel', 'bridges'], ['coax', 'crate', 'canyon'], ['tandem', 'beam', 'port'], ['synchro', 'pot', 'winter'], ['seacopter', 'bulb', 'carrier'], ['crane', 'crate', 'castle'], ['camdrone', 'food', 'halls'], ['racedrone', 'parcel', 'cave']] as const)('%s takes the %s at the %s and sets it down in the ring', (plane, kind, place) => {
    let s = start(plane, place);
    const i = find(s, kind);
    const from = s.items[i]!.p;
    s = fetch(s, i);
    expect(s.hoist.held).toBe(i);
    expect(s.items[i]!.at).toBe('hung');
    const { p, r } = ringOf(s)!;
    s = setDown(s, p);
    expect(s).toMatchObject({ mishaps: 0, hoist: { held: -1 } });
    const it = s.items[i]!;
    expect(it.at).toBe('rest');
    expect(Math.hypot(it.p[0] - p[0], it.p[1] - p[1])).toBeLessThan(r);
    expect(length(sub(it.p, from))).toBeGreaterThan(1);
    expect(it.p[2] - floorAt(placeOf(place), ...it.p)).toBeCloseTo(ITEMS[kind].half[2], 6);
    expect(isValidState(s)).toBe(true);
  });
  it('the button offers nothing far away, too fast, or for what is too heavy', () => {
    const s = start('heli');
    const beam = s.items[find(s, 'beam')]!.p;
    expect(loadButton(s)).toBeNull();
    const near = hold(s, [beam[0], beam[1], beam[2] + 1], 20);
    expect(loadButton(near)).toBeNull();
    expect(withLoad(near)).toBe(near);
  });
  it('an aeroplane takes what stands beside it on the ground, and drops it from the air', () => {
    const s0 = newFlight({ seed: 3, plane: 'trainer', place: 'halls' });
    const i = find(s0, 'parcel');
    const { p } = s0.items[i]!;
    const stood: FlightState = { ...s0, phase: 'flying', ground: true, since: 999, body: { ...s0.body, p: [p[0] - 2, p[1], floorAt(placeOf('halls'), ...p) + 0.2] } };
    expect(loadButton(stood)).toBe('take');
    expect(withLoad(stood).hoist.held).toBe(i);
    expect(loadButton({ ...stood, ground: false })).toBeNull();
  });
});

describe('what falls', () => {
  it('opens its parachute when it is dropped high, sinks gently and drifts', () => {
    let s = withLoad(carrying('trainer', 'parcel', [-60, 60, 60], [11, 0, 0]));
    const i = find(s, 'parcel');
    expect(s.items[i]!.at).toBe('fall');
    s = go(s, 1.5);
    expect(s.items[i]!.at).toBe('chute');
    s = go(s, 2);
    expect(s.items[i]!.v[2]).toBeCloseTo(-CHUTE_SINK, 1);
    for (let k = 0; k < 60 * 60 && s.items[i]!.at !== 'rest'; k++) s = step(s, { ...NO_STICKS, throttle: START_LEVER });
    expect(s.items[i]!.at).toBe('rest');
    expect(s.items[i]!.p).not.toEqual(s.items[i]!.home.slice(0, 3));
  });
  it('from low down it just falls; what breaks or sinks stands anew where it came from', () => {
    const ring = yardOf(placeOf('bridges')).ring!.p;
    const land: Vec3 = [ring[0], ring[1], ring[2] + 5];
    const falls = (kind: Item['kind'], p: Vec3) => {
      const s = withLoad(carrying('heli', kind, p));
      const i = find(s, kind);
      const seen = new Set<string>();
      let q = s;
      for (let k = 0; k < 400; k++) {
        q = step(q, { ...NO_STICKS, throttle: START_LEVER });
        seen.add(q.items[i]!.at);
      }
      return { at: q.items[i]!, seen };
    };
    const parcel = falls('parcel', land);
    expect(parcel.seen.has('chute')).toBe(false);
    expect(parcel.at.at).toBe('rest');
    expect(Math.hypot(parcel.at.p[0] - land[0], parcel.at.p[1] - land[1])).toBeLessThan(2);
    // On a tree or a roof it stays where it came down, and can be taken from there.
    const roof = falls('parcel', [-60, 60, 15.4]);
    expect(roof.at.at).toBe('rest');
    expect(roof.at.p[2] - floorAt(placeOf('bridges'), ...roof.at.p)).toBeGreaterThan(1);
    const bulb = falls('bulb', land);
    expect(bulb.at.p).toEqual(bulb.at.home.slice(0, 3));
    const place = placeOf('carrier');
    expect(overWater(place, -60, -50)).toBe(true);
    const wet = withLoad(carrying('heli', 'crate', [-60, -50, 4], [0, 0, 0], 'carrier'));
    const gone = go(wet, 5).items[find(wet, 'crate')]!;
    expect(gone).toMatchObject({ at: 'rest', p: gone.home.slice(0, 3) });
    // A buoy swims.
    const swims: FlightState = { ...wet, items: wet.items.map((x) => (x.at === 'fall' ? { ...x, kind: 'buoy' as const } : x)) };
    expect(Math.hypot(go(swims, 5).items[find(wet, 'crate')]!.p[0] + 60)).toBeLessThan(3);
  });
});

describe('the rope', () => {
  it('goes down five metres and up again, and its end stays on it', () => {
    let s = start('heli');
    s = hold(s, [s.body.p[0], s.body.p[1], s.body.p[2] + 14], 8);
    expect(s.hoist.rope).toBeCloseTo(ROPE_IN, 9);
    expect(ropeButton(s)).toBe('down');
    s = go(withRope(s), 4);
    expect(s.hoist.rope).toBeCloseTo(ROPE_OUT, 9);
    expect(ropeButton(s)).toBe('up');
    expect(s.body.p[2] - s.hoist.hook[2]).toBeCloseTo(ROPE_OUT + 0.12, 1);
    // Flying off it trails behind, and never farther away than it is long.
    for (let i = 0; i < 300; i++) {
      s = step(s, { ...NO_STICKS, throttle: START_LEVER, pitch: -1, roll: Math.sin(i / 30) });
      expect(length(sub(s.body.p, s.hoist.hook))).toBeLessThan(ROPE_OUT + 0.35);
    }
    expect(go(withRope(s), 4).hoist.rope).toBeCloseTo(ROPE_IN, 9);
    expect(ropeButton(start('camdrone'))).toBeNull();
    expect(ropeButton(start('trainer'))).toBeNull();
  });
  it('a load swings out a little and comes to rest again', () => {
    let s = carrying('tandem', 'beam', [-60, 60, 50]);
    s = go({ ...s, hoist: { ...s.hoist, down: true } }, 4);
    s = go(s, 3, { pitch: -1 });
    const off = (q: FlightState) => Math.hypot(q.body.p[0] - q.hoist.hook[0], q.body.p[1] - q.hoist.hook[1]);
    let most = 0;
    for (let i = 0; i < 120; i++) most = Math.max(most, off((s = go(s, 1 / 60))));
    expect(most).toBeGreaterThan(0.5);
    expect(off(go(s, 14))).toBeLessThan(0.5);
  });
  it('a load on the short rope touches down first and carries nothing into the ground', () => {
    const s = carrying('heli', 'crate', [-60, 60, floorAt(placeOf('bridges'), -60, 60) + 5]);
    const down = go(s, 8, { throttle: 0 });
    expect(down).toMatchObject({ ground: true, mishaps: 0 });
    const it = down.items[down.hoist.held]!;
    expect(it.p[2] - ITEMS.crate.half[2]).toBeGreaterThan(floorAt(placeOf('bridges'), ...it.p) - 0.05);
  });
});

describe('the crane helicopter', () => {
  it('has its winch at first, sets it down and takes the tank: then it has a hose, fills it and pours', () => {
    let s = start('crane', 'bridges');
    expect([podOf(s), ropeButton(s), lineOf(s)]).toEqual(['winch', 'down', 'rope']);
    const [x, y] = ringOf(s)!.p;
    s = hold(s, [x, y, floorAt(placeOf('bridges'), x, y) + 1], 12);
    expect(loadButton(s)).toBe('release');
    s = withLoad(s);
    expect([podOf(s), ropeButton(s), lineOf(s)]).toEqual([null, null, null]);
    s = go(s, 1);
    expect(s.items[find(s, 'winch')]!.at).toBe('rest');
    const tank = find(s, 'tank');
    const at = s.items[tank]!.p;
    s = hold(hold(s, [at[0], at[1], at[2] + 6], 15), [at[0], at[1], at[2] + 0.5], 12, (q) => loadButton(q) === 'take');
    s = withLoad(s);
    expect([podOf(s), lineOf(s), s.hoist.pod]).toEqual(['tank', 'hose', tank]);
    expect(specOf(s).tank).toBe(true);
    expect(isValidState(s)).toBe(true);
    const full = { ...s, load: 1, ground: false };
    expect(deviceOf(full)).toBe('pour');
    expect(go(switched(hold(full, [at[0], at[1], at[2] + 8], 4)), 0.5).load).toBeLessThan(1);
  });
  it('lets go of a module only close to the ground, and nobody else can take one', () => {
    const s = start('crane');
    const high = hold(s, [s.body.p[0], s.body.p[1], s.body.p[2] + 8], 6);
    expect(loadButton(high)).toBeNull();
    for (const plane of ['tandem', 'camdrone', 'trainer'] as const) {
      const q = start(plane);
      expect(PODS.some((k) => fitting(specOf(q), q.hoist, q.items)[find(q, k)])).toBe(false);
    }
  });
});

describe('a fire', () => {
  it('goes out below poured water, and the bowl for practice is lit again after a while', () => {
    const s0 = newFlight({ seed: 3, plane: 'firecopter', place: 'bridges' });
    const [fire] = firesOf(s0);
    const over: FlightState = { ...s0, phase: 'flying', since: 9999, load: 1, body: { ...s0.body, p: [fire!.p[0], fire!.p[1], fire!.p[2] + 6] } };
    const out = go(switched(over), 1.2);
    expect(out.heat[0]).toBeLessThanOrEqual(0);
    expect(go(over, 1.2).heat).toEqual([1]);
    const beside = { ...over, body: { ...over.body, p: [fire!.p[0] + 8, fire!.p[1], fire!.p[2] + 6] as Vec3 } };
    expect(go(switched(beside), 1.2).heat).toEqual([1]);
    expect(go(out, 10).heat[0]).toBeLessThan(0);
    expect(go(out, 21).heat).toEqual([1]);
  });
});

describe('the yard', () => {
  it('has everything at every place: dry, level, apart from each other, near the pilot', () => {
    for (const id of PLACE_IDS) {
      const place = placeOf(id);
      const y = yardOf(place);
      expect(y.items.map((i) => i.kind), id).toEqual(['winch', 'tank', 'box', 'parcel', 'food', 'crate', 'pot', 'beam', 'bulb']);
      expect(y.ring, id).not.toBeNull();
      expect(y.fires, id).toHaveLength(1);
      const spots = [...y.items.map((i) => i.p), y.ring!.p, y.fires[0]!.p];
      for (const p of spots) {
        expect(overWater(place, ...p), id).toBe(false);
        expect(Math.hypot(p[0] - place.start.p[0], p[1] - place.start.p[1]), id).toBeLessThan(40);
        expect(spots.filter((o) => o !== p && length(sub(o, p)) < 2.5), id).toEqual([]);
      }
      expect(yardOf(place)).toBe(y);
    }
  });
  it('is only there in free flight', () => {
    for (const mode of ['timed', 'race', 'stunt'] as const) {
      const s = newFlight({ seed: 1, mode, plane: 'crane', time: 'night', weather: 'rain' });
      expect([s.items, s.heat, ringOf(s), s.time, s.weather, s.hoist.pod]).toEqual([[], [], null, 'day', 'clear', -1]);
    }
  });
});

describe('stored loads', () => {
  it('go on exactly where they were, whatever hangs or falls', () => {
    fc.assert(
      fc.property(fc.constantFrom(...PLANE_IDS), fc.constantFrom('parcel', 'crate', 'bulb'), fc.integer({ min: 0, max: 200 }), fc.boolean(), (plane, kind, ticks, drop) => {
        let s = carrying(plane, kind as Item['kind'], [-60, 60, 45], [6, 0, 0]);
        s = go(s, ticks / 60, { pitch: -0.4 });
        if (drop) s = withLoad(s);
        s = go(s, 0.3);
        expect(isValidState(s)).toBe(true);
        const loaded = JSON.parse(JSON.stringify(s)) as FlightState;
        expect(go(loaded, 0.5)).toEqual(go(s, 0.5));
      }),
      { numRuns: 40 }
    );
  });
  it('are refused when they cannot be', () => {
    const items = [itemAt('parcel', [0, 0, 1]), itemAt('tank', [3, 0, 1])];
    expect(isItems(items)).toBe(true);
    for (const wrong of [{ kind: 'gold' }, { at: 'gone' }, { p: [0, 0] }, { v: [0, 0, NaN] }, { h: 9 }, { home: [1, 2, 3] }]) expect(isItems([{ ...items[0], ...wrong }]), JSON.stringify(wrong)).toBe(false);
    expect(isItems(Array.from({ length: 25 }, () => items[0]))).toBe(false);
    expect(isHoist(NO_HOIST, items)).toBe(true);
    const hung = items.map((i) => ({ ...i, at: 'hung' as const }));
    expect(isHoist({ ...NO_HOIST, held: 0, pod: 1 }, hung)).toBe(true);
    expect(isHoist({ ...NO_HOIST, held: 1 }, hung)).toBe(false);
    expect(isHoist({ ...NO_HOIST, held: 0 }, items)).toBe(false);
    expect(isHoist(NO_HOIST, hung)).toBe(false);
    for (const wrong of [{ rope: 6 }, { rope: -1 }, { down: 1 }, { hook: [0, 0] }, { swing: [0, 0, 999] }, { held: 2 }, { pod: -2 }]) expect(isHoist({ ...NO_HOIST, ...wrong }, items), JSON.stringify(wrong)).toBe(false);
    expect(ITEM_KINDS.every((k) => ITEMS[k].half.every((h) => h > 0))).toBe(true);
  });
});
