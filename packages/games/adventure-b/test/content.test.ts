import { beforeAll, describe, expect, it } from 'vitest';
import { compile, holds, initialState, step, stateHash, type Action, type AdventureState, type Catalogue } from '@wp/adventure-engine';
import { checkAdventure } from '@wp/adventure-engine/check';
import { SUPPORTED_LOCALES } from '@wp/localization';
import { CONTENT_LOADERS } from '../src/content';
import { metadata } from '../src/metadata';
import { BRONZE_GOALS, BRONZE_SCENES, CIRCLE, QUARRY, RIVER } from '../src/bronze';
import { ADVENTURE_B } from '../src/structure';
import { BAY_WALK, CHAPTER_1_WALK, CIRCLE_WALK, DUCT_WALK, HILL_WALK, QUARRY_WALK, RING_WALK, RIVER_WALK, WALKTHROUGH } from './walkthrough';

const texts: Record<string, Catalogue> = {};
beforeAll(async () => {
  for (const l of SUPPORTED_LOCALES) texts[l] = await CONTENT_LOADERS[l]();
});

const PINNED_END_HASH = 3213524260;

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
  ['item.shard.', 'item.packers.', 'dlg.elder.', 'combo.shard.', 'deduce.hide-signs.', 'era.bronze.', 'chapter.site', 'ending.circle-end'].some((p) => k.startsWith(p));
const c = compile(ADVENTURE_B);
const play = (actions: readonly Action[], from: AdventureState = initialState(c, 1)): AdventureState =>
  actions.reduce((s, a) => {
    const r = step(c, s, a);
    expect(r.out.ok, JSON.stringify(a)).toBe(true);
    return r.state;
  }, from);

describe('Adventure B (chapters 1–2): content', () => {
  it('passes the content checker in all 16 locales: completable, no dead ends, full coverage, complete texts, short rooms', () => {
    const r = checkAdventure(ADVENTURE_B, { texts });
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
    // The golden walkthrough also asks Ilo and the elder every question once; the shortest solution skips those.
    expect(r.metrics.shortestSolution).toBeLessThan(WALKTHROUGH.length);
    // Every time room stays well under the 60-beat cap on its shortest solution.
    expect(r.metrics.rooms).toEqual({ 'duct/0': 8, 'lab/0': 5, 'quarry/0': 4, 'river/0': 4, 'circle/0': 4 });
    // One story travel (station → Bronze Age) on the shortest solution; at most 4 are allowed (§ 9.1).
    expect(r.metrics.eraTravels).toBe(1);
  });

  it('the golden walkthrough plays both chapters to the current ending (end state pinned)', () => {
    const end = play(WALKTHROUGH);
    expect(end.ended).toBe('circle-end');
    expect(end.chapter).toBe(2);
    expect(end.time?.stages).toEqual({ duct: 1, lab: 1, quarry: 1, river: 1, circle: 1 });
    expect([...end.goalsDone].sort()).toEqual(ADVENTURE_B.goals.map((g) => g.id).sort());
    // Pinned: a change of this number means the content or the engine changed the walkthrough's outcome.
    expect(stateHash(end)).toBe(PINNED_END_HASH);
  });

  it('powers come from the story: hold after the deduction (capacity 1), slow after the chief’s card', () => {
    const s0 = initialState(c, 1);
    expect(s0.flags['p-hold'] ?? 0).toBe(0);
    const afterBay = play(BAY_WALK);
    expect(afterBay.flags).toMatchObject({ 'p-hold': 1, capacity: 1 });
    expect(afterBay.flags['p-slow'] ?? 0).toBe(0);
    expect(play(RING_WALK, play(DUCT_WALK, afterBay)).flags['p-slow']).toBe(1);
  });

  it('duct: with capacity 1 the far fan cannot be held while the near one still is', () => {
    const inDuct = play(BAY_WALK);
    const between = play(DUCT_WALK.slice(0, 4), inDuct);
    expect(step(c, between, { a: 'power', power: 'hold', obj: 'fan-b' }).out).toEqual({ ok: false, reason: 'capacity' });
  });

  it('duct: crawling into a turning fan is harmless — its draft pushes you back', () => {
    const inDuct = play(BAY_WALK);
    const pushed = play([{ a: 'wait', beats: 2 }, { a: 'use', hs: 'crawl' }], inDuct);
    expect(pushed.scene).toBe('duct');
    expect(pushed.log.at(-1)).toBe('hs.duct.crawl.use.0');
    // Positions are `stateIndex × every` (every = 2): pushed-a is the crawler's sixth state.
    expect(pushed.time?.room?.objects['crawler']).toBe(5 * 2);
  });

  it('lab: without slow the shutter shuts first (harmless failure); Reset room restores the entry state', () => {
    const atLab = play([...BAY_WALK, ...DUCT_WALK, ...RING_WALK]);
    const failed = play([{ a: 'use', hs: 'plate' }, { a: 'use', hs: 'core' }, { a: 'take', hs: 'core' }], atLab);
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
    const count = (keys: readonly string[]) => keys.reduce((n, k) => n + (texts.en?.[k] ?? '').split(/\s+/).length, 0);
    const all = Object.keys(texts.en ?? {});
    const chapter2 = all.filter(isChapter2Key);
    expect(chapter2.length).toBeGreaterThan(150);
    expect(count(chapter2)).toBeLessThan(2200);
    expect(count(all.filter((k) => !isChapter2Key(k)))).toBeLessThan(2200);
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
    const down = play([{ a: 'use', hs: 'stake' }, { a: 'use', hs: 'slope' }], q);
    expect(down.log.at(-1)).toBe('hs.quarry.slope.use.0');
    expect(holds({ obj: 'slab', is: 'cracked' }, down, c)).toBe(true);
    expect(step(c, down, { a: 'use', hs: 'slab' }).state.log.at(-1)).toBe('hs.quarry.slab.use.1');
    // Climbing down first leaves the stake out of reach (you can climb back up).
    const early = play([{ a: 'use', hs: 'slope' }, { a: 'use', hs: 'stake' }], q);
    expect(early.log.at(-1)).toBe('hs.quarry.stake.use.1');
    // Rewinding two frames puts it back at the brink: freed, it slides again and lies across while you wait below.
    const again = play([{ a: 'power', power: 'rewind', obj: 'slab', k: 2 }, { a: 'wait', beats: 1 }, { a: 'use', hs: 'slab' }], down);
    expect(again.scene).toBe('hill');
    expect(again.items).toContain('packers');
  });

  it('river: the current only carries the beam away; rewinding the raft brings it back up, and a broken raft comes back whole', () => {
    const r = inRiver();
    // Loaded at the bend, the beam rides on to the rapids, where the raft breaks apart.
    const broken = play([{ a: 'wait', beats: 2 }, { a: 'use', hs: 'beam' }, { a: 'wait', beats: 6 }], r);
    expect(holds({ obj: 'raft', is: 'broken' }, broken, c)).toBe(true);
    expect(holds({ obj: 'beam', is: 'loaded' }, broken, c)).toBe(true);
    // Rewinding one frame makes the raft whole again; the beam is still lashed to it.
    const whole = step(c, broken, { a: 'power', power: 'rewind', obj: 'raft', k: 1 }).state;
    expect(holds({ obj: 'raft', is: 'rapids' }, whole, c)).toBe(true);
    expect(holds({ obj: 'beam', is: 'loaded' }, whole, c)).toBe(true);
    // All the way back to the landing: the people pull the beam ashore and the room is solved.
    const home = step(c, broken, { a: 'power', power: 'rewind', obj: 'raft', k: 4 }).state;
    expect(home.time?.stages['river']).toBe(1);
    expect(home.scene).toBe('hill');
    // Trying to carry the beam is refused in words (it needs the raft at the bank).
    expect(step(c, r, { a: 'use', hs: 'beam' }).state.log.at(-1)).toBe('hs.river.beam.use.1');
    expect(step(c, r, { a: 'power', power: 'hold', obj: 'raft' }).out).toEqual({ ok: false, reason: 'not-marked' });
  });

  it('circle: packing first lets the stone lean and fall (harmless failure); Reset room restores the entry state', () => {
    const at = inCircle();
    const fell = play([{ a: 'use', hs: 'chock' }, { a: 'wait', beats: 1 }, { a: 'useItem', item: 'packers', hs: 'pit' }, { a: 'wait', beats: 2 }], at);
    expect(fell.log).toContain('room.circle.failed.0');
    expect(fell.flags['stone-raised'] ?? 0).toBe(0);
    expect(step(c, fell, { a: 'resetRoom' }).state.time?.room?.objects).toEqual(at.time?.room?.objects);
  });

  it('circle: hold takes the one unit of capacity, rewind needs none; the stone marked for hold only, the boulder for rewind only', () => {
    const held = play(CIRCLE_WALK.slice(1, 4), inCircle());
    expect(held.time?.room?.effects).toEqual({ stone: 'hold' });
    expect(step(c, held, { a: 'power', power: 'rewind', obj: 'stone', k: 1 }).out).toEqual({ ok: false, reason: 'not-marked' });
    expect(step(c, held, { a: 'power', power: 'hold', obj: 'rammer' }).out).toEqual({ ok: false, reason: 'not-marked' });
    // Packing goes in only around a standing stone.
    expect(step(c, inCircle(), { a: 'useItem', item: 'packers', hs: 'pit' }).state.log.at(-1)).toBe('hs.circle.pit.item.packers.1');
    const done = play(CIRCLE_WALK.slice(4), held);
    expect(done.ended).toBe('circle-end');
    expect(done.used).toContain('packers');
  });

  it('forward causality (T7): the raised stone is a Bronze-Age fact; the derived link holds in the station era once it is set', () => {
    expect(ADVENTURE_B.flags['stone-raised']).toEqual({ max: 1, era: 'bronze' });
    const end = play(WALKTHROUGH);
    expect(end.flags['stone-raised']).toBe(1);
    // In the Bronze Age the link (era "now") does not hold yet; in a station scene with the fact set, it does.
    expect(holds({ link: 'circle-stands' }, end, c)).toBe(false);
    expect(holds({ link: 'circle-stands' }, { ...end, scene: 'ring' }, c)).toBe(true);
    expect(holds({ link: 'circle-stands' }, { ...end, scene: 'ring', flags: { ...end.flags, 'stone-raised': 0 } }, c)).toBe(false);
  });

  it('metadata: id, preview status, state version = content version, catalogue texts in 16 locales', () => {
    expect(metadata.id).toBe('adventure-b');
    expect(metadata.status).toBe('preview');
    expect(metadata.stateVersion).toBe(ADVENTURE_B.contentVersion);
    for (const l of SUPPORTED_LOCALES) {
      const m = metadata.messages[l] ?? {};
      for (const k of ['title', 'tagline', 'rules']) expect(m[k], `${l}.${k}`).toBeTruthy();
    }
  });
});
