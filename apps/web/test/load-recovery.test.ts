import { describe, expect, it, vi } from 'vitest';
import { recoverFromLoadFailure, RECOVERY_PAUSE_MS, type RecoveryEnv } from '../src/lib/load-recovery';

function env(over: Partial<RecoveryEnv> = {}) {
  const store = new Map<string, string>();
  const deleted: string[] = [];
  const update = vi.fn(async () => undefined);
  const reload = vi.fn();
  const e: RecoveryEnv = {
    storage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => void store.set(k, v) },
    caches: { keys: async () => ['workbox-precache-v2', 'other'], delete: async (n) => (deleted.push(n), true) },
    serviceWorker: { getRegistration: async () => ({ update }) as unknown as ServiceWorkerRegistration },
    reload,
    now: () => 1_000_000,
    ...over
  };
  return { e, store, deleted, update, reload };
}

describe('recoverFromLoadFailure', () => {
  it('clears every offline cache, asks the service worker for the current release and reloads', async () => {
    const { e, deleted, update, reload } = env();
    expect(await recoverFromLoadFailure(e)).toBe(true);
    expect(deleted).toEqual(['workbox-precache-v2', 'other']);
    expect(update).toHaveBeenCalledOnce();
    expect(reload).toHaveBeenCalledOnce();
  });

  it('tries only once per ten minutes, so a real outage ends in the message instead of a reload loop', async () => {
    let t = 1_000_000;
    const { e, reload } = env({ now: () => t });
    expect(await recoverFromLoadFailure(e)).toBe(true);
    t += RECOVERY_PAUSE_MS - 1;
    expect(await recoverFromLoadFailure(e)).toBe(false);
    t += 1;
    expect(await recoverFromLoadFailure(e)).toBe(true);
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it('never reloads without a place to remember the attempt (storage missing or blocked)', async () => {
    expect(await recoverFromLoadFailure(env({ storage: undefined }).e)).toBe(false);
    const blocked = env({ storage: { getItem: () => { throw new Error('blocked'); }, setItem: () => undefined } });
    expect(await recoverFromLoadFailure(blocked.e)).toBe(false);
    expect(blocked.reload).not.toHaveBeenCalled();
  });

  it('still reloads when caches or the service worker are missing or fail', async () => {
    const { e, reload } = env({ caches: undefined, serviceWorker: { getRegistration: async () => { throw new Error('offline'); } } });
    expect(await recoverFromLoadFailure(e)).toBe(true);
    expect(reload).toHaveBeenCalledOnce();
  });
});
