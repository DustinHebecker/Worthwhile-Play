// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { compile, initialState, step, type Action, type AdventureState } from '@wp/adventure-engine';
import { objectState, stationArt } from '../src/art';
import { CIRCLE, QUARRY, RIVER } from '../src/bronze';
import { CIRCLE_LATE, QUARRY_LATE, RIVER_LATE } from '../src/bronze-late';
import { FAR_GARDEN, FAR_HEART, FAR_RING } from '../src/far';
import { HYDRO, RELAY, SPUR } from '../src/trail';
import { LAST_RUN, RETUNE } from '../src/finale';
import { IN_STEP, SPLICE, THREE_RINGS } from '../src/joint';
import { TWIN_DOORS, TWIN_LAB, TWIN_TANK } from '../src/layers';
import { HOIST, RAISE, WEDGE } from '../src/founding';
import { LATE_LOCK, LATE_WALL, LATE_YARD } from '../src/harbour-late';
import { LOCK, WALL, YARD } from '../src/harbour';
import { NIGHT_DUCT, NIGHT_LAB, NIGHT_RIG } from '../src/night';
import { LIFT, SHEAR, STORES } from '../src/now';
import { ADVENTURE_B, DUCT, LAB } from '../src/structure';
import {
  ANCHOR_WALK,
  BAY_NOW_WALK,
  BAY_WALK,
  CHAPTER_1_WALK,
  CHAPTER_2_WALK,
  CHAPTER_3_WALK,
  CHAPTER_4_WALK,
  CHAPTER_5_WALK,
  CHAPTER_6_WALK,
  CHAPTER_7_WALK,
  CHAPTER_8_WALK,
  FAR_BAY_WALK,
  FAR_GARDEN_WALK,
  FAR_HEART_WALK,
  FAR_ILO_WALK,
  FAR_RING_WALK,
  FAR_WHY_WALK,
  CIRCLE_LATE_WALK,
  HYDRO_WALK,
  KEEL_CRADLE_WALK,
  KEEL_END_WALK,
  KEEL_NODE_WALK,
  KEEL_WALK,
  RELAY_WALK,
  SPUR_WALK,
  HILL_LATE_WALK,
  QUARRY_LATE_WALK,
  RIVER_LATE_WALK,
  CIRCLE_WALK,
  DUCT_WALK,
  FOUND_SPINE_WALK,
  GUN_WALK,
  HILL_WALK,
  HOIST_WALK,
  LATE_LOCK_WALK,
  LATE_LOG_WALK,
  LATE_QUAY_WALK,
  LATE_WALL_WALK,
  LATE_YARD_WALK,
  LIFT_WALK,
  LOCK_WALK,
  NIGHT_BAY_WALK,
  NIGHT_CHIEF_WALK,
  NIGHT_DUCT_WALK,
  NIGHT_LAB_WALK,
  NIGHT_RIG_WALK,
  NIGHT_RING_WALK,
  QUARRY_WALK,
  QUAY_WALK,
  RAISE_WALK,
  RING_WALK,
  RIVER_WALK,
  SHEAR_WALK,
  STORES_WALK,
  WALKTHROUGH,
  WALL_WALK,
  WEDGE_WALK,
  WORKSHOP_WALK,
  YARD_WALK,
  chapters
} from './walkthrough';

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
      expect(n, st.scene).toBeGreaterThan(30);
      expect(n, st.scene).toBeLessThan(400);
      expect(el.querySelector('text')).toBeNull();
      const ids = [...el.querySelectorAll('[id]')].map((e) => e.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const id of ids) expect(id).toMatch(/^advb-/);
    }
    expect(new Set(states.map((x) => x.scene))).toEqual(
      new Set(['bay', 'duct', 'ring', 'lab', 'hill', 'quarry', 'river', 'circle', 'quay', 'yard', 'lock', 'wall', 'spine', 'stores', 'lift', 'shear', 'night-bay', 'night-duct', 'night-ring', 'night-lab', 'night-rig', 'found-spine', 'workshop', 'hoist', 'raise', 'wedge', 'late-quay', 'late-wall', 'late-yard', 'late-lock', 'hill-late', 'quarry-late', 'river-late', 'circle-late', 'keel', 'spur', 'hydro', 'relay', 'far-bay', 'far-garden', 'far-ring', 'far-heart', 'seam', 'twin-lab', 'twin-tank', 'twin-doors', 'joint', 'in-step', 'three-rings', 'splice', 'last-bay', 'retune', 'last-run'])
    );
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

  it('ring: the card leaves the jacket (the jacket stays), then sits in the dock; the core rests in the dock at the end', () => {
    const atRing = play([...BAY_WALK, ...DUCT_WALK]);
    const before = html(atRing);
    // The story beats (window, board, Ilo, recorder) change nothing in the picture; taking the card does.
    const listened = play(RING_WALK.slice(0, 10), atRing);
    expect(html(listened)).toBe(before);
    const taken = play(RING_WALK.slice(10, 11), listened);
    expect(html(taken)).not.toBe(before);
    const docked = play(RING_WALK.slice(11, 14), taken);
    expect(html(docked)).not.toBe(html(taken));
    const end = play(WALKTHROUGH);
    expect(html(end, 'ring')).not.toBe(html(docked));
  });

  it('uses no randomness', () => {
    for (const f of ['art.ts', 'art-bronze.ts', 'art-harbour.ts', 'art-now.ts']) expect(readFileSync(join(__dirname, '../src', f), 'utf8')).not.toMatch(/Math\.random/);
  });

  // ── Chapter 2: the Bronze-Age site ──────────────────────────────────────────────────────────────

  const atHill = play(CHAPTER_1_WALK);
  const afterHill = play(HILL_WALK, atHill);
  const inQuarry = play(QUARRY_WALK.slice(0, 1), afterHill);
  const inRiver = play([...QUARRY_WALK, ...RIVER_WALK.slice(0, 1)], afterHill);
  const inCircle = play([...QUARRY_WALK, ...RIVER_WALK, ...CIRCLE_WALK.slice(0, 1)], afterHill);
  const at = (st: AdventureState, cls: string, id = st.scene) => draw(st, id).querySelector(`.${cls}`)?.getAttribute('data-state');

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

  // ── Chapter 3: the harbour town ─────────────────────────────────────────────────────────────────

  const atQuay = play([...CHAPTER_1_WALK, ...CHAPTER_2_WALK]);
  const afterQuay = play(QUAY_WALK, atQuay);
  const inYard = play(YARD_WALK.slice(0, 1), afterQuay);
  const inLock = play([...YARD_WALK, ...LOCK_WALK.slice(0, 1)], afterQuay);
  const inWall = play([...YARD_WALK, ...LOCK_WALK, ...GUN_WALK, ...WALL_WALK.slice(0, 1)], afterQuay);

  it('quay: the spyglass leaves the belt of the harbour master while it is lent; the brig leaves the basin once through the lock', () => {
    expect(draw(atQuay).querySelector('.advb-spyglass')).not.toBeNull();
    expect(draw(play(QUAY_WALK.slice(0, 5), atQuay)).querySelector('.advb-spyglass')).toBeNull();
    expect(draw(afterQuay).querySelector('.advb-spyglass')).not.toBeNull();
    expect(draw(afterQuay).querySelector('.advb-quay-brig')).not.toBeNull();
    const through = play([...YARD_WALK, ...LOCK_WALK], afterQuay);
    expect(through.scene).toBe('quay');
    expect(draw(through).querySelector('.advb-quay-brig')).toBeNull();
    expect(draw(through).querySelector('.advb-quay-brig-out')).not.toBeNull();
    expect(draw(through).querySelector('.advb-quay-outer')?.getAttribute('data-high')).toBe('1');
  });

  it('yard: the crate falls from the hook to the quay, the arm turns away, swinging, across; the cask goes into the crate and aboard', () => {
    expect([at(inYard, 'advb-crate'), at(inYard, 'advb-arm'), at(inYard, 'advb-cask')]).toEqual(['hook', 'away', 'quay']);
    const falling = play([{ a: 'wait', beats: 1 }], inYard);
    const ground = play([{ a: 'wait', beats: 1 }], falling);
    expect([at(falling, 'advb-crate'), at(ground, 'advb-crate')]).toEqual(['falling', 'ground']);
    const crates = [inYard, falling, ground].map((st) => draw(st).querySelector('.advb-crate rect')?.getAttribute('y'));
    expect(new Set(crates).size).toBe(3);
    const loaded = play([{ a: 'use', hs: 'cask' }], ground);
    expect(draw(loaded).querySelector('.advb-crate .advb-cask')?.getAttribute('data-state')).toBe('crate');
    expect(at(loaded, 'advb-arm')).toBe('swinging');
    const across = play([{ a: 'wait', beats: 1 }], loaded);
    expect(at(across, 'advb-arm')).toBe('across');
    const arms = [inYard, loaded, across].map((st) => draw(st).querySelector('.advb-arm path')?.getAttribute('d'));
    expect(new Set(arms).size).toBe(3);
    // A held arm gets a dashed brace ring; no mark of its own (the engine view draws marks).
    const held = play(YARD_WALK.slice(1, 2), inYard);
    expect(draw(held).querySelector('.advb-brace')).not.toBeNull();
    expect(draw(inYard).querySelector('.advb-brace')).toBeNull();
    expect(draw(held).querySelector('.advb-mark')).toBeNull();
    expect(objectState(across, YARD, 'cask')).toBe('crate');
  });

  it('lock: the height of the tide follows its state, the gates shut or swing back, the brig moves along the lock', () => {
    // Every step of the walkthrough while the room runs (the last heave leaves it).
    const tides = [inLock, ...LOCK_WALK.slice(1, -1).map((_, i) => play(LOCK_WALK.slice(1, i + 2), inLock))];
    const heights = tides.map((st) => draw(st).querySelector('.advb-tide rect')?.getAttribute('y'));
    expect(new Set(tides.map((st) => at(st, 'advb-tide')))).toEqual(new Set(['low', 'flooding', 'rising', 'level']));
    expect(new Set(heights).size).toBe(4);
    const open = play(LOCK_WALK.slice(1, 7), inLock);
    expect([at(inLock, 'advb-gate'), at(open, 'advb-gate')]).toEqual(['shut', 'open']);
    expect(draw(open).querySelector('.advb-gate path')?.getAttribute('d')).not.toBe(draw(inLock).querySelector('.advb-gate path')?.getAttribute('d'));
    const brigs = [6, 7, 8].map((n) => play(LOCK_WALK.slice(1, n + 1), inLock));
    expect(brigs.map((st) => at(st, 'advb-brig'))).toEqual(['basin', 'in-gate', 'through']);
    const high = play([{ a: 'power', power: 'hasten', obj: 'tide' }, { a: 'wait', beats: 2 }], inLock);
    expect(at(high, 'advb-tide')).toBe('high');
    expect(objectState(high, LOCK, 'tide')).toBe('high');
  });

  it('wall: the fuse shortens and fires, the fog thins and clears off the marks, the brig sails or turns back; the end shows her sailing', () => {
    expect([at(inWall, 'advb-fuse'), at(inWall, 'advb-fog'), at(inWall, 'advb-ship')]).toEqual(['long', 'thick', 'waiting']);
    const thinning = play(WALL_WALK.slice(1, 2), inWall);
    expect([at(thinning, 'advb-fuse'), at(thinning, 'advb-fog')]).toEqual(['short', 'thinning']);
    const clearing = play(WALL_WALK.slice(2, 3), thinning);
    expect(at(clearing, 'advb-fog')).toBe('clearing');
    const fogs = [inWall, thinning, clearing].map((st) => draw(st).querySelector('.advb-fog path')?.getAttribute('d'));
    expect(new Set(fogs).size).toBe(3);
    const back = play([{ a: 'power', power: 'hasten', obj: 'fog' }, { a: 'wait', beats: 1 }], inWall);
    expect([at(back, 'advb-ship'), at(back, 'advb-fuse')]).toEqual(['back', 'fired']);
    expect(draw(back).querySelector('.advb-smoke')).not.toBeNull();
    const held = play([{ a: 'power', power: 'hold', obj: 'fuse' }], inWall);
    expect(draw(held).querySelector('.advb-fuse .advb-brace')).not.toBeNull();
    // The last beat: the gun fires over a clear bar and the brig sails (then the fold carries the technician on).
    const last = play(WALL_WALK.slice(1, -1), inWall);
    const run = last.time?.room;
    const sailing: AdventureState = { ...last, time: { stages: last.time?.stages ?? {}, room: run ? { ...run, objects: { ...run.objects, ship: 2, fog: 24, fuse: 4 } } : null } };
    expect([at(sailing, 'advb-ship'), at(sailing, 'advb-fog'), at(sailing, 'advb-fuse')]).toEqual(['sailing', 'clear', 'fired']);
    expect(draw(sailing).querySelector('.advb-fog path')).toBeNull();
    expect(play(WALL_WALK.slice(1), inWall).scene).toBe('bay');
    expect(objectState(inWall, WALL, 'fog')).toBe('thick');
  });

  it('draws every chapter-3 state within the budget of the chapter-2 art (at most 70 elements)', () => {
    const extra = [atQuay, afterQuay, inYard, inLock, inWall, play(YARD_WALK.slice(1, 4), inYard), play(LOCK_WALK.slice(1, 8), inLock), play(WALL_WALK.slice(1, -1), inWall)];
    for (const st of extra) {
      const n = draw(st).querySelectorAll('*').length;
      expect(n, st.scene).toBeGreaterThan(30);
      expect(n, st.scene).toBeLessThanOrEqual(70);
    }
  });

  // ── Chapter 4: the station now, changed ─────────────────────────────────────────────────────────

  const atBay = play([...CHAPTER_1_WALK, ...CHAPTER_2_WALK, ...CHAPTER_3_WALK]);
  const atSpine = play(BAY_NOW_WALK, atBay);
  const inStores = play(STORES_WALK.slice(0, 1), atSpine);
  const inLift = play([...STORES_WALK, ...LIFT_WALK.slice(0, 1)], atSpine);
  const afterLift = play([...STORES_WALK, ...LIFT_WALK], atSpine);
  const inShear = play([...ANCHOR_WALK, ...SHEAR_WALK.slice(0, 1)], afterLift);

  it('bay, changed: every light burns, the ghost of the fold is gone, the bulkhead stands open, the log shows the charter', () => {
    const before = play(CHAPTER_1_WALK.slice(0, -1));
    expect(draw(before, 'bay').querySelector('.advb-bulkhead')?.getAttribute('data-open')).toBe('0');
    expect(draw(atBay).querySelector('.advb-bulkhead')?.getAttribute('data-open')).toBe('1');
    expect(draw(atBay).querySelector('.advb-charter')).not.toBeNull();
    expect(draw(before, 'bay').querySelector('.advb-charter')).toBeNull();
    expect(html(atBay)).not.toBe(html({ ...atBay, flags: { ...atBay.flags, 'brig-sailed': 0 } }));
  });

  it('spine: the stores door opens once the resin is fetched, the cage comes level once braked, the ninth pylon glows with the third slot', () => {
    const door = (st: AdventureState) => draw(st, 'spine').querySelector('.advb-stores-door')?.getAttribute('data-open');
    const cage = (st: AdventureState) => draw(st, 'spine').querySelector('.advb-spine-cage')?.getAttribute('data-braked');
    const ninth = (st: AdventureState) => draw(st, 'spine').querySelector('.advb-ninth')?.getAttribute('data-third');
    expect([door(atSpine), cage(atSpine), ninth(atSpine)]).toEqual(['0', '0', '0']);
    expect(door(play(STORES_WALK, atSpine))).toBe('1');
    expect(cage(afterLift)).toBe('1');
    expect(ninth(play(ANCHOR_WALK, afterLift))).toBe('1');
  });

  it('stores: the trolley moves along its rail (a held one gets a dashed brace), the canister along the belt, onto the hook and up; the hopper shuts', () => {
    expect([at(inStores, 'advb-trolley'), at(inStores, 'advb-canister'), at(inStores, 'advb-hook')]).toEqual(['over', 'rack', 'up']);
    const trolleys = [0, 1, 2, 3].map((n) => play([{ a: 'wait', beats: 1 }], n === 0 ? inStores : play([{ a: 'wait', beats: n }], inStores)));
    expect(new Set(trolleys.map((st) => at(st, 'advb-trolley'))).size).toBe(4);
    expect(new Set(trolleys.map((st) => draw(st).querySelector('.advb-trolley')?.getAttribute('transform') + (draw(st).querySelector('.advb-hook')?.getAttribute('transform') ?? ''))).size).toBe(4);
    const walk = [inStores, ...STORES_WALK.slice(1, -1).map((_, i) => play(STORES_WALK.slice(1, i + 2), inStores))];
    expect(new Set(walk.map((st) => at(st, 'advb-canister')))).toEqual(new Set(['rack', 'belt', 'under', 'hooked']));
    expect(draw(walk[1] as AdventureState).querySelector('.advb-brace')).not.toBeNull();
    expect(draw(inStores).querySelector('.advb-brace')).toBeNull();
    const lifted = play(STORES_WALK.slice(1, -1), inStores);
    const run = lifted.time?.room;
    const up: AdventureState = { ...lifted, time: { stages: lifted.time?.stages ?? {}, room: run ? { ...run, objects: { ...run.objects, canister: 12 } } : null } };
    expect(at(up, 'advb-canister')).toBe('lifted');
    const lost = play([{ a: 'wait', beats: 4 }], inStores);
    expect([at(lost, 'advb-canister'), draw(lost).querySelector('.advb-hopper')?.getAttribute('data-shut')]).toEqual(['hopper', '1']);
    expect(objectState(inStores, STORES, 'canister')).toBe('rack');
  });

  it('lift: the cage sinks down the shaft (held, it gets a brace); the resin in the brake shoe is a wet bead, tacky, a hard block, crumbs', () => {
    const cages = [inLift, play([{ a: 'wait', beats: 1 }], inLift), play([{ a: 'wait', beats: 2 }], inLift)];
    expect(cages.map((st) => at(st, 'advb-cage'))).toEqual(['landing', 'sinking', 'foot']);
    expect(new Set(cages.map((st) => draw(st).querySelector('.advb-cage')?.getAttribute('transform'))).size).toBe(3);
    const held = play(LIFT_WALK.slice(1, 2), inLift);
    expect(draw(held).querySelector('.advb-brace')).not.toBeNull();
    const poured = play(LIFT_WALK.slice(1, 3), inLift);
    const tacky = play(LIFT_WALK.slice(1, 4), inLift);
    const crumbled = play([{ a: 'useItem', item: 'resin', hs: 'rail' }, { a: 'power', power: 'hasten', obj: 'resin' }, { a: 'wait', beats: 2 }], inLift);
    const hard = play([{ a: 'release', obj: 'resin' }, { a: 'power', power: 'rewind', obj: 'resin', k: 1 }], crumbled);
    const resins = [inLift, poured, tacky, hard, crumbled];
    expect(resins.map((st) => at(st, 'advb-resin'))).toEqual(['none', 'wet', 'tacky', 'hard', 'crumbled']);
    expect(new Set(resins.map((st) => draw(st).querySelector('.advb-resin')?.innerHTML)).size).toBe(5);
    expect(objectState(inLift, LIFT, 'resin')).toBe('none');
  });

  it('shear core: the port turns round the ring (held, a brace), the cell fills bar by bar, the shield comes down, you go through', () => {
    const ports = [0, 1, 2, 3].map((n) => (n === 0 ? inShear : play([{ a: 'wait', beats: n }], inShear)));
    expect(ports.map((st) => at(st, 'advb-port-ring'))).toEqual(['aligned', 'turning', 'away', 'returning']);
    expect(new Set(ports.map((st) => draw(st).querySelector('.advb-port-ring path')?.getAttribute('d'))).size).toBe(4);
    const shields = [0, 2, 3, 5].map((n) => (n === 0 ? inShear : play([{ a: 'wait', beats: n }], inShear)));
    expect(shields.map((st) => at(st, 'advb-shield'))).toEqual(['open', 'lowering', 'low', 'shut']);
    expect(new Set(shields.map((st) => draw(st).querySelector('.advb-shield rect')?.getAttribute('y'))).size).toBe(4);
    const walk = [inShear, ...SHEAR_WALK.slice(1, -1).map((_, i) => play(SHEAR_WALK.slice(1, i + 2), inShear))];
    expect(new Set(walk.map((st) => at(st, 'advb-cell')))).toEqual(new Set(['flat', 'low', 'full']));
    expect(draw(walk[1] as AdventureState).querySelector('.advb-brace')).not.toBeNull();
    expect(at(walk.at(-1) as AdventureState, 'advb-tech')).toBe('port');
    const end = play(SHEAR_WALK.slice(1), inShear);
    // Solved, the core shows its finished state (the story has moved on to the calibration night).
    expect(end.scene).toBe('night-bay');
    expect(draw(end, 'shear').querySelector('.advb-tech')?.getAttribute('data-state')).toBe('through');
    expect(objectState(inShear, SHEAR, 'cell')).toBe('flat');
  });

  it('draws every chapter-4 state within the budget of the chapter-2 and -3 art (at most 70 elements)', () => {
    const extra = [atSpine, inStores, inLift, inShear, play(STORES_WALK.slice(1, 5), inStores), play(LIFT_WALK.slice(1, 4), inLift), play(SHEAR_WALK.slice(1, 5), inShear), play(SHEAR_WALK.slice(1), inShear)];
    for (const st of extra) {
      const n = draw(st).querySelectorAll('*').length;
      expect(n, st.scene).toBeGreaterThan(30);
      expect(n, st.scene).toBeLessThanOrEqual(70);
    }
  });
  // ── Chapter 5: the calibration night ────────────────────────────────────────────────────────────

  const atNight = play(CHAPTER_4_WALK, atBay);
  const inNightDuct = play(NIGHT_BAY_WALK, atNight);
  const atNightRing = play(NIGHT_DUCT_WALK, inNightDuct);
  const inNightLab = play(NIGHT_RING_WALK, atNightRing);
  const afterNightLab = play(NIGHT_LAB_WALK, inNightLab);
  const inNightRig = play(NIGHT_CHIEF_WALK, afterNightLab);

  it('the bay that night: whole and lit, the interlock lamp lit, the grille open with its screws in a row; the rig hatch opens for you', () => {
    const bay = draw(atNight);
    expect(bay.querySelector('.advb-interlock-lamp')?.getAttribute('data-lit')).toBe('1');
    expect(bay.querySelector('.advb-screws')).not.toBeNull();
    expect(bay.querySelector('.advb-night-clock')).not.toBeNull();
    const hatch = (st: AdventureState) => draw(st, 'night-bay').querySelector('.advb-rig-hatch')?.getAttribute('data-open');
    expect(hatch(atNight)).toBe('0');
    expect(hatch(inNightRig)).toBe('1');
  });

  it('duct that night: the fan’s gap turns (held, a brace); the brass cap rolls to the grate and drops, then is in your hand; your light moves', () => {
    const fans = [0, 1, 2, 3].map((n) => (n === 0 ? inNightDuct : play([{ a: 'wait', beats: n }], inNightDuct)));
    expect(fans.map((st) => at(st, 'advb-night-fan'))).toEqual(['top', 'falling', 'open', 'rising']);
    expect(new Set(fans.map((st) => draw(st).querySelector('.advb-night-fan')?.getAttribute('data-gap'))).size).toBe(4);
    expect(fans.slice(0, 3).map((st) => at(st, 'advb-lens'))).toEqual(['floor', 'rolling', 'grate']);
    expect(new Set(fans.slice(0, 3).map((st) => draw(st).querySelector('.advb-lens')?.innerHTML)).size).toBe(3);
    const held = play(NIGHT_DUCT_WALK.slice(0, 2), inNightDuct);
    expect(draw(held).querySelector('.advb-brace')).not.toBeNull();
    expect(draw(inNightDuct).querySelector('.advb-brace')).toBeNull();
    const past = play(NIGHT_DUCT_WALK.slice(0, 4), inNightDuct);
    expect(draw(past).querySelector('.advb-you')?.getAttribute('data-at')).toBe('past');
    const taken = play(NIGHT_DUCT_WALK, inNightDuct);
    expect(draw(taken, 'night-duct').querySelector('.advb-lens')?.getAttribute('data-state')).toBe('taken');
    expect(objectState(inNightDuct, NIGHT_DUCT, 'lens')).toBe('floor');
  });

  it('ring that night: the stars and your late reflection; the lab door’s port shows the shutter down once you are back', () => {
    expect(draw(atNightRing).querySelector('.advb-reflection')).not.toBeNull();
    expect(draw(atNightRing).querySelector('.advb-lab-shut')).toBeNull();
    expect(draw(afterNightLab).querySelector('.advb-lab-shut')).not.toBeNull();
  });

  it('lab that night: the frost on the cover thaws crystal by crystal, the cover is lifted off the key, the key leaves, the shutter comes down', () => {
    const frosts = [inNightLab, play(NIGHT_LAB_WALK.slice(0, 1), inNightLab), play(NIGHT_LAB_WALK.slice(0, 2), inNightLab)];
    expect(frosts.map((st) => at(st, 'advb-frost'))).toEqual(['iced', 'thawing', 'clear']);
    expect(new Set(frosts.map((st) => draw(st).querySelector('.advb-frost')?.innerHTML)).size).toBe(3);
    const keys = [frosts[2] as AdventureState, play(NIGHT_LAB_WALK.slice(0, 3), inNightLab), play(NIGHT_LAB_WALK.slice(0, 4), inNightLab)];
    expect(keys.map((st) => at(st, 'advb-spare-key'))).toEqual(['covered', 'bared', 'carried']);
    expect(draw(keys[0] as AdventureState).querySelector('.advb-frost path')?.getAttribute('d')).not.toBe(draw(keys[1] as AdventureState).querySelector('.advb-frost path')?.getAttribute('d'));
    const shutters = [0, 1, 2, 3].map((n) => (n === 0 ? inNightLab : play([{ a: 'wait', beats: n }], inNightLab)));
    expect(shutters.map((st) => at(st, 'advb-night-shutter'))).toEqual(['open', 'lowering', 'low', 'shut']);
    expect(new Set(shutters.map((st) => draw(st).querySelector('.advb-night-shutter rect')?.getAttribute('height'))).size).toBe(4);
    expect(objectState(inNightLab, NIGHT_LAB, 'frost')).toBe('iced');
  });

  it('inside the rig: the gap turns (held, a brace), the vent puffs, the frost leaves the glass from the top; solved, the switch has flipped', () => {
    const rings = [inNightRig, play([{ a: 'wait', beats: 1 }], inNightRig)];
    expect(rings.map((st) => at(st, 'advb-inner'))).toEqual(['aligned', 'away']);
    expect(new Set(rings.map((st) => draw(st).querySelector('.advb-inner path')?.getAttribute('d'))).size).toBe(2);
    expect(draw(play(NIGHT_RIG_WALK.slice(0, 1), inNightRig)).querySelector('.advb-brace')).not.toBeNull();
    const vents = [0, 1, 2].map((n) => (n === 0 ? inNightRig : play([{ a: 'wait', beats: n }], inNightRig)));
    expect(vents.map((st) => at(st, 'advb-vent'))).toEqual(['still', 'filling', 'puff']);
    expect(new Set(vents.map((st) => draw(st).querySelector('.advb-vent')?.innerHTML)).size).toBe(3);
    const glasses = [3, 4, 5, 6].map((n) => play(NIGHT_RIG_WALK.slice(0, 4).concat(n > 4 ? [{ a: 'wait', beats: n - 4 }] : []), inNightRig));
    expect([inNightRig, ...glasses.slice(1)].map((st) => at(st, 'advb-glass'))).toEqual(['frosted', 'misted', 'thin', 'thinner']);
    expect(new Set([inNightRig, ...glasses.slice(1)].map((st) => draw(st).querySelector('.advb-glass rect')?.getAttribute('height'))).size).toBe(4);
    const end = play(NIGHT_RIG_WALK, inNightRig);
    expect(end.scene).toBe('found-spine');
    expect([at(end, 'advb-glass', 'night-rig'), draw(end, 'night-rig').querySelector('.advb-switch')?.getAttribute('data-flipped')]).toEqual(['clear', '1']);
    expect(draw(inNightRig).querySelector('.advb-switch-mark')).toBeNull();
    expect(objectState(inNightRig, NIGHT_RIG, 'glass')).toBe('frosted');
  });

  it('draws every chapter-5 state within the budget of the chapter-2 to -4 art (at most 70 elements)', () => {
    const extra = [atNight, inNightDuct, atNightRing, inNightLab, inNightRig, play(NIGHT_DUCT_WALK.slice(0, 4), inNightDuct), play(NIGHT_LAB_WALK.slice(0, 3), inNightLab), play(NIGHT_RIG_WALK.slice(0, 4), inNightRig), play(NIGHT_RIG_WALK, inNightRig)];
    for (const st of extra) {
      const n = draw(st).querySelectorAll('*').length;
      expect(n, st.scene).toBeGreaterThan(30);
      expect(n, st.scene).toBeLessThanOrEqual(70);
    }
  });

  // ── Chapter 6: the founding ─────────────────────────────────────────────────────────────────────

  const atFounding = play(CHAPTER_5_WALK, atNight);
  const inWorkshop = play(FOUND_SPINE_WALK, atFounding);
  const inHoist = play(WORKSHOP_WALK, inWorkshop);
  const afterHoist = play(HOIST_WALK, inHoist);
  const inRaise = play(RAISE_WALK.slice(0, 1), afterHoist);
  const afterRaise = play(RAISE_WALK.slice(1), inRaise);
  const inWedge = play(WEDGE_WALK.slice(0, 1), afterRaise);

  it('the spine being built: eight pylons and the ninth hanging open, then cored, then standing; the workshop door opens once told', () => {
    const ninth = (st: AdventureState) => draw(st, 'found-spine').querySelector('.advb-ninth')?.getAttribute('data-state');
    expect([ninth(atFounding), ninth(afterHoist), ninth(afterRaise)]).toEqual(['open', 'cored', 'standing']);
    expect(new Set([atFounding, afterHoist, afterRaise].map((st) => draw(st, 'found-spine').querySelector('.advb-ninth')?.innerHTML)).size).toBe(3);
    const door = (st: AdventureState) => draw(st, 'found-spine').querySelector('.advb-workshop-door')?.getAttribute('data-open');
    expect([door(atFounding), door(inWorkshop)]).toEqual(['0', '1']);
  });

  it('the workshop: the new tuner on the bench; the ninth crate’s core is gone once taken', () => {
    expect(draw(inWorkshop).querySelector('.advb-new-tuner')).not.toBeNull();
    const cores = (st: AdventureState) => draw(st, 'workshop').querySelector('.advb-crate-cores')?.getAttribute('data-count');
    expect([cores(inWorkshop), cores(inHoist)]).toEqual(['9', '8']);
  });

  it('on the gantry: the pallet drops down its rails, the core rides on it and seats in the collar, whose gap closes as it cools (held, a brace)', () => {
    const pallets = [0, 1, 2].map((n) => (n === 0 ? inHoist : play([{ a: 'wait', beats: n }], inHoist)));
    expect(pallets.map((st) => at(st, 'advb-pallet'))).toEqual(['top', 'slipping', 'floor']);
    expect(new Set(pallets.map((st) => draw(st).querySelector('.advb-pallet rect')?.getAttribute('y'))).size).toBe(3);
    const collars = [0, 1, 2, 3].map((n) => (n === 0 ? inHoist : play([{ a: 'wait', beats: n }], inHoist)));
    expect(collars.map((st) => at(st, 'advb-collar'))).toEqual(['glowing', 'hot', 'warm', 'cold']);
    expect(new Set(collars.map((st) => draw(st).querySelector('.advb-collar path')?.getAttribute('d'))).size).toBe(4);
    const cores = [inHoist, play(HOIST_WALK.slice(0, 3), inHoist), play(HOIST_WALK.slice(0, 4), inHoist)];
    expect(cores.map((st) => at(st, 'advb-hoist-core'))).toEqual(['carried', 'pallet', 'seated']);
    expect(new Set(cores.map((st) => draw(st).querySelector('.advb-hoist-core ellipse')?.getAttribute('cx') + ',' + draw(st).querySelector('.advb-hoist-core ellipse')?.getAttribute('cy'))).size).toBe(3);
    expect(draw(play(HOIST_WALK.slice(0, 2), inHoist)).querySelector('.advb-brace')).not.toBeNull();
    expect(draw(inHoist).querySelector('.advb-brace')).toBeNull();
    expect(objectState(inHoist, HOIST, 'pallet')).toBe('top');
  });

  it('at the socket: the pylon swings over the socket and away (held, a brace), its foot goes down, the grout ripples, dulls and cracks', () => {
    const swings = [0, 1, 2, 3].map((n) => (n === 0 ? inRaise : play([{ a: 'wait', beats: n }], inRaise)));
    expect(swings.map((st) => at(st, 'advb-swing'))).toEqual(['returning', 'over', 'drifting', 'away']);
    expect(new Set(swings.map((st) => draw(st).querySelector('.advb-swing rect')?.getAttribute('x'))).size).toBe(4);
    const grouts = [inRaise, play([{ a: 'wait', beats: 1 }], inRaise), play([{ a: 'wait', beats: 2 }], inRaise)];
    expect(grouts.map((st) => at(st, 'advb-grout'))).toEqual(['wet', 'stiff', 'hard']);
    expect(new Set(grouts.map((st) => draw(st).querySelector('.advb-grout')?.innerHTML)).size).toBe(3);
    const feet = [inRaise, play(RAISE_WALK.slice(1, 4), inRaise)];
    expect(feet.map((st) => draw(st).querySelector('.advb-swing')?.getAttribute('data-foot'))).toEqual(['hanging', 'lowered']);
    expect(draw(play(RAISE_WALK.slice(1, 3), inRaise)).querySelector('.advb-brace')).not.toBeNull();
    expect(objectState(inRaise, RAISE, 'swing')).toBe('returning');
  });

  it('at the foot: the pylon leans and stands plumb (held, a brace), the signal throws, both hammers fall to their blow, the wedges sink flush or spring; locked, your mark glows', () => {
    const sways = [inWedge, play([{ a: 'wait', beats: 1 }], inWedge)];
    expect(sways.map((st) => at(st, 'advb-sway'))).toEqual(['leaning', 'plumb']);
    expect(new Set(sways.map((st) => draw(st).querySelector('.advb-sway')?.getAttribute('transform'))).size).toBe(2);
    const pulled = play(WEDGE_WALK.slice(1, 4), inWedge);
    expect([at(inWedge, 'advb-signal'), at(pulled, 'advb-signal')]).toEqual(['ready', 'pulled']);
    expect(draw(inWedge).querySelector('.advb-signal path')?.getAttribute('d')).not.toBe(draw(pulled).querySelector('.advb-signal path')?.getAttribute('d'));
    // Slowed, hastened, released and held: each weight passes through its states down to the blow.
    const rams = [0, 1, 2, 3].map((n) => (n === 0 ? inWedge : play([...WEDGE_WALK.slice(1, 4), ...(n > 1 ? [{ a: 'power', power: 'hold', obj: 'sway' } as Action] : []), ...(n > 2 ? [{ a: 'wait', beats: 1 } as Action] : [])], inWedge)));
    expect(rams.map((st) => at(st, 'advb-hammer'))).toEqual(['raised', 'tipping', 'falling', 'struck']);
    expect(new Set(rams.map((st) => draw(st).querySelector('.advb-hammer')?.innerHTML)).size).toBe(4);
    expect(rams.map((st) => at(st, 'advb-ram'))).toEqual(['raised', 'sliding', 'falling', 'struck']);
    expect(new Set(rams.map((st) => draw(st).querySelector('.advb-ram')?.innerHTML)).size).toBe(4);
    expect(draw(play(WEDGE_WALK.slice(1, 5), inWedge)).querySelector('.advb-brace')).not.toBeNull();
    const sprung = play([{ a: 'wait', beats: 1 }, { a: 'use', hs: 'signal' }, { a: 'wait', beats: 1 }], inWedge);
    const wedges = [inWedge, rams[3] as AdventureState, sprung];
    expect(wedges.map((st) => at(st, 'advb-wedges'))).toEqual(['loose', 'driven', 'sprung']);
    expect(new Set(wedges.map((st) => draw(st).querySelector('.advb-wedges path')?.getAttribute('d'))).size).toBe(3);
    // Locked, the chapter turns to the harbour decades later; the wedging, drawn as it stays behind, shows your mark.
    const end = play(WEDGE_WALK.slice(1), inWedge);
    expect(end.scene).toBe('late-quay');
    expect([draw(end, 'wedge').querySelector('.advb-wedges')?.getAttribute('data-state'), draw(end, 'wedge').querySelector('.advb-your-mark')]).toEqual(['locked', expect.anything()]);
    expect(draw(end, 'wedge').querySelector('.advb-wedges path')?.getAttribute('d')).not.toBe(draw(inWedge).querySelector('.advb-wedges path')?.getAttribute('d'));
    expect(draw(inWedge).querySelector('.advb-your-mark')).toBeNull();
    expect(objectState(inWedge, WEDGE, 'sway')).toBe('leaning');
  });

  it('draws every chapter-6 state within the budget of the chapter-2 to -5 art (at most 70 elements)', () => {
    const extra = [atFounding, inWorkshop, inHoist, afterHoist, inRaise, afterRaise, inWedge, play(HOIST_WALK.slice(0, 3), inHoist), play(RAISE_WALK.slice(1, 3), inRaise), play(WEDGE_WALK.slice(1, 5), inWedge), play([{ a: 'wait', beats: 1 }, { a: 'use', hs: 'signal' }, { a: 'wait', beats: 1 }], inWedge), play(WEDGE_WALK.slice(1), inWedge)];
    for (const st of extra) {
      const n = draw(st).querySelectorAll('*').length;
      expect(n, st.scene).toBeGreaterThan(30);
      expect(n, st.scene).toBeLessThanOrEqual(70);
    }
  });

  // ── Chapter 7: the harbour, decades later ──
  const atLateQuay = play([...CHAPTER_1_WALK, ...CHAPTER_2_WALK, ...CHAPTER_3_WALK, ...CHAPTER_4_WALK, ...CHAPTER_5_WALK, ...CHAPTER_6_WALK]);
  const inLateWall = play(LATE_QUAY_WALK, atLateQuay);
  const afterLateWall = play(LATE_WALL_WALK, inLateWall);
  const inLateYard = play(LATE_LOG_WALK, afterLateWall);
  const afterLateYard = play(LATE_YARD_WALK, inLateYard);
  const inLateLock = play(LATE_LOCK_WALK.slice(0, 1), afterLateYard);
  const stateOf = (st: AdventureState, cls: string) => draw(st).querySelector(`.${cls}`)?.getAttribute('data-state');

  it('the quay decades later: the old brig heeled on the rocks under the wall; the log in the harbour master’s hands; the keel blocks in the dock once set', () => {
    expect(draw(atLateQuay).querySelector('.advb-late-quay-brig')).not.toBeNull();
    const logHeld = (st: AdventureState) => draw(st, 'late-quay').querySelector('.advb-late-quay-log')?.getAttribute('data-held');
    expect([logHeld(atLateQuay), logHeld(afterLateWall), logHeld(inLateYard)]).toEqual(['0', '1', '0']);
    const blocks = (st: AdventureState) => draw(st, 'late-quay').querySelector('.advb-late-quay-dock')?.getAttribute('data-blocks');
    expect([blocks(atLateQuay), blocks(afterLateYard)]).toEqual(['0', '1']);
  });

  it('below the wall: the stern fast, rotting, split open or fallen; the flood climbs its gauge; the log shut in, loose, held high, soaked or lost', () => {
    const sterns = [inLateWall, play(LATE_WALL_WALK.slice(0, 1), inLateWall), play(LATE_WALL_WALK.slice(0, 2), inLateWall), play([...LATE_WALL_WALK.slice(0, 2), { a: 'wait', beats: 1 }], inLateWall)];
    expect(sterns.map((st) => stateOf(st, 'advb-stern'))).toEqual(['whole', 'rotting', 'split', 'broken']);
    expect(new Set(sterns.map((st) => draw(st).querySelector('.advb-stern')?.innerHTML)).size).toBe(4);
    const floods = [0, 1, 2, 3, 4].map((n) => (n === 0 ? inLateWall : play([{ a: 'wait', beats: n }], inLateWall)));
    expect(floods.map((st) => stateOf(st, 'advb-flood'))).toEqual(['dry', 'creeping', 'rising', 'locker', 'over']);
    expect(new Set(floods.map((st) => draw(st).querySelector('.advb-flood rect')?.getAttribute('y'))).size).toBe(5);
    const logs = [inLateWall, play(LATE_WALL_WALK.slice(0, 4), inLateWall), play(LATE_WALL_WALK.slice(0, 5), inLateWall), floods[3] as AdventureState, sterns[3] as AdventureState];
    expect(logs.map((st) => stateOf(st, 'advb-log-box'))).toEqual(['shut', 'loose', 'carried', 'soaked', 'lost']);
    expect(new Set(logs.map((st) => draw(st).querySelector('.advb-log-box rect')?.getAttribute('x') + ',' + draw(st).querySelector('.advb-log-box rect')?.getAttribute('y'))).size).toBe(5);
    expect(draw(floods[3] as AdventureState).querySelector('.advb-drips')).not.toBeNull();
    // Solved: the stern whole again, the log gone with you.
    expect(stateOf({ ...afterLateWall, scene: 'late-wall' }, 'advb-stern')).toBe('whole');
    expect(objectState(inLateWall, LATE_WALL, 'stern')).toBe('whole');
  });

  it('the shipwrights’ yard: the jib’s tip and the turntable’s pointer at each heading (held, a brace); the block hangs, half down, on the lighter', () => {
    const headings = [0, 1, 2, 3, 4, 5].map((n) => (n === 0 ? inLateYard : play([{ a: 'power', power: 'slow', obj: 'jib' }, ...(n > 1 ? [{ a: 'wait', beats: n - 1 } as Action] : [])], inLateYard)));
    expect(headings.map((st) => stateOf(st, 'advb-jib'))).toEqual(['sheds', 'stacks', 'slip', 'lighter', 'gate', 'basin']);
    expect(new Set(headings.map((st) => draw(st).querySelector('.advb-jib path')?.getAttribute('d'))).size).toBe(6);
    expect(new Set(headings.map((st) => draw(st).querySelector('.advb-jib-pointer')?.getAttribute('d'))).size).toBe(6);
    expect(draw(play(LATE_YARD_WALK.slice(0, 4), inLateYard)).querySelector('.advb-brace')).not.toBeNull();
    expect(draw(inLateYard).querySelector('.advb-brace')).toBeNull();
    const blocks = [inLateYard, play(LATE_YARD_WALK.slice(0, 5), inLateYard), { ...afterLateYard, scene: 'late-yard' }];
    expect(blocks.map((st) => stateOf(st, 'advb-block'))).toEqual(['hanging', 'lowered', 'landed']);
    expect(new Set(blocks.map((st) => draw(st).querySelector('.advb-block rect')?.getAttribute('y'))).size).toBe(3);
    expect(objectState(inLateYard, LATE_YARD, 'jib')).toBe('sheds');
  });

  it('the lock and dry dock: the tide’s height in the dock and outside; the brig on the mud, sunk, afloat, in the dock, on the blocks or carried out (held, a brace)', () => {
    const tides = [0, 2, 4, 6, 8].map((n) => (n === 0 ? inLateLock : play([{ a: 'power', power: 'hold', obj: 'old-brig' }, { a: 'wait', beats: n - 1 }], inLateLock)));
    expect(tides.map((st) => stateOf(st, 'advb-late-tide'))).toEqual(['low', 'flooding', 'high', 'ebbing', 'ebbed']);
    expect(new Set(tides.map((st) => draw(st).querySelector('.advb-late-tide rect')?.getAttribute('y'))).size).toBe(5);
    const docked = play(LATE_LOCK_WALK.slice(1, 4), inLateLock);
    const brigs = [inLateLock, play([{ a: 'wait', beats: 1 }], inLateLock), play([{ a: 'wait', beats: 2 }], inLateLock), play(LATE_LOCK_WALK.slice(1, 3), inLateLock), docked, play(LATE_LOCK_WALK.slice(4), docked), play([{ a: 'wait', beats: 1 }], docked)];
    expect(brigs.map((st) => draw(st, 'late-lock').querySelector('.advb-old-brig')?.getAttribute('data-state'))).toEqual(['mud', 'settling', 'sunk', 'afloat', 'docked', 'blocks', 'stranded']);
    expect(new Set(brigs.map((st) => draw(st, 'late-lock').querySelector('.advb-old-brig')?.getAttribute('transform'))).size).toBe(7);
    expect(draw(docked).querySelector('.advb-brace')).not.toBeNull();
    expect(draw(inLateLock).querySelector('.advb-brace')).toBeNull();
    expect(objectState(inLateLock, LATE_LOCK, 'old-brig')).toBe('mud');
  });

  it('draws every chapter-7 state within the budget of the chapter-2 to -6 art (at most 70 elements)', () => {
    const extra = [atLateQuay, inLateWall, afterLateWall, inLateYard, afterLateYard, inLateLock, ...[1, 2, 3, 4, 5].map((n) => play(LATE_WALL_WALK.slice(0, n), inLateWall)), ...[1, 2, 3, 4, 5].map((n) => play(LATE_YARD_WALK.slice(0, n), inLateYard)), ...[2, 3, 4].map((n) => play(LATE_LOCK_WALK.slice(1, n), inLateLock)), play(LATE_LOCK_WALK.slice(1), inLateLock)];
    for (const st of extra) {
      const n = draw(st).querySelectorAll('*').length;
      expect(n, st.scene).toBeGreaterThan(30);
      expect(n, st.scene).toBeLessThanOrEqual(70);
    }
  });

  // ── Chapter 8: the hill, generations later ──
  const atHillLate = play([...CHAPTER_1_WALK, ...CHAPTER_2_WALK, ...CHAPTER_3_WALK, ...CHAPTER_4_WALK, ...CHAPTER_5_WALK, ...CHAPTER_6_WALK, ...CHAPTER_7_WALK]);
  const inQuarryLate = play(HILL_LATE_WALK, atHillLate);
  const afterQuarryLate = play(QUARRY_LATE_WALK, inQuarryLate);
  const inRiverLate = play(RIVER_LATE_WALK.slice(0, 1), afterQuarryLate);
  const afterRiverLate = play(RIVER_LATE_WALK.slice(1), inRiverLate);
  const inCircleLate = play(CIRCLE_LATE_WALK.slice(0, 1), afterRiverLate);
  const stateOf8 = (st: AdventureState, cls: string) => draw(st).querySelector(`.${cls}`)?.getAttribute('data-state');

  it('the hill generations later: the seed basket at the keeper’s side until given; the willows at the bend once the bank is built', () => {
    const attr = (st: AdventureState, cls: string, a: string) => draw(st, 'hill-late').querySelector(`.${cls}`)?.getAttribute(a);
    expect([attr(atHillLate, 'advb-hill-late-basket', 'data-given'), attr(inQuarryLate, 'advb-hill-late-basket', 'data-given')]).toEqual(['0', '1']);
    expect([attr(afterQuarryLate, 'advb-hill-late-bank', 'data-built'), attr(afterRiverLate, 'advb-hill-late-bank', 'data-built')]).toEqual(['0', '1']);
  });

  it('the quarry: the oak as a sapling, young, tall, old or fallen; the basket in your hands, in its fork (empty or full), spilled or carried', () => {
    const oaks = [inQuarryLate, play(QUARRY_LATE_WALK.slice(0, 2), inQuarryLate), play(QUARRY_LATE_WALK.slice(0, 3), inQuarryLate), play([...QUARRY_LATE_WALK.slice(0, 2), { a: 'wait', beats: 2 }], inQuarryLate), play([...QUARRY_LATE_WALK.slice(0, 2), { a: 'wait', beats: 3 }], inQuarryLate)];
    expect(oaks.map((st) => stateOf8(st, 'advb-oak'))).toEqual(['sapling', 'young', 'tall', 'old', 'fallen']);
    expect(new Set(oaks.map((st) => draw(st).querySelector('.advb-oak')?.innerHTML)).size).toBe(5);
    const baskets = [inQuarryLate, play(QUARRY_LATE_WALK.slice(0, 1), inQuarryLate), oaks[2] as AdventureState, oaks[4] as AdventureState];
    expect(baskets.map((st) => stateOf8(st, 'advb-seed-basket'))).toEqual(['ground', 'fork', 'full', 'spilled']);
    expect(new Set(baskets.map((st) => draw(st).querySelector('.advb-seed-basket')?.innerHTML)).size).toBe(4);
    // Riding: the basket's place follows the fork up the growing tree and down the rewound one.
    const y = (st: AdventureState) => Number(draw(st).querySelector('.advb-seed-basket path')?.getAttribute('d')?.match(/^M[\d.]+ ([\d.]+)/)?.[1]);
    const down = play(QUARRY_LATE_WALK.slice(0, 5), inQuarryLate);
    expect(y(oaks[2] as AdventureState)).toBeLessThan(y(baskets[1] as AdventureState));
    expect(y(down)).toBe(y(baskets[1] as AdventureState));
    expect(objectState(inQuarryLate, QUARRY_LATE, 'oak')).toBe('sapling');
  });

  it('the river bend: the flood’s height, the willows as cuttings, rooted, a thicket or tall (held, a brace), the bank raw, silted, built or washed', () => {
    const floods = [0, 1, 2, 3, 4].map((n) => (n === 0 ? inRiverLate : play([{ a: 'wait', beats: n }], inRiverLate)));
    expect(floods.map((st) => stateOf8(st, 'advb-bend-flood'))).toEqual(['low', 'rising', 'flood', 'ebbing', 'spent']);
    expect(new Set(floods.map((st) => draw(st).querySelector('.advb-bend-flood rect')?.getAttribute('y'))).size).toBe(5);
    expect(floods.slice(0, 4).map((st) => stateOf8(st, 'advb-withies'))).toEqual(['cuttings', 'rooted', 'thicket', 'tall']);
    expect(new Set(floods.slice(0, 4).map((st) => draw(st).querySelector('.advb-withies')?.innerHTML)).size).toBe(4);
    const held = play(RIVER_LATE_WALK.slice(1, 3), inRiverLate);
    expect(draw(held).querySelector('.advb-brace')).not.toBeNull();
    expect(draw(inRiverLate).querySelector('.advb-brace')).toBeNull();
    const washed = play([{ a: 'power', power: 'hold', obj: 'withies' }, { a: 'wait', beats: 1 }], inRiverLate);
    const banks = [inRiverLate, held, play(RIVER_LATE_WALK.slice(1, 4), inRiverLate), play([...RIVER_LATE_WALK.slice(1, 5), { a: 'wait', beats: 1 }], inRiverLate), washed];
    expect(banks.map((st) => stateOf8(st, 'advb-bank'))).toEqual(['cut', 'silting', 'silted', 'building', 'washed']);
    expect(new Set(banks.map((st) => draw(st).querySelector('.advb-bank')?.innerHTML)).size).toBe(5);
    expect(objectState(inRiverLate, RIVER_LATE, 'bank')).toBe('cut');
  });

  it('the slope below the circle: the hawthorn shows the season (held, a brace), the grove grows from bare turf to a wood, the slope’s block slides or is held', () => {
    const seasons = [0, 2, 4, 6].map((n) => (n === 0 ? inCircleLate : play([{ a: 'wait', beats: n }], inCircleLate)));
    expect(seasons.map((st) => stateOf8(st, 'advb-seasons'))).toEqual(['summer', 'autumn', 'winter', 'spring']);
    expect(new Set(seasons.map((st) => draw(st).querySelector('.advb-seasons')?.innerHTML)).size).toBe(4);
    // (The wood and the bound slope come with the solving beat, which carries you on into chapter 9.)
    const groves = [inCircleLate, ...[2, 3, 4].map((n) => play(CIRCLE_LATE_WALK.slice(1, 1 + n), inCircleLate))];
    expect(groves.map((st) => stateOf8(st, 'advb-grove'))).toEqual(['bare', 'seeded', 'seedlings', 'saplings']);
    expect(new Set(groves.map((st) => draw(st).querySelector('.advb-grove')?.innerHTML)).size).toBe(4);
    expect(draw(groves[3] as AdventureState).querySelector('.advb-brace')).not.toBeNull();
    const slips = [0, 1, 2, 3].map((n) => (n === 0 ? inCircleLate : play([{ a: 'wait', beats: n }], inCircleLate)));
    expect(slips.map((st) => stateOf8(st, 'advb-slip'))).toEqual(['creeping', 'slumping', 'sliding', 'slid']);
    expect(new Set(slips.map((st) => draw(st).querySelector('.advb-slip')?.getAttribute('transform'))).size).toBe(4);
    expect(objectState(inCircleLate, CIRCLE_LATE, 'grove')).toBe('bare');
  });

  it('draws every chapter-8 state within the budget of the chapter-2 to -7 art (at most 70 elements)', () => {
    const extra = [atHillLate, inQuarryLate, afterQuarryLate, inRiverLate, afterRiverLate, inCircleLate, ...[1, 2, 3, 4, 5].map((n) => play(QUARRY_LATE_WALK.slice(0, n), inQuarryLate)), ...[1, 2, 3, 4].map((n) => play(RIVER_LATE_WALK.slice(1, 1 + n), inRiverLate)), ...[1, 2, 3, 4, 5].map((n) => play(CIRCLE_LATE_WALK.slice(1, 1 + n), inCircleLate))];
    for (const st of extra) {
      const n = draw(st).querySelectorAll('*').length;
      expect(n, st.scene).toBeGreaterThan(30);
      expect(n, st.scene).toBeLessThanOrEqual(70);
    }
  });

  // ── Chapter 9: the second traveller's trail ──
  const atKeel = play(CHAPTER_8_WALK, atHillLate);
  const inSpur = play(KEEL_WALK, atKeel);
  const afterSpur = play([...SPUR_WALK, ...KEEL_CRADLE_WALK.slice(0, 2)], inSpur);
  const inHydro = play(KEEL_CRADLE_WALK.slice(2), afterSpur);
  const afterHydro = play([...HYDRO_WALK, ...KEEL_NODE_WALK.slice(0, 2)], inHydro);
  const inRelay = play(KEEL_NODE_WALK.slice(2), afterHydro);
  const afterRelay = play(RELAY_WALK, inRelay);
  const stateOf9 = (st: AdventureState, cls: string) => draw(st).querySelector(`.${cls}`)?.getAttribute('data-state');

  it('the keel gallery: the hydroponics door thaws after the spur, the relay bay lights after the hydroponics, the shimmer opens once Ilo knows', () => {
    const attr = (st: AdventureState, cls: string, a: string) => draw(st, 'keel').querySelector(`.${cls}`)?.getAttribute(a);
    expect([attr(atKeel, 'advb-keel-hydro', 'data-thawed'), attr(afterSpur, 'advb-keel-hydro', 'data-thawed')]).toEqual(['0', '1']);
    expect([attr(afterSpur, 'advb-keel-relay', 'data-lit'), attr(afterHydro, 'advb-keel-relay', 'data-lit')]).toEqual(['0', '1']);
    const told = play(KEEL_END_WALK.slice(0, 4), afterRelay);
    expect([attr(afterRelay, 'advb-keel-shimmer', 'data-open'), attr(told, 'advb-keel-shimmer', 'data-open')]).toEqual(['0', '1']);
  });

  it('the cargo spur: her worn diamond dims as her hold fades; the hatch leaf comes down (held, a brace); you move through the doorway with the cradle', () => {
    const echoes = [0, 1, 2].map((n) => (n === 0 ? inSpur : play([{ a: 'wait', beats: n }], inSpur)));
    expect(echoes.map((st) => stateOf9(st, 'advb-echo-hatch'))).toEqual(['two', 'one', 'faded']);
    expect(new Set(echoes.map((st) => draw(st).querySelector('.advb-echo-hatch')?.innerHTML)).size).toBe(3);
    const hatches = [inSpur, play([{ a: 'wait', beats: 2 }], inSpur), play([{ a: 'wait', beats: 3 }], inSpur)];
    expect(hatches.map((st) => stateOf9(st, 'advb-hatch'))).toEqual(['open', 'closing', 'shut']);
    expect(new Set(hatches.map((st) => draw(st).querySelector('.advb-hatch rect')?.getAttribute('y'))).size).toBe(3);
    expect(draw(play(SPUR_WALK.slice(0, 3), inSpur)).querySelector('.advb-brace')).not.toBeNull();
    expect(draw(inSpur).querySelector('.advb-brace')).toBeNull();
    const walk = [3, 4, 5, 6, 7].map((n) => play(SPUR_WALK.slice(0, n), inSpur));
    expect(walk.map((st) => stateOf9(st, 'advb-fetcher'))).toEqual(['outside', 'in-door', 'inside', 'laden', 'out-door']);
    expect(new Set(walk.map((st) => draw(st).querySelector('.advb-fetcher')?.innerHTML)).size).toBe(5);
    expect(walk.map((st) => draw(st).querySelector('.advb-spur-cradle')?.getAttribute('data-taken'))).toEqual(['0', '0', '0', '1', '1']);
    expect(objectState(inSpur, SPUR, 'hatch')).toBe('open');
  });

  it('hydroponics: the ice as a block, thawing, slush or gone (or the tray flooded); the drain’s flap open, tilting or shut (held, a brace)', () => {
    const ices = [inHydro, play(HYDRO_WALK.slice(0, 1), inHydro), play(HYDRO_WALK.slice(0, 2), inHydro), play([{ a: 'power', power: 'hasten', obj: 'ice' }, { a: 'wait', beats: 1 }], inHydro)];
    expect(ices.map((st) => stateOf9(st, 'advb-ice'))).toEqual(['frozen', 'thawing', 'slush', 'soaked']);
    expect(new Set(ices.map((st) => draw(st).querySelector('.advb-ice')?.innerHTML)).size).toBe(4);
    const drains = [1, 2, 3, 4].map((n) => play([{ a: 'wait', beats: n }], inHydro));
    expect(drains.map((st) => stateOf9(st, 'advb-drain'))).toEqual(['open', 'closing', 'shut', 'opening']);
    expect(new Set(drains.map((st) => draw(st).querySelector('.advb-drain')?.getAttribute('transform'))).size).toBe(4);
    expect(draw(ices[2] as AdventureState).querySelector('.advb-brace')).not.toBeNull();
    expect([stateOf9(inHydro, 'advb-echo-drain'), stateOf9(drains[0] as AdventureState, 'advb-echo-drain')]).toEqual(['one', 'faded']);
    expect(objectState(inHydro, HYDRO, 'ice')).toBe('frozen');
  });

  it('the relay bay: the fold as a slit or an eye (held, a brace), her echo far, coming or gripping, the needle by the hum, the reel’s spokes and sound arcs', () => {
    // (Unslowed, the hum trips the relay on the third beat: the closing fold is seen with the hum slowed.)
    const folds = [inRelay, play([{ a: 'wait', beats: 1 }], inRelay), play([{ a: 'wait', beats: 2 }], inRelay), play([{ a: 'power', power: 'slow', obj: 'hum' }, { a: 'wait', beats: 3 }], inRelay)];
    expect(folds.map((st) => stateOf9(st, 'advb-fold'))).toEqual(['closed', 'opening', 'open', 'closing']);
    expect(new Set(folds.map((st) => draw(st).querySelector('.advb-fold ellipse')?.getAttribute('ry'))).size).toBe(4);
    expect(folds.slice(0, 3).map((st) => stateOf9(st, 'advb-grip-fold'))).toEqual(['far', 'near', 'grips']);
    expect(new Set(folds.slice(0, 3).map((st) => draw(st).querySelector('.advb-grip-fold')?.innerHTML)).size).toBe(3);
    const steps = [1, 2, 3].map((n) => play(RELAY_WALK.slice(0, n), inRelay));
    expect(draw(play(RELAY_WALK.slice(0, 4), inRelay), 'relay').querySelector('.advb-brace')).toBeNull();
    expect(steps.map((st) => stateOf9(st, 'advb-reel'))).toEqual(['still', 'first', 'second']);
    expect(new Set(steps.map((st) => draw(st).querySelector('.advb-reel')?.innerHTML)).size).toBe(3);
    const tripped = play([{ a: 'power', power: 'hasten', obj: 'reel' }, { a: 'wait', beats: 2 }, { a: 'power', power: 'hold', obj: 'fold' }], inRelay);
    const hums = [inRelay, play([{ a: 'wait', beats: 2 }], inRelay), tripped];
    expect(hums.map((st) => stateOf9(st, 'advb-hum'))).toEqual(['quiet', 'whine', 'burst']);
    expect(new Set(hums.map((st) => draw(st).querySelector('.advb-hum')?.innerHTML)).size).toBe(3);
    const held = play([{ a: 'power', power: 'slow', obj: 'hum' }, { a: 'wait', beats: 2 }, { a: 'power', power: 'hold', obj: 'fold' }], inRelay);
    expect(stateOf9(held, 'advb-fold')).toBe('open');
    expect(draw(held).querySelector('.advb-brace')).not.toBeNull();
    expect(objectState(inRelay, RELAY, 'reel')).toBe('still');
  });

  it('draws every chapter-9 state within the budget of the chapter-2 to -8 art (at most 70 elements)', () => {
    const extra = [atKeel, inSpur, afterSpur, inHydro, afterHydro, inRelay, afterRelay, ...[1, 2, 3, 4, 5, 6, 7].map((n) => play(SPUR_WALK.slice(0, n), inSpur)), ...[1, 2].map((n) => play(HYDRO_WALK.slice(0, n), inHydro)), ...[1, 2, 3].map((n) => play(RELAY_WALK.slice(0, n), inRelay)), play(KEEL_END_WALK.slice(0, 4), afterRelay)];
    for (const st of extra) {
      const n = draw(st).querySelectorAll('*').length;
      expect(n, st.scene).toBeGreaterThan(30);
      expect(n, st.scene).toBeLessThanOrEqual(70);
    }
  });

  // ── Chapter 10: the far-future station ──
  const atFar = play(chapters(1, 9));
  const inGarden = play(FAR_BAY_WALK, atFar);
  const inFarRing = play([...FAR_GARDEN_WALK, ...FAR_ILO_WALK], inGarden);
  const inHeart = play([...FAR_RING_WALK, ...FAR_WHY_WALK], inFarRing);
  const seen = (states: readonly AdventureState[], cls: string) => states.map((st) => draw(st).querySelector(`.${cls}`)?.getAttribute('data-state'));
  const distinct = (states: readonly AdventureState[], cls: string) => new Set(states.map((st) => draw(st).querySelector(`.${cls}`)?.outerHTML.replace(/ data-state="[^"]*"/, ''))).size;

  it('the old bay: Ilo’s lens and the ring’s panel clear once the cell is in; the hatch opens on the heart’s light with the two tuners in tune', () => {
    const attr = (st: AdventureState, cls: string, a: string) => draw(st, 'far-bay').querySelector(`.${cls}`)?.getAttribute(a);
    expect([atFar, inFarRing].map((st) => [attr(st, 'advb-far-ilo', 'data-lit'), attr(st, 'advb-far-ring-door', 'data-lit')])).toEqual([['0', '0'], ['1', '1']]);
    expect([inFarRing, inHeart].map((st) => attr(st, 'advb-far-heart-door', 'data-open'))).toEqual(['0', '1']);
  });

  it('the far rooms show every state by shape: vines and arm, chart and panel, tide, coil, iris, prism and you (held things braced)', () => {
    const wait = (n: number): Action => ({ a: 'wait', beats: n });
    const vines = [inGarden, ...[1, 2, 4, 5].map((n) => play([{ a: 'power', power: 'hasten', obj: 'vines' }, ...(n > 1 ? [wait(n - 1)] : [])], inGarden))];
    expect(new Set(seen(vines, 'advb-far-vines')).size).toBe(distinct(vines, 'advb-far-vines'));
    expect(seen(vines, 'advb-far-vines')).toEqual(expect.arrayContaining(['thicket', 'seeding', 'withered']));
    const arms = [4, 5, 7].map((n) => play(FAR_GARDEN_WALK.slice(0, n), inGarden));
    expect(seen(arms, 'advb-far-reach')).toEqual(['back', 'reaching', 'gripping']);
    expect(distinct(arms, 'advb-far-reach')).toBe(3);
    expect(draw(arms[2] as AdventureState).querySelector('.advb-brace')).not.toBeNull();
    const charts = [inFarRing, ...[2, 4, 6].map((n) => play([wait(n)], inFarRing)), play(FAR_RING_WALK.slice(0, 5), inFarRing)];
    expect(seen(charts, 'advb-far-chart')).toEqual(['near', 'mid', 'far', 'breach', 'hooked']);
    expect(distinct(charts, 'advb-far-chart')).toBe(5);
    const panels = [inFarRing, ...[1, 2, 3].map((n) => play([wait(n)], inFarRing))];
    expect(seen(panels, 'advb-far-panel')).toEqual(['across', 'turning', 'clear', 'back']);
    expect(distinct(panels, 'advb-far-panel')).toBe(4);
    expect(draw(charts[4] as AdventureState).querySelector('.advb-brace')).not.toBeNull();
    const beats = [inHeart, ...[1, 2, 3, 4, 5].map((n) => play([wait(n)], inHeart))];
    expect(seen(beats, 'advb-far-iris')).toEqual(['open', 'wide', 'narrowing', 'narrow', 'closing', 'shut']);
    expect(distinct(beats, 'advb-far-iris')).toBe(6);
    expect(seen(beats.slice(0, 4), 'advb-far-tide')).toEqual(['slack', 'rising', 'full', 'ebbing']);
    expect(distinct(beats.slice(0, 4), 'advb-far-tide')).toBe(4);
    const core = play(FAR_HEART_WALK.slice(0, 6), inHeart);
    const prisms = [inHeart, core, play([wait(1)], core)];
    expect(seen(prisms, 'advb-far-prism')).toEqual(['seed', 'budding', 'growing']);
    expect(distinct(prisms, 'advb-far-prism')).toBe(3);
    expect(seen([inHeart, play(FAR_HEART_WALK.slice(0, 1), inHeart), core], 'advb-far-walker')).toEqual(['door', 'path', 'core']);
    const hot = play(FAR_HEART_WALK.map((a): Action => (a.a === 'power' && a.obj === 'heat' ? { a: 'wait', beats: 1 } : a)).slice(0, 6), inHeart);
    expect(seen([core, hot, play([wait(1)], hot)], 'advb-far-coil')).toEqual(['cool', 'warm', 'burst']);
    expect(distinct([core, hot, play([wait(1)], hot)], 'advb-far-coil')).toBe(3);
    expect([objectState(inGarden, FAR_GARDEN, 'vines'), objectState(inFarRing, FAR_RING, 'chart'), objectState(inHeart, FAR_HEART, 'iris')]).toEqual(['thicket', 'near', 'open']);
    for (const st of [atFar, ...vines, ...arms, ...charts, ...panels, ...beats, ...prisms, hot, { ...inHeart, scene: 'far-bay' }]) {
      const n = draw(st).querySelectorAll('*').length;
      expect(n, st.scene).toBeGreaterThan(30);
      expect(n, st.scene).toBeLessThanOrEqual(75);
    }
  });

  // ── Chapters 11 to 13: the station twice, the anchor, the finale ──
  it('the doubled ring, the anchor and the last bay show their progress: hatch, doors, socket, rings, passage, panel, log, the last small fold', () => {
    const turns = [10, 11, 12, 13].map((n) => play(chapters(1, n)));
    const attr = (st: AdventureState, scene: string, cls: string, a: string) => draw(st, scene).querySelector(`.${cls}`)?.getAttribute(a);
    const [seam, joint, lastBay, end] = turns as [AdventureState, AdventureState, AdventureState, AdventureState];
    expect([seam, joint].map((st) => [attr(st, 'seam', 'advb-seam-hatch', 'data-open'), attr(st, 'seam', 'advb-seam-doors', 'data-ready')])).toEqual([['0', '0'], ['1', '1']]);
    expect([joint, lastBay].map((st) => [attr(st, 'joint', 'advb-joint-socket', 'data-tied'), attr(st, 'joint', 'advb-joint-rings', 'data-one'), attr(st, 'joint', 'advb-joint-way', 'data-open')])).toEqual([['0', '0', '0'], ['1', '1', '1']]);
    expect([lastBay, end].map((st) => [attr(st, 'last-bay', 'advb-last-panel', 'data-set'), attr(st, 'last-bay', 'advb-last-rig-fold', 'data-open'), attr(st, 'last-bay', 'advb-last-log', 'data-healed')])).toEqual([['cut', '1', '0'], ['fold', '0', '1']]);
    expect([lastBay, end].map((st) => draw(st, 'last-bay').querySelector('.advb-last-small-fold') !== null)).toEqual([false, true]);
  });

  it('every state of every time object of chapters 11 to 13 has its own shape, and every held thing a brace (all states, within the budget)', () => {
    const rooms = [
      [TWIN_LAB, { 'rod-b': 'twin-rod-b', 'rod-a': 'twin-rod-a', 'clamp-a': 'twin-clamp' }],
      [TWIN_TANK, { ballast: 'twin-water', 'hatch-a': 'twin-hatch-a', 'hatch-b': 'twin-hatch-b', rider: 'twin-rider' }],
      [TWIN_DOORS, { 'door-a': 'twin-door-a', 'door-b': 'twin-door-b', edge: 'twin-edge', goer: 'twin-goer' }],
      [IN_STEP, { 'steam-a': 'step-steam', 'arm-b': 'step-arm', 'she-b': 'step-she', 'you-a': 'step-you' }],
      [THREE_RINGS, { 'ring-a': 'three-ring-a', 'ring-b': 'three-ring-b', 'ring-c': 'three-ring-c' }],
      [SPLICE, { 'pull-a': 'splice-pull-a', 'pull-b': 'splice-pull-b', 'strand-b': 'splice-strand', tie: 'splice-tie', spark: 'splice-spark' }],
      [RETUNE, { climb: 'retune-run', dial: 'retune-dial' }],
      [LAST_RUN, { run: 'last-run-column', line: 'last-line', 'seam-mouth': 'last-mouth', lean: 'last-pylon' }]
    ] as const;
    const base = play(chapters(1, 13).slice(0, -1));
    for (const [room, classes] of rooms) {
      expect(Object.keys(classes).sort()).toEqual(room.objects.map((o) => o.id).sort());
      const entry = Object.fromEntries(room.objects.map((o) => [o.id, o.states.indexOf(room.stages[0]?.entry?.[o.id] ?? (o.states[0] as string)) * (o.every ?? 2)]));
      const at = (objects: Record<string, number>, effects: Record<string, string> = {}): AdventureState =>
        ({ ...base, scene: room.scene, time: { stages: base.time?.stages ?? {}, room: { id: room.id, beat: 0, objects: { ...entry, ...objects }, effects } } }) as unknown as AdventureState;
      for (const o of room.objects) {
        const cls = `advb-${(classes as Record<string, string>)[o.id]}`;
        const shapes = o.states.map((name, i) => {
          const el = draw(at({ [o.id]: i * (o.every ?? 2) }));
          const part = el.querySelector(`.${cls}`);
          expect(part?.getAttribute('data-state'), `${room.id}.${o.id}`).toBe(name);
          expect(el.querySelector('.advb-brace'), `${room.id}.${o.id}`).toBeNull();
          const n = el.querySelectorAll('*').length;
          expect(n, `${room.id}.${o.id}=${name}`).toBeGreaterThan(30);
          expect(n, `${room.id}.${o.id}=${name}`).toBeLessThanOrEqual(75);
          expect(el.outerHTML).not.toMatch(/NaN|undefined/);
          return part?.outerHTML.replace(/ data-state="[^"]*"/, '');
        });
        expect(new Set(shapes).size, `${room.id}.${o.id}`).toBe(o.states.length);
        if (o.holdable) expect(draw(at({}, { [o.id]: 'hold' })).querySelectorAll('.advb-brace'), `${room.id}.${o.id} held`).toHaveLength(1);
      }
    }
  });
});
