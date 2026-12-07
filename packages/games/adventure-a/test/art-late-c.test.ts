// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { compile, initialState, type AdventureState } from '@wp/adventure-engine';
import { prologueArt } from '../src/art';
import { ADVENTURE_A } from '../src/structure';

describe('adventure A art, chapters 12–13', () => {
  const c = compile(ADVENTURE_A);
  const s0 = initialState(c, 1);
  const at = (flags: Record<string, number>, items: string[] = [], used: string[] = []): AdventureState => ({ ...s0, items, used, flags: { ...s0.flags, ...flags } });
  const draw = (id: string, state: Readonly<AdventureState> = s0) => prologueArt.render(c.scenes.get(id)!, state);
  const html = (id: string, state: Readonly<AdventureState> = s0) => draw(id, state).outerHTML;

  const states: [string, string, AdventureState][] = [
    ['heart-core', 'on arrival', s0],
    ['heart-core', 'after Venn has spoken', at({ 'heard-venn': 1 })],
    ['heart-core', 'with the charter taken', at({ 'heard-venn': 1 }, ['charter'])],
    ['homecoming', 'the sluice closed', at({ choice: 1 }, ['charter'])],
    ['homecoming', 'the sluice kept open', at({ choice: 2 }, ['charter'])],
    ['homecoming', 'closed, charter given', at({ choice: 1, departed: 1 }, [], ['charter'])],
    ['homecoming', 'open, charter given', at({ choice: 2 }, [], ['charter'])]
  ];

  it.each(states)('draws %s (%s), within the node budget', (id, _name, state) => {
    const el = draw(id, state);
    expect(el.querySelectorAll('*').length).toBeGreaterThan(10);
    expect(el.querySelectorAll('*').length).toBeLessThan(400);
    expect(el.querySelector('text')).toBeNull();
    const ids = [...el.querySelectorAll('[id]')].map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('uses its own gradient prefixes', () => {
    for (const [id, , state] of states) {
      const ids = [...draw(id, state).querySelectorAll('[id]')].map((e) => e.id);
      const prefix = id === 'heart-core' ? 'adva-hc-' : 'adva-hm-';
      expect(ids.filter((x) => !x.startsWith(prefix) && x !== 'adva-winglow')).toEqual([]);
    }
  });

  it('heart-core: the two wheels come out of the dark only once Venn has spoken', () => {
    const before = draw('heart-core');
    const after = draw('heart-core', at({ 'heard-venn': 1 }));
    expect(before.outerHTML).not.toContain('url(#adva-hc-catch)');
    expect(after.outerHTML.split('url(#adva-hc-catch)').length - 1).toBe(2);
    // In the dark they carry no rim light; lit, each wheel and its plate does.
    const rims = (el: Element) => el.querySelectorAll('[stroke="#f2d3a0"]').length;
    expect(rims(after)).toBe(rims(before) + 2);
  });

  it('heart-core: the charter leaves the stone once it is held or used', () => {
    const lying = at({ 'heard-venn': 1 });
    expect(html('heart-core', lying)).toContain('url(#adva-hc-parch)');
    expect(html('heart-core', at({ 'heard-venn': 1 }, ['charter']))).not.toContain('url(#adva-hc-parch)');
    expect(html('heart-core', at({ 'heard-venn': 1, choice: 1 }, [], ['charter']))).not.toContain('url(#adva-hc-parch)');
  });

  it('homecoming: the lake is high after the sluice is closed, low (towers and roofs out) when it is kept open', () => {
    const closed = html('homecoming', at({ choice: 1 }, ['charter']));
    const open = html('homecoming', at({ choice: 2 }, ['charter']));
    expect(closed).not.toBe(open);
    // The drowned towers stand in the air only when the lake stays low; the sun is out only on the clear dawn.
    expect(open).toContain('scale(0.9 1)');
    expect(closed).not.toContain('scale(0.9 1)');
    expect(open).toContain('url(#adva-hm-sun)');
    expect(closed).not.toContain('url(#adva-hm-sun)');
  });

  it('homecoming: the warden holds the charter once it is given', () => {
    for (const choice of [1, 2]) {
      expect(html('homecoming', at({ choice }, ['charter']))).not.toContain('url(#adva-hm-parch)');
      expect(html('homecoming', at({ choice }, [], ['charter']))).toContain('url(#adva-hm-parch)');
    }
  });
});
