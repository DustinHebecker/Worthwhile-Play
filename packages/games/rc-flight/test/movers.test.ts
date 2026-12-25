import { describe, expect, it } from 'vitest';
import { attitude, length, sub, type Vec3 } from '../src/math';
import { clearance, deckAt, floorAt, nearest, nearestMover, overWater, type Mover } from '../src/place';
import { bridges, CROSSINGS, RAILWAY, riverAt, trainAt } from '../src/places/bridges';
import { COUNTDOWN, launch, newFlight, step, TUMBLE, type FlightState } from '../src/rules';
import { frameOf, soundsBetween } from '../src/sound';
import { aloft, CRUISE, run } from './fly';

const mover = (id: string): Mover => bridges.movers!.find((m) => m.id === id)!;
/** Seconds at which a train is in the middle of the viaduct. */
const onViaduct = (() => {
  for (let t = 0; t < 60; t += 0.05) if (Math.abs((trainAt(t)?.y ?? 99) - riverAt(RAILWAY)) < 0.3) return t;
  throw new Error('no train');
})();
const at = (seconds: number, s: FlightState): FlightState => ({ ...s, clock: Math.round(seconds * 60) });

describe('the train', () => {
  it('crosses the viaduct again and again, both ways, and is never seen appearing', () => {
    const passes: boolean[] = [];
    let was = trainAt(0);
    for (let t = 0; t < 300; t += 0.1) {
      const now = trainAt(t);
      if (now && was) {
        expect(Math.abs(now.y - was.y)).toBeLessThan(1);
        if (was.y * now.y <= 0) passes.push(now.north);
      }
      // Comes and goes inside the tunnels, with its whole length.
      if (!now !== !was) expect(Math.abs((now ?? was)!.y) - 12).toBeGreaterThan(112);
      was = now;
    }
    expect(passes.length).toBeGreaterThanOrEqual(6);
    expect(passes.slice(0, 4)).toEqual([true, false, true, false]);
    expect(onViaduct).toBeLessThan(15);
  });
  it('drives above the viaduct\'s road and can be hit, front, side and top', () => {
    const { p } = mover('train').pose(onViaduct)!;
    expect(p[2]).toBeGreaterThan(deckAt(bridges, p[0], p[1], 99)!);
    expect(p[2] - deckAt(bridges, p[0], p[1], 99)!).toBeLessThan(0.3);
    const beside = nearest(bridges, [p[0] - 1.6, p[1] - 3.6, p[2] + 2], onViaduct)!;
    expect(beside.d).toBeGreaterThan(0.5);
    expect(beside.d).toBeLessThan(1.6);
    expect(beside.normal()[0]).toBeCloseTo(-1, 2);
    expect(nearest(bridges, [p[0], p[1], p[2] + 1.5], onViaduct)!.d).toBeLessThan(0);
    expect(nearestMover(bridges, [p[0], p[1], p[2] + 1.5], onViaduct + 20)).toBe(null);
    let s = at(onViaduct - 1, aloft({ p: [RAILWAY + 11, p[1] + 4, p[2] + 1.6], h: Math.PI, assist: 'manual' }));
    for (let i = 0; i < 90 && s.phase === 'flying'; i++) s = step(s, CRUISE);
    expect(s).toMatchObject({ phase: 'tumble', lastCrash: 'thing' });
  });
  it('stands still until the first throw and moves on by the clock, also from a stored flight', () => {
    let s = launch(newFlight({ seed: 5 }), COUNTDOWN);
    while (s.phase === 'held') {
      expect(s.clock).toBe(0);
      s = step(s, CRUISE);
    }
    expect(s.clock).toBeLessThanOrEqual(1);
    const half = run(s, 4);
    expect(run(JSON.parse(JSON.stringify(half)) as FlightState, 6)).toEqual(run(s, 10));
  });
  it('whistles once before the viaduct and rumbles when near', () => {
    const calls: number[] = [];
    let s = at(0, aloft({ p: [RAILWAY + 8, 0, 20] }));
    for (let i = 0; i < 85 * 60; i++) {
      const b = { ...s, clock: s.clock + 1 };
      if (soundsBetween(s, b, 'aircraft').some((x) => x.id === 'whistle')) calls.push(trainAt(b.clock / 60)!.y);
      s = b;
    }
    expect(calls).toHaveLength(2);
    expect(calls[0]).toBeCloseTo(-66, 0);
    expect(calls[1]).toBeCloseTo(50, 0);
    const near = at(onViaduct, aloft({ p: [RAILWAY + 8, riverAt(RAILWAY), 16] }));
    expect(frameOf(near, 0.4, 'aircraft').rails).toBeGreaterThan(0.5);
    expect(frameOf(at(onViaduct, aloft({ p: [90, 0, 30] })), 0.4, 'aircraft').rails).toBeLessThan(0.1);
  });
});

describe('what moves', () => {
  it('stays clear of ground, bridges and houses, and of the boat\'s banks', () => {
    for (let t = 0; t < 400; t += 0.5) {
      const balloon = mover('balloon').pose(t)!.p;
      for (const up of [0, 6.4]) expect(clearance(still, [balloon[0], balloon[1], balloon[2] + up])).toBeGreaterThan(up ? 3.95 : 1.5);
      const boat = mover('boat').pose(t)!.p;
      for (const [dx, dy] of [[2.6, 0], [-2.6, 0], [0, 2.6], [0, -2.6]] as const) {
        expect(overWater(bridges, boat[0] + dx, boat[1] + dy)).toBe(true);
        expect(clearance({ ...still, water: -9 }, [boat[0] + dx, boat[1] + dy, 0.6])).toBeGreaterThan(0);
      }
    }
  });
  it('never comes near an aircraft that was set back', () => {
    // Crashed at any moment with the free spot right above the rails, looking along them.
    for (let t = 1; t < 95; t += 2.5)
      for (const h of [Math.PI / 2, -Math.PI / 2, 0]) {
        let s: FlightState = { ...at(t, aloft()), phase: 'tumble', timer: TUMBLE, spots: [{ p: [RAILWAY, 0, 14], h }], mishaps: 1, stumbles: 1 };
        for (let i = 0; i < TUMBLE + 60 * 3.5; i++) {
          s = step(s, CRUISE);
          if (s.phase !== 'tumble') expect(nearestMover(bridges, s.body.p, s.clock / 60)?.d ?? 9, `${t} ${h}`).toBeGreaterThan(0.5);
        }
      }
  });
});
const still = { ...bridges, movers: [] };

describe('decks', () => {
  it('carry only what is above them', () => {
    const y = riverAt(CROSSINGS.stone);
    const top = deckAt(bridges, CROSSINGS.stone, y, 20)!;
    expect(top).toBeCloseTo(11.66, 2);
    expect(deckAt(bridges, CROSSINGS.stone, y, 5)).toBe(null);
    expect(floorAt(bridges, CROSSINGS.stone, y, 5)).toBe(0);
    expect(floorAt(bridges, CROSSINGS.stone, y)).toBe(0);
    expect([overWater(bridges, CROSSINGS.stone, y, 20), overWater(bridges, CROSSINGS.stone, y, 5)]).toEqual([false, true]);
  });
  it('can be landed on: the suspension bridge\'s road', () => {
    const [x, y] = [CROSSINGS.suspension, riverAt(CROSSINGS.suspension)];
    const top = deckAt(bridges, x, y, 20)!;
    const body = { p: [x, y - 14, top + 0.7] as Vec3, v: [0, 6, -0.4] as Vec3, q: attitude(Math.PI / 2, 0, 0), w: [0, 0, 0] as Vec3 };
    const s = run({ ...aloft(), body }, 6, { throttle: 0 });
    expect(s).toMatchObject({ phase: 'flying', ground: true, landings: 1, mishaps: 0 });
    expect(s.body.p[2] - top).toBeLessThan(0.4);
    expect(length(sub(s.body.p, body.p))).toBeLessThan(26);
  });
});
