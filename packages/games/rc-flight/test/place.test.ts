import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../src/math';
import { clearance, deckAt, floorAt, nearest, nearestMover, overWater, pilotAt, REACH, wayFree, type Mover, type PlaceDef, type Thing } from '../src/place';
import { placeOf } from '../src/rules';

const box = (at: Vec3, half: Vec3, o: Partial<Thing> & { yaw?: number } = {}): Thing => {
  const { yaw, ...rest } = o;
  return { look: 'plain', colour: 0, ...rest, solid: { kind: 'box', at, half, ...(yaw === undefined ? {} : { yaw }) } };
};
/** Four metres long, two wide and high; goes north from the origin with 5 m/s, away between 10 and 20 s. Its smoke cannot be hit. */
const cart: Mover = {
  id: 'cart',
  things: [box([1, 0, 11], [2, 1, 1]), box([-6, 0, 11], [2, 1, 1], { soft: true })],
  pose: (t) => (t > 10 && t < 20 ? null : { p: [0, 5 * t, 0], h: Math.PI / 2 })
};
const place: PlaceDef = {
  ...placeOf('bridges'),
  water: 0,
  ground: (x) => (x < -50 ? -3 : 2),
  pilot: [40, 0],
  things: [box([40, 0, 5], [6, 2, 1], { deck: true, yaw: Math.PI / 2 }), box([40, 0, 9], [1, 1, 0.5], { deck: true }), box([-70, 0, 1], [3, 3, 1], { deck: true }), box([80, 0, 10], [1, 1, 1]), box([80, 20, 10], [1, 1, 1], { soft: true })],
  movers: [cart]
};

describe('the nearest solid', () => {
  it('is found within reach, with its direction', () => {
    const hit = nearest(place, [83, 0, 10], 15)!;
    expect(hit.d).toBeCloseTo(2, 9);
    hit.normal().forEach((n, i) => expect(n).toBeCloseTo([1, 0, 0][i]!, 6));
    expect(nearest(place, [81 + REACH - 0.01, 0, 10], 15)!.d).toBeCloseTo(REACH - 0.01, 9);
    expect(nearest(place, [81 + REACH + 0.01, 0, 10], 15)).toBe(null);
    expect(nearest(place, [80, 20, 10], 15)).toBe(null);
  });
  it('may move: its parts turn and go along with it, by the clock', () => {
    // At 2 s the cart's middle is at y = 10, its body reaches from y = 9 to 13 and x = −1 to 1.
    for (const [p, d, n] of [[[3, 11, 11], 2, [1, 0, 0]], [[-3, 11, 11], 2, [-1, 0, 0]], [[0, 16, 11], 3, [0, 1, 0]], [[0, 8, 11], 1, [0, -1, 0]], [[0, 11, 13.5], 1.5, [0, 0, 1]]] as const) {
      const hit = nearest(place, p, 2)!;
      expect(hit.d, p.join()).toBeCloseTo(d, 9);
      hit.normal().forEach((c, i) => expect(c).toBeCloseTo(n[i]!, 6));
      expect(nearestMover(place, p, 2)!.d).toBeCloseTo(d, 9);
    }
    expect(nearest(place, [3, 11, 11])).toBe(null);
    expect(nearest(place, [3, 51, 11], 10)!.d).toBeCloseTo(2, 9);
    expect(nearest(place, [3, 51, 11], 10.1)).toBe(null);
    // Smoke: at y = 4 behind it.
    expect(nearest(place, [0, 3.5, 11], 2)).toBe(null);
    expect(nearest({ ...place, movers: undefined } as unknown as PlaceDef, [3, 11, 11], 2)).toBe(null);
  });
  it('is the nearer of a fixed and a moving one', () => {
    const wall: PlaceDef = { ...place, things: [box([6, 11, 11], [1, 5, 5])] };
    expect(nearest(wall, [4, 11, 11], 2)!.d).toBeCloseTo(1, 9);
    expect(nearest(wall, [2, 11, 11], 2)!.d).toBeCloseTo(1, 9);
    nearest(wall, [2, 11, 11], 2)!.normal().forEach((c, i) => expect(c).toBeCloseTo([1, 0, 0][i]!, 6));
    // Something known to be nearer stays.
    const known = { d: 0.5, normal: (): Vec3 => [0, 0, 1] };
    expect(nearestMover(place, [3, 11, 11], 2, known)).toBe(known);
  });
});

describe('decks', () => {
  it('reach as far as their boxes do, also turned ones', () => {
    // Turned by a quarter: six metres north and south, two to the sides.
    for (const [x, y] of [[41.9, 0], [38.1, 0], [40, 5.9], [40, -5.9], [41.9, 5.9]]) expect(deckAt(place, x!, y!, 7), `${x},${y}`).toBeCloseTo(6, 9);
    for (const [x, y] of [[42.1, 0], [37.9, 0], [40, 6.1], [40, -6.1], [45, 0]]) expect(deckAt(place, x!, y!, 7), `${x},${y}`).toBe(null);
  });
  it('count for what is above them or a hand below their top; the highest one of these', () => {
    expect(deckAt(place, 40, 0, 5.76)).toBeCloseTo(6, 9);
    expect(deckAt(place, 40, 0, 5.74)).toBe(null);
    expect(deckAt(place, 40, 0, 9)).toBeCloseTo(6, 9);
    expect(deckAt(place, 40, 0, 12)).toBeCloseTo(9.5, 9);
  });
  it('are floor over land and water', () => {
    expect([floorAt(place, 40, 0), floorAt(place, 40, 0, 7), floorAt(place, 40, 0, 4), floorAt(place, -70, 0), floorAt(place, -70, 0, 3)]).toEqual([2, 6, 2, 0, 2]);
    expect([overWater(place, -70, 0), overWater(place, -70, 0, 3), overWater(place, -70, 0, 0.5), overWater(place, -60, 0, 3), overWater(place, 0, 0, 3)]).toEqual([true, false, true, true, false]);
    expect(pilotAt(place)).toEqual([40, 0, 9.5]);
  });
});

describe('free space', () => {
  it('ends at floor, things and what moves', () => {
    expect(clearance(place, [0, 30, 20], 15)).toBe(REACH);
    expect(clearance(place, [0, 30, 3], 15)).toBeCloseTo(1, 9);
    expect(clearance(place, [83, 0, 10], 15)).toBeCloseTo(2, 9);
    expect(clearance(place, [3, 11, 11], 2)).toBeCloseTo(2, 9);
  });
  it('is asked for along a way, both ends included', () => {
    const way = (far: number): boolean => wayFree(place, [70, 0, 10], [1, 0, 0], far, 1, 15);
    expect([way(8), way(9)]).toEqual([true, false]);
    expect(wayFree(place, [80, 0, 10], [1, 0, 0], 0, 1)).toBe(false);
    expect([wayFree(place, [8, 11, 11], [-1, 0, 0], 8, 1, 2), wayFree(place, [8, 11, 11], [-1, 0, 0], 8, 1, 15)]).toEqual([false, true]);
  });
});
