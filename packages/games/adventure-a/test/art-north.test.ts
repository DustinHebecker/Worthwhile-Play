// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { compile, initialState, step, type AdventureState } from '@wp/adventure-engine';
import { prologueArt } from '../src/art';
import { ART_DEEP, slab } from '../src/art-deep';
import { ART_FINALE, singerPose } from '../src/art-finale';
import { ART_NORTH } from '../src/art-north';
import { DEEP } from '../src/deep';
import { FINALE, HELPERS, POSTS } from '../src/finale';
import { NORTH } from '../src/north';
import { ADVENTURE_A } from '../src/structure';
import { NORTH_WALK, WALKTHROUGH } from './walkthrough';

describe('adventure A art, chapters 14–26', () => {
  const c = compile(ADVENTURE_A);
  const s0 = initialState(c, 1);
  const at = (flags: Record<string, number>, items: string[] = [], clues: string[] = []): AdventureState => ({ ...s0, items, clues, flags: { ...s0.flags, ...flags } });
  const draw = (id: string, state: Readonly<AdventureState> = s0) => prologueArt.render(c.scenes.get(id)!, state);
  const attr = (id: string, state: AdventureState, cls: string, a: string) => draw(id, state).querySelector(`.adva-n-${cls}`)?.getAttribute(a);

  it('draws every scene and every state of the walkthrough within the node budget, without text, with unique, prefixed ids', () => {
    expect(Object.keys(ART_NORTH).sort()).toEqual(NORTH.scenes.map((sc) => sc.id).sort());
    expect(Object.keys(ART_DEEP).sort()).toEqual(DEEP.scenes.map((sc) => sc.id).sort());
    expect(Object.keys(ART_FINALE).sort()).toEqual(FINALE.scenes.map((sc) => sc.id).sort());
    let s = WALKTHROUGH.slice(0, WALKTHROUGH.length - NORTH_WALK.length).reduce((x, a) => step(c, x, a).state, s0);
    const seen = new Set<string>();
    for (const a of NORTH_WALK) {
      const el = draw(s.scene, s);
      seen.add(s.scene);
      expect(el.querySelectorAll('*').length, s.scene).toBeGreaterThan(30);
      expect(el.querySelectorAll('*').length, s.scene).toBeLessThan(200);
      expect(el.querySelector('text')).toBeNull();
      expect(el.outerHTML).not.toMatch(/NaN|undefined/);
      const ids = [...el.querySelectorAll('[id]')].map((e) => e.id);
      expect(new Set(ids).size, s.scene).toBe(ids.length);
      for (const id of ids) expect(id).toMatch(/^adva-n/);
      // Every gradient a scene uses is defined in it.
      for (const m of el.outerHTML.matchAll(/url\(#([^)]+)\)/g)) expect(ids, s.scene).toContain(m[1]);
      s = step(c, s, a).state;
    }
    expect([...seen].sort()).toEqual([...Object.keys(ART_NORTH), ...Object.keys(ART_DEEP), ...Object.keys(ART_FINALE)].sort());
  });

  it('the cairn’s top stone: pointed, flat, none', () => {
    expect([0, 1, 2].map((cairn) => attr('snowfield', at({ cairn }), 'top', 'data-top'))).toEqual(['pointed', 'flat', 'none']);
    expect(new Set([0, 1, 2].map((cairn) => draw('snowfield', at({ cairn })).outerHTML.replace(/data-top="[^"]*"/, ''))).size).toBe(3);
  });

  it('what is taken is gone: frames, straps, the glass; what is loaded lies on the sled', () => {
    expect([[], ['frames'], ['frames', 'straps']].map((items) => ['frames', 'straps'].map((x) => draw('way-hut', at({}, items)).querySelector(`.adva-n-${x}`) !== null))).toEqual([[true, true], [false, true], [false, false]]);
    expect([attr('toll-house', s0, 'glass', 'data-here'), attr('toll-house', at({}, ['sighting-glass']), 'glass', 'data-here')]).toEqual(['1', '0']);
    const sled = (f: Record<string, number>) => draw('moot-square', at(f)).querySelectorAll('.adva-n-sled *').length;
    expect(sled({ 'pitch-loaded': 1, 'candles-loaded': 1 })).toBeGreaterThan(sled({ 'pitch-loaded': 1 }));
    expect(sled({ 'pitch-loaded': 1 })).toBeGreaterThan(sled({}));
  });

  it('the river: each load and you stand on the bank the state says', () => {
    for (const l of ['fire', 'pitch', 'candles']) {
      const [near, far] = [0, 1].map((v) => draw('river-ice', at({ [`${l}-over`]: v })).querySelector(`.adva-n-load-${l}`)?.outerHTML.replace(/data-over="."/, ''));
      expect(near).not.toBe(far);
    }
    expect(attr('river-ice', at({ 'self-over': 1 }), 'you-at', 'data-over')).toBe('1');
  });

  it('the wolf: four poses, its spikes fewer the more it fears the fire, then only a puddle', () => {
    const poses = [0, 1, 2, 3].map((n) => draw('wolf-ice', at({ 'wolf-step': n })).querySelector('.adva-n-wolf')!);
    expect(poses.map((e) => e.getAttribute('data-pose'))).toEqual(['circle', 'breathe', 'spring', 'land']);
    expect(new Set(poses.map((e) => e.innerHTML)).size).toBe(4);
    const size = (n: number) => draw('wolf-ice', at({ 'wolf-fear': n })).outerHTML.length;
    expect(size(0)).toBeGreaterThan(size(1));
    expect(size(1)).toBeGreaterThan(size(2));
    expect(attr('wolf-ice', at({ 'wolf-gone': 1 }), 'wolf', 'data-pose')).toBe('gone');
    expect(draw('wolf-ice', at({}, ['torch'])).querySelector('.adva-n-torch')).not.toBeNull();
    expect(draw('wolf-ice').querySelector('.adva-n-torch')).toBeNull();
  });

  it('the dam: signs pressed in one by one, then the door ajar; the plaque lit; the tripod and the field book follow the survey', () => {
    expect([0, 1, 2, 3].map((signs) => ['wave', 'tower', 'key'].map((k) => attr('dam-foot', at({ signs }), `sign-${k}`, 'data-in')).join('') + (attr('dam-foot', at({ signs }), 'door', 'data-open') ?? ''))).toEqual(['0000', '1000', '1100', '1111']);
    expect([attr('dam-foot', s0, 'plaque', 'data-lit'), attr('dam-foot', at({}, [], ['old-marks']), 'plaque', 'data-lit')]).toEqual(['0', '1']);
    expect([0, 1].map((stand) => attr('dam-crown', at({ stand }), 'tripod', 'data-stand'))).toEqual(['near', 'far']);
    expect(attr('dam-crown', at({ 'sight-1': 1, 'sight-3': 1 }), 'book', 'data-lines')).toBe('2');
  });

  it('the melting chamber: the water stands at its mark in either trough; the plug gives way to a passage', () => {
    const html = (id: string, st: AdventureState, cls: string, a: string) => draw(id, st).querySelector(`.adva-n-${cls}`)?.outerHTML.replace(new RegExp(` ${a}="[^"]*"`), '');
    expect(new Set([0, 1, 2, 3, 4, 5].map((great) => html('melt-chamber', at({ great }), 'great', 'data-level'))).size).toBe(6);
    expect(new Set([0, 1, 2, 3].map((small) => html('melt-chamber', at({ small }), 'small', 'data-level'))).size).toBe(4);
    expect([0, 1].map((v) => attr('melt-chamber', at({ 'plug-open': v }), 'plug', 'data-open'))).toEqual(['0', '1']);
    expect([[], ['lead-seal']].map((items) => draw('warm-gallery', at({}, items)).querySelector('.adva-n-seal') !== null)).toEqual([true, false]);
  });

  it('the winding hall: every stone at its notch, the counterweight over its winch, the grille open only at the goal', () => {
    for (const n of [1, 2, 3]) {
      const seen = [0, 1, 2, 3, 4].map((h) => draw('winding-hall', at({ [`stone-${n}`]: h })).querySelector(`.adva-n-stone-${n}`)!);
      expect(seen.map((e) => e.getAttribute('data-notch'))).toEqual(['0', '1', '2', '3', '4']);
      expect(new Set(seen.map((e) => e.innerHTML)).size).toBe(5);
    }
    expect([0, 1, 2].map((sweep) => attr('winding-hall', at({ sweep }), 'weight', 'data-over'))).toEqual(['wave', 'tower', 'key']);
    expect([at({ 'stone-1': 2, 'stone-2': 3, 'stone-3': 3 }), at({ 'stone-1': 2, 'stone-2': 3, 'stone-3': 4 })].map((st) => attr('winding-hall', st, 'grille', 'data-open'))).toEqual(['0', '1']);
  });

  it('the ice wall: the candle is shorter from moment to moment, lit in turn; Marit Holm stands there once all four burn', () => {
    const ids = ['council', 'boat', 'pass', 'water'];
    const candles = ids.map((id) => Number(draw('ice-wall').querySelector(`.adva-n-moment-${id} .adva-n-candle`)?.getAttribute('d')?.match(/v([\d.]+)/)?.[1]));
    expect(candles).toEqual([...candles].sort((a, b) => b - a));
    expect(new Set(candles).size).toBe(4);
    for (let n = 0; n <= 4; n++) expect(ids.map((id) => attr('ice-wall', at({ moments: n }), `moment-${id}`, 'data-lit'))).toEqual(ids.map((_, i) => (i < n ? '1' : '0')));
    expect([3, 4].map((moments) => draw('ice-wall', at({ moments })).querySelector('.adva-n-marit') !== null)).toEqual([false, true]);
  });

  it('the mirror ice: you and the figure on your slabs, all of them apart; a hole where it broke through', () => {
    const tiles = [0, 1, 2].flatMap((x) => [0, 1, 2].map((y) => [x, y] as const));
    expect(new Set(tiles.map((t) => slab(t).join())).size).toBe(9);
    expect([attr('mirror-ice', at({ 'you-x': 2, 'it-y': 2 }), 'you-on', 'data-at'), attr('mirror-ice', at({ 'you-x': 2, 'it-y': 2 }), 'figure', 'data-at')]).toEqual(['2,0', '0,2']);
    expect(draw('mirror-ice', at({ 'mirror-gone': 1 })).querySelector('.adva-n-figure')).toBeNull();
    expect([0, 1].map((v) => attr('mirror-ice', at({ 'mirror-gone': v }), 'thin', 'data-hole'))).toEqual(['0', '1']);
  });

  it('the Singer: a gesture of its own for every announcement in both phases, then calm water; you come nearer as you cross', () => {
    const states = [...[0, 1, 2].map((n) => at({ 'tide-step': n })), ...[0, 1, 2, 3].map((n) => at({ 'tide-crossed': 2, 'song-step': n })), at({ 'tide-crossed': 2, 'singer-calm': 1 })];
    expect(states.map(singerPose)).toEqual(['beckon', 'surge', 'ebb', 'verse', 'breath', 'chorus', 'silence', 'calm']);
    expect(new Set(states.map((s) => draw('singer-rock', s).querySelector('.adva-n-singer')?.innerHTML)).size).toBe(8);
    const you = [0, 1, 2].map((n) => draw('singer-rock', at({ 'tide-crossed': n })).querySelector('.adva-n-you-far')?.innerHTML);
    expect(new Set(you).size).toBe(3);
  });

  it('proofs and posts: what has been shown lies on the table; each helper carries the sign of the post they are sent to', () => {
    const table = [0, 1, 2, 3, 4].map((claim) => draw('moot-hall', at({ claim })).querySelectorAll('.adva-n-proofs path').length);
    expect(table).toEqual([...table].sort((a, b) => a - b));
    expect(new Set(table).size).toBe(5);
    for (const h of Object.keys(HELPERS)) {
      const seen = [0, 1, 2, 3].map((n) => draw('night-square', at({ [`post-${h}`]: n })).querySelector(`.adva-n-helper-${h}`)!);
      expect(seen.map((e) => e.getAttribute('data-post'))).toEqual(['none', ...POSTS]);
      expect(new Set(seen.map((e) => e.innerHTML)).size).toBe(4);
    }
    expect([[], ['hand-mirror']].map((items) => draw('back-room', at({}, items)).querySelector('.adva-n-mirror') !== null)).toEqual([true, false]);
  });

  it('spring follows both choices: the dam and the slate, or the gap and the stream; the lake or the archive; bell or wave on the wall', () => {
    const has = (id: string, s: AdventureState, cls: string) => draw(id, s).querySelector(`.adva-n-${cls}`) !== null;
    expect([1, 2].map((fate) => ['dam', 'roster', 'gap', 'stream'].map((x) => has('spring-square', at({ fate }), x)))).toEqual([[true, true, false, false], [false, false, true, true]]);
    expect([1, 2].map((choice) => attr('spring-square', at({ fate: 1, choice }), 'news', 'data-valley'))).toEqual(['lake', 'archive']);
    expect([at({ fate: 1 }), at({ fate: 1, 'reason-carved': 1 }), at({ fate: 2, 'reason-carved': 1 })].map((s) => attr('spring-hut', s, 'reason', 'data-sign'))).toEqual(['none', 'bell', 'wave']);
  });
});
