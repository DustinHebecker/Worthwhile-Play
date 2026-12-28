import { describe, expect, it } from 'vitest';
import { readPad } from '../src/gamepad';

const pad = (axes: number[], down: Record<number, number> = {}, connected = true) => ({ connected, axes, buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: (down[i] ?? 0) > 0.5, value: down[i] ?? 0 })) });
describe('gamepad', () => {
  it('rides with the left stick: right is right, up is fast', () => {
    expect(readPad([null, pad([1, -1])])).toEqual({ steer: -1, pace: 1, act: false, pause: false });
    expect(readPad([pad([-1, 1])])).toMatchObject({ steer: 1, pace: -1 });
    expect(readPad([pad([0.08, -0.08])])).toMatchObject({ steer: 0, pace: 0 });
  });
  it('takes the triggers for fast and brake, too, and never more than all', () => {
    expect(readPad([pad([0, 0], { 7: 0.6 })])!.pace).toBeCloseTo(0.6);
    expect(readPad([pad([0, 0], { 6: 1 })])!.pace).toBe(-1);
    expect(readPad([pad([0, -1], { 7: 1 })])!.pace).toBe(1);
  });
  it('knows its two buttons', () => {
    expect(readPad([pad([0, 0], { 0: 1 })])).toMatchObject({ act: true, pause: false });
    expect(readPad([pad([0, 0], { 9: 1 })])).toMatchObject({ act: false, pause: true });
  });
  it('is nobody when none is there, and forgives broken axes', () => {
    expect(readPad([])).toBeNull();
    expect(readPad([null, pad([1, 1], {}, false), pad([1])])).toBeNull();
    expect(readPad([pad([NaN, 1])])).toMatchObject({ steer: 0, pace: -1 });
  });
});
