import { describe, expect, it } from 'vitest';
import { GEAR, SKIN, touch, type Touch } from '../src/contact';
import { attitude, axesOf, pitchOf, type Vec3 } from '../src/math';
import { NO_STICKS } from '../src/physics';
import type { PlaceDef } from '../src/place';
import { planeOf } from '../src/planes';
import { riverAt } from '../src/places/bridges';
import { placeOf, type FlightState } from '../src/rules';
import { aloft, run } from './fly';

const plane = planeOf('trainer');
const DT = 1 / 120;
/** Flat land 5 m high, water south of y = −50, hillsides east of x = 100 and north of y = 100; two decks and a wall. */
const RISE = 0.3;
const place: PlaceDef = {
  ...placeOf('bridges'),
  movers: [],
  water: 0,
  ground: (x, y) => (y < -50 ? -3 : 5 + Math.max(0, x - 100) * RISE + Math.max(0, y - 100) * RISE),
  things: [
    { look: 'plain', colour: 0, deck: true, solid: { kind: 'box', at: [30, 0, 7.5], half: [10, 10, 0.5] } },
    { look: 'plain', colour: 0, deck: true, solid: { kind: 'box', at: [120, 0, 14.5], half: [10, 10, 0.5] } },
    { look: 'plain', colour: 0, solid: { kind: 'box', at: [62, 0, 10], half: [2, 20, 10] } }
  ]
};
const at = (p: Vec3, o: { v?: Vec3; h?: number; pitch?: number; bank?: number } = {}): Touch => touch(plane, { p, v: o.v ?? [8, 0, 0], q: attitude(o.h ?? 0, o.pitch ?? 0, o.bank ?? 0), w: [0, 0, 0] }, NO_STICKS, place, DT);
const tip = (bank: number): number => (plane.span / 2) * Math.sin(Math.abs(bank));

describe('in the air', () => {
  it('nothing happens while every part is above ground, water or deck', () => {
    for (const p of [[0, 0, 5.25], [0, -60, 0.25], [30, 0, 8.25]] as Vec3[]) expect(at(p)).toMatchObject({ body: { p, v: [8, 0, 0] }, ground: false, crash: null });
    expect(at([0, 0, 5 + tip(0.5) + 0.01], { bank: 0.5 }).body.p[2]).toBeCloseTo(5 + tip(0.5) + 0.01, 9);
  });
  it('a wing tip or the tail scrapes along and is lifted, on land and on a deck', () => {
    for (const [x, floor] of [[0, 5], [30, 8]] as const) {
      for (const bank of [0.6, -0.6]) {
        const t = at([x, 0, floor + 0.21], { bank });
        expect(t).toMatchObject({ ground: false, crash: null });
        expect(t.body.p[2]).toBeCloseTo(floor + tip(bank), 9);
        expect(t.body.v).toEqual([8, 0, 0]);
      }
      const tail = at([x, 0, floor + 0.21], { pitch: 0.5 });
      expect(tail).toMatchObject({ ground: false, crash: null });
      expect(tail.body.p[2]).toBeCloseTo(floor + plane.long * 0.5 * Math.sin(0.5), 9);
    }
  });
  it('scraping with a steep wing or nose is a crash, over water always', () => {
    expect(at([0, 0, 5.21], { bank: 0.7 }).crash).toBe('ground');
    expect(at([30, 0, 8.21], { bank: 0.7 }).crash).toBe('ground');
    expect(at([0, 0, 5.201], { pitch: -0.6 }).crash).toBe('ground');
    expect(at([0, -60, 0.21], { bank: 0.6 }).crash).toBe('water');
    // As steep, but nothing touches.
    expect(at([0, 0, 7], { bank: 1.2 }).crash).toBe(null);
    expect(at([0, -60, 2], { bank: 1.2 }).crash).toBe(null);
  });
});

describe('landing', () => {
  it('on land and on a deck: up to three metres per second', () => {
    for (const [x, floor] of [[0, 5], [30, 8]] as const) {
      const t = at([x, 0, floor + 0.15], { v: [8, 0, -2.9] });
      expect(t).toMatchObject({ ground: true, crash: null });
      expect(t.body.p).toEqual([x, 0, floor + GEAR]);
      expect(t.body.v[0]).toBeCloseTo(8 - 2.2 * DT, 9);
      expect(t.body.v.slice(1)).toEqual([0, 0]);
      expect(at([x, 0, floor + 0.15], { v: [8, 0, -3.1] })).toMatchObject({ ground: false, crash: 'ground' });
    }
    expect(at([0, -60, 0.15]).crash).toBe('water');
  });
  it('not on the back, a wing or the nose', () => {
    for (const o of [{ bank: 3 }, { bank: 0.8 }, { pitch: -0.45 }]) expect(at([0, 0, 5.1], o).crash).toBe('ground');
    expect(at([0, 0, 5.1], { bank: 0.6 }).ground).toBe(true);
  });
  it('minds the slope of a hillside, along both axes, but a deck is level', () => {
    const angle = Math.atan(RISE);
    for (const [p, h, v] of [[[125, 40, 12.6], 0, [1, 0]], [[0, 125, 12.6], Math.PI / 2, [0, 1]]] as const) {
      const up = at(p, { h, pitch: angle, v: [v[0] * 8, v[1] * 8, 8 * RISE] });
      expect(up).toMatchObject({ ground: true, crash: null });
      expect(pitchOf(axesOf(up.body.q))).toBeCloseTo(angle, 6);
      // Flying level into the slope is as hard as sinking onto it; away from it nothing happens.
      expect(at(p, { h, v: [v[0] * 12, v[1] * 12, 0] }).crash).toBe('ground');
      expect(at(p, { h: h + Math.PI, v: [v[0] * -12, v[1] * -12, 0] }).crash).toBe(null);
    }
    expect(at([125, 0, 15.1], { v: [12, 0, 0] })).toMatchObject({ ground: true, crash: null });
  });
});

describe('floats', () => {
  const sea = planeOf('seaplane');
  const on = (p: Vec3, v: Vec3, o: { bank?: number; throttle?: number } = {}): Touch => touch(sea, { p, v, q: attitude(0, 0, o.bank ?? 0), w: [0, 0, 0] }, { ...NO_STICKS, throttle: o.throttle ?? 0 }, place, DT);
  it('land on water as softly as wheels on land, and glide on it', () => {
    const t = on([0, -60, 0.15], [8, 0, -2.9]);
    expect(t).toMatchObject({ ground: true, crash: null, body: { p: [0, -60, GEAR] } });
    // Water brakes a fast float more than a slow one, a pulling motor wins against it.
    expect(t.body.v[0]).toBeCloseTo(8 - (0.6 + 0.22 * 8) * DT, 9);
    expect(on([0, -60, 0.15], [1, 0, 0]).body.v[0]).toBeCloseTo(1 - 0.82 * DT, 9);
    expect(on([0, -60, 0.15], [8, 0, 0], { throttle: 1 }).body.v[0]).toBeCloseTo(8 - 0.5 * DT, 9);
    expect(on([0, 0, 5.15], [8, 0, 0]).body.v[0]).toBeCloseTo(8 - 3.4 * DT, 9);
  });
  it('splash when they come down hard or on a wing; a wing tip may touch', () => {
    expect(on([0, -60, 0.15], [8, 0, -3.1])).toMatchObject({ ground: false, crash: 'water' });
    expect(on([0, -60, 0.15], [8, 0, 0], { bank: 0.9 }).crash).toBe('water');
    expect(on([0, -60, 0.21], [8, 0, 0], { bank: 0.8 }).crash).toBe('water');
    expect(on([0, -60, 0.21], [8, 0, 0], { bank: 0.5 })).toMatchObject({ ground: false, crash: null });
  });
  it('take off from the river again', () => {
    const river: Vec3 = [84, riverAt(84), 0.2];
    let s: FlightState = { ...aloft({ p: river, h: Math.PI, speed: 0 }), plane: 'seaplane', ground: true, air: 0 };
    s = run(s, 1, { throttle: 0 });
    expect(s).toMatchObject({ phase: 'flying', ground: true, mishaps: 0 });
    s = run(s, 6, { throttle: 1, pitch: 0.6 });
    expect(s).toMatchObject({ phase: 'flying', ground: false, mishaps: 0 });
    expect(s.body.p[2]).toBeGreaterThan(3);
  });
});

describe('things', () => {
  it('push a slow aircraft away and stop a fast one', () => {
    const nose = plane.long * 0.45;
    const x = 60 - nose - SKIN / 2;
    const slow = at([x, 0, 12], { v: [1.9, 0.5, 0] });
    expect(slow).toMatchObject({ ground: false, crash: null });
    expect(slow.body.p[0]).toBeCloseTo(60 - nose - SKIN, 5);
    expect(slow.body.v[0]).toBeCloseTo(1.9 - 1.9 * 1.3, 5);
    expect(slow.body.v[1]).toBeCloseTo(0.5, 5);
    expect(at([x, 0, 12], { v: [2.1, 0, 0] }).crash).toBe('thing');
    expect(at([x, 0, 12], { v: [-1, 0, 0] }).body.v[0]).toBe(-1);
    expect(at([x - SKIN, 0, 12], { v: [9, 0, 0] })).toMatchObject({ crash: null, body: { v: [9, 0, 0] } });
  });
  it('a deck is one from below and from the side', () => {
    expect(at([30, 0, 6.95], { v: [0, 0, 4] }).crash).toBe('thing');
    expect(at([20 - plane.long * 0.45, 0, 7.5], { v: [9, 0, 0] }).crash).toBe('thing');
  });
});
