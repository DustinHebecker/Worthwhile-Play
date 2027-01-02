// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlaceId } from '../src/rules';

/** Pictures drawn once are kept as long as the page lives: every test begins with a new page. */
async function open(place: PlaceId = 'bridges') {
  vi.resetModules();
  const { createMenu } = await import('../src/menu');
  const { PLACE_IDS, newFlight } = await import('../src/rules');
  const { setupOf } = await import('../src/setup');
  let setup = setupOf(newFlight({ seed: 1, place }));
  const menu = createMenu({ t: ((k: string) => k) as never, setup: () => setup, change: (next) => void (setup = next), start: () => undefined, best: () => ({}) as never, display: [], time: String, clock: String, story: { texts: () => null, progress: () => ({ done: [], late: {} }), failed: () => false, load: () => undefined } });
  const page = document.createElement('div');
  page.append(menu.el);
  document.body.append(page);
  menu.show();
  const ids = [...PLACE_IDS];
  const frames = (): HTMLElement[] => [...menu.el.querySelectorAll<HTMLElement>('.wp-rcf__frame')];
  const drawn = (): PlaceId[] => ids.filter((_, i) => frames()[i]!.querySelector('img'));
  return { menu, ids, frames, drawn };
}
beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

describe('the pictures of the places', () => {
  it('come one after the other once the menu is there, the chosen place first', async () => {
    const { menu, ids, frames, drawn } = await open('winter');
    expect(menu.el.querySelector('[data-testid="start"]')).not.toBeNull();
    expect(frames()).toHaveLength(ids.length);
    expect(drawn()).toEqual([]);
    const order: PlaceId[] = [];
    for (let i = 0; i < 60 && order.length < ids.length; i++) {
      vi.advanceTimersToNextTimer();
      const more = drawn().filter((id) => !order.includes(id));
      // Never two in one go: between them the menu answers.
      expect(more.length).toBeLessThan(2);
      order.push(...more);
    }
    expect(order).toEqual(['winter', ...ids.filter((id) => id !== 'winter')]);
    expect(frames().every((f) => f.querySelectorAll('img').length === 1)).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
    // Shown again they are there at once.
    menu.show('planes');
    menu.show();
    expect(drawn()).toEqual(ids);
    expect(vi.getTimerCount()).toBe(0);
  });
  it('wait while the menu is out of sight, and go on where they stopped', async () => {
    const { menu, ids, drawn } = await open();
    while (drawn().length < 2 && vi.getTimerCount()) vi.advanceTimersToNextTimer();
    expect(drawn()).toEqual(ids.slice(0, 2));
    // In flight nothing is drawn.
    menu.el.hidden = true;
    vi.runAllTimers();
    expect(drawn()).toEqual(ids.slice(0, 2));
    menu.el.hidden = false;
    menu.show();
    expect(drawn()).toEqual(ids.slice(0, 2));
    vi.runAllTimers();
    expect(drawn()).toEqual(ids);
  });
  it('follow another choice made meanwhile, each picture in its own card', async () => {
    const { menu, ids, frames, drawn } = await open();
    vi.advanceTimersToNextTimer();
    menu.el.querySelector<HTMLInputElement>('input[value="port"]')!.click();
    while (!drawn().length && vi.getTimerCount()) vi.advanceTimersToNextTimer();
    expect(drawn()).toEqual(['port']);
    vi.runAllTimers();
    expect(drawn()).toEqual(ids);
    expect(new Set(frames().map((f) => f.querySelector('img')!.src)).size).toBe(ids.length);
    menu.el.remove();
    vi.runAllTimers();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('a place', () => {
  it('is worked out when it is first asked for, and only once', async () => {
    const { once } = await import('../src/lazy');
    const make = vi.fn(() => undefined);
    const get = once(make);
    expect(make).not.toHaveBeenCalled();
    get();
    get();
    expect(make).toHaveBeenCalledTimes(1);
    const { cave } = await import('../src/places/cave');
    expect(cave.things).toBe(cave.things);
    expect(cave.rock).toBe(cave.rock);
  });
});
