import { describe, expect, it } from 'vitest';
import { GEAR, GEAR_IDS } from '../src/gear';
import { length, scale } from '../src/math';
import { onSlope } from '../src/mountain';
import { DT, move, under, type Body } from '../src/physics';
import { arrowsOf, barOf, CALM, causesOf, sense, HOLD, sharesOn, sumOf, type Feel } from '../src/pace';
import { brakesByHand } from '../src/rules';
import { plain } from './plain';

const slope = plain();
const powder = plain({ piste: [[0, 0.01], [1000, 0.01]] });
const down = (speed: number, more: Partial<Body> = {}): Body => {
  const long = Math.hypot(1, 0.25);
  return { p: [300, 3, slope.height(300, 3)], v: [speed / long, 0, (-0.25 * speed) / long], h: 0, lean: 0, ground: true, wing: false, legs: 0, swing: 0, since: 50, ...more };
};
const at = (steer: number, pace: number) => ({ steer, pace });

describe('the shares', () => {
  it('add up to what the physics does, on piste and powder, crouched, braking, in the lee, sliding', () => {
    for (const gear of GEAR_IDS)
      for (const m of [slope, powder])
        for (const speed of [6, 13, 22])
          for (const [pace, legs] of [[0, 0], [1, 1], [-1, 0], [-0.4, 0]] as const)
            for (const lee of [0, 1])
              for (const h of [0, 0.25]) {
                // Along the ground as it is here: powder lies in small waves.
                const v = scale(onSlope(under(m, [300, 3, 0], [1, 0, 0]), 0).f, speed);
                const b = down(speed, { p: [300, 3, m.height(300, 3)], v, h, legs });
                const real = (length(move(m, GEAR[gear], b, at(0, pace), [0, 0, 0], lee).body.v) - speed) / DT;
                const told = sumOf(sharesOn(m, GEAR[gear], b, at(0, pace), lee));
                expect(Math.abs(told - real), `${gear} ${speed} ${pace} ${lee} ${h}: ${told} ${real}`).toBeLessThan(0.12 + 0.12 * Math.abs(real));
              }
  });
  it('are nothing in the air and at a standstill', () => {
    expect(sumOf(sharesOn(slope, GEAR.ski, down(20, { ground: false }), at(0, 0), 0))).toBe(0);
    expect(sumOf(sharesOn(slope, GEAR.ski, down(0), at(0, 0), 0))).toBe(0);
  });
});

describe('the words', () => {
  const told = (m: typeof slope, b: Body, pace: number, lee = 0, legs = 0) => {
    const i = at(0, pace);
    return causesOf(GEAR.ski, b, i, lee, sharesOn(m, GEAR.ski, b, i, lee), legs);
  };
  it('name what the player does before what the mountain does', () => {
    expect(told(slope, down(20), 1)).toEqual({ up: 'crouch', down: null });
    expect(told(slope, down(20), 0, 1)).toMatchObject({ up: 'lee' });
    expect(told(slope, down(14), 0, 0, 2)).toMatchObject({ up: 'legs' });
    expect(told(slope, down(5), 0)).toMatchObject({ up: 'push' });
  });
  it('tell the helping hand from the player when somebody brakes', () => {
    const i = at(0, -1);
    const shares = sharesOn(slope, GEAR.ski, down(20), i, 0);
    expect(causesOf(GEAR.ski, down(20), i, 0, shares, 0, true).down).toBe('help');
    expect(causesOf(GEAR.ski, down(20), i, 0, shares, 0, false).down).toBe('brake');
    expect(sense(slope, GEAR.ski, CALM, down(20), down(20), i, 0, true).down).toBe('help');
    const press = (pace: number) => ({ steer: 0, pace, act: false });
    expect([brakesByHand(press(0), press(-0.6)), brakesByHand(press(-1), press(-1)), brakesByHand(press(0), press(0)), brakesByHand(press(1), press(1))]).toEqual([true, false, false, false]);
  });
  it('name what brakes most', () => {
    expect(told(slope, down(20), -1).down).toBe('brake');
    expect(told(powder, down(20), 1).down).toBe('loose');
    expect(told(slope, down(15, { h: 0.5 }), 0).down).toBe('slide');
    expect(told(slope, down(15, { v: [15, 0, 0] }), 1).down).toBe('flat');
  });
  it('tell of the wind to who stands up at speed, and are silent when nothing matters', () => {
    expect(told(slope, down(22), 0).down).toBe('wind');
    expect(told(slope, down(22), 1).down).toBeNull();
    expect(told(slope, down(12), 0)).toEqual({ up: null, down: null });
    expect(told(slope, down(22, { ground: false }), 1)).toEqual({ up: null, down: null });
  });
  it('know a steep place', () => {
    const steep = down(15, { v: [13, 0, -7.5] });
    expect(told(slope, steep, 0).up).toBe('steep');
  });
});

describe('the gauge', () => {
  const ride = (f: Feel, ticks: number, before: Body, now: Body, pace = 0) => {
    for (let i = 0; i < ticks; i++) f = sense(slope, GEAR.ski, f, before, now, at(0, pace), 0);
    return f;
  };
  it('follows the change of speed with a little delay', () => {
    const [a, b] = [down(15), down(15 + 3 * DT)];
    const soon = ride(CALM, 3, a, b).trend;
    expect(soon).toBeGreaterThan(0.2);
    expect(soon).toBeLessThan(1);
    expect(ride(CALM, 120, a, b).trend).toBeCloseTo(3, 1);
    expect(ride(CALM, 600, a, down(1)).trend).toBeGreaterThanOrEqual(-15);
  });
  it('keeps a word long enough to read it', () => {
    let f = sense(slope, GEAR.ski, CALM, down(20), down(20), at(0, 1), 0);
    expect(f.up).toBe('crouch');
    f = ride(f, HOLD - 1, down(20), down(20), -1);
    expect(f).toMatchObject({ up: 'crouch', down: 'brake' });
    expect(ride(f, 3, down(20), down(20), -1).up).toBeNull();
  });
  it('tells of the legs for a moment after they worked, not of crouching down', () => {
    const [low, up] = [down(15, { legs: 0.5, swing: 0.4 }), down(15.1, { legs: 0.42, swing: 0.5 })];
    const f = ride(CALM, 6, low, up);
    expect(f.legs).toBeGreaterThan(1);
    expect(f.up).toBe('legs');
    expect(ride(f, 200, up, up).legs).toBeLessThan(0.05);
    expect(ride(CALM, 6, up, low).legs).toBe(0);
  });
  it('has arrows and a bar for it', () => {
    expect([-5, -1, -0.2, 0.2, 1, 5].map(arrowsOf)).toEqual([-2, -1, 0, 0, 1, 2]);
    const { now, soon } = barOf(16, 2);
    expect(now).toBe(0.5);
    expect(soon).toBeGreaterThan(now);
    expect(barOf(16, -2).soon).toBeLessThan(now);
    expect(barOf(40, 5)).toEqual({ now: 1, soon: 1 });
  });
});
