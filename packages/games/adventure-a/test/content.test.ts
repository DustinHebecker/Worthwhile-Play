import { beforeAll, describe, expect, it } from 'vitest';
import { available, compile, initialState, step, stateHash, type Action, type AdventureState, type Catalogue } from '@wp/adventure-engine';
import { checkAdventure } from '@wp/adventure-engine/check';
import { SUPPORTED_LOCALES } from '@wp/localization';
import { CONTENT_LOADERS } from '../src/content';
import { ADVENTURE_A } from '../src/structure';
import { NORTH } from '../src/north';
import { FINALE, HELPERS, POSTS, PROOFS } from '../src/finale';
import { DEEP, FLOOR, MOMENTS, STAIR_GOAL, STAIR_START } from '../src/deep';
import { CHAPTER_14_WALK, CHAPTER_15_WALK, CHAPTER_16_WALK, CHAPTER_17_WALK, CHAPTER_18_WALK, CHAPTER_19_WALK, CHAPTER_20_WALK, CHAPTER_21_WALK, CHAPTER_22_WALK, CHAPTER_23_WALK, CHAPTER_24_WALK, CHAPTER_25_WALK, CHAPTER_26_WALK, CROSSING_WALK, MEASURE_WALK, MIRROR_WALK, NORTH_WALK, WINCH_WALK, WALKTHROUGH, WOLF_WALK } from './walkthrough';

const texts: Record<string, Catalogue> = {};
beforeAll(async () => {
  for (const l of SUPPORTED_LOCALES) texts[l] = await CONTENT_LOADERS[l]();
});

const PINNED_END_HASH = 2019706011;

describe('Adventure A (prologue, chapters 1–26): content', () => {
  it('passes the content checker in all 16 locales: completable, no dead ends, full coverage, complete texts', () => {
    const r = checkAdventure(ADVENTURE_A, { texts });
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
    // The golden walkthrough reads the keepers' plan in chapter 2 and looks and asks more in the second season; the
    // shortest solution skips that.
    expect(r.metrics.shortestSolution).toBeLessThan(WALKTHROUGH.length);
    // Both ways the first season can end lead on; its choice doubles the second season's states (≈ 50 000 in all).
    expect(r.metrics.states).toBeLessThan(75_000);
    // Its own budget: a whole-adventure checker run is several times slower on a loaded CI runner than locally.
  }, 120_000);

  it('the golden walkthrough reaches the ending (end state pinned)', () => {
    const c = compile(ADVENTURE_A);
    const end = WALKTHROUGH.reduce((s, a) => {
      const r = step(c, s, a);
      expect(r.out.ok, JSON.stringify(a)).toBe(true);
      return r.state;
    }, initialState(c, 1));
    expect(end.ended).toBe('kept-end');
    expect(end.chapter).toBe(27);
    // Every goal of the adventure is done by the golden walkthrough.
    expect([...end.goalsDone].sort()).toEqual(ADVENTURE_A.goals.map((g) => g.id).sort());
    // Pinned: a change of this number means the content or the engine changed the walkthrough's outcome.
    expect(stateHash(end)).toBe(PINNED_END_HASH);
    // Design § 5.1: a save of Adventure A stays within 12 kB, even at the very end of two seasons.
    expect(JSON.stringify(end).length).toBeLessThan(12_000);
  });

  it('the hound cannot be beaten by trading blows: striking every turn wears the player out', () => {
    const c = compile(ADVENTURE_A);
    const run = (s: ReturnType<typeof initialState>, actions: readonly Action[]) => actions.reduce((x, a) => step(c, x, a).state, s);
    const pit = run(initialState(c, 1), WALKTHROUGH.slice(0, WALKTHROUGH.findIndex((a) => a.a === 'fight')));
    const after = run(pit, Array.from({ length: 6 }, () => ({ a: 'fight', move: 'strike' }) as const));
    expect(after.flags['hound-gone'] ?? 0).toBe(0);
    expect(after.flags['hound-wounds'] ?? 0).toBe(0);
    expect(after.log).toContain('duel.hound.lost');
  });

  it('stays within the text budget (design § 4.2, § 10.5: 18 k English words for the first season, about 1.4 k per chapter after it)', () => {
    const parts = [NORTH, DEEP, FINALE];
    const north = new Set(parts.flatMap((p) => p.scenes.map((sc) => sc.id)));
    const ids = new Set([...parts.flatMap((p) => [...p.items, ...p.clues, ...p.goals, ...p.dialogues, ...p.chapters]), ...NORTH.duels, ...FINALE.duels, ...FINALE.endings].map((x) => x.id));
    const isNorth = (k: string): boolean => {
      const [kind, id, second] = k.split('.') as [string, string, string | undefined];
      return kind === 'scene' || kind === 'hs' ? north.has(id) : ids.has(id) || ((kind === 'combo' || kind === 'deduce') && second !== undefined && ids.has(second));
    };
    const words = (keep: (k: string) => boolean) => Object.entries(texts.en ?? {}).reduce((n, [k, t]) => n + (keep(k) ? t.split(/\s+/).length : 0), 0);
    expect(words((k) => !isNorth(k))).toBeLessThan(18_000);
    expect(words(isNorth)).toBeGreaterThan(9_000);
    expect(words(isNorth)).toBeLessThan(1_450 * parts.reduce((n, p) => n + p.chapters.length, 0));
  });

  it('has no text that names a direction a mirrored layout would contradict', () => {
    for (const t of Object.values(texts.en ?? {})) expect(t).not.toMatch(/\b(left|right)\b/i);
  });

  // ── The second season (chapters 14–26) ──────────────────────────────────────────────────────────

  const c = compile(ADVENTURE_A);
  const play = (actions: readonly Action[], from: AdventureState = initialState(c, 1)): AdventureState =>
    actions.reduce((s, a) => {
      const r = step(c, s, a);
      expect(r.out.ok, JSON.stringify(a)).toBe(true);
      return r.state;
    }, from);
  const last = (s: AdventureState, a: Action): string | undefined => step(c, s, a).state.log.at(-1);
  const atHut = (): AdventureState => play(WALKTHROUGH.slice(0, WALKTHROUGH.length - NORTH_WALK.length));
  const inVillage = (): AdventureState => play(CHAPTER_14_WALK, atHut());
  const atRiver = (): AdventureState => play(CHAPTER_15_WALK, inVillage());
  const atWolf = (): AdventureState => play(CHAPTER_16_WALK.slice(0, CHAPTER_16_WALK.length - WOLF_WALK.length - 1), atRiver());
  const atDam = (): AdventureState => play(CHAPTER_16_WALK, atRiver());

  it('chapter 14: the pass follows the cairns; every wrong turn leads back to the hut and costs nothing', () => {
    const hut = atHut();
    expect(hut).toMatchObject({ scene: 'way-hut', chapter: 14, items: ['magnifier', 'gaff'] });
    expect(step(c, hut, { a: 'use', hs: 'door' }).state.scene).toBe('way-hut');
    const field = play(CHAPTER_14_WALK.slice(0, 6), hut);
    expect(field.scene).toBe('snowfield');
    const right = ['rock', 'pine', 'gap'] as const;
    for (let n = 0; n < right.length; n++) {
      const here = play(right.slice(0, n).map((hs): Action => ({ a: 'use', hs })), field);
      expect(last(here, { a: 'examine', hs: 'cairn' })).toBe(`hs.snowfield.cairn.examine.${n}`);
      for (const hs of right.filter((x) => x !== right[n])) {
        const lost = step(c, here, { a: 'use', hs }).state;
        expect([lost.scene, lost.flags['cairn'] ?? 0, lost.items]).toEqual(['way-hut', 0, field.items]);
      }
    }
    expect(play(CHAPTER_14_WALK, hut)).toMatchObject({ scene: 'moot-square', chapter: 15 });
  });

  it('chapter 15: the sham survey is deduced and told to the bell keeper (P2); the sled needs pitch, candles and the glass', () => {
    const v = inVillage();
    const told = play(CHAPTER_15_WALK.slice(0, 18), v);
    expect(told.clues).toEqual(expect.arrayContaining(['sham-survey', 'ember-rule', 'night-bell']));
    expect(told.items).toContain('ice-key');
    const topics = (s: AdventureState) => available(c, play([{ a: 'talk', hs: 'bell-keeper' }], s));
    expect(topics(told)).not.toEqual(expect.arrayContaining([{ a: 'choose', option: 'sham' }]));
    // Before that, nobody gives anything away; without a full sled the gate stays shut.
    expect(last(v, { a: 'talk', hs: 'smith' })).toBe('hs.moot-square.smith.talk.0');
    const early = play([{ a: 'use', hs: 'out' }], told);
    expect(step(c, early, { a: 'useItem', item: 'ice-key', hs: 'ice-gate' }).state).toMatchObject({ scene: 'moot-square', items: early.items });
    expect(atRiver()).toMatchObject({ scene: 'river-ice', chapter: 16 });
  });

  it('chapter 16: embers never stay unwatched beside pitch or candles; the shortest crossing takes seven moves (exhaustive)', () => {
    const r = atRiver();
    const LOADS = ['fire', 'pitch', 'candles'] as const;
    const pos = (s: AdventureState) => [...LOADS.map((l) => s.flags[`${l}-over`] ?? 0), s.flags['self-over'] ?? 0];
    const seen = new Map([[pos(r).join(''), 0]]);
    let front: AdventureState[] = [r];
    while (front.length > 0) {
      const next: AdventureState[] = [];
      for (const s of front)
        for (const a of available(c, s)) {
          if (a.a !== 'use' || !/^(walk|(fire|pitch|candles)-(near|far))$/.test(a.hs)) continue;
          const t = step(c, s, a).state;
          const [fire, pitch, candles, self] = pos(t) as [number, number, number, number];
          expect(self !== fire && (fire === pitch || fire === candles), JSON.stringify(pos(t))).toBe(false);
          const k = pos(t).join('');
          if (!seen.has(k)) {
            seen.set(k, (seen.get(pos(s).join('')) as number) + 1);
            next.push(t);
          }
        }
      front = next;
    }
    expect(seen.get('1111')).toBe(7);
    expect(CROSSING_WALK).toHaveLength(7);
    const over = play(CROSSING_WALK, r);
    expect(step(c, play(CROSSING_WALK.slice(0, -1), r), { a: 'use', hs: 'bank' }).state.scene).toBe('river-ice');
    expect(play([{ a: 'use', hs: 'bank' }], over).items).toEqual(expect.arrayContaining(['fire-pot', 'pitch', 'candles']));
  });

  it('the rime wolf cannot be beaten by trading blows, nor without the torch', () => {
    const w = atWolf();
    expect(w.scene).toBe('wolf-ice');
    // Unlit, a thrust finds nothing, even as the wolf lands.
    const bare = play(['turn-away', 'turn-away', 'step-aside', 'thrust'].map((move): Action => ({ a: 'fight', move })), w);
    expect(bare.flags['wolf-fear'] ?? 0).toBe(0);
    const lit = play(WOLF_WALK.slice(0, 2), w);
    const after = play(Array.from({ length: 16 }, (): Action => ({ a: 'fight', move: 'thrust' })), lit);
    expect(after.flags['wolf-gone'] ?? 0).toBe(0);
    expect(after.log).toContain('duel.wolf.lost');
    expect(play(WOLF_WALK, w).flags['wolf-gone']).toBe(1);
  });

  it('chapter 17: the plaque needs a light, each stake its footing; the door opens to wave, tower, key, and only to one who has measured', () => {
    const d = atDam();
    expect(last(d, { a: 'examine', hs: 'plaque' })).toBe('hs.dam-foot.plaque.examine.1');
    const crown = play(CHAPTER_17_WALK.slice(0, 3), d);
    expect(crown.clues).toContain('old-marks');
    const sight = (n: number): Action => ({ a: 'useItem', item: 'sighting-glass', hs: `stake-${n}` });
    expect([1, 2, 3].map((n) => step(c, crown, sight(n)).state.flags[`sight-${n}`] ?? 0)).toEqual([1, 0, 0]);
    const far = play([{ a: 'use', hs: 'stand' }], crown);
    expect([1, 2, 3].map((n) => step(c, far, sight(n)).state.flags[`sight-${n}`] ?? 0)).toEqual([0, 1, 1]);
    // Out of turn the signs spring out; pressed in order before the survey, the door is open, but you measure first.
    expect(play([{ a: 'use', hs: 'wave' }, { a: 'use', hs: 'key' }], d).flags['signs'] ?? 0).toBe(0);
    const signs: Action[] = ['wave', 'tower', 'key'].map((hs) => ({ a: 'use', hs }));
    expect(play([...signs, { a: 'use', hs: 'door' }], d)).toMatchObject({ scene: 'dam-foot', ended: null });
    expect(play(CHAPTER_17_WALK, d)).toMatchObject({ ended: null, scene: 'warm-gallery', chapter: 18 });
  });

  const inGallery = (): AdventureState => play(CHAPTER_17_WALK, atDam());
  const inWinding = (): AdventureState => play(CHAPTER_18_WALK, inGallery());
  const atIceWall = (): AdventureState => play(CHAPTER_19_WALK, inWinding());
  const inFirstHall = (): AdventureState => play(CHAPTER_20_WALK, atIceWall());
  /** Everything reachable by using the given hotspots only, with the fewest uses. */
  const reach = (from: AdventureState, use: RegExp, stop: (s: AdventureState) => boolean = () => false) => {
    const key = (s: AdventureState) => JSON.stringify([s.scene, s.flags, s.items]);
    const seen = new Map([[key(from), { s: from, n: 0 }]]);
    for (const { s, n } of seen.values()) {
      if (stop(s)) continue;
      for (const a of available(c, s)) {
        if (a.a !== 'use' || !use.test(a.hs)) continue;
        const t = step(c, s, a).state;
        if (!seen.has(key(t))) seen.set(key(t), { s: t, n: n + 1 });
      }
    }
    return [...seen.values()];
  };

  it('chapter 18: the proof comes along; only four measures melt the plug, seven moves at best, and a wrong pour costs nothing (exhaustive)', () => {
    const g = inGallery();
    expect(step(c, g, { a: 'use', hs: 'steps' }).state.scene).toBe('warm-gallery');
    const m = play(CHAPTER_18_WALK.slice(0, 4), g);
    expect([m.scene, m.items.includes('lead-seal')]).toEqual(['melt-chamber', true]);
    const all = reach(m, /^(tap-|great-|small-|drain|gate)/, (s) => s.flags['plug-open'] === 1);
    const open = all.filter(({ s }) => s.flags['plug-open'] === 1);
    expect(Math.min(...open.map((x) => x.n))).toBe(MEASURE_WALK.length);
    // Pulling the slide opens the plug exactly at four measures.
    for (const { s } of all.filter((x) => x.s.flags['plug-open'] !== 1)) expect(step(c, s, { a: 'use', hs: 'gate' }).state.flags['plug-open'] ?? 0).toBe(s.flags['great'] === 4 ? 1 : 0);
    // Water is neither made nor lost by pouring.
    const water = (s: AdventureState) => (s.flags['great'] ?? 0) + (s.flags['small'] ?? 0);
    for (const { s } of all) for (const hs of ['great-trough', 'small-trough']) expect(water(step(c, s, { a: 'use', hs }).state)).toBe(water(s));
  });

  it('chapter 19: no winch turns under the counterweight; the stair rises in six turns at best; the brake always leads back (exhaustive)', () => {
    const w = inWinding();
    const heights = (s: AdventureState) => [1, 2, 3].map((n) => s.flags[`stone-${n}`] ?? 0);
    expect(heights(w)).toEqual([...STAIR_START]);
    const all = reach(w, /^(winch-|weight|brake)/);
    const done = all.filter(({ s }) => heights(s).join() === STAIR_GOAL.join());
    expect(Math.min(...done.map((x) => x.n))).toBe(WINCH_WALK.length);
    for (const { s } of all) {
      const over = (s.flags['sweep'] ?? 0) + 1;
      expect(step(c, s, { a: 'use', hs: `winch-${over}` }).state.flags).toEqual(s.flags);
      expect(heights(step(c, s, { a: 'use', hs: 'brake' }).state)).toEqual([...STAIR_START]);
      expect(step(c, s, { a: 'use', hs: 'grille' }).state.scene).toBe(heights(s).join() === STAIR_GOAL.join() ? 'ice-wall' : 'winding-hall');
    }
  });

  it('chapter 20: only the candle’s order wakes the moments; the names are read through the magnifier before the way opens', () => {
    const w = atIceWall();
    const light = (hs: string): Action => ({ a: 'useItem', item: 'candles', hs });
    for (let n = 1; n < MOMENTS.length; n++) {
      const some = play(MOMENTS.slice(0, n).map(light), w);
      expect(some.flags['moments']).toBe(n);
      for (const hs of MOMENTS.slice(n + 1)) expect(play([light(hs)], some).flags['moments'] ?? 0).toBe(0);
      for (const hs of MOMENTS.slice(0, n)) expect(play([light(hs)], some).flags['moments']).toBe(n);
    }
    const awake = play(MOMENTS.map(light), w);
    expect(step(c, awake, { a: 'use', hs: 'way' }).state.scene).toBe('ice-wall');
    const topics = (s: AdventureState) => available(c, play([{ a: 'talk', hs: 'marit' }], s));
    expect(topics(awake)).not.toEqual(expect.arrayContaining([{ a: 'choose', option: 'names' }]));
    expect(topics(play([{ a: 'useItem', item: 'magnifier', hs: 'water' }], awake))).toEqual(expect.arrayContaining([{ a: 'choose', option: 'names' }]));
    expect(inFirstHall()).toMatchObject({ scene: 'first-hall', chapter: 21 });
  });

  it('chapter 21: the figure does the opposite of every step; the thin slab takes it in seven steps at best; meeting it only starts over (exhaustive)', () => {
    const hall = inFirstHall();
    expect(step(c, hall, { a: 'use', hs: 'floor-stair' }).state.scene).toBe('first-hall');
    const m = play(CHAPTER_21_WALK.slice(0, 4), hall);
    const at = (s: AdventureState, who: string) => [s.flags[`${who}-x`] ?? 0, s.flags[`${who}-y`] ?? 0];
    expect([m.scene, at(m, 'you'), at(m, 'it')]).toEqual(['mirror-ice', [...FLOOR.you], [...FLOOR.it]]);
    const all = reach(m, /^to-/, (s) => s.flags['mirror-gone'] === 1);
    expect(Math.min(...all.filter(({ s }) => s.flags['mirror-gone'] === 1).map((x) => x.n))).toBe(MIRROR_WALK.length);
    for (const { s } of all.filter((x) => x.s.flags['mirror-gone'] !== 1)) {
      expect(at(s, 'you')).not.toEqual(at(s, 'it'));
      for (const who of ['you', 'it']) expect(at(s, who)).not.toEqual([...FLOOR.pillar]);
      expect(at(s, 'it')).not.toEqual([...FLOOR.thin]);
      // Every step answers, and none leads into a dead end: from the start everything can be tried again.
      for (const hs of ['to-wave', 'to-key', 'to-wall', 'to-door']) expect(step(c, s, { a: 'use', hs }).out.ok).toBe(true);
      expect(at(play([{ a: 'use', hs: 'back' }, { a: 'use', hs: 'floor-stair' }], s), 'you')).toEqual([...FLOOR.you]);
    }
    expect(play(CHAPTER_21_WALK, hall)).toMatchObject({ ended: null, scene: 'lake-shore', chapter: 22 });
  });

  const atLake = (): AdventureState => play(CHAPTER_21_WALK, inFirstHall());
  const inYard = (): AdventureState => play(CHAPTER_22_WALK, atLake());
  const atMoot = (): AdventureState => play(CHAPTER_23_WALK, inYard());
  const atNight = (): AdventureState => play(CHAPTER_24_WALK, atMoot());
  const fight = (...moves: string[]): Action[] => moves.map((move) => ({ a: 'fight', move }));

  it('chapter 22: nobody passes with open ears; the candles become wax only here; hurrying on or telling all the time loses, and nothing is lost by it', () => {
    // At the dam the candles are still needed as candles: kneading them there changes nothing (else a dead end).
    const early = atDam();
    expect(play([{ a: 'combine', x: 'candles', y: 'fire-pot' }], early).items).toEqual(early.items);
    const l = atLake();
    expect(step(c, l, { a: 'use', hs: 'ledge' }).state.scene).toBe('lake-shore');
    const rock = play(CHAPTER_22_WALK.slice(0, 4), l);
    expect(rock).toMatchObject({ scene: 'singer-rock' });
    expect(step(c, rock, { a: 'use', hs: 'stair' }).state.scene).toBe('singer-rock');
    const hurried = play(fight(...Array.from({ length: 12 }, () => 'go-on')), rock);
    expect([hurried.flags['tide-crossed'] ?? 0, hurried.items.includes('ear-wax')]).toEqual([0, true]);
    expect(hurried.log).toContain('duel.tide.lost');
    // Halfway the wax comes out; the second phase is another fight with other moves.
    const half = play(fight('look-down', 'hold-rock', 'go-on', 'look-down', 'hold-rock', 'go-on'), rock);
    expect(half.items).not.toContain('ear-wax');
    expect(available(c, half)).toEqual(expect.arrayContaining(fight('tell', 'knock-twice', 'say-where')));
    const chatty = play(fight(...Array.from({ length: 16 }, () => 'tell')), half);
    expect([chatty.flags['singer-calm'] ?? 0, chatty.log.includes('duel.song.lost')]).toEqual([0, true]);
    expect(inYard()).toMatchObject({ scene: 'sled-yard', chapter: 23, clues: expect.arrayContaining(['brother-voice']) });
  });

  it('chapter 23: the moot is called with all three proofs, in whatever order they were found; the letter answers as season one ended', () => {
    const y = inYard();
    const lane: Action = { a: 'use', hs: 'lane' };
    for (let n = 0; n < CHAPTER_23_WALK.length - 2; n++) {
      const s = play(CHAPTER_23_WALK.slice(0, n), y);
      if (s.scene === 'sled-yard') expect(step(c, s, lane).state.scene, String(n)).toBe('sled-yard');
    }
    expect(last(y, { a: 'examine', hs: 'mail-sack' })).toBe('hs.sled-yard.mail-sack.examine.0');
    expect(last({ ...y, flags: { ...y.flags, choice: 2 } }, { a: 'examine', hs: 'mail-sack' })).toBe('hs.sled-yard.mail-sack.examine.1');
    expect(atMoot()).toMatchObject({ scene: 'moot-hall', chapter: 24 });
    expect(atMoot().items).toEqual(expect.arrayContaining(['lead-seal', 'magnifier']));
  });

  it('chapter 24: each claim yields to its own proof only; a wrong one costs nothing; the pen comes last', () => {
    const show = (id: string): Action => (id === 'lead-seal' ? { a: 'useItem', item: id, hs: 'assessor' } : { a: 'present', clue: id, hs: 'assessor' });
    let s = atMoot();
    for (let n = 0; n < PROOFS.length; n++) {
      expect(last(s, { a: 'talk', hs: 'assessor' })).toBe(`hs.moot-hall.assessor.talk.${n}`);
      expect(step(c, s, { a: 'use', hs: 'survey' }).state.scene).toBe('moot-hall');
      for (const id of PROOFS.filter((_, i) => i !== n)) expect(step(c, s, show(id)).state.flags['claim'] ?? 0, `${n}:${id}`).toBe(n);
      s = play([show(PROOFS[n] as string)], s);
      expect(s.flags['claim']).toBe(n + 1);
    }
    expect(play([{ a: 'use', hs: 'survey' }], s)).toMatchObject({ scene: 'night-square', chapter: 25 });
    // His next claim is part of the answer to the last one, word for word, so nobody has to ask again.
    for (const [l, t] of Object.entries(texts)) {
      expect(t['hs.moot-hall.assessor.clue.dam-moving.0'], l).toContain(t['hs.moot-hall.assessor.talk.1']);
      expect(t['hs.moot-hall.assessor.clue.guild-plan.0'], l).toContain(t['hs.moot-hall.assessor.talk.3']);
    }
  });

  it('chapter 25: of all 27 ways to send three people to three posts exactly one holds the night (exhaustive); both wheels wait for Marit Holm', () => {
    const n = atNight();
    const names = Object.keys(HELPERS) as (keyof typeof HELPERS)[];
    const ways = POSTS.flatMap((x) => POSTS.flatMap((y) => POSTS.map((z) => [x, y, z])));
    const good = ways.filter((w) => {
      const sent = play(names.flatMap((h, i): Action[] => [{ a: 'talk', hs: h }, { a: 'choose', option: w[i] as string }]), n);
      const lit = step(c, sent, { a: 'use', hs: 'lantern' }).state;
      if (lit.scene === 'night-square') expect(lit.flags).toEqual(sent.flags);
      return lit.scene === 'night-crown';
    });
    expect(good).toEqual([names.map((h) => HELPERS[h])]);
    expect(last(n, { a: 'use', hs: 'lantern' })).toBe('hs.night-square.lantern.use.1');
    const crown = play(CHAPTER_25_WALK.slice(0, CHAPTER_25_WALK.findIndex((a) => a.a === 'talk' && a.hs === 'marit')), n);
    for (const hs of ['winch-wheel', 'gate-wheel']) expect(step(c, crown, { a: 'use', hs }).state).toMatchObject({ scene: 'night-crown' });
    expect(play(CHAPTER_25_WALK, n)).toMatchObject({ scene: 'spring-square', chapter: 26, flags: { fate: 1 } });
  });

  it('chapter 26: both choices of both seasons end well, each with its own words; nobody leaves before the reason is on the wall', () => {
    expect(ADVENTURE_A.complete).toBe(true);
    const said = ([1, 2] as const).flatMap((choice) =>
      (['winch-wheel', 'gate-wheel'] as const).map((hs) => {
        const night = atNight();
        const spring = play([...CHAPTER_25_WALK.slice(0, -1), { a: 'use', hs }], { ...night, flags: { ...night.flags, choice } });
        expect(step(c, spring, { a: 'use', hs: 'track' }).state.scene).toBe('spring-square');
        const hut = play(CHAPTER_26_WALK.slice(0, 3), spring);
        expect(step(c, hut, { a: 'use', hs: 'door' }).state.ended).toBeNull();
        const board = last(spring, { a: 'examine', hs: 'board' });
        const end = play(CHAPTER_26_WALK, spring);
        return [board, last(hut, { a: 'useItem', item: 'chisel', hs: 'wall' }), end.ended].join(' ');
      })
    );
    expect(said).toEqual([
      'hs.spring-square.board.examine.0 hs.spring-hut.wall.item.chisel.1 kept-end',
      'hs.spring-square.board.examine.0 hs.spring-hut.wall.item.chisel.2 released-end',
      'hs.spring-square.board.examine.1 hs.spring-hut.wall.item.chisel.1 kept-end',
      'hs.spring-square.board.examine.1 hs.spring-hut.wall.item.chisel.2 released-end'
    ]);
  });
});
