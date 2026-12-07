import { beforeAll, describe, expect, it } from 'vitest';
import { compile, initialState, step, stateHash, type Action, type AdventureState, type Catalogue } from '@wp/adventure-engine';
import { checkAdventure } from '@wp/adventure-engine/check';
import { SUPPORTED_LOCALES } from '@wp/localization';
import { CONTENT_LOADERS } from '../src/content';
import { metadata } from '../src/metadata';
import { ADVENTURE_B } from '../src/structure';
import { BAY_WALK, DUCT_WALK, RING_WALK, WALKTHROUGH } from './walkthrough';

const texts: Record<string, Catalogue> = {};
beforeAll(async () => {
  for (const l of SUPPORTED_LOCALES) texts[l] = await CONTENT_LOADERS[l]();
});

const PINNED_END_HASH = 3207130032;
const c = compile(ADVENTURE_B);
const play = (actions: readonly Action[], from: AdventureState = initialState(c, 1)): AdventureState =>
  actions.reduce((s, a) => {
    const r = step(c, s, a);
    expect(r.out.ok, JSON.stringify(a)).toBe(true);
    return r.state;
  }, from);

describe('Adventure B (chapter 1, the vertical slice): content', () => {
  it('passes the content checker in all 16 locales: completable, no dead ends, full coverage, complete texts, short rooms', () => {
    const r = checkAdventure(ADVENTURE_B, { texts });
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
    // The golden walkthrough also asks Ilo every question once; the shortest solution skips those talks.
    expect(r.metrics.shortestSolution).toBeLessThan(WALKTHROUGH.length);
    // Both time rooms stay well under the 60-beat cap on their shortest solutions.
    expect(r.metrics.rooms).toEqual({ 'duct/0': 8, 'lab/0': 5 });
  });

  it('the golden walkthrough reaches the end of the slice (end state pinned)', () => {
    const end = play(WALKTHROUGH);
    expect(end.ended).toBe('slice-end');
    expect(end.chapter).toBe(1);
    expect(end.time?.stages).toEqual({ duct: 1, lab: 1 });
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

  it('stays within the text budget (design § 4.2: the slice is a small part of the 10–12 k words)', () => {
    const words = Object.values(texts.en ?? {}).reduce((n, t) => n + t.split(/\s+/).length, 0);
    expect(words).toBeLessThan(2200);
  });

  it('has no text that names a direction a mirrored layout would contradict', () => {
    for (const t of Object.values(texts.en ?? {})) expect(t).not.toMatch(/\b(left|right)\b/i);
    for (const t of Object.values(texts.de ?? {})) expect(t).not.toMatch(/\b(links|rechts)\b/i);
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
