import { createSave, interpretSave } from '@wp/persistence';
import { describe, expect, it } from 'vitest';
import game from '../src/index';
import { length } from '../src/math';
import { distance } from '../src/mountain';
import { mountainOf } from '../src/mountains';
import { heightOver, MIDDLE } from '../src/physics';
import { COUNTDOWN, deedOf, endRun, freeSpot, IDLE, isDown, isValidState, newRun, REMEMBER, start, STATE_VERSION, step, TUMBLE, windAt, type RunState } from '../src/rules';
import { at, away, until } from './run';

const m = mountainOf('lights');
const press = { ...IDLE, act: true };
const edge = m.def.launches[0]!;

describe('start', () => {
  it('waits, counts three seconds, then goes; the clock runs from there', () => {
    const s = newRun({ seed: 1 });
    expect(step(s, press)).toBe(s);
    let c = start(s);
    expect(start(c)).toBe(c);
    for (let i = 0; i < COUNTDOWN - 1; i++) c = step(c, press);
    expect(c.phase).toBe('countdown');
    expect(c.body).toEqual(s.body);
    c = step(c, press);
    expect(c).toMatchObject({ phase: 'running', clock: 0 });
    expect(step(c, IDLE).clock).toBe(1);
  });
});
describe('the button', () => {
  it('jumps on snow, higher with a board', () => {
    const height = (gear: 'ski' | 'board') => {
      let s = step(at(away({ gear, help: 'free' }), 30, 0, { v: [8, 0, -2] }), press);
      expect(s.body.ground).toBe(false);
      let top = 0;
      while (!s.body.ground) {
        s = step(s, IDLE);
        top = Math.max(top, heightOver(m, s.body));
      }
      return top;
    };
    expect(height('board')).toBeGreaterThan(height('ski') + 0.2);
  });
  it('is remembered for a moment when pressed just before landing', () => {
    const low = at(away({ help: 'free' }), 60, 0);
    const near = { ...low, body: { ...low.body, ground: false, p: [60, low.body.p[1], low.body.p[2] + 0.3] as const, v: [10, 0, -4] as const } };
    expect(deedOf(near)).toBeNull();
    const s = until(step(near, press), (x) => x.wish === 0, undefined, 1);
    expect(s.body.v[2]).toBeGreaterThan(-3);
    expect(s.body.ground).toBe(false);
    // Too early is forgotten.
    const high = { ...near, body: { ...near.body, p: [60, low.body.p[1], low.body.p[2] + 3] as const, v: [10, 0, 2] as const } };
    expect(until(step(high, press), (x) => x.body.ground, undefined, 3).wish).toBe(0);
    expect(REMEMBER).toBe(15);
  });
  it('opens the glider in the air and packs it again, but not at once', () => {
    const base = at(away({ help: 'free' }), 620, 0);
    let s: RunState = { ...base, body: { ...base.body, ground: false, p: [620, base.body.p[1], base.body.p[2] + 45], v: [18, 0, 0] } };
    expect(deedOf(s)).toBe('open');
    s = step(s, press);
    expect(s.body.wing).toBe(true);
    expect(deedOf(s)).toBeNull();
    s = until(s, (x) => deedOf(x) !== null, undefined, 2);
    expect(deedOf(s)).toBe('pack');
    expect(s.body.since).toBeLessThanOrEqual(36);
    s = step(s, press);
    expect(s.body).toMatchObject({ wing: false, ground: false });
  });
});
describe('the edge', () => {
  it('missed, the glider opens by itself: slower, but the run goes on', () => {
    const over = (act: boolean) => until(at(away({ help: 'free' }), edge - 20, 0, { v: [20, 0, 0] }), (s) => s.body.wing, (s) => ({ ...IDLE, act: act && s.body.p[0] > edge + 4 }), 8);
    const [self, own] = [over(false), over(true)];
    expect(self.body.wing).toBe(true);
    expect(self.phase).toBe('running');
    expect(self.body.p[2]).toBeLessThan(own.body.p[2] - 15);
    expect(Math.hypot(self.body.v[0], self.body.v[1])).toBeLessThan(own.body.v[0] - 5);
  });
});
describe('mishaps', () => {
  it('roll on, then stand up on the snow where the way is free', () => {
    const tree = m.solids.find((s) => s.kind === 'tree' && s.a[0] > 400 && Math.abs(s.a[1] - m.centre(s.a[0])) < 4)!;
    const u = tree.a[1] - m.centre(tree.a[0] - 5);
    let s = until(at(away({ help: 'free' }), tree.a[0] - 5, u, { v: [18, 0, 0] }), (x) => x.phase === 'tumble', undefined, 2);
    expect(s).toMatchObject({ phase: 'tumble', timer: TUMBLE, mishaps: 1, lastHit: 'solid' });
    const clock = s.clock;
    s = until(s, (x) => x.phase === 'running', undefined, 3);
    expect(s.clock - clock).toBe(TUMBLE);
    expect(s.body.ground).toBe(true);
    expect(length(s.body.v)).toBeCloseTo(6);
    for (const o of m.near(s.body.p[0], 3)) expect(distance(o, [s.body.p[0], s.body.p[1], s.body.p[2] + MIDDLE]).d).toBeGreaterThan(1);
  });
  it('find a free place everywhere on the way', () => {
    for (let x = 0; x < m.def.end; x += 9) for (const u of [-30, 0, 6]) expect(Math.abs(freeSpot(m, x, u))).toBeLessThanOrEqual(m.half(x) - 2);
  });
});
describe('a saved run', () => {
  it('goes on exactly where it was saved: on snow, in the air, under the glider and while tumbling', () => {
    let s = away();
    const seen = new Set<string>();
    for (let i = 0; i < 60 * 60; i++) {
      const kind = s.phase === 'tumble' ? 'tumble' : s.body.wing ? 'wing' : s.body.ground ? 'snow' : 'air';
      if (!seen.has(kind)) {
        seen.add(kind);
        const read = interpretSave(JSON.parse(JSON.stringify(createSave(game, 7, s))), game);
        expect(read.status).toBe('ok');
        if (read.status !== 'ok') return;
        expect(until(read.save.state, () => false, undefined, 2)).toEqual(until(s, () => false, undefined, 2));
      }
      s = step(s, IDLE);
    }
    expect(seen).toEqual(new Set(['snow', 'air', 'wing']));
  });
});
describe('runs saved before', () => {
  it('by version 1 go on where they were, on straight legs', () => {
    const s = until(away(), () => false, undefined, 6);
    const { legs: _l, swing: _w, ...body } = s.body;
    const save = { ...createSave(game, 7, s), stateVersion: 1, state: { ...s, v: 1, body } };
    const read = interpretSave(JSON.parse(JSON.stringify(save)), game);
    expect(read).toMatchObject({ status: 'ok', migrated: true, save: { state: { v: 3, level: 'even', rivals: [], clock: s.clock, body: { ...body, legs: 0, swing: 0 } } } });
    expect(interpretSave({ ...save, state: { v: 1 } }, game).status).toBe('corrupt');
  });
  it('and by version 2, which knew no races', () => {
    const s = until(away({ mode: 'journey' }), () => false, undefined, 6);
    const { level: _l, rivals: _r, ...old } = s;
    const save = { ...createSave(game, 7, s), stateVersion: 2, state: { ...old, v: 2 } };
    const read = interpretSave(JSON.parse(JSON.stringify(save)), game);
    expect(read).toMatchObject({ status: 'ok', migrated: true, save: { state: JSON.parse(JSON.stringify(s)) } });
    for (const state of [{ ...old, v: 1 }, { ...old, v: 2, mode: 'race' }, { ...old, v: 2, body: null }]) expect(interpretSave({ ...save, state }, game).status).toBe('corrupt');
  });
});
describe('states', () => {
  it('ended early are finished but not down', () => {
    const s = endRun(until(away(), () => false, undefined, 5));
    expect(s.phase).toBe('finished');
    expect(isDown(s)).toBe(false);
    expect(isValidState(s)).toBe(true);
  });
  it('of nonsense are refused', () => {
    const s = away();
    expect(isValidState(s)).toBe(true);
    expect(s.v).toBe(STATE_VERSION);
    expect(game.metadata.stateVersion).toBe(STATE_VERSION);
    const bad: unknown[] = [null, 3, {}, { ...s, v: 4 }, { ...s, level: 'x' }, { ...s, rivals: null }, { ...s, mode: 'race' }, { ...s, mountain: 'x' }, { ...s, gear: 'sled' }, { ...s, phase: 'x' }, { ...s, timer: -1 }, { ...s, clock: 0.5 }, { ...s, wish: 99 }, { ...s, lastHit: 'x' }, { ...s, landing: {} }, { ...s, lit: [5] }, { ...s, lit: 3 }, { ...s, body: null }, { ...s, body: { ...s.body, p: [1, 2] } }, { ...s, body: { ...s.body, v: [NaN, 0, 0] } }, { ...s, body: { ...s.body, wing: true, ground: true } }, { ...s, body: { ...s.body, legs: 2 } }, { ...s, body: { ...s.body, swing: 'x' } }, { ...s, clock: 9, lit: [5, 3] }];
    for (const b of bad) expect(isValidState(b), JSON.stringify(b)).toBe(false);
  });
  it('have light air that depends on seed and clock only', () => {
    expect(windAt({ seed: 5, clock: 100 })).toEqual(windAt({ seed: 5, clock: 100 }));
    expect(windAt({ seed: 6, clock: 100 })).not.toEqual(windAt({ seed: 5, clock: 100 }));
    expect(length(windAt({ seed: 5, clock: 1234 }))).toBeLessThan(1.2);
  });
});
