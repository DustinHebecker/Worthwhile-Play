import { beforeAll, describe, expect, it } from 'vitest';
import { available, compile, initialState, step, stateHash, type Action, type AdventureState, type Catalogue } from '@wp/adventure-engine';
import { checkAdventure } from '@wp/adventure-engine/check';
import { SUPPORTED_LOCALES } from '@wp/localization';
import { CONTENT_LOADERS } from '../src/content';
import { LETTERS } from '../src/office';
import { PERMIT, RINGS, SAND } from '../src/papers';
import { ADVENTURE_C } from '../src/structure';
import { CHAPTER_1_WALK, CHAPTER_2_WALK, PERMIT_WALK, PORTER_WALK, PROLOGUE_WALK, WALKTHROUGH } from './walkthrough';

const texts: Record<string, Catalogue> = {};
beforeAll(async () => {
  for (const l of SUPPORTED_LOCALES) texts[l] = await CONTENT_LOADERS[l]();
});
const PINNED_END_HASH = 2047071301;

describe('Adventure C (prologue, chapters 1–2): content', () => {
  const c = compile(ADVENTURE_C);
  const play = (actions: readonly Action[], from: AdventureState = initialState(c, 1)): AdventureState =>
    actions.reduce((s, a) => {
      const r = step(c, s, a);
      expect(r.out.ok, JSON.stringify(a)).toBe(true);
      return r.state;
    }, from);
  const last = (s: AdventureState, a: Action): string | undefined => step(c, s, a).state.log.at(-1);
  const inRegistry = (): AdventureState => play(PROLOGUE_WALK);
  const inWorkshop = (): AdventureState => play(CHAPTER_1_WALK, inRegistry());
  const inHall = (): AdventureState => play(CHAPTER_2_WALK.slice(0, CHAPTER_2_WALK.findIndex((a) => a.a === 'fight')), inWorkshop());

  it('passes the content checker in all 16 locales: completable, no dead ends, full coverage, complete texts', () => {
    const r = checkAdventure(ADVENTURE_C, { texts });
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
    expect(r.metrics.states).toBeLessThan(5_000);
    expect(r.metrics.shortestSolution).toBeLessThan(WALKTHROUGH.length);
  }, 60_000);

  it('the golden walkthrough reaches the ending (end state pinned)', () => {
    const end = play(WALKTHROUGH);
    expect(end).toMatchObject({ ended: 'ticket-end', chapter: 3 });
    expect([...end.goalsDone].sort()).toEqual(ADVENTURE_C.goals.map((g) => g.id).sort());
    expect(stateHash(end)).toBe(PINNED_END_HASH);
    expect(JSON.stringify(end).length).toBeLessThan(12_000);
  });

  it('text budget (adventure-c.md § 4), and no direction a mirrored layout would contradict', () => {
    const en = Object.values(texts.en ?? {});
    expect(en.reduce((n, t) => n + t.split(/\s+/).length, 0)).toBeLessThan(2_000 * ADVENTURE_C.chapters.length);
    for (const t of en) expect(t).not.toMatch(/\b(left|right)\b/i);
    for (const t of Object.values(texts.de ?? {})) expect(t).not.toMatch(/\b(links|rechts)\b/i);
  });

  it('prologue: each letter goes into one pigeonhole only; the messenger waits for all three, the hatch for a question', () => {
    const start = play(PROLOGUE_WALK.slice(0, 7));
    for (const [item, home] of Object.entries(LETTERS))
      for (const hs of ['hole-harbour', 'hole-hill', 'hole-station']) expect(step(c, start, { a: 'useItem', item, hs }).state.used.includes(item), `${item} ${hs}`).toBe(hs === home);
    expect(step(c, start, { a: 'talk', hs: 'messenger' }).state.items).not.toContain('letter-nobody');
    expect(step(c, start, { a: 'use', hs: 'hatch' }).state.scene).toBe('sorting-room');
    expect(inRegistry()).toMatchObject({ scene: 'registry', chapter: 1 });
  });

  it('chapter 1: nobody climbs the stair without the truth; the honest slip proves nothing', () => {
    const r = inRegistry();
    const cut = CHAPTER_1_WALK.findIndex((a) => a.a === 'use' && a.hs === 'stair');
    for (let n = 0; n < cut; n++) {
      const s = play(CHAPTER_1_WALK.slice(0, n), r);
      if (!s.dialogue) expect(step(c, s, { a: 'use', hs: 'stair' }).state.scene, String(n)).toBe('registry');
    }
    const clues = play([{ a: 'examine', hs: 'slip-gloves' }], r).clues;
    expect(clues).toEqual(r.clues);
    // The director is told once; after that she only knits.
    const told = play(CHAPTER_1_WALK.slice(0, -1), r);
    expect(last(told, { a: 'talk', hs: 'director' })).toBe('hs.director-room.director.talk.1');
    expect(told.items).not.toContain('letter-nobody');
  });

  it('chapter 2: of 27 settings of the press exactly one makes a permit (exhaustive), by the old pattern and this year’s change', () => {
    const w = inWorkshop();
    const good: string[] = [];
    for (let t = 0; t < 3; t++)
      for (let m = 0; m < 3; m++)
        for (let b = 0; b < 3; b++) {
          const set = play([...Array.from({ length: t }, () => 'ring-top'), ...Array.from({ length: m }, () => 'ring-middle'), ...Array.from({ length: b }, () => 'ring-bottom')].map((hs): Action => ({ a: 'use', hs })), w);
          if (step(c, set, { a: 'use', hs: 'press' }).state.items.includes('permit')) good.push([RINGS.top[t], RINGS.middle[m], RINGS.bottom[b]].join());
        }
    expect(good).toEqual([Object.values(PERMIT).join()]);
    expect(last(play(PERMIT_WALK, w), { a: 'use', hs: 'press' })).toBe('hs.stamp-room.press.use.0');
  });

  it('chapter 2: only the fork that draws the string’s lines is given, and only then does the old tuner talk about the piano', () => {
    const y = play([{ a: 'use', hs: 'street' }], inWorkshop());
    const topics = (s: AdventureState) => available(c, play([{ a: 'talk', hs: 'old-tuner' }], s)).flatMap((a) => (a.a === 'choose' ? [a.option] : []));
    for (const f of ['short', 'middle', 'long'] as const) {
      const s = play([{ a: 'take', hs: `fork-${f}` }], y);
      expect(s.items.includes('tuning-fork')).toBe(SAND[f] === SAND.string);
      expect(topics(s).includes('piano')).toBe(SAND[f] === SAND.string);
    }
    // The numbers in the texts are the numbers in the structure.
    const en = texts.en as Catalogue;
    const word = { 3: 'three', 4: 'four', 6: 'six' } as const;
    for (const f of ['short', 'middle', 'long'] as const) expect(en[`hs.tuner-yard.fork-${f}.use.0`]).toContain(`${word[SAND[f]]} `);
    expect(en['clue.sand-lines']).toContain('four');
    // Without paper, knowledge or shoes the gateway says what is missing.
    expect(last(y, { a: 'use', hs: 'gate' })).toBe('hs.tuner-yard.gate.use.0');
  });

  it('chapter 2: the porter believes only the answer to what he asks; wrong ones end at the revolving door, and nothing is lost', () => {
    const h = inHall();
    expect(h.flags['tuner-cover']).toBe(1);
    const answers = ['show-permit', 'lift-foot', 'name-key'];
    // Any one answer repeated for ever never convinces him.
    for (const move of [...answers, 'praise-cap']) {
      const s = play(Array.from({ length: 9 }, (): Action => ({ a: 'fight', move })), h);
      expect(s.flags['porter-passed'] ?? 0, move).toBe(0);
      expect(s.log).toContain('duel.porter.lost');
      expect([s.scene, s.items]).toEqual([h.scene, h.items]);
    }
    expect(step(c, h, { a: 'use', hs: 'piano' }).state.items).not.toContain('night-ticket');
    expect(play(PORTER_WALK, h).flags['porter-passed']).toBe(1);
    expect(step(c, play(PORTER_WALK, h), { a: 'use', hs: 'revolving-door' }).state.ended).toBeNull();
  });
});
