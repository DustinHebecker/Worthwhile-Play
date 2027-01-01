import fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';
import { bump, moverAt, softAt, solidParts, touches, type MoverPart } from '../src/movers';
import { HZ, NO_INPUT, type CarBody } from '../src/physics';
import { isValidState, RACE_TRACK_IDS, step, trackById } from '../src/rules';
import { compileTrack, type MoverDef } from '../src/track';
import { at, started } from './drive';

// Compiles every track there is: seconds here, far more under mutation instrumentation (ADR 0021).
vi.setConfig({ testTimeout: 120_000 });

const car = (patch: Partial<CarBody> = {}): CarBody => ({ x: 0, y: 0, h: 0, vx: 0, vy: 0, w: 0, ...patch });
const one = [{ back: 0, radius: 0.3 }];
/** A square of 4 × 4 m: 16 m round. */
const square: MoverDef = { path: [[0, 0], [4, 0], [4, 4], [0, 4]], loop: true, period: 160, parts: [{ back: 0, radius: 0.3 }, { back: 1, radius: 0.2 }] };

describe('things that move', () => {
  it('go round a loop evenly, their parts one behind the other, and come back to the start', () => {
    const [head, tail] = moverAt(square, 10) as [MoverPart, MoverPart];
    expect([head.x, head.y, head.dir, head.radius]).toEqual([1, 0, [1, 0], 0.3]);
    expect([tail.x, tail.y, tail.dir, tail.radius]).toEqual([0, 0, [1, 0], 0.2]);
    // 16 m in 160 ticks at 60 a second.
    expect(head.v).toEqual([(16 / 160) * HZ, 0]);
    const [a, b] = moverAt(square, 45) as [MoverPart, MoverPart];
    expect([a.x, a.y]).toEqual([4, 0.5]);
    expect([b.x, b.y]).toEqual([3.5, 0]);
    // The last side leads back to the first corner, also for what follows behind.
    expect(moverAt(square, 0)[1]).toMatchObject({ x: 0, y: 1, dir: [0, -1] });
    expect(moverAt(square, 150)[0]).toMatchObject({ x: 0, y: 1 });
    expect(moverAt(square, 170)[0]).toMatchObject({ x: 1, y: 0 });
    expect(moverAt({ ...square, phase: 40 }, 10)[0]).toMatchObject({ x: 4, y: 1 });
  });

  it('swing to and fro: slow at both ends, quickest in the middle, where they hang lowest', () => {
    const load: MoverDef = { path: [[0, 0], [0, 4]], period: 120, parts: one, z: 0.1, swing: 0.5 };
    const [start, middle, end, back] = [0, 30, 60, 90].map((t) => moverAt(load, t)[0]!);
    expect([start!.y, start!.z]).toEqual([0, 0.6]);
    expect(start!.v[1]).toBeCloseTo(0, 9);
    expect(middle!.y).toBeCloseTo(2, 9);
    expect(middle!.z).toBeCloseTo(0.1, 9);
    expect(middle!.v[1]).toBeCloseTo(((4 * Math.PI) / 120) * HZ, 9);
    expect([end!.y, end!.z]).toEqual([4, 0.6]);
    expect(back!.y).toBeCloseTo(2, 9);
    expect(back!.v[1]).toBeCloseTo(-middle!.v[1], 9);
    expect(moverAt({ path: [[0, 0], [0, 4]], period: 120, parts: one }, 13)[0]!.z).toBe(0);
  });

  it('move as fast as they say: the way of a tick is the speed times its length (property)', () => {
    fc.assert(
      fc.property(fc.constantFrom(...RACE_TRACK_IDS), fc.double({ min: 0, max: 3000, noNaN: true }), (id, tick) => {
        for (const def of trackById(id).movers.filter((d) => !d.press)) {
          const [a, b] = [moverAt(def, tick)[0]!, moverAt(def, tick + 0.01)[0]!];
          const way = Math.hypot(b.x - a.x, b.y - a.y);
          expect(way).toBeLessThanOrEqual((Math.max(Math.hypot(...a.v), Math.hypot(...b.v)) / HZ) * 0.01 + 1e-9);
        }
      })
    );
  });

  it('a press is down for its share of the time, up for the rest, and never in between for long', () => {
    const press: MoverDef = { path: [[2, 3]], period: 100, parts: one, press: { up: 1.5, down: 0.4 } };
    const z = Array.from({ length: 100 }, (_, t) => moverAt(press, t)[0]!.z);
    expect(moverAt(press, 5)[0]).toMatchObject({ x: 2, y: 3, v: [0, 0] });
    expect(z.filter((v) => v === 0)).toHaveLength(41);
    expect(z.filter((v) => v === 1.5)).toHaveLength(44);
    expect(z[44]).toBeCloseTo(0.75, 9);
    expect(z[96]).toBeCloseTo(0.75, 9);
  });

  it('touch only cars at their own height', () => {
    const part = { ...moverAt(square, 0)[0]!, z: 1 };
    expect(touches(part, 1)).toBe(true);
    expect(touches(part, 0.71)).toBe(true);
    // Over the car, and far below it.
    expect(touches(part, 0.69)).toBe(false);
    expect(touches(part, 2.21)).toBe(false);
  });
});

describe('running into them', () => {
  const part: MoverPart = { x: 0, y: 0, z: 0, dir: [1, 0], v: [2, 0], radius: 0.3 };

  it('pushes a car aside with the speed of the thing, and leaves one alone that is clear of it', () => {
    const clear = car({ x: 0.5 });
    expect(bump(clear, 0.2, part)).toBe(false);
    expect(clear).toEqual(car({ x: 0.5 }));
    const hit = car({ x: 0.45 });
    expect(bump(hit, 0.2, part)).toBe(true);
    expect(hit.x).toBeCloseTo(0.5, 9);
    // As fast as the thing and a third more.
    expect(hit.vx).toBeCloseTo(2 * 1.35, 9);
    expect(hit.vy).toBe(0);
    // One that drives away faster keeps its speed.
    const away = car({ x: 0.45, vx: 3 });
    bump(away, 0.2, part);
    expect(away.vx).toBe(3);
  });

  it('moves a car deep inside out a hand at a time, sideways if it sits in the middle', () => {
    const deep = car({ x: 0.1 });
    bump(deep, 0.2, part);
    expect(deep.x).toBeCloseTo(0.18, 9);
    const middle = car();
    bump(middle, 0.2, part);
    expect([middle.x, middle.y]).toEqual([0, 0.08]);
  });

  it('never throws a car through a barrier or out of a valid race, wherever it stands (property)', () => {
    fc.assert(
      fc.property(fc.constantFrom(...RACE_TRACK_IDS), fc.nat(2000), fc.integer({ min: -3, max: 3 }), fc.nat(2400), (id, sample, side, tick) => {
        const t = trackById(id);
        const s = sample % t.centre.length;
        if (t.pit[s]) return;
        let r = { ...started(id, at(id, s, (side / 4) * t.half[s]!, 0)), tick };
        for (let i = 0; i < 150; i++) r = step(r, NO_INPUT);
        expect(isValidState(r), `${id} ${s}`).toBe(true);
        const c = r.cars[0]!;
        const b = t.bounds;
        expect(c.x > b.minX - 0.3 - t.verge && c.x < b.maxX + 0.3 + t.verge && c.y > b.minY - 0.3 - t.verge && c.y < b.maxY + 0.3 + t.verge, `${id} ${s}`).toBe(true);
      }),
      { numRuns: 60 }
    );
  });

  it('jets of water are wet ground, not obstacles', () => {
    const id = 'garden-6';
    const t = trackById(id);
    const jet = t.movers.find((d) => d.soft)!;
    const p = moverAt(jet, 77)[0]!;
    expect(softAt(t, 77, p.x, p.y)).toBe('water');
    expect(softAt(t, 77, p.x + p.radius + 0.01, p.y)).toBeUndefined();
    expect(solidParts(t, 77).some((o) => o.x === p.x && o.y === p.y)).toBe(false);
    expect(solidParts(t, 77)).toHaveLength(1);
  });

  it('a train shoves a car off its rails on the crossing, and the race goes on the same way after a reload', () => {
    const id = 'kids-room-4';
    const t = trackById(id);
    const crossing = t.centre.findIndex((c, i) => i > 200 && Math.abs(c[0] - 19.9) < 0.06);
    const [x, y] = t.centre[crossing]!;
    let r = started(id, { x, y, h: Math.PI, lap: 1, nextGate: t.gateSample.findIndex((s) => s > crossing) });
    let moved = 0;
    for (let i = 0; i < 900; i++) {
      r = step(JSON.parse(JSON.stringify(r)) as typeof r, NO_INPUT);
      moved = Math.max(moved, Math.hypot(r.cars[0]!.x - x, r.cars[0]!.y - y));
    }
    expect(moved).toBeGreaterThan(0.35);
    let again = started(id, { x, y, h: Math.PI, lap: 1, nextGate: r.cars[0]!.nextGate });
    for (let i = 0; i < 900; i++) again = step(again, NO_INPUT);
    expect(again.cars[0]!.x).toBe(r.cars[0]!.x);
  });

  it('a compiled track without any has none', () => {
    const plain = compileTrack({ id: 'p', width: 1, gates: 2, points: [[0, 0], [4, 0], [4, 4], [0, 4]] });
    expect(solidParts(plain, 5)).toEqual([]);
    expect(softAt(plain, 5, 0, 0)).toBeUndefined();
  });
});
