/** Catching up on the newer tracks: leaps, cuts, rockets that follow the road, slipstream, and drivers who make mistakes. */
import fc from 'fast-check';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  applyHit,
  BLAST_GRIP,
  BLAST_TICKS,
  BLAST_TOP,
  DRAFT_REACH,
  DRAFT_THRUST,
  DRAFT_TOP,
  draftBehind,
  driveMods,
  FAN_BACK,
  LEAP_PUSH,
  LEAP_VZ,
  NO_BOOST,
  OVER_BARRIERS,
  type Rocket,
  rocketHits,
  SAFE_TICKS,
  seek,
  SEEK_SPEED,
  SEEK_TICKS,
  SPIN_TICKS,
  tickBoost,
  TURBO_THRUST,
  useBooster
} from '../src/boosters';
import { carSpec } from '../src/cars';
import { compileTrack, type CompiledTrack, type Vec2 } from '../src/track';
import { layTrack } from '../src/plan';
import { wantsBoost } from '../src/ai';
import { CUT, landsAhead, OUT_SHORT } from '../src/mishap';
import { NO_INPUT, type CarBody } from '../src/physics';
import { draftsOf, isValidState, migrateState, newRace, RACE_TRACK_IDS, rocketComing, slipsUp, step, trackById, type CarState, type RaceState } from '../src/rules';
import { soundsBetween } from '../src/sound';
import { at, started } from './drive';

// Compiles every track there is: seconds here, far more under mutation instrumentation (ADR 0021).
vi.setConfig({ testTimeout: 120_000 });

const buggy = carSpec('buggy');
const body = (o: Partial<CarBody> = {}): CarBody => ({ x: 0, y: 0, h: 0, vx: 0, vy: 0, w: 0, ...o });
const boost = (o: Partial<CarState['boost']>) => ({ ...NO_BOOST, ...o });
const player = (r: RaceState): CarState => r.cars[0]!;
/** A race of several cars at given places, without pads in play. */
const field = (id: string, cars: readonly Partial<CarState>[], patch: Partial<RaceState> = {}): RaceState => {
  const one = started(id, {});
  return { ...one, mode: 'race', pickups: 'fixed', pads: trackById(id).pads.map(() => 9), cars: cars.map((c) => ({ ...player(one), boost: { ...NO_BOOST }, ...c })), ...patch };
};
const rocket = (o: Partial<Rocket> = {}): Rocket => ({ x: 0, y: 0, vx: SEEK_SPEED, vy: 0, t: 100, owner: 1, bounced: false, seeks: true, ...o });

describe('boosters on the newer tracks', () => {
  it('spring: high and forwards; turbo: longer, quicker, with more grip; fan: a push of its own', () => {
    const [jump, blow, still] = [body({ h: Math.PI / 2, vy: 4 }), body({ vx: 3 }), body({ vx: 3 })];
    expect(useBooster(jump, buggy, boost({ held: 'spring' }), 0, true).boost).toMatchObject({ held: null, vz: LEAP_VZ });
    expect(jump.vy).toBeCloseTo(4 + LEAP_PUSH, 9);
    expect(jump.vx).toBeCloseTo(0, 9);
    let b = boost({ z: 1e-6, vz: LEAP_VZ });
    let top = 0;
    let ticks = 0;
    for (; b.z > 0 && ticks < 99; ticks++) {
      b = tickBoost(b, 1 / 60);
      top = Math.max(top, b.z);
    }
    expect(top).toBeGreaterThan(2 * OVER_BARRIERS);
    expect(ticks).toBeGreaterThan(36);
    const turbo = useBooster(body(), buggy, boost({ held: 'turbo' }), 0, true).boost;
    expect(turbo.turbo).toBe(BLAST_TICKS);
    expect(driveMods(turbo, 0, true)).toEqual({ grip: BLAST_GRIP, thrust: TURBO_THRUST, top: BLAST_TOP });
    expect(useBooster(blow, buggy, boost({ held: 'fan' }), 0, true).gust).toBe(true);
    expect(blow.vx).toBeCloseTo(3 + FAN_BACK, 9);
    // In the air there is nothing to push against, and a spring needs the ground.
    useBooster(still, buggy, boost({ held: 'fan', z: 0.2 }), 0, true);
    expect(still.vx).toBe(3);
    expect(useBooster(still, buggy, boost({ held: 'spring', z: 0.2 }), 0, true).boost.held).toBe('spring');
  });

  it('are the old ones on the earlier layouts', () => {
    const car = body({ vx: 3 });
    expect(useBooster(car, buggy, boost({ held: 'spring' }), 0).boost.vz).toBeLessThan(LEAP_VZ);
    useBooster(car, buggy, boost({ held: 'fan' }), 0);
    expect(car.vx).toBe(3);
    expect(useBooster(car, buggy, boost({ held: 'rocket' }), 0).rocket).not.toHaveProperty('seeks');
    expect(applyHit(body(), NO_BOOST)).not.toHaveProperty('safe');
    const old = field('kids-room-3', [at('kids-room-3', 60, 0, 4), at('kids-room-3', 75, 0, 4)]);
    expect(draftsOf(old)).toEqual([0, 0]);
    expect(isValidState({ ...old, rockets: [rocket({ x: player(old).x, y: player(old).y })] })).toBe(false);
  });
});

describe('a leap', () => {
  const ID = 'street-4';
  /** Towards a barrier, half a metre in front of it, `z` m up. */
  const towards = (z: number, vz = 0) => {
    const t = trackById(ID);
    const s = t.centre.findIndex((_, i) => i > 40 && [-9, 0, 9].every((k) => !t.openLeft[i + k] && t.height[i + k] === 0 && !t.cutLeft[i + k]));
    const [c, g] = [t.centre[s]!, t.tangent[s]!];
    const p = at(ID, s, t.half[s]! - 0.4, 5, Math.PI / 2);
    let r = started(ID, { ...p, boost: boost({ z, vz }) });
    let most = -Infinity;
    for (let i = 0; i < 12; i++) {
      r = step(r, NO_INPUT);
      most = Math.max(most, -(player(r).x - c[0]) * g[1] + (player(r).y - c[1]) * g[0] - t.half[s]!);
    }
    return most;
  };
  it('goes over a barrier when it is high enough, else the barrier holds', () => {
    expect(towards(0.6, 1)).toBeGreaterThan(0.2);
    expect(towards(0.15)).toBeLessThan(0);
    expect(towards(0)).toBeLessThan(0);
  });

  it('ends at the walls and fences around the place, wherever it goes', () => {
    for (const id of RACE_TRACK_IDS) {
      const t = trackById(id);
      const { minX, maxX, minY, maxY } = t.bounds;
      const out = t.ground ? 1 : t.verge + 1.5;
      for (const [x, y, vx, vy] of [[minX - out + 0.05, minY + 2, -9, 0], [maxX + out - 0.05, minY + 2, 9, 0], [minX + 2, minY - out + 0.05, 0, -9], [minX + 2, maxY + out - 0.05, 0, 9]] as const) {
        const r = step(started(id, { x, y, vx, vy, h: Math.atan2(vy, vx), lap: 1, nextGate: 1, boost: boost({ z: 0.5, vz: 1 }) }), NO_INPUT);
        const c = player(r);
        expect(Math.abs(Math.min(c.x - (minX - out), maxX + out - c.x, c.y - (minY - out), maxY + out - c.y)), id).toBeLessThan(1e-9);
        // It bounces back a little.
        expect(c.vx * vx + c.vy * vy, id).toBeLessThan(0);
        expect(isValidState(r), id).toBe(true);
      }
    }
  });

  it('does not go through what stands on the road, however high', () => {
    const t = trackById('garden-4');
    const o = t.obstacles[0]!;
    const g = t.tangent[o.sample]!;
    const from = o.radius + 0.25;
    const r = step(started('garden-4', { ...at('garden-4', o.sample - 6, 0, 0), x: o.x - g[0] * from, y: o.y - g[1] * from, h: Math.atan2(g[1], g[0]), vx: g[0] * 8, vy: g[1] * 8, boost: boost({ z: 0.5, vz: 1 }) }), NO_INPUT);
    expect(Math.hypot(player(r).x - o.x, player(r).y - o.y)).toBeGreaterThan(o.radius * 0.9);
  });
});

describe('coming down further on', () => {
  const ID = 'kids-room-4';
  let t: CompiledTrack;
  beforeEach(() => {
    t = trackById(ID);
  });
  const gateBefore = (sample: number) => t.gateSample.findIndex((k) => k > sample);

  it('counts on the road and beside it, touching it, up to 20 m ahead and never over the line', () => {
    const [x, y] = t.centre[100]!;
    expect(landsAhead(t, x, y, 0, 40)).toEqual({ sample: 100, level: 0 });
    expect(landsAhead(t, x, y, 0.04, 40)).toBeDefined();
    for (const height of [0.06, 0.5, -0.13]) expect(landsAhead(t, x, y, height, 40), String(height)).toBeUndefined();
    // Only what lies ahead of the place it left.
    expect(landsAhead(t, x, y, 0, 110)).toBeUndefined();
    const m = t.centre.length;
    const [u, v] = t.centre[3]!;
    expect(landsAhead(t, u, v, 0, m - 40)).toBeUndefined();
    expect(landsAhead(t, ...(t.centre[m - 1] as [number, number]), 0, m - 3)).toBeUndefined();
    const far = t.centre[100 + CUT + 40]!;
    expect(landsAhead(t, far[0], far[1], 0, 90)).toBeUndefined();
  });

  /** Lets a car touch down on the road at `sample`, though the next gate it has to pass is `gate`. */
  const land = (sample: number, gate: number, patch: Partial<CarState> = {}) => player(step(started(ID, { ...at(ID, sample, 0, 3), nextGate: gate, falls: 1, ...patch }), NO_INPUT));

  it('goes on there: the gates left out count, and what it holds stays', () => {
    const c = land(150, gateBefore(60), { boost: boost({ held: 'oil', z: 0.02, vz: -2 }) });
    expect(c.nextGate).toBe(gateBefore(150));
    expect(c.boost.held).toBe('oil');
    expect(c).not.toHaveProperty('falls');
    expect(c).not.toHaveProperty('out');
  });

  it('also far beyond the raised road it leapt from: it falls to the ground of the place and drives on', () => {
    // From the mattress, 0.95 m up, to the bend behind the bed.
    const up = 520;
    const down = 680;
    expect(t.height[up]).toBeGreaterThan(0.9);
    expect(t.height[down]).toBe(0);
    let r = started(ID, { ...at(ID, down, 0, 2), nextGate: gateBefore(up), boost: boost({ z: 0.6, vz: 0 }) });
    for (let i = 0; i < 40 && player(r).boost.z > 0; i++) {
      r = step(r, NO_INPUT);
      expect(player(r).out, `tick ${i}`).toBeUndefined();
    }
    r = step(r, NO_INPUT);
    expect(player(r)).toMatchObject({ nextGate: gateBefore(down) });
    expect(player(r)).not.toHaveProperty('out');
  });

  it('is not a way round half a lap, a lap line or the first line; then the car is set back as before', () => {
    // The two places that lie on each other in the crossroads, more than half a lap apart.
    const away = (i: number, k: number) => Math.hypot(t.centre[i]![0] - t.centre[k]![0], t.centre[i]![1] - t.centre[k]![1]);
    let [cross, later] = [0, 600];
    for (let i = 150; i < 450; i++) for (let k = 600; k < 1000; k++) if (away(i, k) < away(cross, later)) [cross, later] = [i, k];
    expect(away(cross, later)).toBeLessThan(0.1);
    // At the crossroads itself it is on its own road.
    expect(land(later, gateBefore(cross)).nextGate).toBe(gateBefore(cross));
    for (const [sample, gate, patch] of [[700, gateBefore(200), {}], [150, 0, {}], [150, gateBefore(60), { lap: 0 }]] as const) {
      const c = land(sample, gate, patch);
      expect(c.nextGate, String(sample)).toBe(gate);
      expect(c.out, String(sample)).toBe(OUT_SHORT);
    }
  });

  it('brings a car down from another way onto the road, too', () => {
    const w = t.ways[0]!;
    const sample = w.joins + 8;
    const c = player(step(started(ID, { ...at(ID, sample, 0, 3), way: 1, nextGate: gateBefore(w.leaves), boost: boost({ z: 0.02, vz: -2 }) }), NO_INPUT));
    if (sample - w.leaves <= CUT) expect(c).toMatchObject({ nextGate: gateBefore(sample) });
    else expect(c.nextGate).toBe(gateBefore(w.leaves));
  });

  it('never saves more than 20 m of road, whatever anybody does (property)', () => {
    fc.assert(
      fc.property(fc.constantFrom(...RACE_TRACK_IDS), fc.double({ min: 0, max: 0.95, noNaN: true }), fc.double({ min: -1, max: 1, noNaN: true }), fc.double({ min: -3.14, max: 3.14, noNaN: true }), fc.double({ min: 0, max: 9, noNaN: true }), (id, share, off, h, v) => {
        const track = trackById(id);
        const s = Math.floor(share * track.centre.length);
        let r = started(id, { ...at(id, s, off * track.half[s]!, 0), h, vx: Math.cos(h) * v, vy: Math.sin(h) * v, boost: boost({ z: 0.3, vz: 3 }) });
        for (let i = 0; i < 70; i++) {
          const n = step(r, { ...NO_INPUT, throttle: 1 });
          const [a, b] = [player(r), player(n)];
          expect(b.lap - a.lap).toBeLessThanOrEqual(a.nextGate === 0 ? 1 : 0);
          if (b.nextGate > a.nextGate + 1) expect(track.gateSample[b.nextGate - 1]! - track.gateSample[a.nextGate]!).toBeLessThanOrEqual(CUT + 60);
          r = n;
        }
        expect(isValidState(r)).toBe(true);
      }),
      { numRuns: 60 }
    );
  });
});

describe('a rocket that follows the road', () => {
  const line: Vec2[] = Array.from({ length: 100 }, (_, i) => [i * 0.1, 0]);
  const turned = (r: Rocket) => Math.atan2(r.vy, r.vx);

  it('turns towards the line ahead, or towards a car close in front of it, no quicker than it can', () => {
    expect(turned(seek(rocket({ y: 0 }), line, 0, [], 1 / 60))).toBeCloseTo(0, 9);
    expect(turned(seek(rocket({ y: 0.05 }), line, 0, [], 1 / 60))).toBeCloseTo(-Math.atan2(0.05, 0.9), 6);
    expect(turned(seek(rocket({ y: 5 }), line, 0, [], 1 / 60))).toBeCloseTo(-12 / 60, 6);
    const [near, wide, behind, far] = [{ x: 2, y: 0.2 }, { x: 0.5, y: 1 }, { x: -1, y: 0.1 }, { x: 4, y: 1 }];
    expect(turned(seek(rocket(), line, 0, [far, near, behind], 1 / 60))).toBeCloseTo(Math.atan2(0.2, 2), 6);
    expect(turned(seek(rocket(), line, 0, [near, wide], 1 / 60))).toBeCloseTo(12 / 60, 6);
    expect(turned(seek(rocket(), line, 0, [behind, far], 1 / 60))).toBeCloseTo(0, 9);
    const r = seek(rocket({ y: 0.3 }), line, 95, [], 1 / 60);
    expect(Math.hypot(r.vx, r.vy)).toBeCloseTo(SEEK_SPEED, 9);
  });

  it('reaches a car far ahead round the bends on every track, and flies no longer than its time', () => {
    for (const id of RACE_TRACK_IDS) {
      const t = trackById(id);
      const from = 20;
      let r = field(id, [{ ...at(id, from, 0, 3), boost: boost({ held: 'rocket' }) }, at(id, from + 250, 0, 0)]);
      const still = r.cars[1]!;
      r = step(r, { ...NO_INPUT, boost: true });
      expect(r.rockets, id).toHaveLength(1);
      expect(r.rockets[0]!.t).toBeGreaterThan(SEEK_TICKS - 3);
      let hit = 0;
      let flown = 0;
      for (let i = 0; i < SEEK_TICKS && r.rockets.length; i++) {
        // The target stays where it is.
        r = step({ ...r, cars: [r.cars[0]!, { ...still, boost: r.cars[1]!.boost }] }, NO_INPUT);
        expect(isValidState(r), id).toBe(true);
        flown++;
        if (r.cars[1]!.boost.spin) hit = flown;
      }
      expect(hit, id).toBeGreaterThan(90);
      expect(t.centre.length).toBeGreaterThan(from + 250);
    }
  });

  it('nobody is hit again for a second and a half after spinning; without anybody in its way it ends', () => {
    const hit = applyHit(body(), NO_BOOST, true);
    expect(hit).toMatchObject({ spin: SPIN_TICKS, safe: SAFE_TICKS });
    let b = hit;
    for (let i = 0; i < SAFE_TICKS - 1; i++) {
      b = tickBoost(b, 1 / 60);
      expect(rocketHits(rocket(), body(), 0.15, b, 0)).toBe(false);
    }
    expect(b.spin).toBe(0);
    b = tickBoost(b, 1 / 60);
    expect(b).not.toHaveProperty('safe');
    expect(rocketHits(rocket(), body(), 0.15, b, 0)).toBe(true);
    // Its own car is safe at the start only.
    expect(rocketHits(rocket({ t: SEEK_TICKS - 5 }), body(), 0.15, NO_BOOST, 1)).toBe(false);
    expect(rocketHits(rocket({ t: SEEK_TICKS - 25 }), body(), 0.15, NO_BOOST, 1)).toBe(true);
  });

  it('is announced to the one it will hit, in words and sound, only while it comes', () => {
    const ID = 'field-6';
    const t = trackById(ID);
    const flying = (sample: number, o: Partial<Rocket> = {}) => {
      const [c, g] = [t.centre[sample]!, t.tangent[sample]!];
      return rocket({ x: c[0], y: c[1], vx: g[0] * SEEK_SPEED, vy: g[1] * SEEK_SPEED, owner: 2, g: t.gateSample.findIndex((k) => k > sample), ...o });
    };
    const race = (me: Partial<CarState>, other: number, r: Rocket) => field(ID, [{ ...at(ID, 220, 0, 0), ...me }, at(ID, other, 0, 0), at(ID, 60, 0, 0)], { rockets: [r] });
    expect(rocketComing(race({}, 400, flying(120)))).toBe(true);
    expect(rocketComing(race({}, 400, flying(60)))).toBe(false);
    expect(rocketComing(race({}, 400, flying(240)))).toBe(false);
    // Somebody else in between takes it; its own does not count; nor one that cannot hit it.
    expect(rocketComing(race({}, 170, flying(120)))).toBe(false);
    expect(rocketComing(race({}, 170, flying(120, { owner: 1 })))).toBe(true);
    expect(rocketComing(race({}, 400, flying(120, { owner: 0 })))).toBe(false);
    expect(rocketComing(race({ boost: boost({ safe: 9 }) }, 400, flying(120)))).toBe(false);
    expect(rocketComing(race({ out: 9 }, 400, flying(120)))).toBe(false);
    const { seeks: _s, ...straight } = flying(120);
    expect(rocketComing(race({}, 400, straight))).toBe(false);
    const [before, after] = [race({}, 400, flying(60)), race({}, 400, flying(120))];
    expect(soundsBetween(before, after).map((s) => s.id)).toContain('warn');
    expect(soundsBetween(after, after).map((s) => s.id)).not.toContain('warn');
  });
});

describe('computer drivers on the newer tracks', () => {
  /** A straight road 2 m wide and 20 m long at y = 0, back along y = 8. */
  let oblong: CompiledTrack;
  beforeEach(() => {
    oblong = compileTrack(layTrack({ id: 'o', width: 2, gates: 8, pace: 1, widths: [[[2, 0], 2]], start: [2, 0], corners: [[24, 0, 2], [24, 8, 2], [0, 8, 2], [0, 0, 2]], pads: [] }));
  });
  const view = (held: 'spring' | 'rocket', o: { others?: { x: number; y: number }[]; oil?: { x: number; y: number }[]; airborne?: boolean } = {}) => ({ held, airborne: false, others: [], oil: [], ...o });
  const car = (x: number, y = 0, h = 0) => body({ x, y, h, vx: 5 });

  it('leap over a puddle or the car in front, where the road goes straight on', () => {
    const leaps = (c: CarBody, o: Parameters<typeof view>[1]) => wantsBoost(c, oblong, view('spring', o));
    expect(leaps(car(6), { oil: [{ x: 7, y: 0 }] })).toBe(true);
    expect(leaps(car(6), { others: [{ x: 7.3, y: 0.2 }] })).toBe(true);
    expect(leaps(car(6), {})).toBe(false);
    // Too far, behind, beside.
    for (const p of [{ x: 7.5, y: 0 }, { x: 5, y: 0 }, { x: 7, y: 0.4 }]) expect(leaps(car(6), { others: [p] }), JSON.stringify(p)).toBe(false);
    expect(leaps(car(6), { oil: [{ x: 7.3, y: 0 }] })).toBe(false);
    // A bend ahead, or its nose towards the edge: it would come down beside the road.
    expect(leaps(car(19), { oil: [{ x: 20, y: 0 }] })).toBe(true);
    expect(leaps(car(20.8), { oil: [{ x: 21.8, y: 0 }] })).toBe(false);
    expect(leaps(car(6, 0, 0.3), { oil: [{ x: 6.95, y: 0.29 }] })).toBe(false);
    expect(leaps(car(6, 0.75), { oil: [{ x: 7, y: 0.75 }] })).toBe(false);
    expect(leaps(car(6), { oil: [{ x: 7, y: 0 }], airborne: true })).toBe(false);
    const gap = { ...oblong, pit: oblong.pit.map((_, i) => i > 60 && i < 70) };
    expect(wantsBoost(car(6), gap, view('spring', { oil: [{ x: 7, y: 0 }] }))).toBe(false);
  });

  it('fire a rocket at whoever is ahead on the next 12 m of road, also round a bend', () => {
    const fires = (c: CarBody, p: { x: number; y: number }) => wantsBoost(c, oblong, view('rocket', { others: [p] }));
    expect(fires(car(6), { x: 10, y: 0.5 })).toBe(true);
    expect(fires(car(6), { x: 17, y: 0 })).toBe(true);
    expect(fires(car(6), { x: 20, y: 0 })).toBe(false);
    expect(fires(car(6), { x: 3, y: 0 })).toBe(false);
    expect(fires(car(6), { x: 10, y: 1.5 })).toBe(false);
    expect(fires(car(20), { x: 24, y: 5 })).toBe(true);
    // On the other side of the track, however near it is as the crow flies.
    expect(fires(car(10), { x: 10, y: 8 })).toBe(false);
    expect(wantsBoost(car(6), oblong, view('rocket'))).toBe(false);
  });
});

describe('slipstream', () => {
  it('is there close behind a quick car that goes the same way', () => {
    const [me, o] = [body({ vx: 5 }), (x: number, y = 0, more: Partial<CarBody> = {}) => body({ x, y, vx: 5, ...more })];
    expect(draftBehind(me, o(1))).toBe(1);
    expect(draftBehind(me, o(DRAFT_REACH / 2))).toBe(1);
    expect(draftBehind(me, o(DRAFT_REACH * 0.75))).toBeCloseTo(0.5, 9);
    for (const c of [o(DRAFT_REACH + 0.1), o(0.2), o(-1), o(1, 0.5), o(1, -0.5), o(1, 0, { vx: 1.9 }), o(1, 0, { vx: -5 })]) expect(draftBehind(me, c)).toBe(0);
    expect(draftBehind(me, o(1, 0.4))).toBe(1);
    expect(draftBehind(body({ vx: 1.9 }), o(1))).toBe(0);
    // In its own frame, whatever the heading.
    expect(draftBehind(body({ h: Math.PI / 2, vy: 5 }), body({ y: 1, vy: 5 }))).toBe(1);
  });

  it('adds to speed and thrust for everybody alike, and depends on the distance only', () => {
    expect(driveMods(NO_BOOST, 1, true)).toEqual({ thrust: DRAFT_THRUST, top: 1 + DRAFT_TOP });
    expect(driveMods(NO_BOOST, 0, true)).toEqual({});
    const ID = 'garden-6';
    const pair = (lap: number) => field(ID, [{ ...at(ID, 60, 0, 5), lap }, { ...at(ID, 72, 0, 5), lap: 3 - lap }]);
    expect(draftsOf(pair(1))[0]).toBeGreaterThan(0.9);
    expect(draftsOf(pair(1))).toEqual(draftsOf(pair(2)));
    expect(draftsOf(pair(1))[1]).toBe(0);
    for (const patch of [{ out: 5 }, { boost: boost({ z: 0.3 }) }]) {
      expect(draftsOf({ ...pair(1), cars: [pair(1).cars[0]!, { ...pair(1).cars[1]!, ...patch }] })[0]).toBe(0);
      expect(draftsOf({ ...pair(1), cars: [{ ...pair(1).cars[0]!, ...patch }, pair(1).cars[1]!] })[0]).toBe(0);
    }
    // Faster only while the driver accelerates.
    const speed = (other: number, throttle: number) => {
      const s = field(ID, [at(ID, 60, 0, 5), at(ID, other, 0, 5)]);
      const c = player(step(s, { ...NO_INPUT, throttle }));
      return Math.hypot(c.vx, c.vy);
    };
    expect(speed(72, 1)).toBeGreaterThan(speed(200, 1) + 0.01);
    expect(speed(72, 0)).toBeCloseTo(speed(200, 0), 9);
  });
});

describe('mistakes of the computer drivers', () => {
  it('come from the seed: as often as said on average, more on easy than on hard, the same whoever leads', () => {
    const share = (difficulty: RaceState['difficulty']) => {
      let n = 0;
      let all = 0;
      const gates = trackById('garden-6').gates.length;
      for (let seed = 0; seed < 60; seed++) for (const i of [1, 2, 3]) for (let lap = 1; lap <= 5; lap++) for (let g = 0; g < gates; g += 2) if ((all += 2 / gates) && slipsUp({ seed, difficulty, track: 'garden-6' }, i, { lap, nextGate: g })) n++;
      return n / all;
    };
    expect(share('easy')).toBeGreaterThan(1.2);
    expect(share('easy')).toBeLessThan(1.6);
    expect(share('medium')).toBeGreaterThan(0.85);
    expect(share('medium')).toBeLessThan(1.15);
    expect(share('hard')).toBeGreaterThan(0.45);
    expect(share('hard')).toBeLessThan(0.75);
    const s = { seed: 7, difficulty: 'easy', track: 'garden-6' } as const;
    for (let g = 0; g < 20; g += 2) expect(slipsUp(s, 1, { lap: 1, nextGate: g })).toBe(slipsUp(s, 1, { lap: 1, nextGate: g + 1 }));
    expect(slipsUp(s, 1, { lap: 0, nextGate: 3 })).toBe(false);
  });
});

describe('saves of version 4', () => {
  it('go on as they were; a rocket that follows the road needs a track that knows it', () => {
    const now = field('field-6', [at('field-6', 60, 0, 3), at('field-6', 90, 0, 3)]);
    const four = { ...JSON.parse(JSON.stringify(now)), v: 4 } as Record<string, unknown>;
    expect(isValidState(four)).toBe(false);
    expect(migrateState(four, 4)).toEqual(JSON.parse(JSON.stringify(now)));
    const mods = { tyres: 'offroad', gearing: 'short', weight: 'light' };
    expect(migrateState({ ...four, mods }, 4)?.mods).toEqual(mods);
    const [x, y] = trackById('field-6').centre[80]!;
    const having = (o: object) => isValidState({ ...now, rockets: [{ ...rocket({ x, y, g: 3 }), ...o }] });
    expect(having({ t: SEEK_TICKS })).toBe(true);
    expect(having({ way: 1 })).toBe(true);
    for (const bad of [{ t: SEEK_TICKS + 1 }, { seeks: false }, { seeks: undefined, t: 200 }, { way: 0 }, { way: 9 }, { seeks: undefined, t: 50, way: 1 }]) expect(having(bad), JSON.stringify(bad)).toBe(false);
    expect(isValidState({ ...now, cars: now.cars.map((c) => ({ ...c, boost: boost({ safe: SAFE_TICKS, turbo: BLAST_TICKS }) })) })).toBe(true);
    expect(isValidState({ ...now, cars: now.cars.map((c) => ({ ...c, boost: boost({ safe: SAFE_TICKS + 1 }) })) })).toBe(false);
    expect(isValidState(newRace({ seed: 1 }))).toBe(true);
  });
});
