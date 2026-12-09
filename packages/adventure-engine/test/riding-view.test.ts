// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTestContext } from '@wp/testing';
import type { GameModule } from '@wp/game-core';
import { ADVENTURE_UI_MESSAGES, TIME_GLYPHS } from '../src';
import { fixtureGame } from './game';
import { CRANE } from './crane';

const crane = fixtureGame(undefined, CRANE);
beforeAll(() => crane.preload?.('en'));
afterEach(() => document.body.replaceChildren());

const setup = () => {
  const ctx = createTestContext(crane as GameModule<unknown>);
  const inst = crane.create(ctx.context);
  inst.newGame({ seed: 1 });
  const root = ctx.context.root;
  const q = (id: string) => root.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  const click = (id: string) => {
    const el = q(id);
    if (!el) throw new Error(`no element ${id}`);
    el.click();
  };
  const at = (hs: string, verb: string) => (click(`hs-${hs}`), click(`act-${verb}-${hs}`));
  /** Rewind frames live in the place's menu: open it first when it is closed. */
  const rewind = (obj: string, k: number) => {
    if (!q(`time-rewind-${obj}-${k}`)) click(`hs-${obj}`);
    click(`time-rewind-${obj}-${k}`);
  };
  return { inst, root, q, click, at, rewind };
};

/** On the quay with the cargo; the crate has landed (beat 3). */
const landed = () => {
  const v = setup();
  v.at('cargo', 'take');
  v.at('quay-gate', 'use');
  v.click('time-wait-1');
  v.click('time-wait-1');
  v.click('time-wait-1');
  return v;
};
/** …and the cargo lies on it (beat 4). */
const loaded = () => {
  const v = landed();
  v.click('item-cargo');
  v.click('hs-crate');
  v.click('act-useItem-crate');
  return v;
};

describe('time panel: riding in words (rule T4)', () => {
  it('before: the loose thing is not on any visible place, the crate carries nothing', () => {
    const v = landed();
    expect(v.q('time-obj-load')).toBeNull();
    expect(v.root.querySelector('[data-testid^="time-carries-"]')).toBeNull();
    expect(v.root.querySelector('[data-testid^="time-rests-"]')).toBeNull();
  });

  it('the cargo on the crate: "Cargo — on the crate", resting on it; the crate says what it carries', () => {
    const v = loaded();
    expect(v.q('time-state-load')?.textContent).toBe('en:obj.load.crate');
    expect(v.q('time-rests-load')?.textContent).toBe('Resting on en:hs.quay.crate.name: moves with it');
    expect(v.q('time-carries-crate-load')?.textContent).toBe('Carries en:hs.quay.load.name: it rides along');
    // In the crate's row (a labelled group); its rewind frames in its menu.
    expect(v.q('time-obj-crate')?.contains(v.q('time-carries-crate-load'))).toBe(true);
    expect(v.q('time-obj-load')?.contains(v.q('time-rests-load'))).toBe(true);
    v.click('hs-crate');
    expect(v.q('time-rewind-crate-2')?.textContent).toBe(`${TIME_GLYPHS.rewind} Back 2: en:obj.crate.hook`);
  });

  it('rewound to mid-fall, the cargo still rests on the crate; rewound to the hook, it arrives up there', () => {
    const v = loaded();
    v.rewind('crate', 1);
    expect(v.q('time-state-crate')?.textContent).toBe('en:obj.crate.falling');
    expect(v.q('time-rests-load')).not.toBeNull();
    v.click('time-wait-1');
    v.click('time-wait-1');
    v.click('time-wait-1');
    v.rewind('crate', 2);
    expect(v.inst.serialize().scene).toBe('loft');
    expect(v.q('time-panel')).toBeNull();
    expect(v.q('time-bar')).toBeNull();
  });

  it('a rewind into the jib is refused in words, and nothing moves', () => {
    const v = setup();
    v.at('cargo', 'take');
    v.at('quay-gate', 'use');
    v.click('time-wait-1');
    v.click('time-wait-1');
    v.rewind('crate', 2);
    expect(v.q('outcome')?.textContent).toContain('en:obj.crate.blocked.0');
    expect(v.q('time-state-crate')?.textContent).toBe('en:obj.crate.ground');
    expect(v.q('time-beat')?.textContent).toBe('Beat: 2');
  });

  it('riding texts exist in every locale', () => {
    for (const [locale, msgs] of Object.entries(ADVENTURE_UI_MESSAGES)) {
      expect(msgs['adv.time.restsOn'], locale).toContain('{host}');
      expect(msgs['adv.time.carries'], locale).toContain('{name}');
    }
  });
});
