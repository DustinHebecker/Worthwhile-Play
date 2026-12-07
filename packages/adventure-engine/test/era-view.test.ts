// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTestContext } from '@wp/testing';
import type { GameModule } from '@wp/game-core';
import { ADVENTURE_UI_MESSAGES, TIME_GLYPHS } from '../src';
import { fixtureGame } from './game';
import { ERAS } from './eras';
import { STATION } from './station';

const eras = fixtureGame(undefined, ERAS);
const station = fixtureGame(undefined, STATION);
beforeAll(async () => {
  await eras.preload?.('en');
  await station.preload?.('en');
});
afterEach(() => document.body.replaceChildren());

const setup = (g: typeof eras = eras) => {
  const ctx = createTestContext(g as GameModule<unknown>);
  const inst = g.create(ctx.context);
  inst.newGame({ seed: 1 });
  const root = ctx.context.root;
  const q = (id: string) => root.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  const click = (id: string) => {
    const el = q(id);
    if (!el) throw new Error(`no element ${id}`);
    el.click();
  };
  const at = (hs: string, verb: string) => (click(`hs-${hs}`), click(`act-${verb}-${hs}`));
  return { ctx, inst, root, q, at };
};

describe('era badge (§ 9.6)', () => {
  it('names the current era in the scene header: glyph plus words, not colour alone', () => {
    const v = setup();
    const badge = v.q('era');
    expect(badge?.textContent).toBe(`${TIME_GLYPHS.era} Era: en:era.now.name`);
    expect(badge?.querySelector('[aria-hidden="true"]')?.textContent).toBe(TIME_GLYPHS.era);
    // Right below the scene's name.
    expect(v.q('scene-name')?.nextElementSibling).toBe(badge);
  });

  it('changes with story travel, which is also announced before the arrival', async () => {
    const v = setup();
    v.at('console', 'use');
    expect(v.q('scene-name')?.textContent).toBe('en:scene.hall-past.name');
    expect(v.q('era')?.textContent).toBe(`${TIME_GLYPHS.era} Era: en:era.past.name`);
    expect([...(v.q('outcome')?.querySelectorAll('p') ?? [])].map((p) => p.textContent)).toEqual(['Era: en:era.past.name', 'en:hs.hall-now.console.use.0']);
    await new Promise((done) => setTimeout(done, 50));
    expect(v.root.querySelector('[role="status"]')?.textContent).toBe('Era: en:era.past.name en:hs.hall-now.console.use.0');
  });

  it('stays the same on a move within the era (no announcement)', () => {
    const v = setup();
    v.at('store-door', 'use');
    expect(v.q('era')?.textContent).toBe(`${TIME_GLYPHS.era} Era: en:era.now.name`);
    expect(v.q('outcome')?.textContent).not.toContain('Era:');
  });

  it('is absent in adventures without eras', () => {
    const v = setup(station);
    expect(v.q('scene-name')).not.toBeNull();
    expect(v.q('era')).toBeNull();
  });

  it('its interface text exists in all 16 locales with the placeholder', () => {
    const locales = Object.keys(ADVENTURE_UI_MESSAGES);
    expect(locales).toHaveLength(16);
    for (const l of locales) expect(ADVENTURE_UI_MESSAGES[l]?.['adv.era'], l).toContain('{era}');
  });
});
