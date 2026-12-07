// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { compile, initialState, type AdventureState } from '@wp/adventure-engine';
import { prologueArt } from '../src/art';
import { ADVENTURE_A } from '../src/structure';

describe('adventure A art, chapters 10–11', () => {
  const c = compile(ADVENTURE_A);
  const s0 = initialState(c, 1);
  const draw = (id: string, state: Readonly<AdventureState> = s0) => prologueArt.render(c.scenes.get(id)!, state);
  const html = (id: string, state: Readonly<AdventureState> = s0) => draw(id, state).outerHTML;
  const at = (flags: Record<string, number>, items: string[] = [], used: string[] = [], clues: string[] = []): AdventureState => ({ ...s0, items, used, clues, flags: { ...s0.flags, ...flags } });

  const states: Record<string, AdventureState[]> = {
    'names-hall': [s0, at({}, ['charcoal', 'vellum']), at({}, [], ['charcoal', 'vellum', 'rubbing-kit'], ['rubbing'])],
    'heart-gate': [
      ...[0, 1, 2].map((n) => at({ 'stone-step': n })),
      ...[0, 1, 2].map((n) => at({ 'stone-broken': 1, 'core-step': n })),
      at({ 'stone-broken': 1, 'guardian-gone': 1 })
    ],
    heart: [
      s0,
      at({ 'heart-lit': 1 }),
      at({ 'heart-lit': 1, 'small-hung': 1, 'mid-hung': 1 }),
      at({ 'heart-lit': 1, 'great-hung': 1 }),
      at({ 'heart-lit': 1, 'small-hung': 1, 'mid-hung': 1, 'great-hung': 1 })
    ]
  };

  it.each(Object.keys(states))('draws %s within the node budget, without text and with unique ids', (id) => {
    for (const st of states[id] ?? []) {
      const el = draw(id, st);
      const n = el.querySelectorAll('*').length;
      expect(n).toBeGreaterThan(10);
      expect(n).toBeLessThan(400);
      expect(el.querySelector('text')).toBeNull();
      const ids = [...el.querySelectorAll('[id]')].map((e) => e.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it('uses its own gradient prefixes and no Math.random', () => {
    const src = readFileSync(resolve(__dirname, '../src/art-late-b.ts'), 'utf8');
    expect(src).not.toMatch(/Math\.random/);
    const prefixes = { 'names-hall': 'adva-nh-', 'heart-gate': 'adva-hg-', heart: 'adva-ht-' } as const;
    for (const [id, prefix] of Object.entries(prefixes))
      for (const st of states[id] ?? []) for (const e of draw(id, st).querySelectorAll('[id]')) expect(e.id.startsWith(prefix)).toBe(true);
  });

  it('names hall: a charcoal stick leaves the brazier and a sheet leaves the lectern once taken or used', () => {
    const before = html('names-hall');
    const charcoal = html('names-hall', at({}, ['charcoal']));
    const vellum = html('names-hall', at({}, ['vellum']));
    expect(charcoal).not.toBe(before);
    expect(vellum).not.toBe(before);
    expect(charcoal).not.toBe(vellum);
    expect(html('names-hall', at({}, [], ['charcoal']))).toBe(charcoal);
    expect(html('names-hall', at({}, [], ['vellum']))).toBe(vellum);
  });

  it('heart gate: three distinct stone poses, the shell broken, three distinct core poses, then only the shell', () => {
    const stone = [0, 1, 2].map((n) => html('heart-gate', at({ 'stone-step': n })));
    expect(new Set(stone).size).toBe(3);
    // The standing guardian carries its capstone head with the glowing slit; the broken shell does not stand.
    const slit = 'M-38 -588H38L34 -581H-34Z';
    for (const p of stone) expect(p).toContain(slit);
    const core = [0, 1, 2].map((n) => html('heart-gate', at({ 'stone-broken': 1, 'core-step': n })));
    expect(new Set(core).size).toBe(3);
    for (const p of core) {
      expect(p).not.toContain(slit);
      expect(p).toContain('url(#adva-hg-orb)');
    }
    const gone = html('heart-gate', at({ 'stone-broken': 1, 'guardian-gone': 1 }));
    expect(gone).not.toContain(slit);
    expect(gone).not.toContain('url(#adva-hg-orb)');
    expect(gone).toContain('url(#adva-hg-dark)'); // the gate stands open on the dark
    for (const p of [...stone, ...core]) expect(p).not.toContain('url(#adva-hg-dark)');
  });

  it('heart: dark until the lens is set, then lit with the beam, weights and load', () => {
    const dark = html('heart');
    const lit = html('heart', at({ 'heart-lit': 1 }));
    expect(dark).not.toContain('url(#adva-ht-lens)');
    expect(dark).not.toContain('url(#adva-ht-weight)');
    expect(lit).toContain('url(#adva-ht-lens)');
    expect(lit).toContain('url(#adva-ht-weight)');
    expect(lit).toContain('url(#adva-ht-load)');
  });

  it('heart: the beam is level when balanced, the load end low when too light, the weight end low when too heavy', () => {
    const beam = (flags: Record<string, number>) => {
      const m = /rotate\((-?[\d.]+)\)/.exec(html('heart', at({ 'heart-lit': 1, ...flags })));
      return Number(m?.[1]);
    };
    expect(beam({ 'small-hung': 1, 'mid-hung': 1 })).toBe(0);
    expect(beam({ 'great-hung': 1 })).toBe(0);
    // The weights hang from the long arm to the right of the pivot: a negative turn lifts it (the load end sinks).
    expect(beam({})).toBeLessThan(0);
    expect(beam({ 'small-hung': 1 })).toBeLessThan(0);
    expect(beam({ 'mid-hung': 1 })).toBeLessThan(0);
    expect(beam({ 'great-hung': 1, 'small-hung': 1 })).toBeGreaterThan(0);
    expect(beam({ 'small-hung': 1, 'mid-hung': 1, 'great-hung': 1 })).toBeGreaterThan(0);
  });

  it('heart: each weight hangs on the beam or rests on the floor; the inner gate rises only when balanced', () => {
    const base = html('heart', at({ 'heart-lit': 1 }));
    const hung = ['small-hung', 'mid-hung', 'great-hung'].map((f) => html('heart', at({ 'heart-lit': 1, [f]: 1 })));
    for (const h of hung) expect(h).not.toBe(base);
    expect(new Set(hung).size).toBe(3);
    // Resting weights cast floor shadows; with all three hung there are none.
    const shadows = (h: string) => (/<path d="([^"]*)" fill="#0b0d12" opacity="0.55"/.exec(h)?.[1] ?? '').split('Z').filter(Boolean).length;
    expect(shadows(base)).toBe(3);
    expect(shadows(html('heart', at({ 'heart-lit': 1, 'small-hung': 1, 'mid-hung': 1, 'great-hung': 1 })))).toBe(0);
    // The passage beyond the inner gate glows only when the grille is raised.
    expect(base).not.toContain('url(#adva-ht-core)');
    expect(html('heart', at({ 'heart-lit': 1, 'great-hung': 1 }))).toContain('url(#adva-ht-core)');
    expect(html('heart', at({ 'heart-lit': 1, 'great-hung': 1, 'mid-hung': 1 }))).not.toContain('url(#adva-ht-core)');
  });
});
