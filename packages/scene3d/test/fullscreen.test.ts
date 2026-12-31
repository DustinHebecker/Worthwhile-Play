// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { createFullScreen } from '../src/fullscreen';

const native = (el: Element | null) => Object.defineProperty(document, 'fullscreenElement', { configurable: true, value: el });
afterEach(() => native(null));
const settled = () => new Promise((done) => setTimeout(done));

it('covers the page where the browser has no full screen, and leaves again', () => {
  const stage = document.createElement('div');
  const seen: unknown[] = [];
  const full = createFullScreen(stage, (...a) => seen.push(a));
  full.enter();
  full.enter();
  expect(full.active).toBe(true);
  expect(stage.classList.contains('is-full')).toBe(true);
  full.leave();
  expect(stage.classList.contains('is-full')).toBe(false);
  expect(seen).toEqual([[true, false], [false, false]]);
  full.dispose();
});

it('uses the full screen of the browser and follows when the browser ends it', async () => {
  const stage = document.createElement('div');
  stage.requestFullscreen = vi.fn(async () => native(stage) as unknown as void);
  const seen: unknown[] = [];
  const full = createFullScreen(stage, (...a) => seen.push(a));
  full.enter();
  await settled();
  expect(stage.requestFullscreen).toHaveBeenCalledOnce();
  native(null);
  document.dispatchEvent(new Event('fullscreenchange'));
  expect(full.active).toBe(false);
  // The second value tells the game that the browser did it, not the player's button.
  expect(seen).toEqual([[true, false], [false, true]]);
  full.dispose();
});

it('gives the full screen back when it was left before the browser was ready', async () => {
  const stage = document.createElement('div');
  stage.requestFullscreen = async () => native(stage) as unknown as void;
  const exit = vi.fn(async () => undefined);
  document.exitFullscreen = exit;
  const full = createFullScreen(stage, () => undefined);
  full.enter();
  full.leave();
  native(null);
  await settled();
  expect(exit).toHaveBeenCalledOnce();
  expect(full.active).toBe(false);
  full.dispose();
});

it('holds the screen across, or as it is', async () => {
  const lock = vi.fn(async () => undefined);
  vi.stubGlobal('screen', { orientation: { type: 'portrait-primary', lock } });
  for (const hold of [undefined, 'asIs'] as const) {
    const stage = document.createElement('div');
    stage.requestFullscreen = async () => native(stage) as unknown as void;
    const full = createFullScreen(stage, () => undefined, hold);
    full.enter();
    await settled();
    native(null);
    full.dispose();
  }
  expect(lock.mock.calls).toEqual([['landscape'], ['portrait-primary']]);
  vi.unstubAllGlobals();
});
