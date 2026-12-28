import { describe, expect, it } from 'vitest';
import { GEAR } from '../src/gear';
import type { Vec3 } from '../src/math';
import type { Mountain } from '../src/mountain';
import { DT, edgeAt, move, sinkAt, type Body, type Input } from '../src/physics';
import { plain } from './plain';

/** One tick, worked out by hand. */
const G = 9.81;
const level = plain({ grade: [[-200, 0], [2000, 0]], piste: [[-200, 200], [2000, 200]], half: [[-200, 200], [2000, 200]] });
const body = (m: Mountain, x: number, y: number, high: number, v: Vec3, more: Partial<Body> = {}): Body => ({ p: [x, y, m.height(x, y) + high], v, h: 0, lean: 0, ground: high === 0, wing: false, legs: 0, swing: 0, since: 100, ...more });
const tick = (m: Mountain, b: Body, i: Partial<Input> = {}, wind: Vec3 = [0, 0, 0], gear = GEAR.ski): Body => move(m, gear, b, { steer: 0, pace: 0, ...i }, wind).body;

describe('one tick of falling', () => {
  it('drops, is slowed a little, steers a little and turns with the flight', () => {
    const b = tick(level, body(level, 100, 0, 30, [8, 6, -2], { h: 0.2 }), { steer: 0.5, pace: 1 });
    // Along the flight (0.8, 0.6); the push goes to its left.
    const push = 0.5 * 2.2 * DT;
    const v = [8 - 0.6 * push, 6 + 0.8 * push, -2 - G * DT] as const;
    const k = 1 - 0.0025 * Math.hypot(...v) * DT;
    v.forEach((c, n) => expect(b.v[n]).toBeCloseTo(c * k, 9));
    expect(b.h).toBeCloseTo(0.2 + (Math.atan2(v[1], v[0]) - 0.2) * 3 * DT, 9);
    expect(b.legs).toBeCloseTo(4.5 * DT, 9);
    expect(b.lean).toBeCloseTo(0.5 * 11 * 0.5 * DT, 9);
  });
});

describe('one tick under the glider', () => {
  const lifted = plain({ grade: [[-200, 0], [2000, 0]], airs: [{ x: 100, u: 0, r: 20, up: 5, top: 90 }] });
  it('adds sinking, lift, wind and the speed given away', () => {
    const wind: Vec3 = [1, -0.5, 0.4];
    // Through the air at (12, 5): 13 m/s.
    const b = tick(lifted, body(lifted, 100, 0, 40, [13, 4.5, -2], { wing: true, ground: false, h: 0.1, lean: 0.3, legs: 0.4, swing: 1 }), { steer: 0.5, pace: -0.5 }, wind);
    const lean = 0.3 + 0.2 * 2.6 * DT;
    const bank = lean * 0.78;
    const h = 0.1 + ((G * Math.tan(bank) * 1.35) / 13) * DT;
    const change = (11.5 - 13) * 1.15 * DT;
    const carry = ((13 * 1.5 * 1.15) / G) * 0.8;
    const want = -sinkAt(13) / Math.cos(bank) ** 1.5 + carry + 5 + 0.4;
    expect(b.v[2]).toBeCloseTo(-2 + (want + 2) * 3 * DT, 9);
    const side = 3.2 * DT;
    const [wx, wy] = [(12 / 13) * (1 - side) + Math.cos(h) * side, (5 / 13) * (1 - side) + Math.sin(h) * side];
    const long = (13 + change) / Math.hypot(wx, wy);
    expect(b.v[0]).toBeCloseTo(wx * long + 1, 9);
    expect(b.v[1]).toBeCloseTo(wy * long - 0.5, 9);
    expect(b).toMatchObject({ legs: 0, swing: 0 });
    expect(b.lean).toBeCloseTo(lean, 9);
    expect(b.h).toBeCloseTo(h, 9);
  });
  it('limits how much a dive takes and a pull-up gives', () => {
    const want = (speed: number, pace: number) => (tick(level, body(level, 100, 0, 60, [speed, 0, -2], { wing: true, ground: false }), { pace }).v[2] + 2) / (3 * DT) - 2;
    expect(want(24, -1)).toBeCloseTo(-sinkAt(24) + 11.2, 6);
    expect(want(16, 1)).toBeCloseTo(-sinkAt(16) - 11.2, 6);
  });
  it('sinks less the closer the ground, evenly', () => {
    const want = (high: number) => (tick(level, body(level, 100, 0, high, [14.5, 0, -2], { wing: true, ground: false })).v[2] + 2) / (3 * DT) - 2;
    expect(want(6)).toBeCloseTo(-sinkAt(14.5), 6);
    expect(want(3)).toBeCloseTo(-sinkAt(14.5) * 0.87, 6);
  });
});

describe('the edges of the world', () => {
  const m = plain({ centre: [[-300, 10], [-200, 10], [900, 10], [1000, 10]] });
  it('push back, harder the farther out, on both sides', () => {
    expect(edgeAt(m, 300)).toBe(78);
    const push = (y: number) => tick(m, body(m, 300, y, 80, [10, 0, 0], { wing: true, ground: false })).v[1];
    expect(push(10 + 77)).toBe(0);
    expect(push(10 + 83)).toBeCloseTo(-7 * DT * 1.6, 9);
    expect(push(10 - 83)).toBeCloseTo(7 * DT * 1.6, 9);
    expect(push(10 + 178)).toBeCloseTo(-14 * DT * 1.6, 9);
  });
  it('nobody gets away behind the top', () => {
    const along = (x: number, vx: number) => tick(m, body(m, x, 10, 80, [vx, 0, 0], { wing: true, ground: false, h: vx < 0 ? Math.PI : 0 })).v[0];
    const change = 0 * 12 * DT;
    expect(along(-70, -14.5)).toBeCloseTo(-14.5 + 12 * DT + change, 6);
    expect(along(-50, -14.5)).toBeCloseTo(-14.5, 6);
    expect(along(-70, 14.5)).toBeCloseTo(14.5, 6);
  });
});

describe('one tick on the snow', () => {
  it('brakes with the stick down, less on ice, and pushes itself along when slow', () => {
    const icy = plain({ grade: [[-200, 0], [2000, 0]], ice: [{ x: 100, u: 0, long: 200, half: 200 }] });
    const lost = (m: Mountain, v: number, pace: number) => v - tick(m, body(m, 100, 0, 0, [v, 0, 0]), { pace }).v[0];
    const brake = (m: Mountain) => lost(m, 15, -1) - lost(m, 15, 0);
    expect(brake(level)).toBeCloseTo(7 * DT, 2);
    expect(brake(icy)).toBeCloseTo(7 * 0.4 * DT, 2);
    expect(brake(icy) / brake(level)).toBeCloseTo(0.4, 1);
    // Skis skate up to 10 m/s, a board pushes up to 8.
    const gains = (v: number, gear: 'ski' | 'board', pace = 0) => tick(level, body(level, 100, 0, 0, [v, 0, 0]), { pace }, [0, 0, 0], GEAR[gear]).v[0] > v;
    expect([gains(9.5, 'ski'), gains(10.5, 'ski'), gains(7.5, 'board'), gains(8.5, 'board'), gains(3, 'ski', -0.2)]).toEqual([true, false, true, false, false]);
  });
  it('counts the speed won by the legs anew with every crouch', () => {
    const hollow = plain({ grade: [[-200, 0], [2000, 0]], waves: [{ from: 60, to: 140, long: 40, high: 2 }] });
    const down = tick(hollow, body(hollow, 100, 0, 0, [15, 0, 0], { swing: 3 }), { pace: 1 });
    expect(down.legs).toBeCloseTo(4.5 * DT, 9);
    // Crouching in the hollow costs.
    expect(down.swing).toBeLessThan(0);
    const up = tick(hollow, body(hollow, 100, 0, 0, [15, 0, 0], { legs: 0.5, swing: 1 }));
    expect(up.swing).toBeGreaterThan(1);
    const deeper = tick(hollow, body(hollow, 100, 0, 0, [15, 0, 0], { legs: 0.5, swing: 1 }), { pace: 1 });
    expect(deeper.swing).toBeLessThan(1);
    expect(deeper.swing).toBeGreaterThan(0.5);
    // Standing still there is nothing to win.
    expect(tick(hollow, body(hollow, 100, 0, 0, [1, 0, 0], { legs: 0.5 })).v[0]).toBeCloseTo(tick(hollow, body(hollow, 100, 0, 0, [1, 0, 0])).v[0], 9);
  });
});
