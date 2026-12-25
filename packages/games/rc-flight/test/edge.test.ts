import { describe, expect, it } from 'vitest';
import { attitude, type Vec3 } from '../src/math';
import type { Body } from '../src/physics';
import { riverAt } from '../src/places/bridges';
import { planeOf } from '../src/planes';
import { newFlight, PLACE_IDS, placeOf, step, wayBack, type FlightState } from '../src/rules';
import { checkEdge, WAYS } from './edge-check';
import { CRUISE } from './fly';

// Every aircraft and every side: in the slow check of each place.
it.each(PLACE_IDS)('the edge of the area sends aircraft back: %s', (place) => {
  checkEdge(place, ['glider', 'stealth', 'jumbo'], WAYS.slice(-1));
});

describe('the sticks of the way back', () => {
  const place = placeOf('bridges');
  const at = (p: Vec3, h: number, speed = 10): Body => ({ p, v: [speed * Math.cos(h), speed * Math.sin(h), 0], q: attitude(h, 0, 0), w: [0, 0, 0] });
  const [trainer, stealth] = [planeOf('trainer'), planeOf('stealth')];
  it('bank towards the middle, never steeper than about 64 degrees', () => {
    // East of the middle, flying north: the middle lies to the left.
    expect(wayBack(place, trainer, at([120, 0, 30], Math.PI / 2)).roll).toBe(-1);
    expect(wayBack(place, stealth, at([120, 0, 30], Math.PI / 2)).roll).toBeCloseTo(-1.12 / stealth.bank, 9);
    expect(wayBack(place, stealth, at([120, 0, 30], -Math.PI / 2)).roll).toBeCloseTo(1.12 / stealth.bank, 9);
    expect(wayBack(place, trainer, at([120, 0, 30], Math.PI)).roll).toBeCloseTo(0, 9);
    expect(wayBack(place, trainer, at([0, 80, 30], -Math.PI / 2 - 0.2)).roll).toBeCloseTo(-0.3, 9);
  });
  it('mind ceiling and ground, and rest the motor while it is fast', () => {
    expect(wayBack(place, trainer, at([120, 0, place.ceiling - 5], 0)).pitch).toBe(-0.6);
    expect(wayBack(place, trainer, at([-30, riverAt(-30), 50], 0)).pitch).toBe(0);
    expect(wayBack(place, trainer, at([-30, riverAt(-30), 13], 0)).pitch).toBe(0.5);
    expect(wayBack(place, trainer, at([-30, riverAt(-30), 15], 0)).pitch).toBe(0);
    expect(wayBack(place, trainer, at([-30, riverAt(-30), 50], 0, trainer.cruise * 1.05)).throttle).toBe(0.6);
    expect(wayBack(place, trainer, at([-30, riverAt(-30), 50], 0, trainer.cruise * 1.15)).throttle).toBe(0.05);
  });
});

it('fast aircraft are turned round before the edge, by how fast they are', () => {
  const half = placeOf('carrier').half[0];
  const turned = (x: number, v: number, y = 0): boolean => {
    const s: FlightState = { ...newFlight({ seed: 1, place: 'carrier', plane: 'stealth' }), phase: 'flying', since: 999, air: 999, body: { p: [x, y, 40], v: [v, 0, 0], q: attitude(v < 0 ? Math.PI : 0, 0, 0), w: [0, 0, 0] } };
    return step(s, CRUISE).returning;
  };
  expect([turned(half - 1, 12), turned(half + 1, 12)]).toEqual([false, true]);
  // At 22 m/s 13 m earlier, but not on the way in.
  expect([turned(half - 14, 22), turned(half - 12, 22), turned(half - 1, -22)]).toEqual([false, true, false]);
});
