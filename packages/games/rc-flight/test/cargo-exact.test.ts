import { describe, expect, it } from 'vitest';
import { grabbed, grabOf, hangs, itemAt, ITEMS, liftOfPlane, loadsAfter, NO_HOIST, ROPE_IN, ROPE_OUT, ropeWanted, swingOn, tug, withinReach, worksAs, type Hoist, type Item, type ItemKind } from '../src/cargo';
import { attitude, length, sub, type Vec3 } from '../src/math';
import { DT, type Body } from '../src/physics';
import type { PlaceDef } from '../src/place';
import { PLANE_IDS, planeOf } from '../src/planes';
import { placeOf } from '../src/rules';
import { airAt } from '../src/weather';
import { spotAt } from '../src/yard';

/** Level land at 0, water west of x = −50, one wall, a flat roof that is no deck. */
const place: PlaceDef = { ...placeOf('bridges'), movers: [], water: -1, wind: [0, 0, 0], gust: 0, ground: (x) => (x < -50 ? -3 : 0), things: [{ look: 'plain', colour: 0, solid: { kind: 'box', at: [40, 0, 3], half: [2, 6, 3] } }] };
const heli = planeOf('heli');
const body = (p: Vec3, v: Vec3 = [0, 0, 0]): Body => ({ p, v, q: attitude(0), w: [0, 0, 0] });
const CALM: Vec3 = [0, 0, 0];
const on = (kind: ItemKind, x = 0, y = 0): Item => itemAt(kind, [x, y, ITEMS[kind].half[2]]);
const hook = (p: Vec3, part: Partial<Hoist> = {}): Hoist => ({ ...NO_HOIST, hook: p, ...part });

describe('in reach', () => {
  const top = 2 * ITEMS.parcel.half[2];
  const reach = (h: Vec3, swing: Vec3 = CALM) => withinReach(heli, body([0, 0, 6]), false, hook(h, { swing }), [on('parcel')]);
  it('of a hook: 1.3 m across, from half a metre below its top to 1.5 m above', () => {
    expect([reach([1.29, 0, top]), reach([1.31, 0, top]), reach([0, -1.29, top]), reach([0, -1.31, top])]).toEqual([0, -1, 0, -1]);
    expect([reach([0, 0, top + 1.49]), reach([0, 0, top + 1.51]), reach([0, 0, top - 0.49]), reach([0, 0, top - 0.51])]).toEqual([0, -1, 0, -1]);
    expect([reach([0, 0, top], [3.4, 0, 0]), reach([0, 0, top], [3.6, 0, 0])]).toEqual([0, -1]);
  });
  it('the nearest first, only what stands, and nothing while something hangs', () => {
    const two = [on('parcel', 1), on('food', 0.2)];
    expect(withinReach(heli, body([0, 0, 6]), false, hook([0, 0, 0.4]), two)).toBe(1);
    expect(withinReach(heli, body([0, 0, 6]), false, hook([0, 0, 0.4]), [two[0]!, { ...two[1]!, at: 'fall' }])).toBe(0);
    expect(withinReach(heli, body([0, 0, 6]), false, hook([0, 0, 0.4], { held: 1 }), two)).toBe(-1);
  });
  it('of an aeroplane: four metres, standing', () => {
    const t = planeOf('trainer');
    const at = (x: number, ground = true, v = 0) => withinReach(t, body([x, 0, 0.16], [v, 0, 0]), ground, NO_HOIST, [on('parcel')]);
    expect([at(3.99), at(4.01), at(3, false), at(3, true, 2.4), at(3, true, 2.6)]).toEqual([0, -1, -1, 0, -1]);
  });
  it('of the crane for a module: from right above, slowly, with an empty frame', () => {
    const c = planeOf('crane');
    const roof = 2 * ITEMS.tank.half[2];
    const at = (x: number, z: number, v = 0, part: Partial<Hoist> = {}) => withinReach(c, body([x, 0, roof + z], [v, 0, 0]), false, hook([0, 0, 99], part), [on('tank'), on('box', 30)]);
    expect([at(1.29, 0.5), at(1.31, 0.5), at(0, 1.49), at(0, 1.51), at(0, -0.19), at(0, -0.21)]).toEqual([0, -1, 0, -1, 0, -1]);
    expect([at(0, 0.5, 2.4), at(0, 0.5, 2.6), at(0, 0.5, 0, { pod: 1 }), at(0, 0.5, 0, { held: 1 })]).toEqual([0, -1, -1, -1]);
    expect(withinReach(heli, body([0, 0, roof + 0.5]), false, hook([0, 0, 99]), [on('tank')])).toBe(-1);
  });
  it('by strength: every aircraft as the design says', () => {
    expect(Object.fromEntries(PLANE_IDS.filter((id) => liftOfPlane(planeOf(id)) > 1).map((id) => [id, liftOfPlane(planeOf(id))]))).toEqual({ hauler: 3, freighter: 4, heli: 2, coax: 2, tandem: 3, synchro: 3, seacopter: 3, firecopter: 2, crane: 4 });
    expect([worksAs(planeOf('crane'), 'winch'), worksAs(planeOf('crane'), 'tank'), worksAs(planeOf('crane'), null), worksAs(heli, null)]).toEqual(['winch', 'none', 'none', 'winch']);
    expect([ropeWanted(heli, { down: true }, null), ropeWanted(heli, { down: false }, null), ropeWanted(planeOf('firecopter'), { down: true }, null), ropeWanted(planeOf('crane'), { down: true }, 'tank'), ropeWanted(planeOf('camdrone'), { down: true }, null)]).toEqual([ROPE_OUT, ROPE_IN, 2.5, 2.5, 0.16]);
  });
});

describe('the button', () => {
  it('sets a module down only within 1.6 m of dry ground, and slowly', () => {
    const c = planeOf('crane');
    const pod = (z: number, x = 0): Item => ({ ...itemAt('tank', [x, 0, z]), at: 'hung' });
    const what = (z: number, v = 0, x = 0) => grabOf(c, body([x, 0, z + 0.2], [v, 0, 0]), false, hook([0, 0, 99], { pod: 0 }), [pod(z, x)], place);
    const h = ITEMS.tank.half[2];
    expect([what(1.59 + h), what(1.61 + h), what(1, 2.6), what(1, 0, -60)]).toEqual(['release', null, null, null]);
  });
  it('gives what hangs the speed of the hook, and what is in the hatch that of the aircraft', () => {
    const hung: Item = { ...on('parcel'), p: [0, 0, 20], at: 'hung' };
    const h = hook([0, 0, 20.2], { held: 0, swing: [1, 2, 0] });
    expect(grabbed(heli, body([0, 0, 22], [5, 0, 0]), false, h, [hung], place)).toEqual({ hoist: { ...h, held: -1 }, items: [{ ...hung, at: 'fall', v: [1, 2, 0] }] });
    expect(grabbed(planeOf('trainer'), body([0, 0, 22], [9, 0, 0]), false, h, [hung], place).items[0]!.v).toEqual([9, 0, 0]);
    const far = hook([9, 9, 9]);
    expect(grabbed(heli, body([0, 0, 22]), false, far, [on('parcel')], place)).toEqual({ hoist: far, items: [on('parcel')] });
  });
});

describe('one tick', () => {
  it('of the rope: let out at 2.2 m/s, taut below the aircraft, and slowed by the air', () => {
    const start = hangs(body([0, 0, 20]), { ...NO_HOIST, rope: 2, down: true });
    expect(start.hook).toEqual([0, 0, 17.88]);
    const next = swingOn(heli, body([0, 0, 20]), start, [], place, CALM, 0);
    expect(next.rope).toBeCloseTo(2 + 2.2 * DT, 9);
    expect(next.hook[2]).toBeCloseTo(17.88 - 9.81 * DT * DT, 9);
    // Pushed aside by the wind alone, from rest.
    const blown = swingOn(heli, body([0, 0, 20]), start, [], place, [10, 0, 0], 0);
    expect(blown.swing[0]).toBeCloseTo(0.55 * 10 * DT, 2);
  });
  it('a hook on the ground lies there and stops sliding; a load keeps its height above it', () => {
    const low = { ...NO_HOIST, rope: 3, hook: [0, 0, 0.05] as Vec3, swing: [1, 0, -2] as Vec3 };
    const a = swingOn(heli, body([0, 0, 2]), low, [], place, CALM, 0);
    expect(a.hook[2]).toBeCloseTo(0.04, 9);
    expect(a.swing[0]).toBeLessThan(0.95);
    const b = swingOn(heli, body([0, 0, 2]), { ...low, held: 0 }, [{ ...on('crate'), at: 'hung' }], place, CALM, 0);
    expect(b.hook[2]).toBeCloseTo(2 * ITEMS.crate.half[2], 9);
  });
  it('a load is pushed out of a wall', () => {
    const at: Vec3 = [37.9, 0, 3];
    const h = swingOn(heli, body([37.9, 0, 6]), { ...NO_HOIST, rope: 3, hook: at, held: 0 }, [{ ...on('crate'), at: 'hung' }], place, CALM, 0);
    expect(h.hook[0]).toBeCloseTo(38 - ITEMS.crate.half[1], 2);
  });
  it('a taut rope with a heavy load pulls a little, a slack or short one does not', () => {
    const beam: Item = { ...on('beam'), at: 'hung' };
    const pull = (h: Partial<Hoist>) => tug(body([0, 0, 20]), { ...NO_HOIST, rope: 5, held: 0, hook: [3, 0, 20 - 0.12 - 4], ...h }, [beam]);
    expect(pull({})[0]).toBeCloseTo((3 * 0.09 * 3 * 9.81 * DT) / 5, 9);
    expect(pull({})[2]).toBe(0);
    for (const none of [{ held: -1 }, { hook: [1, 0, 18] as Vec3 }, { rope: 0.35 }]) expect(pull(none)).toEqual([0, 0, 0]);
  });
});

describe('falling', () => {
  const fall = (i: Item, wind: Vec3 = CALM) => loadsAfter(heli, body([0, 0, 90]), NO_HOIST, [i], place, () => wind, 0);
  const at = (kind: ItemKind, p: Vec3, v: Vec3, state: Item['at'] = 'fall'): Item => ({ ...on(kind, 9, 9), p, v, at: state });
  it('the parachute opens above six metres once it really falls, sinks at 2.2 m/s and goes with the wind', () => {
    const h = ITEMS.parcel.half[2];
    expect(fall(at('parcel', [0, 0, 6.1 + h], [0, 0, -1.1])).items[0]!.at).toBe('chute');
    expect(fall(at('parcel', [0, 0, 5.9 + h], [0, 0, -1.1])).items[0]!.at).toBe('fall');
    expect(fall(at('parcel', [0, 0, 30], [0, 0, -0.9])).items[0]!.at).toBe('fall');
    let i = at('parcel', [0, 0, 60], [12, 0, 0], 'chute');
    for (let k = 0; k < 300; k++) i = fall(i, [5, 0, 0]).items[0]!;
    expect(i.v[0]).toBeCloseTo(3, 2);
    expect(i.v[2]).toBeCloseTo(-2.2, 2);
  });
  it('touches down: set where it is, or lost when it breaks, sinks or leaves the area', () => {
    const down = (kind: ItemKind, x: number, v: number) => fall(at(kind, [x, 0, ITEMS[kind].half[2] + 0.001], [0, 0, v]));
    expect(down('parcel', 0, -9)).toMatchObject({ set: [0], lost: [], items: [{ at: 'rest', p: [0, 0, ITEMS.parcel.half[2]], v: [0, 0, 0] }] });
    expect(down('bulb', 0, -1.4)).toMatchObject({ set: [0], lost: [] });
    expect(down('bulb', 0, -1.6)).toMatchObject({ set: [], lost: [0], items: [{ at: 'rest', p: [9, 9, ITEMS.bulb.half[2]] }] });
    expect(down('pot', 0, -2.3).set).toEqual([0]);
    expect(down('pot', 0, -2.5).lost).toEqual([0]);
    const wet = (kind: ItemKind) => fall(at(kind, [-60, 0, -1 + ITEMS[kind].half[2]], [0, 0, -1]));
    expect([wet('parcel').lost, wet('buoy').set]).toEqual([[0], [0]]);
    for (const p of [[place.half[0] + 0.1, 0, 30], [0, -place.half[1] - 0.1, 30]] as Vec3[]) expect(fall(at('parcel', p, CALM)).lost).toEqual([0]);
  });
  it('a roof holds it, a wall turns it away, a hard blow breaks it', () => {
    let i = at('parcel', [40, 0, 7], [0, 0, 0]);
    for (let k = 0; k < 400 && i.at !== 'rest'; k++) i = fall(i).items[0]!;
    expect(i.at).toBe('rest');
    expect(i.p[2]).toBeGreaterThan(6);
    const wall = fall(at('parcel', [37.9, 0, 3], [5, 0, 0])).items[0]!;
    expect(wall.v[0]).toBeLessThan(0);
    expect(fall(at('bulb', [37.95, 0, 3], [5, 0, 0])).lost).toEqual([0]);
  });
  it('what hangs goes along, and standing loads are left alone', () => {
    const items: Item[] = [{ ...on('parcel'), at: 'hung' }, on('crate', 5)];
    const h = { ...NO_HOIST, held: 0, hook: [1, 2, 10] as Vec3, swing: [1, 0, 0] as Vec3 };
    const r = loadsAfter(heli, body([1, 2, 12]), h, items, place, () => CALM, 0);
    expect(r.items[0]).toMatchObject({ p: [1, 2, 10 - ITEMS.parcel.half[2]], v: [1, 0, 0] });
    expect(r.items[1]).toBe(items[1]);
    const inside = loadsAfter(planeOf('trainer'), body([1, 2, 12], [9, 0, 0]), h, items, place, () => CALM, 0);
    expect(inside.items[0]).toMatchObject({ p: [1, 2, 12], v: [9, 0, 0] });
    const pod: Item[] = [{ ...on('tank'), at: 'hung' }];
    expect(loadsAfter(planeOf('crane'), body([0, 0, 12]), { ...NO_HOIST, pod: 0 }, pod, place, () => CALM, 0).items[0]!.p[2]).toBeCloseTo(12 - ITEMS.tank.half[2], 9);
    const all = [on('crate', 5)];
    expect(loadsAfter(heli, body([0, 0, 9]), NO_HOIST, all, place, () => CALM, 0)).toEqual({ items: all, set: [], lost: [] });
    // Nobody holds it any more: it falls.
    expect(loadsAfter(heli, body([0, 0, 9]), NO_HOIST, items, place, () => CALM, 0).items[0]!.at).toBe('fall');
  });
});

describe('storm and yard, exactly', () => {
  it('a calm place gets gusts of its own, along one direction and a little to its sides', () => {
    const all = Array.from({ length: 900 }, (_, i) => airAt(place, 'gusts', [0, 0, 30], i / 3, 0));
    const along = all.map((w) => w[0] * 0.8 + w[1] * 0.6);
    const across = all.map((w) => w[1] * 0.8 - w[0] * 0.6);
    expect(Math.min(...along)).toBeGreaterThanOrEqual(-1e-9);
    expect(Math.max(...along)).toBeGreaterThan(3);
    expect(Math.max(...along)).toBeLessThan(2.4 * 1.45 + 1e-9);
    expect(Math.max(...across.map(Math.abs))).toBeLessThan(2.4 * 1.45 * 0.5 + 1e-9);
    expect(Math.max(...across.map(Math.abs))).toBeGreaterThan(0.8);
    expect(Math.max(...all.map((w) => Math.abs(w[2])))).toBeLessThan(0.7);
    expect(length(sub(airAt(place, 'gusts', [0, 0, 30], 5, 1), airAt(place, 'gusts', [0, 0, 30], 5, 2)))).toBeGreaterThan(0.01);
  });
  it('a spot is dry, level, free beside and above, and not near the edge', () => {
    expect(spotAt(place, 0, 0, 1, 1)).toEqual([0, 0, 0]);
    expect(spotAt(place, -60, 0, 1, 1)).toBeNull();
    expect(spotAt(place, -50.5, 0, 1, 1)).toBeNull();
    expect(spotAt(place, 37.6, 0, 1, 1)).toBeNull();
    expect(spotAt(place, 34, 0, 1, 1)).not.toBeNull();
    expect(spotAt(place, place.half[0] - 29, 0, 1, 1)).toBeNull();
    expect(spotAt({ ...place, ground: (x) => x * 0.3 }, 0, 0, 9, 1)).toBeNull();
    expect(spotAt({ ...place, ground: (x) => x * 0.1 }, 0, 0, 9, 1)).not.toBeNull();
  });
});
