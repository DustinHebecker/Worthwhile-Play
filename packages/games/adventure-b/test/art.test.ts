// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { compile, initialState, step, type Action, type AdventureState } from '@wp/adventure-engine';
import { objectState, stationArt } from '../src/art';
import { CIRCLE, QUARRY, RIVER } from '../src/bronze';
import { ADVENTURE_B, DUCT, LAB } from '../src/structure';
import { BAY_WALK, CHAPTER_1_WALK, CIRCLE_WALK, DUCT_WALK, HILL_WALK, QUARRY_WALK, RING_WALK, RIVER_WALK, WALKTHROUGH } from './walkthrough';

const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);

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
    expect(new Set(states.map((x) => x.scene))).toEqual(new Set(['bay', 'duct', 'ring', 'lab', 'hill', 'quarry', 'river', 'circle']));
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
    for (const f of ['art.ts', 'art-bronze.ts']) expect(readFileSync(join(__dirname, '../src', f), 'utf8')).not.toMatch(/Math\.random/);
  });

  // ── Chapter 2: the Bronze-Age site ──────────────────────────────────────────────────────────────

  const atHill = play(CHAPTER_1_WALK);
  const afterHill = play(HILL_WALK, atHill);
  const inQuarry = play(QUARRY_WALK.slice(0, 1), afterHill);
  const inRiver = play([...QUARRY_WALK, ...RIVER_WALK.slice(0, 1)], afterHill);
  const inCircle = play([...QUARRY_WALK, ...RIVER_WALK, ...CIRCLE_WALK.slice(0, 1)], afterHill);
  const at = (st: AdventureState, cls: string) => draw(st).querySelector(`.${cls}`)?.getAttribute('data-state');

  it('hill: the lifting frame stands on the crest once the beam is up, the packing stones once they are fetched', () => {
    expect(draw(atHill).querySelector('.advb-hill-frame')).toBeNull();
    expect(draw(atHill).querySelector('.advb-hill-packers')).toBeNull();
    const back = play([...QUARRY_WALK, ...RIVER_WALK], afterHill);
    expect(back.scene).toBe('hill');
    expect(draw(back).querySelector('.advb-hill-frame')).not.toBeNull();
    expect(draw(back).querySelector('.advb-hill-packers')).not.toBeNull();
  });

  it('quarry: the slab moves from the brink across the crack and breaks in it; the rope goes loose; your place follows', () => {
    expect([at(inQuarry, 'advb-slab'), at(inQuarry, 'advb-rope')]).toEqual(['brink', 'tied']);
    const freed = play([{ a: 'use', hs: 'stake' }], inQuarry);
    expect([at(freed, 'advb-slab'), at(freed, 'advb-rope')]).toEqual(['across', 'free']);
    const down = play([{ a: 'use', hs: 'slope' }], freed);
    expect(at(down, 'advb-slab')).toBe('cracked');
    expect(draw(down).querySelector('.advb-you')?.getAttribute('data-at')).toBe('foot');
    const shapes = [inQuarry, freed, down].map((st) => draw(st).querySelector('.advb-slab path')?.getAttribute('d'));
    expect(new Set(shapes).size).toBe(3);
    expect(objectState(down, QUARRY, 'slab')).toBe('cracked');
  });

  it('river: the raft drifts along the river and breaks on the rocks; the beam lies on the bank, rides on the raft, comes ashore', () => {
    const states = [inRiver, ...range(5).map((n) => play([{ a: 'wait', beats: n + 1 }], inRiver))];
    expect(states.map((st) => at(st, 'advb-raft'))).toEqual(['landing', 'midstream', 'bend', 'rapids', 'broken', 'broken']);
    expect(at(inRiver, 'advb-beam')).toBe('bank');
    const loaded = play([{ a: 'wait', beats: 2 }, { a: 'use', hs: 'beam' }], inRiver);
    expect(draw(loaded).querySelector('.advb-raft .advb-beam')?.getAttribute('data-state')).toBe('loaded');
    expect(objectState(loaded, RIVER, 'beam')).toBe('loaded');
    // Without a room in progress (the stage solved) it draws the entry state.
    expect(objectState({ ...loaded, time: { stages: {}, room: null } }, RIVER, 'raft')).toBe('landing');
  });

  it('circle: the boulder rolls along its groove, the stone stands, a held stone gets a dashed brace, the pit fills and packs', () => {
    expect([at(inCircle, 'advb-rammer'), at(inCircle, 'advb-stone'), at(inCircle, 'advb-pit'), at(inCircle, 'advb-chock')]).toEqual(['chocked', 'lying', 'open', 'in']);
    const up = play(CIRCLE_WALK.slice(1, 3), inCircle);
    expect([at(up, 'advb-rammer'), at(up, 'advb-stone'), at(up, 'advb-chock')]).toEqual(['taut', 'upright', 'out']);
    expect(draw(up).querySelector('.advb-brace')).toBeNull();
    const held = play(CIRCLE_WALK.slice(3, 4), up);
    expect(draw(held).querySelector('.advb-brace')).not.toBeNull();
    expect(at(held, 'advb-rammer')).toBe('below');
    const filled = play(CIRCLE_WALK.slice(4, 5), held);
    expect(at(filled, 'advb-pit')).toBe('filled');
    const leaning = play([{ a: 'wait', beats: 1 }], up);
    const down = play([{ a: 'wait', beats: 1 }], leaning);
    expect([at(leaning, 'advb-stone'), at(down, 'advb-stone')]).toEqual(['leaning', 'down']);
    const outlines = [inCircle, up, leaning, down].map((st) => draw(st).querySelector('.advb-stone path')?.getAttribute('d'));
    expect(new Set(outlines).size).toBe(4);
    expect(objectState(down, CIRCLE, 'stone')).toBe('down');
    // No mark of its own (the engine view draws marks).
    expect(draw(held).querySelector('.advb-mark')).toBeNull();
  });

  it('draws every chapter-2 room state within the node budget', () => {
    const extra = [inQuarry, inRiver, inCircle, play(CIRCLE_WALK.slice(1, 5), inCircle), play([{ a: 'wait', beats: 5 }], inRiver)];
    for (const st of extra) {
      const n = draw(st).querySelectorAll('*').length;
      expect(n, st.scene).toBeGreaterThan(40);
      expect(n, st.scene).toBeLessThan(400);
    }
  });
});
