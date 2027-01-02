/** Where a car is out on the land, what it drives on there, and how it gets past what stands in its way: worked out by hand on a meadow. */
import { beforeEach, describe, expect, it } from 'vitest';
import { autopilot, DEFAULT_SKILL } from '../src/ai';
import { carSpec } from '../src/cars';
import { groundZ, waterDepth } from '../src/land';
import { BESIDE, DEEP, slidesOn, slipsPast, walledOff, whereIs, wildGround } from '../src/mishap';
import { NO_INPUT, type CarBody } from '../src/physics';
import { COUNTDOWN_TICKS, newRace, startCountdown, step, type CarState } from '../src/rules';
import { SURFACES, type CompiledTrack, type Segment, type Vec2 } from '../src/track';
import { bridged, front, meadow, ON_BRIDGE, ROAD } from './meadow';

let t: CompiledTrack;
beforeEach(() => {
  t ??= meadow();
});
const body = (o: Partial<CarBody>): CarBody => ({ x: 0, y: 0, h: 0, vx: 0, vy: 0, w: 0, ...o });
/** The four walls of a rectangle. */
const box = (x0: number, y0: number, x1: number, y1: number): Segment[] => [
  { ax: x0, ay: y0, bx: x1, by: y0 }, { ax: x1, ay: y0, bx: x1, by: y1 }, { ax: x1, ay: y1, bx: x0, by: y1 }, { ax: x0, ay: y1, bx: x0, by: y0 }
];

describe('where a car is on the meadow', () => {
  const place = (x: number, y: number, track = t, part?: readonly [number, number]) => whereIs(track, x, y, part).place;

  it('on the road, beside it up to three metres, then lost, left and right alike, at the height of the land', () => {
    for (const side of [1, -1]) {
      expect(place(33, ROAD + side * 0.98)).toBe('road');
      expect(place(33, ROAD + side * 1.03)).toBe('beside');
      expect(place(33, ROAD + side * 3.97)).toBe('beside');
      expect(place(33, ROAD + side * 4.03)).toBe('lost');
    }
    for (const y of [ROAD, ROAD + 2, ROAD + 6]) expect(whereIs(t, 33, y).level).toBe(groundZ(t.ground!, 33, y));
  });

  it('past the end of the stretch that counts only as far as from its last sample', () => {
    const last = front(t, 20);
    const part = [last - 49, 50] as const;
    const end = t.centre[last]![0];
    expect(place(end + 0.25, ROAD, t, part)).toBe('road');
    expect(place(end + 0.35, ROAD, t, part)).toBe('beside');
    expect(place(end + 2.9, ROAD, t, part)).toBe('beside');
    expect(place(end + 3.1, ROAD, t, part)).toBe('lost');
    // Two metres beside it, two and a half past it: further than three from its last sample.
    expect(place(end + 2.5, ROAD + 2, t, part)).toBe('lost');
    expect(place(end + 2, ROAD + 2, t, part)).toBe('beside');
    expect(place(end + 2.5, ROAD + 2)).toBe('beside');
    // Where the bridge goes on without counting, there is the land.
    const half = front(t, ON_BRIDGE);
    expect(whereIs(t, t.centre[half]![0] + 1, ROAD, [half - 49, 50])).toEqual({ place: 'beside', level: groundZ(t.ground!, t.centre[half]![0] + 1, ROAD) });
  });

  it('over a gap it is lost, and falls to the land', () => {
    expect(whereIs({ ...t, pit: t.pit.map(() => true) }, 33, ROAD)).toEqual({ place: 'lost', level: groundZ(t.ground!, 33, ROAD) });
  });

  it('in deep water it is lost, in a ford not', () => {
    const at = (depth: number) => {
      for (let y = 8.7; y > 6; y -= 0.005) if (waterDepth(t.ground!, 24, y) > depth) return y;
      throw new Error('not so deep');
    };
    expect(place(24, at(DEEP - 0.02))).toBe('beside');
    expect(place(24, at(DEEP + 0.01))).toBe('lost');
    const y = at(DEEP + 0.01);
    expect(whereIs(t, 24, y).level).toBe(groundZ(t.ground!, 24, y));
  });

  it('on a bridge up to its rim; off it, it depends on the railing and the height', () => {
    const on = (z: number, railed: boolean, off: number) => whereIs(bridged(t, z, railed), ON_BRIDGE, ROAD - off);
    for (const railed of [true, false]) {
      expect(on(0.5, railed, 0)).toEqual({ place: 'road', level: 0.5 });
      expect(on(0.5, railed, 1.03)).toEqual({ place: 'road', level: 0.5 });
      // Lower than a step it is no fall on either side.
      expect(on(0.18, railed, 1.5)).toEqual({ place: 'beside', level: groundZ(t.ground!, ON_BRIDGE, ROAD - 1.5) });
      expect(on(0.18, railed, 1.05).place).toBe('beside');
      expect(on(0.18, railed, 3.97).place).toBe('beside');
      expect(on(0.18, railed, 4.05).place).toBe('lost');
      expect(on(0.85, railed, 1.5).place).toBe('lost');
    }
    // In between, who is beside it with a railing has come there along the land.
    expect(on(0.5, true, 1.5).place).toBe('beside');
    expect(on(0.5, false, 1.5)).toEqual({ place: 'lost', level: groundZ(t.ground!, ON_BRIDGE, ROAD - 1.5) });
    // One side with, one without.
    const mixed = { ...bridged(t, 0.5, true), openLeft: t.centre.map(() => true) };
    expect(place(ON_BRIDGE, ROAD - 1.5, mixed)).toBe('beside');
    expect(place(ON_BRIDGE, ROAD + 1.5, mixed)).toBe('lost');
    // Left of it there is a deep pond further out.
    expect(waterDepth(t.ground!, ON_BRIDGE, ROAD + 3.5)).toBeGreaterThan(DEEP);
    expect(on(0.18, true, -3.5).place).toBe('lost');
  });
});

describe('the ground beside the road', () => {
  it('is that of the place, of a patch or water, slower and never quite smooth', () => {
    const { grass, sand, floor, water } = SURFACES;
    const wild = ([x, y]: Vec2) => wildGround(t, x, y);
    expect(wild([33, 13])).toEqual({ ...grass, speed: grass.speed * 0.8 });
    // A patch of sand, four metres by two, and a yard: as good as a floor, but not as smooth.
    for (const p of [[15, 13], [16.9, 13], [13.1, 13], [15, 13.9], [15, 12.1], [16.3, 13.7]] as const) expect(wild(p)).toEqual({ ...sand, speed: sand.speed * 0.8 });
    for (const p of [[17.1, 13], [12.9, 13], [15, 14.1], [15, 11.9], [16.5, 13.8]] as const) expect(wild(p).grip).toBe(grass.grip);
    expect(wild([45, 13])).toEqual({ ...floor, speed: 0.8, rough: 0.2 });
    expect(wild([24, 5.5])).toBe(water);
    expect(wildGround({ ...t, ground: undefined } as unknown as CompiledTrack, 24, 5.5)).toBe(BESIDE);
  });
});

describe('past what stands in the way', () => {
  const DT = 1 / 60;
  const R = 0.16;
  /** A wall across the nose of a car that heads for `h`, `gap` in front of it, `wide` to both sides. */
  const before = (x: number, y: number, h: number, gap = 0.01, wide = 0.1): Segment => {
    const [u, v] = [Math.cos(h), Math.sin(h)];
    const [a, b] = [x + u * (R + gap), y + v * (R + gap)];
    return { ax: a - v * wide, ay: b + u * wide, bx: a + v * wide, by: b - u * wide };
  };
  const go = (y: number, h: number, walls = [before(33, y, h)], patch: Partial<CarBody> = {}) => {
    const car = body({ x: 33, y, h, ...patch });
    const how = slipsPast(t, car, R, walls, DT);
    return { how, dx: car.x - 33, dy: car.y - y, turn: car.h - h };
  };
  const BY = 0.7 * DT;

  it('slips towards the road, whichever side it is on and whichever way it points', () => {
    for (const [y, h, dy] of [[12, 0, -BY], [8, 0, BY], [12, Math.PI, -BY], [8, Math.PI, BY]] as const) {
      const r = go(y, h);
      expect(r.how).toBe('past');
      expect(r.dx).toBeCloseTo(0, 9);
      expect(r.dy).toBeCloseTo(dy, 9);
    }
    // Along its side, not along the road.
    const slant = go(12, 0.5);
    expect(slant.dx).toBeCloseTo(Math.sin(0.5) * BY, 9);
    expect(slant.dy).toBeCloseTo(-Math.cos(0.5) * BY, 9);
  });

  it('its nose comes round to the way the race goes, if it stands crosswise or backwards', () => {
    expect(go(12, 0).turn).toBe(0);
    expect(go(12, 1.2).turn).toBe(0);
    expect(go(12, 1.3).turn).toBeCloseTo(-1.5 * DT, 9);
    expect(go(12, -1.3).turn).toBeCloseTo(1.5 * DT, 9);
    expect(go(8, 2.8).turn).toBeCloseTo(-1.5 * DT, 9);
    expect(go(8, -2.8).turn).toBeCloseTo(1.5 * DT, 9);
  });

  it('only if it is stopped by something right before its nose, beside the road', () => {
    expect(go(12, 0, []).how).toBeUndefined();
    expect(go(12, 0, [before(33, 12, 0, 0.035)]).how).toBe('past');
    expect(go(12, 0, [before(33, 12, 0, 0.045)]).how).toBeUndefined();
    // Something behind it or at its side does not stop it.
    for (const turn of [Math.PI, Math.PI / 2, -Math.PI / 2, 1, -1]) expect(go(12, 0, [before(33, 12, turn)]).how, `${turn}`).toBeUndefined();
    for (const turn of [0.6, -0.6]) expect(go(12, 0, [before(33, 12, turn)]).how, `${turn}`).toBe('past');
    // Nor a wall that ends before it reaches the car.
    expect(go(12, 0, [{ ax: 33.17, ay: 12.3, bx: 33.17, by: 14 }]).how).toBeUndefined();
    expect(go(12, 0, [{ ax: 33.17, ay: 14, bx: 33.17, by: 12.3 }]).how).toBeUndefined();
    expect(go(12, 0, undefined, { vx: 0.39 }).how).toBe('past');
    expect(go(12, 0, undefined, { vx: 0.3, vy: 0.3 }).how).toBeUndefined();
    expect(go(ROAD, 0).how).toBeUndefined();
    expect(go(ROAD + 5, 0).how).toBeUndefined();
  });

  it('to the other side where that is taken, and in a corner not at all', () => {
    const nose = before(33, 12, 0);
    const right = before(33, 12, -Math.PI / 2);
    const left = before(33, 12, Math.PI / 2);
    expect(go(12, 0, [nose, left]).dy).toBeCloseTo(-BY, 9);
    expect(go(12, 0, [nose, right]).dy).toBeCloseTo(BY, 9);
    expect(go(12, 0, [nose, right, left])).toEqual({ how: 'wedged', dx: 0, dy: 0, turn: 0 });
  });

  describe('on newer places: along whatever it leans against', () => {
    const slide = (y: number, walls: readonly Segment[], h = 0, patch: Partial<CarBody> = {}) => {
      const car = body({ x: 33, y, h, ...patch });
      const how = slidesOn(t, car, R, walls, DT);
      return { how, dx: car.x - 33, dy: car.y - y, turn: car.h - h };
    };
    const TURN = 1.5 * DT;

    it('it slides to the side where the road goes on, and its nose comes round that way', () => {
      // [where it stands, where the wall is, where it slides to, which way it turns]: beside the road on both sides, and on it.
      for (const [y, wall, to, turn] of [[12, 0, -Math.PI / 2, -1], [8, 0, Math.PI / 2, 1], [12, 0.7, 0.7 - Math.PI / 2, -1], [8, -0.7, Math.PI / 2 - 0.7, 1], [ROAD, 0.3, 0.3 - Math.PI / 2, -1], [ROAD, -0.3, Math.PI / 2 - 0.3, 1]] as const) {
        const r = slide(y, [before(33, y, wall)]);
        expect(r.how, `${y} ${wall}`).toBe('past');
        expect(r.dx).toBeCloseTo(Math.cos(to) * BY, 9);
        expect(r.dy).toBeCloseTo(Math.sin(to) * BY, 9);
        expect(r.turn).toBeCloseTo(turn * TURN, 9);
      }
      // Turned round it comes round, too: the wall is behind the road's back then.
      expect(slide(12, [before(33, 12, Math.PI)], Math.PI).dy).toBeCloseTo(-BY, 9);
      expect(slide(12, [before(33, 12, Math.PI)], Math.PI).turn).toBeCloseTo(TURN, 9);
    });

    it('only if something stops it before its nose, slanting or not', () => {
      for (const wall of [1.2, -1.2]) expect(slide(12, [before(33, 12, wall)]).how, `${wall}`).toBe('past');
      for (const wall of [1.3, -1.3, Math.PI]) expect(slide(12, [before(33, 12, wall)]).how, `${wall}`).toBeUndefined();
      expect(slide(12, []).how).toBeUndefined();
      expect(slide(12, [before(33, 12, 0, 0.035)]).how).toBe('past');
      expect(slide(12, [before(33, 12, 0, 0.045)]).how).toBeUndefined();
      expect(slide(12, [{ ax: 33.17, ay: 12.3, bx: 33.17, by: 14 }]).how).toBeUndefined();
      expect(slide(12, [{ ax: 33.17, ay: 14, bx: 33.17, by: 12.3 }]).how).toBeUndefined();
      expect(slide(12, [before(33, 12, 0)], 0, { vx: 0.39 }).how).toBe('past');
      expect(slide(12, [before(33, 12, 0)], 0, { vx: 0.3, vy: 0.3 }).how).toBeUndefined();
      expect(slide(ROAD + 5, [before(33, ROAD + 5, 0)]).how).toBeUndefined();
    });

    it('along what is straightest ahead of it; not where something else stands in its way', () => {
      const [nose, side] = [before(33, 12, 0.2), before(33, 12, 1.1)];
      for (const walls of [[nose, side], [side, nose]]) expect(slide(12, walls).dy).toBeCloseTo(-Math.cos(0.2) * BY, 9);
      const wall = before(33, 12, 0);
      expect(slide(12, [wall, before(33, 12, Math.PI / 2)]).how).toBe('past');
      expect(slide(12, [wall, before(33, 12, 1.1 - Math.PI / 2)]).how).toBe('past');
      for (const other of [-Math.PI / 2, 1 - Math.PI / 2]) expect(slide(12, [wall, before(33, 12, other)])).toEqual({ how: 'wedged', dx: 0, dy: 0, turn: 0 });
    });
  });
});

describe('a house between a car and the road', () => {
  const house = box(30, 12, 34, 13.5);

  it('is noticed from behind it, not beside it or in front of it, nor where there are no houses', () => {
    const at = { ...t, houses: house };
    expect(walledOff(at, body({ x: 32, y: 14 }))).toBe(true);
    for (const [x, y] of [[29.5, 14], [34.5, 14], [32, 11.5], [32, 8]] as const) expect(walledOff(at, body({ x, y })), `${x} ${y}`).toBe(false);
    expect(walledOff(t, body({ x: 32, y: 14 }))).toBe(false);
    expect(walledOff({ ...t, houses: undefined } as unknown as CompiledTrack, body({ x: 32, y: 14 }))).toBe(false);
  });

  it('takes a computer driver back from the outside of a den, also on the way that leads through it', () => {
    const leaning = (who: number) => {
      let r = startCountdown(newRace({ seed: 1, track: 'attic-5', mode: 'race', laps: 3 }));
      for (let i = 0; i < COUNTDOWN_TICKS; i++) r = step(r, NO_INPUT);
      const there: Partial<CarState> = { x: 15.31, y: 25.08, h: 0.55, vx: 0, vy: 0, w: 0, lap: 1, nextGate: 11, way: 1 };
      return step({ ...r, cars: r.cars.map((c, i) => (i === who ? { ...c, ...there } : c)) }, NO_INPUT);
    };
    // Nobody takes the player's car away.
    expect(leaning(0).cars[0]!.out).toBeUndefined();
    let r = leaning(1);
    expect(r.cars[1]!.out).toBeGreaterThan(0);
    for (let i = 0; i < 400; i++) r = step(r, NO_INPUT);
    expect(r.cars[1]!.way).toBeUndefined();
    expect(r.cars[1]!.nextGate).toBeGreaterThan(11);
  });

  /** The point a driver steers for, from the way it turns the wheel (as long as that is not turned all the way). */
  const aim = (track: CompiledTrack, x: number, y: number, h: number) => {
    const { steer } = autopilot(body({ x, y, h }), carSpec('buggy'), track, DEFAULT_SKILL);
    expect(Math.abs(steer)).toBeLessThan(1);
    return h - steer / 2.2;
  };

  it('a computer driver behind it aims for where it gets back to the road beyond it', () => {
    const at = { ...t, houses: house, walls: house };
    const [x, y] = [33, 14];
    const from = front(t, x);
    const seen = Array.from({ length: 21 }, (_, k) => k * 8).map((k) => t.path[from + DEFAULT_SKILL.lookAhead + k]!);
    // The line to the road passes the corner at (34, 13.5) as soon as it is flatter than one to two.
    const first = seen.find(([px, py]) => (y - py) / (px - x) < 0.5)!;
    const way = Math.atan2(first[1] - y, first[0] - x);
    expect(aim(at, x, y, way + 0.1)).toBeCloseTo(way, 6);
    // Doors count as well, without being a house.
    const door: Segment = { ax: 34, ay: 13.5, bx: 34.5, by: 13.5 };
    const later = seen.find(([px, py]) => (y - py) / (px - x) < 0.5 / 1.5)!;
    const other = Math.atan2(later[1] - y, later[0] - x);
    expect(other).toBeGreaterThan(way + 0.05);
    expect(aim({ ...at, walls: [...house, door] }, x, y, other + 0.1)).toBeCloseTo(other, 6);
  });

  it('and straight for the road on it, where no house is near, or where there is no way out', () => {
    const near = (x: number, y: number) => {
      const p = t.path[front(t, x) + DEFAULT_SKILL.lookAhead]!;
      return Math.atan2(p[1] - y, p[0] - x);
    };
    const at = { ...t, houses: house, walls: house };
    expect(aim(at, 33, ROAD + 0.9, near(33, ROAD + 0.9) + 0.1)).toBeCloseTo(near(33, ROAD + 0.9), 6);
    expect(aim(at, 40, 12, near(40, 12) + 0.1)).toBeCloseTo(near(40, 12), 6);
    const shut = [...house, ...box(25, 11.9, 50, 20)];
    expect(aim({ ...t, houses: shut, walls: shut }, 33, 14, near(33, 14) + 0.1)).toBeCloseTo(near(33, 14), 6);
  });
});

describe('a computer driver among trees', () => {
  const buggy = carSpec('buggy');
  const drive = (track: CompiledTrack, o: Partial<CarBody>) => autopilot(body(o), buggy, track, DEFAULT_SKILL);
  const tree = (x: number, y: number, radius = 0.3) => ({ ...t, stands: [{ x, y, radius, sample: -1 }] });

  it('aims past a tree on the nearer side, by a hand more than it needs', () => {
    const reach = 0.3 + buggy.radius;
    // Heading along the road; the tree half a metre ahead, a little to one side.
    for (const side of [0.05, -0.05]) {
      const way = Math.atan2(side - Math.sign(side) * (reach + 0.3), reach + 0.3);
      // Already turning nearly as quickly as it wants to, so that the wheel is not turned all the way.
      const o = drive(tree(33 + reach + 0.3, 12 + side), { x: 33, y: 12, vx: 1, w: (way * 0.8) / 0.12 });
      expect(o.steer).toBeCloseTo(-way * 0.2 * 2.2, 9);
      expect(o.throttle).toBe(1);
    }
    // The same on a slant.
    const h = 0.7;
    const [u, v] = [Math.cos(h), Math.sin(h)];
    for (const side of [0.3, -0.3]) {
      const ahead = reach + 0.1;
      const way = Math.atan2(side - Math.sign(side) * (reach + 0.3), ahead);
      const o = drive(tree(33 + u * ahead - v * side, 12 + v * ahead + u * side), { x: 33, y: 12, h, vx: u, vy: v, w: (way * 0.8) / 0.12 });
      expect(o.steer).toBeCloseTo(-way * 0.2 * 2.2, 9);
    }
  });

  it('backs up first where its nose touches it', () => {
    const touching = 33 + 0.3 + buggy.radius + 0.03;
    expect(drive(tree(touching, 12), { x: 33, y: 12 })).toMatchObject({ throttle: 0, brake: 1 });
    expect(drive(tree(touching, 12), { x: 33, y: 12, vx: 0.5 }).brake).toBe(0);
    expect(drive(tree(touching + 0.1, 12), { x: 33, y: 12 }).brake).toBe(0);
    expect(drive(tree(touching + 0.1, 12), { x: 33, y: 12, vx: -0.2 }).brake).toBe(1);
  });

  it('not into the corner between something on the road and its edge', () => {
    const on = (off: number, y: number) => {
      const sample = front(t, 34);
      const [x] = t.centre[sample]!;
      return { o: drive({ ...t, stands: [{ x, y: ROAD + off, radius: 0.3, sample }] }, { x: x - 0.9, y: ROAD + y, vx: 1 }) };
    };
    // It stands 0.7 m left of the middle and the car a little further left: no room there, so round the other side.
    expect(on(0.7, 0.75).o.steer).toBeGreaterThan(0.5);
    expect(on(-0.7, -0.75).o.steer).toBeLessThan(-0.5);
    // In the middle there is room on both sides.
    expect(on(0, 0.05).o.steer).toBeLessThan(-0.5);
    expect(on(0, -0.05).o.steer).toBeGreaterThan(0.5);
  });

  it('turns round in reverse where there is room behind it: on the road, and anywhere on the land', () => {
    const back = (track: CompiledTrack, y: number) => drive(track, { x: 33, y, h: Math.PI }).brake;
    const closed = { ...t, openLeft: t.openLeft.map(() => false), openRight: t.openRight.map(() => false) };
    for (const track of [t, closed]) {
      expect(back(track, ROAD)).toBe(1);
      // Out on the meadow no edge of the road counts.
      expect(back(track, ROAD + 2)).toBe(1);
      expect(back(track, ROAD - 2)).toBe(1);
    }
    // At a closed edge there is none, whichever side it is on.
    for (const side of [1, -1]) expect(back(closed, ROAD + side)).toBe(0);
    expect(back({ ...closed, openLeft: t.centre.map(() => true) }, ROAD + 1)).toBe(1);
    expect(back({ ...closed, openLeft: t.centre.map(() => true) }, ROAD - 1)).toBe(0);
    expect(back({ ...closed, openRight: t.centre.map(() => true) }, ROAD - 1)).toBe(1);
  });

  it('but not into something solid behind it', () => {
    const back = (walls: readonly Segment[], h = Math.PI) => drive({ ...t, walls }, { x: 33, y: 13, h }).brake;
    // It looks a fifth of a metre behind itself.
    const near = buggy.radius - 0.02;
    const far = buggy.radius + 0.02;
    const across = (d: number): Segment[] => [{ ax: 33.2 + d, ay: 12, bx: 33.2 + d, by: 14 }];
    expect(back(across(near))).toBe(0);
    expect(back(across(far))).toBe(1);
    // Slanting, and only as long as it really is.
    const slant = (d: number, from: number, to: number): Segment[] => {
      const [nx, ny] = [0.6, 0.8];
      return [{ ax: 33.2 + nx * d - ny * from, ay: 13 + ny * d + nx * from, bx: 33.2 + nx * d - ny * to, by: 13 + ny * d + nx * to }];
    };
    expect(back(slant(near, -2, 1))).toBe(0);
    expect(back(slant(far, -2, 1))).toBe(1);
    expect(back(slant(0, 0.5, 2))).toBe(1);
    expect(back(slant(0, -2, -0.5))).toBe(1);
    expect(back(slant(0, 0.1, 2))).toBe(0);
    expect(back(slant(0, -2, -0.1))).toBe(0);
    // One of several is enough.
    expect(back([...across(far), ...across(near)])).toBe(0);
    const spot: Vec2 = [33.2, 13];
    expect(drive({ ...t, obstacles: [{ x: spot[0], y: spot[1], radius: 0.3, sample: 0 }] }, { x: 33, y: 13, h: Math.PI }).brake).toBe(0);
  });
});
