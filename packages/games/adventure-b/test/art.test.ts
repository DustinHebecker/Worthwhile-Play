// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { compile, initialState, step, type Action, type AdventureState } from '@wp/adventure-engine';
import { objectState, stationArt } from '../src/art';
import { ADVENTURE_B, DUCT, LAB } from '../src/structure';
import { BAY_WALK, DUCT_WALK, RING_WALK, WALKTHROUGH } from './walkthrough';

describe('adventure B art', () => {
  const c = compile(ADVENTURE_B);
  const s0 = initialState(c, 1);
  const play = (actions: readonly Action[], from: AdventureState = s0): AdventureState => actions.reduce((s, a) => step(c, s, a).state, from);
  const draw = (state: AdventureState, id = state.scene) => stationArt.render(c.scenes.get(id)!, state);
  const html = (state: AdventureState, id = state.scene) => draw(state, id).outerHTML;
  const inDuct = play(BAY_WALK);
  const inLab = play([...BAY_WALK, ...DUCT_WALK, ...RING_WALK]);

  it('draws every state of the golden walkthrough within the node budget, without text and with unique, prefixed ids', () => {
    let s = s0;
    const states = [s];
    for (const a of WALKTHROUGH) states.push((s = step(c, s, a).state));
    for (const st of states) {
      const el = draw(st);
      const n = el.querySelectorAll('*').length;
      expect(n, st.scene).toBeGreaterThan(40);
      expect(n, st.scene).toBeLessThan(400);
      expect(el.querySelector('text')).toBeNull();
      const ids = [...el.querySelectorAll('[id]')].map((e) => e.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const id of ids) expect(id).toMatch(/^advb-/);
    }
    expect(new Set(states.map((x) => x.scene))).toEqual(new Set(['bay', 'duct', 'ring', 'lab']));
  });

  it('draws nothing for an unknown scene', () => {
    expect(stationArt.render({ id: 'nowhere', region: 'station', hotspots: [] }, s0).childElementCount).toBe(0);
  });

  it('bay: the driver leaves the locker, the grille opens on the fan, the console shows the diamond once hold is unsealed', () => {
    const before = html(s0);
    expect(html({ ...s0, items: ['tuner', 'driver'] })).not.toBe(before);
    const open = { ...s0, flags: { 'grille-open': 1 } };
    expect(html(open)).not.toBe(before);
    expect(html({ ...open, flags: { ...open.flags, 'p-hold': 1 } })).not.toBe(html(open));
  });

  it('duct: each fan shows its gap where its state puts it; time objects come from the room in progress', () => {
    const gaps = (st: AdventureState) => [...draw(st).querySelectorAll('.advb-rotor')].map((e) => e.getAttribute('data-gap'));
    expect(objectState(inDuct, DUCT, 'fan-a')).toBe('top');
    expect(gaps(inDuct)).toEqual(['60', '0']);
    const waited = play([{ a: 'wait', beats: 2 }], inDuct);
    expect(objectState(waited, DUCT, 'fan-a')).toBe('open');
    expect(gaps(waited)).toEqual(['300', '180']);
  });

  it('duct: no mark of its own (the engine view draws the marks); a held fan gets a dashed clamp ring', () => {
    expect(draw(inDuct).querySelector('.advb-mark')).toBeNull();
    const held = play(DUCT_WALK.slice(0, 2), inDuct);
    expect(held.time?.room?.effects).toEqual({ 'fan-a': 'hold' });
    expect(draw(held).querySelector('.advb-mark')).toBeNull();
    expect(draw(held).querySelector('.advb-rotor-a ellipse[stroke-dasharray="34 16"]')).not.toBeNull();
    expect(draw(inDuct).querySelector('.advb-rotor-a ellipse[stroke-dasharray="34 16"]')).toBeNull();
    // The held fan keeps its gap while beats pass; the other turns on: the picture follows the states.
    const later = play([{ a: 'wait', beats: 2 }], held);
    const gaps = (st: AdventureState) => [...draw(st).querySelectorAll('.advb-rotor')].map((e) => e.getAttribute('data-gap'));
    expect(gaps(later)[1]).toBe(gaps(held)[1]);
    expect(html(later)).not.toBe(html(held));
  });

  it('duct: your light moves along the duct, and a push back shows the draft', () => {
    const at = (st: AdventureState) => draw(st).querySelector('.advb-you')?.getAttribute('data-at');
    expect(at(inDuct)).toBe('mouth');
    expect(at(play(DUCT_WALK.slice(0, 3), inDuct))).toBe('in-a');
    const pushed = play([{ a: 'wait', beats: 2 }, { a: 'use', hs: 'crawl' }], inDuct);
    expect(at(pushed)).toBe('pushed-a');
  });

  it('duct: without a room in progress (a fresh save) it draws the stage entry state', () => {
    const noRun = { ...inDuct, time: { stages: {}, room: null } };
    expect(objectState(noRun, DUCT, 'fan-b')).toBe('falling');
    expect(objectState(noRun, DUCT, 'nothing')).toBe('');
  });

  it('lab: the plate sinks under you, the clamp swings up, the core leaves the cradle, the shutter comes down step by step', () => {
    const state = (st: AdventureState, cls: string) => draw(st).querySelector(`.${cls}`)?.getAttribute('data-state');
    expect(state(inLab, 'advb-plate')).toBe('pressed');
    expect(state(inLab, 'advb-shutter')).toBe('open');
    const off = play([{ a: 'use', hs: 'plate' }], inLab);
    expect(state(off, 'advb-plate')).toBe('free');
    expect(state(off, 'advb-shutter')).toBe('lowering');
    const unclamped = play([{ a: 'use', hs: 'core' }], off);
    expect(draw(unclamped).querySelector('.advb-clamp')?.getAttribute('data-up')).toBe('1');
    expect(state(unclamped, 'advb-shutter')).toBe('low');
    const shut = play([{ a: 'take', hs: 'core' }], unclamped);
    expect(state(shut, 'advb-core')).toBe('carried');
    expect(state(shut, 'advb-shutter')).toBe('shut');
    const heights = [inLab, off, unclamped, shut].map((st) => draw(st).querySelector('.advb-shutter rect')?.getAttribute('height'));
    expect(new Set(heights).size).toBe(4);
    expect(objectState(shut, LAB, 'shutter')).toBe('shut');
  });

  it('lab: no mark of its own; a slowed shutter still shows its state by height', () => {
    const slowed = play([{ a: 'power', power: 'slow', obj: 'shutter' }], inLab);
    expect(draw(inLab).querySelector('.advb-mark')).toBeNull();
    expect(draw(slowed).querySelector('.advb-mark')).toBeNull();
    const off = play([{ a: 'use', hs: 'plate' }, { a: 'wait', beats: 4 }], slowed);
    const height = (st: AdventureState) => draw(st).querySelector('.advb-shutter rect')?.getAttribute('height');
    expect(height(off)).not.toBe(height(inLab));
  });

  it('ring: the card leaves the jacket, then sits in the dock; the core rests in the dock at the end', () => {
    const atRing = play([...BAY_WALK, ...DUCT_WALK]);
    const before = html(atRing);
    const taken = play(RING_WALK.slice(0, 4), atRing);
    expect(html(taken)).not.toBe(before);
    const docked = play(RING_WALK.slice(4, 5), taken);
    expect(html(docked)).not.toBe(html(taken));
    const end = play(WALKTHROUGH);
    expect(html(end, 'ring')).not.toBe(html(docked));
  });

  it('uses no randomness', () => {
    const src = readFileSync(join(__dirname, '../src/art.ts'), 'utf8');
    expect(src).not.toMatch(/Math\.random/);
  });
});
