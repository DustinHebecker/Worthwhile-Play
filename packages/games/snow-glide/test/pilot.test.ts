import { describe, expect, it } from 'vitest';
import type { MountainDef } from '../src/mountain';
import type { Body } from '../src/physics';
import { drive, inChasm, paceFor, steerFor } from '../src/pilot';
import { plain, SLANTED } from './plain';

const at = (m: ReturnType<typeof plain>, x: number, y: number, more: Partial<Body> = {}): Body => ({ p: [x, y, m.height(x, y)], v: [15, 0, -3.75], h: 0, lean: 0, ground: true, wing: false, legs: 0, swing: 0, since: 100, ...more });
const aloft = (m: ReturnType<typeof plain>, x: number, y: number, high: number, more: Partial<Body> = {}): Body => at(m, x, y, { p: [x, y, m.height(x, y) + high], v: [15, 0, -2.5], ground: false, wing: true, ...more });
/** A post at a place, high enough for whoever flies there. */
const post = (x: number, u: number): Partial<MountainDef> => ({ place: (b) => b.crag(x, u, 1, 60) });

describe('the stick', () => {
  const m = plain();
  it('rests on a good line and leads back to it, the farther the more', () => {
    expect(steerFor(m, at(m, 100, 0))).toBeCloseTo(0, 6);
    // 6 m plus 0.95 s ahead: 20.25 m at 15 m/s.
    expect(steerFor(m, at(m, 100, 2))).toBeCloseTo(Math.atan2(-2, 20.25) * 3.2, 6);
    expect(steerFor(m, at(m, 100, -2))).toBeCloseTo(Math.atan2(2, 20.25) * 3.2, 6);
    expect(steerFor(m, at(m, 100, 0), 3)).toBeCloseTo(Math.atan2(3, 20.25) * 3.2, 6);
    expect(steerFor(m, at(m, 100, 15))).toBe(-1);
  });
  it('looks farther ahead under the glider', () => {
    // 14 m plus 1.7 s: 39.5 m.
    expect(steerFor(m, aloft(m, 100, 4, 60))).toBeCloseTo(Math.atan2(-4, 39.5) * 2.4, 6);
  });
  it('minds where it moves as well as where it points', () => {
    const v = [15 * Math.cos(0.2), 15 * Math.sin(0.2), -3.75] as const;
    expect(steerFor(m, at(m, 100, 0, { v, h: 0.1 }))).toBeCloseTo(-(0.2 * 0.4 + 0.1 * 0.6) * 3.2, 6);
    // Standing still only the tips count.
    expect(steerFor(m, at(m, 100, 0, { v: [0.5, 1, 0], h: 0.1 }))).toBeCloseTo(-0.1 * 3.2, 2);
  });
  it('looks less far along x where the way slants', () => {
    const slanted = plain({ centre: SLANTED, bends: 1 });
    const y = slanted.centre(800);
    const way = Math.atan(0.75);
    const b = at(slanted, 800, y, { v: [15 * Math.cos(way), 15 * Math.sin(way), -3], h: way });
    expect(steerFor(slanted, b)).toBeCloseTo(0, 6);
    const off = { ...b, p: [800, y - 3, slanted.height(800, y - 3)] as const };
    const ahead = 20.25 / 1.25 ** 1.5;
    expect(steerFor(slanted, off)).toBeCloseTo((Math.atan2(slanted.centre(800 + ahead) - y + 3, ahead) - way) * 3.2, 6);
  });
  it('goes round what stands on the line, by the side with room', () => {
    for (const [u, side] of [[-0.6, 1], [0.6, -1]] as const) {
      const n = plain(post(118, u));
      expect(Math.sign(steerFor(n, at(n, 100, 0)))).toBe(side);
      const f = plain(post(135, u * 3));
      expect(Math.sign(steerFor(f, aloft(f, 100, 0, 20)))).toBe(side);
    }
  });
  it('minds nothing that stands aside or far off', () => {
    for (const [x, u] of [[118, 5], [118, -5], [150, 0], [96, 0]] as const) {
      const n = plain(post(x, u));
      expect(steerFor(n, at(n, 100, 0)), `${x} ${u}`).toBeCloseTo(0, 6);
    }
  });
  it('never aims beyond the sides', () => {
    // The line lies outside: it goes for the last place a step inside.
    const n = plain({ half: [[0, 8], [1000, 8]], left: [[0, 5], [1000, 5]], lane: [[0, 9.6], [1000, 9.6]] });
    // From 9.6 in steps of 1.6 the first place within 5 − 1.5 is 3.2.
    expect(steerFor(n, at(n, 100, 3.2))).toBeCloseTo(0, 6);
    const r = plain({ half: [[0, 8], [1000, 8]], left: [[0, 5], [1000, 5]], lane: [[0, -9.6], [1000, -9.6]] });
    expect(steerFor(r, at(r, 100, -6.4))).toBeCloseTo(0, 6);
    const w = plain({ half: [[0, 18], [1000, 18]], left: [[0, 14], [1000, 14]], lane: [[0, 16], [1000, 16]] });
    expect(steerFor(w, aloft(w, 100, 4, 60))).toBeCloseTo(0, 6);
  });
  it('under the glider keeps away from sides it is too low for', () => {
    // The line runs 12 m to the left, the side begins at 14: within 4 m of it one has to be high.
    const n = plain({ half: [[0, 30], [1000, 30]], left: [[0, 20.5], [1000, 20.5]], lane: [[0, 12], [1000, 12]], grade: [[-200, 0], [2000, 0]] });
    const low = steerFor(n, aloft(n, 100, 12, 3));
    const high = steerFor(n, aloft(n, 100, 12, 60));
    expect(high).toBeCloseTo(0, 6);
    expect(low).toBeCloseTo(0, 6);
    const narrow = plain({ half: [[0, 30], [1000, 30]], left: [[0, 15.9], [120, 15.9], [140, 24], [1000, 24]], lane: [[0, 12], [1000, 12]], grade: [[-200, 0], [2000, 0]] });
    expect(steerFor(narrow, aloft(narrow, 100, 12, 60))).toBeCloseTo(0, 6);
    expect(steerFor(narrow, aloft(narrow, 100, 12, 1.5))).toBeLessThan(0);
    // On the snow the sides do not matter as long as one stays between them.
    expect(steerFor(narrow, at(narrow, 100, 12))).toBeCloseTo(0, 6);
  });
  it('takes the nearest free way, step by step', () => {
    // A row of posts to the left of the line and on it: the first free step is 4.8 m to the right.
    const n = plain({ place: (b) => [-0.6, 2, 5, 8].forEach((u) => b.crag(118, u, 1, 60)) });
    const steer = steerFor(n, at(n, 100, 0));
    const steps = [1.6, 3.2, 4.8, 6.4].map((u) => Math.atan2(-u, 20.25) * 3.2);
    expect(steps.some((s) => Math.abs(s - steer) < 1e-6)).toBe(true);
    expect(steer).toBeCloseTo(steps[2]!, 6);
  });
});

describe('in a chasm beside the piste', () => {
  // Level ground, a floor 40 m down from 100 to 600, coming up until 700.
  const more: Partial<MountainDef> = { grade: [[-200, 0], [2000, 0]], half: [[0, 80], [1000, 80]], left: [[0, 14], [1000, 14]], trench: { u: -42, half: 28, deep: [[90, 0], [100, 40], [600, 40], [700, 0]] } };
  const m = plain(more);
  it('knows whether it is in there', () => {
    const cases: readonly (readonly [Body, boolean])[] = [
      [at(m, 300, -42), true],
      [aloft(m, 300, -42, 70), true],
      [aloft(m, 300, -42, 70, { wing: false }), true],
      [at(m, 300, 0), false],
      [aloft(m, 300, 0, 20), false],
      [aloft(m, 300, -71, 20), false],
      [aloft(m, 300, -13, 20), false],
      [aloft(m, 80, -42, 20), false],
      [at(m, 697, -42), false]
    ];
    cases.forEach(([b, wanted], i) => expect(inChasm(m, b), `case ${i}`).toBe(wanted));
    expect(inChasm(plain(), at(plain(), 300, -42))).toBe(false);
    // On its brink one is still on the piste: what counts is how far below it one stands.
    for (let x = 200; x < 500; x += 10)
      for (const y of [-14.2, -14.8, -15.6, -17]) expect(inChasm(m, at(m, x, y)), `${x} ${y}`).toBe(m.height(x, y) < m.height(x, 0) - 2.5);
  });
  it('keeps to its middle, in the air and on the floor', () => {
    expect(steerFor(m, at(m, 300, -42))).toBeCloseTo(0, 6);
    expect(steerFor(m, at(m, 300, -45))).toBeCloseTo(Math.atan2(3, 20.25) * 3.2, 6);
    expect(steerFor(m, aloft(m, 300, -46, 20))).toBeCloseTo(Math.atan2(4, 39.5) * 2.4, 6);
    // Beside it the line of the piste counts.
    expect(steerFor(m, at(m, 300, 2))).toBeCloseTo(Math.atan2(-2, 20.25) * 3.2, 6);
  });
  it('goes back to the piste where the floor comes up', () => {
    expect(steerFor(m, at(m, 660, -42))).toBeCloseTo(0, 6);
    expect(steerFor(m, at(m, 676, -42))).toBe(1);
  });
  it('never aims at its walls, whatever stands in the way', () => {
    // Free would be farther out only: it stays within what the walls leave.
    const row = (from: number, to: number) => plain({ ...more, place: (b) => {
      for (let u = from; u <= to; u += 2) b.crag(318, u, 1, 60);
    } });
    const left = row(-60, -38);
    const right = row(-46, -24);
    for (const [n, side] of [[left, 1], [right, -1]] as const) {
      const steer = steerFor(n, at(n, 300, -42));
      expect(Math.sign(steer)).toBe(side);
      // 21 m of room less a margin of 1.5.
      expect(Math.abs(steer)).toBeLessThanOrEqual(Math.min(1, Math.atan2(19.5, 20.25) * 3.2));
    }
    const wing = plain({ ...more, lane: [[0, 0], [1000, 0]] });
    expect(steerFor(wing, aloft(wing, 300, -42, 20), 40)).toBeCloseTo(Math.atan2(12, 39.5) * 2.4, 6);
    expect(steerFor(wing, aloft(wing, 300, -42, 20), -40)).toBeCloseTo(Math.atan2(-12, 39.5) * 2.4, 6);
  });
  it('opens the glider for who falls in, once there is room', () => {
    const act = (x: number, y: number, high: number, since: number) => drive(m, aloft(m, x, y, high, { wing: false, since }), 15).act;
    expect([act(300, -42, 30, 20), act(300, -42, 30, 5), act(300, -42, 5, 20), act(300, 0, 30, 20)]).toEqual([true, false, false, false]);
  });
});

describe('the bar', () => {
  const field = { fields: [[300, 360]] as const };
  it('brakes close to the snow and is quick when high above the field', () => {
    const m = plain(field);
    expect(paceFor(m, aloft(m, 200, 0, 2))).toBe(-1);
    expect(paceFor(m, aloft(m, 200, 0, 8))).toBe(-0.25);
    expect(paceFor(m, aloft(m, 310, 0, 12))).toBe(0.8);
    expect(paceFor(m, aloft(m, 200, 0, 60))).toBeCloseTo(1);
    // Past the first field the next one counts.
    const two = plain({ fields: [[100, 150], [300, 360]] });
    expect(paceFor(two, aloft(two, 200, 0, 8))).toBe(-0.25);
    expect(paceFor(two, aloft(two, 140, 0, 12))).toBe(0.8);
  });
  it('without a field goes down from high up only', () => {
    const m = plain();
    expect(paceFor(m, aloft(m, 200, 0, 30))).toBe(0.6);
    expect(paceFor(m, aloft(m, 200, 0, 20))).toBe(0);
  });
  it('goes over or under a bridge that is on its level', () => {
    const over = (high: number) => {
      const m = plain({ place: (b) => b.bridge(240, high, 2, 0) });
      return paceFor(m, aloft(m, 200, 0, 40));
    };
    // In 40 m it sinks 6.7 m while the slope falls 10.
    expect(over(41)).toBe(-0.5);
    expect(over(46)).toBe(1);
    expect(over(70)).toBe(0.6);
    expect(over(15)).toBe(0.6);
  });
});

describe('the helping hand', () => {
  it('brakes above its speed, crouches only for quick ones', () => {
    const m = plain();
    const pace = (v: number, speed: number) => drive(m, at(m, 100, 0, { v: [v, 0, 0] }), speed).pace;
    expect([pace(16, 15), pace(14, 15), pace(5, 15), pace(16, 25), pace(23, 25)]).toEqual([-0.6, 0, 0, 1, 0]);
  });
  it('opens the glider beyond an edge, not before and not at once', () => {
    const m = plain({ launches: [90] });
    const act = (x: number, high: number, since: number) => drive(m, aloft(m, x, 0, high, { wing: false, since }), 15).act;
    expect([act(100, 10, 20), act(100, 10, 5), act(100, 5, 20), act(85, 10, 20), act(155, 10, 20)]).toEqual([true, false, false, false, false]);
  });
  it('packs it just above the field', () => {
    const m = plain({ fields: [[300, 360]] });
    const act = (x: number, high: number, since = 100) => drive(m, aloft(m, x, 0, high, { since }), 15).act;
    expect([act(310, 4), act(310, 6), act(290, 4), act(430, 4), act(310, 4, 30)]).toEqual([true, false, false, false, false]);
  });
});
