import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { judge, noted, NO_TRACE, total, worth, type Figure, type Trace } from '../src/figures';
import { placeOf, step, STUNT_TICKS, type FlightState } from '../src/rules';
import { aloft, CRUISE, run } from './fly';
import type { Sticks } from '../src/physics';

const TAU = 2 * Math.PI;
const turned = (t: Partial<Trace>): Trace => ({ ...NO_TRACE, z: 20, h: 0, over: true, ...t });
const kinds = (s: FlightState) => s.figures.map((f) => f.kind);

describe('judging what was flown', () => {
  it('names loops, rolls and half ones by how far the aircraft turned', () => {
    expect(judge(turned({ up: TAU }), 20, 0)).toEqual({ kind: 'loop', points: [['figure', 10], ['height', 3], ['heading', 3]] });
    expect(judge(turned({ up: -TAU }), 25, 1)).toEqual({ kind: 'outside', points: [['figure', 16]] });
    expect(judge(turned({ up: 2 * TAU + 0.5 }), 20, 1)).toEqual({ kind: 'loop', points: [['figure', 10], ['more', 6], ['height', 3]] });
    expect(judge(turned({ roll: -TAU }), 26, 0.3)).toEqual({ kind: 'roll', points: [['figure', 6], ['heading', 3]] });
    expect(judge(turned({ roll: 3 * TAU }), 30, 1)).toEqual({ kind: 'roll', points: [['figure', 6], ['more', 8]] });
    expect(judge(turned({ up: Math.PI, roll: -Math.PI }), 28, 3)).toEqual({ kind: 'upturn', points: [['figure', 12]] });
    expect(judge(turned({ up: Math.PI, roll: Math.PI }), 12, 3)).toEqual({ kind: 'downturn', points: [['figure', 12]] });
    expect(judge(turned({ inverted: 300, roll: 0 }), 20, 1)).toEqual({ kind: 'inverted', points: [['figure', 4], ['held', 8], ['height', 3]] });
  });
  it('sees nothing in what is not a figure', () => {
    expect(judge(turned({ up: TAU, over: false }), 20, 0)).toBeNull();
    expect(judge(turned({ up: 4 }), 20, 0)).toBeNull();
    expect(judge(turned({ up: TAU, roll: 2 }), 20, 0)).toBeNull();
    expect(judge(turned({ roll: 4.5 }), 20, 0)).toBeNull();
    expect(judge(turned({ up: Math.PI, roll: Math.PI }), 21, 3)).toBeNull();
    expect(judge(turned({ up: Math.PI, roll: Math.PI }), 28, 0.5)).toBeNull();
  });
  it('counts a figure half from its third time, never below zero', () => {
    const f = judge(turned({ up: TAU }), 20, 0)!;
    let all: Figure[] = [];
    for (let i = 0; i < 4; i++) all = [...all, noted(all, f, i)];
    expect(all.map(worth)).toEqual([16, 16, 8, 8]);
    expect(all[2]!.points).toContainEqual(['again', -8]);
    expect(total(all)).toBe(48);
    expect(worth(noted(all, judge(turned({ roll: TAU }), 20, 0)!, 9))).toBe(12);
  });
});

describe('stunt flying', () => {
  const start = (o: Parameters<typeof aloft>[0] = {}): FlightState => ({ ...aloft({ p: [-60, -20, 30], assist: 'helped', speed: 14, ...o }), mode: 'stunt' });
  /** Pulls or rolls until the trace has turned that far, then lets go. */
  const until = (stick: Partial<Sticks>, far: (s: FlightState) => boolean) => (t: number, s: FlightState) => ({ throttle: 1, ...(t > 0.5 && !far(s) && !s.figures.length ? stick : {}) });
  it('recognises a loop and a roll flown by hand, right after they end', () => {
    expect(kinds(run(start(), 6, until({ pitch: 1 }, (s) => s.trace.up > 5.6)))).toEqual(['loop']);
    expect(kinds(run(start(), 8, until({ pitch: 1 }, (s) => s.trace.up > 11.9)))).toEqual(['loop']);
    expect(kinds(run(start(), 5, until({ roll: 1 }, (s) => s.trace.roll > 5.6)))).toEqual(['roll']);
    expect(kinds(run(start(), 5, until({ roll: -1 }, (s) => s.trace.roll < -5.6)))).toEqual(['roll']);
    expect(kinds(run(start(), 7, (t, s) => ({ throttle: 1, pitch: t > 0.5 && t < 5 && s.trace.up < 2.7 && !s.figures.length ? 1 : 0, roll: s.trace.up >= 2.7 && s.trace.roll < 2.6 && !s.figures.length ? 1 : 0 })))).toEqual(['upturn']);
  });
  it('sees no figure in bends, waves and climbs', () => {
    const s = start({ assist: 'steady', p: [-20, 0, 32] });
    expect(kinds(run(s, 12, { roll: 1 }))).toEqual([]);
    expect(kinds(run(s, 8, (t) => ({ roll: Math.sin(t * 2), pitch: Math.sin(t) })))).toEqual([]);
  });
  it('notes the way through a bridge in both directions', () => {
    const g = placeOf('bridges').passages[1]!;
    expect(kinds(run(start({ p: [g.p[0] - 8, g.p[1], 6], h: 0, assist: 'steady' }), 1.2))).toEqual(['passage']);
    expect(kinds(run(start({ p: [g.p[0] + 8, g.p[1], 6], h: Math.PI, assist: 'steady' }), 1.2))).toEqual(['passage']);
  });
  it('notes a low pass when it ends, longer ones for more', () => {
    const s = start({ p: [-52, -52, 11.4], h: 0, assist: 'steady' });
    const low = run(s, 3);
    expect(kinds(low)).toEqual([]);
    const up = run(low, 2, { pitch: 1 });
    expect(kinds(up)).toEqual(['low']);
    expect(up.figures[0]!.points).toEqual([['figure', 3], ['held', 3]]);
  });
  it('loses only the figure under way in a mishap', () => {
    const before = { ...start(), figures: [{ kind: 'loop', points: [['figure', 10]], at: 1 }] as const, clock: 50 };
    let s: FlightState = { ...before, body: aloft({ p: [-40, -52, 12], pitch: -1.2 }).body, trace: turned({ up: 5 }), assist: 'manual' };
    while (s.phase === 'flying') s = step(s, CRUISE);
    s = run(s, 1);
    expect(total(s.figures)).toBe(10);
    expect(s.trace).toEqual({ ...NO_TRACE, z: s.body.p[2], h: expect.any(Number) as number });
  });
  it('measures a figure begun right after the throw from the height of the throw', () => {
    const p = [-60, -20, 42] as const;
    let s: FlightState = { ...start(), phase: 'held', timer: 1, plane: 'aerobat', body: { ...aloft({ p }).body, v: [0, 0, 0] } };
    s = step(s, CRUISE);
    expect(s.phase).toBe('flying');
    expect(s.trace).toMatchObject({ z: 42, h: 0, up: 0 });
    const down = run(s, 5, (_t, q) => ({ throttle: 1, ...(q.figures.length ? {} : q.trace.roll < 2.9 && q.trace.up < 0.5 ? { roll: 1 } : { pitch: q.trace.up < 2.7 ? 1 : 0 }) }));
    expect(kinds(down)).toEqual(['downturn']);
  });
  it('ends after two minutes', () => {
    const s = run({ ...start({ assist: 'steady' }), clock: STUNT_TICKS - 30 }, 1);
    expect(s).toMatchObject({ phase: 'finished', clock: STUNT_TICKS });
  });
  it('never takes points away, whatever is flown', () => {
    const c = fc.double({ min: -1, max: 1, noNaN: true });
    fc.assert(
      fc.property(fc.array(fc.tuple(c, c), { minLength: 3, maxLength: 8 }), (legs) => {
        let s = start({ assist: 'manual' });
        let points = 0;
        for (const [roll, pitch] of legs)
          for (let i = 0; i < 60; i++) {
            s = step(s, { roll, pitch, yaw: 0, throttle: 1 });
            expect(total(s.figures)).toBeGreaterThanOrEqual(points);
            points = total(s.figures);
          }
      }),
      { numRuns: 20 }
    );
  }, 60_000);
});

/** The help page promises that these recipes work. They are flown here as written, with "Helped" or "Manual". */
describe('the recipes of the help page', () => {
  /** As if just thrown: measured from here. */
  const begun = (s: FlightState): FlightState => ({ ...s, trace: { ...NO_TRACE, z: s.body.p[2] } });
  type Fly = (t: number, s: FlightState) => Partial<Sticks>;
  const flown = (fly: Fly, o: Parameters<typeof aloft>[0] = {}, seconds = 8) => kinds(run(begun({ ...aloft({ p: [-60, -20, 30], assist: 'helped', speed: 14, ...o }), mode: 'stunt', plane: 'aerobat' }), seconds, (t, s) => ({ throttle: 1, ...(s.figures.length ? {} : fly(t, s)) })));
  it('loop, roll and half loop up with "Helped"', () => {
    expect(flown((_t, s) => ({ pitch: s.trace.up < 5.6 ? 1 : 0 }))).toEqual(['loop']);
    expect(flown((t, s) => (t < 0.35 ? { pitch: 0.6 } : { roll: s.trace.roll < 5.6 ? 1 : 0 }))).toEqual(['roll']);
    // On top let go: the assistance turns it upright.
    let top = false;
    expect(flown((_t, s) => {
        top ||= s.trace.up > 2.7;
        return { pitch: top ? 0 : 1 };
      })).toEqual(['upturn']);
  });
  it('outside loop, half loop down and inverted flight', () => {
    expect(flown((_t, s) => ({ pitch: s.trace.up > -5.8 ? -1 : 0 }), { p: [-60, -20, 42] })).toEqual(['outside']);
    expect(flown((_t, s) => (s.trace.roll < 2.9 && s.trace.up < 0.5 ? { roll: 1 } : { pitch: s.trace.up < 2.7 ? 1 : 0 }), { p: [-60, -20, 42] })).toEqual(['downturn']);
    expect(flown((_t, s) => (s.trace.inverted < 150 ? (s.trace.roll < 2.9 ? { roll: 1 } : { pitch: -0.12 }) : { roll: s.trace.roll < 5.9 ? 1 : 0 }), { p: [-60, -20, 40], assist: 'manual' })).toEqual(['inverted']);
  });
});
