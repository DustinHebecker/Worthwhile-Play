// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const source = readFileSync(join(import.meta.dirname, '../public/boot.js'), 'utf8');
const KEY = 'wp-start-tries';
const T0 = 1_800_000_000_000;

let reload: ReturnType<typeof vi.fn>;
let online: boolean;
let deleted: string[];
let unregister: ReturnType<typeof vi.fn>;
let listeners: [string, EventListener, unknown][];

/** Runs the file as the page would, with a stand-in for what jsdom has not. */
function boot(): void {
  const add = (type: string, fn: EventListener, options?: unknown) => {
    listeners.push([type, fn, options]);
    window.addEventListener(type, fn, options as AddEventListenerOptions);
  };
  new Function('addEventListener', 'fetch', 'caches', 'navigator', 'location', source)(
    add,
    () => (online ? Promise.resolve({ ok: true }) : Promise.reject(new Error('offline'))),
    { keys: () => Promise.resolve(['a', 'b']), delete: (name: string) => Promise.resolve(deleted.push(name) > 0) },
    { serviceWorker: { getRegistration: () => Promise.resolve({ unregister }) } },
    { reload }
  );
}
function fail(tag: string, attributes: Record<string, string> = {}): void {
  const file = document.createElement(tag);
  for (const [k, v] of Object.entries(attributes)) file.setAttribute(k, v);
  document.head.append(file);
  file.dispatchEvent(new Event('error'));
}

beforeEach(() => {
  vi.useFakeTimers({ now: T0 });
  sessionStorage.clear();
  document.head.replaceChildren();
  document.body.innerHTML = '<div id="app"></div>';
  [reload, online, deleted, unregister, listeners] = [vi.fn(), true, [], vi.fn(() => Promise.resolve(true)), []];
});
afterEach(() => {
  for (const [type, fn, options] of listeners) window.removeEventListener(type, fn, options as AddEventListenerOptions);
  vi.useRealTimers();
});

describe('a start file missing while a new release goes live', () => {
  it.each([['script', {}], ['link', { rel: 'stylesheet' }]])('%s: starts afresh once, without the caches', async (tag, attributes) => {
    boot();
    fail(tag, attributes as Record<string, string>);
    fail(tag, attributes as Record<string, string>);
    await vi.advanceTimersByTimeAsync(900);
    expect(reload).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(200);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(deleted).toEqual(['a', 'b']);
    expect(unregister).toHaveBeenCalledTimes(1);
    expect(sessionStorage.getItem(KEY)).toBe(`1 ${T0 + 1000}`);
  });
  it.each([[1, 2_000], [4, 16_000], [5, 60_000], [40, 60_000]])('after %i attempts just now it waits %i ms', async (tries, ms) => {
    sessionStorage.setItem(KEY, `${tries} ${T0 - 1000}`);
    boot();
    window.dispatchEvent(new Event('wp-start-failed'));
    await vi.advanceTimersByTimeAsync(ms - 100);
    expect(reload).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(200);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(sessionStorage.getItem(KEY)).toBe(`${tries + 1} ${T0 + ms}`);
  });
  it('forgets attempts of long ago', async () => {
    sessionStorage.setItem(KEY, `5 ${T0 - 200_000}`);
    boot();
    fail('script');
    await vi.advanceTimersByTimeAsync(1_100);
    expect(reload).toHaveBeenCalledTimes(1);
  });
  it('keeps everything offline, and tries again when the connection is back', async () => {
    online = false;
    boot();
    fail('script');
    await vi.advanceTimersByTimeAsync(10_000);
    expect(reload).not.toHaveBeenCalled();
    expect(deleted).toEqual([]);
    online = true;
    window.dispatchEvent(new Event('online'));
    await vi.advanceTimersByTimeAsync(2_100);
    expect(reload).toHaveBeenCalledTimes(1);
  });
  it('leaves a running app and other files alone', async () => {
    boot();
    fail('img');
    fail('link', { rel: 'icon' });
    document.getElementById('app')!.append('…');
    fail('script');
    await vi.advanceTimersByTimeAsync(70_000);
    expect(reload).not.toHaveBeenCalled();
  });
});
