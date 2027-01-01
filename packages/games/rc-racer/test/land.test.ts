/**
 * The land (R32; owner, 2027-01-01: "Ich möchte, dass die Karten weitläufiger sein, sich natürlicher anfühlen und nur ein Teil der Karte
 * <40% durch die Strecke genutzt wird … vertikal wünsche ich mir mehr Abwechslung, hügel, Schlaglöcher, Unebenheiten, schrägen etc.").
 */
import { describe, expect, it, vi } from 'vitest';
import { curvatureAt } from '../src/ai';
import { placeOf } from '../src/gfx/makeshift';
import { EDGE_DROP, rideLand } from '../src/boosters';
import { groundAt, groundZ, waterDepth } from '../src/land';
import { DEEP, walledOff, whereIs, wildGround } from '../src/mishap';
import { moverAt, moverOn } from '../src/movers';
import { NO_INPUT } from '../src/physics';
import { COUNTDOWN_TICKS, environmentOf, isValidState, newRace, RACE_TRACK_IDS, startCountdown, step, trackById, type RaceState } from '../src/rules';
import { laid, type Vec2 } from '../src/track';
import { at, started } from './drive';

// Compiles every track there is: seconds here, far more under mutation instrumentation (ADR 0021).
vi.setConfig({ testTimeout: 120_000 });

const me = (r: RaceState) => r.cars[0]!;
/** Places laid out wide, and the two that keep their format (owner: "kannst du 2 passende Karten auswählen bei denen die Begrenzung nicht gilt"). */
const WIDE = ['garden-6', 'field-6', 'tree-house-6'];
const DENSE = ['car-park-5', 'skate-park-5'];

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
  const garden = trackById('garden-6');
  const field = trackById('field-6');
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
    let r = started('garden-6', { ...at('garden-6', 100, 0, 4, 0.6) });
    for (let i = 0; i < 60; i++) r = step(r, { ...NO_INPUT, throttle: 1 });
    expect(whereIs(garden, me(r).x, me(r).y).place).toBe('beside');
    expect(me(r).out ?? 0).toBe(0);
    expect(isValidState(r)).toBe(true);
  });

  it('ends in deep water, not in a ford', () => {
    const pond: Vec2 = [66.5, 23];
    expect(waterDepth(garden.ground!, ...pond)).toBeGreaterThan(DEEP);
    expect(whereIs({ ...garden, verge: 99 }, ...pond).place).toBe('lost');
    // The deer track in the field wades through the brook: shallow all along.
    const bed = field.ways[1]!;
    const wet = bed.track.centre.slice(bed.from, bed.to).filter((c) => waterDepth(field.ground!, c[0], c[1]) > 0.01);
    expect(wet.length).toBeGreaterThan(12);
    for (const c of wet) expect(waterDepth(field.ground!, c[0], c[1])).toBeLessThan(DEEP);
    expect(wildGround(field, ...wet[8]!).grip).toBeLessThan(wildGround(garden, ...beside(100, 3)).grip + 1);
  });

  it('pulls a car down a slope and holds it back on the way up', () => {
    // The side of the hill in the field, both ways, from standing.
    const slope = field.height.reduce((best, z, i) => (i > 850 && i < 950 && field.height[i + 20]! - z > field.height[best + 20]! - field.height[best]! ? i : best), 860);
    const roll = (turn: number) => {
      let r = started('field-6', at('field-6', slope + 10, 0, 3, turn));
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
    const t = trackById('tree-house-6');
    const trees = environmentOf('tree-house-6').tracks[0]!.solids!;
    expect(trees.length).toBeGreaterThan(60);
    // The nearest tree to the road, run into from the road's side.
    let [best, tree, sample] = [99, trees[0]!, 0];
    for (const o of trees) t.centre.forEach((c, i) => {
      const e = Math.hypot(c[0] - o[0], c[1] - o[1]) - t.half[i]!;
      if (e < best && laid(t, i)) [best, tree, sample] = [e, o, i];
    });
    const [c, far] = [t.centre[sample]!, Math.hypot(tree[0] - t.centre[sample]![0], tree[1] - t.centre[sample]![1])];
    const dir = [(tree[0] - c[0]) / far, (tree[1] - c[1]) / far] as const;
    let r = started('tree-house-6', { ...at('tree-house-6', sample, 0, 0), h: Math.atan2(dir[1], dir[0]), vx: dir[0] * 5, vy: dir[1] * 5 });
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
  const ID = 'tree-house-6';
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
    // It slides round the trunk and drives off, towards the road.
    const beside = (r: RaceState) => Math.hypot(me(r).x - t.centre[i]![0], me(r).y - t.centre[i]![1]);
    const off = gas(stand, 100);
    expect(Math.hypot(me(off).x - me(stand).x, me(off).y - me(stand).y)).toBeGreaterThan(1.5);
    expect(beside(off)).toBeLessThan(beside(stand) - 1);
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
    const g = trackById('garden-6');
    const mid = (g.raised!.indexOf(true) + g.raised!.lastIndexOf(true)) >> 1;
    let r = started('garden-6', at('garden-6', mid - 8, 0, 3, 0.9));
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
    const g = trackById('garden-6');
    const k = 5;
    const s = g.gateSample[k]! - 10;
    const off = g.half[s]! + g.verge - 0.6;
    let r = started('garden-6', { ...at('garden-6', s, off, 4), nextGate: k });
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
    let r = put('tree-house-6', 58.37, 54.75, 3.65, 44);
    for (let i = 0; i < 600 && r.cars[1]!.nextGate === 44; i++) r = step(r, NO_INPUT);
    expect(r.cars[1]!.nextGate).not.toBe(44);
    // On the grass beside the way up to the village, where the slope of the road is not under the car.
    r = put('tree-house-6', 58.6, 2.3, 4, 7);
    for (let i = 0; i < 600 && r.cars[1]!.nextGate === 7; i++) r = step(r, NO_INPUT);
    expect(r.cars[1]!.nextGate).not.toBe(7);
    // Behind the tool shed.
    const shed = put('garden-6', 39, 4.2, 0, 5);
    expect(walledOff(trackById('garden-6'), shed.cars[1]!)).toBe(true);
    expect(step(shed, NO_INPUT).cars[1]!.out).toBeGreaterThan(0);
    // The player finds the way round and is left alone.
    const mine = started('garden-6', { x: 39, y: 4.2, h: 0, lap: 1, nextGate: 5 });
    expect(me(step(mine, NO_INPUT)).out ?? 0).toBe(0);
    // In front of it nobody is taken back.
    expect(walledOff(trackById('garden-6'), me(started('garden-6', at('garden-6', 190, 0, 0))))).toBe(false);
    expect(walledOff(trackById('tree-house-6'), r.cars[1]!)).toBe(false);
  });
});
