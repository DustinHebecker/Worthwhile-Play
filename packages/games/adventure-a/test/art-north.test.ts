// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { compile, initialState, step, type AdventureState } from '@wp/adventure-engine';
import { prologueArt } from '../src/art';
import { ART_NORTH } from '../src/art-north';
import { NORTH } from '../src/north';
import { ADVENTURE_A } from '../src/structure';
import { NORTH_WALK, WALKTHROUGH } from './walkthrough';

describe('adventure A art, chapters 14–17', () => {
  const c = compile(ADVENTURE_A);
  const s0 = initialState(c, 1);
  const at = (flags: Record<string, number>, items: string[] = [], clues: string[] = []): AdventureState => ({ ...s0, items, clues, flags: { ...s0.flags, ...flags } });
  const draw = (id: string, state: Readonly<AdventureState> = s0) => prologueArt.render(c.scenes.get(id)!, state);
  const attr = (id: string, state: AdventureState, cls: string, a: string) => draw(id, state).querySelector(`.adva-n-${cls}`)?.getAttribute(a);

  it('draws every scene and every state of the walkthrough within the node budget, without text, with unique, prefixed ids', () => {
    expect(Object.keys(ART_NORTH).sort()).toEqual(NORTH.scenes.map((sc) => sc.id).sort());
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
    expect([...seen].sort()).toEqual(Object.keys(ART_NORTH).sort());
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
});
