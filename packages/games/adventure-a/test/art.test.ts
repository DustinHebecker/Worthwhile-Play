// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { compile, initialState, type AdventureState } from '@wp/adventure-engine';
import { prologueArt } from '../src/art';
import { ADVENTURE_A } from '../src/structure';

describe('adventure A art', () => {
  const c = compile(ADVENTURE_A);
  const s0 = initialState(c, 1);
  const draw = (id: string, state: Readonly<AdventureState> = s0) => prologueArt.render(c.scenes.get(id)!, state);
  const html = (id: string, state: Readonly<AdventureState> = s0) => draw(id, state).outerHTML;

  it.each(['jetty', 'square', 'hut', 'landing', 'lane', 'boathouse', 'tower', 'gatehouse', 'gate', 'hall', 'lodge', 'gallery', 'gauges', 'stair'])('draws %s, within the node budget', (id) => {
    const el = draw(id);
    expect(el.querySelectorAll('*').length).toBeGreaterThan(10);
    expect(el.querySelectorAll('*').length).toBeLessThan(400);
    expect(el.querySelector('text')).toBeNull();
    const ids = [...el.querySelectorAll('[id]')].map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('changes the picture with the state (lamp taken, chain open)', () => {
    const after = { ...s0, items: ['lamp'], flags: { 'chain-open': 1 } };
    expect(html('jetty', after)).not.toBe(html('jetty'));
  });

  it('landing: the glint under the wreck is gone once the key is taken', () => {
    expect(html('landing')).toContain('url(#adva-l-glint)');
    expect(html('landing', { ...s0, items: ['gate-key'] })).not.toContain('url(#adva-l-glint)');
    expect(html('landing', { ...s0, used: ['gate-key'] })).not.toContain('url(#adva-l-glint)');
  });

  it('lane: the beam leaves the tower door once it is levered open', () => {
    const before = html('lane');
    const after = html('lane', { ...s0, flags: { 'tower-open': 1 } });
    expect(before).toContain('M1026 650 L1170 466');
    expect(after).not.toContain('M1026 650 L1170 466');
  });

  it('tower: a rope hangs from the clapper once it is tied on', () => {
    const before = html('tower');
    const after = html('tower', { ...s0, flags: { 'bell-rope': 1 } });
    expect(before).not.toContain('Q806 600 814 766');
    expect(after).toContain('Q806 600 814 766');
  });

  it('gatehouse: a barred shutter until the warden is called, then the warden at the open window', () => {
    const before = html('gatehouse');
    const after = html('gatehouse', { ...s0, flags: { 'warden-called': 1 } });
    expect(before).not.toContain('url(#adva-g-room)');
    expect(after).toContain('url(#adva-g-room)');
  });

  it('gate: closed with a lock, open onto the passage', () => {
    const before = html('gate');
    const after = html('gate', { ...s0, flags: { 'gate-open': 1 } });
    expect(before).not.toContain('url(#adva-x-passage)"');
    expect(after).toContain('url(#adva-x-passage)"');
  });

  it('boathouse: taken tools leave the picture', () => {
    const before = html('boathouse');
    expect(html('boathouse', { ...s0, items: ['rope'] })).not.toBe(before);
    expect(html('boathouse', { ...s0, items: ['rake'] })).not.toBe(before);
  });

  const withFlags = (flags: Record<string, number>, items: string[] = []) => ({ ...s0, items, flags: { ...s0.flags, ...flags } });

  it('lodge: the crank and the oil can leave the picture once taken', () => {
    const before = html('lodge');
    expect(before).toContain('M1074 352v-34h32');
    expect(before).toContain('url(#adva-wl-tin)');
    expect(html('lodge', withFlags({}, ['crank']))).not.toContain('M1074 352v-34h32');
    expect(html('lodge', { ...s0, used: ['crank'] })).not.toContain('M1074 352v-34h32');
    expect(html('lodge', withFlags({}, ['oil-can']))).not.toContain('url(#adva-wl-tin)');
    expect(html('lodge', { ...s0, used: ['oil-can'] })).not.toContain('url(#adva-wl-tin)');
  });

  it('gallery: the heron wheel gets its crank, the frog wheel loses its rust', () => {
    const before = html('gallery');
    expect(before).toContain('fill="#050608"');
    expect(before).toContain('#b0652e');
    const crank = html('gallery', withFlags({ 'heron-crank': 1 }));
    expect(crank).not.toContain('fill="#050608"');
    expect(crank).toContain('#5a616c');
    expect(html('gallery', withFlags({ 'frog-free': 1 }))).not.toContain('#b0652e');
  });

  it('gallery: each wheel shows whether its sluice is open', () => {
    const closed = html('gallery');
    const opened = ['heron-open', 'fish-open', 'frog-open'].map((f) => html('gallery', withFlags({ [f]: 1 })));
    for (const o of opened) expect(o).not.toBe(closed);
    expect(new Set(opened).size).toBe(3);
  });

  it('gauges: the water in each column follows its basin', () => {
    const room = [0, 1, 2, 3].map((n) => html('gauges', withFlags({ room: n })));
    const stairW = [0, 1, 2].map((n) => html('gauges', withFlags({ 'stair-water': n })));
    const sump = [0, 1].map((n) => html('gauges', withFlags({ sump: n })));
    expect(new Set(room).size).toBe(4);
    expect(new Set(stairW).size).toBe(3);
    expect(new Set(sump).size).toBe(2);
  });

  it('stair: black water stands in the shaft by level; a line of water under the door while the room is full', () => {
    const levels = [0, 1, 2].map((n) => html('stair', withFlags({ 'stair-water': n })));
    expect(new Set(levels).size).toBe(3);
    expect(levels[0]).not.toContain('fill="#06080b"');
    expect(levels[1]).toContain('fill="#06080b"');
    expect(levels[2]).toContain('fill="#06080b"');
    expect(html('stair', withFlags({ room: 3 }))).toContain('#a9d0e4');
    expect(html('stair', withFlags({ room: 0 }))).not.toContain('#a9d0e4');
  });
});
