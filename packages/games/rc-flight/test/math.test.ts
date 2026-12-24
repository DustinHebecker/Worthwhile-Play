import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { attitude, axesOf, bankOf, dot, headingOf, length, pitchOf, turn, wrapAngle } from '../src/math';

const close = (a: readonly number[], b: readonly number[]) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i]!, 9));

describe('attitude', () => {
  it('has nose, left wing and fin where they belong', () => {
    const level = axesOf(attitude(0));
    close(level.f, [1, 0, 0]);
    close(level.l, [0, 1, 0]);
    close(level.u, [0, 0, 1]);
    close(axesOf(attitude(Math.PI / 2)).f, [0, 1, 0]);
    // Nose up; right wing down lifts the left one.
    expect(axesOf(attitude(0, 0.5)).f[2]).toBeCloseTo(Math.sin(0.5), 9);
    expect(axesOf(attitude(0, 0, 0.5)).l[2]).toBeCloseTo(Math.sin(0.5), 9);
  });
  it('gives back heading, pitch and bank', () => {
    fc.assert(
      fc.property(fc.double({ min: -3.1, max: 3.1, noNaN: true }), fc.double({ min: -1.4, max: 1.4, noNaN: true }), fc.double({ min: -3.1, max: 3.1, noNaN: true }), (h, p, b) => {
        const a = axesOf(attitude(h, p, b));
        expect(headingOf(a)).toBeCloseTo(h, 6);
        expect(pitchOf(a)).toBeCloseTo(p, 6);
        expect(bankOf(a)).toBeCloseTo(b, 6);
        expect(length(a.f)).toBeCloseTo(1, 9);
        expect(dot(a.f, a.u)).toBeCloseTo(0, 9);
      })
    );
  });
  it('turns by body rates: right roll, nose up, nose right', () => {
    let [r, u, y] = [attitude(0), attitude(0), attitude(0)];
    for (let i = 0; i < 100; i++) {
      r = turn(r, 0.5, 0, 0, 0.01);
      u = turn(u, 0, 0.5, 0, 0.01);
      y = turn(y, 0, 0, 0.5, 0.01);
    }
    expect(bankOf(axesOf(r))).toBeCloseTo(0.5, 3);
    expect(pitchOf(axesOf(u))).toBeCloseTo(0.5, 3);
    expect(headingOf(axesOf(y))).toBeCloseTo(-0.5, 3);
  });
  it('wraps angles', () => {
    expect(wrapAngle(3 * Math.PI + 0.1)).toBeCloseTo(-Math.PI + 0.1, 9);
    expect(wrapAngle(-0.4)).toBeCloseTo(-0.4, 9);
  });
});
