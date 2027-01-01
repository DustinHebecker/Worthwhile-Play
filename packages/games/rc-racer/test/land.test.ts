/**
 * The land (R32; owner, 2027-01-01: "Ich möchte, dass die Karten weitläufiger sein, sich natürlicher anfühlen und nur ein Teil der Karte
 * <40% durch die Strecke genutzt wird … vertikal wünsche ich mir mehr Abwechslung, hügel, Schlaglöcher, Unebenheiten, schrägen etc.").
 */
import fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';
import { curvatureAt } from '../src/ai';
import { placeOf } from '../src/gfx/makeshift';
import { EDGE_DROP, rideLand } from '../src/boosters';
import { groundAt, grounded, groundZ, landAt, layRoads, MARGIN, plainGround, press, waterDepth, waves, type LandDef } from '../src/land';
import { DEEP, walledOff, whereIs, wildGround } from '../src/mishap';
import { moverAt, moverOn } from '../src/movers';
import { NO_INPUT } from '../src/physics';
import { COUNTDOWN_TICKS, environmentOf, isValidState, newRace, RACE_TRACK_IDS, startCountdown, step, trackById, type RaceState } from '../src/rules';
import { laid, type Vec2 } from '../src/track';
import { at, started } from './drive';

// Compiles every track there is: seconds here, far more under mutation instrumentation (ADR 0021).
vi.setConfig({ testTimeout: 120_000 });

const flat: LandDef = {};
const me = (r: RaceState) => r.cars[0]!;
/** Places laid out wide, and the two that keep their format (owner: "kannst du 2 passende Karten auswählen bei denen die Begrenzung nicht gilt"). */
const WIDE = ['garden-5', 'field-5', 'tree-house-5'];
const DENSE = ['car-park-5', 'skate-park-5'];

describe('the lie of the land', () => {
  it('rolls in smooth waves that are the same every time', () => {
    for (let i = 0; i < 300; i++) {
      const [x, y] = [i * 0.37 - 20, i * 0.73 - 50];
      expect(Math.abs(waves(x, y, 7))).toBeLessThanOrEqual(1);
      expect(waves(x, y, 7)).toBe(waves(x, y, 7));
      // No jumps, across the borders of its cells either.
      expect(Math.abs(waves(x + 1e-4, y, 7) - waves(x, y, 7))).toBeLessThan(1e-3);
    }
    expect(waves(0.5, 0.5, 1)).not.toBe(waves(0.5, 0.5, 2));
    const all = Array.from({ length: 400 }, (_, i) => waves(i * 0.61, i * 0.27, 3));
    expect(Math.max(...all)).toBeGreaterThan(0.6);
    expect(Math.min(...all)).toBeLessThan(-0.6);
  });

  it('has hills that are highest in the middle and end without an edge, also slanting and flat on top', () => {
    const hill: LandDef = { hills: [{ at: [10, 10], rx: 6, ry: 3, high: 2 }] };
    expect(landAt(hill, 10, 10)).toBe(2);
    expect(landAt(hill, 13, 10)).toBeCloseTo(2 * 0.75 ** 3, 9);
    // Across it is half as wide.
    expect(landAt(hill, 10, 11.5)).toBeCloseTo(2 * 0.75 ** 3, 9);
    for (const [x, y] of [[16, 10], [10, 13], [4, 10], [20, 20]] as const) expect(landAt(hill, x, y)).toBe(0);
    const slant: LandDef = { hills: [{ at: [10, 10], rx: 6, ry: 3, high: 2, along: [0, 5] }] };
    expect(landAt(slant, 10, 13)).toBeCloseTo(landAt(hill, 13, 10), 9);
    const table: LandDef = { hills: [{ at: [10, 10], rx: 6, ry: 6, high: 2, top: 0.5 }] };
    expect(landAt(table, 12.9, 10)).toBe(2);
    expect(landAt(table, 14.5, 10)).toBeCloseTo(2 * 0.75 ** 3, 9);
  });

  it('has dykes, yards and brooks', () => {
    const line: Vec2[] = [[0, 5], [20, 5]];
    expect(landAt({ banks: [{ line, half: 2, high: 1 }] }, 7, 5)).toBe(1);
    expect(landAt({ banks: [{ line, half: 2, high: 1 }] }, 7, 7)).toBe(0);
    // Beyond its end it is as far away as from the end.
    expect(landAt({ banks: [{ line, half: 2, high: 1 }] }, 21, 5)).toBeCloseTo(0.75 ** 3, 9);
    const yard: LandDef = { hills: [{ at: [5, 5], rx: 20, ry: 20, high: 3 }], flats: [{ rect: [4, 4, 6, 6], z: 1, soft: 2 }] };
    for (const [x, y] of [[4, 4], [5, 5.5], [6, 6]] as const) expect(landAt(yard, x, y)).toBeCloseTo(1, 9);
    expect(landAt(yard, 7, 5)).toBeGreaterThan(1);
    expect(landAt(yard, 8, 5)).toBe(landAt({ hills: yard.hills! }, 8, 5));
    const brook: LandDef = { brooks: [{ line, half: 0.5, z: -1, soft: 1.5, water: -0.8 }] };
    expect(landAt(brook, 9, 5.4)).toBeCloseTo(-1, 9);
    expect(landAt(brook, 9, 6)).toBeGreaterThan(-0.95);
    expect(landAt(brook, 9, 7)).toBe(0);
    // It cuts in, it never fills a hollow.
    expect(landAt({ ...brook, hills: [{ at: [9, 5], rx: 9, ry: 9, high: -3 }] }, 9, 5)).toBe(-3);
  });

  it('runs out into a plain around the place', () => {
    const g = plainGround({ hills: [{ at: [0, 10], rx: 30, ry: 30, high: 2 }] }, 20, 20);
    expect(groundZ(g, 0.5, 10)).toBeGreaterThan(1.9);
    expect(groundZ(g, -4, 10)).toBeLessThan(groundZ(g, -1, 10));
    expect(groundZ(g, -MARGIN + 0.3, 10)).toBe(0);
    // Far away it is as at the border: no holes in the data.
    expect(Number.isFinite(groundZ(g, -500, 900))).toBe(true);
  });

  it('is one smooth surface: its slope is what its height does (property)', () => {
    const g = plainGround({ roll: [{ size: 5, high: 0.6, seed: 3 }], hills: [{ at: [8, 8], rx: 6, ry: 5, high: 2 }] }, 16, 16);
    fc.assert(
      fc.property(fc.double({ min: 0.5, max: 15.5, noNaN: true }), fc.double({ min: 0.5, max: 15.5, noNaN: true }), (x, y) => {
        const { z, gx, gy } = groundAt(g, x, y);
        const e = 1e-4;
        expect(Math.abs(gx - (groundZ(g, x + e, y) - groundZ(g, x - e, y)) / (2 * e))).toBeLessThan(2e-3);
        expect(Math.abs(gy - (groundZ(g, x, y + e) - groundZ(g, x, y - e)) / (2 * e))).toBeLessThan(2e-3);
        expect(Math.abs(z - landAt(g.def, x, y))).toBeLessThan(0.03);
      })
    );
  });

  it('takes a road in: level across, with a slope on both sides, and the land as it was further out', () => {
    const line = Array.from({ length: 120 }, (_, i): Vec2 => [4 + i * 0.1, 10]);
    const bed = (height: number, lean = 0, until = 120) => ({ centre: line, tangent: line.map((): Vec2 => [1, 0]), half: line.map(() => 1), height: line.map(() => height), lean: line.map(() => lean), laid: (i: number) => i < until, soft: 2 });
    const g = plainGround(flat, 20, 20);
    layRoads(g, [bed(1)]);
    for (const off of [-0.9, 0, 0.9]) expect(groundZ(g, 10, 10 + off)).toBeCloseTo(1, 2);
    expect(groundZ(g, 10, 12.1)).toBeGreaterThan(0.05);
    expect(groundZ(g, 10, 12.1)).toBeLessThan(0.95);
    expect(groundZ(g, 10, 13.6)).toBe(0);
    // Where it is a bridge the land stays as it is.
    const h = plainGround(flat, 20, 20);
    layRoads(h, [bed(1, 0, 40)]);
    expect(groundZ(h, 6, 10)).toBeCloseTo(1, 2);
    expect(groundZ(h, 12, 10)).toBe(0);
    // Leaning: the left side higher.
    const k = plainGround(flat, 20, 20);
    layRoads(k, [bed(0, 0.2)]);
    expect(groundAt(k, 10, 10).gy).toBeCloseTo(0.2, 2);
  });

  it('has dents and bumps', () => {
    const g = plainGround(flat, 20, 20);
    press(g, [{ x: 10, y: 10, r: 1, high: -0.2 }, { x: 15, y: 10, r: 1, high: 0.2 }]);
    expect(groundZ(g, 10, 10)).toBeCloseTo(-0.2, 1);
    expect(groundZ(g, 15, 10)).toBeCloseTo(0.2, 1);
    expect(groundZ(g, 12.5, 10)).toBe(0);
  });

  it('has water only where it lies low enough, in its own rectangle and along its own brook', () => {
    const g = plainGround({ hills: [{ at: [5, 5], rx: 4, ry: 4, high: -1 }, { at: [15, 5], rx: 4, ry: 4, high: -1 }], waters: [{ rect: [0, 0, 10, 10], z: -0.4 }], brooks: [{ line: [[0, 16], [20, 16]], half: 0.5, z: -0.6, soft: 1, water: -0.5 }] }, 20, 20);
    expect(waterDepth(g, 5, 5)).toBeCloseTo(0.6, 1);
    expect(waterDepth(g, 8.9, 5)).toBe(0);
    expect(waterDepth(g, 15, 5)).toBe(0);
    expect(waterDepth(g, 10, 16)).toBeCloseTo(0.1, 1);
    expect(waterDepth(g, 10, 18)).toBe(0);
  });

  it('carries what stands on it', () => {
    const g = plainGround({ hills: [{ at: [10, 10], rx: 6, ry: 6, high: 2 }] }, 20, 20);
    const [a, b] = grounded(g, [{ x: 10, y: 10 }, { x: 10, y: 10, z: 1 }]);
    expect(a!.z).toBeCloseTo(2, 1);
    expect(b!.z! - a!.z!).toBeCloseTo(1, 9);
    const things = [{ x: 1, y: 1 }];
    expect(grounded(undefined, things)).toBe(things);
  });
});

describe('the places on the land', () => {
  /** Share of the area that is road, with `more` metres on both sides. */
  const used = (id: string, more: number): number => {
    const t = trackById(id);
    const { w, d } = environmentOf(id).area;
    const S = 0.5;
    const [nx, ny] = [Math.ceil(w / S), Math.ceil(d / S)];
    const on = new Uint8Array(nx * ny);
    for (const o of [{ t, a: 0, b: t.centre.length }, ...t.ways.map((q) => ({ t: q.track, a: q.from, b: q.to }))])
      for (let i = o.a; i < o.b; i += 2) {
        const [c, r] = [o.t.centre[i]!, o.t.half[i]! + more];
        for (let y = Math.max(0, Math.ceil((c[1] - r) / S)); y < ny && y * S <= c[1] + r; y++) for (let x = Math.max(0, Math.ceil((c[0] - r) / S)); x < nx && x * S <= c[0] + r; x++) if (Math.hypot(x * S - c[0], y * S - c[1]) <= r) on[y * nx + x] = 1;
      }
    return on.reduce((n, v) => n + v, 0) / on.length;
  };

  it('are wide: the road with a metre on both sides takes less than 40 % of them, and hardly any bend is tight', () => {
    for (const id of WIDE) {
      const t = trackById(id);
      expect(used(id, 1), id).toBeLessThan(0.3);
      expect(t.centre.filter((_, i) => Math.abs(curvatureAt(t, i, 6)) > 0.25).length / t.centre.length, id).toBeLessThan(0.05);
      // And longer than any before.
      expect(t.centre.length, id).toBeGreaterThan(1900);
    }
  });

  it('go up and down all the time, not in storeys', () => {
    for (const id of [...WIDE, ...DENSE]) {
      const t = trackById(id);
      const m = t.centre.length;
      const climb = t.height.reduce((n, z, i) => n + Math.max(0, t.height[(i + 1) % m]! - z), 0);
      expect(climb, id).toBeGreaterThan(5);
      // No long stretch where nothing moves: over any twelve metres the road rises or falls by some centimetres.
      const levels = (i: number) => Array.from({ length: 120 }, (_, k) => t.height[(i + k) % m]!);
      const still = t.height.filter((_, i) => i % 20 === 0 && Math.max(...levels(i)) - Math.min(...levels(i)) < 0.04).length / (m / 20);
      expect(still, id).toBeLessThan(0.09);
      // Many different heights, not three.
      expect(new Set(t.height.map((z) => Math.round(z * 10))).size, id).toBeGreaterThan(14);
    }
  });

  it('have a road that lies on the ground, except where it is a bridge', () => {
    for (const id of [...WIDE, ...DENSE]) {
      const t = trackById(id);
      for (const o of [t, ...t.ways.map((w) => w.track)])
        o.centre.forEach((c, i) => {
          if (laid(o, i)) expect(o.height[i]!).toBeCloseTo(groundZ(t.ground!, c[0], c[1]), 5);
        });
      expect(t.centre.filter((_, i) => !laid(t, i)).length, id).toBeGreaterThan(30);
    }
  });

  it('have no barrier that is not there to see', () => {
    for (const id of WIDE) {
      const t = trackById(id);
      const make = environmentOf(id).makeshift!;
      const check = (o: typeof t, from: number, to: number, own: Pick<typeof make, 'decks' | 'border'>) => {
        const m = o.centre.length;
        const shown = (own.decks ?? []).filter((d) => d.rail !== undefined || d.rope !== undefined).map((d) => [placeOf(o, d.from), placeOf(o, d.to)] as const);
        for (let i = from; i < to; i++) {
          if (own.border!.length || shown.some(([a, b]) => (i >= a - 4 && i <= b + 4) || (b < a && (i >= a - 4 || i <= b + 4)))) continue;
          expect([o.openLeft[i % m]! || o.cutLeft[i % m]!, o.openRight[i % m]! || o.cutRight[i % m]!], `${o.id} ${i}`).toEqual([true, true]);
        }
      };
      check(t, 0, t.centre.length, make);
      t.ways.forEach((w, k) => check(w.track, w.from, w.to, { border: make.ways![k]!.border ?? [], decks: make.ways![k]!.decks ?? [] }));
    }
  });

  it('have other ways that leave and meet the road at its own height', () => {
    for (const id of [...WIDE, ...DENSE]) {
      const t = trackById(id);
      for (const w of t.ways) {
        // Wherever the two run side by side: a car goes over from one to the other there.
        for (let i = w.from; i <= w.to; i += 2) {
          const [c, mid] = [w.track.centre[i]!, i < (w.from + w.to) / 2 ? w.from : w.joins];
          const near = Array.from({ length: 300 }, (_, k) => (mid - 150 + k + t.centre.length) % t.centre.length).reduce((a, b) => (Math.hypot(t.centre[a]![0] - c[0], t.centre[a]![1] - c[1]) <= Math.hypot(t.centre[b]![0] - c[0], t.centre[b]![1] - c[1]) ? a : b));
          if (Math.hypot(t.centre[near]![0] - c[0], t.centre[near]![1] - c[1]) < 0.5) expect(Math.abs(w.track.height[i]! - t.height[near]!), `${w.track.id} ${i}`).toBeLessThan(0.14);
        }
      }
    }
  });
});

describe('driving on the land', () => {
  const garden = trackById('garden-5');
  const field = trackById('field-5');
  /** A sample and how far off it, on dry land beside the road of the garden. */
  const beside = (i: number, off: number): Vec2 => [garden.centre[i]![0] - garden.tangent[i]![1] * off, garden.centre[i]![1] + garden.tangent[i]![0] * off];

  it('goes on beside the road, slower, up to the verge; then one is lost', () => {
    const half = garden.half[100]!;
    expect(whereIs(garden, ...beside(100, 0)).place).toBe('road');
    expect(whereIs(garden, ...beside(100, half + 0.4))).toMatchObject({ place: 'beside' });
    expect(whereIs(garden, ...beside(100, half + garden.verge - 0.1)).place).toBe('beside');
    expect(whereIs(garden, ...beside(100, half + garden.verge + 0.1)).place).toBe('lost');
    expect(whereIs(garden, ...beside(100, half + 1)).level).toBeCloseTo(groundZ(garden.ground!, ...beside(100, half + 1)), 9);
    const wild = wildGround(garden, ...beside(100, half + 1));
    expect(wild.speed).toBeLessThan(0.8);
    // No barrier keeps a car on the path, and nothing happens to it out there.
    let r = started('garden-5', { ...at('garden-5', 100, 0, 4, 0.6) });
    for (let i = 0; i < 60; i++) r = step(r, { ...NO_INPUT, throttle: 1 });
    expect(whereIs(garden, me(r).x, me(r).y).place).toBe('beside');
    expect(me(r).out ?? 0).toBe(0);
    expect(isValidState(r)).toBe(true);
  });

  it('ends in deep water, not in a ford', () => {
    const pond: Vec2 = [47, 23];
    expect(waterDepth(garden.ground!, ...pond)).toBeGreaterThan(DEEP);
    expect(whereIs({ ...garden, verge: 99 }, ...pond).place).toBe('lost');
    // The bed of the brook in the field is another way: shallow all along.
    const bed = field.ways[0]!;
    const wet = bed.track.centre.slice(bed.from, bed.to).filter((c) => waterDepth(field.ground!, c[0], c[1]) > 0.01);
    expect(wet.length).toBeGreaterThan(50);
    for (const c of wet) expect(waterDepth(field.ground!, c[0], c[1])).toBeLessThan(DEEP);
    expect(wildGround(field, ...wet[30]!).grip).toBeLessThan(wildGround(garden, ...beside(100, 3)).grip + 1);
  });

  it('pulls a car down a slope and holds it back on the way up', () => {
    // The side of the hill in the field, both ways, from standing.
    const slope = field.height.reduce((best, z, i) => (i > 850 && i < 950 && field.height[i + 20]! - z > field.height[best + 20]! - field.height[best]! ? i : best), 860);
    const roll = (turn: number) => {
      let r = started('field-5', at('field-5', slope + 10, 0, 3, turn));
      for (let i = 0; i < 25; i++) r = step(r, NO_INPUT);
      return Math.hypot(me(r).vx, me(r).vy);
    };
    expect(roll(Math.PI)).toBeGreaterThan(roll(0) + 0.3);
  });

  it('takes off where the ground falls away under it, and only there', () => {
    const ride = (drop: number, climb: number) => rideLand({ held: null, turbo: 0, slick: 0, spin: 0, z: 0, vz: 0 }, 1 / 60, drop, climb);
    // Down an even slope it stays on the ground; over a lip it flies.
    expect(ride(0.01, -0.6).z).toBe(0);
    expect(ride(0.02, 1).z).toBeGreaterThan(0.02);
    expect(ride(EDGE_DROP * 4, 0).z).toBeGreaterThan(0.1);
    // Up against rising ground nothing happens.
    expect(ride(-0.02, 1)).toMatchObject({ z: 0, vz: 0 });
  });

  it('flies over the edge of a bridge as it came, instead of being pulled down by it', () => {
    // The gap between the two halves of the deck in the skate park: also a careful driver clears it.
    const park = trackById('skate-park-5');
    const gap = park.pit.indexOf(true);
    for (const v of [4, 5, 6]) {
      let r = started('skate-park-5', at('skate-park-5', gap - 20, 0, v));
      for (let i = 0; i < 90; i++) {
        r = step(r, { ...NO_INPUT, throttle: 1 });
        expect(me(r).out ?? 0, `${v}`).toBeLessThanOrEqual(0);
      }
    }
  });

  it('stops at trees and stones, also away from the road', () => {
    const t = trackById('tree-house-5');
    const trees = environmentOf('tree-house-5').tracks[0]!.solids!;
    expect(trees.length).toBeGreaterThan(60);
    // The nearest tree to the road, run into from the road's side.
    let [best, tree, sample] = [99, trees[0]!, 0];
    for (const o of trees) t.centre.forEach((c, i) => {
      const e = Math.hypot(c[0] - o[0], c[1] - o[1]) - t.half[i]!;
      if (e < best && laid(t, i)) [best, tree, sample] = [e, o, i];
    });
    const [c, far] = [t.centre[sample]!, Math.hypot(tree[0] - t.centre[sample]![0], tree[1] - t.centre[sample]![1])];
    const dir = [(tree[0] - c[0]) / far, (tree[1] - c[1]) / far] as const;
    let r = started('tree-house-5', { ...at('tree-house-5', sample, 0, 0), h: Math.atan2(dir[1], dir[0]), vx: dir[0] * 5, vy: dir[1] * 5 });
    for (let i = 0; i < 60; i++) {
      r = step(r, { ...NO_INPUT, throttle: 1 });
      expect(Math.hypot(me(r).x - tree[0], me(r).y - tree[1])).toBeGreaterThan(tree[2] * 0.9);
    }
  });

  it('things that move follow the ground', () => {
    const def = field.movers[0]!;
    for (const tick of [0, 200, 400]) {
      const [flatly, really] = [moverAt(def, tick), moverOn(field, def, tick)];
      really.forEach((p, i) => expect(p.z - flatly[i]!.z).toBeCloseTo(groundZ(field.ground!, p.x, p.y), 9));
    }
    const kitchen = trackById('kitchen-4');
    expect(moverOn(kitchen, kitchen.movers[0]!, 30)).toEqual(moverAt(kitchen.movers[0]!, 30));
  });

  it('every new race offers a place on the land or an earlier one, never both of a kind', () => {
    for (const id of [...WIDE, ...DENSE]) expect(RACE_TRACK_IDS).toContain(id);
    expect(RACE_TRACK_IDS).toHaveLength(12);
  });
});

describe('nobody is caught out on the land', () => {
  const ID = 'tree-house-5';
  const t = trackById(ID);
  const trees = environmentOf(ID).tracks[0]!.solids!;
  const gas = (r: RaceState, n: number, more = {}) => {
    for (let i = 0; i < n; i++) r = step(r, { ...NO_INPUT, throttle: 1, ...more });
    return r;
  };

  it('a car that meets a tree head-on slips past it with its foot down, and stands still without', () => {
    // A tree with nothing else around it, near the road.
    const alone = trees.filter((o) => trees.every((p) => p === o || Math.hypot(p[0] - o[0], p[1] - o[1]) > 1.6));
    const near = (o: readonly [number, number, number]) => t.centre.reduce((best, c, i, all) => (Math.hypot(c[0] - o[0], c[1] - o[1]) < Math.hypot(all[best]![0] - o[0], all[best]![1] - o[1]) ? i : best), 0);
    const tree = alone.find((o) => {
      const i = near(o);
      const gap = Math.hypot(t.centre[i]![0] - o[0], t.centre[i]![1] - o[1]) - t.half[i]!;
      return laid(t, i) && i > 2550 && i < 3350 && gap > 1.2 && gap < 3.5;
    })!;
    const i = near(tree);
    const h = Math.atan2(t.tangent[i]![1], t.tangent[i]![0]);
    const from = tree[2] + 0.16 + 0.01;
    const stand = started(ID, { x: tree[0] - Math.cos(h) * from, y: tree[1] - Math.sin(h) * from, h, vx: 0, vy: 0, lap: 1, nextGate: t.gateSample.findIndex((s) => s > i) });
    const past = (r: RaceState) => (me(r).x - tree[0]) * Math.cos(h) + (me(r).y - tree[1]) * Math.sin(h);
    expect(past(gas(stand, 240))).toBeGreaterThan(0.3);
    let still = stand;
    for (let k = 0; k < 60; k++) still = step(still, NO_INPUT);
    expect(Math.abs(past(still) - past(stand))).toBeLessThan(0.6);
  });

  it('a car that stands in a hollow with loose ground gets out of it, forwards and in reverse', () => {
    // The steepest place beside the road of the whole wood.
    let [best, at0, sample] = [0, [0, 0] as Vec2, 0];
    for (let i = 1850; i < 3380; i += 10)
      for (const off of [3, 4, 5, -3, -4, -5]) {
        const p: Vec2 = [t.centre[i]![0] - t.tangent[i]![1] * off, t.centre[i]![1] + t.tangent[i]![0] * off];
        const { gx, gy } = groundAt(t.ground!, ...p);
        if (Math.hypot(gx, gy) > best && whereIs(t, ...p, [i - 100, 200]).place === 'beside' && waterDepth(t.ground!, p[0] - gx * 5, p[1] - gy * 5) === 0 && trees.every((o) => Math.hypot(o[0] - p[0], o[1] - p[1]) > 1.6)) [best, at0, sample] = [Math.hypot(gx, gy), p, i];
      }
    expect(best).toBeGreaterThan(0.24);
    const { gx, gy } = groundAt(t.ground!, ...at0);
    const up = Math.atan2(gy, gx);
    const climbed = (turn: number, input: Partial<typeof NO_INPUT>) => {
      let r = started(ID, { x: at0[0], y: at0[1], h: up + turn, vx: 0, vy: 0, lap: 1, nextGate: t.gateSample.findIndex((s) => s > sample) });
      for (let k = 0; k < 45; k++) r = step(r, { ...NO_INPUT, ...input });
      return (me(r).x - at0[0]) * Math.cos(up) + (me(r).y - at0[1]) * Math.sin(up);
    };
    expect(climbed(0, { throttle: 1 })).toBeGreaterThan(0.25);
    expect(climbed(Math.PI, { brake: 1 })).toBeGreaterThan(0.1);
    // Left alone it rolls down.
    expect(climbed(0, {})).toBeLessThan(0);
  });

  it('a railing keeps a car on a bridge, and past it there is land or a ford', () => {
    const g = trackById('garden-5');
    const mid = (g.raised!.indexOf(true) + g.raised!.lastIndexOf(true)) >> 1;
    let r = started('garden-5', at('garden-5', mid - 8, 0, 3, 0.9));
    for (let i = 0; i < 40; i++) {
      r = step(r, { ...NO_INPUT, throttle: 1 });
      expect(me(r).out ?? 0).toBe(0);
    }
    // At the foot of a bridge a car beside it is on the land.
    const foot = g.raised!.indexOf(true) + 2;
    const p: Vec2 = [g.centre[foot]![0] - g.tangent[foot]![1] * (g.half[foot]! + 0.5), g.centre[foot]![1] + g.tangent[foot]![0] * (g.half[foot]! + 0.5)];
    expect(whereIs(g, ...p)).toMatchObject({ place: 'beside' });
    // Under the rope bridge nobody drives on.
    const high = t.sways[0]!.from + 60;
    expect(whereIs(t, t.centre[high]![0], t.centre[high]![1] + 2.5, [high - 50, 100]).place).toBe('lost');
  });

  it('counts a gate also for who passes it out on the grass', () => {
    const g = trackById('garden-5');
    const k = 5;
    const s = g.gateSample[k]! - 10;
    const off = g.half[s]! + g.verge - 0.6;
    let r = started('garden-5', { ...at('garden-5', s, off, 4), nextGate: k });
    for (let i = 0; i < 60; i++) r = step(r, { ...NO_INPUT, throttle: 1 });
    expect(me(r).nextGate).toBeGreaterThan(k);
  });

  it('lets a computer driver find back from anywhere beside the road: it turns round, and from behind a house it is taken back', () => {
    const put = (id: string, x: number, y: number, h: number, nextGate: number): RaceState => {
      let r = startCountdown(newRace({ seed: 3, track: id, laps: 3, difficulty: 'medium', opponents: 1, pickups: 'off' }));
      for (let i = 0; i < COUNTDOWN_TICKS; i++) r = step(r, NO_INPUT);
      return { ...r, cars: r.cars.map((c, i) => (i ? { ...c, x, y, h, vx: 0, vy: 0, lap: 1, nextGate } : c)) };
    };
    // Between the slide and the bridge, where the next bit of road has an edge now on, now off: it stood there for good.
    let r = put('tree-house-5', 58.37, 54.75, 3.65, 44);
    for (let i = 0; i < 600 && r.cars[1]!.nextGate === 44; i++) r = step(r, NO_INPUT);
    expect(r.cars[1]!.nextGate).not.toBe(44);
    // On the grass beside the way up to the village, where the slope of the road is not under the car.
    r = put('tree-house-5', 58.6, 2.3, 4, 7);
    for (let i = 0; i < 600 && r.cars[1]!.nextGate === 7; i++) r = step(r, NO_INPUT);
    expect(r.cars[1]!.nextGate).not.toBe(7);
    // Behind the tool shed.
    const shed = put('garden-5', 39, 4.2, 0, 5);
    expect(walledOff(trackById('garden-5'), shed.cars[1]!)).toBe(true);
    expect(step(shed, NO_INPUT).cars[1]!.out).toBeGreaterThan(0);
    // The player finds the way round and is left alone.
    const mine = started('garden-5', { x: 39, y: 4.2, h: 0, lap: 1, nextGate: 5 });
    expect(me(step(mine, NO_INPUT)).out ?? 0).toBe(0);
    // In front of it nobody is taken back.
    expect(walledOff(trackById('garden-5'), me(started('garden-5', at('garden-5', 190, 0, 0))))).toBe(false);
    expect(walledOff(trackById('tree-house-5'), r.cars[1]!)).toBe(false);
  });
});
