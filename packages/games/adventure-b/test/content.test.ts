import { beforeAll, describe, expect, it } from 'vitest';
import { TICKS, activeGoals, available, compile, holds, initialState, step, stateHash, type Action, type AdventureState, type Catalogue } from '@wp/adventure-engine';
import { SUPPORTED_LOCALES } from '@wp/localization';
import { CONTENT_LOADERS } from '../src/content';
import { metadata } from '../src/metadata';
import { BRONZE_GOALS, BRONZE_SCENES, CIRCLE, QUARRY, RIVER } from '../src/bronze';
import { BRONZE_LATE_GOALS, BRONZE_LATE_SCENES, CIRCLE_LATE, QUARRY_LATE, RIVER_LATE } from '../src/bronze-late';
import { HARBOUR_GOALS, HARBOUR_SCENES, LOCK, WALL, YARD } from '../src/harbour';
import { FOUNDING_GOALS, FOUNDING_SCENES, HOIST, RAISE, WEDGE } from '../src/founding';
import { HARBOUR_LATE_GOALS, HARBOUR_LATE_SCENES, LATE_LOCK, LATE_WALL, LATE_YARD } from '../src/harbour-late';
import { NIGHT_DUCT, NIGHT_GOALS, NIGHT_LAB, NIGHT_RIG, NIGHT_SCENES } from '../src/night';
import { LIFT, NOW_GOALS, NOW_SCENES, SHEAR, STORES } from '../src/now';
import { FAR_GARDEN, FAR_GOALS, FAR_HEART, FAR_RING, FAR_SCENES } from '../src/far';
import { FINALE_GOALS, FINALE_SCENES, LAST_RUN, RETUNE } from '../src/finale';
import { IN_STEP, JOINT_GOALS, JOINT_SCENES, SPLICE, THREE_RINGS } from '../src/joint';
import { LAYERS_GOALS, LAYERS_SCENES, TWIN_DOORS, TWIN_LAB, TWIN_TANK } from '../src/layers';
import { HYDRO, RELAY, SPUR, TRAIL_GOALS, TRAIL_SCENES } from '../src/trail';
import { ADVENTURE_B } from '../src/structure';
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
  CHAPTER_9_WALK,
  CHAPTER_11_WALK,
  CHAPTER_12_WALK,
  CHAPTER_13_WALK,
  IN_STEP_WALK,
  JOINT_WALK,
  LAST_BAY_WALK,
  LAST_CHOICE_WALK,
  LAST_RUN_WALK,
  RETUNE_WALK,
  RING_PLAN_WALK,
  SEAM_PLAN_WALK,
  SEAM_WALK,
  SPLICE_WALK,
  THREE_RINGS_WALK,
  TWIN_DOORS_WALK,
  TWIN_LAB_WALK,
  TWIN_TANK_WALK,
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
  LAB_WALK,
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

const texts: Record<string, Catalogue> = {};
beforeAll(async () => {
  for (const l of SUPPORTED_LOCALES) texts[l] = await CONTENT_LOADERS[l]();
});

const PINNED_END_HASH = 3689723980;

/** Text keys that belong to chapter 2 (its scenes, items, clues, dialogue, goals, rooms and objects). */
const BRONZE_IDS = {
  scenes: BRONZE_SCENES.map((sc) => sc.id),
  rooms: [QUARRY, RIVER, CIRCLE],
  goals: BRONZE_GOALS.map((g) => g.id),
  clues: ['circle-shear', 'cracked', 'elder-circle', 'rewind-rule', 'hide-signs', 'raft-plan']
};
const isChapter2Key = (k: string): boolean =>
  BRONZE_IDS.scenes.some((id) => k.startsWith(`scene.${id}.`) || k.startsWith(`hs.${id}.`)) ||
  BRONZE_IDS.rooms.some((r) => k.startsWith(`room.${r.id}.`) || r.objects.some((o) => k.startsWith(`obj.${o.id}.`))) ||
  BRONZE_IDS.goals.some((id) => k.startsWith(`goal.${id}.`)) ||
  BRONZE_IDS.clues.some((id) => k === `clue.${id}`) ||
  ['item.shard.', 'item.packers.', 'dlg.elder.', 'combo.shard.', 'deduce.hide-signs.', 'era.bronze.', 'chapter.site'].some((p) => k.startsWith(p));
/** Text keys that belong to chapter 3. */
const HARBOUR_IDS = {
  scenes: HARBOUR_SCENES.map((sc) => sc.id),
  rooms: [YARD, LOCK, WALL],
  goals: HARBOUR_GOALS.map((g) => g.id),
  clues: ['tide-stalled', 'brig-cargo', 'hasten-rule', 'lock-board', 'tide-plan', 'gun-custom']
};
const isChapter3Key = (k: string): boolean =>
  HARBOUR_IDS.scenes.some((id) => k.startsWith(`scene.${id}.`) || k.startsWith(`hs.${id}.`)) ||
  HARBOUR_IDS.rooms.some((r) => k.startsWith(`room.${r.id}.`) || r.objects.some((o) => k.startsWith(`obj.${o.id}.`))) ||
  HARBOUR_IDS.goals.some((id) => k.startsWith(`goal.${id}.`)) ||
  HARBOUR_IDS.clues.some((id) => k === `clue.${id}`) ||
  ['item.spyglass.', 'dlg.master.', 'deduce.hasten-rule.', 'era.harbour.', 'chapter.harbour'].some((p) => k.startsWith(p));
/** Text keys that belong to chapter 4 (its new places, and the bay's and the ring's new rules for the changed station). */
const NOW_IDS = {
  scenes: NOW_SCENES.map((sc) => sc.id),
  rooms: [STORES, LIFT, SHEAR],
  goals: NOW_GOALS.map((g) => g.id),
  clues: ['founding', 'core-way', 'anchor-stone', 'third-slot']
};
const CHAPTER_4_BAY_KEYS = ['scene.bay.enter.2', 'scene.bay.enter.3', 'hs.bay.console.talk.1', 'hs.bay.log.examine.1', 'hs.bay.door.use.1', 'hs.ring.speaker.talk.1', 'hs.ring.window.examine.1', 'scene.ring.enter.2', 'scene.duct.enter.1'];
const isChapter4Key = (k: string): boolean =>
  CHAPTER_4_BAY_KEYS.includes(k) ||
  NOW_IDS.scenes.some((id) => k.startsWith(`scene.${id}.`) || k.startsWith(`hs.${id}.`)) ||
  NOW_IDS.rooms.some((r) => k.startsWith(`room.${r.id}.`) || r.objects.some((o) => k.startsWith(`obj.${o.id}.`))) ||
  NOW_IDS.goals.some((id) => k.startsWith(`goal.${id}.`)) ||
  NOW_IDS.clues.some((id) => k === `clue.${id}`) ||
  ['item.resin.', 'dlg.ilo-now.', 'deduce.anchor-stone.', 'chapter.changed'].some((p) => k.startsWith(p));
/** Text keys that belong to chapter 5 (the calibration night: new scenes of the chapter-1 places, and the rig). */
const NIGHT_IDS = {
  scenes: NIGHT_SCENES.map((sc) => sc.id),
  rooms: [NIGHT_DUCT, NIGHT_LAB, NIGHT_RIG],
  goals: NIGHT_GOALS.map((g) => g.id),
  clues: ['night-record', 'night-clock', 'beat-early', 'second-tuner', 'spare-key', 'marked-switch']
};
const isChapter5Key = (k: string): boolean =>
  NIGHT_IDS.scenes.some((id) => k.startsWith(`scene.${id}.`) || k.startsWith(`hs.${id}.`)) ||
  NIGHT_IDS.rooms.some((r) => k.startsWith(`room.${r.id}.`) || r.objects.some((o) => k.startsWith(`obj.${o.id}.`))) ||
  NIGHT_IDS.goals.some((id) => k.startsWith(`goal.${id}.`)) ||
  NIGHT_IDS.clues.some((id) => k === `clue.${id}`) ||
  ['item.cap.', 'item.spare.', 'dlg.ilo-night.', 'dlg.chief.', 'deduce.night-clock.', 'era.calibration.', 'chapter.night'].some((p) => k.startsWith(p));
/** Text keys that belong to chapter 6 (the founding: the spine under construction, the workshop and three rooms). */
const FOUNDING_IDS = {
  scenes: FOUNDING_SCENES.map((sc) => sc.id),
  rooms: [HOIST, RAISE, WEDGE],
  goals: FOUNDING_GOALS.map((g) => g.id),
  clues: ['founders-plan', 'interlock-note', 'two-strangers', 'line-kept', 'other-stranger', 'your-mark']
};
const isChapter6Key = (k: string): boolean =>
  FOUNDING_IDS.scenes.some((id) => k.startsWith(`scene.${id}.`) || k.startsWith(`hs.${id}.`)) ||
  FOUNDING_IDS.rooms.some((r) => k.startsWith(`room.${r.id}.`) || r.objects.some((o) => k.startsWith(`obj.${o.id}.`))) ||
  FOUNDING_IDS.goals.some((id) => k.startsWith(`goal.${id}.`)) ||
  FOUNDING_IDS.clues.some((id) => k === `clue.${id}`) ||
  ['item.ninth-core.', 'dlg.engineer.', 'deduce.interlock-note.', 'era.founding.', 'chapter.founding', 'ending.founding-end'].some((p) => k.startsWith(p));
/** Text keys that belong to chapter 7 (the harbour decades later: the revisited quay, wall, yard and lock). */
const HARBOUR_LATE_IDS = {
  scenes: HARBOUR_LATE_SCENES.map((sc) => sc.id),
  rooms: [LATE_WALL, LATE_YARD, LATE_LOCK],
  goals: HARBOUR_LATE_GOALS.map((g) => g.id),
  clues: ['stern-locker', 'mend-plan', 'second-line']
};
const isChapter7Key = (k: string): boolean =>
  HARBOUR_LATE_IDS.scenes.some((id) => k.startsWith(`scene.${id}.`) || k.startsWith(`hs.${id}.`)) ||
  HARBOUR_LATE_IDS.rooms.some((r) => k.startsWith(`room.${r.id}.`) || r.objects.some((o) => k.startsWith(`obj.${o.id}.`))) ||
  HARBOUR_LATE_IDS.goals.some((id) => k.startsWith(`goal.${id}.`)) ||
  HARBOUR_LATE_IDS.clues.some((id) => k === `clue.${id}`) ||
  ['item.log.', 'dlg.successor.', 'deduce.rewind-rule.stern-locker', 'era.harbour-late.', 'chapter.harbour-late'].some((p) => k.startsWith(p));
/** Text keys that belong to chapter 8 (the hill generations later: the revisited hill, quarry, river bend and circle). */
const BRONZE_LATE_IDS = {
  scenes: BRONZE_LATE_SCENES.map((sc) => sc.id),
  rooms: [QUARRY_LATE, RIVER_LATE, CIRCLE_LATE],
  goals: BRONZE_LATE_GOALS.map((g) => g.id),
  clues: ['hill-strangers', 'diamond-scratch', 'raiser']
};
const isChapter8Key = (k: string): boolean =>
  BRONZE_LATE_IDS.scenes.some((id) => k.startsWith(`scene.${id}.`) || k.startsWith(`hs.${id}.`)) ||
  BRONZE_LATE_IDS.rooms.some((r) => k.startsWith(`room.${r.id}.`) || r.objects.some((o) => k.startsWith(`obj.${o.id}.`))) ||
  BRONZE_LATE_IDS.goals.some((id) => k.startsWith(`goal.${id}.`)) ||
  BRONZE_LATE_IDS.clues.some((id) => k === `clue.${id}`) ||
  ['item.basket.', 'item.acorns.', 'dlg.keeper.', 'deduce.diamond-scratch.', 'era.bronze-late.', 'chapter.grove'].some((p) => k.startsWith(p));
/** Text keys that belong to chapter 9 (the second traveller's trail: the keel gallery and three rooms). */
const TRAIL_IDS = {
  scenes: TRAIL_SCENES.map((sc) => sc.id),
  rooms: [SPUR, HYDRO, RELAY],
  goals: TRAIL_GOALS.map((g) => g.id),
  clues: ['cap-seat', 'worn-frame', 'chief-tuner', 'older-voice', 'traveller']
};
const isChapter9Key = (k: string): boolean =>
  TRAIL_IDS.scenes.some((id) => k.startsWith(`scene.${id}.`) || k.startsWith(`hs.${id}.`)) ||
  TRAIL_IDS.rooms.some((r) => k.startsWith(`room.${r.id}.`) || r.objects.some((o) => k.startsWith(`obj.${o.id}.`))) ||
  TRAIL_IDS.goals.some((id) => k.startsWith(`goal.${id}.`)) ||
  TRAIL_IDS.clues.some((id) => k === `clue.${id}`) ||
  ['item.cradle.', 'item.node.', 'dlg.ilo-keel.', 'combo.cap.cradle', 'deduce.cap-seat.', 'deduce.chief-tuner.', 'chapter.trail'].some((p) => k.startsWith(p));
/** Text keys that belong to chapter 10 (the far-future station: the old bay and three rooms). */
const FAR_IDS = {
  scenes: FAR_SCENES.map((sc) => sc.id),
  rooms: [FAR_GARDEN, FAR_RING, FAR_HEART],
  goals: FAR_GOALS.map((g) => g.id),
  clues: ['tide-chart', 'undoable', 'tide-read']
};
const isChapter10Key = (k: string): boolean =>
  FAR_IDS.scenes.some((id) => k.startsWith(`scene.${id}.`) || k.startsWith(`hs.${id}.`)) ||
  FAR_IDS.rooms.some((r) => k.startsWith(`room.${r.id}.`) || r.objects.some((o) => k.startsWith(`obj.${o.id}.`))) ||
  FAR_IDS.goals.some((id) => k.startsWith(`goal.${id}.`)) ||
  FAR_IDS.clues.some((id) => k === `clue.${id}`) ||
  ['item.battery.', 'item.chart.', 'dlg.chief-far.', 'dlg.ilo-far.', 'deduce.line-kept.', 'era.far.', 'chapter.far'].some((p) => k.startsWith(p));
/** Text keys that belong to chapters 11 to 13 (the station twice, the anchor, the finale). */
const keysOf =
  (scenes: readonly { readonly id: string }[], rooms: readonly { readonly id: string; readonly objects: readonly { readonly id: string }[] }[], goals: readonly { readonly id: string }[], clues: readonly string[], prefixes: readonly string[]) =>
  (k: string): boolean =>
    scenes.some(({ id }) => k.startsWith(`scene.${id}.`) || k.startsWith(`hs.${id}.`)) ||
    rooms.some((r) => k.startsWith(`room.${r.id}.`) || r.objects.some((o) => k.startsWith(`obj.${o.id}.`))) ||
    goals.some(({ id }) => k.startsWith(`goal.${id}.`)) ||
    clues.some((id) => k === `clue.${id}`) ||
    prefixes.some((p) => k.startsWith(p));
const isChapter11Key = keysOf(LAYERS_SCENES, [TWIN_LAB, TWIN_TANK, TWIN_DOORS], LAYERS_GOALS, ['drift-clock', 'in-step', 'founders-key'], ['item.coupling.', 'item.seal-key.', 'dlg.chief-seam.', 'deduce.drift-clock.', 'chapter.layers']);
const isChapter12Key = keysOf(JOINT_SCENES, [IN_STEP, THREE_RINGS, SPLICE], JOINT_GOALS, ['ring-marks', 'her-beat', 'ring-plan', 'one-night'], ['dlg.chief-joint.', 'deduce.her-beat.', 'chapter.joint']);
const isChapter13Key = keysOf(FINALE_SCENES, [RETUNE, LAST_RUN], FINALE_GOALS, ['fold-setting'], ['dlg.two-chiefs.', 'deduce.founders-key.', 'chapter.last', 'ending.steady-end', 'ending.keeper-end']);
const c = compile(ADVENTURE_B);
const play = (actions: readonly Action[], from: AdventureState = initialState(c, 1)): AdventureState =>
  actions.reduce((s, a) => {
    const r = step(c, s, a);
    expect(r.out.ok, JSON.stringify(a)).toBe(true);
    return r.state;
  }, from);

/** Lets a thing run backwards for so many beats. */
const back = (obj: string, beats: number): Action[] => [{ a: 'power', power: 'rewind', obj }, { a: 'wait', beats }];

describe('Adventure B (chapters 1–13): content', () => {
  it('the golden walkthrough plays the thirteen chapters to an ending (end state pinned)', () => {
    const end = play(WALKTHROUGH);
    expect(end.ended).toBe('steady-end');
    expect(end.chapter).toBe(13);
    expect(end.time?.stages).toEqual({
      duct: 1,
      lab: 1,
      quarry: 1,
      river: 1,
      circle: 1,
      yard: 1,
      lock: 1,
      wall: 1,
      stores: 1,
      lift: 1,
      shear: 1,
      'night-duct': 1,
      'night-lab': 1,
      'night-rig': 1,
      hoist: 1,
      raise: 1,
      wedge: 1,
      'late-wall': 1,
      'late-yard': 1,
      'late-lock': 1,
      'quarry-late': 1,
      'river-late': 1,
      'circle-late': 1,
      spur: 1,
      hydro: 1,
      relay: 1,
      'far-garden': 1,
      'far-ring': 1,
      'far-heart': 1,
      'twin-lab': 1,
      'twin-tank': 1,
      'twin-doors': 1,
      'in-step': 1,
      'three-rings': 1,
      splice: 1,
      retune: 1,
      'last-run': 1
    });
    expect([...end.goalsDone].sort()).toEqual(ADVENTURE_B.goals.map((g) => g.id).sort());
    // Pinned: a change of this number means the content or the engine changed the walkthrough's outcome.
    expect(stateHash(end)).toBe(PINNED_END_HASH);
  });

  it('powers come from the story: hold after the deduction (capacity 1), slow after the second deduction and the chief’s card', () => {
    const s0 = initialState(c, 1);
    expect(s0.flags['p-hold'] ?? 0).toBe(0);
    const afterBay = play(BAY_WALK);
    expect(afterBay.flags).toMatchObject({ 'p-hold': 1, capacity: 1 });
    expect(afterBay.flags['p-slow'] ?? 0).toBe(0);
    expect(play(RING_WALK, play(DUCT_WALK, afterBay)).flags['p-slow']).toBe(1);
  });

  it('duct: Ilo comes along in the tuner and says, on entry, what the tuner does and which fan to watch', () => {
    const inDuct = play(BAY_WALK);
    expect(inDuct.log.slice(-2)).toEqual(['hs.bay.grille.use.0', 'scene.duct.enter.0']);
    // Past the held near fan, Ilo comments (that rule is only reached while the fan is held: otherwise its draft pushes back).
    expect(play(DUCT_WALK.slice(0, 4), inDuct).log.at(-1)).toBe('hs.duct.crawl.use.1');
    for (const l of SUPPORTED_LOCALES) {
      expect(texts[l]?.['scene.duct.enter.0'], l).toBeTruthy();
      expect(texts[l]?.['obj.crawler.pushed-a'], l).toBeTruthy();
    }
  });

  it('chapter 4: the chapter-1 ring and duct, reached by the map, greet you as they are now (no core in your arms, no fan advice)', () => {
    const changed = play([...CHAPTER_1_WALK, ...CHAPTER_2_WALK, ...CHAPTER_3_WALK]);
    expect(changed.scene).toBe('bay');
    const ring = play([{ a: 'travel', scene: 'ring' }], changed);
    expect(ring.log.at(-1)).toBe('scene.ring.enter.2');
    expect(play([{ a: 'examine', hs: 'window' }], ring).log.at(-1)).toBe('hs.ring.window.examine.1');
    expect(play([{ a: 'travel', scene: 'duct' }], changed).log.at(-1)).toBe('scene.duct.enter.1');
    // In chapter 1 the core comes back with you from the lab: that arrival keeps its own line.
    expect(play([...BAY_WALK, ...DUCT_WALK, ...RING_WALK, ...LAB_WALK]).log).toContain('scene.ring.enter.1');
  });

  it('ring: the dock takes the chief’s card only once you know what the lab needs (port + recorder → slow)', () => {
    const atRing = play([...BAY_WALK, ...DUCT_WALK]);
    const withCard = play([{ a: 'take', hs: 'jacket' }], atRing);
    const refused = play([{ a: 'useItem', item: 'card', hs: 'dock' }], withCard);
    expect(refused.log.at(-1)).toBe('hs.ring.dock.item.card.1');
    expect(refused.flags['p-slow'] ?? 0).toBe(0);
    expect(refused.items).toContain('card');
    // The jacket stays (its recorder), its pockets empty.
    expect(play([{ a: 'take', hs: 'jacket' }], refused).log.at(-1)).toBe('hs.ring.jacket.take.1');
    const known = play([{ a: 'examine', hs: 'jacket' }, { a: 'examine', hs: 'lab-door' }, { a: 'deduce', x: 'chief-voice', y: 'lab-timing' }], refused);
    expect(known.clues).toContain('slow-plan');
    const unsealed = play([{ a: 'useItem', item: 'card', hs: 'dock' }], known);
    expect(unsealed.log.at(-1)).toBe('hs.ring.dock.item.card.0');
    expect(unsealed.flags['p-slow']).toBe(1);
    // Before slow, Ilo sends you to the port; at the lab, Ilo says why slow helps.
    expect(play([{ a: 'use', hs: 'lab-door' }], known).log.at(-1)).toBe('hs.ring.lab-door.use.2');
    expect(play([{ a: 'use', hs: 'lab-door' }], unsealed).log.at(-1)).toBe('hs.ring.lab-door.use.1');
  });

  it('ring: the window, the board and Ilo’s topics on the fold and the chief are story only (no state beyond the log)', () => {
    const atRing = play([...BAY_WALK, ...DUCT_WALK]);
    const told = play(RING_WALK.slice(0, 9), atRing);
    const keep = (s: AdventureState) => [s.scene, s.flags, s.items, s.used, s.clues, s.goalsDone, s.time];
    // Asking Ilo about the lab is the one step that learns something (the chief's card).
    expect(keep(told)).toEqual(keep(play([{ a: 'talk', hs: 'speaker' }, { a: 'choose', option: 'lab' }, { a: 'choose', option: 'bye' }], atRing)));
    expect(told.log).toEqual(expect.arrayContaining(['hs.ring.window.examine.0', 'hs.ring.board.examine.0', 'dlg.ilo.fold', 'dlg.ilo.chief']));
  });

  it('duct: with capacity 1 the far fan cannot be held while the near one still is', () => {
    const inDuct = play(BAY_WALK);
    const between = play(DUCT_WALK.slice(0, 4), inDuct);
    expect(step(c, between, { a: 'power', power: 'hold', obj: 'fan-b' }).out).toEqual({ ok: false, reason: 'capacity' });
  });

  it('duct: crawling into a turning fan is harmless — its draft pushes you back', () => {
    const inDuct = play(BAY_WALK);
    const pushed = play([{ a: 'wait', beats: 2 }, { a: 'use', hs: 'crawl' }, { a: 'wait', beats: 1 }], inDuct);
    expect(pushed.scene).toBe('duct');
    expect(pushed.log.at(-1)).toBe('hs.duct.crawl.use.0');
    // Positions are `stateIndex × every × TICKS` (every = 2, four ticks to a beat): pushed-a is the crawler's sixth state.
    expect(pushed.time?.room?.objects['crawler']).toBe(5 * 2 * TICKS);
  });

  it('lab: without slow the shutter shuts first (harmless failure); Reset room restores the entry state', () => {
    const atLab = play([...BAY_WALK, ...DUCT_WALK, ...RING_WALK]);
    const failed = play([{ a: 'use', hs: 'plate' }, { a: 'use', hs: 'core' }, { a: 'take', hs: 'core' }, { a: 'wait', beats: 1 }], atLab);
    expect(failed.log).toContain('room.lab.failed.0');
    expect(step(c, failed, { a: 'use', hs: 'doorway' }).state.log.at(-1)).toBe('hs.lab.doorway.use.1');
    const reset = step(c, failed, { a: 'resetRoom' }).state;
    expect(reset.time?.room?.objects).toEqual(atLab.time?.room?.objects);
  });

  it('lab: the shutter is marked for slow only, so hold is refused as "not marked"', () => {
    const atLab = play([...BAY_WALK, ...DUCT_WALK, ...RING_WALK]);
    expect(step(c, atLab, { a: 'power', power: 'hold', obj: 'shutter' }).out).toEqual({ ok: false, reason: 'not-marked' });
  });

  it('stays within the text budget (design § 4.2: about as many words per chapter as chapter 1, ≈ 2 k)', () => {
    // Words a player can read: a hotspot with examine rules never shows its description (only an old save's log might),
    // nor does a scene whose description variants end in one without a condition.
    const unshown = new Set([
      ...ADVENTURE_B.scenes.flatMap((sc) => sc.hotspots.filter((h) => h.on?.examine).map((h) => `hs.${sc.id}.${h.id}.desc`)),
      ...ADVENTURE_B.scenes.filter((sc) => sc.desc?.some((d) => d.when === undefined)).map((sc) => `scene.${sc.id}.desc`)
    ]);
    const count = (keys: readonly string[]) => keys.reduce((n, k) => n + (unshown.has(k) ? 0 : (texts.en?.[k] ?? '').split(/\s+/).length), 0);
    const all = Object.keys(texts.en ?? {});
    const chapter2 = all.filter(isChapter2Key);
    expect(chapter2.length).toBeGreaterThan(150);
    // A little above: the quarry, river and circle describe themselves after their room changes them (checker rule P18).
    expect(count(chapter2)).toBeLessThan(2300);
    const chapter3 = all.filter(isChapter3Key);
    expect(chapter3.length).toBeGreaterThan(150);
    expect(count(chapter3)).toBeGreaterThan(1800);
    // A little above: the yard and the lock describe themselves after their room changes them (checker rule P18).
    expect(count(chapter3)).toBeLessThan(2500);
    const chapter4 = all.filter(isChapter4Key);
    expect(chapter4.length).toBeGreaterThan(150);
    expect(count(chapter4)).toBeGreaterThan(2000);
    expect(count(chapter4)).toBeLessThan(2400);
    const chapter5 = all.filter(isChapter5Key);
    expect(chapter5.length).toBeGreaterThan(150);
    expect(count(chapter5)).toBeGreaterThan(1800);
    expect(count(chapter5)).toBeLessThan(2400);
    const chapter6 = all.filter(isChapter6Key);
    expect(chapter6.length).toBeGreaterThan(150);
    expect(count(chapter6)).toBeGreaterThan(1800);
    // A little above the others: the wedging's two hammers and the signal need their own texts.
    expect(count(chapter6)).toBeLessThan(2600);
    const chapter7 = all.filter(isChapter7Key);
    expect(chapter7.length).toBeGreaterThan(150);
    expect(count(chapter7)).toBeGreaterThan(2000);
    expect(count(chapter7)).toBeLessThan(2700);
    // Chapter 1 (and the shared texts) is the introduction: since the owner's playtest (2026-12-08) Ilo guides the duct
    // and the ring has its own story and the slow deduction, so it is allowed a little more than the others (≈ 2 550).
    const chapter8 = all.filter(isChapter8Key);
    expect(chapter8.length).toBeGreaterThan(150);
    expect(count(chapter8)).toBeGreaterThan(2400);
    expect(count(chapter8)).toBeLessThan(2900);
    const chapter9 = all.filter(isChapter9Key);
    expect(chapter9.length).toBeGreaterThan(150);
    expect(count(chapter9)).toBeGreaterThan(2400);
    expect(count(chapter9)).toBeLessThan(3200);
    const chapter10 = all.filter(isChapter10Key);
    expect(chapter10.length).toBeGreaterThan(150);
    expect(count(chapter10)).toBeGreaterThan(2000);
    expect(count(chapter10)).toBeLessThan(2800);
    for (const isKey of [isChapter11Key, isChapter12Key, isChapter13Key]) {
      const keys = all.filter(isKey);
      expect(keys.length).toBeGreaterThan(100);
      expect(count(keys)).toBeGreaterThan(1500);
      expect(count(keys)).toBeLessThan(2800);
    }
    expect(count(all.filter((k) => !isChapter2Key(k) && !isChapter3Key(k) && !isChapter4Key(k) && !isChapter5Key(k) && !isChapter6Key(k) && !isChapter7Key(k) && !isChapter8Key(k) && !isChapter9Key(k) && !isChapter10Key(k) && !isChapter11Key(k) && !isChapter12Key(k) && !isChapter13Key(k)))).toBeLessThan(2600);
  });

  it('has no text that names a direction a mirrored layout would contradict', () => {
    for (const t of Object.values(texts.en ?? {})) expect(t).not.toMatch(/\b(left|right)\b/i);
    for (const t of Object.values(texts.de ?? {})) expect(t).not.toMatch(/\b(links|rechts)\b/i);
  });

  // ── Chapter 2: the Bronze-Age site ──────────────────────────────────────────────────────────────

  const atHill = (): AdventureState => play(CHAPTER_1_WALK);
  const afterHill = (): AdventureState => play(HILL_WALK, atHill());
  const inQuarry = (): AdventureState => play(QUARRY_WALK.slice(0, 1), afterHill());
  const inRiver = (): AdventureState => play(RIVER_WALK.slice(0, 1), play(QUARRY_WALK, afterHill()));
  const inCircle = (): AdventureState => play(CIRCLE_WALK.slice(0, 1), play([...QUARRY_WALK, ...RIVER_WALK], afterHill()));

  it('the chapter turn: the core in the dock ends chapter 1 and the fold travels to the Bronze-Age hill', () => {
    const r = CHAPTER_1_WALK.slice(0, -1).reduce((s, a) => step(c, s, a).state, initialState(c, 1));
    const turn = step(c, r, CHAPTER_1_WALK.at(-1) as Action);
    expect(turn.out.ok && turn.out.events).toEqual(
      expect.arrayContaining([{ type: 'chapter', chapter: 'station' }, { type: 'era', era: 'bronze' }, { type: 'moved', scene: 'hill' }])
    );
    expect(turn.state).toMatchObject({ scene: 'hill', chapter: 1, ended: null });
    expect(c.scenes.get(turn.state.scene)?.era).toBe('bronze');
    // Chapters are one way: no map travel back to the station (another era), and the room scenes are off the map.
    expect(step(c, turn.state, { a: 'travel', scene: 'ring' }).out.ok).toBe(false);
  });

  it('rewind comes from the story: the elder gives the chip of the cracked stone; held to the tuner it unseals rewind', () => {
    const s = atHill();
    expect(s.flags['p-rewind'] ?? 0).toBe(0);
    expect(step(c, s, { a: 'use', hs: 'quarry-path' }).state.scene).toBe('hill');
    const unsealed = play(HILL_WALK.slice(0, 7), s);
    expect(unsealed.flags['p-rewind']).toBe(1);
    expect(unsealed.used).toContain('shard');
    // Capacity stays 1 in this chapter.
    expect(unsealed.flags['capacity']).toBe(1);
  });

  it('the river opens only after the deduced plan has been shown to the elder (P2: the conclusion becomes a gesture)', () => {
    const before = play(HILL_WALK.slice(0, 8), atHill());
    expect(step(c, before, { a: 'use', hs: 'river-path' }).state.scene).toBe('hill');
    const deduced = play(HILL_WALK.slice(8, 9), before);
    expect(deduced.clues).toContain('raft-plan');
    expect(step(c, deduced, { a: 'use', hs: 'river-path' }).state.scene).toBe('hill');
    expect(step(c, afterHill(), { a: 'use', hs: 'river-path' }).state.scene).toBe('river');
  });

  it('quarry: the slab is marked for rewind only; by the time you are down it has cracked, and only rewind brings it back across', () => {
    const q = inQuarry();
    expect(step(c, q, { a: 'power', power: 'hold', obj: 'slab' }).out).toEqual({ ok: false, reason: 'not-marked' });
    const down = play([{ a: 'use', hs: 'stake' }, { a: 'use', hs: 'slope' }, { a: 'wait', beats: 1 }], q);
    expect(down.log.at(-1)).toBe('hs.quarry.slope.use.0');
    expect(holds({ obj: 'slab', is: 'cracked' }, down, c)).toBe(true);
    expect(step(c, down, { a: 'use', hs: 'slab' }).state.log.at(-1)).toBe('hs.quarry.slab.use.1');
    // Climbing down first leaves the stake out of reach (you can climb back up).
    const early = play([{ a: 'use', hs: 'slope' }, { a: 'use', hs: 'stake' }, { a: 'wait', beats: 1 }], q);
    expect(early.log.at(-1)).toBe('hs.quarry.stake.use.1');
    // Rewinding two frames puts it back at the brink: freed, it slides again and lies across while you wait below.
    const again = play([...back('slab', 2), { a: 'wait', beats: 1 }, { a: 'use', hs: 'slab' }], down);
    expect(again.scene).toBe('hill');
    expect(again.items).toContain('packers');
  });

  it('river: the current only carries the beam away; rewinding the raft brings it back up, and a broken raft comes back whole', () => {
    const r = inRiver();
    // Loaded at the bend, the beam rides on to the rapids, where the raft breaks apart.
    const broken = play([{ a: 'wait', beats: 2 }, { a: 'use', hs: 'beam' }, { a: 'wait', beats: 7 }], r);
    expect(holds({ obj: 'raft', is: 'broken' }, broken, c)).toBe(true);
    expect(holds({ obj: 'beam', is: 'loaded' }, broken, c)).toBe(true);
    // Rewinding one frame makes the raft whole again; the beam is still lashed to it.
    const whole = play(back('raft', 1), broken);
    expect(holds({ obj: 'raft', is: 'rapids' }, whole, c)).toBe(true);
    expect(holds({ obj: 'beam', is: 'loaded' }, whole, c)).toBe(true);
    // Left to run backwards, all the way to the landing: the people pull the beam ashore and the room is solved.
    const home = play(back('raft', 4), broken);
    expect(home.time?.stages['river']).toBe(1);
    expect(home.scene).toBe('hill');
    // Trying to carry the beam is refused in words (it needs the raft at the bank).
    expect(step(c, r, { a: 'use', hs: 'beam' }).state.log.at(-1)).toBe('hs.river.beam.use.1');
    expect(step(c, r, { a: 'power', power: 'hold', obj: 'raft' }).out).toEqual({ ok: false, reason: 'not-marked' });
  });

  it('circle: packing first lets the stone lean and fall (harmless failure); Reset room restores the entry state', () => {
    const at = inCircle();
    const fell = play([{ a: 'use', hs: 'chock' }, { a: 'wait', beats: 2 }, { a: 'useItem', item: 'packers', hs: 'pit' }, { a: 'wait', beats: 3 }], at);
    expect(fell.log).toContain('room.circle.failed.0');
    expect(fell.flags['stone-raised'] ?? 0).toBe(0);
    expect(step(c, fell, { a: 'resetRoom' }).state.time?.room?.objects).toEqual(at.time?.room?.objects);
  });

  it('circle: hold takes the one unit of capacity, rewind needs none; the stone marked for hold only, the boulder for rewind only', () => {
    const held = play(CIRCLE_WALK.slice(1, 4), inCircle());
    expect(held.time?.room?.effects).toEqual({ stone: 'hold' });
    expect(step(c, held, { a: 'power', power: 'rewind', obj: 'stone' }).out).toEqual({ ok: false, reason: 'not-marked' });
    expect(step(c, held, { a: 'power', power: 'hold', obj: 'rammer' }).out).toEqual({ ok: false, reason: 'not-marked' });
    // Packing goes in only around a standing stone.
    expect(step(c, inCircle(), { a: 'useItem', item: 'packers', hs: 'pit' }).state.log.at(-1)).toBe('hs.circle.pit.item.packers.1');
    const done = play(CIRCLE_WALK.slice(4), held);
    expect(done.flags['stone-raised']).toBe(1);
    expect(done.used).toContain('packers');
  });

  it('forward causality (T7): the raised stone is a Bronze-Age fact; the derived links hold in the later eras once it is set', () => {
    expect(ADVENTURE_B.flags['stone-raised']).toEqual({ max: 1, era: 'bronze' });
    const end = play([...CHAPTER_1_WALK, ...CHAPTER_2_WALK, ...CHAPTER_3_WALK.slice(0, -1)]);
    expect(end.scene).toBe('wall');
    expect(end.flags['stone-raised']).toBe(1);
    // On the harbour wall the station's link (era "now") does not hold yet; in a station scene with the fact set, it does.
    expect(holds({ link: 'circle-stands' }, end, c)).toBe(false);
    expect(holds({ link: 'circle-stands' }, { ...end, scene: 'ring' }, c)).toBe(true);
    expect(holds({ link: 'circle-stands' }, { ...end, scene: 'ring', flags: { ...end.flags, 'stone-raised': 0 } }, c)).toBe(false);
    // The harbour's link holds in the harbour (and later), never in the Bronze Age itself.
    expect(holds({ link: 'circle-whole' }, end, c)).toBe(true);
    expect(holds({ link: 'circle-whole' }, { ...end, scene: 'circle' }, c)).toBe(false);
    expect(holds({ link: 'circle-whole' }, { ...end, flags: { ...end.flags, 'stone-raised': 0 } }, c)).toBe(false);
  });

  // ── Chapter 3: the harbour town ─────────────────────────────────────────────────────────────────

  const atQuay = (): AdventureState => play([...CHAPTER_1_WALK, ...CHAPTER_2_WALK]);
  const afterQuay = (): AdventureState => play(QUAY_WALK, atQuay());
  const inYard = (): AdventureState => play(YARD_WALK.slice(0, 1), afterQuay());
  const inLock = (): AdventureState => play(LOCK_WALK.slice(0, 1), play(YARD_WALK, afterQuay()));
  const inWall = (): AdventureState => play(WALL_WALK.slice(0, 1), play([...YARD_WALK, ...LOCK_WALK, ...GUN_WALK], afterQuay()));
  const refusal = (s: AdventureState, a: Action) => step(c, s, a).out;

  it('the chapter turn: the stone set in the circle ends chapter 2, and the fold carries the technician on to the harbour', () => {
    const before = play([...CHAPTER_1_WALK, ...CHAPTER_2_WALK.slice(0, -1)]);
    const turn = step(c, before, CHAPTER_2_WALK.at(-1) as Action);
    expect(turn.out.ok && turn.out.events).toEqual(
      expect.arrayContaining([{ type: 'chapter', chapter: 'site' }, { type: 'era', era: 'harbour' }, { type: 'moved', scene: 'quay' }])
    );
    expect(turn.state).toMatchObject({ scene: 'quay', chapter: 2, ended: null });
    expect(c.scenes.get('quay')?.era).toBe('harbour');
    // One way: no map travel back to the Bronze Age; the room scenes are off the map.
    expect(step(c, turn.state, { a: 'travel', scene: 'hill' }).out.ok).toBe(false);
    expect(ADVENTURE_B.eras?.map((e) => e.id)).toEqual(['bronze', 'bronze-late', 'harbour', 'harbour-late', 'founding', 'calibration', 'now', 'far']);
  });

  it('hasten comes from the story: through the spyglass, the circle raised in the Bronze Age unseals it (capacity stays 1)', () => {
    const s = atQuay();
    expect(s.flags['p-hasten'] ?? 0).toBe(0);
    // The crane yard opens once the harbour master has asked for help with the brig.
    expect(step(c, s, { a: 'use', hs: 'yard-path' }).state.log.at(-1)).toBe('hs.quay.yard-path.use.2');
    const glass = play(QUAY_WALK.slice(0, 5), s);
    expect(glass.items).toContain('spyglass');
    const unsealed = play(QUAY_WALK.slice(5, 6), glass);
    expect(unsealed.flags['p-hasten']).toBe(1);
    expect(unsealed.flags['capacity']).toBe(1);
    expect(unsealed.used).toContain('spyglass');
    expect(unsealed.clues).toContain('hasten-rule');
  });

  it('the lock opens only after the deduced plan was told and the last cask is aboard (P2: the conclusion becomes a topic)', () => {
    const before = play(QUAY_WALK.slice(0, 7), atQuay());
    expect(step(c, before, { a: 'use', hs: 'lock-path' }).state.log.at(-1)).toBe('hs.quay.lock-path.use.3');
    const deduced = play(QUAY_WALK.slice(7, 8), before);
    expect(deduced.clues).toContain('tide-plan');
    const told = play(QUAY_WALK.slice(8), deduced);
    expect(told.flags['lock-ready']).toBe(1);
    // The cask is still in the crane yard.
    expect(step(c, told, { a: 'use', hs: 'lock-path' }).state.log.at(-1)).toBe('hs.quay.lock-path.use.2');
    expect(play(YARD_WALK, told).scene).toBe('quay');
    expect(step(c, play(YARD_WALK, told), { a: 'use', hs: 'lock-path' }).state.scene).toBe('lock');
    // The harbour wall waits for the brig.
    expect(step(c, told, { a: 'use', hs: 'wall-path' }).state.log.at(-1)).toBe('hs.quay.wall-path.use.1');
  });

  it('yard: the arm is marked for hold only, the crate for rewind only; once the arm swings, the crate runs back only to mid-fall and the text says why', () => {
    const y = inYard();
    expect(refusal(y, { a: 'power', power: 'hold', obj: 'crate' })).toEqual({ ok: false, reason: 'not-marked' });
    expect(refusal(y, { a: 'power', power: 'rewind', obj: 'arm' })).toEqual({ ok: false, reason: 'not-marked' });
    expect(refusal(y, { a: 'power', power: 'hasten', obj: 'crate' })).toEqual({ ok: false, reason: 'not-marked' });
    // Rolling the cask before the crate is down does nothing but say so.
    expect(step(c, y, { a: 'use', hs: 'cask' }).state.log.at(-1)).toBe('hs.yard.cask.use.1');
    // Without the hold: the crate lands, the cask goes in, but meanwhile the arm swings into the hook's place.
    const loaded = play([{ a: 'wait', beats: 2 }, { a: 'use', hs: 'cask' }, { a: 'wait', beats: 1 }], y);
    expect(holds({ obj: 'arm', is: 'swinging' }, loaded, c)).toBe(true);
    // Back to mid-fall is fine: the cask rides with the crate (rule T4).
    const midFall = play(back('crate', 1), loaded);
    expect([holds({ obj: 'crate', is: 'falling' }, midFall, c), holds({ obj: 'cask', is: 'crate' }, midFall, c)]).toEqual([true, true]);
    // The hook's place is taken: the rewind ends there, the crate waits for no one and falls again with the cask.
    const stopped = play([{ a: 'wait', beats: 1 }], midFall);
    expect(stopped.log.filter((k) => k === 'obj.crate.blocked.0')).toHaveLength(1);
    expect(stopped.time?.room?.effects['crate']).toBeUndefined();
    expect(holds({ obj: 'crate', is: 'hook' }, stopped, c)).toBe(false);
    expect(holds({ obj: 'crate', is: 'ground' }, play([{ a: 'wait', beats: 1 }], stopped), c)).toBe(true);
    // The arm comes across: the harmless failure; Reset room restores the entry state.
    const across = play([{ a: 'wait', beats: 1 }], loaded);
    expect(across.log).toContain('room.yard.failed.0');
    expect(step(c, across, { a: 'resetRoom' }).state.time?.room?.objects).toEqual(y.time?.room?.objects);
    // Held in time, the arm stays away and the crate rides back up to the hook, cask and all.
    const done = play(YARD_WALK.slice(1), y);
    expect(done.time?.stages['yard']).toBe(1);
    expect(done.scene).toBe('quay');
  });

  it('lock: the tide is marked for slow and hasten; it rests at low water until hastened, and hastened twice it rushes to high water', () => {
    const l = inLock();
    expect(refusal(l, { a: 'power', power: 'hold', obj: 'tide' })).toEqual({ ok: false, reason: 'not-marked' });
    // Waiting moves nothing: low water has stalled (a rest state).
    expect(play([{ a: 'wait', beats: 6 }], l).time?.room?.objects).toEqual(l.time?.room?.objects);
    expect(step(c, l, { a: 'use', hs: 'gate' }).state.log.at(-1)).toBe('hs.lock.gate.use.1');
    expect(step(c, l, { a: 'use', hs: 'capstan' }).state.log.at(-1)).toBe('hs.lock.capstan.use.3');
    const hastened = play([{ a: 'power', power: 'hasten', obj: 'tide' }, { a: 'wait', beats: 1 }], l);
    expect(holds({ obj: 'tide', is: 'flooding' }, hastened, c)).toBe(true);
    const over = play([{ a: 'wait', beats: 2 }], hastened);
    expect(holds({ obj: 'tide', is: 'high' }, over, c)).toBe(true);
    expect(over.log).toContain('room.lock.failed.0');
    expect(step(c, over, { a: 'resetRoom' }).state.time?.room?.objects).toEqual(l.time?.room?.objects);
  });

  it('lock: at normal speed level water lasts three beats, one too few: the current pushes the brig back and high water shuts the gates', () => {
    const level = play(LOCK_WALK.slice(1, 5), inLock());
    expect(holds({ obj: 'tide', is: 'level' }, level, c)).toBe(true);
    const pushed = play([{ a: 'use', hs: 'gate' }, { a: 'use', hs: 'capstan' }, { a: 'use', hs: 'capstan' }, { a: 'wait', beats: 1 }], level);
    expect(holds({ obj: 'brig', is: 'basin' }, pushed, c)).toBe(true);
    expect(holds({ obj: 'gate', is: 'shut' }, pushed, c)).toBe(true);
    expect(pushed.log).toContain('room.lock.failed.0');
    // Slowed, it holds level long enough; solving raises the capacity to 2.
    const done = play(LOCK_WALK.slice(5), level);
    expect(done.time?.stages['lock']).toBe(1);
    expect(done.flags['capacity']).toBe(2);
  });

  it('wall: hastening the fog alone lets the fuse fire into fog (harmless failure); the fuse is not marked for rewind', () => {
    const w = inWall();
    expect(refusal(w, { a: 'power', power: 'rewind', obj: 'fuse' })).toEqual({ ok: false, reason: 'not-marked' });
    expect(refusal(w, { a: 'power', power: 'hold', obj: 'bar' })).toEqual({ ok: false, reason: 'not-here' });
    const fogged = play([{ a: 'power', power: 'hasten', obj: 'fog' }, { a: 'wait', beats: 2 }], w);
    expect(holds({ obj: 'ship', is: 'back' }, fogged, c)).toBe(true);
    expect(fogged.log).toContain('room.wall.failed.0');
    // Holding the fuse alone stops nothing else: the fog lies still while it is not hastened.
    const held = play([{ a: 'power', power: 'hold', obj: 'fuse' }, { a: 'wait', beats: 5 }], w);
    expect(holds({ obj: 'fog', is: 'thick' }, held, c)).toBe(true);
    // With capacity 1 (as before the lock), the second effect is refused.
    const one = { ...held, flags: { ...held.flags, capacity: 1 } };
    expect(refusal(one, { a: 'power', power: 'hasten', obj: 'fog' })).toEqual({ ok: false, reason: 'capacity' });
    // With two effects at once: hold the fuse, hasten the fog until it is gone, release the fuse.
    const sailed = play([{ a: 'power', power: 'hasten', obj: 'fog' }, { a: 'wait', beats: 3 }, { a: 'release', obj: 'fuse' }, { a: 'wait', beats: 2 }], held);
    expect(sailed).toMatchObject({ ended: null, scene: 'bay', chapter: 3 });
  });

  it('every chapter-3 room needs two distinct powers on its walkthrough (design goal for B2–B6)', () => {
    const powers = (walk: readonly Action[]) => new Set(walk.flatMap((a) => (a.a === 'power' ? [a.power] : [])));
    expect(powers(YARD_WALK)).toEqual(new Set(['hold', 'rewind']));
    expect(powers(LOCK_WALK)).toEqual(new Set(['hasten', 'slow']));
    expect(powers(WALL_WALK)).toEqual(new Set(['hasten', 'hold']));
  });

  it('the harbour fact: the brig crossing the bar is a fact of the harbour era, and it ends the chapter', () => {
    expect(ADVENTURE_B.flags['brig-sailed']).toEqual({ max: 1, era: 'harbour' });
    const end = play([...CHAPTER_1_WALK, ...CHAPTER_2_WALK, ...CHAPTER_3_WALK]);
    expect(end).toMatchObject({ ended: null, scene: 'bay', chapter: 3 });
    expect(end.flags['brig-sailed']).toBe(1);
  });

  // ── Chapter 4: the station now, changed ─────────────────────────────────────────────────────────

  const atBay = (): AdventureState => play([...CHAPTER_1_WALK, ...CHAPTER_2_WALK, ...CHAPTER_3_WALK]);
  const atSpine = (): AdventureState => play(BAY_NOW_WALK, atBay());
  const inStores = (): AdventureState => play(STORES_WALK.slice(0, 1), atSpine());
  const inLift = (): AdventureState => play(LIFT_WALK.slice(0, 1), play(STORES_WALK, atSpine()));
  const afterLift = (): AdventureState => play(LIFT_WALK, play(STORES_WALK, atSpine()));
  const inShear = (): AdventureState => play(SHEAR_WALK.slice(0, 1), play(ANCHOR_WALK, afterLift()));
  /**
   * Exhaustive search of a room from its entry (every in-room action, Reset room and leaving left out): can the stage be
   * solved with the given capacity? Room states are compared without the tick count, so the search is finite; it moves
   * beat by beat, like the checker (longer waits and single ticks are left out).
   *
   * A fast cross-check only: the authority for "no way with fewer powers or less capacity" is the checker's P15/P16 over
   * the whole adventure's graph (content.slow.test.ts). To stay fast, the search leaves out moves that cost no beat and
   * cannot move a room object (deductions, combinations, examining). That is checked, not assumed: in every explored
   * state, each such move must leave the room run, the flags, the items and the used items exactly as they were — it
   * may only add text and clues — so it can unlock no room move the search would miss.
   */
  const SKIPPED_UNCHECKED = ['tick', 'resetRoom', 'travel', 'hint', 'select'];
  const SKIPPED_CHECKED = ['deduce', 'combine', 'examine'];
  const roomRelevant = (x: AdventureState) => JSON.stringify([x.time?.room ?? null, x.flags, x.items, x.used]);
  const solvable = (entry: AdventureState, capacity: number, powers?: readonly string[]): boolean => {
    const s0: AdventureState = { ...entry, flags: { ...entry.flags, capacity } };
    const room = s0.time?.room?.id as string;
    const key = (x: AdventureState) => JSON.stringify({ ...x.time?.room, ticks: 0 });
    const seen = new Set([key(s0)]);
    const checkedOnce = new Set<string>();
    const queue = [s0];
    while (queue.length > 0) {
      const x = queue.shift() as AdventureState;
      const before = roomRelevant(x);
      for (const a of available(c, x)) {
        // Moves that cannot change a running room (no beat, no object) are left out: the search stays fast.
        if (SKIPPED_UNCHECKED.includes(a.a) || (a.a === 'wait' && a.beats > 1)) continue;
        if (SKIPPED_CHECKED.includes(a.a)) {
          // Deductions and combinations read no room object and the global state is fixed while the room runs (only a
          // solved stage changes it), so each is checked once per search; examining may read objects: once per state.
          const id = JSON.stringify(a);
          if (a.a !== 'examine' && checkedOnce.has(id)) continue;
          checkedOnce.add(id);
          const r = step(c, x, a);
          if (r.out.ok && roomRelevant(r.state) !== before) expect.fail(`skipped move ${id} changes the room, flags or items`);
          continue;
        }
        // Optionally only some powers (a cross-check of P15 for one room).
        if (powers && a.a === 'power' && !powers.includes(a.power)) continue;
        const r = step(c, x, a);
        if (!r.out.ok) continue;
        if ((r.state.time?.stages[room] ?? 0) > 0) return true;
        if (r.state.time?.room?.id !== room || seen.has(key(r.state))) continue;
        seen.add(key(r.state));
        queue.push(r.state);
      }
    }
    return false;
  };

  it('the chapter turn: the brig over the bar ends chapter 3, and the fold carries the technician forward to the station', () => {
    const before = play([...CHAPTER_1_WALK, ...CHAPTER_2_WALK, ...CHAPTER_3_WALK.slice(0, -1)]);
    const turn = step(c, before, CHAPTER_3_WALK.at(-1) as Action);
    expect(turn.out.ok && turn.out.events).toEqual(
      expect.arrayContaining([{ type: 'chapter', chapter: 'harbour' }, { type: 'era', era: 'now' }, { type: 'moved', scene: 'bay' }])
    );
    expect(turn.state).toMatchObject({ scene: 'bay', chapter: 3, ended: null });
    expect(turn.state.flags['now-back']).toBe(1);
    expect(turn.state.log).toContain('scene.bay.enter.2');
    // One way: no map travel back to the harbour (another era).
    expect(step(c, turn.state, { a: 'travel', scene: 'quay' }).out.ok).toBe(false);
  });

  it('the changed bay (T7): the bulkhead opens because the circle stands; the log reaches back to the brig; Ilo knows a new history', () => {
    const bay = atBay();
    // Chapter 1's jammed bulkhead: with the stone raised in the Bronze Age, it opens onto the spine.
    expect(step(c, bay, { a: 'use', hs: 'door' }).state.scene).toBe('spine');
    expect(step(c, { ...bay, flags: { ...bay.flags, 'stone-raised': 0 } }, { a: 'use', hs: 'door' }).state.log.at(-1)).toBe('hs.bay.door.use.0');
    // The log's founding charter exists only because the brig crossed the bar.
    expect(step(c, bay, { a: 'examine', hs: 'log' }).state.clues).toContain('founding');
    const noBrig = step(c, { ...bay, flags: { ...bay.flags, 'brig-sailed': 0 } }, { a: 'examine', hs: 'log' }).state;
    expect(noBrig.log.at(-1)).toBe('hs.bay.log.examine.0');
    expect(noBrig.clues).not.toContain('founding');
    // Chapter 1 is untouched: the same rules give the old texts before the turn.
    expect(play(BAY_WALK.slice(0, 1)).log).toContain('hs.bay.console.talk.0');
    expect(step(c, bay, { a: 'talk', hs: 'console' }).state.dialogue).toMatchObject({ id: 'ilo-now' });
    // Back in the bay later: the arrival is not told again.
    const back = play([{ a: 'use', hs: 'bulkhead' }], atSpine());
    expect(back.log.at(-1)).toBe('scene.bay.enter.3');
  });

  it('the deduction: the founding charter + the stone in the ninth pylon; the pylon opens once the lift is braked; capacity 3 at the anchor', () => {
    const spine = atSpine();
    expect(spine.clues).toEqual(expect.arrayContaining(['founding', 'core-way']));
    // Before the lift is braked, the ninth pylon's port is shut.
    const early = step(c, spine, { a: 'examine', hs: 'anchor' }).state;
    expect(early.log.at(-1)).toBe('hs.spine.anchor.examine.1');
    expect(early.clues).not.toContain('anchor-stone');
    expect(step(c, spine, { a: 'useItem', item: 'tuner', hs: 'anchor' }).state.log.at(-1)).toBe('hs.spine.anchor.item.tuner.2');
    const lifted = afterLift();
    expect(lifted.flags['capacity']).toBe(2);
    const seen = play(ANCHOR_WALK.slice(0, 1), lifted);
    expect(seen.clues).toContain('anchor-stone');
    // The tuner opens nothing before the deduction.
    expect(step(c, seen, { a: 'useItem', item: 'tuner', hs: 'anchor' }).state.flags['capacity']).toBe(2);
    const deduced = play(ANCHOR_WALK.slice(1, 2), seen);
    expect(deduced.clues).toContain('third-slot');
    const three = play(ANCHOR_WALK.slice(2), deduced);
    expect(three.flags['capacity']).toBe(3);
    // The link is real: without the raised stone the pylon holds nothing of it, and nothing opens.
    const noStone = { ...deduced, flags: { ...deduced.flags, 'stone-raised': 0 } };
    expect(step(c, noStone, { a: 'useItem', item: 'tuner', hs: 'anchor' }).state.flags['capacity']).toBe(2);
    // The shear core waits for the third slot.
    expect(step(c, lifted, { a: 'use', hs: 'lift-door' }).state.log.at(-1)).toBe('hs.spine.lift-door.use.1');
  });

  it('stores: two effects at once — with one, no way (exhaustive search); the canister in the hopper is the harmless failure', () => {
    const st = inStores();
    expect(st.flags['capacity']).toBe(2);
    expect(solvable(st, 1)).toBe(false);
    expect(solvable(st, 2)).toBe(true);
    expect(step(c, st, { a: 'power', power: 'hold', obj: 'canister' }).out).toEqual({ ok: false, reason: 'not-marked' });
    expect(step(c, st, { a: 'power', power: 'slow', obj: 'trolley' }).out).toEqual({ ok: false, reason: 'not-marked' });
    // Held alone, the trolley stays over the belt, but the canister passes under the hook in one beat: the hook slips.
    const slipped = play([{ a: 'power', power: 'hold', obj: 'trolley' }, { a: 'wait', beats: 2 }, { a: 'use', hs: 'hook' }, { a: 'use', hs: 'hook' }, { a: 'wait', beats: 1 }], st);
    expect(holds({ obj: 'hook', is: 'up' }, slipped, c)).toBe(true);
    const lost = play([{ a: 'wait', beats: 2 }], slipped);
    expect(lost.log).toContain('room.stores.failed.0');
    expect(step(c, lost, { a: 'resetRoom' }).state.time?.room?.objects).toEqual(st.time?.room?.objects);
    const done = play(STORES_WALK.slice(1), st);
    expect(done.scene).toBe('spine');
    expect(done.items).toContain('resin');
    // Its own budget: an exhaustive room search, several times slower on a loaded CI runner with coverage.
  }, 120_000);

  it('lift: hold or rewind keeps the cage level while hastened resin sets; a sunk cage is the harmless failure', () => {
    const l = inLift();
    expect(step(c, l, { a: 'power', power: 'hasten', obj: 'cage' }).out).toEqual({ ok: false, reason: 'not-marked' });
    // Without hasten the resin stays wet (rest states).
    const wet = play([{ a: 'power', power: 'hold', obj: 'cage' }, { a: 'wait', beats: 1 }, { a: 'useItem', item: 'resin', hs: 'rail' }, { a: 'wait', beats: 7 }], l);
    expect(holds({ obj: 'resin', is: 'wet' }, wet, c)).toBe(true);
    // The rewind way: pour, hasten, and rewind the sinking cage back to the landing as the resin comes hard.
    const rewound = play([{ a: 'useItem', item: 'resin', hs: 'rail' }, { a: 'power', power: 'hasten', obj: 'resin' }, { a: 'wait', beats: 1 }, ...back('cage', 1)], l);
    expect(rewound.time?.stages['lift']).toBe(1);
    // Sunk to the foot of the shaft: the failure; Reset room restores the entry state.
    const sunk = play([{ a: 'wait', beats: 2 }], l);
    expect(sunk.log).toContain('room.lift.failed.0');
    expect(step(c, sunk, { a: 'useItem', item: 'resin', hs: 'rail' }).state.log.at(-1)).toBe('hs.lift.rail.item.resin.1');
    expect(step(c, sunk, { a: 'resetRoom' }).state.time?.room?.objects).toEqual(l.time?.room?.objects);
    const done = play(LIFT_WALK.slice(1), l);
    expect(done.scene).toBe('spine');
    expect(done.used).toContain('resin');
  });

  it('lift: hastened too long the resin crumbles, and a rewind of one change makes it hard again', () => {
    const l = inLift();
    // Poured while the cage sinks (no brake), hastened three beats: wet → tacky → hard → crumbled.
    const crumbled = play([{ a: 'useItem', item: 'resin', hs: 'rail' }, { a: 'wait', beats: 1 }, { a: 'power', power: 'hasten', obj: 'resin' }, { a: 'wait', beats: 3 }], l);
    expect(holds({ obj: 'resin', is: 'crumbled' }, crumbled, c)).toBe(true);
    const hard = play([{ a: 'release', obj: 'resin' }, ...back('resin', 1), { a: 'release', obj: 'resin' }], crumbled);
    expect(holds({ obj: 'resin', is: 'hard' }, hard, c)).toBe(true);
    // Then the cage, rewound to the landing, is braked.
    expect(play([...back('cage', 2)], hard).time?.stages['lift']).toBe(1);
  });

  it('shear core: two effects at once — with one, no way (exhaustive search); all three powers at once is the easy way through', () => {
    const sh = inShear();
    expect(sh.flags['capacity']).toBe(3);
    expect(solvable(sh, 1)).toBe(false);
    expect(solvable(sh, 2)).toBe(true);
    expect(step(c, sh, { a: 'power', power: 'hold', obj: 'shield' }).out).toEqual({ ok: false, reason: 'not-marked' });
    expect(step(c, sh, { a: 'power', power: 'rewind', obj: 'shield' }).out).toEqual({ ok: false, reason: 'not-marked' });
    // The hatch opens only for a charged cell.
    expect(step(c, sh, { a: 'use', hs: 'port' }).state.log.at(-1)).toBe('hs.shear.port.use.3');
    // Off the contact the charge slips away: hastened without the ring held, the cell stays flat.
    const slipped = play([{ a: 'power', power: 'hasten', obj: 'cell' }, { a: 'wait', beats: 1 }], sh);
    expect(holds({ obj: 'cell', is: 'flat' }, slipped, c)).toBe(true);
    // Ring held and cell hastened, but the shield unslowed: it shuts with the cell full, before you are through.
    const two = play([{ a: 'power', power: 'hold', obj: 'port-ring' }, { a: 'wait', beats: 1 }, { a: 'power', power: 'hasten', obj: 'cell' }, { a: 'wait', beats: 3 }, { a: 'use', hs: 'port' }, { a: 'wait', beats: 1 }], sh);
    expect(two.log).toContain('room.shear.failed.0');
    expect(holds({ obj: 'tech', is: 'gantry' }, two, c)).toBe(true);
    expect(step(c, two, { a: 'resetRoom' }).state.time?.room?.objects).toEqual(sh.time?.room?.objects);
    const end = play(SHEAR_WALK.slice(1), sh);
    expect(end).toMatchObject({ ended: null, chapter: 4, scene: 'night-bay' });
    expect(end.flags['recorder-woken']).toBe(1);
    // Its own budget: an exhaustive room search, several times slower on a loaded CI runner with coverage.
  }, 120_000);

  it('every chapter-4 room needs two distinct powers on its walkthrough, and the shear core uses three effects at once', () => {
    const powers = (walk: readonly Action[]) => new Set(walk.flatMap((a) => (a.a === 'power' ? [a.power] : [])));
    expect(powers(STORES_WALK)).toEqual(new Set(['hold', 'slow']));
    expect(powers(LIFT_WALK)).toEqual(new Set(['hold', 'hasten']));
    expect(powers(SHEAR_WALK)).toEqual(new Set(['hold', 'slow', 'hasten']));
    // The most lasting effects at once along each room's walkthrough.
    const most = (from: AdventureState, walk: readonly Action[]) => {
      let s = from;
      let n = 0;
      for (const a of walk) {
        s = step(c, s, a).state;
        n = Math.max(n, Object.keys(s.time?.room?.effects ?? {}).length);
      }
      return n;
    };
    expect(most(inStores(), STORES_WALK.slice(1))).toBe(2);
    expect(most(inLift(), LIFT_WALK.slice(1))).toBe(2);
    expect(most(inShear(), SHEAR_WALK.slice(1))).toBe(3);
  });

  it('the station fact: the recorder woken is a fact of the station era; it ends chapter 4', () => {
    expect(ADVENTURE_B.flags['recorder-woken']).toEqual({ max: 1, era: 'now' });
    expect(ADVENTURE_B.links?.map((l) => l.id)).toEqual(['circle-stands', 'brig-log', 'circle-whole', 'night-anchor', 'night-witness', 'log-arrived', 'stone-cores', 'ninth-mark', 'brig-returns', 'log-kept', 'stone-stands', 'grove-steady', 'far-beans', 'far-log', 'far-ninth', 'far-night']);
    const end = play([...CHAPTER_1_WALK, ...CHAPTER_2_WALK, ...CHAPTER_3_WALK, ...CHAPTER_4_WALK.slice(0, -1)]);
    expect(end).toMatchObject({ ended: null, scene: 'shear', chapter: 3 });
    expect(holds({ link: 'brig-log' }, end, c)).toBe(true);
    expect(CHAPTER_4_WALK.length).toBeGreaterThan(20);
  });

  // ── Chapter 5: the calibration night ────────────────────────────────────────────────────────────

  const atNight = (): AdventureState => play([...CHAPTER_1_WALK, ...CHAPTER_2_WALK, ...CHAPTER_3_WALK, ...CHAPTER_4_WALK]);
  const inNightDuct = (): AdventureState => play(NIGHT_BAY_WALK, atNight());
  const inNightLab = (): AdventureState => play([...NIGHT_DUCT_WALK, ...NIGHT_RING_WALK], inNightDuct());
  const afterNightLab = (): AdventureState => play(NIGHT_LAB_WALK, inNightLab());
  const inNightRig = (): AdventureState => play(NIGHT_CHIEF_WALK, afterNightLab());

  it('the chapter turn: the recorder plays the night, and the fold carries the technician back into it (an earlier era)', () => {
    const before = play([...CHAPTER_1_WALK, ...CHAPTER_2_WALK, ...CHAPTER_3_WALK, ...CHAPTER_4_WALK.slice(0, -1)]);
    const turn = step(c, before, CHAPTER_4_WALK.at(-1) as Action);
    expect(turn.out.ok && turn.out.events).toEqual(
      expect.arrayContaining([{ type: 'chapter', chapter: 'changed' }, { type: 'era', era: 'calibration' }, { type: 'moved', scene: 'night-bay' }])
    );
    expect(turn.state).toMatchObject({ scene: 'night-bay', chapter: 4, ended: null });
    expect(turn.state.clues).toContain('night-record');
    expect(turn.state.log).toContain('scene.night-bay.enter.0');
    expect(c.scenes.get('night-bay')?.era).toBe('calibration');
    // The same places as chapter 1, another era: the bay that night is the bay's location.
    expect(c.scenes.get('night-bay')?.location).toBe('bay');
    // One way: no map travel back to the station now (another era).
    expect(step(c, turn.state, { a: 'travel', scene: 'spine' }).out.ok).toBe(false);
  });

  it('the deduction: the recording + the live log’s clock (one beat apart); the grille is followed only once it is made', () => {
    const s = atNight();
    expect(step(c, s, { a: 'use', hs: 'grille' }).state.log.at(-1)).toBe('hs.night-bay.grille.use.2');
    // Ilo's question about the clock appears once the log has been read.
    const read = play(NIGHT_BAY_WALK.slice(0, 6), s);
    expect(read.clues).toContain('night-clock');
    expect(step(c, read, { a: 'use', hs: 'grille' }).state.scene).toBe('night-bay');
    const deduced = play(NIGHT_BAY_WALK.slice(6, -1), read);
    expect(deduced.clues).toContain('beat-early');
    expect(step(c, deduced, { a: 'use', hs: 'grille' }).state.scene).toBe('night-duct');
    // The rig's hatch stays locked until the chief opens it.
    expect(step(c, deduced, { a: 'use', hs: 'rig' }).state.log.at(-1)).toBe('hs.night-bay.rig.use.1');
  });

  it('duct that night: hold alone lets the brass cap drop through the grate; only rewind brings it back (hold + rewind)', () => {
    const d = inNightDuct();
    expect(step(c, d, { a: 'power', power: 'rewind', obj: 'night-fan' }).out).toEqual({ ok: false, reason: 'not-marked' });
    expect(step(c, d, { a: 'power', power: 'hold', obj: 'lens' }).out).toEqual({ ok: false, reason: 'not-marked' });
    const past = play(NIGHT_DUCT_WALK.slice(0, 4), d);
    expect(holds({ obj: 'night-crawler', is: 'past' }, past, c)).toBe(true);
    expect(holds({ obj: 'lens', is: 'grate' }, past, c)).toBe(true);
    expect(step(c, past, { a: 'take', hs: 'lens' }).state.log.at(-1)).toBe('hs.night-duct.lens.take.1');
    // Crawling into the turning fan pushes you back (harmless).
    const pushed = play([{ a: 'wait', beats: 2 }, { a: 'use', hs: 'crawl' }, { a: 'wait', beats: 1 }], d);
    expect(holds({ obj: 'night-crawler', is: 'pushed' }, pushed, c)).toBe(true);
    const done = play(NIGHT_DUCT_WALK.slice(4), past);
    expect(done.scene).toBe('night-ring');
    expect(done.items).toContain('cap');
    expect(done.clues).toContain('second-tuner');
  });

  it('lab that night: two effects at once — with one, no way (exhaustive search); a shut shutter is the harmless failure', () => {
    const l = inNightLab();
    expect(l.scene).toBe('night-lab');
    expect(solvable(l, 1)).toBe(false);
    expect(solvable(l, 2)).toBe(true);
    expect(step(c, l, { a: 'power', power: 'hold', obj: 'night-shutter' }).out).toEqual({ ok: false, reason: 'not-marked' });
    // The frost holds the cover fast until it is clear; it thaws only hastened (rest states).
    expect(step(c, l, { a: 'use', hs: 'cover' }).state.log.at(-1)).toBe('hs.night-lab.cover.use.1');
    const shut = play([{ a: 'power', power: 'hasten', obj: 'frost' }, { a: 'wait', beats: 3 }], l);
    expect(shut.log).toContain('room.night-lab.failed.0');
    expect(step(c, shut, { a: 'resetRoom' }).state.time?.room?.objects).toEqual(l.time?.room?.objects);
    const done = afterNightLab();
    expect(done.scene).toBe('night-ring');
    expect(done.items).toEqual(expect.arrayContaining(['cap', 'spare']));
    // Its own budget: an exhaustive room search, several times slower on a loaded CI runner with coverage.
  }, 120_000);

  it('the chief (P2): told with the cap and the key in hand, she takes the key back and opens the rig — only with the anchor tuned', () => {
    const s = afterNightLab();
    const atBay = play(NIGHT_CHIEF_WALK.slice(0, 2), s);
    expect(available(c, atBay)).toEqual(expect.arrayContaining([{ a: 'choose', option: 'layer' }]));
    // Without the key (before the lab), the topic is not there.
    const early = play([{ a: 'travel', scene: 'night-bay' }, { a: 'talk', hs: 'chief' }], play(NIGHT_DUCT_WALK, inNightDuct()));
    expect(available(c, early)).not.toEqual(expect.arrayContaining([{ a: 'choose', option: 'layer' }]));
    const told = play(NIGHT_CHIEF_WALK.slice(2, 4), atBay);
    expect(told.flags['rig-open']).toBe(1);
    expect(told.items).not.toContain('spare');
    expect(told.used).toContain('spare');
    // The link is real (T7): without the stone raised in the Bronze Age the anchor is not tuned, and the hatch stays shut.
    expect(holds({ link: 'night-anchor' }, told, c)).toBe(true);
    const noStone = { ...told, flags: { ...told.flags, 'stone-raised': 0 } };
    expect(step(c, noStone, { a: 'use', hs: 'rig' }).state.scene).toBe('night-bay');
    expect(step(c, told, { a: 'use', hs: 'rig' }).state.scene).toBe('night-rig');
  });

  it('inside the rig: three effects at once — with two, the glass always frosts again (exhaustive search)', () => {
    const r = inNightRig();
    expect(r.scene).toBe('night-rig');
    expect(r.flags['capacity']).toBe(3);
    expect(solvable(r, 2)).toBe(false);
    expect(solvable(r, 3)).toBe(true);
    expect(step(c, r, { a: 'power', power: 'slow', obj: 'inner' }).out).toEqual({ ok: false, reason: 'not-marked' });
    expect(step(c, r, { a: 'power', power: 'hold', obj: 'vent' }).out).toEqual({ ok: false, reason: 'not-marked' });
    // Hastened while the gap turns away, the half-cleared glass frosts again.
    const refrost = play([{ a: 'power', power: 'hasten', obj: 'glass' }, { a: 'wait', beats: 1 }], r);
    expect(holds({ obj: 'glass', is: 'frosted' }, refrost, c)).toBe(true);
    // Ring held and glass hastened, the vent unslowed: its puff frosts the glass before it is clear.
    const puffed = play([{ a: 'power', power: 'hold', obj: 'inner' }, { a: 'wait', beats: 1 }, { a: 'power', power: 'hasten', obj: 'glass' }, { a: 'wait', beats: 1 }], r);
    expect(holds({ obj: 'vent', is: 'puff' }, puffed, c)).toBe(true);
    expect(holds({ obj: 'glass', is: 'frosted' }, puffed, c)).toBe(true);
    const end = play(NIGHT_RIG_WALK, r);
    expect(end).toMatchObject({ ended: null, chapter: 5, scene: 'found-spine' });
    expect(end.clues).toContain('marked-switch');
    // Its own budget: an exhaustive room search, several times slower on a loaded CI runner with coverage.
  }, 120_000);

  it('every chapter-5 room needs two distinct powers on its walkthrough, and the rig three effects at once', () => {
    const powers = (walk: readonly Action[]) => new Set(walk.flatMap((a) => (a.a === 'power' ? [a.power] : [])));
    expect(powers(NIGHT_DUCT_WALK)).toEqual(new Set(['hold', 'rewind']));
    expect(powers(NIGHT_LAB_WALK)).toEqual(new Set(['hasten', 'slow']));
    expect(powers(NIGHT_RIG_WALK)).toEqual(new Set(['hold', 'slow', 'hasten']));
    expect(ADVENTURE_B.time?.rooms.filter((r) => r.scene.startsWith('night-')).map((r) => r.needs)).toEqual([{ powers: 2 }, { powers: 2, capacity: 2 }, { powers: 3, capacity: 3 }]);
  });

  it('the night’s fact: seen at the interlock is a calibration-era fact; it ends chapter 5', () => {
    expect(ADVENTURE_B.flags['night-seen']).toEqual({ max: 1, era: 'calibration' });
    const seen = play(NIGHT_RIG_WALK, inNightRig());
    expect(seen.flags['night-seen']).toBe(1);
    // The link for the later chapters holds only back in the station's present, never in the night or the founding.
    expect(holds({ link: 'night-witness' }, { ...seen, scene: 'night-rig' }, c)).toBe(false);
    expect(holds({ link: 'night-witness' }, seen, c)).toBe(false);
    expect(holds({ link: 'night-witness' }, { ...seen, scene: 'bay' }, c)).toBe(true);
    expect(CHAPTER_5_WALK.length).toBeGreaterThan(20);
  });

  // ── Chapter 6: the founding ─────────────────────────────────────────────────────────────────────

  const atFounding = (): AdventureState => play([...CHAPTER_1_WALK, ...CHAPTER_2_WALK, ...CHAPTER_3_WALK, ...CHAPTER_4_WALK, ...CHAPTER_5_WALK]);
  const inHoist = (): AdventureState => play([...FOUND_SPINE_WALK, ...WORKSHOP_WALK], atFounding());
  const inRaise = (): AdventureState => play([...HOIST_WALK, RAISE_WALK[0] as Action], inHoist());
  const inWedge = (): AdventureState => play([...RAISE_WALK.slice(1), WEDGE_WALK[0] as Action], inRaise());

  it('the chapter turn: the switch flips, the run jumps to 11 and the fold carries the technician back to the founding', () => {
    const before = play([...CHAPTER_1_WALK, ...CHAPTER_2_WALK, ...CHAPTER_3_WALK, ...CHAPTER_4_WALK, ...CHAPTER_5_WALK.slice(0, -1)]);
    const turn = step(c, before, CHAPTER_5_WALK.at(-1) as Action);
    expect(turn.out.ok && turn.out.events).toEqual(
      expect.arrayContaining([{ type: 'chapter', chapter: 'night' }, { type: 'era', era: 'founding' }, { type: 'moved', scene: 'found-spine' }])
    );
    expect(turn.state).toMatchObject({ scene: 'found-spine', chapter: 5, ended: null });
    expect(turn.state.log).toEqual(expect.arrayContaining(['room.night-rig.solved.0', 'scene.found-spine.enter.0']));
    expect(turn.state.time?.room ?? null).toBeNull();
    // The founding lies between the harbour and the calibration night; the spine is the spine's location in that era.
    expect(ADVENTURE_B.eras?.map((e) => e.id)).toEqual(['bronze', 'bronze-late', 'harbour', 'harbour-late', 'founding', 'calibration', 'now', 'far']);
    expect(c.scenes.get('found-spine')).toMatchObject({ era: 'founding', location: 'spine' });
    // One way: no map travel back into the night.
    expect(step(c, turn.state, { a: 'travel', scene: 'night-bay' }).out.ok).toBe(false);
    // One story travel per chapter turn: the adventure declares its own limit for the 13 planned chapters (§ 9.1).
    expect(ADVENTURE_B.maxEraTravels).toBe(14);
  });

  it('the anchor and the stone cores exist because of the earlier eras (links log-arrived and stone-cores, T7)', () => {
    const s = atFounding();
    expect(holds({ link: 'log-arrived' }, s, c)).toBe(true);
    expect(holds({ link: 'stone-cores' }, s, c)).toBe(true);
    // Without the brig over the bar the founders have no log: the anchor's chalk note and the charter say nothing.
    const noBrig = { ...s, flags: { ...s.flags, 'brig-sailed': 0 } };
    expect(holds({ link: 'log-arrived' }, noBrig, c)).toBe(false);
    expect(step(c, noBrig, { a: 'examine', hs: 'anchor' }).state.log.at(-1)).not.toBe('hs.found-spine.anchor.examine.0');
    expect(step(c, s, { a: 'examine', hs: 'anchor' }).state.log.at(-1)).toBe('hs.found-spine.anchor.examine.0');
    // The links read only earlier eras' facts; both stand in the founding and later, never before.
    expect(holds({ link: 'stone-cores' }, { ...s, scene: 'quay' }, c)).toBe(false);
  });

  it('the deduction: the founders’ note + the switch seen in the rig; told to the engineer with the charter read (P2), he trusts you', () => {
    const s = play(FOUND_SPINE_WALK, atFounding());
    expect(s.scene).toBe('workshop');
    expect(s.clues).toContain('founders-plan');
    // The workshop opens only once the engineer has told what the ninth pylon needs.
    expect(step(c, play(FOUND_SPINE_WALK.slice(0, -2), atFounding()), { a: 'use', hs: 'workshop-door' }).state.scene).toBe('found-spine');
    // Before the engineer trusts you, the crates stay shut and the ninth pylon waits.
    expect(step(c, s, { a: 'take', hs: 'crates' }).state.log.at(-1)).toBe('hs.workshop.crates.take.2');
    const read = play(WORKSHOP_WALK.slice(0, 3), s);
    expect(read.clues).toEqual(expect.arrayContaining(['interlock-note', 'two-strangers']));
    const deduced = play(WORKSHOP_WALK.slice(3, 4), read);
    expect(deduced.clues).toContain('line-kept');
    // The topic needs the deduction and the charter.
    const talk = (x: AdventureState) => available(c, play([{ a: 'travel', scene: 'found-spine' }, { a: 'talk', hs: 'engineer' }], x));
    expect(talk(read)).not.toEqual(expect.arrayContaining([{ a: 'choose', option: 'line' }]));
    expect(talk(deduced)).toEqual(expect.arrayContaining([{ a: 'choose', option: 'line' }]));
    const noCharter = { ...deduced, clues: deduced.clues.filter((k) => k !== 'two-strangers') };
    expect(talk(noCharter)).not.toEqual(expect.arrayContaining([{ a: 'choose', option: 'line' }]));
    const trusted = play(WORKSHOP_WALK.slice(4, 8), deduced);
    expect(trusted.flags['trusted']).toBe(1);
    expect(trusted.clues).toContain('other-stranger');
    const core = play(WORKSHOP_WALK.slice(8, 10), trusted);
    expect(core.items).toContain('ninth-core');
    // The stone core comes from the stone raised in the Bronze Age (link stone-cores).
    const noStone = { ...trusted, flags: { ...trusted.flags, 'stone-raised': 0 } };
    expect(play(WORKSHOP_WALK.slice(8, 10), noStone).items).not.toContain('ninth-core');
  });

  it('the cap fits the bench’s caps and the tuner lies beside yours — texts only, no state', () => {
    const s = play(FOUND_SPINE_WALK, atFounding());
    const capped = step(c, s, { a: 'useItem', item: 'cap', hs: 'bench' });
    expect(capped.state.log.at(-1)).toBe('hs.workshop.bench.item.cap.0');
    expect(capped.state.items).toContain('cap');
    expect(step(c, s, { a: 'useItem', item: 'tuner', hs: 'bench' }).state.log.at(-1)).toBe('hs.workshop.bench.item.tuner.0');
  });

  it('hoist: the core rides up on the rewound pallet (T4) and the collar must be held hot — hold alone or rewind alone will not do', () => {
    const h = inHoist();
    expect(h.scene).toBe('hoist');
    expect(step(c, h, { a: 'power', power: 'rewind', obj: 'collar' }).out).toEqual({ ok: false, reason: 'not-marked' });
    expect(step(c, h, { a: 'power', power: 'hold', obj: 'pallet' }).out).toEqual({ ok: false, reason: 'not-marked' });
    expect(step(c, h, { a: 'useItem', item: 'ninth-core', hs: 'pallet' }).state.log.at(-1)).toBe('hs.hoist.pallet.item.ninth-core.1');
    // Loaded at the floor, the core rests on the pallet; rewound, it rides up with it — and without the hold the collar is cold.
    const loaded = play([{ a: 'wait', beats: 2 }, { a: 'useItem', item: 'ninth-core', hs: 'pallet' }, { a: 'wait', beats: 1 }], h);
    expect(holds({ obj: 'hoist-core', is: 'pallet' }, loaded, c)).toBe(true);
    const late = play([...back('pallet', 2)], loaded);
    expect(holds({ obj: 'pallet', is: 'top' }, late, c)).toBe(true);
    expect(holds({ obj: 'hoist-core', is: 'pallet' }, late, c)).toBe(true);
    expect(late.log).toContain('room.hoist.failed.0');
    expect(step(c, late, { a: 'resetRoom' }).state.time?.room?.objects).toEqual(h.time?.room?.objects);
    // The intended way: hold the collar, load, rewind; the core drops in; released, the collar grips.
    const done = play(HOIST_WALK, h);
    expect(done.scene).toBe('found-spine');
    expect(done.time?.stages['hoist']).toBe(1);
    expect(done.used).toContain('ninth-core');
    expect(done.items).not.toContain('ninth-core');
  });

  it('raising: hold and slow, never one power alone (exhaustive search); grout set with the foot out is the harmless failure', () => {
    const r = inRaise();
    expect(r.scene).toBe('raise');
    expect(solvable(r, 2, ['hold'])).toBe(false);
    expect(solvable(r, 2, ['slow'])).toBe(false);
    expect(solvable(r, 1, ['hold', 'slow'])).toBe(true);
    expect(step(c, r, { a: 'power', power: 'slow', obj: 'swing' }).out).toEqual({ ok: false, reason: 'not-marked' });
    expect(step(c, r, { a: 'power', power: 'hold', obj: 'grout' }).out).toEqual({ ok: false, reason: 'not-marked' });
    // Winding while the pylon swings off lifts the foot back out (harmless).
    const off = play([{ a: 'wait', beats: 1 }, { a: 'use', hs: 'winch' }, { a: 'wait', beats: 1 }], r);
    expect(holds({ obj: 'foot', is: 'hanging' }, off, c)).toBe(true);
    const set = play([{ a: 'wait', beats: 2 }], r);
    expect(set.log).toContain('room.raise.failed.0');
    expect(step(c, set, { a: 'use', hs: 'winch' }).state.log.at(-1)).toBe('hs.raise.winch.use.2');
    const done = play(RAISE_WALK.slice(1), r);
    expect(done).toMatchObject({ scene: 'found-spine' });
    expect(done.time?.stages['raise']).toBe(1);
    // Its own budget: an exhaustive room search, several times slower on a loaded CI runner with coverage.
  }, 120_000);

  it('wedging: two hammers in step and the pylon held — three effects at once; with two, no way (exhaustive search); it ends chapter 6', () => {
    const w = inWedge();
    expect(w.scene).toBe('wedge');
    expect(w.flags['capacity']).toBe(3);
    expect(solvable(w, 2)).toBe(false);
    expect(solvable(w, 3)).toBe(true);
    expect(step(c, w, { a: 'power', power: 'slow', obj: 'sway' }).out).toEqual({ ok: false, reason: 'not-marked' });
    expect(step(c, w, { a: 'power', power: 'hold', obj: 'hammer' }).out).toEqual({ ok: false, reason: 'not-marked' });
    expect(step(c, w, { a: 'power', power: 'hold', obj: 'ram' }).out).toEqual({ ok: false, reason: 'not-marked' });
    expect(step(c, w, { a: 'power', power: 'hasten', obj: 'wedges' }).out).toEqual({ ok: false, reason: 'not-marked' });
    // Before the signal nothing falls; after it, untouched, the light hammer strikes alone and springs the wedges.
    expect(play([{ a: 'wait', beats: 3 }], w).time?.room?.objects).toMatchObject({ hammer: 0, ram: 0 });
    const lone = play([{ a: 'wait', beats: 1 }, { a: 'use', hs: 'signal' }, { a: 'wait', beats: 2 }], w);
    expect(holds({ obj: 'hammer', is: 'struck' }, lone, c)).toBe(true);
    expect(holds({ obj: 'wedges', is: 'sprung' }, lone, c)).toBe(true);
    expect(lone.log).toContain('room.wedge.failed.0');
    expect(step(c, lone, { a: 'use', hs: 'signal' }).state.log.at(-1)).toBe('hs.wedge.signal.use.1');
    // In step but the pylon left to lean: the blow lands while it leans (or it leans before the wedges bite), and they spring.
    const leaning = play([...WEDGE_WALK.slice(1, 5), { a: 'wait', beats: 1 }], w);
    expect(holds({ obj: 'wedges', is: 'sprung' }, leaning, c)).toBe(true);
    expect(step(c, leaning, { a: 'resetRoom' }).state.time?.room?.objects).toEqual(w.time?.room?.objects);
    // Both blows in the same beat with the pylon held: driven, then locked a beat later.
    const driven = play([...WEDGE_WALK.slice(1, 6), { a: 'wait', beats: 3 }], w);
    expect([holds({ obj: 'hammer', is: 'struck' }, driven, c), holds({ obj: 'ram', is: 'struck' }, driven, c), holds({ obj: 'wedges', is: 'driven' }, driven, c)]).toEqual([true, true, true]);
    const end = play(WEDGE_WALK.slice(1), w);
    // Chapter 6 ends here; the fold carries on to the harbour, decades later (chapter 7).
    expect(end).toMatchObject({ ended: null, chapter: 6, scene: 'late-quay' });
    expect(end.clues).toContain('your-mark');
    // Its own budget: an exhaustive room search, several times slower on a loaded CI runner with coverage.
  }, 120_000);

  it('every chapter-6 room needs two distinct powers on its walkthrough, the wedging three effects at once; all four powers are used', () => {
    const powers = (walk: readonly Action[]) => new Set(walk.flatMap((a) => (a.a === 'power' ? [a.power] : [])));
    expect(powers(HOIST_WALK)).toEqual(new Set(['hold', 'rewind']));
    expect(powers(RAISE_WALK)).toEqual(new Set(['hold', 'slow']));
    expect(powers(WEDGE_WALK)).toEqual(new Set(['hold', 'slow', 'hasten']));
    // The wedging is not the rig again: two objects brought into step (one slowed, one hastened), a third held.
    expect(WEDGE.objects.filter((o) => o.scalable).map((o) => o.id)).toEqual(['hammer', 'ram']);
    expect(powers(CHAPTER_6_WALK)).toEqual(new Set(['hold', 'slow', 'hasten', 'rewind']));
    expect([HOIST, RAISE, WEDGE].map((r) => r.needs)).toEqual([{ powers: 2 }, { powers: 2 }, { powers: 3, capacity: 3 }]);
    // The hoist rides: the core rests on the pallet.
    expect(HOIST.objects.find((o) => o.id === 'hoist-core')?.restsOn).toEqual({ pallet: 'pallet' });
  });

  it('the founding’s fact: the ninth pylon set is a founding-era fact; its link reaches the station’s present only (for chapter 9)', () => {
    expect(ADVENTURE_B.flags['ninth-set']).toEqual({ max: 1, era: 'founding' });
    const end = play([...CHAPTER_1_WALK, ...CHAPTER_2_WALK, ...CHAPTER_3_WALK, ...CHAPTER_4_WALK, ...CHAPTER_5_WALK, ...CHAPTER_6_WALK]);
    expect(end).toMatchObject({ ended: null, scene: 'late-quay', chapter: 6 });
    expect(end.flags['ninth-set']).toBe(1);
    expect(holds({ link: 'ninth-mark' }, end, c)).toBe(false);
    expect(holds({ link: 'ninth-mark' }, { ...end, scene: 'wedge' }, c)).toBe(false);
    expect(holds({ link: 'ninth-mark' }, { ...end, scene: 'night-bay' }, c)).toBe(false);
    expect(holds({ link: 'ninth-mark' }, { ...end, scene: 'bay' }, c)).toBe(true);
    expect(CHAPTER_6_WALK.length).toBeGreaterThan(20);
  });

  // ── Chapter 7: the harbour, decades later ───────────────────────────────────────────────────────

  const atHillLate = (): AdventureState => play([...CHAPTER_1_WALK, ...CHAPTER_2_WALK, ...CHAPTER_3_WALK, ...CHAPTER_4_WALK, ...CHAPTER_5_WALK, ...CHAPTER_6_WALK, ...CHAPTER_7_WALK]);
  const atLateQuay = (): AdventureState => play([...CHAPTER_1_WALK, ...CHAPTER_2_WALK, ...CHAPTER_3_WALK, ...CHAPTER_4_WALK, ...CHAPTER_5_WALK, ...CHAPTER_6_WALK]);
  const inLateWall = (): AdventureState => play(LATE_QUAY_WALK, atLateQuay());
  const inLateYard = (): AdventureState => play([...LATE_WALL_WALK, ...LATE_LOG_WALK], inLateWall());
  const inLateLock = (): AdventureState => play([...LATE_YARD_WALK, LATE_LOCK_WALK[0] as Action], inLateYard());

  it('the chapter turn: the wedges lock and the fold carries the technician back to the harbour, decades after the brig sailed', () => {
    const before = play([...CHAPTER_1_WALK, ...CHAPTER_2_WALK, ...CHAPTER_3_WALK, ...CHAPTER_4_WALK, ...CHAPTER_5_WALK, ...CHAPTER_6_WALK.slice(0, -1)]);
    const turn = step(c, before, CHAPTER_6_WALK.at(-1) as Action);
    expect(turn.out.ok && turn.out.events).toEqual(
      expect.arrayContaining([{ type: 'chapter', chapter: 'founding' }, { type: 'era', era: 'harbour-late' }, { type: 'moved', scene: 'late-quay' }])
    );
    expect(turn.state).toMatchObject({ scene: 'late-quay', chapter: 6, ended: null });
    expect(turn.state.log).toEqual(expect.arrayContaining(['room.wedge.solved.0', 'scene.late-quay.enter.0']));
    // The harbour decades later lies between the harbour of chapter 3 and the founding.
    expect(ADVENTURE_B.eras?.map((e) => e.id)).toEqual(['bronze', 'bronze-late', 'harbour', 'harbour-late', 'founding', 'calibration', 'now', 'far']);
    // The chapter-3 places, revisited: the same locations in a later era.
    for (const [late, old] of [['late-quay', 'quay'], ['late-wall', 'wall'], ['late-yard', 'yard'], ['late-lock', 'lock']] as const) {
      expect(c.scenes.get(late)).toMatchObject({ era: 'harbour-late', location: old });
      expect(c.scenes.get(old)).toMatchObject({ era: 'harbour', location: old });
    }
    // One way: no map travel back to the founding, nor across to the harbour of chapter 3.
    expect(step(c, turn.state, { a: 'travel', scene: 'found-spine' }).out.ok).toBe(false);
    expect(step(c, turn.state, { a: 'travel', scene: 'quay' }).out.ok).toBe(false);
  });

  it('forward causality (T7): the brig returns because she sailed (brig-returns); the harbour decades later reads no founding fact', () => {
    const s = atLateQuay();
    expect(holds({ link: 'brig-returns' }, s, c)).toBe(true);
    expect(holds({ link: 'circle-whole' }, s, c)).toBe(true);
    // Without the brig over the bar there is no brig to come home: her place on the quay says nothing, and there is no topic.
    const noBrig = { ...s, flags: { ...s.flags, 'brig-sailed': 0 } };
    expect(holds({ link: 'brig-returns' }, noBrig, c)).toBe(false);
    expect(step(c, noBrig, { a: 'examine', hs: 'brig' }).state.log.at(-1)).not.toBe('hs.late-quay.brig.examine.0');
    expect(available(c, play([{ a: 'talk', hs: 'master' }], noBrig))).not.toEqual(expect.arrayContaining([{ a: 'choose', option: 'brig' }]));
    // The founding, the night and the station now lie later: their facts change nothing here.
    const noLater = { ...s, flags: { ...s.flags, 'ninth-set': 0, 'night-seen': 0, 'recorder-woken': 0 } };
    expect(available(c, noLater)).toEqual(available(c, s));
    // The brig's link belongs to the harbour decades later and after; the log's link to the station's present only.
    expect(holds({ link: 'brig-returns' }, { ...s, scene: 'quay' }, c)).toBe(false);
    expect(ADVENTURE_B.links?.find((l) => l.id === 'log-kept')).toEqual({ id: 'log-kept', era: 'now', when: { flag: 'log-saved' } });
  });

  it('the deduction: the stern locker + the rewind rule; told to the harbour master (P2), the way down to the brig opens', () => {
    const s = atLateQuay();
    // Before, the boatman keeps you off the wall.
    expect(step(c, s, { a: 'use', hs: 'wall-path' }).state.log.at(-1)).toBe('hs.late-quay.wall-path.use.2');
    const told = play(LATE_QUAY_WALK.slice(0, 7), s);
    expect(told.clues).toContain('stern-locker');
    expect(told.clues).toContain('rewind-rule');
    // The topic needs the deduction.
    const talk = (x: AdventureState) => available(c, play([{ a: 'talk', hs: 'master' }], x));
    expect(talk(told)).not.toEqual(expect.arrayContaining([{ a: 'choose', option: 'mend' }]));
    const deduced = play(LATE_QUAY_WALK.slice(7, 9), told);
    expect(deduced.clues).toContain('mend-plan');
    expect(talk(deduced)).toEqual(expect.arrayContaining([{ a: 'choose', option: 'mend' }]));
    // The worn cap: a text only (the old captain wrote of a worn device).
    expect(deduced.log).toContain('hs.late-quay.master.item.cap.0');
    expect(deduced.items).toContain('cap');
    const ready = play(LATE_QUAY_WALK.slice(9), deduced);
    expect(ready.flags['wall-ready']).toBe(1);
    expect(ready.scene).toBe('late-wall');
  });

  it('below the wall: hasten opens the stern, slow keeps the flood off, rewind makes the stern whole — the log in your arms stays (T4)', () => {
    const w = inLateWall();
    expect(w.scene).toBe('late-wall');
    expect(w.flags['capacity']).toBe(3);
    // Marks: the stern for slow, hasten and rewind; the flood for slow and hasten; the log is not marked.
    expect(step(c, w, { a: 'power', power: 'hold', obj: 'stern' }).out).toEqual({ ok: false, reason: 'not-marked' });
    expect(step(c, w, { a: 'power', power: 'hold', obj: 'flood' }).out).toEqual({ ok: false, reason: 'not-marked' });
    expect(step(c, w, { a: 'power', power: 'hasten', obj: 'log-box' }).out).toEqual({ ok: false, reason: 'not-marked' });
    // Left alone the stern holds (it changes only while hastened) and the flood soaks the log in its locker.
    const soaked = play([{ a: 'wait', beats: 3 }], w);
    expect(holds({ obj: 'stern', is: 'whole' }, soaked, c)).toBe(true);
    expect(holds({ obj: 'log-box', is: 'soaked' }, soaked, c)).toBe(true);
    expect(soaked.log).toContain('room.late-wall.failed.0');
    // Hastened without the slow, the stern splits but the flood is first.
    const early = play([{ a: 'power', power: 'hasten', obj: 'stern' }, { a: 'wait', beats: 2 }, { a: 'release', obj: 'stern' }, { a: 'use', hs: 'locker' }, { a: 'wait', beats: 1 }], w);
    expect(holds({ obj: 'log-box', is: 'soaked' }, early, c)).toBe(true);
    // Hastened one beat too long, the stern falls apart and the log drops among the rocks.
    const lost = play([{ a: 'power', power: 'hasten', obj: 'stern' }, { a: 'wait', beats: 1 }, { a: 'power', power: 'slow', obj: 'flood' }, { a: 'wait', beats: 2 }], w);
    expect(holds({ obj: 'stern', is: 'broken' }, lost, c)).toBe(true);
    expect(holds({ obj: 'log-box', is: 'lost' }, lost, c)).toBe(true);
    expect(step(c, lost, { a: 'resetRoom' }).state.time?.room?.objects).toEqual(w.time?.room?.objects);
    // The intended way: the log out, then the stern rewound to whole; the log stays in your arms.
    const carried = play(LATE_WALL_WALK.slice(0, -1), w);
    expect([holds({ obj: 'stern', is: 'split' }, carried, c), holds({ obj: 'log-box', is: 'carried' }, carried, c)]).toEqual([true, true]);
    const done = play(LATE_WALL_WALK.slice(-1), carried);
    expect(done.scene).toBe('late-quay');
    expect(done.time?.stages['late-wall']).toBe(1);
    expect(done.items).toContain('log');
    expect(done.flags['log-saved']).toBe(1);
  });

  it('below the wall: hasten, slow and rewind, one after the other if need be; without rewind or slow, no way (exhaustive search)', () => {
    const w = inLateWall();
    expect(solvable(w, 1)).toBe(true);
    expect(solvable(w, 3, ['hasten', 'slow'])).toBe(false);
    expect(solvable(w, 3, ['hasten', 'rewind'])).toBe(false);
    // Its own budget: an exhaustive room search, several times slower on a loaded CI runner with coverage.
  }, 120_000);

  it('the log read with the harbour master: the line the station’s copy lacks; it opens the yard', () => {
    const s = play(LATE_WALL_WALK, inLateWall());
    expect(step(c, s, { a: 'use', hs: 'yard-path' }).state.log.at(-1)).toBe('hs.late-quay.yard-path.use.2');
    expect(step(c, s, { a: 'use', hs: 'lock-path' }).state.log.at(-1)).toBe('hs.late-quay.lock-path.use.1');
    const read = play(LATE_LOG_WALK.slice(0, 3), s);
    expect(read.clues).toContain('second-line');
    // He keeps the log for the society; it is used, not lost.
    expect(read.items).not.toContain('log');
    expect(read.used).toContain('log');
    expect(play(LATE_LOG_WALK.slice(3), read).scene).toBe('late-yard');
  });

  it('the shipwrights’ yard: the jib turns two headings a beat and never stops over the lighter — slow lands it there, hold keeps it', () => {
    const y = inLateYard();
    expect(y.scene).toBe('late-yard');
    // The lighter lies at an odd heading; normal (2) and hastened (8) beats only ever reach even ones in a round of six.
    expect(LATE_YARD.objects.find((o) => o.id === 'jib')).toMatchObject({ every: 1, holdable: true, scalable: true });
    const headings = LATE_YARD.objects.find((o) => o.id === 'jib')?.states ?? [];
    expect([headings.length, headings.indexOf('lighter') % 2]).toEqual([6, 1]);
    for (const beats of [1, 2, 3, 4, 5, 6]) expect(holds({ obj: 'jib', is: 'lighter' }, play([{ a: 'wait', beats }], y), c)).toBe(false);
    // Slowed, it stops over the lighter for one beat; a single turn of the winch then swings away and the block comes back up.
    const over = play(LATE_YARD_WALK.slice(0, 2), y);
    expect(holds({ obj: 'jib', is: 'lighter' }, over, c)).toBe(true);
    const away = play([{ a: 'use', hs: 'winch' }, { a: 'use', hs: 'winch' }, { a: 'wait', beats: 1 }], over);
    expect(holds({ obj: 'block', is: 'hanging' }, away, c)).toBe(true);
    expect(away.log.at(-1)).toBe('hs.late-yard.winch.use.2');
    // Exhaustive: hold (with hasten) never finds the lighter; slow alone never keeps it; slow then hold does.
    expect(solvable(y, 3, ['hold', 'hasten'])).toBe(false);
    expect(solvable(y, 3, ['slow', 'hasten'])).toBe(false);
    expect(solvable(y, 1, ['slow', 'hold'])).toBe(true);
    const done = play(LATE_YARD_WALK, over.scene === 'late-yard' ? y : y);
    expect(done.scene).toBe('late-quay');
    expect(done.time?.stages['late-yard']).toBe(1);
  });

  it('the lock and the dry dock: rewind the flood, keep the brig — going on, the ebb takes her back out', () => {
    const l = inLateLock();
    expect(l.scene).toBe('late-lock');
    expect(step(c, l, { a: 'power', power: 'hold', obj: 'late-tide' }).out).toEqual({ ok: false, reason: 'not-marked' });
    expect(step(c, l, { a: 'power', power: 'slow', obj: 'old-brig' }).out).toEqual({ ok: false, reason: 'not-marked' });
    // Left alone she settles too deep before high water (the harmless failure).
    const sunk = play([{ a: 'wait', beats: 2 }], l);
    expect(holds({ obj: 'old-brig', is: 'sunk' }, sunk, c)).toBe(true);
    expect(sunk.log).toContain('room.late-lock.failed.0');
    // Held, she floats at high water and is heaved into the dock; left to the ebb, she is carried back out.
    const docked = play(LATE_LOCK_WALK.slice(1, 4), l);
    expect([holds({ obj: 'old-brig', is: 'docked' }, docked, c), holds({ obj: 'late-tide', is: 'high' }, docked, c)]).toEqual([true, true]);
    const ebb = play([{ a: 'wait', beats: 2 }], docked);
    expect(holds({ obj: 'old-brig', is: 'stranded' }, ebb, c)).toBe(true);
    expect(step(c, ebb, { a: 'resetRoom' }).state.time?.room?.objects).toEqual(l.time?.room?.objects);
    // Rewound, the flood drains back out of the dock without an ebb: the tide changes, the brig keeps her place.
    const end = play(LATE_LOCK_WALK.slice(4), docked);
    expect(end).toMatchObject({ ended: null, chapter: 7, scene: 'hill-late' });
    expect(end.flags['brig-home']).toBe(1);
    // Exhaustive: hold alone or rewind alone will not do.
    expect(solvable(l, 3, ['hold'])).toBe(false);
    expect(solvable(l, 3, ['rewind'])).toBe(false);
    expect(solvable(l, 1)).toBe(true);
  });

  it('every chapter-7 room declares its needs and uses two powers at least; the wall three; all four powers are used', () => {
    const powers = (walk: readonly Action[]) => new Set(walk.flatMap((a) => (a.a === 'power' ? [a.power] : [])));
    expect(powers(LATE_WALL_WALK)).toEqual(new Set(['hasten', 'slow', 'rewind']));
    expect(powers(LATE_YARD_WALK)).toEqual(new Set(['slow', 'hold']));
    expect(powers(LATE_LOCK_WALK)).toEqual(new Set(['hold', 'rewind']));
    expect(powers(CHAPTER_7_WALK)).toEqual(new Set(['hold', 'slow', 'hasten', 'rewind']));
    expect([LATE_WALL, LATE_YARD, LATE_LOCK].map((r) => r.needs)).toEqual([{ powers: 3 }, { powers: 2 }, { powers: 2 }]);
    // Not the earlier rooms again: no riding thing, and the lock rewinds an object that is not the one the goal asks for.
    for (const r of [LATE_WALL, LATE_YARD, LATE_LOCK]) expect(r.objects.some((o) => o.restsOn)).toBe(false);
    expect(LATE_LOCK.objects.filter((o) => o.rewindable).map((o) => o.id)).toEqual(['late-tide']);
    expect(LATE_LOCK.stages[0]?.goal).toEqual({ obj: 'old-brig', is: 'blocks' });
    // The wall's goal asks for the stern whole again after it was broken open on purpose.
    expect(LATE_WALL.stages[0]?.goal).toEqual({ all: [{ obj: 'log-box', is: 'carried' }, { obj: 'stern', is: 'whole' }] });
  });

  it('the harbour decades later’s facts: the log saved and the brig home are facts of that era; the log reaches the station’s present only', () => {
    expect(ADVENTURE_B.flags['log-saved']).toEqual({ max: 1, era: 'harbour-late' });
    expect(ADVENTURE_B.flags['brig-home']).toEqual({ max: 1, era: 'harbour-late' });
    const end = atHillLate();
    expect(end).toMatchObject({ ended: null, scene: 'hill-late', chapter: 7 });
    expect(holds({ link: 'log-kept' }, end, c)).toBe(false);
    expect(holds({ link: 'log-kept' }, { ...end, scene: 'late-lock' }, c)).toBe(false);
    expect(holds({ link: 'log-kept' }, { ...end, scene: 'found-spine' }, c)).toBe(false);
    expect(holds({ link: 'log-kept' }, { ...end, scene: 'bay' }, c)).toBe(true);
    expect(CHAPTER_7_WALK.length).toBeGreaterThan(20);
  });

  // ── Chapter 8: the hill, generations later ──────────────────────────────────────────────────────

  const inQuarryLate = (): AdventureState => play(HILL_LATE_WALK, atHillLate());
  const inRiverLate = (): AdventureState => play([...QUARRY_LATE_WALK, RIVER_LATE_WALK[0] as Action], inQuarryLate());
  const inCircleLate = (): AdventureState => play([...RIVER_LATE_WALK, CIRCLE_LATE_WALK[0] as Action], play(QUARRY_LATE_WALK, inQuarryLate()));

  it('the chapter turn: the brig on the blocks ends chapter 7, and the fold carries the technician back to the hill, generations on', () => {
    const before = play([...CHAPTER_1_WALK, ...CHAPTER_2_WALK, ...CHAPTER_3_WALK, ...CHAPTER_4_WALK, ...CHAPTER_5_WALK, ...CHAPTER_6_WALK, ...CHAPTER_7_WALK.slice(0, -1)]);
    const turn = step(c, before, CHAPTER_7_WALK.at(-1) as Action);
    expect(turn.out.ok && turn.out.events).toEqual(
      expect.arrayContaining([{ type: 'chapter', chapter: 'harbour-late' }, { type: 'era', era: 'bronze-late' }, { type: 'moved', scene: 'hill-late' }])
    );
    expect(turn.state).toMatchObject({ scene: 'hill-late', chapter: 7, ended: null });
    expect(turn.state.log).toEqual(expect.arrayContaining(['room.late-lock.solved.0', 'scene.hill-late.enter.0']));
    // The hill generations later lies between the Bronze-Age site of chapter 2 and the harbour town.
    expect(ADVENTURE_B.eras?.map((e) => e.id)).toEqual(['bronze', 'bronze-late', 'harbour', 'harbour-late', 'founding', 'calibration', 'now', 'far']);
    // The chapter-2 places, revisited: the same locations in a later era.
    for (const [late, old] of [['hill-late', 'hill'], ['quarry-late', 'quarry'], ['river-late', 'river'], ['circle-late', 'circle']] as const) {
      expect(c.scenes.get(late)).toMatchObject({ era: 'bronze-late', location: old });
      expect(c.scenes.get(old)).toMatchObject({ era: 'bronze', location: old });
    }
    // One way: no map travel back to the harbour decades later, nor across to the hill of chapter 2.
    expect(step(c, turn.state, { a: 'travel', scene: 'late-quay' }).out.ok).toBe(false);
    expect(step(c, turn.state, { a: 'travel', scene: 'hill' }).out.ok).toBe(false);
  });

  it('forward causality (T7): the stone you raised still stands (stone-stands); the hill generations later reads no later fact', () => {
    const s = atHillLate();
    expect(holds({ link: 'stone-stands' }, s, c)).toBe(true);
    expect(holds({ link: 'stone-stands' }, { ...s, scene: 'hill' }, c)).toBe(false);
    // Without the stone raised there would be no scratched stone to read.
    const noStone = { ...s, flags: { ...s.flags, 'stone-raised': 0 } };
    expect(holds({ link: 'stone-stands' }, noStone, c)).toBe(false);
    expect(step(c, noStone, { a: 'examine', hs: 'stones' }).state.clues).not.toContain('diamond-scratch');
    // The harbour, the harbour decades later, the founding, the night and the station now lie later: their facts change
    // nothing here (the hub's moves stay the same with all of them cleared, in the hub and with the keeper).
    const later = ['brig-sailed', 'log-saved', 'brig-home', 'ninth-set', 'night-seen', 'recorder-woken'];
    const clear = (x: AdventureState): AdventureState => ({ ...x, flags: { ...x.flags, ...Object.fromEntries(later.map((f) => [f, 0])) } });
    for (const x of [s, play(HILL_LATE_WALK.slice(0, 3), s), play(HILL_LATE_WALK.slice(0, 12), s)]) {
      expect(available(c, clear(x))).toEqual(available(c, x));
      for (const a of available(c, x)) expect(step(c, clear(x), a).state.log.at(-1)).toBe(step(c, x, a).state.log.at(-1));
    }
  });

  it('the deduction: the story post’s two strangers + the scratch below the packing; acted out for the keeper (P2), she gives the basket', () => {
    const s = atHillLate();
    // Before, her people keep you from the quarry.
    expect(step(c, s, { a: 'use', hs: 'quarry-path' }).state.log.at(-1)).toBe('hs.hill-late.quarry-path.use.2');
    const seen = play(HILL_LATE_WALK.slice(0, 8), s);
    expect(seen.clues).toEqual(expect.arrayContaining(['hill-strangers', 'diamond-scratch']));
    // The worn cap: a text only (worn the same way as the scratch).
    expect(seen.log).toContain('hs.hill-late.keeper.item.cap.0');
    expect(seen.items).toContain('cap');
    // The topic needs the deduction.
    const talk = (x: AdventureState) => available(c, play([{ a: 'talk', hs: 'keeper' }], x));
    expect(talk(seen)).not.toEqual(expect.arrayContaining([{ a: 'choose', option: 'raised' }]));
    const deduced = play(HILL_LATE_WALK.slice(8, 9), seen);
    expect(deduced.clues).toContain('raiser');
    expect(talk(deduced)).toEqual(expect.arrayContaining([{ a: 'choose', option: 'raised' }]));
    const given = play(HILL_LATE_WALK.slice(9, 12), deduced);
    expect(given.items).toContain('basket');
    expect(talk(given)).not.toEqual(expect.arrayContaining([{ a: 'choose', option: 'raised' }]));
    expect(play(HILL_LATE_WALK.slice(12), given).scene).toBe('quarry-late');
    // The river and the slope wait for the earlier rooms.
    expect(step(c, given, { a: 'use', hs: 'river-path' }).state.log.at(-1)).toBe('hs.hill-late.river-path.use.2');
    expect(step(c, given, { a: 'use', hs: 'circle-path' }).state.log.at(-1)).toBe('hs.hill-late.circle-path.use.1');
  });

  it('the quarry: the oak’s growth carries the basket up (riding forward), its years taken back bring it down full (hasten + rewind)', () => {
    const q = inQuarryLate();
    expect(q.scene).toBe('quarry-late');
    expect(q.flags['capacity']).toBe(3);
    expect(step(c, q, { a: 'power', power: 'hold', obj: 'oak' }).out).toEqual({ ok: false, reason: 'not-marked' });
    // The basket rests loose in the fork and rides with the oak (rule T4) — up as it grows, down as it is rewound.
    expect(QUARRY_LATE.objects.find((o) => o.id === 'seed-basket')?.restsOn).toEqual({ fork: 'oak', full: 'oak' });
    const up = play(QUARRY_LATE_WALK.slice(0, 4), q);
    expect([holds({ obj: 'oak', is: 'tall' }, up, c), holds({ obj: 'seed-basket', is: 'full' }, up, c)]).toEqual([true, true]);
    // Up there it is out of reach; left alone the oak never grows (every stage rests), hastened on it falls and spills.
    expect(step(c, up, { a: 'take', hs: 'basket' }).state.log.at(-1)).toBe('hs.quarry-late.basket.take.1');
    expect(holds({ obj: 'oak', is: 'tall' }, play([{ a: 'wait', beats: 5 }], up), c)).toBe(true);
    const spilled = play([{ a: 'power', power: 'hasten', obj: 'oak' }, { a: 'wait', beats: 2 }], up);
    expect([holds({ obj: 'oak', is: 'fallen' }, spilled, c), holds({ obj: 'seed-basket', is: 'spilled' }, spilled, c)]).toEqual([true, true]);
    expect(spilled.log).toContain('room.quarry-late.failed.0');
    expect(step(c, spilled, { a: 'resetRoom' }).state.time?.room?.objects).toEqual(q.time?.room?.objects);
    // Rewound for two changes, the sapling brings the full basket within reach.
    const down = play(QUARRY_LATE_WALK.slice(4, 6), up);
    expect([holds({ obj: 'oak', is: 'sapling' }, down, c), holds({ obj: 'seed-basket', is: 'full' }, down, c)]).toEqual([true, true]);
    const done = play(QUARRY_LATE_WALK.slice(6), down);
    expect(done).toMatchObject({ scene: 'hill-late' });
    expect(done.items).toContain('acorns');
    expect(done.used).toContain('basket');
    // Exhaustive: hasten alone or rewind alone will not do.
    expect(solvable(q, 3, ['hasten'])).toBe(false);
    expect(solvable(q, 3, ['rewind'])).toBe(false);
    expect(solvable(q, 1, ['hasten', 'rewind'])).toBe(true);
  });

  it('the river bend: one flood is half a bank; rewound, it comes again and its silt stays — the willows held low (hold + rewind)', () => {
    const r = inRiverLate();
    expect(r.scene).toBe('river-late');
    expect(step(c, r, { a: 'power', power: 'hold', obj: 'bend-flood' }).out).toEqual({ ok: false, reason: 'not-marked' });
    expect(step(c, r, { a: 'power', power: 'slow', obj: 'withies' }).out).toEqual({ ok: false, reason: 'not-marked' });
    // Left alone: the flood comes once through a rooted thicket, half a bank, and the river is spent for the year.
    const once = play([{ a: 'wait', beats: 4 }], r);
    expect([holds({ obj: 'bank', is: 'silted' }, once, c), holds({ obj: 'bend-flood', is: 'spent' }, once, c), holds({ obj: 'withies', is: 'tall' }, once, c)]).toEqual([true, true, true]);
    // Rewound without the hold, the second flood finds the willows tall: they topple and tear the bank (harmless failure).
    const torn = play([{ a: 'wait', beats: 3 }, ...back('bend-flood', 2), { a: 'wait', beats: 1 }], r);
    expect(holds({ obj: 'bank', is: 'washed' }, torn, c)).toBe(true);
    expect(torn.log).toContain('room.river-late.failed.0');
    // Held while rooted and low, the replayed flood adds its silt: the bank is built.
    const built = play(RIVER_LATE_WALK.slice(1), r);
    expect(built.scene).toBe('hill-late');
    expect(built.time?.stages['river-late']).toBe(1);
    // Exhaustive: hold alone or rewind alone will not do; one effect is enough.
    expect(solvable(r, 3, ['hold'])).toBe(false);
    expect(solvable(r, 3, ['rewind'])).toBe(false);
    expect(solvable(r, 1)).toBe(true);
  });

  it('the slope below the circle: the grove grows only hastened and not in winter — slow and hasten at once; with one, no way (exhaustive)', () => {
    const k = inCircleLate();
    expect(k.scene).toBe('circle-late');
    expect(step(c, k, { a: 'power', power: 'hold', obj: 'slip' }).out).toEqual({ ok: false, reason: 'not-marked' });
    expect(step(c, k, { a: 'power', power: 'hasten', obj: 'seasons' }).out).toEqual({ ok: false, reason: 'not-marked' });
    // Unslowed, the slope slides in three beats (harmless failure).
    const slid = play([{ a: 'wait', beats: 3 }], k);
    expect(holds({ obj: 'slip', is: 'slid' }, slid, c)).toBe(true);
    expect(slid.log).toContain('room.circle-late.failed.0');
    // In winter the hastened grove stands still: planted late, it is caught as saplings.
    const [slowed, plant, grow] = CIRCLE_LATE_WALK.slice(1, 4) as [Action, Action, Action];
    const winter = play([slowed, { a: 'wait', beats: 2 }, plant, grow, { a: 'wait', beats: 2 }], k);
    expect(holds({ obj: 'seasons', is: 'winter' }, winter, c)).toBe(true);
    expect(holds({ obj: 'grove', is: 'saplings' }, winter, c)).toBe(true);
    expect(holds({ obj: 'grove', is: 'saplings' }, play([{ a: 'wait', beats: 1 }], winter), c)).toBe(true);
    // The easy way: three effects at once, the year held in autumn, then the grove binds the slope and the chapter ends.
    const done = play(CIRCLE_LATE_WALK.slice(1), k);
    expect(done).toMatchObject({ ended: null, chapter: 8, scene: 'keel' });
    expect(done.flags['grove-grown']).toBe(1);
    expect(done.items).not.toContain('acorns');
    expect(solvable(k, 1)).toBe(false);
    expect(solvable(k, 2, ['slow', 'hasten'])).toBe(true);
    expect(solvable(k, 3, ['hold', 'hasten'])).toBe(false);
    expect(solvable(k, 3, ['hold', 'slow'])).toBe(false);
    // Its own budget: an exhaustive room search, several times slower on a loaded CI runner with coverage.
  }, 120_000);

  it('every chapter-8 room declares its needs; the slope two effects at once; all four powers are used; what is new is checked', () => {
    const powers = (walk: readonly Action[]) => new Set(walk.flatMap((a) => (a.a === 'power' ? [a.power] : [])));
    expect(powers(QUARRY_LATE_WALK)).toEqual(new Set(['hasten', 'rewind']));
    expect(powers(RIVER_LATE_WALK)).toEqual(new Set(['hold', 'rewind']));
    expect(powers(CIRCLE_LATE_WALK)).toEqual(new Set(['slow', 'hasten', 'hold']));
    expect(powers(CHAPTER_8_WALK)).toEqual(new Set(['hold', 'slow', 'hasten', 'rewind']));
    expect([QUARRY_LATE, RIVER_LATE, CIRCLE_LATE].map((r) => r.needs)).toEqual([{ powers: 2 }, { powers: 2 }, { powers: 2, capacity: 2 }]);
    // The quarry's rider moves with its host's own growth (every earlier rider was carried by a rewind).
    expect(QUARRY_LATE.objects.find((o) => o.id === 'oak')).toMatchObject({ scalable: 'hasten', rewindable: true });
    // The river's rewound object is the flood, which runs again; the goal asks for the bank.
    expect(RIVER_LATE.objects.filter((o) => o.rewindable).map((o) => o.id)).toEqual(['bend-flood']);
    expect(RIVER_LATE.stages[0]?.goal).toEqual({ obj: 'bank', is: 'built' });
    // The slope's grove grows only while the year allows: a season as the condition.
    expect(CIRCLE_LATE.objects.find((o) => o.id === 'grove')?.trigger).toEqual({ not: { obj: 'seasons', is: 'winter' } });
  });

  it('the hill generations later’s fact: the grove grown is a fact of that era; its link reaches the founding and after (read in chapter 9)', () => {
    expect(ADVENTURE_B.flags['grove-grown']).toEqual({ max: 1, era: 'bronze-late' });
    const end = play([...CHAPTER_1_WALK, ...CHAPTER_2_WALK, ...CHAPTER_3_WALK, ...CHAPTER_4_WALK, ...CHAPTER_5_WALK, ...CHAPTER_6_WALK, ...CHAPTER_7_WALK, ...CHAPTER_8_WALK]);
    expect(end).toMatchObject({ ended: null, scene: 'keel', chapter: 8 });
    expect(holds({ link: 'grove-steady' }, { ...end, scene: 'circle-late' }, c)).toBe(false);
    expect(holds({ link: 'grove-steady' }, { ...end, scene: 'late-quay' }, c)).toBe(false);
    expect(holds({ link: 'grove-steady' }, { ...end, scene: 'found-spine' }, c)).toBe(true);
    expect(holds({ link: 'grove-steady' }, { ...end, scene: 'bay' }, c)).toBe(true);
    expect(CHAPTER_8_WALK.length).toBeGreaterThan(20);
  });


  // ── Chapter 9: the second traveller's trail ─────────────────────────────────────────────────────

  const atKeel = (): AdventureState => play([...CHAPTER_1_WALK, ...CHAPTER_2_WALK, ...CHAPTER_3_WALK, ...CHAPTER_4_WALK, ...CHAPTER_5_WALK, ...CHAPTER_6_WALK, ...CHAPTER_7_WALK, ...CHAPTER_8_WALK]);
  const inSpur = (): AdventureState => play(KEEL_WALK, atKeel());
  const inHydro = (): AdventureState => play([...SPUR_WALK, ...KEEL_CRADLE_WALK], inSpur());
  const inRelay = (): AdventureState => play([...HYDRO_WALK, ...KEEL_NODE_WALK], inHydro());

  it('the chapter turn: the grove binds the slope, ends chapter 8, and the fold carries the technician into the station now', () => {
    const before = play([...CHAPTER_1_WALK, ...CHAPTER_2_WALK, ...CHAPTER_3_WALK, ...CHAPTER_4_WALK, ...CHAPTER_5_WALK, ...CHAPTER_6_WALK, ...CHAPTER_7_WALK, ...CHAPTER_8_WALK.slice(0, -1)]);
    const turn = step(c, before, CHAPTER_8_WALK.at(-1) as Action);
    expect(turn.out.ok && turn.out.events).toEqual(expect.arrayContaining([{ type: 'chapter', chapter: 'grove' }, { type: 'era', era: 'now' }, { type: 'moved', scene: 'keel' }]));
    expect(turn.state).toMatchObject({ scene: 'keel', chapter: 8, ended: null });
    expect(turn.state.log).toEqual(expect.arrayContaining(['room.circle-late.solved.0', 'scene.keel.enter.0']));
    expect(c.scenes.get('keel')).toMatchObject({ era: 'now', region: 'keel' });
    // One way: no map travel back to the hill, nor to the chapter-4 spine or the chapter-1 bay (other regions).
    for (const scene of ['hill-late', 'spine', 'bay']) expect(step(c, turn.state, { a: 'travel', scene }).out.ok).toBe(false);
  });

  it('forward causality (T7): the gallery reads the facts of chapters 5–8 (the ninth mark, the grove, the saved log, the night seen)', () => {
    const s = atKeel();
    for (const link of ['ninth-mark', 'grove-steady', 'log-kept', 'night-witness']) expect(holds({ link }, s, c), link).toBe(true);
    const without = (flag: string): AdventureState => ({ ...s, flags: { ...s.flags, [flag]: 0 } });
    // Without the fact, the pylon and the gauge say nothing, and Ilo lacks the topic.
    expect(step(c, s, { a: 'examine', hs: 'pylon' }).state.log.at(-1)).toBe('hs.keel.pylon.examine.0');
    expect(step(c, without('ninth-set'), { a: 'examine', hs: 'pylon' }).state.log.at(-1)).not.toBe('hs.keel.pylon.examine.0');
    expect(step(c, without('grove-grown'), { a: 'examine', hs: 'gauge' }).state.log.at(-1)).not.toBe('hs.keel.gauge.examine.0');
    const topics = (x: AdventureState) => available(c, play([{ a: 'talk', hs: 'speaker' }], x));
    expect(topics(s)).toEqual(expect.arrayContaining([{ a: 'choose', option: 'log' }, { a: 'choose', option: 'night' }]));
    expect(topics(without('log-saved'))).not.toEqual(expect.arrayContaining([{ a: 'choose', option: 'log' }]));
    expect(topics(without('night-seen'))).not.toEqual(expect.arrayContaining([{ a: 'choose', option: 'night' }]));
  });

  it('the trail leads in order: the hydroponics after the spur, the relay bay after the hydroponics; the shimmer stays shut', () => {
    const s = atKeel();
    expect(step(c, s, { a: 'use', hs: 'hydro-door' }).state.log.at(-1)).toBe('hs.keel.hydro-door.use.2');
    expect(step(c, s, { a: 'use', hs: 'relay-door' }).state.log.at(-1)).toBe('hs.keel.relay-door.use.2');
    expect(step(c, s, { a: 'use', hs: 'shimmer' }).state).toMatchObject({ ended: null, scene: 'keel' });
    expect(step(c, s, { a: 'use', hs: 'shimmer' }).state.log.at(-1)).toBe('hs.keel.shimmer.use.1');
    expect(inSpur().scene).toBe('spur');
  });

  it('the cargo spur: her hold keeps your tuner off the hatch (in words, no beat); as soon as hers has faded, yours can take over; one power is enough', () => {
    const sp = inSpur();
    const refused = step(c, sp, { a: 'power', power: 'hold', obj: 'hatch' });
    expect(refused.out.ok).toBe(true);
    expect(refused.state.log.at(-1)).toBe('obj.hatch.blocked.0');
    expect(refused.state.time?.room).toEqual(sp.time?.room);
    // Her effect is not a thing your tuner reaches.
    expect(SPUR.objects.find((o) => o.id === 'echo-hatch')).toEqual(expect.not.objectContaining({ holdable: true }));
    expect(step(c, sp, { a: 'power', power: 'rewind', obj: 'echo-hatch' }).out).toEqual({ ok: false, reason: 'not-marked' });
    // Going straight in during her hold: the hatch shuts while you are in the alcove (harmless failure).
    const shutIn = play([{ a: 'use', hs: 'alcove' }, { a: 'use', hs: 'alcove' }, { a: 'take', hs: 'cradle' }, { a: 'wait', beats: 3 }], sp);
    expect(holds({ obj: 'hatch', is: 'shut' }, shutIn, c)).toBe(true);
    expect(shutIn.log).toContain('room.spur.failed.0');
    // Shut, it opens again backwards, and then it can be held.
    const reopened = play([{ a: 'wait', beats: 5 }, ...back('hatch', 2), { a: 'power', power: 'hold', obj: 'hatch' }], sp);
    expect(holds({ obj: 'hatch', is: 'open' }, reopened, c)).toBe(true);
    expect(play(SPUR_WALK.slice(2), reopened).items).toContain('cradle');
    const done = play(SPUR_WALK, sp);
    expect(done.scene).toBe('keel');
    expect(done.items).toContain('cradle');
    expect(solvable(sp, 1, ['hold'])).toBe(true);
    expect(solvable(sp, 1, [])).toBe(false);
  });

  it('hydroponics: ice melts only hastened; its water needs the drain open — her hold gives one beat, then hold it yourself (two at once)', () => {
    const h = inHydro();
    expect(step(c, h, { a: 'power', power: 'hold', obj: 'drain' }).state.log.at(-1)).toBe('obj.drain.blocked.0');
    expect(step(c, h, { a: 'power', power: 'hold', obj: 'ice' }).out).toEqual({ ok: false, reason: 'not-marked' });
    // Left alone the ice never melts; hastened without the drain held, its water floods the tray.
    expect(holds({ obj: 'ice', is: 'frozen' }, play([{ a: 'wait', beats: 6 }], h), c)).toBe(true);
    const soaked = play([{ a: 'power', power: 'hasten', obj: 'ice' }, { a: 'wait', beats: 2 }], h);
    expect(holds({ obj: 'ice', is: 'soaked' }, soaked, c)).toBe(true);
    expect(soaked.log).toContain('room.hydro.failed.0');
    const done = play(HYDRO_WALK, h);
    expect(done.scene).toBe('keel');
    expect(done.items).toContain('node');
    expect(solvable(h, 1)).toBe(false);
    expect(solvable(h, 3, ['hasten'])).toBe(false);
    expect(solvable(h, 3, ['hold'])).toBe(false);
    expect(solvable(h, 2, ['hold', 'hasten'])).toBe(true);
  });

  it('the relay bay: hold the fold, slow the hum, hasten the reel — three powers, two at once at least; her echo grips the fold every third beat (exhaustive)', () => {
    const r = inRelay();
    expect(r.scene).toBe('relay');
    expect(step(c, r, { a: 'power', power: 'hold', obj: 'reel' }).out).toEqual({ ok: false, reason: 'not-marked' });
    expect(step(c, r, { a: 'power', power: 'slow', obj: 'fold' }).out).toEqual({ ok: false, reason: 'not-marked' });
    // When her echo grips the fold, your hold is refused in words and the fold stands where it is.
    const gripped = play([{ a: 'wait', beats: 2 }], r);
    expect(holds({ obj: 'grip-fold', is: 'grips' }, gripped, c)).toBe(true);
    expect(step(c, gripped, { a: 'power', power: 'hold', obj: 'fold' }).state.log.at(-1)).toBe('obj.fold.blocked.0');
    // Without slow, three open beats trip the relay on the second (harmless failure).
    const tripped = play([{ a: 'power', power: 'hasten', obj: 'reel' }, { a: 'wait', beats: 3 }, { a: 'power', power: 'hold', obj: 'fold' }, { a: 'wait', beats: 1 }], r);
    expect(holds({ obj: 'hum', is: 'burst' }, tripped, c)).toBe(true);
    expect(tripped.log).toContain('room.relay.failed.0');
    const done = play(RELAY_WALK, r);
    expect(done.scene).toBe('keel');
    expect(done.clues).toContain('older-voice');
    expect(solvable(r, 1)).toBe(false);
    expect(solvable(r, 2)).toBe(true);
    expect(solvable(r, 3, ['hold', 'hasten'])).toBe(false);
    expect(solvable(r, 3, ['slow', 'hasten'])).toBe(false);
    // Its own budget: an exhaustive room search, several times slower on a loaded CI runner with coverage.
  }, 120_000);

  it('the deductions: the cap’s seat + the one frame of the night ⇒ her tuner; + her older voice ⇒ the chief; told to Ilo (P2), the fold opens', () => {
    const back = play([...SPUR_WALK, KEEL_CRADLE_WALK[0] as Action], inSpur());
    expect(back.clues).toContain('cap-seat');
    // The cradle shown to Ilo: a text only.
    expect(step(c, back, KEEL_CRADLE_WALK[1] as Action).state.clues).toEqual(back.clues);
    const node = play([...KEEL_CRADLE_WALK.slice(1), ...HYDRO_WALK, KEEL_NODE_WALK[0] as Action], back);
    expect(node.clues).toContain('worn-frame');
    expect(node.used).toContain('node');
    const tuner = play(KEEL_NODE_WALK.slice(1, 2), node);
    expect(tuner.clues).toContain('chief-tuner');
    const heard = play([...KEEL_NODE_WALK.slice(2), ...RELAY_WALK], tuner);
    const topics = (x: AdventureState) => available(c, play([{ a: 'talk', hs: 'speaker' }], x));
    expect(topics(heard)).not.toEqual(expect.arrayContaining([{ a: 'choose', option: 'older' }]));
    const known = play(KEEL_END_WALK.slice(0, 1), heard);
    expect(known.clues).toContain('traveller');
    expect(topics(known)).toEqual(expect.arrayContaining([{ a: 'choose', option: 'older' }]));
    expect(step(c, known, { a: 'use', hs: 'shimmer' }).state.ended).toBeNull();
    const told = play(KEEL_END_WALK.slice(1, 4), known);
    expect(told.flags['ilo-knows']).toBe(1);
    expect(topics(told)).not.toEqual(expect.arrayContaining([{ a: 'choose', option: 'older' }]));
    const end = play(KEEL_END_WALK.slice(4), told);
    expect(end).toMatchObject({ ended: null, chapter: 9, scene: 'far-bay' });
  });

  it('every chapter-9 room declares its needs; the relay three powers; her effects are unmarked objects', () => {
    const powers = (walk: readonly Action[]) => new Set(walk.flatMap((a) => (a.a === 'power' ? [a.power] : [])));
    expect(powers(SPUR_WALK)).toEqual(new Set(['hold']));
    expect(powers(HYDRO_WALK)).toEqual(new Set(['hasten', 'hold']));
    expect(powers(RELAY_WALK)).toEqual(new Set(['slow', 'hasten', 'hold']));
    expect(powers(CHAPTER_9_WALK)).toEqual(new Set(['hold', 'slow', 'hasten']));
    expect([SPUR, HYDRO, RELAY].map((r) => r.needs)).toEqual([undefined, { powers: 2, capacity: 2 }, { powers: 3, capacity: 2 }]);
    for (const [room, echo, target] of [[SPUR, 'echo-hatch', 'hatch'], [HYDRO, 'echo-drain', 'drain'], [RELAY, 'grip-fold', 'fold']] as const) {
      const e = room.objects.find((o) => o.id === echo);
      expect([e?.holdable, e?.scalable, e?.rewindable]).toEqual([undefined, undefined, undefined]);
      const t = room.objects.find((o) => o.id === target);
      expect(JSON.stringify(t?.trigger)).toContain(echo);
      expect(JSON.stringify(t?.blocked)).toContain(echo);
    }
  });

  it('the station’s fact: stepping into the fold is a fact of the station now; it ends chapter 9 (read by nothing later yet)', () => {
    expect(ADVENTURE_B.flags['trail-done']).toEqual({ max: 1, era: 'now' });
    expect(ADVENTURE_B.chapters[8]).toEqual({ id: 'trail', done: { flag: 'trail-done' } });
    expect(CHAPTER_9_WALK.length).toBeGreaterThan(20);
  });

  // ── Chapter 10: the far-future station ──────────────────────────────────────────────────────────

  const atFar = (): AdventureState => play(chapters(1, 9));
  const inGarden = (): AdventureState => play(FAR_BAY_WALK, atFar());
  const inFarRing = (): AdventureState => play([...FAR_GARDEN_WALK, ...FAR_ILO_WALK], inGarden());
  const inHeart = (): AdventureState => play([...FAR_RING_WALK, ...FAR_WHY_WALK], inFarRing());

  it('the chapter turn: stepping into the fold ends chapter 9 and carries the technician far into the future', () => {
    const turn = step(c, play(chapters(1, 9).slice(0, -1)), CHAPTER_9_WALK.at(-1) as Action);
    expect(turn.out.ok && turn.out.events).toEqual(expect.arrayContaining([{ type: 'chapter', chapter: 'trail' }, { type: 'era', era: 'far' }, { type: 'moved', scene: 'far-bay' }]));
    expect(turn.state).toMatchObject({ scene: 'far-bay', chapter: 9, ended: null });
    // The latest era, the chapter-1 bay's place once more; one way.
    expect(ADVENTURE_B.eras?.at(-1)).toEqual({ id: 'far' });
    for (const scene of ['keel', 'bay', 'night-bay']) expect(step(c, turn.state, { a: 'travel', scene }).out.ok).toBe(false);
  });

  it('forward causality (T7): the far future reads the hydroponics, the saved log, the ninth pylon and the night; none of them earlier', () => {
    const s = atFar();
    for (const link of ['far-beans', 'far-log', 'far-ninth', 'far-night']) {
      expect(holds({ link }, s, c), link).toBe(true);
      expect(holds({ link }, { ...s, scene: 'keel' }, c), link).toBe(false);
    }
    const noNight = { ...s, flags: { ...s.flags, 'night-seen': 0 } };
    expect(step(c, noNight, { a: 'examine', hs: 'rig' }).state.log.at(-1)).not.toBe('hs.far-bay.rig.examine.0');
  });

  it('the garden first, then the ring (Ilo woken by the fresh cell), then the heart (two tuners in tune)', () => {
    const s = atFar();
    expect(step(c, s, { a: 'use', hs: 'ring-door' }).state.log.at(-1)).toBe('hs.far-bay.ring-door.use.2');
    expect(step(c, s, { a: 'use', hs: 'heart-door' }).state.log.at(-1)).toBe('hs.far-bay.heart-door.use.1');
    const lens = (x: AdventureState) => step(c, x, { a: 'examine', hs: 'lens' }).state.log.at(-1);
    const woken = play([...FAR_GARDEN_WALK, FAR_ILO_WALK[0] as Action], inGarden());
    expect([lens(s), lens(woken)]).toEqual(['hs.far-bay.lens.examine.0', 'hs.far-bay.lens.examine.1']);
    expect(woken.used).toContain('battery');
    expect(play(FAR_ILO_WALK.slice(1), woken).scene).toBe('far-ring');
  });

  it('the wild garden: hastened, the vines pass their withering; let go in time they stay withered; too late, they close round your arm', () => {
    const w = inGarden();
    expect(step(c, w, { a: 'power', power: 'rewind', obj: 'vines' }).out).toEqual({ ok: false, reason: 'not-marked' });
    // Unhastened the thicket stays; hastened, one season passes with every beat.
    expect(holds({ obj: 'vines', is: 'thicket' }, play([{ a: 'wait', beats: 8 }], w), c)).toBe(true);
    const rushed = [1, 2, 3, 4].map((n) => play([{ a: 'power', power: 'hasten', obj: 'vines' }, ...(n > 1 ? [{ a: 'wait', beats: n - 1 } as Action] : [])], w));
    expect(rushed.map((x) => holds({ obj: 'vines', is: 'withered' }, x, c))).toEqual([false, false, false, true]);
    // Let go a beat too late, they have sprouted again and push your hand back.
    const caught = play([{ a: 'power', power: 'hasten', obj: 'vines' }, { a: 'wait', beats: 4 }, { a: 'release', obj: 'vines' }, { a: 'use', hs: 'cell' }, { a: 'use', hs: 'cell' }, { a: 'wait', beats: 1 }], w);
    expect(holds({ obj: 'reach', is: 'back' }, caught, c)).toBe(true);
    expect(play(FAR_GARDEN_WALK, w).items).toContain('battery');
    expect(solvable(w, 1, ['hasten'])).toBe(true);
    expect(solvable(w, 3, ['hold'])).toBe(false);
  });

  it('the broken ring: the chart drifts, the panel is clear one beat in four and knocks the hook loose; held clear, there is time', () => {
    const r = inFarRing();
    const lost = play([{ a: 'wait', beats: 6 }], r);
    expect(holds({ obj: 'chart', is: 'breach' }, lost, c)).toBe(true);
    expect(lost.log).toContain('room.far-ring.failed.0');
    // Hooked without the hold: the panel comes round and knocks the hook loose.
    const hooked = play([{ a: 'wait', beats: 4 }, ...back('chart', 2), { a: 'use', hs: 'chart' }], r);
    expect(holds({ obj: 'chart', is: 'hooked' }, hooked, c)).toBe(true);
    expect(holds({ obj: 'chart', is: 'hooked' }, play([{ a: 'wait', beats: 1 }], hooked), c)).toBe(false);
    const done = play(FAR_RING_WALK, r);
    expect(done).toMatchObject({ scene: 'far-bay' });
    expect(done.items).toContain('chart');
    expect(done.clues).toContain('tide-chart');
    expect(done.log).not.toContain('room.far-ring.failed.0');
    // The chart has to come back within reach; holding the panel is the calm way, not the only one.
    expect(solvable(r, 3, ['hold'])).toBe(false);
    expect(solvable(r, 1, ['rewind'])).toBe(true);
  });

  it('why she did it: the interlock would have cut the line + the line still holds ⇒ the harm that can be undone; told to her (P2), capacity 4', () => {
    const back = play(FAR_RING_WALK, inFarRing());
    const topics = (x: AdventureState) => available(c, play([{ a: 'talk', hs: 'chief' }], x));
    expect(topics(back)).not.toEqual(expect.arrayContaining([{ a: 'choose', option: 'why' }]));
    const known = play(FAR_WHY_WALK.slice(0, 2), back);
    expect(known.clues).toContain('undoable');
    expect(known.flags['capacity']).toBe(3);
    const told = play(FAR_WHY_WALK.slice(2, 5), known);
    expect(told.flags['capacity']).toBe(4);
    expect(topics(told)).not.toEqual(expect.arrayContaining([{ a: 'choose', option: 'why' }]));
    expect(ADVENTURE_B.flags['capacity']).toEqual({ max: 4 });
  });

  it('the heart: hold the tide, slow the iris and the coil, hasten the prism — three at once at least; it ends chapter 10', () => {
    const h = inHeart();
    expect(h.scene).toBe('far-heart');
    expect(FAR_HEART.needs).toEqual({ powers: 3, capacity: 3 });
    expect(step(c, h, { a: 'power', power: 'hold', obj: 'iris' }).out).toEqual({ ok: false, reason: 'not-marked' });
    // The coil unslowed bursts on its second rise; the iris unslowed shuts with you inside (harmless failures).
    const hot = play([...FAR_HEART_WALK.slice(0, 6).filter((a) => !(a.a === 'power' && a.obj === 'heat')), { a: 'wait', beats: 2 }], h);
    expect(hot.log).toContain('room.far-heart.failed.0');
    const four = play(FAR_HEART_WALK.slice(0, 6), h);
    expect(four.time?.room?.effects).toEqual({ iris: 'slow', heat: 'slow', prism: 'hasten', flow: 'hold' });
    expect(step(c, { ...four, flags: { ...four.flags, capacity: 3 } }, { a: 'release', obj: 'iris' }).out.ok).toBe(true);
    const done = play(FAR_HEART_WALK, h);
    // The chapter turn: the fold carries both back to the station now, which stands twice.
    expect(done).toMatchObject({ ended: null, chapter: 10, scene: 'seam' });
    expect(c.scenes.get(done.scene)?.era).toBe('now');
    expect(done.clues).toContain('tide-read');
    expect(done.flags['far-steady']).toBe(1);
    // "With two effects, no way" is proven by the checker's P16 over the whole room (content.slow.test.ts).
  });

  it('every chapter-10 room declares its needs; all four powers are used; the far future’s fact ends the chapter', () => {
    const powers = (walk: readonly Action[]) => new Set(walk.flatMap((a) => (a.a === 'power' ? [a.power] : [])));
    expect(powers(FAR_GARDEN_WALK)).toEqual(new Set(['hasten', 'hold']));
    expect(powers(FAR_RING_WALK)).toEqual(new Set(['hold', 'rewind']));
    expect(powers(FAR_HEART_WALK)).toEqual(new Set(['slow', 'hasten', 'hold']));
    expect([FAR_GARDEN, FAR_RING].map((r) => r.needs)).toEqual([undefined, undefined]);
    expect(ADVENTURE_B.flags['far-steady']).toEqual({ max: 1, era: 'far' });
    expect(ADVENTURE_B.chapters[9]).toEqual({ id: 'far', done: { flag: 'far-steady' } });
  });

  // ── Chapter 11: the station in two layers ───────────────────────────────────────────────────────

  const powersOf = (walk: readonly Action[]) => new Set(walk.flatMap((a) => (a.a === 'power' ? [a.power] : [])));
  const last = (s: AdventureState, a: Action): string | undefined => step(c, s, a).state.log.at(-1);
  const is = (s: AdventureState, obj: string, state: string): boolean => holds({ obj, is: state }, s, c);
  const waits = (n: number): Action[] => (n > 0 ? [{ a: 'wait', beats: n }] : []);
  const atSeam = (): AdventureState => play(chapters(1, 10));
  const inTwinLab = (): AdventureState => play(SEAM_WALK, atSeam());
  const inTwinTank = (): AdventureState => play([...TWIN_LAB_WALK, ...SEAM_PLAN_WALK], inTwinLab());
  const inTwinDoors = (): AdventureState => play([...TWIN_TANK_WALK, ...TWIN_DOORS_WALK.slice(0, 1)], inTwinTank());

  it('chapter 1 leaves nothing open: what Ilo would have told is noted at the chapter turn even if nobody asked', () => {
    // The bay's first talk (Ilo's two answers) left out; everything else as in the walkthrough.
    const silent = [...CHAPTER_1_WALK.slice(0, 1), ...CHAPTER_1_WALK.slice(4)];
    const before = play(silent.slice(0, -1));
    expect(before.clues).not.toContain('tuner-sealed');
    expect(activeGoals(c, before)).toContain('ask-ilo');
    const turned = play(silent.slice(-1), before);
    expect(turned.scene).toBe('hill');
    expect(turned.clues).toEqual(expect.arrayContaining(['tuner-sealed', 'duct-way']));
    expect(activeGoals(c, turned)).not.toContain('ask-ilo');
  });

  it('two layers: your copy of a thing follows hers one beat later, in all three rooms (exhaustive over waiting)', () => {
    const follows = (from: AdventureState, hers: string, mine: string, map: (h: string) => string, beats: number) => {
      const seen = Array.from({ length: beats + 1 }, (_, n) => play(waits(n), from).time?.room?.objects ?? {});
      const room = ADVENTURE_B.time?.rooms.find((r) => r.id === from.time?.room?.id);
      const name = (n: number, obj: string): string => {
        const def = room?.objects.find((o) => o.id === obj);
        return def?.states[Math.floor(((seen[n] as Record<string, number>)[obj] ?? 0) / ((def.every ?? 2) * TICKS))] as string;
      };
      for (let n = 1; n <= beats; n++) expect(name(n, mine), `${mine} at beat ${n}`).toBe(map(name(n - 1, hers)));
    };
    follows(inTwinLab(), 'rod-b', 'rod-a', (h) => (h === 'broken' ? 'shards' : 'whole'), 4);
    follows(inTwinTank(), 'hatch-b', 'hatch-a', (h) => h, 8);
    follows(inTwinDoors(), 'door-b', 'door-a', (h) => (h === 'open' ? 'ajar' : 'closed'), 8);
  });

  it('the hub leads in order: the lab, the tank, then the doors, which wait for the plan told to the chief (P2)', () => {
    const s = atSeam();
    expect(step(c, s, { a: 'use', hs: 'tank-hatch' }).state.scene).toBe('seam');
    expect(step(c, s, { a: 'use', hs: 'seam-doors' }).state.scene).toBe('seam');
    const noPlan = play([...TWIN_LAB_WALK, { a: 'use', hs: 'tank-hatch' }, ...TWIN_TANK_WALK], inTwinLab());
    expect(noPlan.items).toEqual(expect.arrayContaining(['coupling', 'seal-key']));
    expect(step(c, noPlan, { a: 'use', hs: 'seam-doors' }).state.scene).toBe('seam');
    const planned = play([{ a: 'deduce', x: 'drift-clock', y: 'tide-read' }, { a: 'talk', hs: 'chief' }, { a: 'choose', option: 'tie' }, { a: 'choose', option: 'bye' }], noPlan);
    expect(planned.flags['seam-plan']).toBe(1);
    expect(step(c, planned, { a: 'use', hs: 'seam-doors' }).state.scene).toBe('twin-doors');
  });

  it('the shear lab, twice: hers breaks first, yours a beat later; the clamp loosens only hastened, round a whole rod; two powers', () => {
    const l = inTwinLab();
    expect([is(play(waits(1), l), 'rod-b', 'broken'), is(play(waits(1), l), 'rod-a', 'whole'), is(play(waits(2), l), 'rod-a', 'shards')]).toEqual([true, true, true]);
    expect(step(c, l, { a: 'power', power: 'hold', obj: 'rod-a' }).out).toEqual({ ok: false, reason: 'not-marked' });
    // Hastened alone, the clamp starts to give, but round the shards it seizes again.
    const giving = play([{ a: 'power', power: 'hasten', obj: 'clamp-a' }, ...waits(1)], l);
    expect([is(giving, 'clamp-a', 'loosening'), is(play(waits(1), giving), 'clamp-a', 'rusted')]).toEqual([true, true]);
    expect(play(TWIN_LAB_WALK, l)).toMatchObject({ scene: 'seam' });
    expect(play(TWIN_LAB_WALK, l).items).toContain('coupling');
    expect(solvable(l, 4, ['hasten'])).toBe(false);
    expect(solvable(l, 4, ['hold', 'rewind', 'slow'])).toBe(false);
    expect(solvable(l, 2, ['hasten', 'hold'])).toBe(true);
    // Rewind alone buys a beat too few, but it mends: her rod taken back into the air and held, yours is whole again.
    expect(solvable(l, 2, ['hasten', 'rewind'])).toBe(false);
    const mended = play([...waits(2), ...back('rod-b', 1), { a: 'power', power: 'hold', obj: 'rod-b' }, ...waits(1)], l);
    expect(is(mended, 'rod-a', 'whole')).toBe(true);
    expect(play([{ a: 'power', power: 'hasten', obj: 'clamp-a' }, ...waits(3)], mended).scene).toBe('seam');
  });

  it('the ballast tank, twice: her hatch falls shut as she sinks; two holds, one after the other or at once; no other power', () => {
    const t = inTwinTank();
    expect(t.scene).toBe('twin-tank');
    expect(step(c, t, { a: 'power', power: 'hold', obj: 'hatch-a' }).out).toEqual({ ok: false, reason: 'not-marked' });
    // The ledge without the held water: you slide back onto the raft (harmless).
    const slid = play([...TWIN_TANK_WALK.slice(0, 5), { a: 'use', hs: 'raft' }, ...waits(1)], t);
    expect(is(slid, 'rider', 'raft')).toBe(true);
    const done = play(TWIN_TANK_WALK, t);
    expect(done.scene).toBe('seam');
    expect([done.items.includes('seal-key'), done.clues.includes('founders-key')]).toEqual([true, true]);
    expect(solvable(t, 1, ['hold'])).toBe(true);
    expect(solvable(t, 2, ['slow', 'hasten', 'rewind'])).toBe(false);
  });

  it('the doors in the seam: yours stands ajar one beat after hers was open; hold it, or slow the edge; crossing ends chapter 11', () => {
    const d = inTwinDoors();
    expect(d.scene).toBe('twin-doors');
    expect(step(c, d, { a: 'power', power: 'hold', obj: 'door-b' }).out).toEqual({ ok: false, reason: 'not-marked' });
    const torn = play([...waits(4), { a: 'power', power: 'hold', obj: 'door-a' }, ...waits(2)], d);
    expect(torn.log).toContain('room.twin-doors.failed.0');
    const done = play(TWIN_DOORS_WALK.slice(1), d);
    expect(done).toMatchObject({ scene: 'joint', chapter: 11, ended: null });
    expect(done.flags['seam-crossed']).toBe(1);
    expect(solvable(d, 1)).toBe(true);
    expect(solvable(d, 4, [])).toBe(false);
  });

  // ── Chapter 12: the anchor, twice ───────────────────────────────────────────────────────────────

  const atJoint = (): AdventureState => play(chapters(1, 11));
  const inStep = (): AdventureState => play(JOINT_WALK, atJoint());
  const inRings = (): AdventureState => play([...IN_STEP_WALK, ...RING_PLAN_WALK], inStep());
  const inSplice = (): AdventureState => play([...THREE_RINGS_WALK, ...SPLICE_WALK.slice(0, 1)], inRings());

  it('the anchor: the coupling rod ties the two halves; the catwalk, the rings (once deduced) and the splice open in turn', () => {
    const j = atJoint();
    expect(step(c, j, { a: 'use', hs: 'catwalk' }).state.scene).toBe('joint');
    expect(last(j, { a: 'examine', hs: 'anchor' })).toBe('hs.joint.anchor.examine.0');
    const tied = play([{ a: 'useItem', item: 'coupling', hs: 'anchor' }], j);
    expect(tied.items).not.toContain('coupling');
    expect(last(tied, { a: 'examine', hs: 'anchor' })).toBe('hs.joint.anchor.examine.1');
    expect(step(c, tied, { a: 'use', hs: 'catwalk' }).state.scene).toBe('in-step');
    const walked = play(IN_STEP_WALK, inStep());
    expect(step(c, walked, { a: 'use', hs: 'ring-stair' }).state.scene).toBe('joint');
    expect(step(c, play(RING_PLAN_WALK.slice(0, -1), walked), { a: 'use', hs: 'ring-stair' }).state.scene).toBe('three-rings');
    expect(step(c, walked, { a: 'use', hs: 'splice-way' }).state.scene).toBe('joint');
  });

  it('the catwalk: she follows one plank behind; whoever is hit, both start over; hold + slow at once', () => {
    const w = inStep();
    const walk: Action = { a: 'use', hs: 'walk' };
    const two = play([walk, walk, { a: 'wait', beats: 1 }], w);
    const place = (s: AdventureState, o: string) => IN_STEP.objects.find((x) => x.id === o)?.states.find((st) => is(s, o, st));
    // The arm swings over her planks: as soon as she steps on one, both of you are back at the start.
    expect([place(two, 'you-a'), place(two, 'she-b')]).toEqual(['start', 'start']);
    const mid = play([...IN_STEP_WALK.slice(0, 6), { a: 'wait', beats: 1 }], w);
    expect([place(mid, 'you-a'), place(mid, 'she-b')]).toEqual(['second', 'first']);
    expect(play(IN_STEP_WALK, w)).toMatchObject({ scene: 'joint' });
    expect(solvable(w, 1)).toBe(false);
    expect(solvable(w, 4, ['hold'])).toBe(false);
    expect(solvable(w, 4, ['slow', 'hasten'])).toBe(false);
    expect(solvable(w, 2, ['hold', 'slow'])).toBe(true);
  }, 60_000);

  it('the three rings: what a power costs — one held beat, one rewound change; left alone they never meet', () => {
    const r = inRings();
    const met = (s: AdventureState) => ['ring-a', 'ring-b', 'ring-c'].every((o) => is(s, o, 'mark'));
    for (let n = 0; n <= 8; n++) expect(met(play(waits(n), r))).toBe(false);
    expect(play(THREE_RINGS_WALK, r)).toMatchObject({ scene: 'joint' });
    expect(step(c, r, { a: 'power', power: 'rewind', obj: 'ring-b' }).out).toEqual({ ok: false, reason: 'not-marked' });
    expect(step(c, r, { a: 'power', power: 'hold', obj: 'ring-c' }).out).toEqual({ ok: false, reason: 'not-marked' });
    expect(solvable(r, 4, ['hold'])).toBe(false);
    expect(solvable(r, 4, ['rewind'])).toBe(false);
    expect(solvable(r, 1, ['hold', 'rewind'])).toBe(true);
  });

  it('the splice: all four powers, four effects at once; no hold grips the strand under the pull; it makes the night one', () => {
    const s = inSplice();
    expect(SPLICE.needs).toEqual({ powers: 4, capacity: 4 });
    expect(last(s, { a: 'power', power: 'hold', obj: 'strand-b' })).toBe('obj.strand-b.blocked.0');
    const four = play(SPLICE_WALK.slice(1, 9), s);
    expect(four.time?.room?.effects).toEqual({ spark: 'slow', tie: 'hasten', 'pull-b': 'hold', 'strand-b': 'hold' });
    // Unslowed, the spark arcs (harmless failure).
    const arced = play([...SPLICE_WALK.slice(1, 9).filter((a) => !(a.a === 'power' && a.obj === 'spark')), ...waits(2)], s);
    expect(arced.log).toContain('room.splice.failed.0');
    const done = play(SPLICE_WALK.slice(1), s);
    expect(done).toMatchObject({ scene: 'last-bay', chapter: 12, ended: null });
    expect([done.flags['layers-one'], done.clues.includes('one-night')]).toEqual([1, true]);
    // "With three effects, or without any one power, no way" is proven by the checker (P15/P16, content.slow.test.ts).
  });

  // ── Chapter 13: the finale ──────────────────────────────────────────────────────────────────────

  const atLastBay = (): AdventureState => play(chapters(1, 12));
  const inRetune = (): AdventureState => play(LAST_BAY_WALK, atLastBay());
  const inLastRun = (): AdventureState => play([...RETUNE_WALK, ...LAST_RUN_WALK.slice(0, 2)], inRetune());

  it('the last bay: the interlock’s second setting is deduced and told to both chiefs (P2) before the key turns anything', () => {
    const b = atLastBay();
    expect(step(c, b, { a: 'useItem', item: 'seal-key', hs: 'panel' }).state.scene).toBe('last-bay');
    expect(step(c, b, { a: 'use', hs: 'rig' }).state.scene).toBe('last-bay');
    expect(step(c, b, { a: 'use', hs: 'door' }).state.ended).toBeNull();
    expect(available(c, b)).not.toEqual(expect.arrayContaining([{ a: 'use', hs: 'last-fold' }]));
    const deduced = play([{ a: 'deduce', x: 'interlock-note', y: 'founders-key' }], b);
    expect(deduced.clues).toContain('fold-setting');
    expect(step(c, deduced, { a: 'useItem', item: 'seal-key', hs: 'panel' }).state.scene).toBe('last-bay');
    expect(inRetune().scene).toBe('retune');
  });

  it('the interlock: the dial turns only hastened and only at six; past it, between the marks, it springs back; hold + hasten at once', () => {
    const r = inRetune();
    // Hastened without the hold, the run is past six before the dial stands at "fold".
    const sprung = play([{ a: 'power', power: 'hasten', obj: 'dial' }, ...waits(3)], r);
    expect([is(sprung, 'climb', 'eight'), is(sprung, 'dial', 'cut')]).toEqual([true, true]);
    expect(play(waits(4), r).log).toContain('room.retune.failed.0');
    const done = play(RETUNE_WALK, r);
    expect(done.scene).toBe('last-bay');
    expect(done.items).not.toContain('seal-key');
    expect(last(done, { a: 'examine', hs: 'panel' })).toBe('hs.last-bay.panel.examine.1');
    expect(solvable(r, 1)).toBe(false);
    expect(solvable(r, 4, ['hasten', 'slow'])).toBe(false);
    expect(solvable(r, 2, ['hold', 'hasten'])).toBe(true);
  });

  it('the last run: hold the run and the pylon, slow the line, hasten the fold — four at once; the fold is healed forward', () => {
    const r = inLastRun();
    expect(LAST_RUN.needs).toEqual({ powers: 3, capacity: 4 });
    expect(play(waits(2), r).log).toContain('room.last-run.failed.0');
    const four = play(LAST_RUN_WALK.slice(2, -1), r);
    expect(four.time?.room?.effects).toEqual({ run: 'hold', line: 'slow', lean: 'hold', 'seam-mouth': 'hasten' });
    const done = play(LAST_RUN_WALK.slice(2), r);
    expect(done).toMatchObject({ scene: 'last-bay', chapter: 13, ended: null });
    // The night itself is unchanged (T7): the facts of the calibration night stand as they were.
    expect([done.flags['healed'], done.flags['night-seen']]).toEqual([1, 1]);
    expect(solvable(r, 3)).toBe(false);
    expect(solvable(r, 4, ['hold', 'slow', 'hasten'])).toBe(true);
  }, 60_000);

  it('two endings, neither of them bad: stay through the door, or go with the older chief through the last small fold', () => {
    const healed = play(LAST_CHOICE_WALK.slice(0, -1), play(LAST_RUN_WALK.slice(2), inLastRun()));
    expect(healed.ended).toBeNull();
    expect(last(healed, { a: 'examine', hs: 'log' })).toBe('hs.last-bay.log.examine.1');
    expect(play([{ a: 'use', hs: 'door' }], healed).ended).toBe('steady-end');
    expect(play([{ a: 'use', hs: 'last-fold' }], healed).ended).toBe('keeper-end');
    for (const s of [play([{ a: 'use', hs: 'door' }], healed), play([{ a: 'use', hs: 'last-fold' }], healed)]) expect(activeGoals(c, s)).toEqual([]);
    expect(ADVENTURE_B.complete).toBe(true);
    expect(ADVENTURE_B.endings.map((e) => e.id)).toEqual(['steady-end', 'keeper-end']);
  });

  it('chapters 11 to 13: every room declares its needs; all four powers are used in chapter 12; their facts are the station’s', () => {
    expect([TWIN_LAB, TWIN_TANK, TWIN_DOORS, IN_STEP, THREE_RINGS, SPLICE, RETUNE, LAST_RUN].map((r) => r.needs)).toEqual([
      { powers: 2 },
      { powers: 1 },
      { powers: 1 },
      { powers: 2, capacity: 2 },
      { powers: 2 },
      { powers: 4, capacity: 4 },
      { powers: 2, capacity: 2 },
      { powers: 3, capacity: 4 }
    ]);
    expect(powersOf(CHAPTER_11_WALK)).toEqual(new Set(['hold', 'hasten', 'slow']));
    expect(powersOf(CHAPTER_12_WALK)).toEqual(new Set(['hold', 'slow', 'hasten', 'rewind']));
    expect(powersOf(CHAPTER_13_WALK)).toEqual(new Set(['hold', 'slow', 'hasten']));
    for (const f of ['seam-crossed', 'layers-one', 'healed']) expect(ADVENTURE_B.flags[f]).toEqual({ max: 1, era: 'now' });
    expect(ADVENTURE_B.chapters.slice(10)).toEqual([
      { id: 'layers', done: { flag: 'seam-crossed' } },
      { id: 'joint', done: { flag: 'layers-one' } },
      { id: 'last', done: { flag: 'healed' } }
    ]);
    // Forward causality (T7): the later chapters' station scenes read no fact of the far future.
    expect(JSON.stringify([...LAYERS_SCENES, ...JOINT_SCENES, ...FINALE_SCENES])).not.toContain('far-steady');
  });

  it('metadata: id, preview status, state version = content version, catalogue texts in 16 locales', () => {
    expect(metadata.id).toBe('adventure-b');
    expect(metadata.status).toBe('preview');
    expect(metadata.stateVersion).toBe(ADVENTURE_B.contentVersion);
    for (const l of SUPPORTED_LOCALES) {
      const m = metadata.messages[l] ?? {};
      for (const k of ['title', 'tagline', 'rules']) expect(m[k], `${l}.${k}`).toBeTruthy();
      // Complete: the title names no chapter range any more.
      expect(m['title'], l).not.toMatch(/\d/);
    }
  });
});
