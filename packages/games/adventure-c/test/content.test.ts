import { beforeAll, describe, expect, it } from 'vitest';
import { available, compile, initialState, step, stateHash, type Action, type AdventureState, type Catalogue } from '@wp/adventure-engine';
import { checkAdventure } from '@wp/adventure-engine/check';
import { SUPPORTED_LOCALES } from '@wp/localization';
import { CONTENT_LOADERS } from '../src/content';
import { LETTERS } from '../src/office';
import { SEES, SUSPECTS, VERSIONS } from '../src/copy';
import { PERMIT, RINGS, SAND } from '../src/papers';
import { FORGETTING, PEOPLE } from '../src/spa';
import { ADVENTURE_C } from '../src/structure';
import { EDGES, PLACES, SEEN_SIGNAL, SIGNALS, STOPS_FROM_TOP, stopOf } from '../src/train';
import { CHAPTER_1_WALK, CHAPTER_2_WALK, CHAPTER_3_WALK, CHAPTER_4_WALK, CHAPTER_5_WALK, CHAPTER_6_WALK, PEG_WALK, PERMIT_WALK, PORTER_WALK, PROLOGUE_WALK, STICK_WALK, TRAY_WALK, WALKTHROUGH } from './walkthrough';

const texts: Record<string, Catalogue> = {};
beforeAll(async () => {
  for (const l of SUPPORTED_LOCALES) texts[l] = await CONTENT_LOADERS[l]();
});
const PINNED_END_HASH = 414154563;

describe('Adventure C (prologue, chapters 1–6): content', () => {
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
  const on = (...parts: (readonly Action[])[]): AdventureState => play([...PROLOGUE_WALK, ...CHAPTER_1_WALK, ...CHAPTER_2_WALK, ...parts.flat()]);
  const until = (walk: readonly Action[], hs: string): readonly Action[] => walk.slice(0, walk.findIndex((a) => 'hs' in a && a.hs === hs) + 1);
  const inWagon = (): AdventureState => on(until(CHAPTER_3_WALK, 'carriage'));
  const inVan = (): AdventureState => on(CHAPTER_3_WALK);
  const inCabin = (): AdventureState => on(CHAPTER_3_WALK, CHAPTER_4_WALK);
  const inKitchen = (): AdventureState => on(CHAPTER_3_WALK, CHAPTER_4_WALK, CHAPTER_5_WALK);
  const go = (hs: string): Action => ({ a: 'use', hs });
  const inHall = (): AdventureState => play(CHAPTER_2_WALK.slice(0, CHAPTER_2_WALK.findIndex((a) => a.a === 'fight')), inWorkshop());

  it('passes the content checker in all 16 locales: completable, no dead ends, full coverage, complete texts', () => {
    const r = checkAdventure(ADVENTURE_C, { texts });
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
    expect(r.metrics.states).toBeLessThan(80_000);
    expect(r.metrics.shortestSolution).toBeLessThan(WALKTHROUGH.length);
  }, 120_000);

  it('the golden walkthrough reaches the ending (end state pinned)', () => {
    const end = play(WALKTHROUGH);
    expect(end).toMatchObject({ ended: 'marked-end', chapter: 7 });
    expect([...end.goalsDone].sort()).toEqual(ADVENTURE_C.goals.map((g) => g.id).sort());
    expect(stateHash(end)).toBe(PINNED_END_HASH);
    expect(JSON.stringify(end).length).toBeLessThan(24_000);
  });

  it('text budget (adventure-c.md § 4), and no direction a mirrored layout would contradict', () => {
    const en = Object.values(texts.en ?? {});
    expect(en.reduce((n, t) => n + t.split(/\s+/).length, 0)).toBeLessThan(2_300 * ADVENTURE_C.chapters.length);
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

  // ── Chapter 3 ─────────────────────────────────────────────────────────────────────────────────────

  it('chapter 3: on every minute of every round, being where the conductor goes next costs the round and nothing else (exhaustive)', () => {
    const doors = ['door-five', 'door-six', 'door-seven', 'door-eight', 'folding-seat', 'van-door'];
    const start = inWagon();
    const key = (s: AdventureState): string => JSON.stringify([s.flags['round'] ?? 0, s.flags['place'] ?? 0, [...s.items].sort(), [...s.clues].sort()]);
    const seen = new Map([[key(start), start]]);
    let caught = 0;
    let waited = 0;
    for (const s of seen.values()) {
      const round = s.flags['round'] ?? 0;
      for (const hs of doors) {
        const r = step(c, s, go(hs));
        const n = r.state;
        expect(n.scene).toBe('wagon');
        // Nothing is ever taken away, whatever happens.
        for (const i of s.items) expect(n.items, hs).toContain(i);
        for (const k of s.clues) expect(n.clues, hs).toContain(k);
        const now = n.flags['round'] ?? 0;
        expect([round, round + 1, 0], `${hs} at ${round}`).toContain(now);
        if (round > 0 && now === 0) {
          if ((n.flags['place'] ?? 0) === (s.flags['place'] ?? 0) && round === 5 && hs === `door-${PLACES[s.flags['place'] ?? 0]}`) waited++;
          else {
            caught++;
            expect(n.flags['place'] ?? 0, `${hs} at ${round}`).toBe(0);
          }
        }
        if (!seen.has(key(n))) seen.set(key(n), n);
      }
    }
    expect(caught).toBeGreaterThan(20);
    expect(waited).toBeGreaterThan(5);
    // The peg without the scissors, the van without the lady's half: never.
    for (const s of seen.values()) if (s.items.includes('peg')) expect(s.items).toContain('scissors');
    expect([...seen.values()].some((s) => s.items.includes('peg'))).toBe(true);
  });

  it('chapter 3: the walk behind the conductor takes the peg in one round; the lady wants it, and then the way to the van is open', () => {
    const s = play(PEG_WALK.slice(0, 4), inWagon());
    expect(s).toMatchObject({ flags: { round: 4 } });
    expect(s.items).toEqual(expect.arrayContaining(['scissors', 'peg']));
    expect(step(c, inWagon(), go('van-door')).state.scene).toBe('wagon');
    const paid = play(PEG_WALK.slice(4), s);
    expect(paid.items).toContain('first-half');
    expect(paid.items).not.toContain('peg');
    // He is on his way to the lamp: not now; from behind a door, once he has walked back: yes.
    expect(step(c, paid, go('van-door')).state.scene).toBe('wagon');
    expect(play([go('door-eight'), go('door-eight'), go('van-door')], paid).scene).toBe('van');
  });

  it('chapter 3: the board counts its pegs, and what the texts say of it is what the doors do', () => {
    const en = texts.en as Catalogue;
    expect(en['clue.round-order']).toMatch(/five, six, seven, eight, then the lamp/);
    expect(last(inWagon(), { a: 'examine', hs: 'folding-seat' })).toBe('hs.wagon.folding-seat.examine.0');
    expect(last(play(PEG_WALK.slice(0, 4), inWagon()), { a: 'examine', hs: 'folding-seat' })).toBe('hs.wagon.folding-seat.examine.1');
  });

  // ── Chapter 4 ─────────────────────────────────────────────────────────────────────────────────────

  it('chapter 4: no single answer beats the stick; each announced move has its own; a lost bout starts over with everything in hand', () => {
    const v = inVan();
    for (const move of ['open-umbrella', 'hop', 'stand-tall']) {
      const s = play(Array.from({ length: 12 }, (): Action => ({ a: 'fight', move })), v);
      expect(s.log, move).toContain('duel.stick.lost');
      expect([s.scene, s.items], move).toEqual([v.scene, v.items]);
    }
    expect(play(STICK_WALK, v).flags['stick-down']).toBe(1);
    expect(play(STICK_WALK.slice(0, 3), v).flags['stick-down'] ?? 0).toBe(0);
  });

  it('chapter 4: of three halves only the one with teeth is kept; the page read from below gives one place for the light', () => {
    const v = play(STICK_WALK, inVan());
    for (const e of EDGES) expect(step(c, v, { a: 'take', hs: `half-${e}` }).state.items.includes('second-half'), e).toBe(e === 'teeth');
    // The rule, once more, independent of the code: line n from the top on one half is line n from the bottom on the other.
    expect(SIGNALS.map(stopOf)).toEqual([...STOPS_FROM_TOP].reverse());
    expect(stopOf(SEEN_SIGNAL)).toBe('spa');
    // The reading without turning the half round leads to another label.
    expect(STOPS_FROM_TOP[SIGNALS.indexOf(SEEN_SIGNAL)]).toBe('ferry');
    const ready = play(CHAPTER_4_WALK.slice(0, -1), inVan());
    for (const stop of STOPS_FROM_TOP) {
      expect(step(c, v, go(`label-${stop}`)).state.scene, `${stop} too early`).toBe('van');
      expect(step(c, ready, go(`label-${stop}`)).state.scene, stop).toBe(stop === 'spa' ? 'bath-cabin' : 'van');
    }
    const en = texts.en as Catalogue;
    for (const k of ['clue.two-halves', 'hs.van.open-book.examine.0']) expect(en[k], k).toContain(SIGNALS.map((x) => x.replaceAll('-', ' ')).join('; '));
    expect(en['clue.light-signal']).toContain(SEEN_SIGNAL.replaceAll('-', ', '));
    for (const k of ['clue.two-halves', 'hs.van.open-book.examine.0']) expect(en[k], k).toMatch(/salt works[,;] ferry house[,;] spa[,;] customs house/);
  });

  it('chapter 4: nobody leaves the train without knowing who paid the gentleman (needed in chapter 5)', () => {
    const silent = play(CHAPTER_4_WALK.filter((a) => a.a !== 'talk' && a.a !== 'choose').slice(0, -1), inVan());
    expect(last(silent, go('label-spa'))).toBe('hs.van.label-spa.use.1');
    expect(play([{ a: 'talk', hs: 'gentleman' }, { a: 'choose', option: 'orders' }, { a: 'choose', option: 'bye' }, go('label-spa')], silent).scene).toBe('bath-cabin');
  });

  // ── Chapter 5 ─────────────────────────────────────────────────────────────────────────────────────

  it('chapter 5: whoever knows you as somebody else ends the day, and only the day (exhaustive over covers, times and rooms)', () => {
    const start = play([go('trunk')], inCabin());
    const moves = ['screen', 'couch', 'to-pump', 'to-music'];
    const key = (s: AdventureState): string => JSON.stringify([s.scene, s.flags['guest-cover'] ?? 0, s.flags['noon'] ?? 0, ...PEOPLE.map((p) => s.flags[`known-${p}`] ?? 0)]);
    const seen = new Map([[key(start), start]]);
    let recognised = 0;
    for (const s of seen.values()) {
      if (s.scene !== 'bath-cabin') {
        const n = play([go(s.scene === 'pump-room' ? 'out-pump' : 'out-music')], s);
        if (!seen.has(key(n))) seen.set(key(n), n);
        continue;
      }
      for (const hs of moves) {
        const n = step(c, s, go(hs)).state;
        expect(n.items).toEqual(s.items);
        const cover = (s.flags['guest-cover'] ?? 0) > 0 ? 2 : 1;
        if (hs === 'to-pump' || hs === 'to-music') {
          const noon = (s.flags['noon'] ?? 0) > 0;
          const people = hs === 'to-pump' ? ['attendant', ...(noon ? [] : ['consul'])] : ['pianist', ...(noon ? ['consul'] : [])];
          const clash = people.some((p) => ![0, cover].includes(s.flags[`known-${p}`] ?? 0));
          expect(n.scene === 'bath-cabin', `${hs} ${key(s)}`).toBe(clash);
          if (clash) {
            recognised++;
            expect([n.flags['noon'] ?? 0, ...PEOPLE.map((p) => n.flags[`known-${p}`] ?? 0)]).toEqual([0, 0, 0, 0]);
          } else for (const p of people) expect(n.flags[`known-${p}`]).toBe(cover);
        }
        if (!seen.has(key(n))) seen.set(key(n), n);
      }
    }
    expect(recognised).toBeGreaterThan(4);
  });

  it('chapter 5: only the third spring frees the letter; the consul who met the guest in the morning does not let the tuner in', () => {
    const cut = CHAPTER_5_WALK.findIndex((a) => a.a === 'use' && a.hs === 'spring-three');
    const atSprings = play(CHAPTER_5_WALK.slice(0, cut), inCabin());
    ['one', 'two', 'three'].forEach((n, i) => {
      const s = play([go(`spring-${n}`), go('out-pump'), go('screen'), go('to-music'), { a: 'useItem', item: 'glass', hs: 'spa-piano' }], atSprings);
      expect(s.items.includes('consul-letter'), n).toBe(i + 1 === FORGETTING);
      expect(s.items.includes('glass'), n).toBe(i + 1 !== FORGETTING);
    });
    // The trap: water in the morning, piano in the afternoon.
    const trap = play([go('trunk'), go('screen'), go('to-pump'), { a: 'talk', hs: 'attendant' }, go('spring-three'), go('out-pump'), go('couch'), go('screen'), go('to-music')], inCabin());
    expect(trap).toMatchObject({ scene: 'bath-cabin' });
    expect(trap.log.at(-1)).toBe('hs.bath-cabin.to-music.use.1');
    expect(trap.items).toContain('glass');
    // The brochure's promise: after a night's sleep the same plan works.
    expect(play([go('couch'), go('to-music'), { a: 'talk', hs: 'pianist' }, { a: 'useItem', item: 'glass', hs: 'spa-piano' }], trap).items).toContain('consul-letter');
  });

  // ── Chapter 6 ─────────────────────────────────────────────────────────────────────────────────────

  it('chapter 6: of 27 ways to fill the trays exactly one proves anything (exhaustive), and the messenger says what is wrong with the others', () => {
    const asked = play(CHAPTER_6_WALK.slice(0, CHAPTER_6_WALK.findIndex((a) => a.a === 'use' && a.hs === 'tray-registrar')), inKitchen());
    const option = (n: readonly number[]): string => {
      const s = play([...SUSPECTS.flatMap((p, i) => Array.from({ length: n[i] as number }, () => go(`tray-${p}`))), go('to-kitchen'), { a: 'talk', hs: 'kitchen-messenger' }], asked);
      const sends = available(c, s).flatMap((a) => (a.a === 'choose' && a.option.startsWith('send') ? [a.option] : []));
      expect(sends, String(n)).toHaveLength(1);
      return sends[0] as string;
    };
    const good: string[] = [];
    for (let a = 0; a < 4; a++)
      for (let b = 0; b < 4; b++)
        for (let d = 0; d < 4; d++) {
          const n = [a, b, d];
          const v = n.map((x) => VERSIONS[x] as string);
          const want = n.includes(0) ? 'send-missing' : new Set(n).size < 3 ? 'send-same' : SUSPECTS.some((p, i) => (SEES[p] as readonly string[]).includes(v[i] as string)) ? 'send-seen' : 'send';
          expect(option(n), v.join()).toBe(want);
          if (want === 'send') good.push(v.join());
        }
    expect(good).toEqual(['palms,stars,pier']);
    // All four lines read the same in every language: the player cannot tell from the menu whether the trays are right.
    for (const [l, t] of Object.entries(texts)) expect(new Set(['send-missing', 'send-same', 'send-seen', 'send'].map((o) => t[`dlg.three-pipes.hello.${o}`])).size, l).toBe(1);
  });

  it('chapter 6: the sentence that comes back is the one from the director’s tray', () => {
    const s = play(TRAY_WALK, play([{ a: 'talk', hs: 'kitchen-messenger' }, { a: 'choose', option: 'leak' }, { a: 'choose', option: 'bye' }, go('to-corridor')], inKitchen()));
    expect(VERSIONS[s.flags['tray-director'] as number]).toBe('pier');
    const en = texts.en as Catalogue;
    expect(en['hs.tea-kitchen.evening-letter.examine.0']).toContain('On Sunday Nobody will be at the pier');
    expect(en['hs.long-corridor.tray-director.examine.1']).toContain('On Sunday Nobody will be at the pier');
  });
});
