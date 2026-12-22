import { beforeAll, describe, expect, it } from 'vitest';
import { available, compile, initialState, step, stateHash, type Action, type AdventureState, type Catalogue } from '@wp/adventure-engine';
import { checkAdventure } from '@wp/adventure-engine/check';
import { SUPPORTED_LOCALES } from '@wp/localization';
import { CONTENT_LOADERS } from '../src/content';
import { ADVENTURE_A } from '../src/structure';
import { NORTH } from '../src/north';
import { CHAPTER_14_WALK, CHAPTER_15_WALK, CHAPTER_16_WALK, CHAPTER_17_WALK, CROSSING_WALK, NORTH_WALK, WALKTHROUGH, WOLF_WALK } from './walkthrough';

const texts: Record<string, Catalogue> = {};
beforeAll(async () => {
  for (const l of SUPPORTED_LOCALES) texts[l] = await CONTENT_LOADERS[l]();
});

const PINNED_END_HASH = 2899027979;

describe('Adventure A (prologue, chapters 1–17): content', () => {
  it('passes the content checker in all 16 locales: completable, no dead ends, full coverage, complete texts', () => {
    const r = checkAdventure(ADVENTURE_A, { texts });
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
    // The golden walkthrough reads the keepers' plan in chapter 2 and looks and asks more in the second season; the
    // shortest solution skips that.
    expect(r.metrics.shortestSolution).toBeLessThan(WALKTHROUGH.length);
    // Both ways the first season can end lead on; its choice doubles the second season's states (≈ 35 000 in all).
    expect(r.metrics.states).toBeLessThan(60_000);
    // Its own budget: a whole-adventure checker run is several times slower on a loaded CI runner than locally.
  }, 120_000);

  it('the golden walkthrough reaches the ending (end state pinned)', () => {
    const c = compile(ADVENTURE_A);
    const end = WALKTHROUGH.reduce((s, a) => {
      const r = step(c, s, a);
      expect(r.out.ok, JSON.stringify(a)).toBe(true);
      return r.state;
    }, initialState(c, 1));
    expect(end.ended).toBe('dam-end');
    expect(end.chapter).toBe(18);
    // Every goal of the adventure so far is done by the golden walkthrough.
    expect([...end.goalsDone].sort()).toEqual(ADVENTURE_A.goals.map((g) => g.id).sort());
    // Pinned: a change of this number means the content or the engine changed the walkthrough's outcome.
    expect(stateHash(end)).toBe(PINNED_END_HASH);
    // Design § 5.1: a save of Adventure A stays within 12 kB, even at the very end of the second season so far.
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
    const north = new Set(NORTH.scenes.map((sc) => sc.id));
    const ids = new Set([...NORTH.items, ...NORTH.clues, ...NORTH.goals, ...NORTH.dialogues, ...NORTH.duels, ...NORTH.chapters, ...NORTH.endings].map((x) => x.id));
    const isNorth = (k: string): boolean => {
      const [kind, id, second] = k.split('.') as [string, string, string | undefined];
      return kind === 'scene' || kind === 'hs' ? north.has(id) : ids.has(id) || ((kind === 'combo' || kind === 'deduce') && second !== undefined && ids.has(second));
    };
    const words = (keep: (k: string) => boolean) => Object.entries(texts.en ?? {}).reduce((n, [k, t]) => n + (keep(k) ? t.split(/\s+/).length : 0), 0);
    expect(words((k) => !isNorth(k))).toBeLessThan(18_000);
    expect(words(isNorth)).toBeGreaterThan(4_500);
    expect(words(isNorth)).toBeLessThan(1_450 * NORTH.chapters.length);
  });

  it('has no text that names a direction a mirrored layout would contradict', () => {
    for (const t of Object.values(texts.en ?? {})) expect(t).not.toMatch(/\b(left|right)\b/i);
  });

  // ── The second season (chapters 14–17) ──────────────────────────────────────────────────────────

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
    expect(play(CHAPTER_17_WALK, d)).toMatchObject({ ended: 'dam-end', chapter: 18 });
    expect(ADVENTURE_A.complete).toBeUndefined();
  });
});
