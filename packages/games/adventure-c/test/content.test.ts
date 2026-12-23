import { beforeAll, describe, expect, it } from 'vitest';
import { available, compile, initialState, stageMinWidth, step, stateHash, type Action, type AdventureState, type Catalogue } from '@wp/adventure-engine';
import { checkAdventure } from '@wp/adventure-engine/check';
import { SUPPORTED_LOCALES } from '@wp/localization';
import { CONTENT_LOADERS } from '../src/content';
import { LETTERS } from '../src/office';
import { COVERS } from '../src/ball';
import { SHEETS, SOLUTION, TURNS } from '../src/night';
import { HALVES, PAPERS_ON_TABLE } from '../src/table';
import { ANSWERS, FITS, QUESTIONS, type Answer } from '../src/watch';
import { CARDS, type Card } from '../src/cards';
import { CHART, COAST_SHAPES, ISLANDS, lineAt, lineOf, oneNotchOn, SENDER, type Line, type Spot } from '../src/coast';
import { SEES, SUSPECTS, VERSIONS } from '../src/copy';
import { PERMIT, RINGS, SAND } from '../src/papers';
import { FORGETTING, PEOPLE } from '../src/spa';
import { ADVENTURE_C } from '../src/structure';
import { HE_STARTS, HIS_PLACES, PLACES } from '../src/town';
import { EDGES, PLACES as TRAIN_PLACES, SEEN_SIGNAL, SIGNALS, STOPS_FROM_TOP, stopOf } from '../src/train';
import { CHAPTER_11_WALK, CHAPTER_12_WALK, CHAPTER_13_WALK, FORM_WALK, LAMP_WALK, ROUND_WALKS, STAYS, WINDOWS_WALK, CHAPTER_1_WALK, CHAPTER_2_WALK, CHAPTER_3_WALK, CHAPTER_4_WALK, CHAPTER_5_WALK, CARDS_WALK, CHAPTER_6_WALK, CHASE_WALK, DARK_WALK, PEG_WALK, PERMIT_WALK, PORTER_WALK, PROLOGUE_WALK, SHOES_WALK, STICK_WALK, through, TRAY_WALK, WALKTHROUGH } from './walkthrough';

const texts: Record<string, Catalogue> = {};
beforeAll(async () => {
  for (const l of SUPPORTED_LOCALES) texts[l] = await CONTENT_LOADERS[l]();
});
const PINNED_END_HASH = 2391823909;

describe('Adventure C (prologue, chapters 1–13): content', () => {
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
    expect(r.metrics.states).toBeLessThan(20_000);
    expect(r.metrics.shortestSolution).toBeLessThan(WALKTHROUGH.length);
  }, 120_000);

  it('the golden walkthrough reaches the ending (end state pinned)', () => {
    const end = play(WALKTHROUGH);
    expect(end).toMatchObject({ ended: 'nobody-retires', chapter: 14 });
    expect([...end.goalsDone].sort()).toEqual(ADVENTURE_C.goals.map((g) => g.id).sort());
    expect(stateHash(end)).toBe(PINNED_END_HASH);
    expect(JSON.stringify(end).length).toBeLessThan(48_000);
  });

  it('text budget (adventure-c.md § 4), and no direction a mirrored layout would contradict', () => {
    const en = Object.values(texts.en ?? {});
    expect(en.reduce((n, t) => n + t.split(/\s+/).length, 0)).toBeLessThan(2_650 * ADVENTURE_C.chapters.length);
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
          if ((n.flags['place'] ?? 0) === (s.flags['place'] ?? 0) && round === 5 && hs === `door-${TRAIN_PLACES[s.flags['place'] ?? 0]}`) waited++;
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

  it('chapter 6: without all three answers about Sunday the slips stay where they are', () => {
    const s = play([{ a: 'talk', hs: 'kitchen-messenger' }, { a: 'choose', option: 'leak' }, { a: 'choose', option: 'bye' }, go('to-corridor'), { a: 'talk', hs: 'sunday-registrar' }, ...TRAY_WALK, go('to-kitchen'), { a: 'talk', hs: 'kitchen-messenger' }], inKitchen());
    expect(available(c, s).flatMap((a) => (a.a === 'choose' && a.option.startsWith('send') ? [a.option] : []))).toEqual(['send-unasked']);
  });

  // ── Chapter 7 ─────────────────────────────────────────────────────────────────────────────────────

  it('chapter 7: the whole plan (exhaustive): no position is lost, he comes only to six places, and the hut alone is not enough', () => {
    const start = play(through(6));
    const pos = (s: AdventureState): string => `${PLACES[s.flags['walk-self'] ?? 0]}/${PLACES[s.flags['walk-foe'] ?? 0]}`;
    expect(pos(start)).toBe(`post/${HE_STARTS}`);
    const seen = new Map([[pos(start), { s: start, d: 0 }]]);
    const his = new Set<string>();
    let turned = 0;
    let empty = 0;
    for (const { s, d } of seen.values()) {
      his.add(PLACES[s.flags['walk-foe'] ?? 0] as string);
      const talk = step(c, s, { a: 'talk', hs: 'bridge-keeper' });
      expect(talk.out.ok, pos(s)).toBe(pos(s).startsWith('hut/'));
      if (talk.out.ok) {
        if (talk.state.scene === 'kiosk') turned++;
        else empty++;
        expect(talk.state.scene === 'kiosk').toBe(pos(s) === 'hut/swing');
      }
      for (const p of PLACES) {
        const n = step(c, s, go(`to-${p}`)).state;
        // You never end up where he stands, and he never comes closer than two streets by himself.
        expect(n.flags['walk-self'] ?? 0).not.toBe(n.flags['walk-foe'] ?? 0);
        if (!seen.has(pos(n))) seen.set(pos(n), { s: n, d: d + 1 });
      }
    }
    expect([seen.size, turned, empty]).toEqual([34, 1, 2]);
    expect([...his].sort()).toEqual([...HIS_PLACES].sort());
    // The shortest way is the one in the third hint, and it needs both bridges: he over the stone one, you over the other.
    expect(seen.get('hut/swing')?.d).toBe(CHASE_WALK.length - 1);
    expect(play(CHASE_WALK, start).scene).toBe('kiosk');
  });

  // ── Chapter 8 ─────────────────────────────────────────────────────────────────────────────────────

  it('chapter 8: the chart, computed anew: two true lines meet in one island only, the lightship is one notch out for horn and stranger alike', () => {
    expect(lineOf('station', SENDER)).toBe('northeast-southwest');
    expect(lineOf('lighthouse', SENDER)).toBe('north-south');
    const on = (post: Spot, l: string | undefined) => ISLANDS.filter((i) => lineOf(post, i) === l);
    const [a, b] = [on('station', 'northeast-southwest'), on('lighthouse', 'north-south')];
    expect(a.filter((i) => b.includes(i))).toEqual([SENDER]);
    // What the lightship reports, and what each pair of lines would then mean.
    const reported = (p: Spot) => oneNotchOn(lineOf('lightship', p) as Line);
    expect([reported('horn'), reported(SENDER)]).toEqual(['west-east', 'northwest-southeast']);
    const ship = on('lightship', reported(SENDER));
    expect([a.filter((i) => ship.includes(i)), b.filter((i) => ship.includes(i))]).toEqual([['chapel'], ['seal-rock']]);
    // The three posts read true, all lines meet in the ice house.
    expect(on('lightship', lineOf('lightship', SENDER))).toContain(SENDER);
    const en = texts.en as Catalogue;
    const words = (l: string) => l.replace('northeast', 'north-east').replace('northwest', 'north-west').replace('southwest', 'south-west').replace('southeast', 'south-east').replace(/^(north|west|north-east|north-west)-(south|east|south-west|south-east)$/, '$1 to $2');
    expect(en['clue.lightship-report']).toBe(`The lightship reports. Harbour horn: line ${words('west-east')}. Stranger: line ${words('northwest-southeast')}.`);
    // Every direction on the chart is what the squares say.
    const point = (from: Spot, to: Spot): string => {
      const [dx, dy] = [CHART[to][0] - CHART[from][0], CHART[to][1] - CHART[from][1]];
      const names = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
      const turn = ((Math.atan2(dx, dy) * 4) / Math.PI + 8) % 8;
      const n = Math.round(turn);
      if (Math.abs(turn - n) < 1e-9) return `to the ${names[n % 8]}`;
      const [x, y] = [names[Math.floor(turn)] as string, names[Math.ceil(turn) % 8] as string];
      return `between ${[x, y].sort((p, q) => p.length - q.length).join(' and ')}`;
    };
    for (const i of ISLANDS) expect(en[`hs.sea-chart.isle-${i}.examine.0`], i).toBe(`From the cable station it lies ${point('station', i)}, from the lighthouse ${point('lighthouse', i)}, from the lightship ${point('lightship', i)}.`);
    expect(en['hs.sea-chart.chart-horn.examine.0']).toContain(`From the cable station it lies ${point('station', 'horn')}, from the lighthouse ${point('lighthouse', 'horn')}, from the lightship ${point('lightship', 'horn')}.`);
    // The islands lie in the picture as on the chart.
    const mid = (i: string) => { const r = (COAST_SHAPES['sea-chart'] as Record<string, { x: number; y: number; w: number; h: number }>)[i]!; return [r.x + r.w / 2, r.y + r.h / 2]; };
    for (const i of ISLANDS) for (const j of ISLANDS) if (i !== j) expect([Math.sign(mid(`isle-${i}`)[0]! - mid(`isle-${j}`)[0]!), Math.sign(mid(`isle-${j}`)[1]! - mid(`isle-${i}`)[1]!)], `${i} ${j}`).toEqual([Math.sign(CHART[i][0] - CHART[j][0]), Math.sign(CHART[i][1] - CHART[j][1])]);
  });

  it('chapter 8: a loop is silent at one notch of four, and says so there; the boat needs both lines, the lie and the cap', () => {
    const st = play(through(7));
    const en = texts.en as Catalogue;
    for (const [id, scene, clue, from] of [['a', 'cable-station', 'line-station', 'station'], ['b', 'lighthouse-room', 'line-lighthouse', 'lighthouse']] as const) {
      let s = id === 'a' ? st : play([go('to-lighthouse')], st);
      for (let n = 0; n < 4; n++) {
        const key = `hs.${scene}.loop-${id}.use.${n}`;
        const here = lineAt(id, (n + 1) % 4);
        s = play([go(`loop-${id}`)], s);
        expect(s.log.at(-1)).toBe(key);
        expect(/Silence\./.test(en[key] as string), key).toBe(here === lineOf(from, SENDER));
        expect(s.clues.includes(clue), key).toBe(n >= 2);
        expect(en[key]).toContain({ 'north-south': 'north to south', 'northeast-southwest': 'north-east to south-west', 'west-east': 'west to east', 'northwest-southeast': 'north-west to south-east' }[here]);
      }
    }
    const walk = through(8).slice(through(7).length);
    const boat = walk.findIndex((a) => a.a === 'use' && a.hs === 'isle-ice-house');
    for (let n = 0; n < boat; n++) {
      const s = play(walk.slice(0, n), st);
      if (s.scene === 'sea-chart') for (const i of ISLANDS) expect(step(c, s, go(`isle-${i}`)).state.scene, `${n} ${i}`).toBe('sea-chart');
    }
    const ready = play(walk.slice(0, boat), st);
    for (const i of ISLANDS) expect(step(c, ready, go(`isle-${i}`)).state.scene, i).toBe(i === SENDER ? 'ice-house' : 'sea-chart');
  });

  // ── Chapter 9 ─────────────────────────────────────────────────────────────────────────────────────

  it('chapter 9: the card game against an independent referee (exhaustive over what she can believe)', () => {
    const table = play([go('saloon-door')], play(through(8)));
    const beats = (x: Card, y: Card): boolean => ({ king: 'knave', knave: 'nobody', nobody: 'king' })[x] === y;
    const en = texts.en as Catalogue;
    const name = { king: 'the King', knave: 'the Knave', nobody: 'Nobody' } as const;
    const key = (s: AdventureState): string => [s.flags['sighing'] ?? 0, s.flags['sigh-means'] ?? 0, s.flags['sigh-sure'] ?? 0].join();
    const seen = new Map([[key(table), table]]);
    let won = 0;
    for (const s of seen.values()) {
      const believed = CARDS[(s.flags['sigh-means'] ?? 0) - 1];
      const sigh = (s.flags['sighing'] ?? 0) > 0;
      const sure = (s.flags['sigh-sure'] ?? 0) > 0;
      for (const card of CARDS) {
        const n = step(c, s, go(`card-${card}`)).state;
        // With a straight face, or before she has seen a sigh, she plays the King; else what beats the card she expects.
        const hers: Card = sigh && believed ? (CARDS.find((x) => beats(x, believed)) as Card) : 'king';
        const line = en[n.log.at(-1) as string] as string;
        const wins = beats(card, hers);
        if (sigh && sure && wins) {
          won++;
          expect(n.items).toEqual(expect.arrayContaining(['invitation', 'opera-cloak']));
          expect(line.toLowerCase()).toContain(`lays ${name[hers].toLowerCase()}, against ${name[believed as Card].toLowerCase()}`);
          continue;
        }
        expect(n.items, `${key(s)} ${card}`).toEqual(s.items);
        expect(line, `${key(s)} ${card}`).toContain(`lay ${name[card]}`);
        expect(line, `${key(s)} ${card}`).toContain(`lays ${name[hers]}`);
        expect(/ too\b|A draw/.test(line), line).toBe(card === hers);
        expect(/One button for her|one button for her|reliable as a clock/.test(line), line).toBe(beats(hers, card));
        // What she learns: only from a sigh; the same card twice makes her sure.
        expect([n.flags['sigh-means'] ?? 0, n.flags['sigh-sure'] ?? 0], `${key(s)} ${card}`).toEqual(sigh ? [CARDS.indexOf(card) + 1, believed === card ? 1 : 0] : [s.flags['sigh-means'] ?? 0, s.flags['sigh-sure'] ?? 0]);
        if (!seen.has(key(n))) seen.set(key(n), n);
      }
      const f = step(c, s, go('face')).state;
      if (!seen.has(key(f))) seen.set(key(f), f);
    }
    expect([seen.size, won]).toEqual([14, 3]);
    expect(play(CARDS_WALK, table).items).toContain('invitation');
    expect(step(c, play([go('to-deck')], table), go('gangway')).state.scene).toBe('ferry-deck');
  });

  // ── Chapter 10 ────────────────────────────────────────────────────────────────────────────────────

  it('chapter 10: the porter wants to hear something else than last time', () => {
    const steps = play(through(9));
    for (const move of ['show-invitation', 'praise-shoes', 'name-nobody', 'lift-foot-again']) {
      const s = play(Array.from({ length: 9 }, (): Action => ({ a: 'fight', move })), steps);
      expect(s.flags['ball-open'] ?? 0, move).toBe(0);
      expect(s.log).toContain('duel.porter-again.lost');
      expect(s.items).toEqual(steps.items);
    }
    expect(step(c, play(SHOES_WALK.slice(0, 2), steps), go('embassy-door')).state.scene).toBe('embassy-steps');
    expect(play([...SHOES_WALK, go('embassy-door')], steps).scene).toBe('cloakroom');
  });

  it('chapter 10: who sees you where, against an independent model (exhaustive): recognition ends the evening and takes nothing', () => {
    const start = play([...SHOES_WALK, go('embassy-door')], play(through(9)));
    // Rooms in sight of each other while the lights are on; in the dark only the lady's candle.
    const SIGHT = { gallery: ['consul'], 'winter-garden': ['lady', 'consul'], ballroom: ['lady', 'consul'] } as const;
    const DOORS = { 'to-gallery': 'gallery', 'to-garden': 'winter-garden', 'to-ballroom': 'ballroom' } as const;
    const f = (s: AdventureState, k: string): number => s.flags[k] ?? 0;
    const key = (s: AdventureState): string => [s.scene, f(s, 'ball-cover'), f(s, 'dark'), f(s, 'ball-lady'), f(s, 'ball-consul'), s.items.includes('letter-windward'), s.items.includes('letter-leeward')].join();
    const seen = new Map([[key(start), start]]);
    const add = (s: AdventureState): void => { if (!seen.has(key(s))) seen.set(key(s), s); };
    let recognised = 0;
    for (const s of seen.values()) {
      const cover = f(s, 'ball-cover');
      if (s.scene === 'cloakroom') {
        for (const k of COVERS) add(step(c, s, go(`hook-${k}`)).state);
        for (const [door, room] of Object.entries(DOORS)) {
          const n = step(c, s, go(door)).state;
          expect(n.items).toEqual(s.items);
          if (room === 'gallery' && COVERS[cover - 1] !== 'inspector') {
            expect([n.scene, f(n, 'dark')], key(s)).toEqual(['cloakroom', f(s, 'dark')]);
            continue;
          }
          const dark = f(s, 'dark') >= 2;
          const eyes = dark ? (room === 'winter-garden' ? ['lady'] : []) : [...SIGHT[room as keyof typeof SIGHT]];
          const clash = eyes.some((w) => ![0, cover].includes(f(s, `ball-${w}`)));
          expect(n.scene, `${key(s)} ${door}`).toBe(clash ? 'cloakroom' : room);
          if (clash) {
            recognised++;
            expect([f(n, 'dark'), f(n, 'ball-lady'), f(n, 'ball-consul')]).toEqual([0, 0, 0]);
          } else {
            for (const w of eyes) expect(f(n, `ball-${w}`)).toBe(cover);
            expect(f(n, 'dark')).toBe(Math.max(0, f(s, 'dark') - 1));
          }
          add(n);
        }
        const slept = step(c, s, go('home-bed')).state;
        expect([slept.scene, f(slept, 'dark'), f(slept, 'ball-lady'), f(slept, 'ball-consul'), slept.items]).toEqual(['cloakroom', 0, 0, 0, s.items]);
        continue;
      }
      if (s.scene === 'gallery') add(step(c, s, go('switchboard')).state);
      if (s.scene === 'winter-garden') {
        const n = step(c, s, { a: 'talk', hs: 'garden-lady' }).state;
        expect(n.items.includes('letter-windward')).toBe(s.items.includes('letter-windward') || (f(s, 'dark') > 0 && COVERS[cover - 1] === 'tuner'));
        add(n);
      }
      if (s.scene === 'ballroom') {
        const n = step(c, s, { a: 'talk', hs: 'ball-consul' }).state;
        expect(n.items.includes('letter-leeward')).toBe(s.items.includes('letter-leeward') || f(s, 'dark') > 0);
        add(n);
      }
      add(step(c, s, go({ gallery: 'out-gallery', 'winter-garden': 'out-garden', ballroom: 'out-ballroom' }[s.scene] as string)).state);
    }
    expect(recognised).toBeGreaterThan(30);
  });

  it('chapter 10: one evening is enough for both answers, in either order, and not for one door more', () => {
    const start = play([...SHOES_WALK, go('embassy-door')], play(through(9)));
    const letters = (s: AdventureState) => s.items.filter((i) => i.startsWith('letter-')).sort();
    expect(letters(play(DARK_WALK, start))).toEqual(['letter-leeward', 'letter-windward']);
    const off = play(DARK_WALK.slice(0, 5), start);
    const other = play([go('to-ballroom'), { a: 'talk', hs: 'ball-consul' }, go('out-ballroom'), go('to-garden'), { a: 'talk', hs: 'garden-lady' }], off);
    expect(letters(other)).toEqual(['letter-leeward', 'letter-windward']);
    // A detour uses the dark up: the lights are on again at the third room.
    const detour = play([go('to-ballroom'), go('out-ballroom'), go('to-garden'), { a: 'talk', hs: 'garden-lady' }, go('out-garden'), go('to-ballroom')], off);
    expect(detour.flags['dark'] ?? 0).toBe(0);
    // Out only as the guest who came in, and only with both answers understood.
    const both = play(DARK_WALK, start);
    expect(step(c, play([go('hook-dancer')], both), go('to-steps')).state.scene).toBe('cloakroom');
    const read = play([{ a: 'deduce', x: 'windward-night', y: 'leeward-night' }], both);
    expect(last(read, go('to-steps'))).toBe('hs.cloakroom.to-steps.use.1');
    expect(play([go('hook-dancer'), go('to-steps')], read)).toMatchObject({ scene: 'watch-bench', chapter: 11 });
    // Both answers name the same night, in the same words.
    const en = texts.en as Catalogue;
    expect((en['clue.windward-night'] as string).replace('Windward', 'X')).toBe((en['clue.leeward-night'] as string).replace('Leeward', 'X'));
  });

  // ── Chapter 11 ────────────────────────────────────────────────────────────────────────────────────

  it('chapter 11: of 120 orders of the five answers exactly one fills the form, and it saves “Nobody” for the end (exhaustive)', () => {
    const room = play(CHAPTER_11_WALK.slice(0, CHAPTER_11_WALK.findIndex((a) => 'hs' in a && a.hs === 'question-door') + 1), play(through(10)));
    const permute = (xs: readonly Answer[]): Answer[][] => (xs.length === 0 ? [[]] : xs.flatMap((x) => permute(xs.filter((y) => y !== x)).map((r) => [x, ...r])));
    const full = permute(ANSWERS).filter((order) => {
      let s = room;
      for (const a of order) {
        s = step(c, s, go(`say-${a}`)).state;
        // A refused answer means a new sheet, and costs nothing else.
        if ((s.flags['form-line'] ?? 0) === 0) {
          expect([s.items, s.clues, s.scene]).toEqual([room.items, room.clues, 'question-room']);
          expect(ANSWERS.every((x) => !s.flags[`said-${x}`])).toBe(true);
          return false;
        }
      }
      return (s.flags['form-line'] ?? 0) === QUESTIONS.length;
    });
    expect(full).toEqual([['paper', 'invited', 'dark', 'line', 'nobody']]);
    // The tempting one: “Nobody” is true for every question but one, and never twice.
    expect(FITS.nobody).toEqual(QUESTIONS.filter((q) => q !== 'purpose'));
    expect(last(play([go('say-nobody')], room), go('say-invited'))).toBe('hs.question-room.say-invited.use.1');
    expect(last(play([go('say-nobody'), go('say-invited')], room), go('say-nobody'))).toBe('hs.question-room.say-nobody.use.0');
  });

  it('chapter 11: the form, the commissioner and the replies ask the same five questions in the same order, in all 16 locales', () => {
    for (const [l, t] of Object.entries(texts)) {
      const asks = QUESTIONS.map((_, n) => t[`hs.question-room.commissioner.examine.${n}`] as string);
      expect(new Set(asks).size, l).toBe(QUESTIONS.length);
    }
    const en = texts.en as Catalogue;
    const words = ['Name?', 'What were you doing', 'Whom did you meet there?', 'Who put out the light?', 'For whom do you work?'];
    const form = en['hs.watch-bench.form-board.examine.0'] as string;
    words.reduce((at, w) => { const i = form.indexOf(w, at); expect(i, w).toBeGreaterThanOrEqual(at); return i; }, 0);
    for (const a of ANSWERS)
      FITS[a].forEach((q, i) => {
        const n = QUESTIONS.indexOf(q);
        if (n + 1 < QUESTIONS.length) expect(en[`hs.question-room.say-${a}.use.${i + 1}`], `${a} ${q}`).toMatch(new RegExp(`${(words[n + 1] as string).replace('?', '\\?')}[^“”]*”( she asks\\.)?$`));
      });
  });

  it('chapter 11: nobody leaves without the bag and the trail to the letters', () => {
    const start = play(through(10));
    for (let n = 0; n < CHAPTER_11_WALK.length - 1; n++) {
      const s = play(CHAPTER_11_WALK.slice(0, n), start);
      if (s.scene === 'watch-bench' && !s.dialogue) expect(step(c, s, go('watch-exit')).state.scene, String(n)).toBe('watch-bench');
    }
    expect(FORM_WALK).toHaveLength(QUESTIONS.length);
  });

  // ── Chapter 12 ────────────────────────────────────────────────────────────────────────────────────

  const atTable = (): AdventureState => play(CHAPTER_12_WALK.slice(0, CHAPTER_12_WALK.findIndex((a) => a.a === 'useItem' && a.item === 'grille') + 1), play(through(11)));

  it('chapter 12: of twelve ways to lay the card exactly one shows the offer (exhaustive)', () => {
    const table = atTable();
    const good: string[] = [];
    for (let a = 0; a < SHEETS.length; a++)
      for (let b = 0; b < TURNS.length; b++) {
        const s = play([...Array.from({ length: a }, () => go('letter-sheet')), ...Array.from({ length: b }, () => go('grille-card'))], table);
        const n = step(c, s, { a: 'examine', hs: 'windows' }).state;
        expect(n.log.at(-1)).toBe(`hs.night-room.windows.examine.${a * TURNS.length + b}`);
        if (n.clues.includes('borrowed-words')) good.push(`${SHEETS[a]} ${TURNS[b]}`);
      }
    expect(good).toEqual([`${SOLUTION.sheet} ${SOLUTION.turn}`]);
    expect(play(WINDOWS_WALK, table).items).toContain('love-letter');
  });

  it('chapter 12: what stands in the windows really stands in the letter below, in this order, in all 16 locales; the solution is the offer', () => {
    const quote = (t: string): string => /[“„«「『"]([^”“»」』"]*)[”“»」』"]/.exec(t)?.[1]?.toLowerCase() ?? '';
    for (const [l, t] of Object.entries(texts))
      for (let n = 0; n < SHEETS.length * TURNS.length; n++) {
        const letter = quote(t[`hs.night-room.letter-sheet.examine.${Math.floor(n / TURNS.length)}`] as string);
        const five = quote(t[`hs.night-room.windows.examine.${n}`] as string).split(' – ').map((x) => x.trim());
        expect(five, `${l} ${n}`).toHaveLength(5);
        five.reduce((at, x) => {
          const i = letter.indexOf(x, at);
          expect(i, `${l} ${n}: ${x}`).toBeGreaterThanOrEqual(at);
          return i + x.length;
        }, 0);
      }
    const en = texts.en as Catalogue;
    const solution = quote(en['hs.night-room.windows.examine.10'] as string).split(' – ');
    for (const x of solution) expect((en['clue.windward-night'] as string).toLowerCase()).toContain(x);
  });

  it('chapter 12: the cat goes only to a warmer place, and nothing is read before', () => {
    const night = play(through(11));
    const card = play([go('night-hatch'), { a: 'take', hs: 'label-card' }, go('to-sorting')], night);
    expect(last(card, { a: 'useItem', item: 'grille', hs: 'night-table' })).toBe('hs.night-room.night-table.item.grille.0');
    expect(step(c, card, { a: 'useItem', item: 'grille', hs: 'night-table' }).state.items).toContain('grille');
    expect(step(c, night, go('night-cat')).state.flags['cat-moved'] ?? 0).toBe(0);
    for (const hs of ['night-stove', 'night-cat']) expect(step(c, night, { a: 'useItem', item: 'bathrobe', hs }).state.flags['cat-moved']).toBe(1);
  });

  it('chapter 12: three excuses, three proofs, and a silence that must be left alone; losing costs nothing', () => {
    const lamp = play(CHAPTER_12_WALK.slice(0, CHAPTER_12_WALK.findIndex((a) => a.a === 'fight')), play(through(11)));
    expect(lamp.scene).toBe('lamp-registry');
    for (const move of ['say-label', 'lay-letter', 'pour-tea', 'lay-answers']) {
      const s = play(Array.from({ length: 12 }, (): Action => ({ a: 'fight', move })), lamp);
      expect(s.flags['owned-up'] ?? 0, move).toBe(0);
      expect(s.log).toContain('duel.lamp-letters.lost');
      expect(s.items).toEqual(lamp.items);
    }
    // Pressing on into the silence: the same proof does not land there.
    const silent = play(LAMP_WALK.slice(0, 2), lamp);
    expect(step(c, silent, { a: 'fight', move: 'lay-answers' }).state.flags['registrar-owns']).toBe(2);
    const won = play(LAMP_WALK, lamp);
    expect(won.flags['owned-up']).toBe(1);
    expect(step(c, won, go('lamp-back')).state.scene).toBe('lamp-registry');
  });

  // ── Chapter 13 ────────────────────────────────────────────────────────────────────────────────────

  it('chapter 13: they sit down only once both have been asked', () => {
    const hall = play(through(12));
    for (const who of [[], ['last-lady'], ['last-consul']]) expect(step(c, play(who.map((hs): Action => ({ a: 'talk', hs })), hall), { a: 'talk', hs: 'last-band' }).state.scene, who.join()).toBe('last-evening');
    expect(play(['last-consul', 'last-lady', 'last-band'].map((hs): Action => ({ a: 'talk', hs })), hall).scene).toBe('round-table');
  });

  it('chapter 13: every way to lay the table, in every round, against an independent model: neither may know more than the other', () => {
    const table = play(CHAPTER_13_WALK.slice(0, CHAPTER_13_WALK.findIndex((a) => 'hs' in a && a.hs === 'place-lady')), play(through(12)));
    const f = (s: AdventureState, k: string): number => s.flags[k] ?? 0;
    let start = table;
    const solved: string[][] = [];
    for (let round = 0; round < 3; round++) {
      const values = round < 2 ? PAPERS_ON_TABLE : HALVES;
      const good: string[] = [];
      for (let a = 0; a < values.length; a++)
        for (let b = 0; b < values.length; b++)
          for (let m = 0; m < 2; m++) {
            const s = play([...Array.from({ length: a }, () => go('place-lady')), ...Array.from({ length: b }, () => go('place-consul')), ...Array.from({ length: m }, () => go('place-middle'))], start);
            expect([f(s, 'lay-lady'), f(s, 'lay-consul'), f(s, 'lay-middle')]).toEqual([a, b, m]);
            const n = step(c, s, go('table-bell')).state;
            const [la, co] = [values[a] as string, values[b] as string];
            // Round 1: each reads the other's answer. Round 2: one letter between them. Round 3: two different halves.
            const fits = round === 0 ? la === 'leeward' && co === 'windward' && m === 0 : round === 1 ? la === 'empty' && co === 'empty' && m === 1 : la !== 'empty' && co !== 'empty' && la !== co && m === 0;
            expect(f(n, 'table-round'), `${round}: ${la} ${co} ${m}`).toBe(fits ? round + 1 : round);
            expect([f(n, 'lay-lady'), f(n, 'lay-consul'), f(n, 'lay-middle')]).toEqual([0, 0, 0]);
            expect(n.items).toEqual(start.items);
            if (fits) good.push(`${la} ${co} ${m}`);
          }
      solved.push(good);
      start = play(ROUND_WALKS[round] as readonly Action[], start);
    }
    expect(solved.map((x) => x.length)).toEqual([1, 1, 2]);
    expect(start.flags['table-round']).toBe(3);
  });

  it('chapter 13: two sentences, two endings, each asked about once more before it counts', () => {
    const before = play(through(12));
    const stays = play(STAYS, before);
    expect(stays).toMatchObject({ ended: 'nobody-stays', chapter: 14 });
    expect(play(CHAPTER_13_WALK, before).ended).toBe('nobody-retires');
    const undecided = play(CHAPTER_13_WALK.slice(0, -1), before);
    expect([undecided.ended, undecided.flags['last-word'] ?? 0]).toEqual([null, 0]);
    expect(c.adv.complete).toBe(true);
  });

  it('scenes in which one has to see everything at once fit a phone’s width without panning', () => {
    const whole = ADVENTURE_C.scenes.filter((x) => x.whole);
    expect(whole.map((x) => x.id)).toEqual(['wagon', 'old-town', 'ferry-saloon', 'watch-bench', 'question-room', 'night-room', 'night-registry', 'lamp-registry', 'last-evening', 'round-table']);
    for (const x of whole) expect(stageMinWidth(x.hotspots), x.id).toBeLessThanOrEqual(372);
  });
});
