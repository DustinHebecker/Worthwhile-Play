// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createUpdateGate, RESUME_AFTER_MS, type UpdateGate } from '../src/lib/update-gate';

let visibility: DocumentVisibilityState = 'visible';
Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility });

const setVisibility = (v: DocumentVisibilityState) => {
  visibility = v;
  document.dispatchEvent(new Event('visibilitychange'));
};
const touch = () => window.dispatchEvent(new Event('pointerdown'));
const key = () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }));

let gate: UpdateGate | undefined;
afterEach(() => {
  gate?.dispose();
  gate = undefined;
  visibility = 'visible';
});

function setup(onResume = vi.fn()) {
  let t = 1_000_000;
  const clock = { advance: (ms: number) => (t += ms) };
  gate = createUpdateGate({ doc: document, win: window, now: () => t, onResume });
  return { gate, clock, onResume };
}

describe('update gate: when a waiting update may reload the page', () => {
  it('outside a game: always', () => {
    const { gate } = setup();
    touch();
    expect(gate.canApplyNow(false)).toBe(true);
  });

  it('on a game page: at once while nobody has touched it since loading (an installed app opened straight into a game)', () => {
    const { gate } = setup();
    expect(gate.canApplyNow(true)).toBe(true);
  });

  it('on a game page: not during play (a touch or a key press), so a running game is never interrupted', () => {
    const a = setup();
    touch();
    expect(a.gate.canApplyNow(true)).toBe(false);
    a.gate.dispose();
    const b = setup();
    key();
    expect(b.gate.canApplyNow(true)).toBe(false);
  });

  it('back after a long time in the background: idle again, and onResume asks for the update', () => {
    const { gate, clock, onResume } = setup();
    touch();
    setVisibility('hidden');
    clock.advance(RESUME_AFTER_MS);
    setVisibility('visible');
    expect(onResume).toHaveBeenCalledTimes(1);
    expect(gate.canApplyNow(true)).toBe(true);
    touch();
    expect(gate.canApplyNow(true)).toBe(false);
  });

  it('a short switch away (under five minutes) changes nothing', () => {
    const { gate, clock, onResume } = setup();
    touch();
    setVisibility('hidden');
    clock.advance(RESUME_AFTER_MS - 1);
    setVisibility('visible');
    expect(onResume).not.toHaveBeenCalled();
    expect(gate.canApplyNow(true)).toBe(false);
  });

  it('counts the time away from the first hide (repeated hidden events do not restart it)', () => {
    const { clock, onResume } = setup();
    setVisibility('hidden');
    clock.advance(RESUME_AFTER_MS / 2);
    setVisibility('hidden');
    clock.advance(RESUME_AFTER_MS / 2);
    setVisibility('visible');
    expect(onResume).toHaveBeenCalledTimes(1);
  });

  it('a page loaded in the background counts its time away from the load', () => {
    visibility = 'hidden';
    const { clock, onResume } = setup();
    clock.advance(RESUME_AFTER_MS);
    setVisibility('visible');
    expect(onResume).toHaveBeenCalledTimes(1);
  });

  it('dispose removes the listeners', () => {
    const { gate, clock, onResume } = setup();
    gate.dispose();
    touch();
    expect(gate.canApplyNow(true)).toBe(true);
    setVisibility('hidden');
    clock.advance(RESUME_AFTER_MS);
    setVisibility('visible');
    expect(onResume).not.toHaveBeenCalled();
  });
});
