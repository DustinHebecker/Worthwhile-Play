// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { compile, initialState, step, type AdventureState } from '@wp/adventure-engine';
import { nobodyArt, SCENE_IDS } from '../src/art';
import { SUSPECTS, VERSIONS } from '../src/copy';
import { SHEETS, TURNS } from '../src/night';
import { RINGS } from '../src/papers';
import { ADVENTURE_C } from '../src/structure';
import { HALVES, PAPERS_ON_TABLE, SIDES } from '../src/table';
import { PLACES as TOWN } from '../src/town';
import { EDGES, PLACES, ROUND, STOPS_FROM_TOP } from '../src/train';
import { ANSWERS } from '../src/watch';
import { WALKTHROUGH } from './walkthrough';

describe('Adventure C art', () => {
  const c = compile(ADVENTURE_C);
  const s0 = initialState(c, 1);
  const at = (flags: Record<string, number>, items: string[] = [], clues: string[] = [], used: string[] = []): AdventureState => ({ ...s0, items, clues, used, flags: { ...s0.flags, ...flags } });
  const draw = (id: string, state: Readonly<AdventureState> = s0) => nobodyArt.render(c.scenes.get(id)!, state);
  const attr = (id: string, state: AdventureState, cls: string, a: string) => draw(id, state).querySelector(`.advc-${cls}`)?.getAttribute(a);
  const there = (id: string, state: AdventureState, cls: string) => draw(id, state).querySelector(`.advc-${cls}`) !== null;

  it('draws every scene and every state of the walkthrough within the node budget, without text, with unique, prefixed ids', () => {
    expect([...SCENE_IDS].sort()).toEqual(ADVENTURE_C.scenes.map((sc) => sc.id).sort());
    let s: AdventureState = s0;
    const seen = new Set<string>();
    for (const a of WALKTHROUGH) {
      const el = draw(s.scene, s);
      seen.add(s.scene);
      expect(el.querySelectorAll('*').length, s.scene).toBeGreaterThan(30);
      expect(el.querySelectorAll('*').length, s.scene).toBeLessThan(200);
      expect(el.querySelector('text')).toBeNull();
      expect(el.outerHTML).not.toMatch(/NaN|undefined/);
      const ids = [...el.querySelectorAll('[id]')].map((e) => e.id);
      expect(new Set(ids).size, s.scene).toBe(ids.length);
      for (const id of ids) expect(id).toMatch(/^advc-/);
      for (const m of el.outerHTML.matchAll(/url\(#([^)]+)\)/g)) expect(ids, s.scene).toContain(m[1]);
      s = step(c, s, a).state;
    }
    expect([...seen].sort()).toEqual([...SCENE_IDS].sort());
  });

  it('letters lie on the table, in your hand, or in their pigeonhole', () => {
    expect([at({}), at({}, ['letter-dog'])].map((s) => there('sorting-room', s, 'letter-dog'))).toEqual([true, false]);
    expect([at({}), at({}, [], [], ['letter-dog'])].map((s) => attr('sorting-room', s, 'hole-hill', 'data-letter'))).toEqual(['0', '1']);
  });

  it('each ring shows its sign, a different picture for each', () => {
    for (const r of ['top', 'middle', 'bottom'] as const) {
      const seen = [0, 1, 2].map((n) => draw('stamp-room', at({ [`ring-${r}`]: n })).querySelector(`.advc-ring-${r}`)!);
      expect(seen.map((e) => e.getAttribute('data-sign'))).toEqual([...RINGS[r]]);
      expect(new Set(seen.map((e) => e.innerHTML)).size).toBe(3);
    }
  });

  it('the yard: four lines in the sand once plucked; the fork and the shoes gone once taken', () => {
    expect([at({}), at({}, [], ['sand-lines'])].map((s) => attr('tuner-yard', s, 'sand', 'data-lines'))).toEqual(['0', '4']);
    expect([at({}), at({}, ['tuning-fork'])].map((s) => ['short', 'middle', 'long'].map((f) => attr('tuner-yard', s, `fork-${f}`, 'data-here')).join(''))).toEqual(['111', '101']);
    expect([at({}), at({}, ['felt-shoes'])].map((s) => there('tuner-yard', s, 'felt'))).toEqual([true, false]);
  });

  it('you are drawn as who you pass for; the porter asks with a hand, a glance, a remark, then steps aside', () => {
    expect([attr('tuner-yard', at({}), 'you', 'data-as'), attr('hotel-hall', at({ 'tuner-cover': 1 }), 'you', 'data-as')]).toEqual(['clerk', 'tuner']);
    const asks = [0, 1, 2].map((n) => draw('hotel-hall', at({ 'porter-step': n })).querySelector('.advc-porter')!);
    expect(asks.map((e) => e.getAttribute('data-asks'))).toEqual(['hand', 'glance', 'remark']);
    expect(new Set(asks.map((e) => e.innerHTML)).size).toBe(3);
    expect(attr('hotel-hall', at({ 'porter-passed': 1 }), 'porter', 'data-asks')).toBe('aside');
    expect([at({}), at({ 'porter-passed': 1 }), at({ 'porter-passed': 1 }, ['night-ticket'])].map((s) => there('hotel-hall', s, 'drop'))).toEqual([false, true, false]);
  });

  it('the sleeping car: the conductor, his cap on the strip and the lamps move with his round; you stand where you are; your peg goes', () => {
    const cells = ['five', 'six', 'seven', 'eight'];
    const lit = ROUND.map((_, n) => cells.map((x) => attr('wagon', at({ round: n }), `cell-${x}`, 'data-lit')).join(''));
    expect(lit).toEqual(['1101', '1101', '0101', '0011', '0001', '0000']);
    const xs = (cls: string) => ROUND.map((_, n) => draw('wagon', at({ round: n })).querySelector(`.advc-${cls}`)!.outerHTML);
    for (const cls of ['conductor', 'cap']) expect(new Set(xs(cls)).size, cls).toBe(ROUND.length);
    expect(new Set(PLACES.map((_, n) => draw('wagon', at({ place: n })).querySelector('.advc-you')!.outerHTML)).size).toBe(PLACES.length);
    expect(PLACES.map((_, n) => there('wagon', at({ place: n }), 'lady'))).toEqual([true, false, false, false, false]);
    expect([at({}), at({}, ['peg']), at({}, [], [], ['peg'])].map((s) => attr('wagon', s, 'pegs', 'data-pegs'))).toEqual(['7', '6', '6']);
  });

  it('the van: three poses of the stick, then he sits; three torn edges, four labels, the joined page only once it is joined', () => {
    const poses = [0, 1, 2].map((n) => draw('van', at({ 'stick-step': n })).querySelector('.advc-gentleman')!);
    expect(poses.map((e) => e.getAttribute('data-pose'))).toEqual(['lunge', 'sweep', 'hook']);
    expect(new Set(poses.map((e) => e.innerHTML)).size).toBe(3);
    const down = at({ 'stick-down': 1 });
    expect(attr('van', down, 'gentleman', 'data-pose')).toBe('sits');
    expect(EDGES.map((e) => [there('van', at({}), `half-${e}`), there('van', down, `half-${e}`), there('van', at({ 'stick-down': 1 }, ['second-half']), `half-${e}`)])).toEqual(EDGES.map(() => [false, true, false]));
    expect(new Set(EDGES.map((e) => draw('van', down).querySelector(`.advc-half-${e} path`)!.getAttribute('d')!.replace(/^M\S+ \S+/, ''))).size).toBe(3);
    expect(new Set(STOPS_FROM_TOP.map((x) => draw('van', down).querySelectorAll(`.advc-label-${x} path`)[2]!.getAttribute('d')!.length)).size).toBeGreaterThan(1);
    expect([down, at({ 'stick-down': 1 }, ['light-book'])].map((s) => there('van', s, 'book'))).toEqual([false, true]);
    expect([at({}), at({}, [], ['light-signal'])].map((s) => there('van', s, 'seen'))).toEqual([false, true]);
  });

  it('the spa: you in a coat or a bathrobe, morning or afternoon, the consul where he is at that time, the water in the glass', () => {
    expect([at({ 'tuner-cover': 1 }), at({ 'tuner-cover': 1, 'guest-cover': 1 })].map((s) => attr('bath-cabin', s, 'you', 'data-as'))).toEqual(['tuner', 'guest']);
    expect(new Set([0, 1].map((n) => draw('bath-cabin', at({ noon: n })).querySelector('.advc-sun')!.outerHTML)).size).toBe(2);
    expect([0, 1].map((n) => [there('pump-room', at({ noon: n }), 'consul'), there('music-room', at({ noon: n }), 'consul')])).toEqual([[true, false], [false, true]]);
    expect([0, 1, 2, 3].map((n) => attr('pump-room', at({ water: n }, ['glass']), 'glass', 'data-water'))).toEqual(['0', '1', '2', '3']);
    expect([at({}), at({ noon: 1 }), at({ noon: 1 }, ['consul-letter'])].map((s) => there('music-room', s, 'corner'))).toEqual([false, true, false]);
  });

  it('the corridor: every slip with its own sign in every tray; the kitchen: the letter of the evening once it has come', () => {
    for (const p of SUSPECTS) {
      const slips = VERSIONS.map((_, n) => draw('long-corridor', at({ [`tray-${p}`]: n })).querySelector(`.advc-room-${p}`)!);
      expect(slips.map((e) => e.getAttribute('data-slip'))).toEqual([...VERSIONS]);
      expect(new Set(slips.map((e) => e.innerHTML)).size, p).toBe(VERSIONS.length);
    }
    expect([at({}), at({}, [], ['came-back'])].map((s) => there('tea-kitchen', s, 'evening'))).toEqual([false, true]);
  });

  it('the old town: both of you stand where you are; the keeper leans out only when you are with her', () => {
    const figures = (cls: string, f: string) => TOWN.map((_, n) => draw('old-town', at({ [f]: n })).querySelector(`.advc-${cls}`)!.outerHTML);
    expect(new Set(figures('self', 'walk-self')).size).toBe(TOWN.length);
    expect(new Set(figures('foe', 'walk-foe')).size).toBe(TOWN.length);
    expect(TOWN.filter((_, n) => there('old-town', at({ 'walk-self': n }), 'keeper'))).toEqual(['hut']);
  });

  it('the loops: four notches, four pictures, the sound as waves and none on the line; the chart gets the lines one by one', () => {
    for (const [scene, id] of [['cable-station', 'a'], ['lighthouse-room', 'b']] as const) {
      const loops = [0, 1, 2, 3].map((n) => draw(scene, at({ [`loop-${id}`]: n })).querySelector(`.advc-loop-${id}`)!);
      expect(new Set(loops.map((e) => e.innerHTML)).size).toBe(4);
      expect(loops.map((e) => e.getAttribute('data-loud')).sort()).toEqual(['0', '1', '1', '2']);
    }
    const lines = (clues: string[]) => ['station', 'lighthouse', 'lightship'].map((l) => attr('sea-chart', at({}, [], clues), `line-${l}`, 'data-line') ?? null);
    expect(lines([])).toEqual([null, null, null]);
    expect(lines(['line-station', 'line-lighthouse', 'lightship-report'])).toEqual(['northeast-southwest', 'north-south', 'northwest-southeast']);
    expect(lines(['lightship-report', 'one-notch'])[2]).toBe('west-east');
  });

  it('the saloon: your face, what she believes and how sure she is, the invitation on the table', () => {
    expect([0, 1].map((n) => attr('ferry-saloon', at({ sighing: n }), 'face', 'data-sigh'))).toEqual(['0', '1']);
    expect(there('ferry-saloon', at({}), 'belief')).toBe(false);
    expect(new Set([1, 2, 3].flatMap((m) => [0, 1].map((x) => draw('ferry-saloon', at({ 'sigh-means': m, 'sigh-sure': x })).querySelector('.advc-belief')!.innerHTML))).size).toBe(6);
    expect([0, 1].map((x) => there('ferry-saloon', at({ 'sigh-means': 1, 'sigh-sure': x }), 'stake'))).toEqual([false, true]);
    expect(there('ferry-saloon', at({}, ['invitation']), 'card-king')).toBe(false);
  });

  it('the ball: three covers, three figures; the porter asks in three ways; the dark is dark in every room, and counted in the cloakroom', () => {
    expect([1, 2, 3].map((n) => attr('cloakroom', at({ 'ball-cover': n }), 'you', 'data-as'))).toEqual(['dancer', 'inspector', 'tuner']);
    expect([1, 2, 3].map((n) => ['dancer', 'inspector', 'tuner'].map((h) => attr('cloakroom', at({ 'ball-cover': n }), `hook-${h}`, 'data-worn')).join(''))).toEqual(['100', '010', '001']);
    expect([0, 1, 2].map((n) => attr('embassy-steps', at({ 'porter-asks': n }), 'porter', 'data-asks'))).toEqual(['hand', 'own-shoes', 'question']);
    expect(attr('embassy-steps', at({ 'ball-open': 1 }), 'porter', 'data-asks')).toBe('aside');
    for (const id of ['cloakroom', 'gallery', 'winter-garden', 'ballroom']) expect([0, 3].map((n) => there(id, at({ dark: n }), 'dark')), id).toEqual([false, true]);
    expect(new Set([2, 3, 4, 5].map((n) => draw('cloakroom', at({ dark: n })).querySelector('.advc-doors-dark')!.innerHTML)).size).toBe(4);
    expect([0, 1].map((n) => attr('gallery', at({ dark: n }), 'lever', 'data-down'))).toEqual(['0', '1']);
  });

  it('the harbour watch: the form fills line by line, a used answer is ticked, the coat comes off at the end', () => {
    expect([0, 1, 2, 3, 4, 5].map((n) => attr('question-room', at({ 'form-line': n }), 'record', 'data-line'))).toEqual(['0', '1', '2', '3', '4', '5']);
    expect(new Set([0, 1, 2, 3, 4, 5].map((n) => draw('question-room', at({ 'form-line': n })).querySelector('.advc-record')!.innerHTML)).size).toBe(6);
    for (const a of ANSWERS) expect([0, 1].map((n) => attr('question-room', at({ [`said-${a}`]: n }), `say-${a}`, 'data-said')), a).toEqual(['0', '1']);
    expect([4, 5].map((n) => [there('question-room', at({ 'form-line': n }), 'say-nobody'), there('question-room', at({ 'form-line': n }), 'coat-off')])).toEqual([[true, false], [false, true]]);
  });

  it('the office at night: the cat on the pile or by the stove; three letters, four turns of the card, twelve pictures; the messenger when it is time', () => {
    expect([0, 1].map((n) => attr('night-room', at({ 'cat-moved': n }), 'cat', 'data-at'))).toEqual(['pile', 'stove']);
    const cards = SHEETS.flatMap((_, a) => TURNS.map((_t, b) => draw('night-room', at({ 'cat-moved': 1, 'grille-laid': 1, 'on-top': a, 'grille-turn': b })).querySelector('.advc-grille')!));
    expect(cards.map((e) => `${e.getAttribute('data-sheet')} ${e.getAttribute('data-turn')}`)).toEqual(SHEETS.flatMap((a) => TURNS.map((b) => `${a} ${b}`)));
    expect(new Set(cards.map((e) => e.innerHTML)).size).toBe(12);
    expect(there('night-room', at({ 'cat-moved': 1, 'grille-laid': 1 }, [], ['borrowed-words']), 'grille')).toBe(false);
    expect([at({}), at({}, [], ['registrar-reason'])].map((s) => there('night-room', s, 'night-messenger'))).toEqual([false, true]);
    expect([at({}), at({}, ['grille']), at({}, [], [], ['grille'])].map((s) => there('night-registry', s, 'label-card'))).toEqual([true, false, false]);
    const says = [0, 1, 2, 3].map((n) => draw('lamp-registry', at({ 'registrar-says': n })).querySelector('.advc-lamp-registrar')!);
    expect(says.map((e) => e.getAttribute('data-says'))).toEqual(['labels', 'words', 'silence', 'paper']);
    expect(new Set(says.map((e) => e.innerHTML)).size).toBe(4);
    expect(attr('lamp-registry', at({ 'owned-up': 1 }), 'lamp-registrar', 'data-says')).toBe('owns');
  });

  it('the round table: every paper has its own back at every place; eighty lamps once both have a half', () => {
    for (const p of SIDES) {
      const papers = PAPERS_ON_TABLE.map((_, n) => draw('round-table', at({ [`lay-${p}`]: n })).querySelector(`.advc-place-${p}`)!);
      const halves = HALVES.map((_, n) => draw('round-table', at({ 'table-round': 2, [`lay-${p}`]: n })).querySelector(`.advc-place-${p}`)!);
      expect(papers.map((e) => e.getAttribute('data-paper'))).toEqual([...PAPERS_ON_TABLE]);
      expect(halves.map((e) => e.getAttribute('data-paper'))).toEqual([...HALVES]);
      expect(new Set([...papers, ...halves.slice(1)].map((e) => e.innerHTML)).size, p).toBe(6);
    }
    expect([0, 1, 2].map((n) => attr('round-table', at({ 'table-round': n, 'lay-middle': 1 }), 'place-middle', 'data-paper'))).toEqual(['love', 'love', 'book']);
    expect([0, 1, 2, 3].map((n) => attr('round-table', at({ 'table-round': n }), 'strait', 'data-lit'))).toEqual(['0', '0', '0', '1']);
    expect([2, 3].map((n) => there('round-table', at({ 'table-round': n }), 'bell'))).toEqual([true, false]);
    // After the ball you are yourself again.
    expect(attr('last-evening', at({ 'ball-done': 1, 'ball-cover': 1, 'tuner-cover': 1 }), 'you', 'data-as')).toBe('clerk');
  });
});
