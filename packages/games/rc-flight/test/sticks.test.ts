import { describe, expect, it } from 'vitest';
import { deflect, flyStick, KEY_IN, KEY_OUT, LEVER_REACH, leverOf, rudderOf, STICK_REACH, towards, type Drag } from '../src/sticks';

const drag = (dx: number, dy: number, lever = 0.5): Drag => ({ side: 'left', x0: 100, y0: 100, x: 100 + dx, y: 100 + dy, lever });

describe('touch sticks', () => {
  it('are quiet in the middle, gentle at first, full at the edge', () => {
    expect(deflect(0)).toBe(0);
    expect(deflect(STICK_REACH * 0.09)).toBe(0);
    expect(deflect(STICK_REACH)).toBeCloseTo(1, 9);
    expect(deflect(-STICK_REACH * 3)).toBeCloseTo(-1, 9);
    expect(deflect(STICK_REACH * 0.55)).toBeCloseTo(0.3625, 6);
  });
  it('fly: right is right, up climbs unless inverted', () => {
    expect(flyStick(drag(STICK_REACH, -STICK_REACH), false)).toEqual({ roll: 1, pitch: 1 });
    expect(flyStick(drag(0, -STICK_REACH), true)).toEqual({ roll: 0, pitch: -1 });
    expect(Object.is(flyStick(drag(0, 0), true).pitch, 0)).toBe(true);
  });
  it('lever moves with the finger from where it stood; rudder needs a sideways movement', () => {
    expect(leverOf(drag(0, -LEVER_REACH / 4))).toBeCloseTo(0.75, 9);
    expect(leverOf(drag(0, LEVER_REACH))).toBe(0);
    expect(leverOf(drag(0, -LEVER_REACH))).toBe(1);
    expect(rudderOf(drag(STICK_REACH, 10))).toBeCloseTo(1, 9);
    expect(rudderOf(drag(40, 60))).toBe(0);
  });
});

describe('keys', () => {
  it('move the stick there and back in their time', () => {
    expect(towards(0, 1, KEY_IN / 2)).toBeCloseTo(0.5, 9);
    expect(towards(0.9, 1, KEY_IN)).toBe(1);
    expect(towards(1, 0, KEY_OUT / 2)).toBeCloseTo(0.5, 9);
    expect(towards(0.5, -1, KEY_OUT / 4)).toBeCloseTo(0.25, 9);
    expect(towards(0, 0, 1)).toBe(0);
  });
});
