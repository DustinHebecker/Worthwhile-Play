import { createSave, interpretSave } from '@wp/persistence';
import { describe, expect, it } from 'vitest';
import { FIGURE_IDS } from '../src/figures';
import game from '../src/index';
import { GEAR } from '../src/gear';
import { length, type Vec3 } from '../src/math';
import { mountainOf } from '../src/mountains';
import { DT, move, SHELTER, type Body } from '../src/physics';
import { formOf, handOf, isHand, LANES, LEE, leeOf, LEVELS, lineUp, LOOK, nextTo, PACE, passing, placeOf, ranking, shove, STRAIGHT, TOUCH, WINGS, type Rival } from '../src/race';
import { goOn, IDLE, isSettled, isValidState, newRun, rollOut, settle, start, step, TUMBLE, type RunState } from '../src/rules';
import { at, away, until } from './run';

const m = mountainOf('lights');
const race = (o: Parameters<typeof newRun>[0] | object = {}) => away({ mode: 'race', ...o });
const base = at(away({ help: 'free' }), 100, 0).body;
/** A body `ahead` m down the way and `side` m to the left. */
const body = (ahead: number, side: number, more: Partial<Body> = {}): Body => {
  const [x, y] = [100 + ahead, base.p[1] + side];
  return { ...base, p: [x, y, m.height(x, y)], v: [12, 0, -3], ...more };
};
const rival = (b: Body, more: Partial<Rival> = {}): Rival => ({ ...race().rivals[0]!, body: b, ...more });

describe('the start', () => {
  it('has all four figures side by side, each once, the player inside', () => {
    const lanes = new Set<number>();
    for (let seed = 0; seed < 12; seed++)
      for (const figure of FIGURE_IDS) {
        const s = newRun({ seed, figure, mode: 'race' });
        expect(new Set([s.figure, ...s.rivals.map((r) => r.figure)]).size).toBe(4);
        const u = [s, ...s.rivals].map((r) => r.body.p[1] - m.centre(0));
        expect(Math.abs(u[0]!)).toBeCloseTo(1.6);
        expect([...u].sort((a, b) => a - b).map((x) => Math.round(x * 10) / 10)).toEqual([...LANES]);
        lanes.add(Math.round(u[1]! * 10));
        expect(isValidState(s)).toBe(true);
      }
    // Who stands where differs from race to race.
    expect(lanes.size).toBeGreaterThan(2);
    expect(lineUp(8, 'odo')).toEqual(lineUp(8, 'odo'));
  });
  it('is nobody but the player in other modes', () => {
    expect(newRun({ seed: 1 }).rivals).toEqual([]);
    expect(newRun({ seed: 1, mode: 'journey', level: 'wild' })).toMatchObject({ rivals: [], level: 'wild' });
  });
  it('is the same moment for everybody', () => {
    let s = start(newRun({ seed: 3, mode: 'race' }));
    const waiting = s.rivals;
    while (s.phase === 'countdown') s = step(s, IDLE);
    expect(s.rivals).toEqual(waiting);
    s = until(s, () => false, undefined, 2);
    for (const r of s.rivals) {
      expect(r.clock).toBe(s.clock);
      expect(r.body.p[0]).toBeGreaterThan(2);
    }
  });
});

describe('the others', () => {
  it('move by the same rules as the player: same body, same inputs, same way', () => {
    // Far from each other, so that nobody is shoved or sheltered.
    let s = race({ help: 'free', level: 'wild' });
    const r0 = s.rivals[1]!;
    s = { ...s, body: body(0, 0), rivals: s.rivals.map((r, i) => ({ ...r, body: body(100 + 100 * i, 3) })) };
    let alone: RunState = { ...away({ help: 'free', gear: r0.gear, figure: r0.figure, seed: s.seed }), body: s.rivals[1]!.body };
    for (let i = 0; i < 300; i++) {
      const next = step(s, IDLE);
      const { act, ...hand } = handOf(m, s.rivals[1]!, 1, s.seed, 'wild', [s.body, ...s.rivals.map((r) => r.body)]);
      alone = step(alone, { ...hand, act });
      s = next;
    }
    expect(s.rivals[1]!.body).toEqual(alone.body);
    expect(s.rivals[1]!.lit).toEqual(alone.lit);
  });
  it('hold a speed by level, temper and form of the day, and look every fourth tick', () => {
    expect(LEVELS.map((l) => PACE[l])).toEqual([...LEVELS.map((l) => PACE[l])].sort((a, b) => a - b));
    for (let seed = 0; seed < 300; seed++) for (const i of [0, 1, 2]) expect(Math.abs(formOf(seed, i) - 1)).toBeLessThan(0.0301);
    expect(new Set(Array.from({ length: 50 }, (_, seed) => formOf(seed, 1))).size).toBeGreaterThan(20);
    const held = { steer: 0.3, pace: -0.2 };
    const quick = rival(body(0, 0, { v: [20, 0, -5] }), { figure: 'mika', hand: held });
    for (let c = 1; c < LOOK; c++) expect(handOf(m, { ...quick, clock: c }, 0, 5, 'easy', [])).toEqual({ ...held, act: false });
    // Twenty is too fast for a leisurely one and too slow for a wild one.
    expect(handOf(m, { ...quick, clock: 0 }, 0, 5, 'easy', []).pace).toBeLessThan(0);
    expect(handOf(m, { ...quick, clock: 0 }, 0, 5, 'wild', []).pace).toBe(1);
    expect(handOf(m, { ...quick, clock: 3 }, 1, 5, 'easy', []).pace).toBeLessThan(0);
  });
  it('keep their lanes after the start and only then draw in', () => {
    let s = race({ help: 'free' });
    s = { ...s, body: body(300, 0) };
    const u = (x: RunState) => x.rivals.map((r) => r.body.p[1] - m.centre(r.body.p[0]) - m.lane(r.body.p[0]));
    const first = u(s);
    s = until(s, (x) => x.rivals.every((r) => r.body.p[0] > STRAIGHT * 0.9), undefined, 20);
    u(s).forEach((v, i) => expect(Math.abs(v - first[i]!)).toBeLessThan(1.5));
    s = until(s, (x) => x.rivals.every((r) => r.body.p[0] > STRAIGHT * 2.5), undefined, 20);
    expect(Math.max(...u(s).map(Math.abs))).toBeLessThan(4.6);
  });
  it('pass who is slower in front on the free side', () => {
    const b = body(0, 0, { v: [18, 0, -4] });
    expect(passing(b, [b, body(8, 0.6)])).toBe(-3);
    expect(passing(b, [b, body(8, -0.6)])).toBe(3);
    for (const o of [body(8, 3), body(-4, 0), body(20, 0), body(8, 0.6, { v: [25, 0, -5] })]) expect(passing(b, [b, o])).toBe(0);
  });
  it('tumble, stand up again and reach the valley by themselves', () => {
    const s = race({ help: 'free' });
    const fallen: RunState = { ...s, rivals: s.rivals.map((r, i) => (i ? r : { ...r, phase: 'tumble', timer: TUMBLE, mishaps: 1 })) };
    const later = until(fallen, (x) => x.rivals[0]!.phase === 'running', undefined, 3);
    expect(later.rivals[0]).toMatchObject({ phase: 'running', mishaps: 1 });
    const end = m.def.lanterns.length;
    const near: RunState = { ...s, rivals: s.rivals.map((r) => ({ ...r, body: { ...at(s, m.def.end - 3, 0).body, v: [12, 0, -2] }, lit: Array.from({ length: end - 1 }, () => 0) })) };
    let one = until(near, (x) => x.rivals.every((r) => r.phase === 'finished'), undefined, 2);
    const { clock, lit } = one.rivals[0]!;
    expect(lit).toHaveLength(end);
    one = until(one, () => false, undefined, 8);
    // The time stands, the figure rolls out.
    expect(one.rivals[0]!.clock).toBe(clock);
    expect(length(one.rivals[0]!.body.v)).toBeLessThan(0.6);
    expect(rollOut(m, one.rivals[0]!)).toBe(one.rivals[0]!.body);
  });
});

describe('the slipstream', () => {
  const b = body(0, 0);
  it('is close behind, in line, on the ground and at speed only', () => {
    expect(leeOf(b, [b, body(4, 0)])).toBeGreaterThan(0.95);
    expect(leeOf(b, [body(4, 0), body(12, 0)])).toBe(leeOf(b, [body(4, 0)]));
    expect(leeOf(b, [body(10, 0)])).toBeGreaterThan(0.2);
    expect(leeOf(b, [body(10, 0)])).toBeLessThan(0.6);
    for (const o of [body(LEE + 1, 0), body(-4, 0), body(5, 2.5), body(4, 0, { ground: false }), body(4, 0, { v: [2, 0, 0] })]) expect(leeOf(b, [o])).toBe(0);
    expect(leeOf({ ...b, ground: false }, [body(4, 0)])).toBe(0);
    expect(leeOf({ ...b, v: [3, 0, 0] }, [body(4, 0)])).toBe(0);
  });
  it('takes away a part of the drag, no more', () => {
    const fast = body(0, 0, { v: [24, 0, -5] });
    const speed = (lee: number) => length(move(m, GEAR.ski, fast, { steer: 0, pace: 0 }, [0, 0, 0], lee).body.v);
    expect(speed(1) - speed(0)).toBeCloseTo(GEAR.ski.drag * SHELTER * length(fast.v) ** 2 * DT, 3);
  });
  it('makes who follows faster', () => {
    const s = race({ help: 'free' });
    const run = (gap: number) => {
      const x: RunState = { ...s, body: body(0, 0, { v: [20, 0, -5] }), rivals: s.rivals.map((r, i) => ({ ...r, body: i ? body(300 + 40 * i, 0) : body(gap, 0, { v: [20, 0, -5] }) })) };
      return length(step(x, IDLE).body.v);
    };
    expect(run(5)).toBeGreaterThan(run(40));
  });
});

describe('getting close', () => {
  const touching = (a: Body, b: Body) => {
    const all: (Body | null)[] = [a, b];
    shove(m, all);
    return all as [Body, Body];
  };
  const gap = ([a, b]: readonly [Body, Body]) => Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1]);
  it('two riders share their speed towards each other and stand apart', () => {
    const [a, b] = [body(0, 0, { v: [20, 0, -5] }), body(0.8, 0, { v: [10, 0, -5] })];
    const after = touching(a, b);
    expect(gap(after)).toBeCloseTo(TOUCH, 1);
    expect(after[0].v[0]).toBeCloseTo(15);
    expect(after[1].v[0]).toBeCloseTo(15);
    for (const o of after) expect(o.p[2]).toBeCloseTo(m.height(o.p[0], o.p[1]));
    // Already parting: nothing is taken from anybody.
    const parting = touching(body(0, 0, { v: [10, 0, -5] }), body(0.8, 0, { v: [20, 0, -5] }));
    expect(parting.map((o) => o.v[0])).toEqual([10, 20]);
  });
  it('nothing happens from further away, one above the other, or with who is not there', () => {
    const a = body(0, 0);
    expect(touching(a, body(1.3, 0))[0]).toBe(a);
    const above = { ...a, p: [a.p[0], a.p[1], a.p[2] + 3] as Vec3, ground: false };
    expect(touching(a, above)).toEqual([a, above]);
    const all = [a, null, body(0.5, 0)];
    shove(m, all);
    expect(all[1]).toBeNull();
    expect(all[0]).not.toBe(a);
  });
  it('exactly in one place they part, too', () => {
    expect(gap(touching(body(0, 0), body(0, 0)))).toBeCloseTo(TOUCH, 1);
  });
  it('gliders are led apart without a jolt', () => {
    const fly = (side: number): Body => ({ ...body(0, side), p: [100, base.p[1] + side, base.p[2] + 40], ground: false, wing: true });
    const after = touching(fly(0), fly(3));
    expect(gap(after)).toBe(3);
    expect(after[0].v[1]).toBeLessThan(0);
    expect(after[1].v[1]).toBeGreaterThan(0);
    expect(after[1].v[1]).toBeLessThan(0.1);
    const far = fly(WINGS + 0.1);
    expect(touching(fly(0), far)[1]).toBe(far);
  });
});

describe('places', () => {
  const s = race();
  const with4 = (own: number, others: readonly number[], done: Record<number, number> = {}): RunState => ({ ...s, body: body(own, 0), rivals: s.rivals.map((r, i) => ({ ...r, body: body(others[i]!, 0), ...(done[i] ? { phase: 'finished' as const, clock: done[i] } : {}) })) });
  it('go by the way, and by the time for who is down', () => {
    const x = with4(50, [80, 20, 60]);
    expect(placeOf(x, x.rivals)).toBe(3);
    const y = with4(50, [80, 90, 60], { 0: 5000, 2: 4000 });
    expect(ranking<RunState | Rival>(y, y.rivals).map((r) => (r === y ? 'me' : y.rivals.indexOf(r as Rival)))).toEqual([2, 0, 1, 'me']);
    const tie = with4(50, [50, 50, 50]);
    expect(placeOf(tie, tie.rivals)).toBe(1);
  });
  it('tell whom to catch, or who comes from behind', () => {
    const x = with4(50, [80, 20, 60]);
    expect(nextTo(x, x.rivals)).toEqual({ figure: x.rivals[2]!.figure, metres: 10, ahead: true });
    const lead = with4(90, [80, 20, 60]);
    expect(nextTo(lead, lead.rivals)).toEqual({ figure: lead.rivals[0]!.figure, metres: 10, ahead: false });
    expect(nextTo(s, [])).toBeNull();
  });
});

describe('results', () => {
  const s = race({ help: 'free' });
  const rows = m.def.lanterns.length;
  const close = (x: number, lit: number) => ({ body: { ...at(s, x, 0).body, v: [12, 0, -3] as Vec3 }, lit: Array.from({ length: lit }, () => 0) });
  const done: RunState = { ...s, ...close(m.def.end, rows), phase: 'finished', clock: 3000, rivals: s.rivals.map((r, i) => ({ ...r, ...close(m.def.end - 30 - 10 * i, rows - 1), clock: 3000 })) };
  it('are whole once the others are down; bit by bit or at once is the same', () => {
    expect(isSettled(done)).toBe(false);
    expect(goOn(done)).toMatchObject({ clock: 3000, body: done.body });
    const all = settle(done);
    expect(isSettled(all)).toBe(true);
    expect(all.clock).toBe(3000);
    expect(placeOf(all, all.rivals)).toBe(1);
    for (const r of all.rivals) expect(r.clock).toBeGreaterThan(3000);
    let bits = done;
    while (!isSettled(bits)) bits = settle(bits, 7);
    expect(bits).toEqual(all);
    expect(settle(all)).toBe(all);
    expect(isValidState(JSON.parse(JSON.stringify(all)))).toBe(true);
  });
  it('of a race ended early or one still running are left as they are', () => {
    expect(settle(s)).toBe(s);
    const early: RunState = { ...s, phase: 'finished' };
    expect(settle(early)).toBe(early);
  });
});

describe('saved races', () => {
  it('go on exactly as if nothing had happened', () => {
    const s = until(race({ level: 'wild' }), () => false, undefined, 8);
    const read = interpretSave(JSON.parse(JSON.stringify(createSave(game, 7, s))), game);
    expect(read.status).toBe('ok');
    if (read.status === 'ok') expect(until(read.save.state, () => false, undefined, 3)).toEqual(until(s, () => false, undefined, 3));
  });
  it('of nonsense are refused', () => {
    const s = race();
    expect(isValidState(s)).toBe(true);
    const [a, b, c] = s.rivals as [Rival, Rival, Rival];
    const bad = [[a, b], [a, b, c, c], [a, b, b], [a, b, { ...c, figure: s.figure }], [a, b, null], [a, b, { ...c, phase: 'ready' }], [a, b, { ...c, phase: 'countdown' }], [a, b, { ...c, hand: { steer: 2, pace: 0 } }], [a, b, { ...c, hand: null }], [a, b, { ...c, body: null }], [a, b, { ...c, gear: 'x' }]];
    for (const rivals of bad) expect(isValidState({ ...s, rivals }), JSON.stringify(rivals)).toBe(false);
    expect(isValidState({ ...s, mode: 'timed' })).toBe(false);
    expect([isHand({ steer: 1, pace: -1 }), isHand({ steer: NaN, pace: 0 }), isHand({ steer: 0 })]).toEqual([true, false, false]);
  });
});
