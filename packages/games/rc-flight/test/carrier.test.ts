import { describe, expect, it } from 'vitest';
import { landed, RINGS } from '../src/figures';
import { attitude, length, sub, type Vec3 } from '../src/math';
import type { Assist, Sticks } from '../src/physics';
import { flyTo } from '../src/pilot';
import { clearance, deckAt, floorAt, overWater, pilotAt, wayFree } from '../src/place';
import { ARCH, carrier, DECK, HALL, TARGET } from '../src/places/carrier';
import { classOf, PLANE_IDS, planeOf, type PlaneId } from '../src/planes';
import { isValidState, newFlight, offTarget, onTarget, step, type FlightState, type Mode } from '../src/rules';
import { CRUISE, run } from './fly';

const near = (plane: PlaneId, p: Vec3, o: { assist?: Assist; mode?: Mode; h?: number } = {}): FlightState => ({
  ...newFlight({ seed: 5, place: 'carrier', plane, mode: o.mode ?? 'stunt', assist: o.assist ?? 'steady' }),
  phase: 'flying', since: 9999, air: 9999, clock: 100,
  body: { p, v: [planeOf(plane).cruise * Math.cos(o.h ?? 0), planeOf(plane).cruise * Math.sin(o.h ?? 0), 0], q: attitude(o.h ?? 0, 0, 0), w: [0, 0, 0] }
});
/** Flies on until the aircraft stands or something happens to it. */
function settle(s: FlightState, sticks: (s: FlightState) => Partial<Sticks>): FlightState {
  for (let i = 0; i < 25 * 60 && s.phase === 'flying' && !(s.ground && length(s.body.v) < 0.1); i++) s = step(s, { ...CRUISE, ...sticks(s) });
  return s;
}
const decks = (s: FlightState) => s.figures.filter((f) => f.kind === 'deck');

/** Helicopters come down where they are: `rotor.test.ts`. */
const WINGS = PLANE_IDS.filter((p) => classOf(p) === 'wings');

describe('landing on the deck', () => {
  it('works with "Steady" and every aircraft: towards the rings with the motor off', () => {
    for (const plane of WINGS)
      for (const y of [-4, 0, 5]) {
        const s = settle(near(plane, [TARGET[0] - 60, y, DECK + 5]), (q) => ({ ...(q.ground ? {} : flyTo(planeOf(plane), q.body, [Math.max(TARGET[0] + 2, q.body.p[0] + 10), 0, DECK])), throttle: 0 }));
        expect(s, `${plane} ${y}`).toMatchObject({ phase: 'flying', ground: true, landings: 1, mishaps: 0 });
        expect(decks(s)).toHaveLength(1);
        // Inside the rings from this distance; those that sink quicker just before them.
        if (!['biplane', 'flyingboat', 'gyro'].includes(plane)) expect(decks(s)[0]!.points.some(([why]) => why === 'centre'), plane).toBe(true);
        expect(onTarget(s)).toBe(true);
        expect(isValidState(s)).toBe(true);
      }
  });
  it('works with "Helped" as the help page says: level above the deck, motor off, let go', () => {
    for (const plane of WINGS)
      for (const up of [1.2, 2]) {
        const s = settle(near(plane, [-82, 0, DECK + up], { assist: 'helped' }), (q) => ({ throttle: q.body.p[0] < -58 ? 0.4 : 0 }));
        expect(s, `${plane} ${up}`).toMatchObject({ phase: 'flying', ground: true, mishaps: 0 });
        expect(decks(s).length).toBeGreaterThan(0);
      }
  });
  it('counts more the nearer to the middle, and the rings drawn are the rings that count', () => {
    expect([0, 1.5, 1.6, 3.5, 5.4, 5.6, 50].map((far) => landed(far).points)).toEqual([[['figure', 10], ['centre', 10]], [['figure', 10], ['centre', 10]], [['figure', 10], ['centre', 7]], [['figure', 10], ['centre', 7]], [['figure', 10], ['centre', 4]], [['figure', 10]], [['figure', 10]]]);
    for (const [r] of RINGS) expect(carrier.strips!.some((s) => s.points.length > 20 && s.points.every(([x, y]) => Math.abs(Math.hypot(x - TARGET[0], y - TARGET[1]) - r) < 1e-9))).toBe(true);
  });
  it('is not given for the hall below, for rolling, or in a flight without points', () => {
    const hall = settle(near('trainer', [-50, 0, HALL.floor + 1], { h: 0 }), () => ({ throttle: 0, pitch: -0.4 }));
    expect(hall).toMatchObject({ ground: true, landings: 1 });
    expect([onTarget(hall), decks(hall).length]).toEqual([false, 0]);
    const free = settle(near('trainer', [TARGET[0] - 30, 0, DECK + 1.5], { mode: 'free' }), () => ({ throttle: 0, pitch: -0.4 }));
    expect(free).toMatchObject({ ground: true, landings: 1, figures: [] });
    expect(offTarget(free)).toBeLessThan(40);
    expect(offTarget(newFlight({ seed: 1 }))).toBe(Infinity);
    const taxi = run(free, 2, { throttle: 0.2 });
    expect(taxi.landings).toBe(1);
  });
  it('gives way to a hard landing: a tumble, then the flight goes on', () => {
    let s = near('trainer', [TARGET[0], 0, DECK + 6], { assist: 'manual' });
    s = { ...s, body: { ...s.body, q: attitude(0, -1, 0), v: [5, 0, -9] } };
    s = settle(s, () => ({}));
    expect(s).toMatchObject({ phase: 'tumble', lastCrash: 'ground' });
    expect(run(s, 4)).toMatchObject({ phase: 'flying' });
  });
  it('one can roll off the bow and fly on', () => {
    const s = settle(near('trainer', [TARGET[0] - 30, 0, DECK + 1.5], { mode: 'free' }), () => ({ throttle: 0, pitch: -0.4 }));
    const off = run(s, 14, { throttle: 1, pitch: 0.3 });
    expect(off).toMatchObject({ phase: 'flying', ground: false, mishaps: 0 });
  });
});

describe('the ship', () => {
  it('has a hall open from end to end and an arch to fly through', () => {
    expect(wayFree(carrier, [HALL.from - 8, 0, 7.8], [1, 0, 0], HALL.to - HALL.from + 20, 2.2)).toBe(true);
    expect(wayFree(carrier, [ARCH.x + 10, ARCH.y, 5.5], [-1, 0, 0], 20, 2)).toBe(true);
    expect(clearance(carrier, [ARCH.x, ARCH.y, 11])).toBeLessThan(0);
    expect(clearance(carrier, [0, HALL.half + 0.3, 8])).toBeLessThan(0.1);
    // Rolling on the deck is no flight through the hall.
    const hall = carrier.passages[0]!;
    expect(hall.p[2] + hall.r).toBeLessThan(DECK);
  });
  it('has a deck without gaps along the runway, water beside it, and the pilot on it', () => {
    for (let x = -61; x < 65; x += 0.5) expect(deckAt(carrier, x, 0, DECK + 1), `${x}`).toBeCloseTo(DECK, 9);
    expect(deckAt(carrier, 0, 0, HALL.floor + 1)).toBeCloseTo(HALL.floor, 9);
    expect(floorAt(carrier, 0, -30, 20)).toBe(0);
    expect(overWater(carrier, 0, -30, 20)).toBe(true);
    expect(pilotAt(carrier)[2]).toBeCloseTo(DECK, 1);
  });
  it('is not touched by what moves around it', () => {
    const still = { ...carrier, movers: [] };
    for (const m of carrier.movers!)
      for (let t = 0; t < 300; t += 0.5) {
        const { p } = m.pose(t)!;
        if (m.id === 'radar') continue;
        expect(overWater(carrier, p[0], p[1]), `${m.id} ${t}`).toBe(true);
        expect(clearance({ ...still, water: -9 }, [p[0], p[1], 1.5])).toBeGreaterThan(2.6);
        const q = m.pose(t + 0.5)!.p;
        expect(length(sub(p, q))).toBeLessThan(3);
      }
  });
});
