import { beforeEach, describe, expect, it } from 'vitest';
import { NO_BOOST, OIL_TICKS, ROCKET_TICKS } from '../src/boosters';
import { BACK_TICKS, MAX_FALLS, OUT_TICKS, TIP_TICKS } from '../src/mishap';
import { NO_INPUT } from '../src/physics';
import { COUNTDOWN_TICKS, isValidState, newRace, progress, startCountdown, step, trackById, type CarState, type RaceState } from '../src/rules';
import type { CompiledTrack } from '../src/track';
import { at, started } from './drive';

/** Two crossings: the road above at sample `over`, below it at `under`. */
const KIDS = 'kids-room-3';
// Tracks are made inside the tests, never while the file loads: else mutation testing runs every test for every change in track.ts.
let kids: CompiledTrack;
beforeEach(() => {
  kids = trackById(KIDS);
});
const over = 273;
const under = 678;
const duel = (a: Partial<CarState>, b: Partial<CarState>, extra: Partial<RaceState> = {}, track = KIDS): RaceState => {
  let r = startCountdown({ ...newRace({ seed: 1, track, laps: 3, opponents: 1, pickups: 'off' }), track });
  for (let i = 0; i < COUNTDOWN_TICKS; i++) r = step(r, NO_INPUT);
  return { ...r, cars: [{ ...r.cars[0]!, ...a }, { ...r.cars[1]!, ...b }], ...extra };
};
const boost = (o: Partial<CarState['boost']>) => ({ ...NO_BOOST, ...o });
const player = (r: RaceState) => r.cars[0]!;

describe('things on two roads, one above the other', () => {
  it('the test stands where the roads cross', () => {
    expect(kids.height[over]).toBeGreaterThan(0.85);
    expect(kids.height[under]).toBeLessThan(0.05);
    expect(Math.hypot(kids.centre[over]![0] - kids.centre[under]![0], kids.centre[over]![1] - kids.centre[under]![1])).toBeLessThan(0.15);
  });

  it('oil lies on the road it was dropped on: only cars there slip', () => {
    const on = (sample: number) => ({ x: kids.centre[sample]![0], y: kids.centre[sample]![1], t: 90, g: at(KIDS, sample, 0, 0).nextGate! });
    const slick = (car: number, oil: number) => player(step({ ...started(KIDS, at(KIDS, car, 0, 1)), oil: [on(oil)] }, NO_INPUT)).boost.slick > 0;
    expect([slick(over, over), slick(under, under), slick(over, under), slick(under, over)]).toEqual([true, true, false, false]);
    const dropped = step(started(KIDS, { ...at(KIDS, over, 0, 3), boost: boost({ held: 'oil' }) }), { ...NO_INPUT, boost: true });
    expect(dropped.oil).toHaveLength(1);
    expect(dropped.oil[0]!.g).toBe(at(KIDS, over, 0, 0).nextGate);
    expect(dropped.oil[0]!.t).toBe(OIL_TICKS - 1);
    // Without the booster nothing is dropped, and what lies there stays.
    const rest = step({ ...started(KIDS, at(KIDS, 40, 0, 1)), oil: [on(over), on(under)] }, { ...NO_INPUT, boost: true });
    expect([rest.oil.length, rest.rockets.length]).toEqual([2, 0]);
  });

  it('a rocket keeps to its road, takes the gates on its way with it and hits only cars there', () => {
    const shoot = (from: number, target: Partial<CarState>) => {
      let r = step(duel({ ...at(KIDS, from, 0, 2), boost: boost({ held: 'rocket' }) }, { ...target, vx: 0, vy: 0 }), { ...NO_INPUT, boost: true });
      const first = r.rockets[0]!.g;
      const gates = new Set([first]);
      let hit = false;
      for (let i = 0; i < 60 && r.rockets.length && !hit; i++) {
        r = step(r, { ...NO_INPUT, brake: 1 });
        if (r.rockets[0]) gates.add(r.rockets[0].g);
        hit = r.cars[1]!.boost.spin > 0;
      }
      return { hit, gates, first };
    };
    const same = shoot(over - 14, at(KIDS, over, 0, 0));
    expect(same.hit).toBe(true);
    expect(same.first).toBe(at(KIDS, over - 14, 0, 0).nextGate);
    expect(shoot(over - 14, at(KIDS, under, 0, 0)).hit).toBe(false);
    // Along the first straight it passes several gates.
    expect(shoot(4, at(KIDS, 400, 0, 0)).gates.size).toBeGreaterThan(1);
  });

  it('a pad belongs to its stretch of road, and a car that lies beside it takes nothing', () => {
    const pad = kids.pads[0]!;
    const take = (patch: Partial<CarState>) => {
      const s = { ...duel({ ...at(KIDS, pad.sample, pad.offset, 0), ...patch }, at(KIDS, 400, 0, 0)), pickups: 'fixed' as const, pads: kids.pads.map(() => 0) };
      return player(step(s, NO_INPUT)).boost.held;
    };
    expect(take({})).toBe(pad.kind);
    expect(take({ out: -5 })).toBe(pad.kind);
    expect(take({ out: 5 })).toBeNull();
    expect(take({ boost: boost({ z: 0.3 }) })).toBeNull();
    // Somebody whose next gate is half a lap away is on another stretch, whatever the plan says.
    const gate = at(KIDS, pad.sample, 0, 0).nextGate!;
    expect(take({ nextGate: gate + 1 })).toBe(pad.kind);
    expect(take({ nextGate: gate + 9 })).toBeNull();
  });

  it('progress grows all along the lap, by one per gate, also where the roads cross', () => {
    const base = duel({}, {});
    const g = kids.gates.length;
    const here = (sample: number, lap = 1) => progress({ ...base, cars: [{ ...player(base), ...at(KIDS, sample, 0.1, 0), lap }] }, 0);
    let last = -1;
    for (let i = 1; i < kids.gateSample[g - 1]!; i += 5) {
      const p = here(i);
      expect(p, `sample ${i}`).toBeGreaterThan(last);
      last = p;
    }
    const [a, b] = [kids.gateSample[4]!, kids.gateSample[5]!];
    expect(here(a)).toBeCloseTo(5, 9);
    expect(here(Math.round((a + b) / 2))).toBeCloseTo(5.5, 1);
    expect(here(a, 3) - here(a, 1)).toBeCloseTo(2 * g, 9);
    // On the last stretch the next gate is the line itself.
    expect(here(kids.gateSample[g - 1]! + 10)).toBeGreaterThan(g);
    expect(here(kids.gateSample[g - 1]! + 10)).toBeLessThan(g + 1);
  });
});

describe('gates and falls', () => {
  it('a car back on the road just behind its next gate, which it passed beside the posts, has passed it', () => {
    const g = 6;
    const s = kids.gateSample[g]!;
    const next = (patch: Partial<CarState>, id = KIDS) => player(step(started(id, { ...patch }), NO_INPUT)).nextGate;
    const behind = (n: number, off = 0, id = KIDS) => ({ ...at(id, trackById(id).gateSample[g]! + n, off, 0), nextGate: g });
    expect(s).toBeGreaterThan(20);
    for (const n of [2, 6, 11]) expect(next(behind(n)), String(n)).toBe(g + 1);
    for (const n of [-3, 1, 12, 20]) expect(next(behind(n)), String(n)).toBe(g);
    expect(next({ ...behind(6), lap: 0 })).toBe(g);
    expect(next({ ...behind(6), out: 20 })).toBe(g);
    expect(next({ ...behind(6), out: -20 })).toBe(g + 1);
    expect(next({ ...behind(6), boost: boost({ z: 0.4 }) })).toBe(g);
    // Not on the road.
    expect(next(behind(6, 1.6))).toBe(g);
    // On a track without edges a gate is passed between its posts only.
    expect(next(behind(6, 0, 'garden-2'), 'garden-2')).toBe(g);
  });

  it('set down behind a gap that has a gate in it, that gate counts; before that it does not', () => {
    const id = 'attic-3';
    const attic = trackById(id);
    const pit = attic.pit.indexOf(true);
    const gate = attic.gateSample.findIndex((s) => s > pit);
    expect(attic.pit[attic.gateSample[gate]!]).toBe(true);
    const back = (falls: number, patch: Partial<CarState> = {}) => player(step(started(id, { ...at(id, pit + 4, 0, 0), nextGate: gate, out: 2, falls, ...patch }), NO_INPUT));
    const early = back(1);
    expect([early.nextGate, early.out, early.falls]).toEqual([gate, -BACK_TICKS, 1]);
    const late = back(MAX_FALLS);
    expect(late.nextGate).toBe(gate + 1);
    expect(late.out).toBe(-BACK_TICKS);
    // A gap without a gate in it changes nothing.
    const gap = kids.pit.indexOf(true);
    const g = kids.gateSample.findIndex((s) => s > gap);
    expect(player(step(started(KIDS, { ...at(KIDS, gap + 4, 0, 0), out: 2, falls: MAX_FALLS }), NO_INPUT)).nextGate).toBe(g);
  });

  it('a car that lies there or rolls over slides to a stop; in the air it flies on', () => {
    const after = (patch: Partial<CarState>) => {
      const c = player(step(started(KIDS, { ...at(KIDS, 40, 0, 3), w: 2, ...patch }), { ...NO_INPUT, throttle: 1 }));
      return [Math.hypot(c.vx, c.vy) / 3, c.w / 2];
    };
    for (const [patch, keep] of [[{ out: 20 }, 0.9], [{ tip: 20 }, 0.975], [{ tip: 20, boost: boost({ z: 0.5 }) }, 1]] as const) {
      const [v, w] = after(patch);
      expect(v).toBeCloseTo(keep, 6);
      expect(w).toBeCloseTo(keep, 6);
    }
    expect(after({ out: -20 })[0]).toBeGreaterThan(1);
  });

  it('a hard landing sideways rolls a car over; straight, softly or while it is out it does not', () => {
    const land = (turn: number, vz: number, patch: Partial<CarState> = {}) => {
      const p = at(KIDS, 40, 0, 4);
      return player(step(started(KIDS, { ...p, h: p.h! + turn, boost: boost({ z: 0.01, vz }), ...patch }), NO_INPUT)).tip;
    };
    expect(land(Math.PI / 2, -4)).toBe(TIP_TICKS);
    expect(land(0, -4)).toBeUndefined();
    expect(land(Math.PI / 2, -0.5)).toBeUndefined();
    expect(land(Math.PI / 2, -4, { out: 20 })).toBeUndefined();
    // Still falling: not yet.
    expect(land(Math.PI / 2, -4, { boost: boost({ z: 0.5, vz: -4 }) })).toBeUndefined();
  });

  it('a hard knock from the side rolls a car over as well', () => {
    const hit = (speed: number) => {
      const p = at(KIDS, 40, 0, 0);
      const h = p.h!;
      const reach = 0.31;
      return step(duel({ ...p, vx: 0, vy: 0 }, { x: p.x! + Math.sin(h) * reach, y: p.y! - Math.cos(h) * reach, h: h + Math.PI / 2, vx: -Math.sin(h) * speed, vy: Math.cos(h) * speed, lap: 1, nextGate: p.nextGate! }), NO_INPUT).cars[0]!.tip;
    };
    expect(hit(7)).toBe(TIP_TICKS);
    expect(hit(1.5)).toBeUndefined();
  });

  it('driving off an edge uphill throws the car up, level ground does not', () => {
    const leave = (id: string) => {
      const t = trackById(id);
      const pit = t.pit.indexOf(true);
      let r = started(id, at(id, pit - 3, 0, 5));
      let vz = -9;
      for (let i = 0; i < 12 && player(r).boost.z === 0; i++) r = step(r, { ...NO_INPUT, throttle: 1 });
      vz = player(r).boost.vz;
      return vz;
    };
    // The higher the slope before the edge, the more: about speed × rise, less one tick of falling.
    expect(leave('field-3')).toBeGreaterThan(0.8);
    expect(leave('field-3')).toBeLessThan(1.6);
    expect(leave(KIDS)).toBeGreaterThan(0.4);
    expect(leave(KIDS)).toBeLessThan(leave('field-3'));
    // Backwards over the same edge into the slope there is no lift.
    const side = kids.openLeft.findIndex((o, i) => o && kids.openRight[i]) + 12;
    let r = started(KIDS, at(KIDS, side, 0.7, 3, Math.PI / 2));
    for (let i = 0; i < 30 && player(r).boost.z === 0; i++) r = step(r, NO_INPUT);
    expect(player(r).boost.z).toBeGreaterThan(0);
    expect(player(r).boost.vz).toBeLessThan(0.1);
  });

  it('beside the road the ground is rough grass, whatever the place', () => {
    const id = 'building-site-3';
    const t = trackById(id);
    // The end of its narrow beam is level with the ground.
    const open = t.openLeft.findIndex((o, i) => o && t.height[i]! < 0.01 && !t.pit[i]);
    const speed = (off: number) => {
      const c = player(step(started(id, at(id, open, off, 2)), { ...NO_INPUT, brake: 1 }));
      expect(c.out).toBeUndefined();
      return Math.hypot(c.vx, c.vy);
    };
    expect(open).toBeGreaterThan(0);
    // The place is sand, which holds a braking car even less.
    expect(speed(t.width / 2 + 0.3)).toBeLessThan(speed(0) - 0.01);
  });
});

describe('computer drivers and boosters', () => {
  it('use what they hold in a race with boosters, and only then', () => {
    const holding = (pickups: RaceState['pickups']) => {
      const s = duel(at(KIDS, 400, 0, 0), { ...at(KIDS, 30, 0, 3), boost: boost({ held: 'turbo' }) }, { pickups, pads: pickups === 'off' ? [] : kids.pads.map(() => 9) });
      return step(s, NO_INPUT).cars[1]!.boost;
    };
    expect(holding('fixed').turbo).toBeGreaterThan(0);
    expect(holding('off').held).toBe('turbo');
    // The rocket waits for somebody ahead, and one's own car is nobody.
    const rocket = (ahead: number) => step(duel(at(KIDS, 30 + ahead, 0, 0), { ...at(KIDS, 30, 0, 3), boost: boost({ held: 'rocket' }) }, { pickups: 'fixed', pads: kids.pads.map(() => 9) }), NO_INPUT).rockets.length;
    expect([rocket(20), rocket(-20)]).toEqual([1, 0]);
  });
});

describe('a damaged save', () => {
  let s: RaceState;
  let b: CompiledTrack['bounds'];
  let none: RaceState;
  beforeEach(() => {
    s = duel(at(KIDS, 40, 0, 1), at(KIDS, 60, 0, 1));
    b = kids.bounds;
    none = { ...s };
  });
  const withCar = (o: object) => ({ ...s, cars: [{ ...player(s), ...o }, s.cars[1]!] });

  it('is refused for a car with impossible values and accepted at the limits', () => {
    expect(isValidState(none)).toBe(true);
    const ok = [{ out: OUT_TICKS }, { out: -BACK_TICKS }, { out: 1 }, { out: -1 }, { tip: 1 }, { tip: TIP_TICKS }, { falls: 1 }, { falls: 1000 }, { x: b.minX - 6 }, { x: b.maxX + 6 }, { y: b.minY - 6 }, { y: b.maxY + 6 }];
    const bad = [{ out: OUT_TICKS + 1 }, { out: -BACK_TICKS - 1 }, { out: 0 }, { out: 1.5 }, { out: '3' }, { tip: 0 }, { tip: TIP_TICKS + 1 }, { tip: null }, { falls: 0 }, { falls: 1001 }, { x: b.minX - 6.1 }, { x: b.maxX + 6.1 }, { y: b.minY - 6.1 }, { y: b.maxY + 6.1 }, { x: NaN }, { y: null }, { car: 'tank' }, { car: 3 }];
    for (const o of ok) expect(isValidState(withCar(o)), JSON.stringify(o)).toBe(true);
    for (const o of bad) expect(isValidState(withCar(o)), JSON.stringify(o)).toBe(false);
    for (const c of [null, 5, 'car']) expect(isValidState({ ...s, cars: [c, s.cars[1]] })).toBe(false);
  });

  it('is refused for oil and rockets that cannot be there', () => {
    const oil = { x: 5, y: 5, t: 9, g: 3 };
    const rocket = { x: 5, y: 5, vx: 9, vy: 0, t: 9, owner: 1, bounced: false, g: 3 };
    const last = kids.gates.length - 1;
    const places = [[{ x: b.minX - 1 }, { x: b.minX - 1.1 }], [{ x: b.maxX + 1 }, { x: b.maxX + 1.1 }], [{ y: b.minY - 1 }, { y: b.minY - 1.1 }], [{ y: b.maxY + 1 }, { y: b.maxY + 1.1 }], [{ g: last }, { g: last + 1 }], [{ g: 0 }, { g: -1 }], [{ g: undefined }, { g: 'a' }], [{}, { x: null }], [{}, { y: 'a' }], [{ t: 1 }, { t: 0 }]] as const;
    for (const [good, bad] of places) {
      expect(isValidState({ ...s, oil: [{ ...oil, ...good }] }), `oil ${JSON.stringify(good)}`).toBe(true);
      expect(isValidState({ ...s, oil: [{ ...oil, ...bad }] }), `oil ${JSON.stringify(bad)}`).toBe(false);
      expect(isValidState({ ...s, rockets: [{ ...rocket, ...good }] }), `rocket ${JSON.stringify(good)}`).toBe(true);
      expect(isValidState({ ...s, rockets: [{ ...rocket, ...bad }] }), `rocket ${JSON.stringify(bad)}`).toBe(false);
    }
    expect(isValidState({ ...s, oil: [{ ...oil, t: OIL_TICKS }], rockets: [{ ...rocket, t: ROCKET_TICKS, vx: 100, vy: -100, owner: 0 }] })).toBe(true);
    expect(isValidState({ ...s, oil: [{ ...oil, t: OIL_TICKS + 1 }] })).toBe(false);
    for (const o of [{ t: ROCKET_TICKS + 1 }, { vx: 101 }, { vy: -101 }, { vx: null }, { owner: 2 }, { owner: -1 }, { bounced: 0 }]) expect(isValidState({ ...s, rockets: [{ ...rocket, ...o }] }), JSON.stringify(o)).toBe(false);
    for (const key of ['oil', 'rockets'] as const) {
      const one = key === 'oil' ? oil : rocket;
      expect(isValidState({ ...s, [key]: Array.from({ length: 64 }, () => one) })).toBe(true);
      expect(isValidState({ ...s, [key]: Array.from({ length: 65 }, () => one) })).toBe(false);
      for (const junk of [null, {}, 'x', [null], [3]]) expect(isValidState({ ...s, [key]: junk }), JSON.stringify(junk)).toBe(false);
    }
  });
});
