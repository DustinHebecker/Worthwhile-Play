import fc from 'fast-check';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EDGE_DROP, NO_BOOST, tickBoost } from '../src/boosters';
import { CARS } from '../src/cars';
import { ENVIRONMENTS } from '../src/environments';
import { borderOf, pick, placeOf } from '../src/gfx/makeshift';
import { DT, NO_INPUT } from '../src/physics';
import { COUNTDOWN_TICKS, isValidState, MAX_LANE, newRace, RACE_TRACK_IDS, startCountdown, step, trackById, TRACKS, type CarState, type RaceState } from '../src/rules';
import { compileTrack, heightAt, levelAt, slopeAt, type CompiledTrack, type TrackDef } from '../src/track';

// Compiles every track there is: seconds here, far more under mutation instrumentation (ADR 0021).
vi.setConfig({ testTimeout: 120_000 });

const KIDS = 'kids-room-2';
// Tracks are made inside the tests, never while the file loads: else mutation testing runs every test for every change in track.ts.
let kids: CompiledTrack;
beforeEach(() => {
  kids = trackById(KIDS);
});
const made = TRACKS.filter((t) => t.pace !== undefined).map((t) => t.id);
const widest = Math.max(...CARS.map((c) => c.radius));

const started = (track = KIDS): RaceState => {
  // The second layouts are no longer offered: put the car there by hand.
  let r = startCountdown({ ...newRace({ seed: 1, track, mode: 'time', laps: 3 }), track });
  for (let i = 0; i < COUNTDOWN_TICKS; i++) r = step(r, NO_INPUT);
  return r;
};
/** The player's car on a sample's cross-section, `off` metres to the left, moving at `v` along the track (negative: backwards). */
const at = (sample: number, v = 0, off = 0, patch: Partial<CarState> = {}): RaceState => {
  const s = started();
  const [c, t] = [kids.centre[sample]!, kids.tangent[sample]!];
  return { ...s, cars: [{ ...s.cars[0]!, x: c[0] - t[1] * off, y: c[1] + t[0] * off, h: Math.atan2(t[1], t[0]), vx: t[0] * v, vy: t[1] * v, ...patch }] };
};
/** Speed along the track. */
const speed = (r: RaceState, sample: number) => r.cars[0]!.vx * kids.tangent[sample]![0] + r.cars[0]!.vy * kids.tangent[sample]![1];

/** An oblong with 10 samples per metre along its straights: (2, 0) → (10, 0) is samples 20 … 100. */
const oblong: TrackDef = { id: 'o', width: 1.8, gates: 4, samplesPerSpan: 10, points: [...Array.from({ length: 12 }, (_, i) => [i, 0] as const), [13, 2], [11, 4], ...Array.from({ length: 11 }, (_, i) => [10 - i, 4] as const), [-2, 2]] };

describe('height of the road', () => {
  it('is 0 without a profile, else straight between its corner points, the same across the whole road', () => {
    const flat = compileTrack(oblong);
    expect(flat.hilly).toBe(false);
    expect(new Set(flat.height)).toEqual(new Set([0]));
    expect(heightAt(flat, 5, 0)).toBe(0);
    expect(slopeAt(flat, 5, 0)).toEqual({ rise: 0, dir: [0, 0], tilt: 0 });
    const t = compileTrack({ ...oblong, profile: [[20, 0], [40, 0.5], [60, 0.5], [80, 0]] });
    for (const off of [-0.8, 0, 0.8]) {
      expect(heightAt(t, 1, off)).toBe(0);
      expect(heightAt(t, 3, off)).toBeCloseTo(0.25, 9);
      expect(heightAt(t, 3.05, off)).toBeCloseTo(0.2625, 9);
      expect(heightAt(t, 5.02, off)).toBeCloseTo(0.5, 9);
      expect(heightAt(t, 7.5, off)).toBeCloseTo(0.125, 9);
      expect(heightAt(t, 9, off)).toBe(0);
    }
    expect(slopeAt(t, 3.02, 0.3).rise).toBeCloseTo(0.25, 9);
    expect(slopeAt(t, 7.02, 0.3).rise).toBeCloseTo(-0.25, 9);
    expect(slopeAt(t, 5, 0)).toEqual({ rise: 0, dir: [1, 0], tilt: 0 });
  });

  it('closes over the start line: the last corner point leads on to the first', () => {
    const m = compileTrack(oblong).centre.length;
    const t = compileTrack({ ...oblong, profile: [[10, 0.2], [m - 10, 0.4]] });
    expect(t.height[10]).toBeCloseTo(0.2, 9);
    expect(t.height[m - 10]).toBeCloseTo(0.4, 9);
    expect(t.height[0]).toBeCloseTo(0.3, 9);
  });

  it('changes smoothly wherever a car can be on the slopes, bends included (property)', () => {
    fc.assert(
      fc.property(fc.double({ min: 0, max: kids.centre.length - 1, noNaN: true }), fc.double({ min: -0.75, max: 0.75, noNaN: true }), fc.double({ min: 0, max: 6.28, noNaN: true }), (s, off, a) => {
        const [c, t] = [kids.centre[Math.floor(s)]!, kids.tangent[Math.floor(s)]!];
        const [x, y] = [c[0] - t[1] * off, c[1] + t[0] * off];
        // 1 cm in any direction; the inside of a bend is up to a few times as steep as its middle.
        expect(Math.abs(heightAt(kids, x + 0.01 * Math.cos(a), y + 0.01 * Math.sin(a)) - heightAt(kids, x, y))).toBeLessThan(0.01);
      })
    );
  });
});

describe('driving up and down', () => {
  it('gravity pulls along the slope: a standing car rolls back down, a coasting one gains speed downhill', () => {
    const up = 356;
    const down = 440;
    let r = at(up);
    for (let i = 0; i < 30; i++) r = step(r, NO_INPUT);
    expect(speed(r, up)).toBeLessThan(-0.4);
    let d = at(down, 1);
    for (let i = 0; i < 30; i++) d = step(d, NO_INPUT);
    expect(speed(d, down)).toBeGreaterThan(1.2);
    // On the level desk nothing pulls.
    let l = at(400);
    for (let i = 0; i < 30; i++) l = step(l, NO_INPUT);
    expect(speed(l, 400)).toBe(0);
  });

  it('every car gets up the ramp from a standstill', () => {
    for (const car of CARS) {
      let r = at(340, 0, 0, { car: car.id });
      for (let i = 0; i < 240 && heightAt(kids, r.cars[0]!.x, r.cars[0]!.y) < 0.85; i++) r = step(r, { ...NO_INPUT, throttle: 1 });
      expect(heightAt(kids, r.cars[0]!.x, r.cars[0]!.y), car.id).toBeGreaterThanOrEqual(0.85);
    }
  });

  it('a spring jump works on the way up too, and lasts longer on the way down', () => {
    const ticks = (sample: number) => {
      let r = step(at(sample, 3, 0, { boost: { ...NO_BOOST, held: 'spring' } }), { ...NO_INPUT, boost: true });
      let n = 0;
      while (r.cars[0]!.boost.z > 0 && n < 100) {
        r = step(r, NO_INPUT);
        n++;
      }
      return n;
    };
    expect(ticks(345)).toBeGreaterThan(12);
    expect(ticks(440)).toBeGreaterThan(ticks(345) + 5);
  });

  it('a car stays on slopes but leaves an edge: it falls from the height it had', () => {
    expect(tickBoost(NO_BOOST, DT, EDGE_DROP)).toEqual(NO_BOOST);
    expect(tickBoost(NO_BOOST, DT, -1)).toEqual(NO_BOOST);
    const off = tickBoost(NO_BOOST, DT, 0.4);
    expect(off.vz).toBeCloseTo(-9.81 * DT, 12);
    expect(off.z).toBeCloseTo(0.4 - 9.81 * DT * DT, 12);
    // In the air, ground that rises comes closer.
    expect(tickBoost({ ...NO_BOOST, z: 0.3, vz: 0 }, DT, -0.1).z).toBeCloseTo(0.2 - 9.81 * DT * DT, 12);
    expect(tickBoost({ ...NO_BOOST, z: 0.05, vz: 0 }, DT, -0.1)).toEqual(NO_BOOST);
  });
});

describe('things to drive around', () => {
  let plush: CompiledTrack['obstacles'][number];
  beforeEach(() => {
    plush = kids.obstacles[0]!;
  });

  it('are solid from every side, at any speed (property)', () => {
    fc.assert(
      fc.property(fc.double({ min: -3.1, max: 3.1, noNaN: true }), fc.double({ min: -3.1, max: 3.1, noNaN: true }), fc.double({ min: 0, max: 12, noNaN: true }), (from, h, v) => {
        const s = started();
        const reach = plush.radius + widest + 0.02;
        let r: RaceState = { ...s, cars: [{ ...s.cars[0]!, x: plush.x + Math.cos(from) * reach, y: plush.y + Math.sin(from) * reach, h, vx: Math.cos(h) * v, vy: Math.sin(h) * v }] };
        for (let i = 0; i < 40; i++) {
          r = step(r, { ...NO_INPUT, throttle: 1 });
          // The octagon's flat sides lie cos 22.5° from its centre.
          expect(Math.hypot(r.cars[0]!.x - plush.x, r.cars[0]!.y - plush.y)).toBeGreaterThan(plush.radius * 0.923 + 0.14);
        }
        expect(isValidState(r)).toBe(true);
      }),
      { numRuns: 60 }
    );
  });

  it('do not hold a car that runs straight into them: it glances off and gets past within three seconds', () => {
    for (const off of [-0.02, -0.12, -0.2]) {
      let r = at(250, 3, off);
      for (let i = 0; i < 60 * 3.4; i++) r = step(r, { ...NO_INPUT, throttle: 1 });
      const passed = (r.cars[0]!.x - plush.x) * kids.tangent[270]![0] + (r.cars[0]!.y - plush.y) * kids.tangent[270]![1];
      expect(passed, String(off)).toBeGreaterThan(0.3);
    }
  });
});

describe('the line of the computer drivers', () => {
  it('is the centreline on the older tracks, so races saved there go on as before', () => {
    for (const def of TRACKS.filter((t) => t.pace === undefined)) expect(trackById(def.id).path).toBe(trackById(def.id).centre);
  });

  it('keeps clear of barriers and obstacles for every car on every lane, and cuts the corners', () => {
    for (const id of made) {
      const t = trackById(id);
      t.path.forEach((p, i) => {
        const c = t.centre[i]!;
        expect(Math.hypot(p[0] - c[0], p[1] - c[1]), `${id} ${i}`).toBeLessThanOrEqual(t.half[i]! - widest - MAX_LANE);
        for (const o of t.obstacles) expect(Math.hypot(p[0] - o.x, p[1] - o.y), `${id} ${i}`).toBeGreaterThan(o.radius + 0.25);
      });
      const long = (line: typeof t.path) => line.reduce((sum, p, i) => sum + Math.hypot(line[(i + 1) % line.length]![0] - p[0], line[(i + 1) % line.length]![1] - p[1]), 0);
      // In wide bends on the land there is less to cut.
      expect(long(t.path), id).toBeLessThan(long(t.centre) * (t.ground && t.centre.length > 2000 ? 0.999 : 0.97));
    }
  });
});

describe('makeshift tracks', () => {
  const laid = () => ENVIRONMENTS.flatMap((env) => (env.makeshift ? env.tracks.map((def) => ({ env, make: env.makeshift!, def, t: trackById(def.id) })) : []));

  it('are wider and longer than the first tracks', () => {
    expect(new Set(laid().map((p) => p.def.id))).toEqual(new Set(made));
    for (const id of RACE_TRACK_IDS) expect(made).toContain(id);
    for (const { def, t } of laid()) {
      expect(def.width, def.id).toBeGreaterThanOrEqual(1.7);
      if (def.legacy && !def.widths) expect(def.pace, def.id).toBeLessThan(0.9);
      const long = t.centre.reduce((sum, c, i) => sum + Math.hypot(t.centre[(i + 1) % t.centre.length]![0] - c[0], t.centre[(i + 1) % t.centre.length]![1] - c[1]), 0);
      expect(long, def.id).toBeGreaterThan(50);
    }
  });

  // Owner, 2026-12-28: "Die Rutsche beim Baumhaus sollte einen Rand haben."
  it('show an edge along the slide of the tree house, on a road closed at both sides', () => {
    const { make, t } = laid().find((p) => p.def.id === 'tree-house-6')!;
    const slide = make.decks!.find((d) => d.look === 'gloss')!;
    expect(slide.rail).toBeDefined();
    expect(slide.bare).toBeFalsy();
    expect(slide.railHeight).toBeGreaterThan(0.2);
    const on = t.bowl.map((v, i) => (v ? i : -1)).filter((i) => i >= 0);
    expect(on.length).toBeGreaterThan(80);
    for (const i of on) expect([t.openLeft[i], t.openRight[i]], String(i)).toEqual([false, false]);
  });

  it('of the earlier layouts each offer something to jump off or climb and to drive around', () => {
    for (const { def, make, t } of laid().filter((p) => p.def.legacy && !p.def.widths)) {
      expect(t.ramps.length + (t.hilly ? 1 : 0), def.id).toBeGreaterThan(0);
      expect(t.obstacles.length, def.id).toBeGreaterThan(0);
      // Every obstacle shows something, and nothing sticks out far beyond what a car touches.
      expect(make.obstacles?.length, def.id).toBe(t.obstacles.length);
      make.obstacles!.forEach((things, k) => {
        expect(things.length).toBeGreaterThan(0);
        for (const p of things.filter((o) => (o.z ?? 0) < 0.3)) expect(Math.hypot(p.x, p.y) + Math.max(p.w, p.d) / 2, `${def.id} ${p.shape}`).toBeLessThanOrEqual(t.obstacles[k]!.radius + 0.08);
      });
      // On both sides room for a car, on the wider one for any computer driver.
      def.obstacles!.forEach((o) => {
        const room = [def.width / 2 - o.offset - o.radius, def.width / 2 + o.offset - o.radius];
        expect(Math.min(...room), def.id).toBeGreaterThan(2 * widest + 0.04);
      });
    }
  });

  it('have slopes a car can climb and headroom under everything', () => {
    for (const { def, make, t } of laid()) {
      t.height.forEach((h, i) => {
        const [c, d] = [t.centre[i]!, t.centre[(i + 1) % t.centre.length]!];
        // Only the far end of a gap may rise like a wall; on the land a short steep rise before a lip is fine, too.
        if (t.pit[i]) return;
        expect(t.height[(i + 1) % t.height.length]! - h, `${def.id} ${i}`).toBeLessThan((t.ground ? 0.65 : 0.33) * Math.hypot(d[0] - c[0], d[1] - c[1]) + 1e-9);
      });
      for (const c of make.covers ?? []) {
        // Under a lorry there is room for a toy car, everywhere else for a jump as well.
        expect(c.clearance).toBeGreaterThanOrEqual(def.id.startsWith('car-park') ? 0.5 : 0.85);
        // A pipe and a mound of earth stand on the ground: the way leads through them.
        for (const p of c.props) if (p.shape !== 'pipe' && p.shape !== 'burrow') expect(p.z ?? 0, `${def.id} ${p.shape}`).toBeGreaterThanOrEqual(c.clearance);
        // The road does run under it, on the ground.
        const inside = (q: readonly [number, number]) => q[0] > c.rect[0] && q[0] < c.rect[2] && q[1] > c.rect[1] && q[1] < c.rect[3];
        const under = [t, ...t.ways.map((w) => w.track)].flatMap((o) => o.centre.filter(inside));
        expect(under.length, def.id).toBeGreaterThan(5);
        // Or on a level of its own, well below, or on top of it.
        t.centre.forEach((q, i) => {
          if (inside(q) && t.height[i]! < c.clearance - 0.2) expect(c.clearance - t.height[i]!, def.id).toBeGreaterThan(0.85);
        });
      }
    }
  });

  it('of the earlier layouts are lined with things on both sides: none on the road, no gap a car could aim for, a good mixture', () => {
    for (const { def, make, t } of laid().filter((p) => p.def.legacy && !p.def.widths)) {
      const m = t.centre.length;
      const sides = [1, -1] as const;
      for (const side of sides) {
        const row = borderOf(t, make, side);
        expect(row.length, def.id).toBeGreaterThan(40);
        expect(new Set(row.map((o) => o.item)).size, def.id).toBeGreaterThanOrEqual(Math.min(5, make.border.length));
        row.forEach((o, i) => {
          // On its own part of the road: nothing reaches in from the side.
          const off = Math.min(...t.centre.map((c, k) => (Math.abs(levelAt(t, k, (side * t.width) / 2) - o.z) < 0.4 ? Math.hypot(c[0] - o.x, c[1] - o.y) : Infinity)));
          expect(off - (o.item.d * o.scale) / 2, `${def.id} ${i}`).toBeGreaterThan(def.width / 2 - 0.035);
        });
        // Beside every bit of road stands a thing, unless it is open on purpose or has a rail or a wall of its own.
        const bare = new Set<number>();
        for (const d of [...(make.decks ?? []).filter((o) => o.rail !== undefined || o.bare), ...(make.bare ?? [])]) for (let i = placeOf(t, d.from) - 7; i % m !== (placeOf(t, d.to) + 7) % m; i++) bare.add((i + m) % m);
        const free = (i: number) => (side > 0 ? t.openLeft : t.openRight)[(i + m) % m] || t.pit[(i + m) % m];
        const wall = side > 0 ? t.left : t.right;
        wall.forEach((p, i) => {
          if (bare.has(i) || Array.from({ length: 15 }, (_, k) => free(i + k - 7)).some(Boolean)) return;
          expect(Math.min(...row.map((o) => Math.hypot(o.x - p[0], o.y - p[1]))), `${def.id} ${side} ${i}`).toBeLessThan(0.65);
        });
        // The same things in the same places every time.
        expect(borderOf(t, make, side)).toEqual(row);
      }
    }
  });

  it('take each kind of thing as often as its share says', () => {
    const items = [{ often: 1 }, { often: 3 }] as never;
    expect([0, 0.2, 0.26, 0.9, 1].map((x) => (pick(items, x) as { often: number }).often)).toEqual([1, 1, 3, 3, 3]);
  });
});
