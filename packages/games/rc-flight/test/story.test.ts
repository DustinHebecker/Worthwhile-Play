import { describe, expect, it } from 'vitest';
import { itemAt, type Item } from '../src/cargo';
import { crewOf, MISSION_IDS, missionOf, weatherIn, type MissionId, type Step } from '../src/missions';
import { HZ, NO_STICKS } from '../src/physics';
import { deviceOf, endFlight, firesOf, isValidState, launch, newFlight, siteOf, step, switched, withLoad, type FlightState } from '../src/rules';
import { beginStory, EASE, easedFor, fulfilled, given, goalAt, goalOf, inView, isOpen, isStory, joined, limitOf, nextMission, NO_PROGRESS, noteStory, partsOf, PATIENCE, readProgress, shareOf, standsIn, stepOf, storyAfter, wanted, type Progress, type Story } from '../src/story';
import { bridges } from '../src/places/bridges';
import type { Vec3 } from '../src/math';

const fly = (mission: MissionId, over: Partial<Story> = {}): FlightState => {
  const s = newFlight({ seed: 1, mode: 'story', mission });
  return { ...s, phase: 'flying', story: { ...s.story!, ...over } };
};
const at = (s: FlightState, p: Vec3, v: Vec3 = [0, 0, 0]): FlightState => ({ ...s, body: { ...s.body, p, v } });
const after = (s: FlightState) => storyAfter(s.story!, s, siteOf(s));
const zoneOf = (s: Step | undefined) => (s && 'zone' in s ? s.zone : { p: [0, 0, 0] as Vec3, r: 0 });

describe('a flight of the story', () => {
  it('brings place, light, weather, loads and fires of its mission, and an aircraft it offers', () => {
    const s = newFlight({ seed: 1, mode: 'story', mission: 'bulb', plane: 'jumbo', place: 'cave', time: 'night', weather: 'fog' });
    expect(s).toMatchObject({ mode: 'story', place: 'cliff', plane: 'heli', time: 'dusk', weather: 'clear', story: { id: 'bulb', step: 0, count: 0, astray: 0, ease: false, out: false } });
    expect(s.items.map((i) => [i.kind, i.at])).toEqual([['bulb', 'hung']]);
    expect(s.hoist.held).toBe(0);
    expect(newFlight({ seed: 1, mode: 'story', mission: 'medicine', plane: 'gyro' }).plane).toBe('gyro');
    const drill = newFlight({ seed: 1, mode: 'story', mission: 'drill' });
    expect(firesOf(drill)).toEqual(missionOf('drill').fires);
    expect(drill.heat).toEqual([1, 1]);
  });
  it('starts where the mission says', () => {
    expect(newFlight({ seed: 1, mode: 'story', mission: 'cargo' }).body.p.slice(0, 2)).toEqual([20, -14]);
    expect(newFlight({ seed: 1, mode: 'story', mission: 'parcel' }).body.p).toEqual(bridges.start.p);
  });
  it('begins with the first mission if none is named', () => expect(newFlight({ seed: 1, mode: 'story' }).story!.id).toBe('parcel'));
  it('has no story in the other modes', () => {
    for (const mode of ['free', 'timed', 'race', 'stunt'] as const) expect('story' in newFlight({ seed: 1, mode, mission: 'pizza' })).toBe(false);
  });
  it('is over when the last step is done, and only then', () => {
    const s = at(fly('mail', { step: 1 }), missionOf('mail').steps[1]!.do === 'reach' ? [...zoneOf(missionOf('mail').steps[1]).p.slice(0, 2), 20] as unknown as Vec3 : [0, 0, 0]);
    const next = step(s, NO_STICKS);
    expect(next.phase).toBe('finished');
    expect(next.story!.step).toBe(2);
    expect(isValidState(next)).toBe(true);
    // Ended by hand it is not fulfilled.
    expect(fulfilled(endFlight(s).story!)).toBe(false);
  });
  it('is checked when it is read: nothing may differ from its mission', () => {
    const s = launch(newFlight({ seed: 1, mode: 'story', mission: 'medicine' }), 60);
    expect(isValidState(s)).toBe(true);
    const { story, ...without } = s;
    for (const bad of [without, { ...s, mode: 'free' }, { ...s, place: 'bridges' }, { ...s, time: 'night' }, { ...s, weather: 'fog' }, { ...s, plane: 'jumbo' }, { ...s, items: [] }, { ...s, items: [{ ...s.items[0]!, kind: 'food' }] }, { ...s, heat: [1] }, { ...s, story: { ...story, id: 'moon' } }, { ...s, story: { ...story, out: true } }, { ...s, story: { ...story, step: 2 } }, { ...s, story: null }]) expect(isValidState(bad), JSON.stringify(bad).slice(-90)).toBe(false);
    expect(isValidState({ ...s, phase: 'finished', timer: 0, story: { ...story, out: true } })).toBe(true);
    expect(isValidState({ ...newFlight({ seed: 1 }), story })).toBe(false);
  });
  it('tells a story record from junk', () => {
    const good = beginStory('mail', true);
    expect(isStory(good)).toBe(true);
    for (const bad of [null, 3, {}, { ...good, step: 3 }, { ...good, step: -1 }, { ...good, step: 0.5 }, { ...good, count: -1 }, { ...good, astray: 'x' }, { ...good, ease: 1 }, { ...good, out: undefined }]) expect(isStory(bad)).toBe(false);
  });
});

describe('the steps', () => {
  it('reach: in the pillar, in flight and not too high', () => {
    const s = fly('parcel');
    const { p, r } = zoneOf(stepOf(s.story!) ?? undefined);
    const done = (x: FlightState) => after(x).story.step === 1;
    expect(done(at(s, [p[0] + r - 0.1, p[1], p[2] + 59]))).toBe(true);
    expect(done(at(s, [p[0] + r + 0.1, p[1], p[2] + 5]))).toBe(false);
    expect(done(at(s, [p[0], p[1], p[2] + 61]))).toBe(false);
    expect(done({ ...at(s, p), phase: 'tumble' })).toBe(false);
  });
  it('land: on the ground in the ring, standing still', () => {
    const s = fly('mail');
    const { p, r } = zoneOf(missionOf('mail').steps[0]);
    const done = (x: FlightState) => after(x).story.step === 1;
    const stood: FlightState = { ...at(s, [p[0] + r - 1, p[1], p[2] + 0.2]), ground: true };
    expect(done(stood)).toBe(true);
    expect(done({ ...stood, ground: false })).toBe(false);
    expect(done(at(stood, stood.body.p, [1.1, 0, 0]))).toBe(false);
    expect(done(at(stood, [p[0] + r + 1, p[1], p[2]]))).toBe(false);
    expect(done(at(stood, [p[0], p[1], p[2] - 4]))).toBe(false);
  });
  it('take: the load hangs on the aircraft', () => {
    const s = fly('fetch');
    expect(after(s).story.step).toBe(0);
    expect(after({ ...s, hoist: { ...s.hoist, held: 0 } }).story.step).toBe(1);
  });
  it('bring: all loads stand in the ring, at its height', () => {
    const s = fly('cargo', { step: 1 });
    const { p, r } = zoneOf(missionOf('cargo').steps[1]);
    const put = (a: Vec3, b: Vec3): FlightState => ({ ...s, items: [itemAt('crate', a), itemAt('crate', b)] });
    const far = s.items[1]!.p;
    expect(after(put(p, far)).story.step).toBe(1);
    expect(partsOf(s.story!, put(p, far))).toEqual([1, 2]);
    expect(after(put(p, [p[0] + r - 0.1, p[1], p[2]])).over).toBe(true);
    expect(standsIn(itemAt('crate', [p[0], p[1], p[2] + 3]), { p, r })).toBe(false);
    expect(standsIn({ ...itemAt('crate', p), at: 'chute' }, { p, r })).toBe(false);
  });
  it('fill and pour: full tank, then the fire out', () => {
    const s = fly('drill');
    expect(after({ ...s, load: 0.9 }).story.step).toBe(0);
    expect(after({ ...s, load: 0.95 }).story.step).toBe(1);
    const pour = fly('drill', { step: 1 });
    expect(after({ ...pour, heat: [0.1, 1] }).story.step).toBe(1);
    expect(after({ ...pour, heat: [-0.2, 1] }).story.step).toBe(2);
    expect(partsOf(pour.story!, pour)).toBeNull();
  });
  it('film: seconds add up while the nose points at it from inside the pillar', () => {
    const s = fly('photo');
    const film = missionOf('photo').steps[0]!;
    if (film.do !== 'film' || typeof film.goal === 'string') throw new Error('film');
    const { p } = film.zone;
    const turn = Math.atan2(film.goal[1] - p[1], film.goal[0] - p[0]);
    const look = (h: number, where: Vec3 = [p[0], p[1], film.goal[2] as number]): FlightState => ({ ...at(s, where), body: { ...s.body, p: where, q: [0, 0, Math.sin(h / 2), Math.cos(h / 2)] } });
    expect(after(look(turn)).story).toMatchObject({ step: 0, count: 1 });
    expect(after(look(turn + 0.45)).story.count).toBe(1);
    expect(after(look(turn + 0.55)).story.count).toBe(0);
    expect(after(look(turn, [p[0] + 12, p[1], film.goal[2] as number])).story.count).toBe(0);
    // Looking away loses nothing.
    const half: FlightState = { ...look(turn + 2), story: { ...s.story!, count: 2 * HZ } };
    expect(after(half).story.count).toBe(2 * HZ);
    expect(shareOf(half.story!)).toBeCloseTo(0.5);
    expect(after({ ...look(turn), story: { ...s.story!, count: 4 * HZ - 1 } }).story).toMatchObject({ step: 1, count: 0 });
  });
  it('film: neither too far, nor straight above, nor through a wall', () => {
    const s = fly('photo');
    const body = (p: Vec3, h = 0) => ({ ...s.body, p, q: [0, 0, Math.sin(h / 2), Math.cos(h / 2)] as const });
    const open: Vec3 = [-40, 0, 60];
    const seen = (p: Vec3, goal: Vec3) => inView(siteOf(s), 'camdrone', body(p), goal, 0);
    expect(seen(open, [open[0] + 80, 0, 60])).toBe(true);
    expect(seen(open, [open[0] + 91, 0, 60])).toBe(false);
    expect(seen(open, [open[0] + 1, 0, 60])).toBe(false);
    expect(seen(open, [open[0] + 20, 0, 75])).toBe(true);
    expect(seen(open, [open[0] + 20, 0, 85])).toBe(false);
    // The hill is in between.
    expect(seen([-40, 0, 5], [40, 0, 5])).toBe(false);
  });
  it('film what moves where it is now', () => {
    const { place } = missionOf('show');
    expect(goalAt(place, 'train-0', 0)).not.toEqual(goalAt(place, 'train-0', 600));
    expect(goalAt(place, 'nobody', 0)).toBeNull();
    expect(goalAt(place, [1, 2, 3], 5)).toEqual([1, 2, 3]);
  });
});

describe('the steps of later missions', () => {
  it('fly: gate after gate, each in its direction, and no jump counts', () => {
    const s = fly('express');
    const [a, b] = siteOf(s).course as unknown as [{ p: Vec3 }, { p: Vec3 }];
    const at1 = (g: { p: Vec3 }, d: number): Vec3 => [g.p[0] + d, g.p[1], g.p[2]];
    const go = (from: Vec3, to: Vec3, x: FlightState = s) => storyAfter(x.story!, at(x, to), siteOf(x), from).story;
    expect(goalOf(s.story!, s, siteOf(s))).toMatchObject({ p: a.p, gate: true });
    expect(go(at1(a, -0.1), at1(a, 0.1)).count).toBe(1);
    expect(go(at1(a, 0.1), at1(a, -0.1)).count).toBe(0);
    expect(go(at1(a, -3), at1(a, 0.1)).count).toBe(0);
    expect(go(at1(b, -0.1), at1(b, 0.1)).count).toBe(0);
    const last = siteOf(s).course.length - 1;
    const g = siteOf(s).course[last]!;
    const end = go([g.p[0] - Math.cos(g.h) * 0.1, g.p[1] - Math.sin(g.h) * 0.1, g.p[2]], [g.p[0] + Math.cos(g.h) * 0.1, g.p[1] + Math.sin(g.h) * 0.1, g.p[2]], fly('express', { count: last }));
    expect(end.step).toBe(1);
    expect(partsOf(s.story!, s)).toEqual([0, last + 1]);
  });
  it('crash: in the ring, once it lies still', () => {
    const s = fly('crash', { step: 1 });
    const { p, r } = zoneOf(missionOf('crash').steps[1]);
    const down = (where: Vec3, timer: number): FlightState => ({ ...at(s, where), phase: 'tumble', timer });
    expect(after(down(p, 1)).over).toBe(true);
    expect(after(down(p, 2)).over).toBe(false);
    expect(after(down([p[0] + r + 1, p[1], p[2]], 1)).over).toBe(false);
    expect(after(at(s, p)).over).toBe(false);
  });
  it('take: a module in the frame counts as well as a load on the hook', () => {
    const s = newFlight({ seed: 1, mode: 'story', mission: 'modules' });
    expect(s.hoist).toMatchObject({ pod: 0, held: -1 });
    expect(s.items[0]!.at).toBe('hung');
    const two = fly('modules', { step: 1 });
    expect(after({ ...two, hoist: { ...two.hoist, pod: 1 } }).story.step).toBe(2);
    expect(after(two).story.step).toBe(1);
  });
  it('pour: no mark at the fire while the tank is empty', () => {
    const s = fly('smoke', { step: 1 });
    expect(goalOf(s.story!, s, siteOf(s))).toBeNull();
    expect(goalOf(s.story!, { ...s, load: 1 }, siteOf(s))).toEqual(missionOf('smoke').fires[0]);
  });
  it('another aircraft takes over where its step says so, and the flight is checked against it', () => {
    const s = fly('relay');
    const bay = zoneOf(missionOf('relay').steps[0]);
    const next = step({ ...at(s, [bay.p[0], bay.p[1], 0.2]), ground: true, clock: 900, tick: 900 }, NO_STICKS);
    expect(next).toMatchObject({ plane: 'seacopter', phase: 'held', hoist: { held: 0, pod: -1 }, story: { step: 1 } });
    expect(next.items[0]!.at).toBe('hung');
    expect(next.clock).toBeGreaterThan(900);
    expect(step(next, NO_STICKS).clock).toBe(next.clock + 1);
    expect(isValidState(next)).toBe(true);
    expect(isValidState({ ...next, plane: 'flyingboat' })).toBe(false);
    expect(isValidState({ ...s, plane: 'seacopter' })).toBe(false);
  });
});

describe('blasting', () => {
  const at45 = missionOf('charge').steps[1]!;
  const { at: rock, away } = at45.do === 'blast' ? at45 : { at: [0, 0, 0] as Vec3, away: 0 };
  const from = (d: number, over: Partial<Story> = {}): FlightState => {
    const s = fly('charge', { step: 1, ...over });
    return at({ ...s, hoist: { ...s.hoist, held: -1 }, items: [itemAt('charge', [rock[0], rock[1] + 5, 0.13])] }, [rock[0], rock[1] + d, rock[2] + 1]);
  };
  it('the button is only there far enough away, and only once', () => {
    expect(deviceOf(from(away - 1))).toBeNull();
    expect(deviceOf(from(away + 1))).toBe('blast');
    expect(deviceOf({ ...from(away + 1), phase: 'tumble' })).toBeNull();
    expect(deviceOf(from(away + 1, { count: 1 }))).toBeNull();
    expect(switched(from(away - 1)).story!.count).toBe(0);
  });
  it('takes the charge away, and ends the mission once the dust has thinned', () => {
    let s = switched(from(away + 1));
    expect(s.story!.count).toBe(1);
    expect(s.items[0]!.p[2]).toBeLessThan(-30);
    expect(s.on).toBe(false);
    expect(isValidState(s)).toBe(true);
    for (let i = 0; i < 3 * HZ; i++) s = step(s, NO_STICKS);
    expect(s.phase).toBe('flying');
    for (let i = 0; i < HZ; i++) s = step(s, NO_STICKS);
    expect(s.phase).toBe('finished');
    expect(fulfilled(s.story!)).toBe(true);
  });
});

describe('several loads for one ring', () => {
  it('are handed over one after the other at once, and all of them have to arrive', () => {
    const s = fly('supplies', { step: 1 });
    const { p } = zoneOf(missionOf('supplies').steps[1]);
    expect(s.hoist.held).toBe(0);
    const dropped: FlightState = { ...s, hoist: { ...s.hoist, held: -1 }, items: s.items.map((i, k) => (k === 0 ? { ...i, p: [0, 0, 20], at: 'chute' } : i)) };
    const { change, story } = after(dropped);
    expect(change!.hoist.held).toBe(1);
    expect(story.astray).toBe(0);
    const three: FlightState = { ...dropped, items: s.items.map((_, k) => (k < 3 ? itemAt('crate', p) : { ...s.items[3]!, at: 'chute', p: [0, 0, 9] })) };
    expect(after(three).story.step).toBe(1);
    expect(after(three).change).toBeUndefined();
    expect(partsOf(three.story!, three)).toEqual([3, 4]);
    expect(after({ ...three, items: three.items.map(() => itemAt('crate', p)) }).over).toBe(true);
  });
});

describe('a load that is aboard from the start', () => {
  const lost = (astray: number): FlightState => {
    const s = fly('parcel', { step: 2, astray });
    const item: Item = { ...itemAt('parcel', [0, 0, 20]), at: 'rest' };
    return { ...s, items: [item], hoist: { ...s.hoist, held: -1 } };
  };
  it('is aboard again a moment after it came down beside the ring', () => {
    expect(after(lost(0))).toMatchObject({ story: { astray: 1 }, over: false });
    expect(after(lost(0)).change).toBeUndefined();
    const back = after(lost(1.5 * HZ - 1));
    expect(back.story.astray).toBe(0);
    expect(back.change!.items[0]!.at).toBe('hung');
    expect(back.change!.hoist.held).toBe(0);
    // Not while it still falls, nor while the aircraft tumbles.
    const falls = lost(50);
    expect(after({ ...falls, items: [{ ...falls.items[0]!, at: 'chute' }] }).story.astray).toBe(0);
    expect(after({ ...falls, phase: 'tumble' }).story.astray).toBe(0);
  });
  it('is handed over when its step begins, and only if the hands are free', () => {
    const { p } = zoneOf(missionOf('pizza').steps[0]);
    const s = fly('pizza');
    const down: FlightState = { ...s, items: [itemAt('food', p), s.items[1]!], hoist: { ...s.hoist, held: -1 } };
    const { story, change } = after(down);
    expect(story.step).toBe(1);
    expect(change!.hoist.held).toBe(1);
    expect(change!.items[1]!.at).toBe('hung');
    expect(after({ ...down, hoist: { ...down.hoist, held: 1 } }).change).toBeUndefined();
  });
  it('is not given where nothing is wanted', () => {
    expect(wanted(beginStory('mail'), [])).toBe(-1);
    const { items } = newFlight({ seed: 1, mode: 'story', mission: 'cargo' });
    expect(wanted(beginStory('cargo'), items)).toBe(-1);
    expect(wanted({ ...beginStory('cargo'), step: 1 }, items)).toBe(-1);
    // For a later step it is aboard already.
    expect(wanted(beginStory('parcel'), newFlight({ seed: 1, mode: 'story' }).items)).toBe(0);
    const s = fly('mail');
    expect(given(s, -1)).toBe(s);
  });
  it('is not aboard, nor called lost, while somebody flies who has nothing to do with it', () => {
    const s = fly('finale');
    const first = zoneOf(missionOf('finale').steps[0]).p;
    const on = (n: number, plane: FlightState['plane'], more: Partial<FlightState> = {}): FlightState => ({ ...fly('finale', { step: n, astray: 30 }), plane, hoist: { ...s.hoist, held: -1 }, items: [itemAt('parcel', first), { ...itemAt('parcel', [0, 0, -40]), at: 'rest' }], ...more });
    expect([0, 1, 2, 3, 4].map((n) => wanted({ ...s.story!, step: n }, on(n, 'heli').items))).toEqual([-1, -1, -1, -1, 1]);
    for (const x of [on(1, 'firecopter'), on(2, 'firecopter', { load: 1 }), on(3, 'camdrone')]) expect(after(x)).toMatchObject({ story: { astray: 0 } });
    expect(after(on(1, 'firecopter')).change).toBeUndefined();
    // Nothing can be handed to an aircraft that carries nothing, so nothing of it is lost either.
    expect(after({ ...lost(5), plane: 'firecopter' }).story.astray).toBe(0);
    // The flying boat brings the parcel along for the helicopter.
    const relay = newFlight({ seed: 1, mode: 'story', mission: 'relay' });
    expect(relay.hoist.held).toBe(0);
  });
  it('comes down by its parachute after the button', () => {
    let s = step(launch(newFlight({ seed: 1, mode: 'story', mission: 'parcel' }), 1));
    s = withLoad(step({ ...at(s, [20, 96, 40], [10, 0, 0]), phase: 'flying' }, NO_STICKS));
    expect(s.hoist.held).toBe(-1);
    for (let i = 0; i < 90; i++) s = step(s, { ...NO_STICKS, throttle: 0.5 });
    expect(s.items[0]!.at).toBe('chute');
  });
});

describe('a time limit', () => {
  it('ends the mission when it is over, unless the last step is done in that tick', () => {
    const limit = missionOf('medicine').limit! * HZ;
    const s = fly('medicine');
    expect(limitOf(s.story!)).toBe(limit);
    expect(after({ ...s, clock: limit - 1 })).toMatchObject({ over: false, story: { out: false } });
    expect(after({ ...s, clock: limit })).toMatchObject({ over: true, story: { out: true } });
    expect(limitOf(beginStory('parcel'))).toBeNull();
    const last = fly('medicine', { step: 1 });
    const there: FlightState = { ...last, clock: limit, items: [itemAt('medicine', zoneOf(missionOf('medicine').steps[1]).p)] };
    expect(after(there).story).toMatchObject({ step: 2, out: false });
    // Over is over.
    const out: FlightState = { ...s, story: { ...s.story!, out: true } };
    expect(after(out)).toEqual({ story: out.story, over: true });
    expect(goalOf(out.story!, out, siteOf(out))).toBeNull();
  });
  it('is longer after two missed ones', () => {
    expect(limitOf(beginStory('medicine', true))).toBe(Math.round(missionOf('medicine').limit! * EASE * HZ));
    expect(newFlight({ seed: 1, mode: 'story', mission: 'medicine', ease: true }).story!.ease).toBe(true);
  });
});

describe('the goal that is shown', () => {
  const goal = (s: FlightState) => goalOf(s.story!, s, siteOf(s));
  it('is the zone, the next load or the next fire', () => {
    expect(goal(fly('parcel'))).toEqual(zoneOf(missionOf('parcel').steps[0]));
    const s = fly('cargo');
    expect(goal(s)).toMatchObject({ p: s.items[0]!.p });
    const both = fly('cargo', { step: 1 });
    expect(goal({ ...both, hoist: { ...both.hoist, held: 0 } })).toEqual(zoneOf(missionOf('cargo').steps[1]));
    const one: FlightState = { ...both, items: [itemAt('crate', zoneOf(missionOf('cargo').steps[1]).p), both.items[1]!] };
    expect(goal(one)).toMatchObject({ p: both.items[1]!.p });
    expect(goal(fly('drill'))).toBeNull();
    expect(goal({ ...fly('drill', { step: 3 }), load: 1 })).toEqual(missionOf('drill').fires[1]);
  });
  it('is the pillar first, and inside it what is to be filmed', () => {
    const s = fly('photo');
    const film = missionOf('photo').steps[0]!;
    if (film.do !== 'film') throw new Error('film');
    expect(goal(s)).toEqual(film.zone);
    expect(goal(at(s, film.zone.p))).toEqual({ p: film.goal, r: 0 });
  });
});

describe('progress', () => {
  const some: Progress = { done: ['parcel', 'pizza'], late: { medicine: 1 } };
  it('opens the missions one after the other', () => {
    expect(MISSION_IDS.filter((id) => isOpen(NO_PROGRESS, id))).toEqual(['parcel']);
    expect(MISSION_IDS.filter((id) => isOpen(some, id))).toEqual(['parcel', 'pizza', 'fetch']);
    expect(nextMission(NO_PROGRESS)).toBe('parcel');
    expect(nextMission(some)).toBe('fetch');
    expect(nextMission({ done: [...MISSION_IDS], late: {} })).toBe(MISSION_IDS[MISSION_IDS.length - 1]);
    // Done ones stay open even if one before them is missing.
    expect(isOpen({ done: ['drill'], late: {} }, 'drill')).toBe(true);
  });
  it('notes what was done, and how often the time was up', () => {
    const late: Story = { ...beginStory('medicine'), out: true };
    const once = noteStory(some, late);
    expect(once.late.medicine).toBe(2);
    expect(easedFor(once, 'medicine')).toBe(true);
    expect(easedFor(some, 'medicine')).toBe(PATIENCE <= 1);
    const done = noteStory(once, { ...beginStory('medicine'), step: 2 });
    expect(done).toEqual({ done: ['parcel', 'pizza', 'medicine'], late: {} });
    // Ended by hand: nothing to note.
    expect(noteStory(some, beginStory('fetch'))).toBe(some);
    expect(noteStory({ done: [], late: { medicine: 99 } }, late).late.medicine).toBe(99);
  });
  it('is read as untrusted data, and joined from two places', () => {
    for (const junk of [null, 4, 'x', [], {}, { done: 'all', late: 3 }]) expect(readProgress(junk)).toEqual(NO_PROGRESS);
    expect(readProgress({ done: ['pizza', 'moon', 'parcel', 'pizza'], late: { medicine: 2, pizza: 'x', moon: 1, mail: 0 } })).toEqual({ done: ['parcel', 'pizza'], late: { medicine: 2 } });
    expect(joined(some, { done: ['fetch'], late: { medicine: 5, mail: 1 } })).toEqual({ done: ['parcel', 'pizza', 'fetch'], late: { medicine: 1, mail: 1 } });
  });
});

describe('the steps in the town and after it', () => {
  it('follow: near enough and the nose towards it, wherever it is by then; looking away loses nothing', () => {
    const s = fly('parade', { step: 1 });
    const goal = goalAt(siteOf(s), 'cart-0', s.clock)!;
    // From outside the ring road: no house is in between.
    const look = (far: number, off = 0, clock = s.clock): FlightState => {
      const p: Vec3 = [goal[0] + far, goal[1], goal[2] + 5];
      const h = Math.PI + off;
      return { ...at(s, p), clock, body: { ...s.body, p, q: [0, 0, Math.sin(h / 2), Math.cos(h / 2)] } };
    };
    expect(after(look(12)).story).toMatchObject({ step: 1, count: 1 });
    expect(after(look(25)).story.count).toBe(1);
    expect(after(look(26)).story.count).toBe(0);
    expect(after(look(12, 0.6)).story.count).toBe(0);
    expect(after({ ...look(12, 2), story: { ...s.story!, count: 90 } }).story.count).toBe(90);
    // A quarter of a minute later it has gone on.
    expect(after(look(12, 0, s.clock + 15 * HZ)).story.count).toBe(0);
    expect(after({ ...look(12), story: { ...s.story!, count: 12 * HZ - 1 } }).story).toMatchObject({ step: 2, count: 0 });
    expect(shareOf({ ...s.story!, count: 6 * HZ })).toBeCloseTo(0.5);
    // Not while it lies on its back after a mishap.
    expect(after({ ...look(12), phase: 'tumble', timer: 30 }).story.count).toBe(0);
    // A pillar in which one has to stay counts as well; a step without seconds has no share.
    expect(shareOf({ ...fly('fog').story!, count: HZ / 2 })).toBeCloseTo(0.5);
    expect(shareOf(fly('parcel').story!)).toBeNull();
    expect(shareOf({ ...s.story!, step: 3 })).toBeNull();
    expect(goalOf(s.story!, s, siteOf(s))).toEqual({ p: goal, r: 0 });
  });
  it('the weather changes when a step says so, stays so, and belongs to the saved flight', () => {
    const m = missionOf('storm');
    expect(m.steps.map((_, k) => weatherIn(m, k))).toEqual(['cloudy', 'rain', 'gusts']);
    expect(weatherIn(m, 3)).toBe('gusts');
    const s = fly('storm');
    expect(s.weather).toBe('cloudy');
    const zone = zoneOf(m.steps[0]);
    const next = step(at(s, [zone.p[0], zone.p[1], 20]), NO_STICKS);
    expect(next).toMatchObject({ weather: 'rain', story: { step: 1 } });
    expect(isValidState(next)).toBe(true);
    expect(isValidState({ ...next, weather: 'cloudy' })).toBe(false);
    expect(isValidState({ ...s, weather: 'rain' })).toBe(false);
  });
  it('the crane takes over with its winch in the frame, the generator stands where it came down', () => {
    const s = fly('power', { step: 1 });
    const field = zoneOf(missionOf('power').steps[1]);
    const next = step({ ...s, hoist: { ...s.hoist, held: -1 }, items: s.items.map((i, k) => (k ? i : { ...i, at: 'rest' as const, p: field.p })), clock: 900, tick: 900 }, NO_STICKS);
    expect(next).toMatchObject({ plane: 'crane', phase: 'held', hoist: { pod: 1, held: -1 }, story: { step: 2 } });
    expect(next.items.map((i) => i.at)).toEqual(['rest', 'hung']);
    // It hovers by itself only with the steady help.
    const free = (assist: FlightState['assist']) => step({ ...s, assist, hoist: { ...s.hoist, held: -1 }, items: s.items.map((i, k) => (k ? i : { ...i, at: 'rest' as const, p: field.p })), clock: 900, tick: 900 }, NO_STICKS).self;
    expect([free('steady'), free('manual')]).toEqual([true, false]);
    expect(isValidState(next)).toBe(true);
  });
  it('a module at the start goes only to the aircraft that has a frame', () => {
    expect(newFlight({ seed: 1, mode: 'story', mission: 'rooffire', plane: 'crane' }).hoist.pod).toBe(0);
    const s = newFlight({ seed: 1, mode: 'story', mission: 'rooffire', plane: 'firecopter' });
    expect(s.hoist).toMatchObject({ pod: -1, held: -1 });
    expect(isValidState(s)).toBe(true);
  });
  it('the last mission hands over three times and ends with all that belongs to it', () => {
    const m = missionOf('finale');
    expect(m.steps.map((_, k) => crewOf(m, k)?.plane ?? m.planes[0])).toEqual(['trainer', 'firecopter', 'firecopter', 'camdrone', 'heli']);
    const s = fly('finale', { step: 3, count: 10 * HZ - 1 });
    const goal = goalAt(siteOf(s), 'cart-1', 901)!;
    const films: FlightState = { ...at(s, [goal[0] - 10, goal[1], goal[2] + 3]), plane: 'camdrone', clock: 900, tick: 900, hoist: { ...s.hoist, held: -1 }, heat: [-1], items: s.items.map((i, k) => (k ? i : { ...i, at: 'rest' as const, p: zoneOf(m.steps[0]).p })) };
    expect(step({ ...films, body: { ...films.body, q: [0, 0, 0, 1] } }, NO_STICKS)).toMatchObject({ plane: 'heli', hoist: { held: 1 }, story: { step: 4 } });
  });
});
