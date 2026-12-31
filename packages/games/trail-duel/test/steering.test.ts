import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { layoutOf, padAt, STRIP, toField, toScreen } from '../src/layout';
import { CIRCLE, FINE, turnOf } from '../src/rules';
import { DEAD, follow, pointed, REACH, slid, towards } from '../src/steering';

describe('a thumb', () => {
  it('points where it is seen from the middle, and says nothing while it rests', () => {
    expect(pointed({ x0: 0, y0: 0, x: 20, y: 0 })).toBe(0);
    expect(pointed({ x0: 0, y0: 0, x: 0, y: 20 })).toBe(9000);
    expect(pointed({ x0: 5, y0: 5, x: -15, y: 5 })).toBe(18000);
    expect(pointed({ x0: 0, y0: 0, x: DEAD - 1, y: 0 })).toBeNull();
  });
  it('drags its middle along beyond the reach', () => {
    const t = follow({ x0: 0, y0: 0, x: 0, y: 0 }, 100, 0);
    expect(t).toEqual({ x0: expect.closeTo(100 - REACH, 6), y0: 0, x: 100, y: 0 });
    expect(follow(t, 90, 0)).toEqual({ x0: expect.closeTo(100 - REACH, 6), y0: 0, x: 90, y: 0 });
  });
  it('turning: the short way, softly at the end, and never back halfway through a turn', () => {
    expect(towards(0, null, 100, 200)).toBe(0);
    expect(towards(0, 9000, 0, 200)).toBe(100);
    expect(towards(0, 27000, 0, 200)).toBe(-100);
    expect(towards(0, 50, 0, 200)).toBe(25);
    // Almost behind: whoever turns right goes on right.
    expect(towards(0, 19000, 100, 200)).toBe(100);
    expect(towards(0, 19000, 0, 200)).toBe(-100);
    expect(towards(0, 23000, 100, 200)).toBe(-100);
  });
  it('the slider knows left and right of the person, wherever one sits', () => {
    const push = (dx: number, dy: number, facing: number) => slid({ x0: 0, y0: 0, x: dx, y: dy }, facing);
    expect(push(REACH, 0, 0)).toBe(100);
    expect(push(-REACH, 0, 0)).toBe(-100);
    expect(push(REACH, 0, CIRCLE / 2)).toBe(-100);
    expect(push(0, -REACH, 27000)).toBe(100);
    expect(push(2, 0, 0)).toBe(0);
    expect(push(0, REACH, 0)).toBe(0);
    expect(push(REACH / 2, 0, 0)).toBeGreaterThan(30);
    expect(push(REACH / 2, 0, 0)).toBeLessThan(60);
  });
});

describe('the table on a screen', () => {
  const size = fc.integer({ min: 340, max: 1400 });
  const inside = (b: { x: number; y: number; w: number; h: number }, w: number, h: number) => b.x >= -0.01 && b.y >= -0.01 && b.x + b.w <= w + 0.01 && b.y + b.h <= h + 0.01;
  const meet = (a: { x: number; y: number; w: number; h: number }, b: typeof a) => a.x + a.w > b.x + 0.01 && b.x + b.w > a.x + 0.01 && a.y + a.h > b.y + 0.01 && b.y + b.h > a.y + 0.01;
  it('nothing lies on anything else, everything is on the screen, on every size', () => {
    fc.assert(
      fc.property(size, size, fc.integer({ min: 1, max: 4 }), fc.boolean(), fc.boolean(), (w, h, people, touch, kept) => {
        const l = layoutOf(w, h, people, touch, kept ? { w: 90, h: 155 } : null);
        const boxes = [l.field, ...l.pads, l.pause];
        expect(l.pads.map((p) => p.seat)).toEqual(Array.from({ length: people }, (_, i) => i));
        boxes.forEach((b, i) => {
          expect(inside(b, w, h), `box ${i}`).toBe(true);
          boxes.forEach((c, k) => k > i && expect(meet(b, c), `${i} and ${k}`).toBe(false));
        });
        // Room for a thumb and its reach; the button is large enough.
        if (touch) l.pads.forEach((p) => expect(Math.min(p.w, p.h)).toBeGreaterThanOrEqual(Math.min(STRIP.least, 2 * REACH + 24)));
        expect(l.pause.w).toBeGreaterThanOrEqual(44);
      }),
      { numRuns: 300 }
    );
  });
  it('phones and tablets: a thread stays visible and a gap is wide enough for the eye', () => {
    const shares = ([[360, 740], [412, 915], [740, 360], [810, 1080]] as const).map(([w, h]) => {
      const l = layoutOf(w, h, 4, true, null);
      expect(l.scale * 1.7).toBeGreaterThan(4.9);
      return (l.field.w * l.field.h) / (w * h);
    });
    for (const share of shares) expect(share).toBeGreaterThan(0.55);
  });
  it('people opposite each other sit the other way round, also when the phone lies across', () => {
    expect(layoutOf(360, 740, 4, true, null).pads.map((p) => p.facing)).toEqual([0, 18000, 0, 18000]);
    expect(layoutOf(740, 360, 4, true, null).pads.map((p) => p.facing)).toEqual([27000, 9000, 27000, 9000]);
    expect(layoutOf(740, 360, 1, true, null).pads[0]!.facing).toBe(0);
      });
  it('without touch the names stand in one row below the cloth, wide enough to read', () => {
    for (const [w, h] of [[740, 660], [1100, 700], [500, 800]] as const) {
      const l = layoutOf(w, h, 3, false, null);
      expect(l.pads.map((p) => p.facing)).toEqual([0, 0, 0]);
      for (const p of l.pads) {
        expect(p.w).toBeGreaterThan(140);
        expect(p.y).toBeGreaterThanOrEqual(l.field.y + l.field.h);
      }
    }
  });
  it('a place is found by touch; one person alone may touch anywhere', () => {
    const l = layoutOf(360, 740, 4, true, null);
    for (const p of l.pads) expect(padAt(l, p.x + p.w / 2, p.y + p.h / 2)).toBe(p.seat);
    expect(padAt(l, 180, 370)).toBeNull();
    // Everybody sits where the own thread starts.
    expect(l.pads[0]!.x).toBeLessThan(180);
    expect(l.pads[1]!.x).toBeGreaterThanOrEqual(180);
    expect(padAt(layoutOf(360, 740, 1, true, null), 180, 370)).toBe(0);
  });
  it('directions and places turn together', () => {
    const field = { w: 100, h: 140 };
    for (const [w, h] of [[360, 740], [740, 360]] as const) {
      const l = layoutOf(w, h, 2, true, field);
      const [x0, y0] = toScreen(l, field, 50 * FINE, 70 * FINE);
      expect([x0, y0]).toEqual([l.field.w / 2, l.field.h / 2].map((v) => expect.closeTo(v, 3)));
      for (const angle of [0, 3000, 9000, 20000]) {
        const a = (toField(l, angle) * 2 * Math.PI) / CIRCLE;
        const [x, y] = toScreen(l, field, (50 + 10 * Math.cos(a)) * FINE, (70 + 10 * Math.sin(a)) * FINE);
        expect(turnOf(Math.round((Math.atan2(y - y0, x - x0) / (2 * Math.PI)) * CIRCLE))).toBeCloseTo(angle, -1);
      }
    }
  });
});
