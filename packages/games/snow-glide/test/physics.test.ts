import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { GEAR, GEAR_IDS } from '../src/gear';
import { length, type Vec3 } from '../src/math';
import { mountainOf } from '../src/mountains';
import { DT, heightOver, impact, move, sinkAt, speedFor, under, type Body, type Input } from '../src/physics';

const m = mountainOf('lights');
const on = (x: number, u: number, speed: number, more: Partial<Body> = {}): Body => {
  const y = m.centre(x) + u;
  return { p: [x, y, m.height(x, y)], v: [speed, 0, 0], h: 0, lean: 0, ground: true, wing: false, since: 0, ...more };
};
const aloft = (x: number, high: number, speed: number, more: Partial<Body> = {}): Body => {
  const b = on(x, 0, speed);
  return { ...b, p: [b.p[0], b.p[1], b.p[2] + high], ground: false, wing: true, ...more };
};
const go = (b: Body, i: Input, seconds: number, gear = GEAR.ski): Body => {
  for (let k = 0; k < seconds * 60; k++) b = move(m, gear, b, i).body;
  return b;
};
const flat = (b: Body) => Math.hypot(b.v[0], b.v[1]);

describe('riding', () => {
  it('gathers speed downhill, more when crouched, less when braking', () => {
    const [fast, stand, brake] = [1, 0, -1].map((pace) => length(go(on(60, 0, 12), { steer: 0, pace }, 1.5).v));
    expect(fast).toBeGreaterThan(stand! + 0.2);
    expect(stand).toBeGreaterThan(14);
    expect(brake).toBeLessThan(8);
  });
  it('turns to the side of the stick; skis answer sooner than a board', () => {
    const after = (steer: number, gear: 'ski' | 'board') => go(on(60, 0, 14), { steer, pace: 0 }, 0.3, GEAR[gear]).h;
    expect(after(1, 'ski')).toBeGreaterThan(after(1, 'board') * 1.15);
    expect(after(-1, 'ski')).toBeLessThan(-0.1);
  });
  it('a board floats on powder where skis sink in, and slides more on ice', () => {
    const powder = (gear: 'ski' | 'board') => length(go(on(70, 12, 16), { steer: 0, pace: 0 }, 0.6, GEAR[gear]).v);
    expect(powder('board')).toBeGreaterThan(powder('ski') + 0.4);
    const ice = m.def.ice[0]!;
    const turned = (gear: 'ski' | 'board') => go(on(ice.x - 5, ice.u, 16, { lean: 1 }), { steer: 1, pace: 0 }, 0.4, GEAR[gear]).h;
    expect(turned('ski')).toBeGreaterThan(turned('board'));
  });
  it('pushes itself along on flat snow', () => {
    expect(go(on(1545, 0, 0), { steer: 0, pace: 0 }, 5).v[0]).toBeGreaterThan(5);
  });
  it('feels the ramp and not the drop beyond it', () => {
    const x = m.def.launches[0]! - 0.1;
    const p: Vec3 = [x, m.centre(x), m.height(x, m.centre(x))];
    expect(under(m, p, [20, 0, 0])[0]).toBeLessThan(0);
    expect(m.normal(...([p[0], p[1]] as const))[0]).toBeGreaterThan(0.5);
  });
  it('takes off from the edge with its speed', () => {
    let b = on(540, 0, 20);
    while (b.ground) b = move(m, GEAR.ski, b, { steer: 0, pace: 0 }).body;
    expect(b.p[0]).toBeGreaterThan(559.5);
    expect(b.p[0]).toBeLessThan(562);
    expect(b.v[0]).toBeGreaterThan(18);
    expect(b.v[2]).toBeGreaterThan(0);
  });
});

describe('under the glider', () => {
  it('sinks least when slow and much when fast', () => {
    expect(sinkAt(10)).toBeCloseTo(2.05);
    expect(sinkAt(20)).toBeCloseTo(5.15);
    expect([speedFor(-1), speedFor(0), speedFor(1)]).toEqual([9, 14.5, 20]);
    // Glide: metres forward per metre down.
    expect(14.5 / sinkAt(14.5)).toBeGreaterThan(5);
    expect(20 / sinkAt(20)).toBeLessThan(4);
  });
  it('settles at the speed of the bar and its sinking', () => {
    const b = go(aloft(590, 60, 14.5), { steer: 0, pace: 0 }, 2);
    expect(flat(b)).toBeCloseTo(14.5, 1);
    expect(b.v[2]).toBeCloseTo(-sinkAt(14.5), 0);
    expect(flat(go(aloft(590, 60, 14.5), { steer: 0, pace: 1 }, 3))).toBeGreaterThan(19);
  });
  it('trades speed for a moment of lift when flaring', () => {
    const trim = go(aloft(590, 60, 14.5), { steer: 0, pace: 0 }, 1);
    expect(go(trim, { steer: 0, pace: -1 }, 0.6).v[2]).toBeGreaterThan(go(trim, { steer: 0, pace: 0 }, 0.6).v[2] + 1.5);
  });
  it('banks and turns to the side of the stick', () => {
    expect(go(aloft(590, 60, 14.5), { steer: 1, pace: 0 }, 1).h).toBeGreaterThan(0.2);
    expect(go(aloft(590, 60, 14.5), { steer: -1, pace: 0 }, 1).h).toBeLessThan(-0.2);
  });
  it('lands on the field on its feet and packs the glider', () => {
    let [b, touch] = [aloft(1050, 3, 14), 0];
    for (let i = 0; i < 300 && !b.ground; i++) {
      const r = move(m, GEAR.ski, b, { steer: 0, pace: -0.5 });
      expect(r.hit).toBeNull();
      [b, touch] = [r.body, r.touch];
    }
    expect(b).toMatchObject({ ground: true, wing: false });
    expect(touch).toBeLessThan(4);
  });
  it('is led back by the wind beyond the sides', () => {
    const b = aloft(700, 150, 1, { h: Math.PI / 2, v: [0, 12, 0] });
    const y = m.centre(700) + m.half(700) + 75;
    const out = move(m, GEAR.ski, { ...b, p: [700, y, b.p[2]] }, { steer: 0, pace: 0 }).body;
    const inside = move(m, GEAR.ski, b, { steer: 0, pace: 0 }).body;
    expect(out.v[1]).toBeLessThan(inside.v[1]);
  });
});

describe('falling and hitting', () => {
  it('tells how hard a fall will end', () => {
    const hard = impact(m, aloft(1080, 9, 5, { wing: false, v: [5, 0, 0] }))!;
    expect(hard.t).toBeGreaterThan(1.2);
    expect(hard.t).toBeLessThan(1.6);
    expect(hard.into).toBeGreaterThan(11);
    expect(impact(m, aloft(700, 60, 5, { wing: false }))).toBeNull();
  });
  it('tumbles at a tree when fast and glances off when slow', () => {
    const tree = m.solids.find((s) => s.kind === 'tree' && Math.abs(s.a[1] - m.centre(s.a[0])) < 2)!;
    const against = (speed: number) => {
      let b = on(tree.a[0] - 2, tree.a[1] - m.centre(tree.a[0] - 2), speed);
      for (let i = 0; i < 40; i++) {
        const r = move(m, GEAR.ski, b, { steer: 0, pace: -1 });
        if (r.hit) return r.hit;
        b = r.body;
      }
      return null;
    };
    expect(against(16)).toBe('solid');
    expect(against(3)).toBeNull();
  });
  it('never leaves numbers or sinks into the snow, whatever is pressed', () => {
    fc.assert(
      fc.property(fc.constantFrom(...GEAR_IDS), fc.double({ min: 0, max: 1500, noNaN: true }), fc.double({ min: -14, max: 14, noNaN: true }), fc.double({ min: 0, max: 30, noNaN: true }), fc.double({ min: -3, max: 3, noNaN: true }), fc.boolean(), fc.array(fc.record({ steer: fc.double({ min: -1, max: 1, noNaN: true }), pace: fc.double({ min: -1, max: 1, noNaN: true }) }), { minLength: 5, maxLength: 5 }), (gear, x, u, speed, h, wing, inputs) => {
        let b = on(x, u, 0, { v: [Math.cos(h) * speed, Math.sin(h) * speed, 0], h });
        if (wing) b = { ...b, wing: true, ground: false, p: [b.p[0], b.p[1], b.p[2] + 15] };
        for (const i of inputs)
          for (let k = 0; k < 12; k++) {
            b = move(m, GEAR[gear], b, i).body;
            expect([...b.p, ...b.v, b.h, b.lean].every(Number.isFinite)).toBe(true);
            expect(b.p[2]).toBeGreaterThan(m.height(b.p[0], b.p[1]) - 0.01);
            expect(Math.abs(b.h)).toBeLessThanOrEqual(Math.PI);
            expect(length(b.v)).toBeLessThan(60);
          }
      }),
      { numRuns: 60 }
    );
  });
  it('measures height over the snow', () => {
    expect(heightOver(m, aloft(800, 12, 5))).toBeCloseTo(12);
    expect(DT).toBe(1 / 60);
  });
});
