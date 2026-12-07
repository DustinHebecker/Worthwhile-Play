// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { compile, initialState, type AdventureState } from '@wp/adventure-engine';
import { prologueArt } from '../src/art';
import { ADVENTURE_A } from '../src/structure';

describe('adventure A art, chapters 8–9 (shafts and echo halls)', () => {
  const c = compile(ADVENTURE_A);
  const s0 = initialState(c, 1);
  const draw = (id: string, state: Readonly<AdventureState> = s0) => prologueArt.render(c.scenes.get(id)!, state);
  const html = (id: string, state: Readonly<AdventureState> = s0) => draw(id, state).outerHTML;
  const withFlags = (flags: Record<string, number>, items: string[] = [], used: string[] = []): AdventureState => ({
    ...s0,
    items,
    used,
    flags: { ...s0.flags, ...flags }
  });

  const states: [string, AdventureState][] = [
    ['shaft-mouth', s0],
    ['relief-hall', s0],
    ['relief-hall', withFlags({ 'relief-1': 2, 'relief-2': 1, 'relief-3': 0 })],
    ['guardian-gallery', s0],
    ['guardian-gallery', withFlags({ 'guardian-turned': 1 }, [], ['pebbles'])],
    ['echo-hall', s0],
    ['echo-hall', withFlags({ 'mirror-1': 1, 'mirror-2': 1, 'crystal-lit': 1 })],
    ['echo-hall', withFlags({ 'mirror-1': 1, 'mirror-2': 1, 'mirror-3': 1, 'crystal-lit': 1 }, ['lens'])],
    ['warden-hall', s0],
    ['warden-hall', withFlags({ 'shade-step': 1 })],
    ['warden-hall', withFlags({ 'shade-step': 2 })],
    ['warden-hall', withFlags({ 'shade-step': 3 })],
    ['warden-hall', withFlags({ 'shade-gone': 1 })]
  ];

  it.each(states.map(([id, st], i) => [`${id} #${i}`, id, st] as const))('draws %s within the node budget', (_name, id, st) => {
    const el = draw(id, st);
    expect(el.querySelectorAll('*').length).toBeGreaterThan(10);
    expect(el.querySelectorAll('*').length).toBeLessThan(400);
    expect(el.querySelector('text')).toBeNull();
    const ids = [...el.querySelectorAll('[id]')].map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('draws deterministically', () => {
    for (const [id, st] of states) expect(html(id, st)).toBe(html(id, st));
  });

  it('relief hall: each stone shows its own sign, and the three signs differ', () => {
    for (const n of [1, 2, 3]) {
      const signs = [0, 1, 2].map((v) => html('relief-hall', withFlags({ [`relief-${n}`]: v })));
      expect(new Set(signs).size).toBe(3);
    }
    // The same sign on different stones still changes the picture at that stone only.
    const towers = [1, 2, 3].map((n) => html('relief-hall', withFlags({ [`relief-${n}`]: 1 })));
    expect(new Set(towers).size).toBe(3);
  });

  it('guardian gallery: the head turns toward the side shaft once a pebble has fallen', () => {
    const front = html('guardian-gallery');
    const turned = html('guardian-gallery', withFlags({ 'guardian-turned': 1 }));
    expect(turned).not.toBe(front);
    expect(front).not.toContain('rotate(-16 0 -432)');
    expect(turned).toContain('rotate(-16 0 -432)');
  });

  it('guardian gallery: the loose stones are gone once the pebbles are held or used', () => {
    const rubble = 'fill="#6d665b"';
    expect(html('guardian-gallery')).toContain(rubble);
    expect(html('guardian-gallery', withFlags({}, ['pebbles']))).not.toContain(rubble);
    expect(html('guardian-gallery', withFlags({ 'guardian-turned': 1 }, [], ['pebbles']))).not.toContain(rubble);
  });

  it('echo hall: every mirror setting changes the picture', () => {
    const combos = [0, 1, 2, 3, 4, 5, 6, 7].map((b) => html('echo-hall', withFlags({ 'mirror-1': b & 1, 'mirror-2': (b >> 1) & 1, 'mirror-3': (b >> 2) & 1 })));
    expect(new Set(combos).size).toBe(8);
  });

  it('echo hall: the beam reaches the crystal only along the one right path', () => {
    const toCrystal = 'L800 640';
    const right = html('echo-hall', withFlags({ 'mirror-1': 1, 'mirror-2': 1, 'mirror-3': 0 }));
    expect(right).toContain(toCrystal);
    for (const b of [0, 1, 2, 5, 6, 7]) {
      expect(html('echo-hall', withFlags({ 'mirror-1': b & 1, 'mirror-2': (b >> 1) & 1, 'mirror-3': (b >> 2) & 1 }))).not.toContain(toCrystal);
    }
    // The beam stops where a mirror sends it away: onto the floor, into the vault, or back toward the shaft.
    expect(html('echo-hall')).toContain('L520 700');
    expect(html('echo-hall', withFlags({ 'mirror-1': 1 }))).toContain('L960 76');
    expect(html('echo-hall', withFlags({ 'mirror-1': 1, 'mirror-2': 1, 'mirror-3': 1 }))).toContain('L330 232');
  });

  it('echo hall: the crystal is dark, then glows once lit, and is gone once taken as the lens', () => {
    const lightOn = { 'mirror-1': 1, 'mirror-2': 1 };
    const dark = html('echo-hall', withFlags(lightOn));
    const lit = html('echo-hall', withFlags({ ...lightOn, 'crystal-lit': 1 }));
    expect(dark).toContain('fill="#2e2b3d"');
    expect(dark).not.toContain('url(#adva-eh-glow)');
    expect(lit).not.toContain('fill="#2e2b3d"');
    expect(lit).toContain('url(#adva-eh-glow)');
    for (const taken of [withFlags({ ...lightOn, 'crystal-lit': 1 }, ['lens']), withFlags({ ...lightOn, 'crystal-lit': 1 }, [], ['lens'])]) {
      const h = html('echo-hall', taken);
      expect(h).not.toContain('fill="#2e2b3d"');
      expect(h).not.toContain('fill="#c9f2e6"');
      expect(h).not.toContain('url(#adva-eh-glow)');
    }
  });

  it('echo hall: the echoes of the council appear only once the crystal is lit (and stay when it is taken)', () => {
    const echo = '#c8d7e0';
    expect(html('echo-hall')).not.toContain(echo);
    expect(html('echo-hall', withFlags({ 'mirror-1': 1, 'mirror-2': 1 }))).not.toContain(echo);
    expect(html('echo-hall', withFlags({ 'crystal-lit': 1 }))).toContain(echo);
    expect(html('echo-hall', withFlags({ 'crystal-lit': 1 }, ['lens']))).toContain(echo);
  });

  it('warden hall: the shade shows each move of its cycle and vanishes once gone', () => {
    const poses = [0, 1, 2, 3].map((n) => html('warden-hall', withFlags({ 'shade-step': n })));
    expect(new Set(poses).size).toBe(4);
    // Watching, sweeping and reaching it looks at you with lit eyes; fading, the eyes are dark.
    for (const p of poses.slice(0, 3)) expect(p).toContain('url(#adva-wd-shade)');
    for (const p of poses.slice(0, 3)) expect(p).toContain('#f4f8ff');
    expect(poses[3]).not.toContain('#f4f8ff');
    expect(poses[3]).toContain('url(#adva-wd-fade)');
    const gone = html('warden-hall', withFlags({ 'shade-gone': 1, 'shade-step': 2 }));
    expect(gone).not.toContain('adva-wd-shade');
    expect(gone).not.toContain('adva-wd-fade');
    expect(gone).not.toContain('#f4f8ff');
  });
});
